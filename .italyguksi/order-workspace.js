const { categories, uuid, isDay, readData, writeData, orderFrom, readOrders, saveOrder } = require('./order-history');

const file = 'italyguksi-order-workspace.json';
const readWorkspace = () => readData(file, { catalog: {}, drafts: {}, retired: [] });
const validId = value => typeof value === 'string' && uuid.test(value);
const itemName = value => typeof value === 'string' && value.length <= 80 ? value.trim() : '';
const nameKey = (category, name) => category + '/' + name.normalize('NFKC').trim().toLowerCase();
let writes = Promise.resolve();

function completedItems(orders, day) {
  const byId = new Map();
  const byName = new Map();
  for (const order of orders) {
    if (order.date !== day) continue;
    for (const item of order.items) {
      const value = { quantity: item.quantity, saved: true, orderId: order.id };
      byId.set(item.id, value);
      byName.set(nameKey(item.category, item.name), value);
    }
  }
  return (category, item) => byId.get(item.id) || byName.get(nameKey(category, item.name));
}

function snapshot(workspace, orders, day) {
  const completed = completedItems(orders, day);
  const items = {};
  for (const category of categories) {
    for (const item of workspace.catalog[category] || []) {
      const saved = completed(category, item);
      const draft = workspace.drafts[day]?.[item.id];
      // A new history record supersedes the exact draft it completed, even after an interrupted request.
      if (draft && draft.orderId === (saved?.orderId || null)) {
        items[item.id] = { quantity: draft.quantity, orderId: draft.orderId };
      } else if (saved) items[item.id] = saved;
    }
  }
  const byId = new Map(), byName = new Map();
  for (const order of orders) {
    for (const item of order.items) {
      const key = nameKey(item.category, item.name);
      if ((byId.get(item.id) || '') < order.date) byId.set(item.id, order.date);
      if ((byName.get(key) || '') < order.date) byName.set(key, order.date);
    }
  }
  const lastOrders = {};
  for (const [category, products] of Object.entries(workspace.catalog)) {
    for (const item of products) {
      const a = byId.get(item.id) || '', b = byName.get(nameKey(category, item.name)) || '';
      if (a || b) lastOrders[item.id] = a > b ? a : b;
    }
  }
  return { catalog: workspace.catalog, items, lastOrders, latestOrder: orders.at(-1)?.id || null };
}

function importLegacy(workspace, orders, payload) {
  const retired = new Set(workspace.retired);
  const ids = new Set(Object.values(workspace.catalog).flat().map(item => item.id));
  const matches = new Map();
  for (const category of categories) {
    const source = payload.catalog?.[category];
    if (!Array.isArray(source)) continue;
    const products = workspace.catalog[category] ||= [];
    for (const item of source) {
      const name = itemName(item?.name);
      if (!name || !validId(item.id)) continue;
      const key = nameKey(category, name);
      const existing = products.find(product => product.id === item.id || nameKey(category, product.name) === key);
      if (existing) matches.set(item.id, { category, item: existing });
      else if (!ids.has(item.id) && !retired.has(item.id) && !retired.has(key)) {
        const product = { id: item.id, name };
        products.push(product);
        ids.add(item.id);
        matches.set(item.id, { category, item: product });
      }
    }
  }
  for (const [day, draft] of Object.entries(payload.drafts || {})) {
    if (!isDay(day)) continue;
    const completed = completedItems(orders, day);
    for (const [id, values] of Object.entries(draft?.items || {})) {
      const match = matches.get(id);
      if (!match || values?.saved || typeof values?.quantity !== 'string' ||
          !values.quantity.trim() || values.quantity.length > 40 ||
          completed(match.category, match.item)) continue;
      const items = workspace.drafts[day] ||= {};
      items[match.item.id] ??= { quantity: values.quantity, orderId: null };
    }
  }
}

function updateCatalog(workspace, body) {
  if (!categories.includes(body.category)) return 400;
  const products = workspace.catalog[body.category] ||= [];
  const keyFor = name => nameKey(body.category, name);
  if (!validId(body.id)) return 400;
  const existing = products.find(item => item.id === body.id);
  const name = itemName(body.name);
  if (body.action === 'add') {
    if (!name) return 400;
    if (existing?.name === name) return 200;
    if (Object.values(workspace.catalog).flat().some(item => item.id === body.id) ||
        products.some(item => keyFor(item.name) === keyFor(name))) return 409;
    products.push({ id: body.id, name });
    return 200;
  }
  if (!existing) return 409;
  if (body.action === 'remove') {
    workspace.retired.push(existing.id, keyFor(existing.name));
    products.splice(products.indexOf(existing), 1);
    for (const draft of Object.values(workspace.drafts)) delete draft[existing.id];
    return 200;
  }
  if (body.action !== 'rename' || !name) return 400;
  if (products.some(item => item !== existing && keyFor(item.name) === keyFor(name))) return 409;
  if (keyFor(existing.name) !== keyFor(name)) workspace.retired.push(keyFor(existing.name));
  existing.name = name;
  return 200;
}

function updateDraft(workspace, orders, day, body) {
  if (!categories.includes(body.category) || !validId(body.id)) return 400;
  const item = (workspace.catalog[body.category] || []).find(item => item.id === body.id);
  if (!item) return 409;
  const saved = completedItems(orders, day)(body.category, item);
  const orderId = saved?.orderId || null;
  const draft = workspace.drafts[day] ||= {};
  const current = draft[item.id];
  const hasDraft = current?.orderId === orderId;
  if (body.orderId !== orderId || (saved && !hasDraft && body.action !== 'reopen')) return 409;
  if (body.action === 'reopen') {
    if (!saved) return 409;
    if (!hasDraft) draft[item.id] = { quantity: '', orderId };
    return 200;
  }
  if (typeof body.quantity !== 'string' || body.quantity.length > 40) return 400;
  const previous = hasDraft ? current.quantity : '';
  if (body.quantity !== previous && (body.previous ?? '') !== previous) return 409;
  draft[item.id] = { quantity: body.quantity, orderId };
  return 200;
}

async function finish(workspace, orders, day, payload) {
  const { isOrderQuantity } = await import('./order-quantity.mjs');
  const requested = orderFrom(payload);
  if (!requested || requested.date !== day) return { status: 400 };
  const prior = orders.find(record => record.id === requested.id);
  if (prior) return { status: 200, completed: prior };
  requested.items = requested.items.filter(item => isOrderQuantity(item.quantity));
  if (!requested.items.length) return { status: 400 };
  const { items } = snapshot(workspace, orders, day);
  const selected = new Map(requested.items.map(item => [item.id, item]));
  let count = 0;
  for (const category of categories) {
    for (const item of workspace.catalog[category] || []) {
      const value = items[item.id];
      if (value?.saved || !isOrderQuantity(value?.quantity)) continue;
      count += 1;
      const request = selected.get(item.id);
      if (request?.name !== item.name || request.category !== category ||
          request.quantity !== value.quantity.trim()) return { status: 409 };
    }
  }
  if (count !== selected.size) return { status: 409 };
  const completed = await saveOrder(requested);
  orders.push(completed);
  return { status: 200, completed };
}

const snapshots = new Map();
let workspaceRevision = 0;
async function readOrderWorkspace(day) {
  const cached = snapshots.get(day);
  if (cached?.revision === workspaceRevision) return cached.data;
  const revision = workspaceRevision;
  const [workspace, orders] = await Promise.all([readWorkspace(), readOrders()]);
  const data = snapshot(workspace, orders, day);
  if (revision === workspaceRevision) {
    if (snapshots.size >= 16) snapshots.delete(snapshots.keys().next().value);
    snapshots.set(day, { data, revision });
  }
  return data;
}

function changeOrderWorkspace(day, body) {
  const write = writes.then(async () => {
    const [workspace, orders] = await Promise.all([readWorkspace(), readOrders()]);
    if (body.action === 'finish') {
      const result = await finish(workspace, orders, day, body.order);
      if (result.status === 200) workspaceRevision++;
      return { ...result, workspace: snapshot(workspace, orders, day) };
    }
    let status = 200;
    if (body.action === 'import') importLegacy(workspace, orders, body);
    else if (body.action === 'draft' || body.action === 'reopen') status = updateDraft(workspace, orders, day, body);
    else status = updateCatalog(workspace, body);
    if (status === 200) { await writeData(file, workspace); workspaceRevision++; }
    return { status, workspace: snapshot(workspace, orders, day) };
  });
  writes = write.catch(() => {});
  return write;
}

module.exports = { readOrderWorkspace, changeOrderWorkspace };
