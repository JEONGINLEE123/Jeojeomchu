import { createOrderSync } from './order-sync.js';

const categories = [
  '음료', '와인', '맥주', '에이드 액상', '보드카',
  '육류', '대창,곱창', '수산물', '아워홈', '인터넷', '숯', '냉동트러플', '야채',
];
const endpoint = '/italyguksi/orders';
const allDates = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long', timeZone: 'UTC' });
const searchKey = text => text.normalize('NFKC').toLowerCase().replace(/[\s,·._-]+/g, '');

export function initOrders({ byId, today, date, element, legacy, imported, showCategories }) {
  const categoriesNode = byId('categories');
  const searchInput = byId('item-search');
  const searchResults = byId('search-results');
  const clearSearch = byId('clear-search');
  const finishButton = byId('finish-order');
  const status = byId('order-status');
  const reorderStatus = byId('reorder-status');
  const dialog = byId('edit-item');
  const editName = byId('item-name');
  const expanded = new Set();
  const inputs = new Map();
  const counters = new Map();
  const records = new Map();
  const quantityEdits = new Map();
  const note = byId('storage-note');
  let shared = { catalog: {}, items: {}, latestOrder: null };
  let loadedDay;
  let historyState = 'loading';
  let historyLimit = 20;
  let editing;
  let sending = false;
  let statusDate = '';
  let mode = 'orders';

  const sync = createOrderSync({
    date, legacy, imported,
    apply(day, workspace) {
      if (day !== date()) return;
      const changed = loadedDay !== day || JSON.stringify(shared) !== JSON.stringify(workspace);
      if (!changed) return;
      const historyChanged = loadedDay !== undefined && shared.latestOrder !== workspace.latestOrder;
      const active = document.activeElement;
      const activeItem = active?.matches('.order-quantity') && active.closest('.order-row')?.dataset.itemId;
      const selection = activeItem && [active.selectionStart, active.selectionEnd];
      loadedDay = day;
      shared = workspace;
      render();
      const quantity = activeItem && inputs.get(activeItem)?.quantity;
      if (quantity && !quantity.disabled) {
        quantity.focus({ preventScroll: true });
        quantity.setSelectionRange(...selection);
      }
      if (historyChanged) load();
    },
    canRefresh() {
      const editor = document.activeElement;
      return !document.hidden && !dialog.open && !sending && !quantityEdits.size &&
        !categoriesNode.querySelector('.is-dragging') &&
        !(editor?.matches('.add-item input') && editor.value);
    },
    showStatus(state) {
      const messages = {
        ready: Object.values(shared.catalog).some(items => items.length)
          ? '발주 목록과 체크 상태는 모두에게 공유됩니다. 마감 초안은 이 기기에 저장됩니다.'
          : '공유 목록이 비어 있습니다. 기존 품목이 있으면 등록했던 브라우저에서 이 페이지를 다시 열어 주세요.',
        'read-error': '공유 발주 목록을 불러오지 못했습니다. 연결되면 다시 불러옵니다.',
        'write-error': '변경사항을 공유 서버에 저장하지 못했습니다.',
      };
      if (note.textContent !== messages[state]) note.textContent = messages[state];
      note.classList.toggle('error', state !== 'ready');
    },
  });

  async function change(day, action) {
    if (action.action !== 'draft') {
      for (const edit of quantityEdits.values()) edit.flush();
    }
    const result = await sync.change(day, action);
    if (!result) announce('변경사항을 저장하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.', true, day);
    if (result?.status === 409) announce('다른 기기에서 목록이나 체크 상태를 변경했습니다. 현재 목록을 확인하고 다시 시도해 주세요.', true, day);
    return result?.status === 200 ? result : null;
  }

  function catalog(category) {
    return shared.catalog[category] || [];
  }

  function sortedRecords() {
    return [...records.values()].sort((a, b) => b.date.localeCompare(a.date) || b.savedAt.localeCompare(a.savedAt));
  }

  function announce(message, error = false, day = date()) {
    if (day !== date()) return;
    statusDate = day;
    status.textContent = message;
    status.classList.toggle('error', error);
  }

  function updateLastOrders() {
    const byItem = new Map();
    const byName = new Map();
    const key = (category, name) => category + '/' + name.trim().toLowerCase();
    for (const record of sortedRecords()) {
      for (const item of record.items) {
        if (!byItem.has(item.id)) byItem.set(item.id, record.date);
        const nameKey = key(item.category, item.name);
        if (!byName.has(nameKey)) byName.set(nameKey, record.date);
      }
    }
    const current = new Date(today() + 'T00:00:00Z');
    for (const [id, row] of inputs) {
      const sameItem = byItem.get(id) || '';
      const sameName = byName.get(key(row.category, row.item.name)) || '';
      const last = sameItem > sameName ? sameItem : sameName;
      if (!last) {
        row.last.textContent = historyState === 'ready' ? '발주 기록 없음' : '발주 기록 확인 중';
        if (historyState === 'error') row.last.textContent = '발주 기록을 불러오지 못했습니다.';
        row.last.removeAttribute('title');
        continue;
      }
      const days = Math.round((current - new Date(last + 'T00:00:00Z')) / 86_400_000);
      row.last.textContent = days === 0 ? '오늘 발주' : days + '일 전 발주';
      row.last.title = last;
    }
  }

  function updateProgress() {
    const current = shared.items;
    let count = 0;
    let length = 0;
    let unsaved = 0;
    for (const category of categories) {
      const items = catalog(category);
      const checked = items.filter(item => current[item.id]?.checked).length;
      const counter = counters.get(category);
      if (counter) counter.textContent = items.length ? checked + '/' + items.length + ' 체크' : '품목 없음';
      count += checked;
      length += items.length;
      unsaved += items.filter(item => current[item.id]?.checked && !current[item.id].saved).length;
    }
    byId('order-count').textContent = count + ' / ' + length + ' 체크';
    byId('order-progress').max = length || 1;
    byId('order-progress').value = count;
    finishButton.disabled = sending || !unsaved || date() > today();
    finishButton.textContent = sending ? '기록 저장 중…' : '발주완료';
  }

  function itemRow(item, category, current, canReorder) {
    const day = date();
    const values = current[item.id] || { checked: false, quantity: '', orderId: null };
    const row = element('li', 'order-row');
    row.dataset.itemId = item.id;
    const heading = element('div', 'order-item-heading');
    if (mode === 'search') {
      row.classList.add('search-result');
      heading.append(element('span', 'result-category', category));
    } else {
      const handle = element('button', 'order-handle');
      handle.type = 'button';
      handle.disabled = !canReorder;
      handle.setAttribute('aria-label', item.name + ' 순서 이동');
      handle.setAttribute('aria-describedby', 'reorder-help');
      const bars = element('span');
      bars.setAttribute('aria-hidden', 'true');
      handle.append(bars);
      heading.append(handle);
    }
    const label = element('label', 'order-check');
    const check = element('input');
    check.type = 'checkbox';
    check.checked = values.checked;
    check.disabled = Boolean(values.saved || sending);
    const details = element('span', 'item-details');
    const last = element('small', 'last-order');
    details.append(element('span', 'item-name', item.name), last);
    if (values.saved) details.append(element('small', 'saved-tag', '기록됨'));
    label.append(check, details);

    const quantity = element('input', 'order-quantity');
    quantity.type = 'text';
    quantity.placeholder = '수량';
    quantity.maxLength = 40;
    quantity.autocomplete = 'off';
    quantity.value = values.quantity;
    quantity.disabled = check.disabled;
    quantity.setAttribute('aria-label', item.name + ' 수량');

    check.addEventListener('change', () => {
      values.checked = check.checked;
      shared.items[item.id] = values;
      updateProgress();
      announce('');
      change(day, { action: 'draft', category, id: item.id, orderId: values.orderId, checked: values.checked });
    });
    const editKey = day + '/' + item.id;
    function flushQuantity() {
      const pending = quantityEdits.get(editKey);
      if (!pending) return;
      clearTimeout(pending.timer);
      quantityEdits.delete(editKey);
      change(day, { action: 'draft', category, id: item.id, orderId: values.orderId, quantity: values.quantity });
    }
    quantity.addEventListener('input', () => {
      values.quantity = quantity.value;
      shared.items[item.id] = values;
      quantity.removeAttribute('aria-invalid');
      clearTimeout(quantityEdits.get(editKey)?.timer);
      quantityEdits.set(editKey, { timer: setTimeout(flushQuantity, 250), flush: flushQuantity });
    });
    quantity.addEventListener('change', flushQuantity);

    const action = element('button', 'quiet item-action', values.saved ? '추가 발주' : '편집');
    action.type = 'button';
    action.disabled = sending;
    action.setAttribute('aria-label', item.name + (values.saved ? ' 추가 발주' : ' 편집'));
    action.addEventListener('click', async () => {
      if (values.saved) {
        const result = await change(day, { action: 'reopen', category, id: item.id, orderId: values.orderId });
        if (result && day === date()) inputs.get(item.id)?.quantity.focus();
      } else {
        editing = { item, category, day };
        editName.value = item.name;
        dialog.showModal();
        editName.focus();
      }
    });

    inputs.set(item.id, { quantity, last, category, item });
    heading.append(label);
    row.append(heading, quantity, action);
    return row;
  }

  function bindItemSorting(list, category) {
    let drag;
    let frame;

    async function saveOrder(row) {
      const day = date();
      const ids = Array.from(list.children, child => child.dataset.itemId);
      const id = row.dataset.itemId;
      const name = catalog(category).find(item => item.id === id).name;
      const refocus = document.activeElement === row.querySelector('.order-handle');
      const result = await change(day, { action: 'reorder', category, ids });
      if (day !== date()) return;
      if (result) reorderStatus.textContent = name + ' 품목을 ' + (ids.indexOf(id) + 1) + '번째로 옮겼습니다.';
      else if (list.isConnected) render();
      if (refocus) categoriesNode.querySelector('[data-item-id="' + id + '"] .order-handle')?.focus();
    }

    function movePreview({ row, x, y }) {
      const tiles = Array.from(list.children);
      const bounds = list.getBoundingClientRect();
      const column = x < bounds.left + bounds.width / 2 ? 0 : 1;
      const from = tiles.indexOf(row);
      let to = tiles.length - 1;
      for (let index = 0; index < tiles.length; index += 2) {
        const next = tiles[index + 2];
        if (next && y >= next.getBoundingClientRect().top) continue;
        to = Math.min(index + column, to);
        break;
      }
      if (to < from) tiles[to].before(row);
      if (to > from) tiles[to].after(row);
    }

    function autoScroll() {
      if (!drag || !list.isConnected) return;
      const bounds = list.getBoundingClientRect();
      const bottom = Math.min(window.innerHeight, finishButton.closest('.order-footer').getBoundingClientRect().top);
      const edge = 54;
      const scroll = window.scrollY;
      if (drag.y < edge && bounds.top < 0) window.scrollBy(0, -12);
      else if (drag.y > bottom - edge && bounds.bottom > bottom) window.scrollBy(0, 12);
      if (window.scrollY !== scroll) movePreview(drag);
      frame = requestAnimationFrame(autoScroll);
    }

    function finish(event, commit) {
      if (event.pointerId !== drag?.pointerId) return;
      const { row, next, active } = drag;
      cancelAnimationFrame(frame);
      drag = undefined;
      if (active) {
        row.classList.remove('is-dragging');
        if (commit) {
          movePreview({ row, x: event.clientX, y: event.clientY });
          if (row.nextElementSibling !== next) saveOrder(row);
        } else {
          list.insertBefore(row, next);
        }
      }
    }

    list.addEventListener('pointerdown', event => {
      const handle = event.target.closest('.order-handle');
      if (!handle || handle.disabled || !event.isPrimary || event.button !== 0 || drag) return;
      const row = handle.closest('.order-row');
      const { clientX: x, clientY: y } = event;
      drag = { row, next: row.nextElementSibling, pointerId: event.pointerId, startX: x, startY: y, x, y };
      list.setPointerCapture(event.pointerId);
    });
    list.addEventListener('pointermove', event => {
      if (event.pointerId !== drag?.pointerId) return;
      drag.x = event.clientX;
      drag.y = event.clientY;
      if (!drag.active) {
        if (Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < 5) return;
        drag.active = true;
        drag.row.classList.add('is-dragging');
        frame = requestAnimationFrame(autoScroll);
      }
      movePreview(drag);
    });
    list.addEventListener('pointerup', event => finish(event, true));
    list.addEventListener('pointercancel', event => finish(event, false));
    list.addEventListener('lostpointercapture', event => finish(event, false));
    list.addEventListener('contextmenu', event => {
      if (event.target.closest('.order-handle')) event.preventDefault();
    });

    list.addEventListener('keydown', event => {
      const handle = event.target.closest('.order-handle');
      const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[event.key];
      if (!handle || handle.disabled || drag || !offset) return;
      event.preventDefault();
      const row = handle.closest('.order-row');
      const tiles = Array.from(list.children);
      const neighbor = tiles[tiles.indexOf(row) + offset];
      if (!neighbor) return;
      if (offset < 0) neighbor.before(row);
      else neighbor.after(row);
      saveOrder(row);
      handle.focus();
    });
  }

  function renderCategories(current) {
    counters.clear();
    const sections = categories.map((category, index) => {
      const section = element('details', 'accordion order-category');
      section.open = expanded.has(category);
      section.addEventListener('toggle', () => {
        if (!section.isConnected) return;
        if (section.open) expanded.add(category);
        else expanded.delete(category);
      });
      const summary = element('summary');
      const count = element('span', 'category-count');
      counters.set(category, count);
      summary.append(element('span', 'category-name', category), count);
      const body = element('div', 'accordion-body');
      const items = element('ul', 'order-items');
      const products = catalog(category);
      const canReorder = products.length > 1 && !sending;
      for (const item of products) items.append(itemRow(item, category, current, canReorder));
      if (canReorder) bindItemSorting(items, category);
      if (items.childElementCount) body.append(items);

      const form = element('form', 'add-item');
      const name = element('input');
      name.type = 'text';
      name.placeholder = '품목명';
      name.maxLength = 80;
      name.id = 'new-item-' + index;
      name.required = true;
      name.disabled = sending;
      name.setAttribute('aria-label', category + ' 새 품목명');
      name.addEventListener('input', () => name.setCustomValidity(''));
      const add = element('button', 'quiet', '+ 품목 추가');
      add.disabled = name.disabled;
      add.type = 'submit';
      form.append(name, add);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const value = name.value.trim();
        if (!value || catalog(category).some(item => item.name.toLowerCase() === value.toLowerCase())) {
          name.setCustomValidity(value ? '이미 등록된 품목입니다.' : '품목명을 입력하세요.');
          name.reportValidity();
          return;
        }
        const day = date();
        expanded.add(category);
        add.disabled = true;
        const result = await change(day, { action: 'add', category, id: crypto.randomUUID(), name: value });
        if (day !== date()) return;
        const input = byId(name.id);
        if (!result) input.value = value;
        add.disabled = false;
        input.focus();
      });
      body.append(form);
      section.append(summary, body);
      return section;
    });
    categoriesNode.replaceChildren(...sections);
  }

  function renderSearch(current) {
    const terms = searchInput.value.trim().split(/\s+/).map(searchKey).filter(Boolean);
    const matches = [];
    if (terms.length) {
      for (const category of categories) {
        const group = searchKey(category);
        for (const item of catalog(category)) {
          const name = searchKey(item.name);
          if (terms.every(term => (name + group).includes(term) || (group + name).includes(term))) {
            matches.push(itemRow(item, category, current, false));
          }
        }
      }
    }
    searchResults.replaceChildren(...matches);
    searchResults.hidden = matches.length === 0;
    clearSearch.hidden = !searchInput.value;
    const summary = byId('search-summary');
    summary.classList.toggle('empty-search', !matches.length);
    if (!terms.length) summary.textContent = '품목명이나 카테고리를 입력해 주세요.';
    else summary.textContent = matches.length ? '검색 결과 ' + matches.length + '개' : '검색 결과가 없습니다.';
  }

  function render(nextMode = mode) {
    mode = nextMode;
    inputs.clear();
    if (statusDate !== date()) announce('');
    if (loadedDay !== date()) {
      categoriesNode.replaceChildren();
      searchResults.replaceChildren();
      searchResults.hidden = true;
      byId('search-summary').textContent = '';
      byId('order-count').textContent = '';
      byId('order-progress').value = 0;
      finishButton.disabled = true;
      return;
    }
    const current = shared.items;
    if (mode === 'search') {
      counters.clear();
      categoriesNode.replaceChildren();
      renderSearch(current);
    } else {
      searchResults.replaceChildren();
      renderCategories(current);
    }
    updateProgress();
    updateLastOrders();
  }

  function renderHistory() {
    const history = byId('order-history');
    const historyStatus = byId('history-status');
    const sorted = sortedRecords();
    const recent = sorted.slice(0, historyLimit);
    byId('more-history').hidden = sorted.length <= historyLimit;
    historyStatus.classList.toggle('error', historyState === 'error');
    if (historyState === 'loading') historyStatus.textContent = '발주 기록을 불러오는 중입니다.';
    if (historyState === 'error') historyStatus.textContent = '발주 기록을 불러오지 못했습니다. 새로고침해 주세요.';
    if (historyState === 'ready') historyStatus.textContent = sorted.length ? '총 ' + sorted.length + '건' : '아직 완료한 발주가 없습니다.';
    history.replaceChildren(...recent.map(record => {
      const details = element('details', 'accordion history-record');
      const summary = element('summary');
      summary.append(element('span', '', allDates.format(new Date(record.date + 'T00:00:00Z'))),
        element('span', 'category-count', record.items.length + '개 품목'));
      const items = element('ul', 'history-items');
      record.items.forEach(item => {
        const row = element('li');
        row.append(element('span', 'history-category', item.category), element('span', '', item.name),
          element('strong', '', item.quantity));
        items.append(row);
      });
      details.append(summary, items);
      return details;
    }));
  }

  async function load() {
    byId('refresh-history').disabled = true;
    renderHistory();
    try {
      const response = await fetch(endpoint + '/read', { method: 'POST' });
      if (response.status === 401) {
        location.assign('/italyguksi/');
        return;
      }
      if (!response.ok) throw new Error();
      (await response.json()).forEach(record => records.set(record.id, record));
      historyState = 'ready';
    } catch {
      historyState = 'error';
    } finally {
      byId('refresh-history').disabled = false;
      updateLastOrders();
      renderHistory();
    }
  }

  finishButton.addEventListener('click', async () => {
    const day = date();
    const items = [];
    for (const category of categories) {
      for (const item of catalog(category)) {
        const checked = shared.items[item.id];
        if (!checked?.checked || checked.saved) continue;
        if (!checked.quantity.trim()) {
          if (!inputs.has(item.id)) {
            expanded.add(category);
            showCategories();
          }
          const input = inputs.get(item.id).quantity;
          const details = input.closest('details');
          if (details) {
            details.open = true;
            expanded.add(category);
          }
          input.setAttribute('aria-invalid', 'true');
          input.scrollIntoView({ block: 'nearest' });
          input.focus();
          announce('체크한 품목의 수량을 입력하세요.', true);
          return;
        }
        items.push({ ...item, category, quantity: checked.quantity.trim() });
      }
    }
    if (!items.length) return;
    if (items.length > 500) {
      announce('한 번에 500개 품목까지 완료할 수 있습니다. 품목을 나눠서 저장하세요.', true);
      return;
    }
    sending = true;
    announce('');
    render();
    try {
      const result = await change(day, { action: 'finish', order: { id: crypto.randomUUID(), date: day, items } });
      if (!result) return;
      const { completed } = result;
      records.set(completed.id, completed);
      announce(completed.items.length + '개 품목의 발주 기록을 저장했습니다.', false, day);
      renderHistory();
    } finally {
      sending = false;
      render();
    }
  });

  byId('edit-form').addEventListener('submit', event => {
    event.preventDefault();
    const value = editName.value.trim();
    if (!value || catalog(editing.category).some(item => item !== editing.item && item.name.toLowerCase() === value.toLowerCase())) {
      editName.setCustomValidity(value ? '이미 등록된 품목입니다.' : '품목명을 입력하세요.');
      editName.reportValidity();
      return;
    }
    dialog.close();
    change(editing.day, { action: 'rename', category: editing.category, id: editing.item.id, name: value });
  });
  editName.addEventListener('input', () => editName.setCustomValidity(''));
  dialog.addEventListener('close', () => editName.setCustomValidity(''));
  byId('cancel-edit').addEventListener('click', () => dialog.close());
  byId('remove-item').addEventListener('click', () => {
    if (!window.confirm(editing.item.name + ' 품목을 발주 목록에서 삭제할까요?')) return;
    dialog.close();
    change(editing.day, { action: 'remove', category: editing.category, id: editing.item.id });
  });
  byId('refresh-history').addEventListener('click', load);
  searchInput.addEventListener('input', () => render());
  clearSearch.addEventListener('click', () => {
    searchInput.value = '';
    render();
    searchInput.focus();
  });
  byId('more-history').addEventListener('click', () => {
    historyLimit += 20;
    renderHistory();
  });

  function poll() {
    if (!document.hidden) sync.refresh();
  }
  window.setInterval(poll, 5000);
  window.addEventListener('focus', poll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      for (const edit of quantityEdits.values()) edit.flush();
    } else {
      poll();
    }
  });

  return { render, load, refresh: sync.refresh };
}
