import { accumulatedSales, digits, dinnerDifference, formatLunch, formatReports, summarizeEvent, totals } from './reports.js';
import { wholeNumberInput, paymentWarning, showCalculatedAmount } from './sales-calculation.mjs';
import { reconcileReport } from './report-edit.mjs';
import { initOrders } from './orders.js';
import { copyText, prepareSavedCopy, lunchKeys, requestSales } from './sales.js';



import { isBlank } from './photo-fields.mjs';
import { initBandShare } from './band-share.js';

const byId = id => document.getElementById(id);
const storageKey = 'italyguksi.workspace.v1';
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
new ResizeObserver(() => {
  const height = taskMenu.getBoundingClientRect().height;
  document.documentElement.style.setProperty('--task-menu-height', height + 'px');
}).observe(taskMenu);

function switchView(next) {
  const orderNote = byId('storage-note');
  const scrolled = taskMenu.getBoundingClientRect().top <= Number.parseFloat(getComputedStyle(taskMenu).top) + 1;
  const ordering = next === 'orders';
  const usesWorkDate = next !== 'history' && next !== 'monthly';
  view = next;
  orderNote.hidden = !ordering;
  byId('date-control').hidden = !usesWorkDate;
  byId('order-workspace').hidden = !ordering;
  if (usesWorkDate) {
    date = next === 'staff' ? dates.staff || today() : dates[ordering ? 'orders' : 'closing'];
    dateInput.value = date;
  }
  document.querySelectorAll('[data-view]').forEach(button => {
    const active = button.dataset.view === next;
    button.setAttribute('aria-pressed', active);
    byId(button.dataset.view).hidden = !active;
  });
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
  if (scrolled) (ordering ? orderNote : byId(next)).scrollIntoView({ block: 'start' });
}

function selectDate(next, refresh = true) {
  date = next;
  dateInput.value = date;
  const dateKey = view === 'staff' ? 'staff' : view === 'orders' ? 'orders' : 'closing';
  dates[dateKey] = date;
  state.lastUsedOn = today();
  state.dates = dates;
  save();
  byId('latest-closing-status').textContent = '';
  byId('closing-photo-status').textContent = '';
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
const numberFormat = new Intl.NumberFormat('ko-KR');
const lunchBand = initBandShare({
  root: byId('lunch-band'), element, feedback,
  getScope: () => view === 'lunch' ? date : null,
  getText: () => lunchReport.value,
});
const closingBand = initBandShare({
  root: byId('closing-band'), element, feedback,
  getScope: () => view === 'closing' && report !== 'event' ? date + '/' + report : null,
  getText: () => reportText.value,
});

function draft() {
  return state.closing[date] ||= { fields: {}, entries: [], edits: {} };
}

function reportDraft() {
  const current = draft();
  const record = salesByDate.get(date);
  const fields = { ...current.fields, ...record?.lunch?.fields };
  if (!fields.yesterdaySales && !fields.accumulated && record?.previousClose) fields.yesterdaySales = record.previousClose.accumulated;
  return { ...current, fields };
}

function feedback(node, message, error = false) {
  node.textContent = message;
  node.classList.toggle('error', error);
}

function renderSalesView(refresh = true) {
  if (view === 'lunch') renderLunch();
  else renderClosing();
  if (refresh) refreshSales(date);
}

async function refreshSales(day) {
  const token = Symbol();
  salesReads.set(day, token);
  if (view === 'lunch') feedback(lunchStatus, '저장한 점심 매출을 확인하는 중입니다.');
  if (view === 'closing') updateLunchSummary();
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
  } catch {
    if (salesReads.get(day) !== token) return;
    salesReads.delete(day);
    if (day === date && view === 'lunch') feedback(lunchStatus, '저장된 점심 매출을 확인하지 못했습니다. 다시 열어 주세요.', true);
    if (day === date && view === 'closing') updateLunchSummary();
  }
}

function updateLunchPreview(values) {
  lunchReport.value = formatLunch(date, values);
  lunchBand.refresh();
}

function renderLunch() {
  const record = salesByDate.get(date)?.lunch;
  const values = { ...state.closing[date]?.fields, ...record?.fields, ...state.lunchDrafts[date] };
  for (const key of lunchKeys) byId(key).value = values[key] ?? '';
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
    save();
    updateLunchPreview(Object.fromEntries(lunchKeys.map(name => [name, byId(name).value])));
    feedback(lunchStatus, '');
  });
}

byId('lunch-form').addEventListener('submit', async event => {
  event.preventDefault();
  const day = date;
  if (day > today() || saveLunch.disabled) return;
  const local = state.lunchDrafts[day];
  const fields = Object.fromEntries(lunchKeys.map(key => [key, byId(key).value]));
  const text = formatLunch(day, fields);
  let bandDraft = lunchBand.snapshot(text);
  savingLunch = true;
  saveLunch.disabled = true;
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
      renderLunch(); bandDraft = lunchBand.snapshot(merged);
    }
    clipboard = completeCopy(merged);
  } catch {
    clipboard = completeCopy(null);
  }
  const copied = await clipboard;
  savingLunch = false;
  for (const key of lunchKeys) byId(key).readOnly = false;
  saveLunch.disabled = date > today();
  if (day !== date) return;
  if (view === 'closing' && stored) updateClosing();
  if (view !== 'lunch') return;
  if (!copied) {
    lunchReport.focus();
    lunchReport.select();
  }
  feedback(lunchStatus, stored
    ? copied ? '점심 매출을 저장하고 밴드 문안을 복사했습니다.' : '점심 매출을 저장했습니다. 밴드에서 문안을 확인해 주세요.'
    : '저장하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.', !stored);
  if (stored) lunchBand.openPrepared(bandDraft);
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
      save();
      updateClosing();
    }, type, hint);
    if (hint && type !== 'memo') {
      const helper = element('span', 'field-note', hint);
      helper.id = key + '-help';
      control.querySelector('input').setAttribute('aria-describedby', helper.id);
      control.append(helper);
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
      const edit = property => value => {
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
        entries.splice(index, 1);
        if (!entries.length) entries.push({});
        saveWorkLog();
        renderWorkRows();
        add.focus();
      });
      name.append(remove);
      row.append(name, detail);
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
    switchView('lunch');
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

  closingFields.replaceChildren(
    accordion('shifts', '오늘매출 · 저녁매출', [
      lunch,
      fields([['todaySales', '오늘매출'], ['dinnerSales', '저녁매출']]),
      dinnerStatus,
      fields([['todayTables', '하루 테이블 수'], ['dinnerTables', '저녁 테이블 수'],
        ['todayGuests', '하루 고객 수'], ['dinnerGuests', '저녁 고객 수']]),
      shiftTotals,
    ]),
    accordion('payments', '매출 정산 · 할인', [
      fields([
        ['yesterdaySales', '어제매출', 'number', '어제까지의 누적매출'],
        ['accumulated', '누적 매출', 'number', '어제매출과 오늘매출을 자동으로 합산합니다.'], ['card', '카드매출'],
        ['gross', '총매출액'], ['net', '순매출액'],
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

function updateClosing() {
  const current = reportDraft();
  const total = totals(current.fields);
  const difference = dinnerDifference(current.fields);
  const invalidToday = difference !== null && difference < 0;
  const dinnerInput = byId('dinnerSales');
  const dinnerValue = difference === null ? String(total.dinnerSales ?? '') : invalidToday ? '' : numberFormat.format(difference);
  dinnerInput.readOnly = difference !== null;
  if (dinnerInput.value !== dinnerValue) dinnerInput.value = dinnerValue;
  byId('todaySales').setAttribute('aria-invalid', String(invalidToday));
  feedback(byId('dinner-sales-status'), invalidToday ? '오늘매출은 점심매출보다 작을 수 없습니다.' : difference !== null
    ? '오늘매출에서 점심매출을 뺐습니다.' : digits(current.fields.todaySales) !== ''
      ? '점심매출이 저장되면 저녁매출이 자동으로 계산됩니다.' : '오늘매출을 입력하면 점심매출을 빼서 계산합니다.', invalidToday);
  const accumulated = accumulatedSales(current.fields);
  const prior = salesByDate.get(date)?.previousClose;
  const carry = prior && !draft().fields.yesterdaySales && !draft().fields.accumulated;
  showCalculatedAmount(byId('yesterdaySales'), draft().fields.yesterdaySales, carry ? prior.accumulated : null);
  byId('yesterdaySales-help').textContent = carry ? prior.date + ' 마감 기준 · ' + numberFormat.format(prior.accumulated) + '원' : '어제까지의 누적매출';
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
    'gross', 'net', 'discount', 'card', 'cash', 'easyPay', 'visitTeams', 'visitGuests']) {
    showCalculatedAmount(byId(key), current.fields[key], autofill[key]);
  }
  byId('closing-difference').textContent = paymentWarning(total);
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

byId('lunch-photo-open').addEventListener('click', () => {
  const day = date;
  closingPhoto.open({
    mode: 'lunch', period: day,
    values: () => day === date && view === 'lunch' ? Object.fromEntries(lunchKeys.map(key => [key, byId(key).value])) : null,
    async onApply(values, file) {
      for (const [key, value] of Object.entries(values)) {
        const input = byId(key);
        input.value = value;
        input.dispatchEvent(new Event('input'));
      }
      if (file) await lunchBand.setReadPhoto(day, file);
      feedback(lunchStatus, '점심 사진을 반영했습니다. 수치를 확인하고 저장하세요.');
    },
  });
});

byId('closing-photo-open').addEventListener('click', () => {
  const day = date;
  const bandScope = day + '/' + (report === 'sales' ? 'sales' : 'closing');
  const status = byId('closing-photo-status');
  feedback(status, '');
  closingPhoto.open({
    mode: 'closing', period: day,
    canReplace(key) {
      if (key === 'accumulated') return accumulatedSales(reportDraft().fields) === null;
      if (key === 'dinnerSales') return dinnerDifference(reportDraft().fields) === null;
      return !lunchKeys.includes(key) || (isBlank(salesByDate.get(day)?.lunch?.fields[key]) && isBlank(state.lunchDrafts[day]?.[key]));
    },
    values() {
      if (view !== 'closing' || day !== date) return null;
      const values = reportDraft().fields;
      const accumulated = accumulatedSales(values);
      if (accumulated !== null) values.accumulated = String(accumulated);
      const dinner = dinnerDifference(values);
      if (dinner !== null) values.dinnerSales = dinner < 0 ? '' : String(dinner);
      for (const key of lunchKeys) {
        const local = state.lunchDrafts[day]?.[key];
        if (isBlank(values[key]) && !isBlank(local)) values[key] = local;
      }
      return values;
    },
    async onApply(fields, photo) {
      const count = Object.keys(fields).length;
      if (count) {
        Object.assign(draft().fields, fields);
        save();
        renderClosing();
      }
      if (photo) await closingBand.setReadPhoto(bandScope, photo);
      feedback(status, count ? count + '개 값을 반영했습니다.' : '최신 사진을 첨부했습니다.');
    },
  });
});

function updateReport() {
  const current = reportDraft();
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
  closingBand.refresh();
  byId('regenerate').hidden = !edited;
  byId('report-note').textContent = edited
    ? '직접 쓴 내용은 유지하고 연결된 수치는 갱신합니다.'
    : report === 'closing' ? '복사할 때 정산 수치와 문안을 서버에 저장합니다.' : '문안을 직접 수정한 뒤 복사할 수 있습니다.';
  const button = byId('copy-report');
  button.textContent = report === 'closing' ? '저장·복사 후 밴드 열기' : report === 'sales' ? '복사하고 밴드 열기' : '문안 복사';
  button.disabled = savingClosing || closingCopyBlocked(current.fields);
  feedback(byId('copy-status'), '');
}

function closingCopyBlocked(fields) {
  return (report === 'closing' && (date > today() || draftSignature(draft()) === '[[],[],[]]')) || (report !== 'event' && (dinnerDifference(fields) ?? 0) < 0);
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
  closingBand.refresh();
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
  const bandDraft = kind !== 'event' ? closingBand.snapshot(text) : null;
  const completeCopy = final ? prepareSavedCopy() : null;
  let clipboard = final ? null : copyText(text);
  let saved = false;
  let conflict = false;
  if (final) {
    savingClosing = true;
    button.disabled = true;
    feedback(status, '마감정산을 저장하는 중입니다.');
    try {
      const { record, status: code } = await requestSales(day + '/closing', {
        report: text,
        draft: reportDraft(),
        lunchVersion: before.lunch?.savedAt || null,
        closingVersion: draft().version || null,
      });
      salesReads.delete(day);
      salesByDate.set(day, { ...record, previousClose: record.previousClose ?? salesByDate.get(day)?.previousClose });
      if (code === 422) {
        completeCopy(null);
        feedback(status, '기존 정산 수치가 모두 비워져 있어 저장할 수 없습니다.', true);
        return;
      }
      conflict = code === 409;
      saved = !conflict;
      if (conflict) completeCopy(null);
      if (saved) {
        state.closing[day].version = record.closing.savedAt;
        save();
        clipboard = completeCopy(record.closing.report);
      }
    } catch {
      completeCopy(null);
    } finally {
      savingClosing = false;
      button.disabled = closingCopyBlocked(reportDraft().fields);
    }
  }
  const copied = await clipboard;
  if (view !== 'closing' || day !== date || kind !== report) return;
  if (conflict) {
    const current = salesByDate.get(day);
    if (current.closing && window.confirm('다른 마감 저장본이 있습니다. 이 기기의 초안을 서버 기록으로 바꿔 확인할까요?')) {
      restoreClosing(day, current);
      renderClosing();
    }
    updateClosing();
    feedback(status, '다른 기기에서 점심 매출 또는 마감정산을 저장했습니다. 최신 수치와 문안을 확인하고 다시 눌러 주세요.', true);
    return;
  }
  if (!copied) {
    reportText.focus();
    reportText.select();
  }
  const copyMessage = kind === 'event'
    ? copied ? '복사했습니다. 카톡에 붙여넣으세요.' : '선택된 문안을 기기 메뉴에서 복사하세요.'
    : copied ? '문안을 복사했습니다.' : '밴드에서 문안을 확인해 주세요.';
  feedback(status, !final ? copyMessage : saved ? '마감정산을 서버에 저장했습니다. ' + copyMessage
    : '마감정산을 저장하지 못했습니다. 연결을 확인하고 다시 눌러 주세요.', final && !saved);
  if (bandDraft && (!final || saved)) closingBand.openPrepared(bandDraft);
});

function draftSignature(value) {
  const present = fields => Object.entries(fields).filter(([, text]) => text !== '').sort();
  const fields = present(value.fields).filter(([key]) => !lunchKeys.includes(key));
  return JSON.stringify([fields, value.entries.map(present).filter(entry => entry.length), present(value.edits)]);
}

byId('latest-closing').addEventListener('click', async event => {
  const button = event.currentTarget;
  const status = byId('latest-closing-status');
  const day = date;
  button.disabled = true;
  feedback(status, '최근 마감정산을 불러오는 중입니다.');
  try {
    const { record } = await requestSales('latest');
    if (day !== date || view !== 'closing') return;
    if (!record) {
      feedback(status, '서버에 저장된 마감정산이 아직 없습니다.');
      return;
    }
    const existing = state.closing[record.date];
    const savedDraft = record.closing.draft;
    if (existing && draftSignature(existing) !== '[[],[],[]]' && draftSignature(existing) !== draftSignature(savedDraft) &&
        !window.confirm('이 날짜의 기기 초안을 서버에 저장된 마감정산으로 바꿀까요?')) {
      feedback(status, '이 기기의 초안을 열어 두었습니다.');
      return;
    }
    const effective = { ...savedDraft, fields: { ...savedDraft.fields, ...record.lunch?.fields } };
    const edits = { ...savedDraft.edits };
    if (Object.hasOwn(edits, 'closing') || record.closing.report !== formatReports(record.date, effective).closing) {
      edits.closing = record.closing.report;
    }
    state.closing[record.date] = { ...savedDraft, edits, version: record.closing.savedAt };
    salesReads.delete(record.date);
    salesByDate.set(record.date, record);
    selectDate(record.date, false);
    selectReport('closing');
    feedback(status, record.date + ' 마감정산을 불러왔습니다.');
  } catch {
    if (day === date && view === 'closing') feedback(status, '최근 마감정산을 불러오지 못했습니다. 다시 시도해 주세요.', true);
  } finally {
    button.disabled = false;
  }
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && (view === 'lunch' || view === 'closing')) refreshSales(date);
});

orders.render();
orders.refresh(true);
