export const maxStaffBatch = 250;
export const maxStaffEntries = 31 * maxStaffBatch;
export const staffSuppliers = { ourhome: '아워홈', vegetables: '야채', unassigned: '미분류' };

const wonFormat = new Intl.NumberFormat('ko-KR');
const quantityFormat = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 3 });
export const money = amount => wonFormat.format(amount);
export const won = amount => money(amount) + '원';
export const quantityText = entry => quantityFormat.format(entry.quantity / 1000) + entry.unit;
export const orderDateText = date => Number(date.slice(5, 7)) + '/' + Number(date.slice(8, 10));
export const staffMonthText = month => Number(month.slice(5, 7)) + '월';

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
    Number.isSafeInteger(entry.amount) && entry.amount >= 0 && entry.amount <= 9_999_999;
}

export function parseStaffLine(line, workDay) {
  if (!validOrderDate(workDay)) return null;
  const text = line.trim();
  const fields = /^(.+?)\s+(\S+)\s+(\S+)$/;
  const prefix = /^(\d{1,2})(?:일|\.)?\s+(.+)$/.exec(text);
  const dated = prefix && fields.exec(prefix[2]);
  const match = dated || fields.exec(text);
  if (!match) return null;
  const [, name, rawQuantity, rawAmount] = match;
  const quantity = /^(\d+(?:\.\d{1,3})?)(\p{L}{1,8})?$/u.exec(rawQuantity.normalize('NFKC'));
  const amount = rawAmount.normalize('NFKC').replace(/원$/, '');
  if (!quantity || !/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(amount)) return null;
  const entry = {
    name,
    orderDate: dated ? workDay.slice(0, 8) + prefix[1].padStart(2, '0') : workDay,
    quantity: Math.round(Number(quantity[1]) * 1000),
    unit: quantity[2]?.toLowerCase() || '개',
    amount: Number(amount.replaceAll(',', '')),
  };
  return validEntry(entry) ? entry : null;
}

export function editStaffEntries(entries, action) {
  if (action.type === 'add') {
    const existing = new Set(entries.map(entry => entry.id));
    return [...entries, ...action.entries.filter(entry => !existing.has(entry.id))];
  }
  if (action.type === 'remove' || action.type === 'move') return entries.filter(entry => entry.id !== action.entryId);
  return entries;
}

export function staffReceipt(entries) {
  return {
    lines: [...entries].sort((a, b) => a.orderDate.localeCompare(b.orderDate)),
    total: entries.reduce((total, entry) => total + entry.amount, 0),
  };
}
