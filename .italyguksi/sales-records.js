const { isDay, readData, writeData } = require('./order-history');

const file = 'italyguksi-sales.json';
const monthlyFile = 'italyguksi-monthly-sales.json';
const monthlyModel = import('./monthly-model.mjs');
const readSales = () => readData(file, {});
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short' });
const lunchKeys = ['lunchSales', 'lunchTables', 'lunchGuests'];
const numberKeys = [...lunchKeys, 'dinnerSales', 'dinnerTables', 'dinnerGuests', 'todayTables', 'todayGuests',
  'yesterdaySales', 'todaySales', 'accumulated', 'card', 'gross', 'net', 'cash', 'easyPay', 'cashPhysical', 'cashTransfer',
  'cashReceipt', 'cashOther', 'draw', 'prepaid', 'service', 'otherDiscount', 'discount',
  'visitTeams', 'visitGuests', 'chinaTeams', 'chinaGuests', 'japanTeams', 'japanGuests',
  'westTeams', 'westGuests', 'reviewTeams', 'reviewGuests'];
const noteKeys = ['complaints', 'soldOut', 'broken', 'notes', 'staff', 'crew'];
const countKeys = ['teams', 'guests', 'naver', 'google', 'map', 'friend'];
const reportKeys = ['sales', 'closing', 'event'];
const maxReport = 64_000;
let writes = Promise.resolve();

function validDate(day) {
  return isDay(day) && day <= today.format();
}

function pick(source, keys, isValid) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null;
  const selected = {};
  for (const key of keys) {
    if (!Object.hasOwn(source, key)) continue;
    if (!isValid(source[key])) return null;
    selected[key] = source[key];
  }
  return selected;
}

const numeric = value => (typeof value === 'string' || typeof value === 'number') && /^\d{0,12}$/.test(String(value));
const numberStrings = fields => Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, String(value)]));
const text = limit => value => typeof value === 'string' && value.length <= limit;

function closingDraft(body) {
  const numbers = pick(body?.fields, numberKeys, numeric);
  const notes = pick(body?.fields, noteKeys, text(maxReport));
  const edits = pick(body?.edits, reportKeys, text(maxReport));
  if (!numbers || !notes || !edits || !Array.isArray(body?.entries) || body.entries.length > 500) return null;
  const entries = [];
  for (const entry of body.entries) {
    const counts = pick(entry, countKeys, numeric);
    const name = pick(entry, ['name'], text(80));
    if (!counts || !name) return null;
    entries.push({ ...name, ...numberStrings(counts) });
  }
  return { fields: { ...numberStrings(numbers), ...notes }, entries, edits };
}

async function readDay(day) {
  const records = await readSales();
  const record = records[day] || {};
  if (day.endsWith('-01')) return record;
  const priorDay = day.slice(0, 8) + String(Number(day.slice(8)) - 1).padStart(2, '0');
  const prior = records[priorDay]?.closing?.draft?.fields;
  if (!prior) return record;
  const { accumulatedSales } = await import('./sales-calculation.mjs');
  const value = accumulatedSales(prior) ?? (prior.accumulated || null);
  return value === null ? record : { ...record, previousClose: { date: priorDay, accumulated: String(value) } };

}

async function latestClosing(before) {
  const records = await readSales();
  const day = Object.keys(records)
    .filter(day => records[day]?.closing?.savedAt && (!before || day < before))
    .sort().at(-1);
  return day ? { date: day, closing: records[day].closing, lunch: records[day].lunch || null } : null;
}

async function monthlyYears() {
  const records = await readData(monthlyFile, {});
  const { isMonthlyPeriod } = await monthlyModel;
  return [...new Set(Object.keys(records).filter(isMonthlyPeriod).map(key => key.slice(0, 4)))].sort().reverse();
}

async function readMonthly(month) {
  const { isMonthlyPeriod } = await monthlyModel;
  if (!isMonthlyPeriod(month)) return { status: 400 };
  const records = await readData(monthlyFile, {});
  return { status: 200, record: records[month] || null };
}

function saveMonthly(month, body) {
  const write = writes.then(async () => {
    const { isMonthlyPeriod, monthlySalesFields, monthlyMenu, formatMonthlyClose, mergeMonthlyFields } = await monthlyModel;
    if (!isMonthlyPeriod(month)) return { status: 400 };
    const keys = [...monthlySalesFields, ...monthlyMenu.flatMap(([, items]) => items)].map(([key]) => key);
    const selected = pick(body?.fields, keys, numeric);
    if (!selected) return { status: 400 };
    let fields = Object.fromEntries(Object.entries(numberStrings(selected)).filter(([, value]) => value !== ''));
    if (!Object.keys(fields).length) return { status: 400 };
    const records = await readData(monthlyFile, {});
    const existing = records[month] || null;
    if (existing && JSON.stringify(fields) === JSON.stringify(existing.fields)) return { status: 200, record: existing };
    if (body.version !== (existing?.savedAt || null)) {
      const base = pick(body.base, keys, numeric);
      if (!base) return { status: 409, record: existing };
      const merge = mergeMonthlyFields(numberStrings(base), fields, existing?.fields || {});
      if (merge.conflicts.length) return { status: 409, record: existing };
      fields = merge.fields;
      if (!Object.keys(fields).length) return { status: 400 };
    }
    const savedAt = new Date(Math.max(Date.now(), existing ? Date.parse(existing.savedAt) + 1 : 0)).toISOString();
    const record = { fields, report: formatMonthlyClose(month, fields), savedAt };
    records[month] = record;
    await writeData(monthlyFile, records);
    return { status: 200, record };
  });
  writes = write.catch(() => {});
  return write;
}

function shareClosingDraft(day, body) {
  const write = writes.then(async () => {
    const draft = closingDraft(body?.draft);
    const editBases = pick(body?.draft?.editBases || {}, reportKeys, text(maxReport));
    if (!draft || !editBases) return { status: 400 };
    for (const key of lunchKeys) delete draft.fields[key];
    draft.editBases = editBases;
    const carry = body.draft.carry;
    if (isDay(carry?.date) && carry.date < day && numeric(carry.accumulated)) {
      draft.carry = { date: carry.date, accumulated: String(carry.accumulated) };
    }
    if (isDay(body.draft.templateDate) && body.draft.templateDate < day) draft.templateDate = body.draft.templateDate;
    const hasInput = [draft.fields, ...draft.entries, draft.edits]
      .some(values => Object.values(values).some(value => String(value).trim()));
    if (!hasInput) return { status: 422 };
    const records = await readSales();
    const current = records[day] || {};
    const closingVersion = current.closing?.savedAt || null;
    const existing = current.sharedDraft;
    if (body.closingVersion !== closingVersion ||
        (body.version !== (existing?.savedAt || null) &&
          JSON.stringify(existing?.draft) !== JSON.stringify(draft))) {
      return { status: 409, record: current };
    }
    if (existing && JSON.stringify(existing.draft) === JSON.stringify(draft)) return { status: 200, record: current };
    const savedAt = new Date(Math.max(Date.now(), existing ? Date.parse(existing.savedAt) + 1 : 0)).toISOString();
    records[day] = { ...current, sharedDraft: { draft, closingVersion, savedAt } };
    await writeData(file, records);
    return { status: 200, record: records[day] };
  });
  writes = write.catch(() => {});
  return write;
}

function saveReport(day, type, body) {
  const write = writes.then(async () => {
    const records = await readSales();
    const current = records[day] || {};
    let data;
    if (type === 'lunch') {
      const fields = pick(body?.fields, lunchKeys, numeric);
      if (!fields || !lunchKeys.every(key => fields[key] !== undefined && fields[key] !== '')) return { status: 400 };
      data = { fields: numberStrings(fields) };
    } else {
      const draft = closingDraft(body?.draft);
      const report = body?.report;
      if (!draft || !text(maxReport)(report) || !report.trim()) return { status: 400 };
      data = { draft, report };
    }
    const existing = current[type];
    const sharedVersion = current.sharedDraft?.savedAt || null;
    if (type === 'closing' && sharedVersion && body.sharedDraftVersion !== sharedVersion) {
      return { status: 409, record: current };
    }
    if (existing && Object.entries(data).every(([key, value]) => JSON.stringify(value) === JSON.stringify(existing[key]))) {
      if (type === 'closing' && sharedVersion) {
        delete current.sharedDraft;
        await writeData(file, records);
      }
      return { status: 200, record: current };
    }
    if (type === 'lunch' && existing && body.version !== existing.savedAt) {
      const changed = body.edited;
      if (!Array.isArray(changed) || !body.base || changed.some(key => !lunchKeys.includes(key) ||
          (existing.fields[key] !== body.base[key] && existing.fields[key] !== data.fields[key]))) {
        return { status: 409, record: current };
      }
      data.fields = { ...existing.fields, ...Object.fromEntries(changed.map(key => [key, data.fields[key]])) };
    }
    if (type === 'closing') {
      const meaningful = Object.entries(data.draft.fields).some(([key, val]) => !lunchKeys.includes(key) && String(val).trim()) ||
        data.draft.entries.some(entry => Object.values(entry).some(val => String(val).trim())) ||
        Object.values(data.draft.edits).some(val => val.trim());
      const hasFinancialData = fields => numberKeys.some(key => !lunchKeys.includes(key) && numeric(fields[key]) && String(fields[key]) !== '');
      if (existing && hasFinancialData(existing.draft.fields) && !hasFinancialData(data.draft.fields)) return { status: 422, record: current };
      if (!meaningful) return { status: 422, record: current };
    }
    if (type === 'closing' && (body.lunchVersion !== (current.lunch?.savedAt || null) ||
        body.closingVersion !== (current.closing?.savedAt || null) ||
        (Object.hasOwn(body, 'sharedDraftVersion') && body.sharedDraftVersion !== sharedVersion))) {
      return { status: 409, record: current };
    }
    const savedAt = new Date(Math.max(Date.now(), existing ? Date.parse(existing.savedAt) + 1 : 0)).toISOString();
    records[day] = { ...current, [type]: { ...data, savedAt } };
    if (type === 'closing') delete records[day].sharedDraft;
    await writeData(file, records);
    return { status: 200, record: records[day] };
  });
  writes = write.catch(() => {});
  return write;
}

module.exports = { validDate, readDay, latestClosing, monthlyYears, readMonthly, saveMonthly, saveReport, shareClosingDraft };
