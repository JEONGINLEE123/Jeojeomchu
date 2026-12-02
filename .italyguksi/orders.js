import { isOrderQuantity } from './order-quantity.mjs';
import { createOrderSync } from './order-sync.js';

const categories = [
  '음료', '와인', '맥주', '에이드 액상', '보드카',
  '육류', '대창,곱창', '수산물', '아워홈', '인터넷', '숯', '냉동트러플', '야채',
];
const endpoint = '/italyguksi/orders';
const allDates = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long', timeZone: 'UTC' });
const receiptDay = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'Asia/Seoul' });
const receiptTime = new Intl.DateTimeFormat('ko-KR', {
  timeStyle: 'medium', hourCycle: 'h23', timeZone: 'Asia/Seoul',
});
const quantityFormat = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 3 });
const searchKey = text => text.normalize('NFKC').toLowerCase().replace(/[\s,·._-]+/g, '');

function quantitySummary(items) {
  const quantities = new Map();
  let counted = 0;
  for (const { quantity } of items) {
    const match = /^(\d{1,8}(?:\.\d{1,3})?)\s*(개|병|봉|포|팩|통|캔|박스|상자|망|단|판|근|kg|g|l|ml)?$/iu.exec(quantity.normalize('NFKC').trim());
    if (!match) continue;
    const unit = match[2]?.toLowerCase() || '개';
    const key = ({ l: 'L', ml: 'mL' })[unit] || unit;
    quantities.set(key, (quantities.get(key) || 0) + Math.round(Number(match[1]) * 1000));
    counted += 1;
  }
  const values = [...quantities].map(([unit, value]) => quantityFormat.format(value / 1000) + unit);
  return values.length ? (counted === items.length ? '수량 ' : '합산 가능한 수량 ') + values.join(' / ') : '';
}

export function initOrders({ byId, today, date, element, legacy, imported }) {
  const categoriesNode = byId('categories');
  const searchInput = byId('item-search');
  const searchResults = byId('search-results');
  const searchSummary = byId('search-summary');
  const searchBar = searchInput.closest('.order-search');
  const searchScopes = byId('order-search-scopes');
  const scopeToggle = byId('search-scope-toggle');
  const scopeButtons = [...searchScopes.querySelectorAll('[data-search-scope]')];
  let searchScope = 'all';
  let searchEngaged = false;
  new ResizeObserver(() => {
    const height = searchBar.getBoundingClientRect().height;
    if (height) document.documentElement.style.setProperty('--order-search-height', height + 'px');
  }).observe(searchBar);
  const clearSearch = byId('clear-search');
  const finishButton = byId('finish-order');
  const orderCount = byId('order-count');
  const reviewDialog = byId('order-review');
  const reviewTitle = byId('order-review-title');
  const reviewItems = byId('order-review-items');
  const history = byId('order-history');
  const retryHistory = byId('refresh-history');
  const historyNodes = new Map();
  const historyGroups = new Map();
  let review;
  let reviewing = false;
  const status = byId('order-status');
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
  let historyTotal = 0;
  let historyLoading = false;
  let historyLatest = null;
  let historyCursor = null;
  let editing;
  let sending = false;
  let statusDate = '';
  const pendingKey = 'italyguksi.order-unsent.v1';
  let pending = {};
  try { pending = JSON.parse(localStorage.getItem(pendingKey)) || {}; } catch {}
  const inFlight = new Map();
  function persist() {
    try { localStorage.setItem(pendingKey, JSON.stringify(pending)); }
    catch { byId('local-storage-note').hidden = false; byId('local-storage-note').textContent = '이 기기에 미전송 수량을 보관하지 못했습니다.'; }
  }
  function pendingFor(day) { return Object.entries(pending).filter(([, edit]) => edit.day === day); }
  async function transmit(key) {
    if (inFlight.has(key)) return inFlight.get(key);
    const job = (async () => {
      while (pending[key] && !pending[key].conflict) {
        const edit = { ...pending[key] };
        const result = await sync.change(edit.day, { action:'draft', category:edit.category, id:edit.id,
          previous:edit.previous, quantity:edit.quantity, orderId:edit.orderId });
        const current = pending[key];
        if (!current || !result) break;
        if (result.status === 409) {
          current.conflict = true;
          current.server = result.workspace?.items?.[edit.id]?.quantity || '';
          current.serverOrderId = result.workspace?.items?.[edit.id]?.orderId ?? null;
          persist();
          break;
        }
        if (loadedDay === edit.day) shared.items[edit.id] = { quantity: edit.quantity, orderId: edit.orderId };
        if (current.quantity === edit.quantity) delete pending[key];
        else current.previous = edit.quantity;
        persist();
      }
    })();
    inFlight.set(key, job);
    try { await job; } finally {
      inFlight.delete(key);
      if (loadedDay === date()) updateOrderSummary();
    }
  }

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
      if (historyChanged && !byId('history').hidden) load();
    },
    canRefresh() {
      const editor = document.activeElement;
      return !document.hidden && !dialog.open && !sending && !quantityEdits.size &&
        !(editor?.matches('.add-item input') && editor.value);
    },
    showStatus(state) {
      const hasProducts = Object.values(shared.catalog).some(items => items.length);
      const messages = {
        ready: hasProducts
          ? '공유 목록 연결됨'
          : '공유 목록이 비어 있습니다. 기존 품목이 있으면 등록했던 브라우저에서 이 페이지를 다시 열어 주세요.',
        'read-error': '공유 발주 목록을 불러오지 못했습니다. 연결되면 다시 불러옵니다.',
        'write-error': '변경사항을 공유 서버에 저장하지 못했습니다.',
      };
      if (note.textContent !== messages[state]) note.textContent = messages[state];
      note.dataset.state = state === 'ready' && hasProducts ? 'connected' : state;
      note.classList.toggle('error', state !== 'ready');
    },
  });

  async function change(day, action) {
    if (action.action !== 'draft') {
      for (const edit of quantityEdits.values()) edit.flush();
    }
    const result = await sync.change(day, action);
    if (!result) announce('변경사항을 저장하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.', true, day);
    if (result?.status === 409) announce('다른 기기에서 품목이나 수량을 변경했습니다. 현재 목록을 확인하고 다시 시도해 주세요.', true, day);
    return result?.status === 200 ? result : null;
  }

  function catalog(category) {
    return shared.catalog[category] || [];
  }

  function sortedRecords() {
    return [...records.values()].sort((a, b) => b.date.localeCompare(a.date) || b.savedAt.localeCompare(a.savedAt) || b.id.localeCompare(a.id));
  }

  function announce(message, error = false, day = date()) {
    if (day !== date()) return;
    statusDate = day;
    status.textContent = message;
    status.classList.toggle('error', error);
  }

  function updateLastOrders() {
    const current = new Date(today() + 'T00:00:00Z');
    for (const [id, row] of inputs) {
      const last = shared.lastOrders?.[id];
      if (!last) {
        row.last.textContent = '발주 기록 없음';
        row.last.removeAttribute('title');
        continue;
      }
      const days = Math.round((current - new Date(last + 'T00:00:00Z')) / 86_400_000);
      row.last.textContent = days === 0 ? '오늘 발주' : days + '일 전 발주';
      row.last.title = last;
    }
  }

  function updateOrderSummary() {
    const current = shared.items;
    const pendingItems = [];
    for (const category of categories) {
      const items = catalog(category);
      let pendingCount = 0;
      let completed = 0;
      for (const item of items) {
        const value = pending[date() + '/' + item.id] || current[item.id];
        if (value?.saved) completed += 1;
        else if (isOrderQuantity(value?.quantity)) {
          pendingCount += 1;
          pendingItems.push(value);
        }
      }
      const counter = counters.get(category);
      if (counter) {
        const labels = [pendingCount && pendingCount + '개 입력', completed && completed + '개 완료'].filter(Boolean);
        counter.textContent = labels.join(' · ') || (items.length ? items.length + '개 품목' : '품목 없음');
      }
    }
    const totalPending = pendingItems.length;
    const breakdown = quantitySummary(pendingItems);
    const summary = totalPending ? ['발주 대기 ' + totalPending + '개', breakdown].filter(Boolean).join(' · ') : '발주 대기 없음';
    if (orderCount.textContent !== summary) orderCount.textContent = summary;
    const outstanding = pendingFor(date());
    byId('retry-order-sync').hidden = !outstanding.length;
    for (const [id, row] of inputs) {
      const edit = pending[date() + '/' + id];
      row.delivery.textContent = edit ? (edit.conflict ? '서버 수량 ' + (edit.server || '빈칸') + ' · 충돌' : '저장 대기') : '';
    }
    finishButton.disabled = sending || reviewing || !totalPending || date() > today();
    finishButton.textContent = sending ? '기록 저장 중…' : '발주 확인';
  }

  function itemRow(item, category, current, showCategory = false) {
    const day = date();
    const values = current[item.id] || { quantity: '', orderId: null };
    const row = element('li', 'order-row');
    row.dataset.itemId = item.id;
    row.classList.toggle('has-quantity', !values.saved && isOrderQuantity(pending[day + '/' + item.id]?.quantity ?? values.quantity));
    row.classList.toggle('is-saved', Boolean(values.saved));
    const heading = element('div', 'order-item-heading');
    if (showCategory) {
      heading.append(element('span', 'result-category', category));
    }
    const quantityId = 'order-quantity-' + item.id;
    const label = element('label', 'item-name', item.name);
    label.htmlFor = quantityId;
    const last = element('small', 'last-order');
    const metadata = element('div', 'item-meta');
    metadata.append(last);
    if (values.saved) metadata.append(element('small', 'saved-tag', '기록됨'));
    heading.append(label, metadata);
    const quantity = element('input', 'order-quantity');
    quantity.id = quantityId;
    quantity.type = 'text';
    quantity.placeholder = '수량';
    quantity.maxLength = 40;
    quantity.autocomplete = 'off';
    quantity.value = pending[day + '/' + item.id]?.quantity ?? values.quantity;
    quantity.disabled = Boolean(values.saved || sending);
    quantity.setAttribute('aria-label', item.name + ' 수량');

    const editKey = day + '/' + item.id;
    function flushQuantity() {
      const pending = quantityEdits.get(editKey);
      if (!pending) return;
      clearTimeout(pending.timer);
      quantityEdits.delete(editKey);
      transmit(editKey);
    }
    quantity.addEventListener('input', () => {
      const edit = pending[editKey] ||= { day, category, id: item.id, orderId: values.orderId, previous: shared.items[item.id]?.quantity ?? '' };
      edit.quantity = quantity.value;
      persist();
      row.classList.toggle('has-quantity', isOrderQuantity(quantity.value));
      updateOrderSummary();
      if (status.textContent) announce('');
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

    const delivery = element('small', 'last-order');
    metadata.append(delivery);
    inputs.set(item.id, { quantity, last, category, item, delivery });
    row.append(heading, quantity, action);
    return row;
  }

  function renderCategories() {
    counters.clear();
    const sections = categories.map((category, index) => {
      const section = element('details', 'accordion order-category');
      section.open = expanded.has(category);
      section.addEventListener('toggle', () => {
        if (!section.isConnected) return;
        if (section.open) {
          expanded.add(category);
          populate();
        } else {
          expanded.delete(category);
          for (const item of catalog(category)) inputs.delete(item.id);
          items.replaceChildren();
        }
      });
      const summary = element('summary');
      const count = element('span', 'category-count');
      counters.set(category, count);
      summary.append(element('span', 'category-name', category), count);
      const body = element('div', 'accordion-body');
      const items = element('ul', 'order-items');
      function populate() {
        if (items.childElementCount) return;
        for (const item of catalog(category)) items.append(itemRow(item, category, shared.items));
        updateLastOrders();
        updateOrderSummary();
      }
      if (section.open) populate();
      if (catalog(category).length) body.append(items);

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

  function renderSearch(current, terms) {
    const matches = [];
    const recent = searchScope === 'recent';
    for (const category of categories) {
      const group = searchKey(category);
      for (const item of catalog(category)) {
        const name = searchKey(item.name);
        const last = shared.lastOrders?.[item.id];
        if (recent && !last) continue;
        const candidate = searchScope === 'name' ? name : searchScope === 'category' ? group : name + group;
        if (terms.every(term => candidate.includes(term) ||
            ((searchScope === 'all' || recent) && (group + name).includes(term)))) matches.push({ item, category, last });
      }
    }
    if (recent) matches.sort((a, b) => b.last.localeCompare(a.last));
    searchResults.replaceChildren(...matches.map(({ item, category }) => itemRow(item, category, current, true)));
    searchResults.hidden = matches.length === 0;
    searchSummary.textContent = matches.length ? (recent ? '최근 발주순 · ' : '') + '검색 결과 ' + matches.length + '개'
      : recent && !terms.length ? '발주 이력이 있는 품목이 없습니다.' : '검색 결과가 없습니다.';
  }

  function updateSearchScopes() {
    searchScopes.hidden = !searchEngaged;
    scopeToggle.setAttribute('aria-expanded', searchEngaged);
    scopeToggle.hidden = searchEngaged || (!searchInput.value.trim() && searchScope === 'all');
  }

  function selectedScopeButton() {
    return scopeButtons.find(button => button.dataset.searchScope === searchScope);
  }

  function selectSearchScope(scope) {
    setSearchScope(scope);
    updateSearch();
  }

  function setSearchScope(scope) {
    searchScope = scope;
    searchInput.placeholder = {
      all: '품목명 또는 카테고리 검색',
      name: '품목명 검색',
      category: '분류명 검색',
      recent: '발주 이력 품목 검색',
    }[scope];
    for (const button of scopeButtons) button.setAttribute('aria-pressed', button.dataset.searchScope === scope);
    scopeToggle.textContent = '범위 · ' + selectedScopeButton().textContent;
  }

  function render() {
    inputs.clear();
    clearSearch.hidden = !searchInput.value && searchScope === 'all';
    updateSearchScopes();
    if (statusDate !== date()) announce('');
    if (loadedDay !== date()) {
      categoriesNode.replaceChildren();
      searchResults.replaceChildren();
      searchResults.hidden = true;
      searchSummary.textContent = '';
      orderCount.textContent = '';
      finishButton.disabled = true;
      return;
    }
    const current = shared.items;
    const terms = searchInput.value.trim().split(/\s+/).map(searchKey).filter(Boolean);
    if (terms.length || searchScope === 'recent') {
      counters.clear();
      categoriesNode.replaceChildren();
      renderSearch(current, terms);
    } else {
      searchResults.replaceChildren();
      searchResults.hidden = true;
      searchSummary.textContent = '';
      renderCategories();
    }
    updateOrderSummary();
    updateLastOrders();
  }

  function orderItemsList(items) {
    const list = element('ul', 'history-items');
    for (const item of items) {
      const row = element('li');
      row.append(element('span', 'history-category', item.category), element('span', '', item.name),
        element('strong', '', item.quantity));
      list.append(row);
    }
    return list;
  }

  function historyRecord(record) {
    const details = element('details', 'accordion history-record');
    const summary = element('summary');
    const title = element('span', 'history-record-title');
    const time = new Date(record.savedAt);
    const names = record.items.slice(0, 2).map(item => item.name + ' ' + item.quantity).join(' · ');
    title.append(element('span', 'history-record-preview', names + (record.items.length > 2 ? ' 외 ' + (record.items.length - 2) + '개' : '')));
    if (Number.isFinite(time.getTime())) {
      const savedDay = receiptDay.format(time);
      const [year, month, day] = savedDay.split('-');
      const label = savedDay === record.date ? '' : (year === record.date.slice(0, 4) ? '' : year + '/') + Number(month) + '/' + Number(day) + ' ';
      const saved = element('time', 'history-record-time', '저장 ' + label + receiptTime.format(time));
      saved.dateTime = record.savedAt;
      title.append(saved);
    }
    summary.append(title, element('span', 'category-count', record.items.length + '개 품목'));
    details.append(summary);
    const breakdown = quantitySummary(record.items);
    if (breakdown) details.append(element('p', 'field-note history-quantity', breakdown));
    details.append(orderItemsList(record.items));
    return details;
  }

  function renderHistory() {
    const status = byId('history-status');
    const sorted = sortedRecords();
    const more = byId('more-history');
    more.hidden = sorted.length >= historyTotal || !historyCursor;
    more.disabled = historyLoading;
    retryHistory.hidden = historyState !== 'error';
    retryHistory.disabled = historyLoading;
    const message = historyState === 'error' ? '발주 기록을 갱신하지 못했습니다.' :
      historyState === 'loading' ? '발주 기록을 불러오는 중입니다.' :
      sorted.length ? '총 ' + historyTotal + '건' : '아직 완료한 발주가 없습니다.';
    if (status.textContent !== message) status.textContent = message;
    status.classList.toggle('error', historyState === 'error');
    for (const [id, node] of historyNodes) {
      if (records.has(id)) continue;
      node.remove();
      historyNodes.delete(id);
    }
    const dates = new Map();
    for (const record of sorted) {
      if (!dates.has(record.date)) dates.set(record.date, []);
      dates.get(record.date).push(record);
    }
    for (const [day, group] of historyGroups) {
      if (dates.has(day)) continue;
      group.remove();
      historyGroups.delete(day);
    }
    let dayIndex = 0;
    for (const [day, entries] of dates) {
      let group = historyGroups.get(day);
      if (!group) {
        group = element('div', 'history-group');
        group.append(element('h3', 'history-day', allDates.format(new Date(day + 'T00:00:00Z'))),
          element('div', 'history-group-records'));
        historyGroups.set(day, group);
      }
      if (history.children[dayIndex] !== group) history.insertBefore(group, history.children[dayIndex] || null);
      dayIndex += 1;
      const list = group.lastElementChild;
      entries.forEach((record, index) => {
        let node = historyNodes.get(record.id);
        if (!node) {
          node = historyRecord(record);
          historyNodes.set(record.id, node);
        }
        if (list.children[index] !== node) list.insertBefore(node, list.children[index] || null);
      });
    }
  }

  async function load(more = false) {
    if (historyLoading) return;
    const after = more ? historyCursor : null;
    const since = !after && historyLatest;
    const query = after ? '?after=' + encodeURIComponent(after) : since ? '?since=' + encodeURIComponent(since) : '';
    historyLoading = true;
    renderHistory();
    try {
      const response = await fetch(endpoint + '/history' + query);
      if (response.status === 401) { location.assign('/italyguksi/'); return; }
      if (!response.ok) throw new Error();
      const page = await response.json();
      if (!after && !page.incremental) records.clear();
      for (const record of page.records) records.set(record.id, record);
      if (!page.incremental) historyCursor = page.records.at(-1)?.id || null;
      if (!after) historyLatest = page.latest;
      historyTotal = page.total;
      historyState = 'ready';
    } catch {
      historyState = 'error';
    } finally {
      historyLoading = false;
      updateLastOrders();
      renderHistory();
    }
  }

  finishButton.addEventListener('click', async () => {
    if (reviewing || sending) return;
    const day = date();
    reviewing = true;
    updateOrderSummary();
    try {
      for (const edit of quantityEdits.values()) edit.flush();
      await Promise.all(pendingFor(day).map(([key]) => transmit(key)));
      if (date() !== day || byId('order-workspace').hidden) return;
      if (pendingFor(day).length) { announce('미전송 수량을 먼저 확인해 주세요.', true); return; }
      const items = [];
      for (const category of categories) {
        for (const item of catalog(category)) {
          const value = shared.items[item.id];
          const quantity = value?.quantity?.trim();
          if (isOrderQuantity(quantity) && !value.saved) items.push({ ...item, category, quantity });
        }
      }
      if (!items.length) return;
      if (items.length > 500) {
        announce('한 번에 500개 품목까지 완료할 수 있습니다. 품목을 나눠서 저장하세요.', true);
        return;
      }
      review = { id: crypto.randomUUID(), date: day, items };
      byId('order-review-date').textContent = allDates.format(new Date(day + 'T00:00:00Z')) + ' · ' + items.length + '개 품목';
      reviewItems.replaceChildren(orderItemsList(items));
      reviewDialog.returnValue = '';
      reviewDialog.showModal();
      reviewItems.scrollTop = 0;
      reviewTitle.focus({ preventScroll: true });
    } finally {
      reviewing = false;
      updateOrderSummary();
    }
  });

  reviewDialog.addEventListener('close', async () => {
    const order = review;
    review = null;
    if (reviewDialog.returnValue !== 'confirm') {
      if (!finishButton.disabled && !byId('order-workspace').hidden) finishButton.focus({ preventScroll: true });
      return;
    }
    if (!order || date() !== order.date || sending) return;
    sending = true;
    announce('');
    render();
    try {
      const result = await change(order.date, { action: 'finish', order });
      if (!result) return;
      const { completed } = result;
      if (!records.has(completed.id)) historyTotal += 1;
      records.set(completed.id, completed);
      announce(completed.items.length + '개 품목의 발주 기록을 저장했습니다.', false, order.date);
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
  retryHistory.addEventListener('click', () => load());
  function updateSearch() {
    const pinned = searchBar.getBoundingClientRect().top <= Number.parseFloat(getComputedStyle(searchBar).top) + 1;
    render();
    if (pinned) byId('order-title').scrollIntoView({ block: 'start' });
  }
  searchInput.addEventListener('input', updateSearch);
  scopeToggle.textContent = '범위 · ' + selectedScopeButton().textContent;
  scopeToggle.addEventListener('click', () => {
    searchEngaged = true;
    updateSearchScopes();
    selectedScopeButton().focus({ preventScroll: true });
  });
  searchBar.addEventListener('focusin', event => {
    if (event.target === scopeToggle) return;
    searchEngaged = true;
    updateSearchScopes();
  });
  searchBar.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    requestAnimationFrame(() => {
      searchEngaged = searchBar.contains(document.activeElement);
      updateSearchScopes();
    });
  });
  document.addEventListener('click', event => {
    if (!searchEngaged || searchBar.contains(event.target)) return;
    searchEngaged = false;
    updateSearchScopes();
  });
  for (const button of scopeButtons) {
    button.addEventListener('click', () => selectSearchScope(button.dataset.searchScope));
  }
  clearSearch.addEventListener('click', () => {
    searchInput.value = '';
    searchInput.focus({ preventScroll: true });
    selectSearchScope('all');
  });
  byId('more-history').addEventListener('click', () => {
    load(true);
  });

  byId('retry-order-sync').addEventListener('click', async () => {
    for (const [key, edit] of pendingFor(date())) {
      if (edit.conflict) {
        const canUpdate = edit.serverOrderId === edit.orderId && catalog(edit.category).some(item => item.id === edit.id) && !shared.items[edit.id]?.saved;
        if (canUpdate) {
          const chooseLocal = window.confirm('서버 수량 ' + (edit.server || '빈칸') + ' / 내 수량 ' + (edit.quantity || '빈칸') +
            '\n내 수량으로 저장할까요? 취소하면 서버 값을 사용합니다.');
          if (chooseLocal) { edit.previous = edit.server; delete edit.conflict; }
          else delete pending[key];
        } else {
          if (!window.confirm('품목이 변경 또는 완료됐습니다. 미전송 수량 ' + (edit.quantity || '빈칸') + '을 지울까요?')) continue;
          delete pending[key];
        }
        persist();
      }
      await transmit(key);
    }
    render();
    sync.refresh(true);
  });

  function pollHistory() {
    if (!document.hidden && !byId('history').hidden) load();
  }
  window.setInterval(pollHistory, 12000);
  window.addEventListener('focus', pollHistory);
  function poll() {
    if (document.hidden || byId('order-workspace').hidden) return;
    for (const [key, edit] of pendingFor(date())) if (!edit.conflict && !quantityEdits.has(key)) transmit(key);
    sync.refresh();
  }
  window.setInterval(poll, 5000);
  window.addEventListener('focus', poll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      for (const edit of quantityEdits.values()) edit.flush();
    } else {
      poll();
      pollHistory();
    }
  });

  function searchOptions(query, layer) {
    if (loadedDay !== date()) return [];
    const terms = query.trim().split(/\s+/).map(searchKey).filter(Boolean);
    const choices = [];
    for (const category of categories) {
      if (layer === 'category') {
        if (catalog(category).length && terms.every(term => searchKey(category).includes(term))) {
          choices.push({ value: 'category:' + category, label: category, description: catalog(category).length + '개 품목' });
        }
        continue;
      }
      for (const item of catalog(category)) {
        const last = shared.lastOrders?.[item.id];
        if (layer === 'recent' && !last) continue;
        if (terms.every(term => searchKey(item.name).includes(term))) {
          choices.push({ value: item.id, label: item.name, description: category, last });
        }
      }
    }
    if (layer === 'recent') choices.sort((a, b) => b.last.localeCompare(a.last));
    return choices.slice(0, 12);
  }

  function showSearchChoice(value) {
    const category = value.startsWith('category:') ? value.slice('category:'.length) :
      categories.find(name => catalog(name).some(item => item.id === value));
    if (!category || !categories.includes(category)) return;
    expanded.add(category);
    searchInput.value = '';
    setSearchScope('all');
    render();
    const target = inputs.get(value)?.quantity ?? [...categoriesNode.querySelectorAll('summary')]
      .find(node => node.querySelector('.category-name')?.textContent === category);
    target?.scrollIntoView({ block: 'center' });
    target?.focus({ preventScroll: true });
  }

  return {
    render, load, refresh: sync.refresh,
    searchOptions, showSearchChoice,
    searchGlass(query, layer) {
      searchInput.value = query;
      if (searchScope !== layer) setSearchScope(layer);
      render();
    },
  };
}
