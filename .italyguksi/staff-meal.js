import { copyText } from './sales.js';
import { editStaffEntries, maxStaffBatch, maxStaffEntries, money, orderDateText, parseStaffLine, quantityText, staffMonthText, staffNameSuggestions, staffReceipt, staffSuppliers, won } from './staff-meal-model.mjs';

export function initStaffMeal({ byId, element }) {
  const sheets = new Map();
  const unassignedMonths = new Set();
  const supplierButtons = [...document.querySelectorAll('[data-staff-supplier]')];
  const form = byId('staff-entry-form');
  const input = byId('staff-entry');
  const finish = byId('staff-calculate');
  const retry = byId('staff-retry');
  const status = byId('staff-status');
  const receipt = byId('staff-receipt');
  const showMore = byId('staff-show-more');
  const showMoreNames = byId('staff-name-more');
  const pageSize = 30;
  const suggestionPage = 6;
  let active;
  let workDay;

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
    row.setAttribute('role', 'row');
    for (const value of values) {
      const cell = element('td');
      cell.setAttribute('role', 'cell');
      if (typeof value === 'string') cell.textContent = value;
      else cell.append(value);
      row.append(cell);
    }
    return row;
  }

  const editDialog = byId('staff-edit');
  const editLine = byId('staff-edit-line');
  const undo = byId('staff-undo');
  let editing;
  const lineText = entry => Number(entry.orderDate.slice(-2)) + ' ' + entry.name + ' ' +
    entry.quantity / 1000 + entry.unit + ' ' + entry.amount;
  editLine.addEventListener('input', () => editLine.setCustomValidity(''));
  byId('staff-edit-cancel').onclick = () => editDialog.close();
  byId('staff-edit-form').onsubmit = event => {
    event.preventDefault();
    if (!editing || editing.sheet !== active) return;
    const updated = parseStaffLine(editLine.value, editing.entry.orderDate);
    if (!updated) {
      editLine.setCustomValidity('발주일, 품목명, 수량, 총금액을 확인하세요.');
      editLine.reportValidity();
      return;
    }
    enqueue({ type: 'edit', before: editing.entry, entry: { ...updated, id: editing.entry.id } });
    editDialog.close();
  };
  byId('staff-remove').onclick = () => {
    if (!editing || editing.sheet !== active) return;
    active.undo = editing.entry;
    enqueue({ type: 'remove', entryId: editing.entry.id, before: editing.entry });
    editDialog.close();
  };
  undo.onclick = () => {
    if (!active?.undo || disabled(active)) return;
    const entry = active.undo;
    active.undo = null;
    enqueue({ type: 'add', entries: [entry] });
  };
  function entryAction(entry, unassigned, isBusy) {
    if (!unassigned) {
      const edit = actionButton('수정', () => {
        editing = { entry, sheet: active };
        editLine.value = lineText(entry);
        editLine.setCustomValidity('');
        editDialog.showModal();
        editLine.focus();
      }, isBusy);
      edit.setAttribute('aria-label', entry.name + ' 수정');
      return edit;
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

  function renderNameSuggestions(sheet, entries) {
    const suggestions = staffNameSuggestions(entries);
    byId('staff-name-suggestions').hidden = !suggestions.length;
    showMoreNames.hidden = suggestions.length <= sheet.nameLimit;
    const renamingDisabled = !sheet.record || sheet.pending.length > 0;
    byId('staff-name-options').replaceChildren(...suggestions.slice(0, sheet.nameLimit).map(({ from, to, count, either }) => {
      const row = element('li');
      const text = either ? from + ' · ' + to : from + ' (' + count + '건) → ' + to;
      row.append(element('p', '', text));
      const rename = (source, target) => {
        const label = either ? target + ' 적용' : '이름 변경';
        const button = actionButton(label, () => {
          enqueue({ type: 'rename', from: source, to: target, revision: sheet.record.revision });
        }, renamingDisabled);
        button.setAttribute('aria-label', source + ' → ' + target + ' 이름 변경');
        return button;
      };
      const actions = element('div', 'section-actions');
      actions.append(rename(from, to));
      if (either) actions.append(rename(to, from));
      row.append(actions);
      return row;
    }));
  }

  function render(sheet) {
    if (sheet !== active || byId('staff').hidden) return;
    const entries = currentEntries(sheet);
    const locked = disabled(sheet);
    const unassigned = sheet.supplier === 'unassigned';
    byId('staff-month').textContent = staffMonthText(sheet.month);
    for (const button of supplierButtons) {
      const key = button.dataset.staffSupplier;
      button.setAttribute('aria-pressed', String(key === sheet.supplier));
      if (key === 'unassigned') button.hidden = !unassigned && !unassignedMonths.has(sheet.month);
    }
    form.hidden = unassigned;
    byId('staff-legacy-note').hidden = !unassigned;
    input.disabled = locked;
    byId('staff-add').disabled = locked;
    finish.disabled = locked || sheet.pending.length > 0 || entries.length === 0;
    undo.hidden = !sheet.undo;
    undo.disabled = locked;
    if (sheet.undo) undo.textContent = sheet.undo.name + ' 삭제 취소';
    retry.hidden = !sheet.failed;
    status.textContent = sheet.message || (!sheet.record ? '직원식 발주를 불러오는 중입니다.' :
      sheet.pending.length ? '저장하는 중입니다.' : '');
    status.classList.toggle('error', sheet.failed || Boolean(sheet.invalid));
    const total = entries.reduce((sum, entry) => sum + entry.amount, 0);
    byId('staff-live-total').textContent = entries.length ? '이번 달 ' + entries.length + '건 · ' + won(total) : '';
    renderNameSuggestions(sheet, entries);

    byId('staff-entry-table').hidden = !entries.length;
    showMore.hidden = entries.length <= sheet.limit;
    byId('staff-entry-rows').replaceChildren(...entries.slice(-sheet.limit).reverse().map(entry =>
      cells([orderDateText(entry.orderDate), entry.name, quantityText(entry), money(entry.amount), entryAction(entry, unassigned, locked)])));

    const showingReceipt = Boolean(sheet.record?.calculatedAt && !sheet.pending.length);
    finish.hidden = !entries.length || showingReceipt;
    const editor = byId('staff-edit-list');
    if (editor.dataset.receipt !== String(showingReceipt) || editor.dataset.supplier !== sheet.supplier) editor.open = unassigned || !showingReceipt;
    editor.dataset.receipt = String(showingReceipt);
    editor.dataset.supplier = sheet.supplier;
    editor.hidden = !entries.length;
    receipt.hidden = !showingReceipt;
    if (!receipt.hidden) {
      const result = staffReceipt(sheet.record.entries);
      byId('staff-receipt-date').textContent = staffMonthText(sheet.month) + ' · ' + staffSuppliers[sheet.supplier];
      byId('staff-receipt-rows').replaceChildren(...result.lines.map((line, index) => {
        const row = cells([orderDateText(line.orderDate), line.name, quantityText(line), money(line.amount)]);
        if (index > 0 && line.orderDate !== result.lines[index - 1].orderDate) row.classList.add('staff-day-start');
        return row;
      }));
      byId('staff-receipt-total').textContent = won(result.total);
    }
  }

  async function request(sheet, action) {
    const response = await fetch('/italyguksi/staff-meal/' + sheet.month + '/' + sheet.supplier, action && {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action),
    });
    if (response.status === 401) location.assign('/italyguksi/');
    if (!response.ok && ![400, 409].includes(response.status)) throw new Error('Staff meal request failed');
    return { status: response.status, record: await response.json() };
  }

  function applyRecord(sheet, record) {
    sheet.record = record;
    if (record.hasUnassigned) unassignedMonths.add(sheet.month);
    else unassignedMonths.delete(sheet.month);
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
        persist(sheet);
        if (result.status !== 200) {
          if (action.type === 'remove' && sheet.undo?.id === action.entryId) { sheet.undo = null; persist(sheet); }
          sheet.invalid = true;
          sheet.message = result.status === 409
            ? '목록이 변경됐습니다. 내용을 확인하고 다시 시도하세요.'
            : '입력값을 확인하고 다시 시도하세요.';
        } else if (action.type === 'finish' && !sheet.invalid) {
          sheet.message = '직원식 영수증을 저장했습니다.';
        } else if (action.type === 'rename' && !sheet.invalid) {
          sheet.message = '품목명을 변경했습니다.';
        } else if (action.type === 'move' && !sheet.invalid) {
          sheet.message = staffSuppliers[action.to] + ' 발주로 옮겼습니다.';
          if (active.month === sheet.month && active.supplier === action.to) open(workDay, active.supplier);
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

  function persist(sheet) {
    const key = 'italyguksi.staff.' + sheet.month + '/' + sheet.supplier;
    try {
      if (sheet.pending.length || sheet.text || sheet.undo) localStorage.setItem(key, JSON.stringify({ pending: sheet.pending, text: sheet.text, undo: sheet.undo }));
      else localStorage.removeItem(key);
    } catch { byId('local-storage-note').hidden = false; byId('local-storage-note').textContent = '이 기기에 직원식 초안을 저장할 공간이 없습니다.'; }
  }

  function enqueue(action) {
    if (!active || disabled(active)) return;
    active.version += 1;
    active.message = '';
    active.invalid = false;
    active.pending.push({ ...action, id: crypto.randomUUID() });
    persist(active);
    render(active);
    drain(active);
  }

  async function open(day, supplier = active?.supplier || 'ourhome') {
    workDay = day;
    const month = day.slice(0, 7);
    if (supplier === 'unassigned' && active?.month !== month && !unassignedMonths.has(month)) supplier = 'ourhome';
    const key = month + '/' + supplier;
    let sheet = sheets.get(key);
    if (!sheet) {
      sheet = { month, supplier, record: null, pending: [], text: '', version: 0, limit: pageSize, nameLimit: suggestionPage };
      try {
        const saved = JSON.parse(localStorage.getItem('italyguksi.staff.' + key));
        if (saved) { sheet.pending = saved.pending || []; sheet.text = saved.text || ''; sheet.undo = saved.undo; }
      } catch {}
      sheets.set(key, sheet);
    }
    if (active !== sheet) input.value = sheet.text;
    active = sheet;
    if (sheet.record && sheet.pending.length) {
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
      if (version === sheet.version) { applyRecord(sheet, result.record); if (sheet.pending.length) drain(sheet); }
    } catch {
      if (version === sheet.version) {
        sheet.failed = true;
        sheet.message = '직원식 발주를 불러오지 못했습니다.';
      }
    }
    render(sheet);
  }

  for (const button of supplierButtons) {
    button.addEventListener('click', () => open(workDay, button.dataset.staffSupplier));
  }
  showMore.addEventListener('click', () => {
    active.limit += pageSize;
    render(active);
  });
  showMoreNames.addEventListener('click', () => {
    active.nameLimit += suggestionPage;
    render(active);
  });

  input.addEventListener('input', () => { if (active) { active.text = input.value; persist(active); } });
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
      const entry = parseStaffLine(line, workDay);
      if (!entry) {
        active.invalid = true;
        active.message = (index + 1) + '번째 줄의 발주일, 품목명, 수량, 총금액을 확인하세요.';
        render(active);
        return;
      }
      entries.push({ id: crypto.randomUUID(), ...entry });
    }
    if (!entries.length) return;
    if (entries.length > maxStaffBatch || currentEntries(active).length + entries.length > maxStaffEntries) {
      active.invalid = true;
      active.message = entries.length > maxStaffBatch ? '한 번에 250줄까지 추가할 수 있습니다.' : '이 달의 입력 한도를 초과했습니다.';
      render(active);
      return;
    }
    input.value = active.text = '';
    enqueue({ type: 'add', entries });
    input.focus();
  });
  finish.addEventListener('click', () => {
    if (active?.record?.entries.length && !active.pending.length) {
      enqueue({ type: 'finish', revision: active.record.revision });
    }
  });
  retry.addEventListener('click', () => {
    if (!active) return;
    if (active.pending.length) drain(active);
    else open(workDay);
  });
  byId('staff-copy').addEventListener('click', async () => {
    const sheet = active;
    if (!sheet?.record?.calculatedAt || sheet.pending.length) return;
    const { lines, total } = staffReceipt(sheet.record.entries);
    const copied = await copyText([
      staffMonthText(sheet.month) + ' 직원식 발주(' + staffSuppliers[sheet.supplier] + ') 영수증',
      ...lines.map(line => [orderDateText(line.orderDate), line.name, quantityText(line), won(line.amount)].join(' / ')),
      '월 합계 ' + won(total),
    ].join('\n'));
    sheet.message = copied ? '직원식 영수증을 복사했습니다.' : '복사하지 못했습니다. 영수증 내용을 직접 선택해 주세요.';
    sheet.invalid = !copied;
    render(sheet);
  });
  return { open };
}
