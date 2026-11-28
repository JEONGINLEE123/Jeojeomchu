const fs = require('node:fs/promises');
const { constants } = require('node:fs');
const path = require('node:path');

const categories = [
  '음료', '와인', '맥주', '에이드 액상', '보드카',
  '육류', '대창,곱창', '수산물', '아워홈', '인터넷', '숯', '냉동트러플', '야채',
];
const dataDirectory = process.env.RAILWAY_VOLUME_MOUNT_PATH || process.env.ITALYGUKSI_DATA_DIR;
const filename = dataDirectory && path.join(dataDirectory, 'italyguksi-orders.json');
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
let writes = Promise.resolve();

async function readOrders() {
  if (!filename) throw new Error('Order history requires a persistent data directory');
  try {
    return JSON.parse(await fs.readFile(filename, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') {
      await fs.access(dataDirectory, constants.W_OK);
      return [];
    }
    throw error;
  }
}

function orderFrom(body) {
  const { id, date, items } = body || {};
  if (typeof id !== 'string' || !uuid.test(id) || typeof date !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(date)) return null;
  const atMidnight = new Date(date + 'T00:00:00Z');
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short' }).format();
  if (!Number.isFinite(+atMidnight) || atMidnight.toISOString().slice(0, 10) !== date || date > today) return null;
  if (!Array.isArray(items) || items.length === 0 || items.length > 500) return null;

  const ids = new Set();
  const selected = [];
  for (const item of items) {
    const { id: itemId, category } = item || {};
    const name = typeof item?.name === 'string' ? item.name.trim() : '';
    const quantity = typeof item?.quantity === 'string' ? item.quantity.trim() : '';
    if (typeof itemId !== 'string' || !uuid.test(itemId) || ids.has(itemId) || !categories.includes(category)) return null;
    if (!name || name.length > 80 || !quantity || quantity.length > 40) return null;
    ids.add(itemId);
    selected.push({ id: itemId, category, name, quantity });
  }
  return { id, date, items: selected };
}

function saveOrder(order) {
  // The service has a single replica. Serialize writes so overlapping completions keep both orders.
  const write = writes.then(async () => {
    const orders = await readOrders();
    const prior = orders.find(item => item.id === order.id);
    if (prior) return prior;
    const record = { ...order, savedAt: new Date().toISOString() };
    const temp = filename + '.tmp';
    await fs.writeFile(temp, JSON.stringify([...orders, record]), { encoding: 'utf8', mode: 0o600, flush: true });
    await fs.rename(temp, filename);
    return record;
  });
  writes = write.catch(() => {});
  return write;
}

module.exports = { orderFrom, readOrders, saveOrder };
