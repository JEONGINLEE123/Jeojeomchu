const categories = [
  '음료', '와인', '맥주', '에이드 액상', '보드카',
  '육류', '대창,곱창', '수산물', '아워홈', '인터넷', '숯', '냉동트러플', '야채',
];
const endpoint = '/italyguksi/orders';
const allDates = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long', timeZone: 'UTC' });
const searchKey = text => text.normalize('NFKC').toLowerCase().replace(/[\s,·._-]+/g, '');

export function initOrders({ byId, state, today, date, save, element, showCategories }) {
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
  let historyState = 'loading';
  let historyLimit = 20;
  let editing;
  let sending = false;
  let statusDate = '';
  let mode = 'orders';

  function orderDraft(day = date()) {
    return state.orderDrafts[day] ||= { items: {}, pending: null };
  }

  function catalog(category) {
    return state.catalog[category] ||= [];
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
    const current = orderDraft();
    let count = 0;
    let length = 0;
    let unsaved = 0;
    for (const category of categories) {
      const items = catalog(category);
      const checked = items.filter(item => current.items[item.id]?.checked).length;
      const counter = counters.get(category);
      if (counter) counter.textContent = items.length ? checked + '/' + items.length + ' 체크' : '품목 없음';
      count += checked;
      length += items.length;
      unsaved += items.filter(item => current.items[item.id]?.checked && !current.items[item.id].saved).length;
    }
    byId('order-count').textContent = count + ' / ' + length + ' 체크';
    byId('order-progress').max = length || 1;
    byId('order-progress').value = count;
    finishButton.disabled = sending || (!unsaved && !current.pending) || date() > today();
    finishButton.textContent = sending ? '기록 저장 중…' : current.pending ? '발주완료 다시 시도' : '발주완료';
  }

  function itemRow(item, category, current, canReorder) {
    const values = current.items[item.id] ||= { checked: false, quantity: '' };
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
    check.disabled = Boolean(values.saved || current.pending || sending);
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
      save();
      updateProgress();
      announce('');
    });
    quantity.addEventListener('input', () => {
      values.quantity = quantity.value;
      quantity.removeAttribute('aria-invalid');
      save();
    });

    const action = element('button', 'quiet item-action', values.saved ? '추가 발주' : '편집');
    action.type = 'button';
    action.disabled = Boolean(current.pending || sending);
    action.setAttribute('aria-label', item.name + (values.saved ? ' 추가 발주' : ' 편집'));
    action.addEventListener('click', () => {
      if (values.saved) {
        Object.assign(values, { saved: false, checked: true, quantity: '' });
        save();
        render();
        inputs.get(item.id).quantity.focus();
      } else {
        editing = { item, category };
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

    function saveOrder(row) {
      const products = catalog(category);
      const productsById = new Map(products.map(item => [item.id, item]));
      const sorted = Array.from(list.children, child => productsById.get(child.dataset.itemId));
      state.catalog[category] = sorted;
      save();
      const index = sorted.findIndex(item => item.id === row.dataset.itemId);
      reorderStatus.textContent = sorted[index].name + ' 품목을 ' + (index + 1) + '번째로 옮겼습니다.';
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
      name.disabled = Boolean(current.pending || sending);
      name.setAttribute('aria-label', category + ' 새 품목명');
      name.addEventListener('input', () => name.setCustomValidity(''));
      const add = element('button', 'quiet', '+ 품목 추가');
      add.disabled = name.disabled;
      add.type = 'submit';
      form.append(name, add);
      form.addEventListener('submit', event => {
        event.preventDefault();
        const value = name.value.trim();
        if (!value || catalog(category).some(item => item.name.toLowerCase() === value.toLowerCase())) {
          name.setCustomValidity(value ? '이미 등록된 품목입니다.' : '품목명을 입력하세요.');
          name.reportValidity();
          return;
        }
        catalog(category).push({ id: crypto.randomUUID(), name: value });
        expanded.add(category);
        save();
        render();
        byId(name.id).focus();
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
    const current = orderDraft();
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
    const current = orderDraft(day);
    if (!current.pending) {
      const items = [];
      for (const category of categories) {
        for (const item of catalog(category)) {
          const checked = current.items[item.id];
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
        announce('한 번에 500개 품목까지 완료할 수 있습니다. 일부 품목의 체크를 해제하고 나눠서 저장하세요.', true);
        return;
      }
      current.pending = { id: crypto.randomUUID(), date: day, items };
      save();
    }
    const pending = current.pending;
    sending = true;
    announce('');
    render();
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pending),
      });
      if (response.status === 401) {
        location.assign('/italyguksi/');
        return;
      }
      if (response.status === 400 || response.status === 413) {
        current.pending = null;
        save();
        announce('발주 날짜와 품목 수량을 확인하고 다시 시도해 주세요.', true, day);
        return;
      }
      if (!response.ok) throw new Error();
      const completed = await response.json();
      records.set(completed.id, completed);
      completed.items.forEach(item => {
        current.items[item.id] = { checked: true, saved: true, quantity: item.quantity };
      });
      current.pending = null;
      save();
      announce(completed.items.length + '개 품목의 발주 기록을 저장했습니다.', false, day);
      renderHistory();
    } catch {
      announce('발주 기록 저장을 확인하지 못했습니다. 다시 시도해 주세요.', true, day);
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
    editing.item.name = value;
    dialog.close();
    save();
    render();
  });
  editName.addEventListener('input', () => editName.setCustomValidity(''));
  dialog.addEventListener('close', () => editName.setCustomValidity(''));
  byId('cancel-edit').addEventListener('click', () => dialog.close());
  byId('remove-item').addEventListener('click', () => {
    if (!window.confirm(editing.item.name + ' 품목을 발주 목록에서 삭제할까요?')) return;
    const items = catalog(editing.category);
    items.splice(items.indexOf(editing.item), 1);
    for (const day of Object.values(state.orderDrafts)) delete day.items[editing.item.id];
    dialog.close();
    save();
    render();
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

  return { render, load };
}
