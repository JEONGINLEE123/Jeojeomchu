import { accumulatedSales, digits, dinnerDifference, formatLunch, formatReports, summarizeEvent, totals } from './reports.js';
import { amount, carryClosingTemplate, closingAccumulated, closingBalanceWarning, closingIssue, showCalculatedAmount, wholeNumberInput } from './sales-calculation.mjs';
import { reconcileReport } from './report-edit.mjs';
import { initOrders } from './orders.js';
import { copyText, prepareSavedCopy, lunchKeys, requestSales } from './sales.js';



import { emptyPhotoFields, isBlank } from './photo-fields.mjs';

const byId = id => document.getElementById(id);
const storageKey = 'italyguksi.workspace.v1';
const emptyClosing = '[[],[],[]]';
const dateInput = byId('work-date');
const todayLabel = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short' });
const today = () => todayLabel.format();
let state = { catalog: {}, orderDrafts: {}, closing: {}, lunchDrafts: {} };

function storageError() {
  const note = byId('local-storage-note');
  note.textContent = '이 기기에 초안을 저장할 수 없습니다. 페이지를 닫기 전에 문안을 복사하세요.';
  note.hidden = false;
}

try {
  const stored = localStorage.getItem(storageKey);
  if (stored) state = { ...state, ...JSON.parse(stored) };
} catch {
  storageError();
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    storageError();
  }
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const dates = state.lastUsedOn === today() && state.dates ? state.dates : { orders: today(), closing: today() };
let date = dates.orders;
dateInput.value = date;
let view = 'orders';
const legacy = !state.sharedOrdersImported && Object.values(state.catalog || {}).some(items => items?.length)
  ? { catalog: state.catalog, drafts: state.orderDrafts }
  : null;
const orders = initOrders({
  byId, today, date: () => date, element, legacy,
  imported() {
    state.sharedOrdersImported = true;
    save();
  },
});

let staffMeal;
async function openStaff() {
  try {
    const { initStaffMeal } = await import('./staff-meal.js');
    if (view !== 'staff') return;
    staffMeal ||= initStaffMeal({ byId, element });
    await staffMeal.open(date);
  } catch { feedback(byId('staff-status'), '직원식 발주를 열지 못했습니다. 탭을 다시 눌러 주세요.', true); }
}
let photoDialog;
const closingPhoto = { async open(options) {
  try {
    const { initClosingPhoto } = await import('./photo-import.js');
    if (!options.values()) return;
    photoDialog ||= initClosingPhoto({ byId, element, feedback });
    photoDialog.open(options);
  } catch { window.alert('사진 판독 화면을 열지 못했습니다. 연결을 확인해 주세요.'); }
} };
let monthly;
const taskMenu = byId('task-menu');
function updateTaskMenu() {
  const menu = taskMenu.getBoundingClientRect();
  document.documentElement.style.setProperty('--task-menu-height', menu.height + 'px');
  const active = taskMenu.querySelector('button[aria-pressed="true"]').getBoundingClientRect();
  taskMenu.style.setProperty('--task-lens-x', active.left - menu.left - taskMenu.clientLeft + 'px');
  taskMenu.style.setProperty('--task-lens-y', active.top - menu.top - taskMenu.clientTop + 'px');
  taskMenu.style.setProperty('--task-lens-width', active.width + 'px');
  taskMenu.style.setProperty('--task-lens-height', active.height + 'px');
  taskMenu.dataset.lensReady = '';
}
new ResizeObserver(updateTaskMenu).observe(taskMenu);

function switchView(next, chosenDate) {
  const orderNote = byId('storage-note');
  const scrolled = taskMenu.getBoundingClientRect().top <= Number.parseFloat(getComputedStyle(taskMenu).top) + 1;
  const ordering = next === 'orders';
  const usesWorkDate = next !== 'history' && next !== 'monthly';
  view = next;
  orderNote.hidden = !ordering;
  byId('date-control').hidden = !usesWorkDate;
  byId('order-workspace').hidden = !ordering;
  if (usesWorkDate) {
    date = chosenDate || dates[next] || today();
    if (chosenDate) rememberDate();
    dateInput.value = date;
  }
  document.querySelectorAll('[data-view]').forEach(button => {
    const active = button.dataset.view === next;
    button.setAttribute('aria-pressed', active);
    byId(button.dataset.view).hidden = !active;
  });
  updateTaskMenu();
  updateWorkDateNote();
  if (next === 'lunch' || next === 'closing') renderSalesView();
  if (ordering) {
    orders.render();
    orders.refresh(true);
  }
  if (next === 'staff') openStaff();
  if (next === 'monthly') import('./monthly.js').then(({ initMonthlyClosing }) => {
    if (view !== 'monthly') return;
    monthly ||= initMonthlyClosing({ byId, element, feedback, today, drafts: state.monthlyDrafts ||= {}, save, closingPhoto });
    monthly.open();
  }).catch(() => feedback(byId('monthly-status'), '월말정산을 열지 못했습니다. 탭을 다시 눌러 주세요.', true));
  if (next === 'history') orders.load();
  if (scrolled) byId(next).scrollIntoView({ block: 'start' });
}

function rememberDate() {
  dates[view] = date;
  state.lastUsedOn = today();
  state.dates = dates;
  save();
}

function updateWorkDateNote() {
  const note = byId('work-date-note');
  note.hidden = byId('date-control').hidden || date === today();
  if (!note.hidden) note.textContent = '선택한 업무 날짜: ' + date + ' · 오늘 날짜로 돌아가려면 ‘오늘’을 누르세요.';
}

function selectDate(next, refresh = true) {
  date = next;
  dateInput.value = date;
  rememberDate();
  updateWorkDateNote();
  byId('latest-closing-status').textContent = '';
  byId('closing-photo-status').textContent = '';
  feedback(sharedClosingStatus, '');
  if (view === 'orders') {
    orders.render();
    orders.refresh(true);
  }
  if (view === 'staff') openStaff();
  if (view === 'lunch' || view === 'closing') renderSalesView(refresh);
}

document.querySelectorAll('[data-view]').forEach(button => {
  button.addEventListener('click', () => switchView(button.dataset.view));
});
dateInput.addEventListener('change', () => {
  if (dateInput.checkValidity()) selectDate(dateInput.value);
  else dateInput.value = date;
});
byId('today').addEventListener('click', () => selectDate(today()));
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});

const closingFields = byId('closing-fields');
const reportText = byId('report-text');
const reportNames = { sales: '밴드 · 하루매출', closing: '밴드 · 마감정산', event: '카톡 · 뽑기 현황' };
const expanded = new Set(['shifts']);
let report = 'sales';
let savingLunch = false;
let savingClosing = false;
let sharingClosing = false;
const shareClosingButton = byId('share-closing-draft');
const loadClosingButton = byId('load-closing-draft');
const deleteClosingButton = byId('delete-closing-draft');
const sharedClosingStatus = byId('shared-closing-status');
const closingDraftToggle = byId('toggle-closing-draft');
const closingDraftDialog = byId('closing-draft-dialog');
const closingDraftOptions = byId('closing-draft-options');
let closingDraftSession;

const draftDialogCurrent = session => closingDraftSession === session && closingDraftDialog.open && view === 'closing' && date === session.day;
function selectedDraftName() {
  return closingDraftOptions.querySelector('input:checked')?.value;
}

const salesByDate = new Map();
function restoreClosing(day, record) {
  const stored = record.closing;
  const draft = structuredClone(stored.draft);
  if (formatReports(day, { ...draft, fields: { ...draft.fields, ...record.lunch?.fields } }).closing !== stored.report) {
    draft.edits.closing = stored.report;
  }
  draft.version = stored.savedAt;
  state.closing[day] = draft;
  save();
}

const salesReads = new Map();
const lunchStatus = byId('lunch-status');
const lunchReport = byId('lunch-report');
const saveLunch = byId('save-lunch');
const lunchPhoto = byId('lunch-photo-open');
const closingPhotoButton = byId('closing-photo-open');
const numberFormat = new Intl.NumberFormat('ko-KR');

function draft() {
  return state.closing[date] ||= { fields: {}, entries: [], edits: {} };
}

function reportDraft() {
  const current = draft();
  const record = salesByDate.get(date);
  const fields = { ...current.fields, ...record?.lunch?.fields };
  if (!fields.yesterdaySales && !fields.accumulated) {
    if (date.endsWith('-01')) fields.yesterdaySales = '0';
    else if (record?.previousClose) fields.yesterdaySales = record.previousClose.accumulated;
  }
  return { ...current, fields };
}

function feedback(node, message, error = false) {
  node.textContent = message;
  node.classList.toggle('error', error);
}

function renderSalesView(refresh = true) {
  if (view === 'lunch') renderLunch();
  else {
    if (closingDraftDialog.open) closingDraftDialog.close();
    feedback(byId('closing-draft-message'), '');
    feedback(sharedClosingStatus, '');
    renderClosing();
  }
  if (refresh) refreshSales(date);
}

async function refreshSales(day) {
  const token = Symbol();
  salesReads.set(day, token);
  if (view === 'lunch') feedback(lunchStatus, '저장한 점심 매출을 확인하는 중입니다.');
  if (view === 'closing') {
    updateLunchSummary();
    updateSharedClosing();
  }
  try {
    const { record } = await requestSales(day);
    if (salesReads.get(day) !== token) return;
    const local = state.closing[day];
    let restored = false;
    if (record?.closing && (!local || draftSignature(local) === '[[],[],[]]' ||
        (local.version !== record.closing.savedAt && draftSignature(local) === draftSignature(record.closing.draft)))) {
      restoreClosing(day, record);
      restored = true;
    }
    salesByDate.set(day, record);
    salesReads.delete(day);
    if (day === date && view === 'lunch' && !savingLunch) renderLunch();
    if (day === date && view === 'closing') restored ? renderClosing() : updateClosing();
    return true;
  } catch {
    if (salesReads.get(day) !== token) return;
    salesReads.delete(day);
    if (day === date && view === 'lunch') feedback(lunchStatus, '저장된 점심 매출을 확인하지 못했습니다. 다시 열어 주세요.', true);
    if (day === date && view === 'closing') { updateLunchSummary(); updateSharedClosing(); }
  }
}

function updateLunchPreview(values) {
  lunchReport.value = formatLunch(date, values);
  updateLunchPhoto();
}

function showLunchSales() {
  const sales = byId('lunchSales');
  const raw = digits(sales.value);
  sales.value = document.activeElement === sales ? raw : raw.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

const readLunch = () => Object.fromEntries(lunchKeys.map(key => [key, digits(byId(key).value)]));

function renderLunch() {
  const record = salesByDate.get(date)?.lunch;
  const values = { ...state.closing[date]?.fields, ...record?.fields, ...state.lunchDrafts[date] };
  for (const key of lunchKeys) byId(key).value = values[key] ?? '';
  showLunchSales();
  updateLunchPreview(values);
  saveLunch.disabled = savingLunch || date > today();
  feedback(lunchStatus, date > today() ? '미래 날짜에는 매출을 저장할 수 없습니다.' :
    record && !state.lunchDrafts[date] ? '저장된 점심 매출입니다.' : '');
}

for (const key of lunchKeys) {
  byId(key).addEventListener('input', event => {
    const input = event.currentTarget;
    if (!normalizeEntry(input, state.lunchDrafts[date]?.[key] ?? salesByDate.get(date)?.lunch?.fields[key] ?? '')) return;
    const fields = state.lunchDrafts[date] ||= {};
    if (!Object.hasOwn(fields, 'version')) {
      fields.version = salesByDate.get(date)?.lunch?.savedAt || null;
      fields.base = { ...salesByDate.get(date)?.lunch?.fields };
    }
    fields[key] = input.value;
    if (key === 'lunchSales') showLunchSales();
    save();
    updateLunchPreview(readLunch());
    feedback(lunchStatus, '');
  });
}
byId('lunchSales').addEventListener('focus', showLunchSales);
byId('lunchSales').addEventListener('blur', showLunchSales);

byId('lunch-form').addEventListener('submit', async event => {
  event.preventDefault();
  const day = date;
  if (day > today() || saveLunch.disabled) return;
  const local = state.lunchDrafts[day];
  const fields = readLunch();
  const text = formatLunch(day, fields);
  savingLunch = true;
  saveLunch.disabled = true;
  updateLunchPhoto();
  for (const key of lunchKeys) byId(key).readOnly = true;
  feedback(lunchStatus, '점심 매출을 저장하는 중입니다.');
  const completeCopy = prepareSavedCopy();
  let clipboard;
  let stored = false;
  try {
    const version = local && Object.hasOwn(local, 'version') ? local.version : salesByDate.get(day)?.lunch?.savedAt || null;
    const { record, status: code } = await requestSales(day + '/lunch', { fields, version, base: local?.base, edited: lunchKeys.filter(key => !local || Object.hasOwn(local, key)) });
    if (code === 409) {
      completeCopy(null);
      const labels = ['매출액', '테이블 수', '고객 수'];
      const differences = lunchKeys.flatMap((key, i) => fields[key] === record.lunch.fields[key] ? [] :
        [labels[i] + '  서버 ' + record.lunch.fields[key] + ' / 내 입력 ' + fields[key]]);
      if (day === date && window.confirm('다른 기기에서 점심을 수정했습니다.\n' + differences.join('\n') + '\n내 입력으로 다시 저장할까요?')) {
        state.lunchDrafts[day] = { ...record.lunch.fields, ...Object.fromEntries(lunchKeys.filter(key => !local || Object.hasOwn(local, key)).map(key => [key, fields[key]])), version: record.lunch.savedAt, base: record.lunch.fields };
      } else if (day === date) delete state.lunchDrafts[day];
      salesByDate.set(day, { ...record, previousClose: record.previousClose ?? salesByDate.get(day)?.previousClose });
      save();
      savingLunch = false;
      for (const key of lunchKeys) byId(key).readOnly = false;
      renderLunch();
      feedback(lunchStatus, '수치를 확인한 뒤 저장해 주세요.', true);
      return;
    }
    salesReads.delete(day);
    salesByDate.set(day, { ...record, previousClose: record.previousClose ?? salesByDate.get(day)?.previousClose });
    if (state.lunchDrafts[day] === local) delete state.lunchDrafts[day];
    save();
    stored = true;
    const merged = formatLunch(day, record.lunch.fields);
    if (merged !== text && day === date && view === 'lunch') {
      renderLunch();
    }
    clipboard = completeCopy(merged);
  } catch {
    clipboard = completeCopy(null);
  }
  const copied = await clipboard;
  savingLunch = false;
  for (const key of lunchKeys) byId(key).readOnly = false;
  saveLunch.disabled = date > today();
  updateLunchPhoto();
  if (day !== date) return;
  if (view === 'closing' && stored) updateClosing();
  if (view !== 'lunch') return;
  if (!copied) {
    lunchReport.focus();
    lunchReport.select();
  }
  feedback(lunchStatus, stored
    ? copied ? '점심 매출을 저장하고 문안을 복사했습니다.' : '점심 매출을 저장했습니다. 선택된 문안을 기기 메뉴에서 복사하세요.'
    : '저장하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.', !stored);
});

function normalizeEntry(input, previous) {
  const value = wholeNumberInput(input.value);
  if (value === null) {
    input.value = previous || '';
    input.setCustomValidity('12,500처럼 정수로 입력해 주세요.');
    input.reportValidity();
    input.setCustomValidity('');
    return false;
  }
  input.value = value;
  return true;
}

function field(id, label, value, onInput, type = 'number', hint = '') {
  const group = element('div', 'field');
  const heading = element('label', '', label);
  heading.htmlFor = id;
  const input = element(type === 'memo' ? 'textarea' : 'input');
  input.id = id;
  if (type === 'memo') {
    input.rows = 3;
    input.maxLength = 2000;
    input.placeholder = hint;
  } else {
    input.type = 'text';
    input.maxLength = type === 'number' ? 18 : 80;
    if (type === 'number') input.inputMode = 'numeric';
  }
  input.value = value ?? '';
  input.addEventListener('input', () => {
    if (type === 'number') {
      if (!normalizeEntry(input, value)) return;
      value = input.value;
    }
    onInput(input.value);
  });
  group.append(heading, input);
  return group;
}

function fields(list, wide = false) {
  const grid = element('div', wide ? 'field-grid wide' : 'field-grid');
  list.forEach(([key, label, type, hint]) => {
    const control = field(key, label, draft().fields[key], value => {
      draft().fields[key] = value;
      if (key === 'todaySales') delete draft().fields.net;
      if (key === 'yesterdaySales') {
        // An explicit correction must take precedence over an old carried/entered total.
        delete draft().fields.accumulated;
        if (draft().carry?.accumulated !== value) delete draft().carry;
      }
      save();
      updateClosing();
    }, type, hint);
    if (hint && type !== 'memo') {
      const helper = element('span', 'field-note', hint);
      helper.id = key + '-help';
      control.querySelector('input').setAttribute('aria-describedby', helper.id);
      control.append(helper);
    }
    if (key === 'yesterdaySales') {
      const input = control.querySelector('input');
      const edit = element('button', 'quiet', '이전 누적매출 수정');
      edit.type = 'button';
      edit.addEventListener('click', () => {
        // Materialize the suggested amount only for an explicit edit; keep it selectable.
        const current = reportDraft().fields.yesterdaySales;
        if (!input.value && amount(current) !== null) {
          input.value = String(current);
          input.dispatchEvent(new Event('input'));
        }
        input.focus();
        input.select();
      });
      const reset = element('button', 'quiet', '자동값으로 되돌리기');
      reset.type = 'button';
      reset.id = 'previous-sales-auto';
      reset.addEventListener('click', () => {
        if (!date.endsWith('-01') && !salesByDate.get(date)?.previousClose) return;
        delete draft().fields.yesterdaySales;
        delete draft().fields.accumulated;
        delete draft().carry;
        save();
        renderClosing();
      });
      control.append(edit, reset);
    }
    grid.append(control);
  });
  return grid;
}

function accordion(key, title, children) {
  const details = element('details', 'accordion closing-section');
  details.dataset.section = key;
  details.open = expanded.has(key);
  details.addEventListener('toggle', () => {
    if (!details.isConnected) return;
    if (details.open) expanded.add(key);
    else expanded.delete(key);
  });
  const heading = element('summary', '', title);
  const body = element('div', 'accordion-body');
  body.append(...children);
  details.append(heading, body);
  return details;
}

function renderEntries() {
  const rows = byId('event-entries');
  rows.replaceChildren();
  draft().entries.forEach((entry, index) => {
    const wrapper = element('fieldset', 'event-entry');
    wrapper.append(element('legend', '', '담당자 ' + (index + 1)));
    const grid = element('div', 'field-grid');
    const entryFields = [
      ['name', '이름', 'text'], ['teams', '참여팀', 'number'], ['guests', '참여인원', 'number'],
      ['naver', '네이버', 'number'], ['google', '구글', 'number'], ['map', '카맵', 'number'], ['friend', '카친', 'number'],
    ];
    for (const [key, label, type] of entryFields) {
      grid.append(field('entry-' + index + '-' + key, label, entry[key], value => {
        entry[key] = value;
        save();
        updateClosing();
      }, type));
    }
    const remove = element('button', 'quiet', '담당자 삭제');
    remove.type = 'button';
    remove.setAttribute('aria-label', '담당자 ' + (index + 1) + ' 삭제');
    remove.addEventListener('click', () => {
      draft().entries.splice(index, 1);
      save();
      renderEntries();
      updateClosing();
      byId('add-entry').focus();
    });
    wrapper.append(grid, remove);
    rows.append(wrapper);
  });
}

function workLogRows(text) {
  if (!text) return [{}];
  return text.split('\n').map(line => {
    const entry = /^\s*-\s*([^:]+?)\s*:\s*(.*)$/.exec(line);
    return entry ? { name: entry[1], detail: entry[2], original: line } : { detail: line, original: line };
  });
}

function workLogEditor(key, group) {
  const section = element('section', 'work-group');
  const title = element('h3', '', group + ' 근무일지');
  title.id = 'work-title-' + key;
  section.setAttribute('aria-labelledby', title.id);
  const list = element('div', 'work-entries');
  const add = element('button', 'quiet', '+ ' + group + ' 추가');
  add.type = 'button';
  const entries = workLogRows(draft().fields[key]);
  const pendingLines = draft().workLogReview?.[key] || [];

  function saveWorkLog() {
    draft().fields[key] = entries.map(entry => {
      if (entry.original !== undefined) return entry.original;
      const name = entry.name?.trim();
      const detail = entry.detail?.trim().replace(/\s*[\r\n]+\s*/g, ' ') || '';
      return name ? '- ' + name + ' : ' + detail : detail;
    }).join('\n');
    save();
    updateClosing();
  }

  function renderWorkRows() {
    list.replaceChildren(...entries.map((entry, index) => {
      const row = element('fieldset', 'work-entry');
      const label = group + ' ' + (index + 1);
      row.append(element('legend', 'visually-hidden', label));
      const prefix = key + '-shift-' + index;
      let reviewButton;
      function markReviewed() {
        const position = pendingLines.indexOf(entry.original);
        if (position >= 0) pendingLines.splice(position, 1);
        reviewButton?.remove();
      }
      const edit = property => value => {
        markReviewed();
        entry[property] = value;
        delete entry.original;
        saveWorkLog();
      };
      const name = field(prefix + '-name', '이름', entry.name, edit('name'), 'text');
      const detail = field(prefix + '-detail', '근무 내용', entry.detail, edit('detail'), 'memo');
      detail.querySelector('textarea').rows = 2;
      const remove = element('button', 'quiet', '삭제');
      remove.type = 'button';
      remove.setAttribute('aria-label', label + ' 삭제');
      remove.addEventListener('click', () => {
        markReviewed();
        entries.splice(index, 1);
        if (!entries.length) entries.push({});
        saveWorkLog();
        renderWorkRows();
        add.focus();
      });
      name.append(remove);
      row.append(name, detail);
      if (pendingLines.includes(entry.original)) {
        reviewButton = element('button', 'quiet work-review', '이전 근무 확인');
        reviewButton.type = 'button';
        reviewButton.setAttribute('aria-label', (entry.name || label) + ' 이전 근무 확인');
        reviewButton.addEventListener('click', () => {
          markReviewed();
          save();
          updateClosing();
          detail.querySelector('textarea').focus();
        });
        row.append(reviewButton);
      }
      return row;
    }));
  }

  add.addEventListener('click', () => {
    entries.push({});
    saveWorkLog();
    renderWorkRows();
    byId(key + '-shift-' + (entries.length - 1) + '-name').focus();
  });
  renderWorkRows();
  section.append(title, list, add);
  return section;
}

function renderClosing() {
  const lunch = element('div', 'lunch-summary');
  const lunchSummary = element('p', 'field-note');
  lunchSummary.id = 'closing-lunch';
  lunchSummary.setAttribute('role', 'status');
  const openLunch = element('button', 'quiet', '점심 매출 열기');
  openLunch.type = 'button';
  openLunch.addEventListener('click', () => {
    switchView('lunch', date);
    byId('lunchSales').focus();
  });
  lunch.append(lunchSummary, openLunch);
  const shiftTotals = element('p', 'field-note');
  shiftTotals.id = 'shift-totals';
  const dinnerStatus = element('p', 'field-note');
  dinnerStatus.id = 'dinner-sales-status';
  dinnerStatus.setAttribute('role', 'status');
  const eventTotals = element('p', 'field-note');
  eventTotals.id = 'event-totals';
  const entryRows = element('div', 'event-entries');
  entryRows.id = 'event-entries';
  const addEntry = element('button', 'quiet', '+ 담당자 추가');
  addEntry.type = 'button';
  addEntry.id = 'add-entry';
  addEntry.addEventListener('click', () => {
    const index = draft().entries.push({}) - 1;
    save();
    renderEntries();
    byId('entry-' + index + '-name').focus();
  });

  const paymentStatus = element('p', 'feedback');
  paymentStatus.id = 'closing-payment-status';
  closingFields.replaceChildren(
    accordion('shifts', '오늘매출 · 저녁매출', [
      fields([['todaySales', '오늘 순매출'], ['dinnerSales', '저녁매출']]),
      dinnerStatus,
      fields([
        ['yesterdaySales', '이전 누적매출', 'number', '오늘 영업 시작 전까지의 누적입니다.'],
        ['accumulated', '누적매출'],
      ]),
      lunch,
      fields([['todayTables', '하루 테이블 수'], ['dinnerTables', '저녁 테이블 수'],
        ['todayGuests', '하루 고객 수'], ['dinnerGuests', '저녁 고객 수']]),
      shiftTotals,
    ]),
    accordion('payments', '매출 정산 · 할인', [
      paymentStatus,
      fields([
        ['card', '카드매출'],
        ['gross', '총매출액'],
        ['cash', '현금매출 합계'], ['easyPay', '간편결제'],
      ]),
      element('p', 'field-note', '매출·할인·결제 금액으로 계산한 값은 빈칸에 표시됩니다. 금액이 없으면 0을 입력하세요.'),
      element('h3', '', '현금매출 상세'),
      fields([['cashPhysical', '실물'], ['cashTransfer', '계좌이체'], ['cashReceipt', '현금영수증'], ['cashOther', '일반현금']]),
      element('h3', '', '할인 상세'),
      fields([
        ['draw', '뽑기'], ['prepaid', '선결제 할인'], ['service', '서비스'],
        ['otherDiscount', '기타'], ['discount', '할인합계', 'number', '비워두면 상세 항목 합계'],
      ]),
    ]),
    accordion('event', '뽑기 이벤트', [
      fields([
        ['visitTeams', '방문팀수', 'number', '비워두면 런치 + 디너 테이블 수'],
        ['visitGuests', '방문인원수', 'number', '비워두면 런치 + 디너 고객 수'],
      ]),
      eventTotals, entryRows, addEntry,
      element('h3', '', '방문 유형'),
      fields([
        ['chinaTeams', '중국손님 팀'], ['chinaGuests', '중국손님 명'],
        ['japanTeams', '일본손님 팀'], ['japanGuests', '일본손님 명'],
        ['westTeams', '서양손님 팀'], ['westGuests', '서양손님 명'],
        ['reviewTeams', '체험단팀 팀'], ['reviewGuests', '체험단팀 명'],
      ]),
    ]),
    accordion('notes', '특이사항', [
      fields([
        ['complaints', '컴플레인', 'memo'], ['soldOut', '품절메뉴', 'memo'],
        ['broken', '깨진기물', 'memo'], ['notes', '특이사항(남은 메뉴 등 보고사항)', 'memo'],
      ], true),
    ]),
    accordion('work-log', '근무일지', [workLogEditor('staff', '직원'), workLogEditor('crew', '스탭')]),
  );
  renderEntries();
  updateClosing();
}

function updateLunchSummary() {
  const node = byId('closing-lunch');
  if (!node) return;
  const record = salesByDate.get(date)?.lunch;
  const fields = record?.fields || draft().fields;
  if (salesReads.has(date) && !record) {
    node.textContent = '저장된 점심 매출을 확인하는 중입니다.';
  } else if (!salesByDate.has(date)) {
    node.textContent = '저장된 점심 매출을 확인하지 못했습니다. 마감 화면을 다시 열어 주세요.';
  } else if (lunchKeys.some(key => digits(fields[key]) !== '')) {
    const value = key => {
      const number = digits(fields[key]);
      return number === '' ? '—' : numberFormat.format(Number(number));
    };
    node.textContent = (record ? '저장된 점심 ' : '이 기기의 점심 초안 ') + value('lunchSales') + '원 · ' +
      value('lunchTables') + '테이블 · ' + value('lunchGuests') + '명';
  } else {
    node.textContent = '저장된 점심 매출이 없습니다.';
  }
}

function updateSharedClosing() {
  const busy = sharingClosing || savingClosing || salesReads.has(date) || closingDraftSession?.loading;
  if (sharingClosing && report === 'closing') byId('copy-report').disabled = true;
  closingDraftToggle.disabled = savingClosing || sharingClosing || date > today();
  shareClosingButton.disabled = busy || date > today() || draftSignature(draft()) === emptyClosing;
  loadClosingButton.disabled = busy || !selectedDraftName();
  deleteClosingButton.disabled = loadClosingButton.disabled;
  byId('closing-draft-list').disabled = Boolean(busy);
}

function updateClosing() {
  updateSharedClosing();
  const current = reportDraft();
  const total = totals(current.fields);
  const difference = dinnerDifference(current.fields);
  const invalidToday = difference !== null && difference < 0;
  const dinnerInput = byId('dinnerSales');
  const dinnerValue = difference === null ? String(total.dinnerSales ?? '') : invalidToday ? '' : numberFormat.format(difference);
  dinnerInput.readOnly = difference !== null;
  if (dinnerInput.value !== dinnerValue) dinnerInput.value = dinnerValue;
  byId('todaySales').setAttribute('aria-invalid', String(invalidToday));
  const legacyNet = current.fields.net;
  if (!current.fields.todaySales && legacyNet && document.activeElement !== byId('todaySales')) byId('todaySales').value = legacyNet;
  feedback(byId('dinner-sales-status'), invalidToday ? '오늘 순매출은 점심매출보다 작을 수 없습니다.' : difference !== null
    ? '오늘매출에서 점심매출을 뺐습니다.' : digits(current.fields.todaySales) !== ''
      ? '점심매출이 저장되면 저녁매출을 계산합니다.' : '', invalidToday);
  const accumulated = accumulatedSales(current.fields);
  const entered = draft().fields.yesterdaySales;
  const imported = draft().carry;
  const prior = imported && entered === imported.accumulated ? imported :
    !entered && !draft().fields.accumulated ? salesByDate.get(date)?.previousClose : null;
  showCalculatedAmount(byId('yesterdaySales'), entered, current.fields.yesterdaySales);
  byId('yesterdaySales-help').textContent = (prior ? prior.date + ' 마감 기준' :
    date.endsWith('-01') && !entered && !draft().fields.accumulated ? '이번 달 첫날 · 0원부터 시작' : '오늘 영업 전 누적액') +
    ' · 금액을 직접 입력하거나 수정 버튼을 누르세요.';
  byId('previous-sales-auto').hidden = !(amount(entered) !== null || amount(draft().fields.accumulated) !== null) ||
    (!date.endsWith('-01') && !salesByDate.get(date)?.previousClose);
  const accumulatedInput = byId('accumulated');
  const accumulatedValue = accumulated === null ? String(current.fields.accumulated ?? '') : numberFormat.format(accumulated);
  accumulatedInput.readOnly = accumulated !== null;
  if (accumulatedInput.value !== accumulatedValue) accumulatedInput.value = accumulatedValue;
  const autofill = {
    ...total,
    todaySales: total.sales,
    todayTables: total.tables,
    todayGuests: total.guests,
    visitTeams: total.tables,
    visitGuests: total.guests,
  };
  for (const key of ['todaySales', 'todayTables', 'todayGuests', 'dinnerTables', 'dinnerGuests',
    'gross', 'discount', 'card', 'cash', 'easyPay', 'visitTeams', 'visitGuests']) {
    showCalculatedAmount(byId(key), current.fields[key], autofill[key]);
  }
  const warning = closingBalanceWarning(current.fields, total);
  feedback(byId('closing-payment-status'), warning, Boolean(warning));
  const s = summarizeEvent(current.entries);
  updateLunchSummary();
  const shiftSummary = [[total.sales, '원'], [total.tables, '테이블'], [total.guests, '명']]
    .filter(([value]) => value !== '').map(([value, unit]) => numberFormat.format(Number(value)) + unit);
  byId('shift-totals').textContent = shiftSummary.length ? '일일 합계 ' + shiftSummary.join(' · ') :
    '런치와 디너를 입력하면 합계가 표시됩니다.';
  const participants = [s.teams !== '' && s.teams + '팀', s.guests !== '' && s.guests + '명'].filter(Boolean);
  byId('event-totals').textContent = participants.length ? '참여 합계 ' + participants.join(' · ') : '';
  updateReport();
}

function lunchPhotoValues() {
  if (view !== 'lunch' || date > today() || savingLunch) return null;
  return readLunch();
}

function updateLunchPhoto() {
  lunchPhoto.hidden = !emptyPhotoFields('lunch', lunchPhotoValues()).length;
}

lunchPhoto.addEventListener('click', () => {
  const day = date;
  closingPhoto.open({
    mode: 'lunch', period: day,
    values: () => day === date ? lunchPhotoValues() : null,
    onApply(values) {
      for (const [key, value] of Object.entries(values)) {
        const input = byId(key);
        input.value = value;
        input.dispatchEvent(new Event('input'));
      }
      feedback(lunchStatus, '빈칸 ' + Object.keys(values).length + '개를 채웠습니다. 수치를 확인하고 저장하세요.');
    },
  });
});

function closingPhotoValues() {
  if (view !== 'closing' || savingClosing) return null;
  const values = reportDraft().fields;
  if (isBlank(values.todaySales) && !isBlank(values.net)) values.todaySales = values.net;
  for (const [key] of emptyPhotoFields('closing', values)) {
    const input = byId(key);
    if (input?.hasAttribute('data-calculated') || input?.readOnly) values[key] = input.value || input.placeholder || '자동';
  }
  for (const key of lunchKeys) {
    const local = state.lunchDrafts[date]?.[key];
    if (isBlank(values[key]) && !isBlank(local)) values[key] = local;
  }
  return values;
}

closingPhotoButton.addEventListener('click', () => {
  const day = date;
  const status = byId('closing-photo-status');
  feedback(status, '');
  closingPhoto.open({
    mode: 'closing', period: day,
    values: () => day === date ? closingPhotoValues() : null,
    onApply(fields) {
      if (Object.hasOwn(fields, 'todaySales')) delete draft().fields.net;
      Object.assign(draft().fields, fields);
      save();
      renderClosing();
      feedback(status, '빈칸 ' + Object.keys(fields).length + '개를 채웠습니다.');
    },
  });
});

function updateClosingPhoto() {
  closingPhotoButton.hidden = !emptyPhotoFields('closing', closingPhotoValues()).length;
}

function updateReport() {
  updateClosingPhoto();
  const current = reportDraft();
  const fields = current.fields;
  const payment = totals(fields);
  const showChecks = report !== 'event';
  byId('closing-checks').hidden = !showChecks;
  const money = value => value === null ? '—' : numberFormat.format(value) + '원';
  byId('closing-check-sales').textContent = money(amount(payment.sales));
  byId('closing-check-accumulated').textContent = money(closingAccumulated(fields));
  const warning = closingBalanceWarning(fields, payment);
  const [net, card, cash, easyPay] = ['net', 'card', 'cash', 'easyPay'].map(key => amount(payment[key]));
  const balance = byId('closing-check-balance');
  const tenderDifference = [net, card, cash, easyPay].includes(null) ? null : net - card - cash - easyPay;
  balance.textContent = tenderDifference === null ? warning ? '확인 필요' : '미확인' : money(tenderDifference);
  balance.classList.toggle('error', Boolean(warning));
  byId('closing-difference').textContent = showChecks ? closingIssue(fields) : '';
  const pending = Object.values(current.workLogReview || {}).reduce((sum, lines) => sum + lines.length, 0);
  byId('closing-work-review').textContent = report === 'closing' && pending ? '근무일지 확인 ' + pending + '줄' : '';
  const edited = Object.hasOwn(current.edits, report);
  byId('report-label').textContent = reportNames[report];
  const generated = formatReports(date, current)[report];
  const bases = draft().editBases ||= {};
  const result = edited ? reconcileReport(current.edits[report], bases[report] ?? generated, generated) : { text: generated };
  const text = result.text;
  if (edited && (bases[report] !== generated || text !== current.edits[report])) {
    draft().edits[report] = text;
    bases[report] = generated;
    save();
  }
  if (reportText.value !== text) reportText.value = text;
  byId('closing-band').hidden = report === 'event';
  byId('regenerate').hidden = !edited;
  byId('report-note').textContent = edited
    ? '직접 쓴 내용은 유지하고 연결된 수치는 갱신합니다.'
    : report === 'closing' ? '복사할 때 정산 수치와 문안을 서버에 저장합니다.' : '문안을 직접 수정한 뒤 복사할 수 있습니다.';
  const button = byId('copy-report');
  button.textContent = report === 'closing' ? '저장·복사' : '문안 복사';
  button.disabled = savingClosing || closingCopyBlocked(current.fields);
  feedback(byId('copy-status'), '');
}

function closingCopyBlocked(fields) {
  return (report === 'closing' && (sharingClosing || date > today() || Boolean(closingIssue(fields)))) || (report !== 'event' && (dinnerDifference(fields) ?? 0) < 0);
}

function selectReport(next) {
  report = next;
  document.querySelectorAll('[data-report]').forEach(button => {
    button.setAttribute('aria-pressed', button.dataset.report === next);
  });
  updateReport();
}

document.querySelectorAll('[data-report]').forEach(button => {
  button.addEventListener('click', () => selectReport(button.dataset.report));
});

reportText.addEventListener('input', () => {
  (draft().editBases ||= {})[report] = formatReports(date, reportDraft())[report];
  draft().edits[report] = reportText.value;
  byId('copy-report').disabled = savingClosing || closingCopyBlocked(reportDraft().fields);
  byId('regenerate').hidden = false;
  byId('report-note').textContent = '직접 쓴 내용은 유지하고 연결된 수치는 갱신합니다.';
  byId('copy-status').textContent = '';
  save();
});
byId('regenerate').addEventListener('click', () => {
  if (!window.confirm('직접 편집한 문안을 지우고 입력값으로 만든 양식을 불러올까요?')) return;
  delete draft().edits[report];
  save();
  updateReport();
  reportText.focus();
});
byId('copy-report').addEventListener('click', async event => {
  const button = event.currentTarget;
  const status = byId('copy-status');
  const day = date;
  const kind = report;
  let text = reportText.value;
  if (Object.hasOwn(draft().edits, kind)) {
    const generated = formatReports(day, reportDraft())[kind];
    const checked = reconcileReport(text, generated, generated, true);
    if (checked.conflicts.length) {
      if (!window.confirm(checked.conflicts.join('\n') + '\n입력칸 수치로 맞춰 계속할까요? 취소하면 문안으로 돌아갑니다.')) return;
      text = reportText.value = draft().edits[kind] = checked.text;
      save();
    }
  }
  const final = kind === 'closing';
  if (final && (sharingClosing || closingIssue(reportDraft().fields))) return;
  const before = salesByDate.get(day);
  if (final && (!before || salesReads.has(day))) {
    if (salesReads.has(day)) feedback(status, '점심 매출을 확인 중입니다. 잠시 후 다시 눌러 주세요.');
    else {
      refreshSales(day);
      feedback(status, '점심 매출을 다시 확인 중입니다. 확인 후 다시 눌러 주세요.');
    }
    return;
  }
  if (final && !text.trim()) {
    feedback(status, '저장할 마감정산 문안을 입력해 주세요.', true);
    return;
  }
  const sharedVersion = before?.sharedDraft?.savedAt || null;
  if (final && sharedVersion && draft().sharedVersion !== sharedVersion &&
      !window.confirm('다른 기기에서 저장한 임시 저장본이 있습니다. 지금 화면의 내용으로 마감할까요?')) return;
  const completeCopy = final ? prepareSavedCopy() : null;
  let clipboard = final ? null : copyText(text);
  let saved = false;
  let conflict = false;
  let draftConflict = false;
  if (final) {
    savingClosing = true;
    updateClosingPhoto();
    updateSharedClosing();
    button.disabled = true;
    feedback(status, '마감정산을 저장하는 중입니다.');
    try {
      const { record, status: code } = await requestSales(day + '/closing', {
        report: text,
        draft: reportDraft(),
        lunchVersion: before.lunch?.savedAt || null,
        closingVersion: draft().version || null,
        sharedDraftVersion: sharedVersion,
      });
      salesReads.delete(day);
      salesByDate.set(day, { ...record, previousClose: record.previousClose ?? salesByDate.get(day)?.previousClose });
      if (code === 422) {
        completeCopy(null);
        feedback(status, record.issue || '정산 수치를 확인해 주세요.', true);
        return;
      }
      conflict = code === 409;
      draftConflict = conflict && sharedVersion !== (record.sharedDraft?.savedAt || null);
      saved = !conflict;
      if (conflict) completeCopy(null);
      if (saved) {
        state.closing[day].version = record.closing.savedAt;
        delete state.closing[day].sharedVersion;
        save();
        clipboard = completeCopy(record.closing.report);
      }
    } catch {
      completeCopy(null);
    } finally {
      savingClosing = false;
      updateClosingPhoto();
      if (view === 'closing') updateSharedClosing();
      button.disabled = closingCopyBlocked(reportDraft().fields);
    }
  }
  const copied = await clipboard;
  if (view !== 'closing' || day !== date || kind !== report) return;
  if (conflict) {
    const current = salesByDate.get(day);
    if (!draftConflict && current.closing && window.confirm('다른 마감 저장본이 있습니다. 이 기기의 초안을 서버 기록으로 바꿔 확인할까요?')) {
      restoreClosing(day, current);
      renderClosing();
    }
    updateClosing();
    feedback(status, draftConflict ? '다른 기기에서 새 임시 저장본을 만들었습니다. 내용을 확인한 뒤 다시 눌러 주세요.' :
      '다른 기기에서 점심 매출 또는 마감정산을 저장했습니다. 최신 수치와 문안을 확인하고 다시 눌러 주세요.', true);
    return;
  }
  if (!copied) {
    reportText.focus();
    reportText.select();
  }
  const copyMessage = kind === 'event'
    ? copied ? '복사했습니다. 카톡에 붙여넣으세요.' : '선택된 문안을 기기 메뉴에서 복사하세요.'
    : copied ? '문안을 복사했습니다.' : '선택된 문안을 기기 메뉴에서 복사하세요.';
  feedback(status, !final ? copyMessage : saved ? '마감정산을 서버에 저장했습니다. ' + copyMessage
    : '마감정산을 저장하지 못했습니다. 연결을 확인하고 다시 눌러 주세요.', final && !saved);
});

function draftSignature(value) {
  const present = fields => Object.entries(fields).filter(([, text]) => text !== '').sort();
  const fields = present(value.fields).filter(([key]) => !lunchKeys.includes(key));
  return JSON.stringify([fields, value.entries.map(present).filter(entry => entry.length), present(value.edits)]);
}

async function renderDraftSaves(session, selectedAt) {
  const { record } = await requestSales(session.day + '/draft');
  if (!draftDialogCurrent(session)) return;
  closingDraftOptions.replaceChildren(...record.map(({ name, savedAt }) => {
    const row = element('label');
    const input = element('input');
    input.type = 'radio';
    input.name = 'closing-draft-file';
    input.value = name;
    input.dataset.savedAt = savedAt;
    input.checked = savedAt === selectedAt;
    row.append(input, element('span', '', name));
    return row;
  }));
  byId('closing-draft-list').hidden = !record.length;
  return record;
}

closingDraftToggle.addEventListener('click', async () => {
  const session = closingDraftSession = { day: date, loading: true };
  closingDraftOptions.replaceChildren();
  byId('closing-draft-date').textContent = date + ' 업무일';
  byId('closing-draft-list').hidden = true;
  feedback(sharedClosingStatus, '저장 목록을 불러오는 중입니다.');
  feedback(byId('closing-draft-message'), '');
  closingDraftDialog.showModal();
  updateSharedClosing();
  try {
    const items = await renderDraftSaves(session);
    if (items) feedback(sharedClosingStatus, items.length ? '' : '이 날짜의 임시 저장본이 없습니다.');
  } catch {
    if (draftDialogCurrent(session)) feedback(sharedClosingStatus, '저장 목록을 불러오지 못했습니다.', true);
  } finally {
    session.loading = false;
    if (draftDialogCurrent(session)) updateSharedClosing();
  }
});

closingDraftDialog.addEventListener('close', () => {
  if (closingDraftDialog.open) return;
  closingDraftSession = null;
  if (view === 'closing') updateSharedClosing();
});
closingDraftOptions.addEventListener('change', updateSharedClosing);

deleteClosingButton.addEventListener('click', async () => {
  const session = closingDraftSession;
  const selected = closingDraftOptions.querySelector('input:checked');
  if (!session || !selected || !draftDialogCurrent(session) || deleteClosingButton.disabled) return;
  const { day } = session;
  const name = selected.value;
  if (!window.confirm(name + ' 임시 저장본을 삭제할까요?')) return;
  session.loading = true;
  updateSharedClosing();
  feedback(sharedClosingStatus, '임시 저장본을 삭제하는 중입니다.');
  try {
    const { record } = await requestSales(day + '/draft/' + encodeURIComponent(name), undefined, 'DELETE');
    salesReads.delete(day);
    salesByDate.set(day, { ...record, previousClose: salesByDate.get(day)?.previousClose });
    const local = state.closing[day];
    if (local?.sharedVersion === selected.dataset.savedAt) {
      delete local.sharedVersion;
      save();
    }
    if (!draftDialogCurrent(session)) return;
    selected.closest('label').remove();
    byId('closing-draft-list').hidden = !closingDraftOptions.childElementCount;
    feedback(sharedClosingStatus, '임시 저장본을 삭제했습니다.');
    try { await renderDraftSaves(session); }
    catch {
      if (draftDialogCurrent(session)) feedback(sharedClosingStatus, '삭제했습니다. 최신 목록을 보려면 창을 다시 여세요.');
    }
  } catch {
    if (draftDialogCurrent(session)) feedback(sharedClosingStatus, '임시 저장본을 삭제하지 못했습니다. 다시 시도해 주세요.', true);
  } finally {
    session.loading = false;
    if (draftDialogCurrent(session)) updateSharedClosing();
  }
});

shareClosingButton.addEventListener('click', async () => {
  const session = closingDraftSession;
  if (!session || !draftDialogCurrent(session) || shareClosingButton.disabled) return;
  const { day } = session;
  const current = draft();
  const fingerprint = draftSignature(current);
  const payload = {
    draft: structuredClone(current),
    version: current.sharedVersion || null,
    closingVersion: current.version || null,
    requestId: crypto.randomUUID(),
  };
  sharingClosing = true;
  updateSharedClosing();
  feedback(sharedClosingStatus, '임시 저장 중입니다.');
  const receive = result => {
    if (!result.record) return;
    salesReads.delete(day);
    salesByDate.set(day, { ...result.record, previousClose: result.record.previousClose ?? salesByDate.get(day)?.previousClose });
  };
  try {
    let result = await requestSales(day + '/draft', payload);
    receive(result);
    if (result.status === 409 && draftDialogCurrent(session) && draft() === current && draftSignature(current) === fingerprint &&
        payload.closingVersion === (result.record?.closing?.savedAt || null) &&
        window.confirm('다른 기기의 저장본이 있습니다. 지금 입력한 내용도 새로 임시 저장할까요?')) {
      result = await requestSales(day + '/draft', { ...payload, version: result.record.sharedDraft?.savedAt || null });
      receive(result);
    }
    const saved = result.status === 200 ? result.record.savedDraft || result.record.sharedDraft : null;
    if (saved && state.closing[day] === current) {
      current.sharedVersion = saved.savedAt;
      save();
    }
    if (!draftDialogCurrent(session)) return;
    if (!saved) {
      feedback(sharedClosingStatus, result.status === 409 ? '최근 저장본을 확인한 뒤 다시 시도해 주세요.' : '임시 저장할 내용을 입력해 주세요.', true);
      return;
    }
    feedback(sharedClosingStatus, '서버에 임시 저장했습니다.');
    try { await renderDraftSaves(session, saved.savedAt); }
    catch {
      if (draftDialogCurrent(session)) feedback(sharedClosingStatus, '임시 저장했습니다. 목록을 다시 열면 새 저장본을 볼 수 있습니다.');
    }
  } catch {
    if (draftDialogCurrent(session)) feedback(sharedClosingStatus, '임시 저장하지 못했습니다. 다시 시도해 주세요.', true);
  } finally {
    sharingClosing = false;
    if (view === 'closing') {
      updateSharedClosing();
      byId('copy-report').disabled = savingClosing || closingCopyBlocked(reportDraft().fields);
    }
  }
});

loadClosingButton.addEventListener('click', async () => {
  const session = closingDraftSession;
  const name = selectedDraftName();
  if (!session || !name || !draftDialogCurrent(session) || loadClosingButton.disabled) return;
  const { day } = session;
  session.loading = true;
  updateSharedClosing();
  feedback(sharedClosingStatus, '임시 저장본을 불러오는 중입니다.');
  try {
    const [{ record: selected }, loaded] = await Promise.all([
      requestSales(day + '/draft/' + encodeURIComponent(name)),
      refreshSales(day),
    ]);
    if (!draftDialogCurrent(session)) return;
    if (!loaded) throw new Error('Current closing not verified');
    const latest = salesByDate.get(day);
    const version = latest?.closing?.savedAt || null;
    const local = draftSignature(draft());
    const replaced = local !== emptyClosing && local !== draftSignature(selected.draft);
    const finalized = version !== selected.closingVersion;
    if ((replaced || finalized) && !window.confirm(finalized
      ? '최종 마감 저장본이 바뀌었습니다. 선택한 임시 저장본을 편집 화면에 불러올까요?'
      : '화면에 입력한 내용을 선택한 임시 저장본으로 바꿀까요?')) {
      feedback(sharedClosingStatus, '');
      return;
    }
    state.closing[day] = { ...structuredClone(selected.draft), version, sharedVersion: latest?.sharedDraft ? selected.savedAt : null };
    save();
    closingDraftDialog.close();
    renderClosing();
    feedback(byId('closing-draft-message'), name + ' 임시 저장본을 불러왔습니다.');
  } catch {
    if (draftDialogCurrent(session)) feedback(sharedClosingStatus, '임시 저장본을 불러오지 못했습니다. 다시 시도해 주세요.', true);
  } finally {
    session.loading = false;
    if (draftDialogCurrent(session)) updateSharedClosing();
  }
});

const savedClosingReview = byId('saved-closing-review');
let reviewedClosing;
const carryOptions = { soldOut: byId('carry-sold-out'), notes: byId('carry-notes') };
byId('copy-saved-closing').addEventListener('click', async () => {
  const field = byId('saved-closing-text');
  const copied = await copyText(field.value);
  if (!savedClosingReview.open) return;
  if (!copied) { field.focus(); field.select(); }
  feedback(byId('saved-closing-status'), copied ? '문안을 복사했습니다.' : '선택된 문안을 기기 메뉴에서 복사하세요.');
});
savedClosingReview.addEventListener('close', async () => {
  const reviewed = reviewedClosing;
  reviewedClosing = null;
  if (!reviewed || date !== reviewed.day || view !== 'closing') return;
  const { record, day } = reviewed;
  if (savedClosingReview.returnValue === 'carry') {
    const checkedNotes = Object.entries(carryOptions).filter(([, input]) => input.checked).map(([key]) => key);
    const loaded = await refreshSales(day);
    if (day !== date || view !== 'closing' || savingClosing || sharingClosing) return;
    if (!loaded && !salesByDate.has(day)) {
      feedback(byId('latest-closing-status'), '현재 초안을 확인하지 못했습니다. 다시 시도해 주세요.', true);
      return;
    }
    state.closing[day] = carryClosingTemplate(day, draft(), record, checkedNotes);
    save();
    renderClosing();
    selectReport('closing');
    feedback(byId('latest-closing-status'), record.date + ' 마감에서 ' + day + ' 초안의 빈칸을 채웠습니다.');
    return;
  }
  if (savedClosingReview.returnValue !== 'edit') return;
  const existing = state.closing[record.date];
  if (existing && draftSignature(existing) !== emptyClosing && draftSignature(existing) !== draftSignature(record.closing.draft) &&
      !window.confirm('이 날짜에 기기 초안이 있습니다. 저장된 마감정산으로 바꿀까요?')) return;
  restoreClosing(record.date, record);
  salesByDate.set(record.date, record);
  selectDate(record.date);
  selectReport('closing');
});

byId('latest-closing').addEventListener('click', async event => {
  const button = event.currentTarget;
  const status = byId('latest-closing-status');
  const day = date;
  if (savingClosing || day > today()) return;
  button.disabled = true;
  feedback(status, '최근 마감정산을 불러오는 중입니다.');
  try {
    const { record } = await requestSales('latest?before=' + encodeURIComponent(day));
    if (day !== date || view !== 'closing' || savingClosing) return;
    if (!record) {
      feedback(status, '선택한 날짜보다 앞서 저장된 마감정산이 없습니다.');
      return;
    }
    reviewedClosing = { record, day };
    byId('saved-closing-date').textContent = record.date + ' 업무일';
    byId('saved-closing-text').value = record.closing.report;
    const priorFields = record.closing.draft.fields;
    for (const [key, input] of Object.entries(carryOptions)) {
      input.checked = false;
      input.parentElement.hidden = !priorFields[key]?.trim() || Object.hasOwn(draft().fields, key);
      input.nextElementSibling.textContent = (key === 'soldOut' ? '품절 메뉴 · ' : '특이사항 · ') + (priorFields[key] || '');
    }
    byId('saved-closing-options').hidden = Object.values(carryOptions).every(input => input.parentElement.hidden);
    feedback(byId('saved-closing-status'), '');
    feedback(status, '');
    savedClosingReview.returnValue = '';
    savedClosingReview.showModal();
  } catch {
    if (day === date && view === 'closing') feedback(status, '최근 마감정산을 불러오지 못했습니다. 다시 시도해 주세요.', true);
  } finally {
    button.disabled = false;
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (view === 'lunch' || view === 'closing') refreshSales(date);
});

updateWorkDateNote();
orders.render();
orders.refresh(true);

const liquidURL = document.querySelector('meta[name="italyguksi-liquid-ui"]')?.content;
if (liquidURL) {
  import(liquidURL).then(module => module.enhanceOperations(orders))
    .catch(error => console.error('이태리국시 Liquid Glass', error));
}
