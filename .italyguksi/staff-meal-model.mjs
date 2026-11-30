export const maxStaffEntries = 250;
export const nameKey = name => name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

const wonFormat = new Intl.NumberFormat('ko-KR');
const quantityFormat = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 3 });
export const money = amount => wonFormat.format(amount);
export const won = amount => money(amount) + '원';
export const quantityText = entry => quantityFormat.format(entry.quantity / 1000) + entry.unit;
export const orderDateText = date => Number(date.slice(5, 7)) + '/' + Number(date.slice(8, 10));

function validOrderDate(value) {
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

export function validEntry(entry) {
  return entry && typeof entry.name === 'string' && entry.name === entry.name.trim() &&
    entry.name.length > 0 && entry.name.length <= 80 && !/[\r\n]/.test(entry.name) &&
    validOrderDate(entry.orderDate) &&
    Number.isSafeInteger(entry.quantity) && entry.quantity > 0 && entry.quantity <= 9_999_999 &&
    typeof entry.unit === 'string' && /^\p{L}{1,8}$/u.test(entry.unit) &&
    Number.isSafeInteger(entry.unitPrice) && entry.unitPrice >= 0 && entry.unitPrice <= 9_999_999;
}

export function parseStaffLine(line, workDay) {
  if (!validOrderDate(workDay)) return null;
  const text = line.trim();
  const fields = /^(.+?)\s+(\S+)\s+(\S+)$/;
  const prefix = /^(\d{1,2})(?:일|\.)?\s+(.+)$/.exec(text);
  const dated = prefix && fields.exec(prefix[2]);
  const match = dated || fields.exec(text);
  if (!match) return null;
  const [, name, rawQuantity, rawPrice] = match;
  const amount = /^(\d+(?:\.\d{1,3})?)(\p{L}{1,8})?$/u.exec(rawQuantity.normalize('NFKC'));
  const price = rawPrice.normalize('NFKC').replace(/원$/, '');
  if (!amount || !/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(price)) return null;
  const entry = {
    name,
    orderDate: dated ? workDay.slice(0, 8) + prefix[1].padStart(2, '0') : workDay,
    quantity: Math.round(Number(amount[1]) * 1000),
    unit: amount[2]?.toLowerCase() || '개',
    unitPrice: Number(price.replaceAll(',', '')),
  };
  return validEntry(entry) ? entry : null;
}

export function editStaffEntries(entries, action) {
  if (action.type === 'add') {
    const existing = new Set(entries.map(entry => entry.id));
    return [...entries, ...action.entries.filter(entry => !existing.has(entry.id))];
  }
  if (action.type === 'remove') return entries.filter(entry => entry.id !== action.entryId);
  if (action.type === 'merge') {
    const from = nameKey(action.from);
    return entries.map(entry => nameKey(entry.name) === from ? { ...entry, name: action.into } : entry);
  }
  return entries;
}

export function staffReceipt(entries) {
  const lines = new Map();
  let total = 0;
  for (const entry of entries) {
    const key = JSON.stringify([entry.orderDate, nameKey(entry.name), entry.unit, entry.unitPrice]);
    const line = lines.get(key) || {
      orderDate: entry.orderDate, name: entry.name, quantity: 0, unit: entry.unit, unitPrice: entry.unitPrice, subtotal: 0,
    };
    const subtotal = Math.round(entry.quantity * entry.unitPrice / 1000);
    line.quantity += entry.quantity;
    line.subtotal += subtotal;
    total += subtotal;
    lines.set(key, line);
  }
  return { lines: [...lines.values()], total };
}

function editDistance(left, right, limit) {
  if (Math.abs(left.length - right.length) > limit) return limit + 1;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i++) {
    const current = [i];
    for (let j = 1; j <= right.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1,
        previous[j - 1] + Number(left[i - 1] !== right[j - 1]));
    }
    if (Math.min(...current) > limit) return limit + 1;
    previous = current;
  }
  return previous[right.length];
}

export function similarStaffNames(entries) {
  const names = new Map();
  for (const { name } of entries) {
    const key = nameKey(name);
    const compact = key.replace(/[\s._-]+/g, '');
    if (compact.length >= 2 && compact.length <= 32 && !names.has(key)) {
      names.set(key, { name, compact, sound: Array.from(compact.normalize('NFKD')) });
    }
  }
  const unique = [...names.values()];
  const suggestions = [];
  for (let i = 0; i < unique.length; i++) {
    const left = unique[i];
    for (let j = i + 1; j < unique.length; j++) {
      const right = unique[j];
      const limit = Math.min(3, Math.max(1, Math.floor(Math.min(left.sound.length, right.sound.length) / 3)));
      if (Math.abs(left.compact.length - right.compact.length) > 1 ||
          !Array.from(left.compact).some(letter => right.compact.includes(letter))) continue;
      const distance = editDistance(left.sound, right.sound, limit);
      if (distance <= limit) suggestions.push({ left: left.name, right: right.name, distance });
    }
  }
  return suggestions.sort((a, b) => a.distance - b.distance).slice(0, 12);
}
