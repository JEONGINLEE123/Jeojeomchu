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

export function validStaffName(name) {
  return typeof name === 'string' && name === name.trim() && name.length > 0 && name.length <= 80 && !/[\r\n]/.test(name);
}

export function validEntry(entry) {
  return entry && validStaffName(entry.name) &&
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
  if (action.type === 'edit') return entries.map(entry => entry.id === action.entry.id ? action.entry : entry);
  if (action.type === 'remove' || action.type === 'move') return entries.filter(entry => entry.id !== action.entryId);
  if (action.type === 'rename') {
    return entries.map(entry => entry.name === action.from ? { ...entry, name: action.to } : entry);
  }
  return entries;
}

export function staffReceipt(entries) {
  return {
    lines: [...entries].sort((a, b) => a.orderDate.localeCompare(b.orderDate)),
    total: entries.reduce((total, entry) => total + entry.amount, 0),
  };
}

function staffNameGroups(entries) {
  const counts = new Map();
  for (const { name } of entries) counts.set(name, (counts.get(name) || 0) + 1);
  const groups = new Map();
  for (const [name, count] of counts) {
    const words = name.normalize('NFKC').toLowerCase().match(/\d+(?:[.,]\d+)*|[\p{L}\p{M}]+|\p{N}+/gu) || [];
    const compact = words.join('');
    if (compact.length < 2) continue;
    if (!groups.has(compact)) groups.set(compact, { compact, names: [], words: new Set(), longer: new Set() });
    const group = groups.get(compact);
    group.names.push({ name, count });
    group.words.add(words.join(' '));
  }
  for (const group of groups.values()) {
    group.names.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko'));
    group.preferred = group.names[0];
  }
  return groups;
}

function linkDetailedNames(groups) {
  for (const target of groups.values()) {
    const candidates = new Set();
    for (const form of target.words) {
      const words = form.split(' ');
      for (let start = 0; start < words.length; start++) {
        let part = '';
        for (let end = start; end < words.length; end++) {
          part += words[end];
          if (part !== target.compact) candidates.add(part);
        }
      }
    }
    for (let i = 4; i < target.compact.length; i++) candidates.add(target.compact.slice(0, i));
    const numbers = (target.compact.match(/\d+(?:[.,]\d+)*/g) || []).join('/');
    for (const name of candidates) {
      const base = groups.get(name);
      if (!base || name.length < 3) continue;
      const baseNumbers = (name.match(/\d+(?:[.,]\d+)*/g) || []).join('/');
      if (!baseNumbers || baseNumbers === numbers) base.longer.add(target);
    }
  }
}

function editDistance(left, right) {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i++) {
    const current = [i];
    for (let j = 1; j <= right.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1,
        previous[j - 1] + Number(left[i - 1] !== right[j - 1]));
    }
    if (Math.min(...current) > 2) return 3;
    previous = current;
  }
  return previous[right.length];
}

function typoSuggestions(groups) {
  const buckets = new Map();
  const suggestions = [];
  for (const group of groups.values()) {
    const { compact } = group;
    if (!/^[가-힣]{3,12}$/.test(compact) || [...group.words].some(words => words.includes(' ')) || compact.endsWith('맛')) continue;
    const sound = compact.normalize('NFD');
    const keys = [compact.length + '/start/' + compact.slice(0, 2), compact.length + '/end/' + sound[0] + compact.at(-1)];
    const neighbors = new Set(keys.flatMap(key => buckets.get(key) || []));
    for (const other of neighbors) {
      if (editDistance(sound, other.sound) > 2) continue;
      const pair = [group.preferred, other.name].sort((a, b) => a.count - b.count);
      const [from, to] = pair;
      suggestions.push({ from: from.name, to: to.name, count: from.count, either: from.count === to.count });
    }
    const candidate = { sound, name: group.preferred };
    for (const key of keys) {
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(candidate);
    }
  }
  return suggestions;
}

export function staffNameSuggestions(entries) {
  const groups = staffNameGroups(entries);
  linkDetailedNames(groups);
  const detailed = [];
  const spelling = [];
  const typoGroups = new Map();
  for (const group of groups.values()) {
    const longer = [...group.longer];
    const mostDetailed = longer.filter(candidate => !longer.some(other => candidate.longer.has(other)));
    const hasPreferredDetail = mostDetailed.length === 1;
    const target = hasPreferredDetail ? mostDetailed[0].preferred : group.preferred;
    const suggestions = hasPreferredDetail ? detailed : spelling;
    for (const { name, count } of group.names) {
      if (name !== target.name) suggestions.push({ from: name, to: target.name, count });
    }
    if (!longer.length) typoGroups.set(group.compact, group);
  }
  return [...detailed, ...spelling, ...typoSuggestions(typoGroups)];
}
