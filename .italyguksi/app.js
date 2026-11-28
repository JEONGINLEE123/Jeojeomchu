import { digits, formatReports, summarizeEvent, totals } from './reports.js';
import { initOrders } from './orders.js';

const byId = id => document.getElementById(id);
const storageKey = 'italyguksi.workspace.v1';
const dateInput = byId('work-date');
const todayLabel = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short' });
const today = () => todayLabel.format();
let state = { catalog: {}, orderDrafts: {}, closing: {} };

function storageError() {
  byId('storage-note').textContent = '브라우저에 임시 내용을 저장할 수 없습니다. 페이지를 닫기 전에 필요한 내용을 복사하세요.';
  byId('storage-note').classList.add('error');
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
const orders = initOrders({ byId, state, today, date: () => date, save, element });

function switchView(next) {
  view = next;
  byId('date-control').hidden = next === 'history';
  if (next !== 'history') {
    date = dates[next];
    dateInput.value = date;
  }
  document.querySelectorAll('[data-view]').forEach(button => {
    const active = button.dataset.view === next;
    button.setAttribute('aria-pressed', active);
    byId(button.dataset.view).hidden = !active;
  });
  if (next === 'closing') renderClosing();
  if (next === 'orders') orders.render();
  if (next === 'history') orders.load();
}

function selectDate(next) {
  date = next;
  dateInput.value = date;
  dates[view] = date;
  state.lastUsedOn = today();
  state.dates = dates;
  save();
  byId('example-status').hidden = true;
  if (view === 'orders') orders.render();
  if (view === 'closing') renderClosing();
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
const reportNames = { sales: '밴드 · 매출', closing: '밴드 · 마감정산', event: '카톡 · 뽑기 현황' };
const expanded = new Set(['shifts']);
let report = 'sales';

function draft() {
  return state.closing[date] ||= { fields: {}, entries: [], edits: {} };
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
      const sanitized = digits(input.value);
      if (input.value !== sanitized) input.value = sanitized;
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

function renderClosing() {
  const shiftTotals = element('p', 'field-note');
  shiftTotals.id = 'shift-totals';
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
    accordion('shifts', '런치 · 디너', [
      element('h3', '', '런치'),
      fields([['lunchSales', '매출액'], ['lunchTables', '테이블 수'], ['lunchGuests', '고객 수']]),
      element('h3', '', '디너'),
      fields([['dinnerSales', '매출액'], ['dinnerTables', '테이블 수'], ['dinnerGuests', '고객 수']]),
      shiftTotals,
    ]),
    accordion('payments', '매출 정산 · 할인', [
      fields([
        ['accumulated', '누적 매출'], ['card', '카드매출'],
        ['gross', '총매출액', 'number', '비워두면 순매출액 + 할인합계'], ['net', '순매출액', 'number', '비워두면 런치 + 디너'],
        ['cash', '현금매출 합계'], ['easyPay', '간편결제'],
      ]),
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
    accordion('notes', '특이사항 · 근무일지', [
      fields([
        ['complaints', '컴플레인', 'memo'], ['soldOut', '품절메뉴', 'memo'],
        ['broken', '깨진기물', 'memo'], ['notes', '특이사항(남은 메뉴 등 보고사항)', 'memo'],
        ['staff', '직원 근무일지', 'memo', '- 이름 : 10:30-21:10(브타 14:20-16:30 130분)'],
        ['crew', '스탭 근무일지', 'memo', '- 이름 : D/O'],
      ], true),
    ]),
  );
  renderEntries();
  updateClosing();
}

function updateClosing() {
  const current = draft();
  const total = totals(current.fields);
  const s = summarizeEvent(current.entries);
  byId('shift-totals').textContent = total.sales === '' && total.tables === '' && total.guests === ''
    ? '런치와 디너를 입력하면 합계가 표시됩니다.'
    : '합계 ' + Number(total.sales).toLocaleString('ko-KR') + '원 · ' + (total.tables || 0) + '테이블 · ' + (total.guests || 0) + '명';
  byId('event-totals').textContent = '참여 합계 ' + s.teams + '팀 · ' + s.guests + '명';
  updateReport();
}

function updateReport() {
  const current = draft();
  const edited = Object.hasOwn(current.edits, report);
  byId('report-label').textContent = reportNames[report];
  reportText.value = edited ? current.edits[report] : formatReports(date, current)[report];
  byId('regenerate').hidden = !edited;
  byId('report-note').textContent = edited
    ? '직접 수정한 문안입니다. 입력값을 반영하려면 다시 만들기를 누르세요.'
    : '문안을 직접 수정한 뒤 복사할 수 있습니다.';
  byId('copy-status').textContent = '';
}

document.querySelectorAll('[data-report]').forEach(button => {
  button.addEventListener('click', () => {
    report = button.dataset.report;
    document.querySelectorAll('[data-report]').forEach(option => {
      option.setAttribute('aria-pressed', option === button);
    });
    updateReport();
  });
});

reportText.addEventListener('input', () => {
  draft().edits[report] = reportText.value;
  byId('regenerate').hidden = false;
  byId('report-note').textContent = '직접 수정한 문안입니다. 입력값을 반영하려면 다시 만들기를 누르세요.';
  byId('copy-status').textContent = '';
  save();
});
byId('regenerate').addEventListener('click', () => {
  delete draft().edits[report];
  save();
  updateReport();
  reportText.focus();
});
byId('copy-report').addEventListener('click', async () => {
  const status = byId('copy-status');
  try {
    await navigator.clipboard.writeText(reportText.value);
    status.textContent = '복사했습니다. ' + (report === 'event' ? '카톡' : '밴드') + '에 붙여넣으세요.';
  } catch {
    reportText.focus();
    reportText.select();
    status.textContent = '문안이 선택되었습니다. 기기의 복사 메뉴를 사용하세요.';
  }
});

byId('example-button').addEventListener('click', async event => {
  const button = event.currentTarget;
  const status = byId('example-status');
  button.disabled = true;
  status.hidden = true;
  try {
    const response = await fetch('/italyguksi/example', { method: 'POST' });
    if (!response.ok) throw new Error();
    const sample = await response.json();
    const existing = state.closing[sample.date];
    const hasDraft = existing && (Object.keys(existing.fields).length || existing.entries.length || Object.keys(existing.edits).length);
    if (!hasDraft) state.closing[sample.date] = { fields: sample.fields, entries: sample.entries, edits: {} };
    if (view === 'closing') {
      selectDate(sample.date);
      status.textContent = hasDraft ? '11/27에 저장한 마감 초안을 열었습니다.' : '11/27 예시를 열었습니다.';
      status.hidden = false;
    }
  } catch {
    status.textContent = '예시를 불러오지 못했습니다. 다시 시도해 주세요.';
    status.hidden = false;
  } finally {
    button.disabled = false;
  }
});

orders.render();
orders.load();
