const fs = require('node:fs/promises');
const { constants } = require('node:fs');
const path = require('node:path');

const categories = [
  '음료', '와인', '맥주', '에이드 액상', '보드카',
  '육류', '대창,곱창', '수산물', '아워홈', '인터넷', '숯', '냉동트러플', '야채',
];
const dataDirectory = process.env.RAILWAY_VOLUME_MOUNT_PATH || process.env.ITALYGUKSI_DATA_DIR;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short' });
const historyFile = 'italyguksi-orders.json';
let writes = Promise.resolve();

async function readData(file, empty) {
  if (!dataDirectory) throw new Error('Italyguksi requires a persistent data directory');
  const filename = path.join(dataDirectory, file);
  try {
    return JSON.parse(await fs.readFile(filename, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') {
      await fs.access(dataDirectory, constants.W_OK);
      return empty;
    }
    throw error;
  }
}

async function writeData(file, data) {
  const filename = path.join(dataDirectory, file);
  const temp = filename + '.tmp';
  await fs.writeFile(temp, JSON.stringify(data), { encoding: 'utf8', mode: 0o600, flush: true });
  await fs.rename(temp, filename);
}

const readOrders = () => readData(historyFile, []);

function isDay(date) {
  if (typeof date !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(date)) return false;
  const midnight = new Date(date + 'T00:00:00Z');
  return Number.isFinite(+midnight) && midnight.toISOString().slice(0, 10) === date;
}

function orderFrom(body) {
  const { id, date, items } = body || {};
  if (typeof id !== 'string' || !uuid.test(id) || !isDay(date) || date > dayFormat.format()) return null;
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
    await writeData(historyFile, [...orders, record]);
    return record;
  });
  writes = write.catch(() => {});
  return write;
}

module.exports = { categories, uuid, isDay, readData, writeData, orderFrom, readOrders, saveOrder };
