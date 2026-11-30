import { copyText } from './sales.js';
import { editStaffEntries, maxStaffEntries, money, orderDateText, parseStaffLine, quantityText, similarStaffNames, staffReceipt, staffSuppliers, won } from './staff-meal-model.mjs';

export function initStaffMeal({ byId, element }) {
  const sheets = new Map();
  const unassignedDays = new Set();
  const supplierButtons = [...document.querySelectorAll('[data-staff-supplier]')];
  const form = byId('staff-entry-form');
  const input = byId('staff-entry');
  const finish = byId('staff-calculate');
  const retry = byId('staff-retry');
  const status = byId('staff-status');
  const receipt = byId('staff-receipt');
  let active;

  const currentEntries = sheet => sheet.pending.reduce(editStaffEntries, sheet.record?.entries || []);
  const disabled = sheet => !sheet.record || sheet.pending.some(action => action.type === 'finish');

  function actionButton(label, action, isBusy) {
    const button = element('button', 'quiet', label);
    button.type = 'button';
    button.disabled = isBusy;
    button.addEventListener('click', action);
    return button;
  }

  function cells(values) {
    const row = element('tr');
    for (const value of values) {
      const cell = element('td');
      if (typeof value === 'string') cell.textContent = value;
      else cell.append(value);
      row.append(cell);
    }
    return row;
  }

  function entryAction(entry, unassigned, isBusy) {
    if (!unassigned) {
      const remove = actionButton('삭제', () => enqueue({ type: 'remove', entryId: entry.id }), isBusy);
      remove.setAttribute('aria-label', entry.name + ' 삭제');
      return remove;
    }
    const select = element('select', 'staff-transfer');
    select.setAttribute('aria-label', entry.name + ' 공급처로 이동');
    select.disabled = isBusy;
    const empty = element('option', '', '이동');
    empty.value = '';
    select.append(empty);
    for (const [key, label] of Object.entries(staffSuppliers)) {
      if (key === 'unassigned') continue;
      const option = element('option', '', label);
      option.value = key;
      select.append(option);
    }
    select.addEventListener('change', () => {
      if (select.value) enqueue({ type: 'move', entryId: entry.id, to: select.value });
    });
    return select;
  }

  function render(sheet) {
    if (sheet !== active || byId('staff').hidden) return;
    const entries = currentEntries(sheet);
    const locked = disabled(sheet);
    const unassigned = sheet.supplier === 'unassigned';
    for (const button of supplierButtons) {
      const key = button.dataset.staffSupplier;
      button.setAttribute('aria-pressed', String(key === sheet.supplier));
      if (key === 'unassigned') button.hidden = !unassigned && !unassignedDays.has(sheet.day);
    }
    form.hidden = unassigned;
    byId('staff-legacy-note').hidden = !unassigned;
    input.disabled = locked;
    byId('staff-add').disabled = locked;
    finish.disabled = locked || entries.length === 0;
    retry.hidden = !sheet.failed;
    status.textContent = sheet.message || (!sheet.record ? '직원식 발주를 불러오는 중입니다.' :
      sheet.pending.length ? '저장하는 중입니다.' : '');
    status.classList.toggle('error', sheet.failed || Boolean(sheet.invalid));

    byId('staff-entry-table').hidden = !entries.length;
    byId('staff-entry-rows').replaceChildren(...entries.map(entry =>
      cells([orderDateText(entry.orderDate), entry.name, quantityText(entry), money(entry.amount), entryAction(entry, unassigned, locked)])));

    const suggestions = similarStaffNames(entries);
    byId('staff-suggestions').hidden = !suggestions.length;
    byId('staff-suggestion-list').replaceChildren(...suggestions.map(({ left, right }) => {
      const row = element('li');
      row.append(element('p', '', left + ' · ' + right));
      const actions = element('div', 'section-actions');
      actions.append(
        actionButton(left + ' 이름으로 합치기', () => enqueue({ type: 'merge', from: right, into: left }), locked),
        actionButton(right + ' 이름으로 합치기', () => enqueue({ type: 'merge', from: left, into: right }), locked),
      );
      row.append(actions);
      return row;
    }));

    receipt.hidden = !sheet.record?.calculatedAt || sheet.pending.length > 0;
    if (!receipt.hidden) {
      const result = staffReceipt(sheet.record.entries);
      byId('staff-receipt-date').textContent = sheet.day + ' · ' + staffSuppliers[sheet.supplier];
      byId('staff-receipt-rows').replaceChildren(...result.lines.map(line =>
        cells([orderDateText(line.orderDate), line.name, quantityText(line), money(line.amount)])));
      byId('staff-receipt-total').textContent = won(result.total);
    }
  }

  async function request(sheet, action) {
    const response = await fetch('/italyguksi/staff-meal/' + sheet.day + '/' + sheet.supplier, action && {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action),
    });
    if (response.status === 401) location.assign('/italyguksi/');
    if (!response.ok && ![400, 409].includes(response.status)) throw new Error('Staff meal request failed');
    return { status: response.status, record: await response.json() };
  }

  function applyRecord(sheet, record) {
    sheet.record = record;
    if (record.hasUnassigned) unassignedDays.add(sheet.day);
    else unassignedDays.delete(sheet.day);
  }

  async function drain(sheet) {
    if (sheet.busy || !sheet.pending.length) return;
    sheet.busy = true;
    sheet.failed = false;
    sheet.message = '';
    render(sheet);
    try {
      while (sheet.pending.length) {
        const action = sheet.pending[0];
        const result = await request(sheet, action);
        applyRecord(sheet, result.record);
        sheet.pending.shift();
        if (result.status !== 200) {
          sheet.invalid = true;
          sheet.message = result.status === 409
            ? '목록이 변경됐습니다. 내용을 확인하고 다시 시도하세요.'
            : '입력값을 확인하고 다시 시도하세요.';
        } else if (action.type === 'finish' && !sheet.invalid) {
          sheet.message = '직원식 영수증을 저장했습니다.';
        } else if (action.type === 'move' && !sheet.invalid) {
          sheet.message = staffSuppliers[action.to] + ' 발주로 옮겼습니다.';
          if (active.day === sheet.day && active.supplier === action.to) open(active.day, active.supplier);
        }
      }
    } catch {
      sheet.failed = true;
      sheet.message = '저장하지 못했습니다. 연결을 확인한 뒤 다시 저장해 주세요.';
    } finally {
      sheet.busy = false;
      render(sheet);
    }
  }

  function enqueue(action) {
    if (!active || disabled(active)) return;
    active.version += 1;
    active.message = '';
    active.invalid = false;
    active.pending.push({ ...action, id: crypto.randomUUID() });
    render(active);
    drain(active);
  }

  async function open(day, supplier = active?.supplier || 'ourhome') {
    if (supplier === 'unassigned' && active?.day !== day && !unassignedDays.has(day)) supplier = 'ourhome';
    const key = day + '/' + supplier;
    let sheet = sheets.get(key);
    if (!sheet) {
      sheet = { day, supplier, record: null, pending: [], text: '', version: 0 };
      sheets.set(key, sheet);
    }
    if (active !== sheet) input.value = sheet.text;
    active = sheet;
    if (sheet.pending.length) {
      render(sheet);
      return drain(sheet);
    }
    sheet.failed = false;
    sheet.invalid = false;
    sheet.message = '';
    const version = ++sheet.version;
    render(sheet);
    try {
      const result = await request(sheet);
      if (version === sheet.version) applyRecord(sheet, result.record);
    } catch {
      if (version === sheet.version) {
        sheet.failed = true;
        sheet.message = '직원식 발주를 불러오지 못했습니다.';
      }
    }
    render(sheet);
  }

  for (const button of supplierButtons) {
    button.addEventListener('click', () => open(active.day, button.dataset.staffSupplier));
  }

  input.addEventListener('input', () => { if (active) active.text = input.value; });
  input.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    form.requestSubmit();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!active || disabled(active)) return;
    const entries = [];
    for (const [index, line] of input.value.split(/\r?\n/).entries()) {
      if (!line.trim()) continue;
      const entry = parseStaffLine(line, active.day);
      if (!entry) {
        active.invalid = true;
        active.message = (index + 1) + '번째 줄의 발주일, 품목명, 수량, 총금액을 확인하세요.';
        render(active);
        return;
      }
      entries.push({ id: crypto.randomUUID(), ...entry });
    }
    if (!entries.length) return;
    if (currentEntries(active).length + entries.length > maxStaffEntries) {
      active.invalid = true;
      active.message = '하루에 250줄까지 입력할 수 있습니다.';
      render(active);
      return;
    }
    input.value = active.text = '';
    enqueue({ type: 'add', entries });
    input.focus();
  });
  finish.addEventListener('click', () => {
    if (active && currentEntries(active).length) enqueue({ type: 'finish', entries: currentEntries(active) });
  });
  retry.addEventListener('click', () => {
    if (!active) return;
    if (active.pending.length) drain(active);
    else open(active.day);
  });
  byId('staff-copy').addEventListener('click', async () => {
    const sheet = active;
    if (!sheet?.record?.calculatedAt || sheet.pending.length) return;
    const { lines, total } = staffReceipt(sheet.record.entries);
    const copied = await copyText([
      sheet.day + ' 직원식 발주(' + staffSuppliers[sheet.supplier] + ') 영수증',
      ...lines.map(line => [orderDateText(line.orderDate), line.name, quantityText(line), won(line.amount)].join(' / ')),
      '합계 ' + won(total),
    ].join('\n'));
    sheet.message = copied ? '직원식 영수증을 복사했습니다.' : '복사하지 못했습니다. 영수증 내용을 직접 선택해 주세요.';
    sheet.invalid = !copied;
    render(sheet);
  });
  return { open };
}
