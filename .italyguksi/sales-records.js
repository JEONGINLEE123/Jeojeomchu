const { isDay, readData, writeData } = require('./order-history');

const file = 'italyguksi-sales.json';
const monthlyFile = 'italyguksi-monthly-sales.json';
const monthlyModel = import('./monthly-model.mjs');
const closingModel = import('./sales-calculation.mjs');
const readSales = () => readData(file, {});
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short' });
const draftStamp = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'medium' });
const draftName = date => draftStamp.format(new Date(date)).replace(/[ :]/g, '-');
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

function latestValidClosing(records, model, before, month) {
  return Object.keys(records)
    .filter(day => (!before || day < before) && (!month || day.startsWith(month)))
    .sort().reverse().find(day => {
      const closing = records[day]?.closing;
      return closing?.savedAt && closing.draft?.fields && !model.closingIssue(closing.draft.fields);
    });
}

function previousClose(records, day, model) {
  if (day.endsWith('-01')) return null;
  const previous = latestValidClosing(records, model, day, day.slice(0, 7));
  return previous ? { date: previous, accumulated: String(model.closingAccumulated(records[previous].closing.draft.fields)) } : null;
}

async function readDay(day) {
  const [records, model] = await Promise.all([readSales(), closingModel]);
  const record = visibleSalesRecord(records[day] || {});
  const prior = previousClose(records, day, model);
  return prior ? { ...record, previousClose: prior } : record;
}

async function latestClosing(before) {
  const [records, model] = await Promise.all([readSales(), closingModel]);
  // Keep the selected date bounded and skip older incomplete finalizations.
  const day = latestValidClosing(records, model, before);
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

function draftSnapshots(record) {
  const stored = record.draftSaves || [];
  const active = record.sharedDraft;
  if (!active || stored.some(entry => entry.savedAt === active.savedAt)) return stored;
  return [...stored, { ...active, name: active.name || draftName(active.savedAt) }];
}

function clearActiveDraft(record) {
  if (!record.sharedDraft) return;
  record.draftSaves = draftSnapshots(record);
  delete record.sharedDraft;
}

function visibleSalesRecord(record) {
  if (!record) return null;
  const { draftSaves, deletedDrafts, ...visible } = record;
  return visible;
}

async function listClosingDrafts(day) {
  const records = await readSales();
  return [...draftSnapshots(records[day] || {})].reverse().map(({ name, savedAt }) => ({ name, savedAt }));
}

async function readClosingDraft(day, name) {
  const records = await readSales();
  return draftSnapshots(records[day] || {}).find(entry => entry.name === name) || null;
}

function deleteClosingDraft(day, name) {
  const write = writes.then(async () => {
    const records = await readSales();
    const current = records[day];
    if (!current) return null;
    const snapshots = draftSnapshots(current);
    const selected = snapshots.find(entry => entry.name === name);
    if (!selected) return current;
    const { savedAt, requestId } = selected;
    current.draftSaves = snapshots.filter(entry => entry !== selected);
    current.deletedDrafts = [...(current.deletedDrafts || []), { name, ...(requestId && { requestId }) }];
    if (current.sharedDraft?.savedAt === savedAt) delete current.sharedDraft;
    await writeData(file, records);
    return current;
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
    const workLogReview = pick(body.draft.workLogReview || {}, ['staff', 'crew'],
      lines => Array.isArray(lines) && lines.length <= 500 && lines.every(text(2000)));
    if (!workLogReview) return { status: 400 };
    if (Object.keys(workLogReview).length) draft.workLogReview = workLogReview;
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
    const snapshots = draftSnapshots(current);
    const deleted = current.deletedDrafts || [];
    const requestId = body.requestId;
    const matches = entry => JSON.stringify(entry?.draft) === JSON.stringify(draft);
    if (requestId !== undefined) {
      if (typeof requestId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(requestId)) return { status: 400 };
      if (deleted.some(entry => entry.requestId === requestId)) return { status: 409, record: current };
      const replay = snapshots.find(entry => entry.requestId === requestId);
      if (replay) return matches(replay) && body.closingVersion === replay.closingVersion
        ? { status: 200, record: current, savedDraft: { name: replay.name, savedAt: replay.savedAt } }
        : { status: 409, record: current };
    }
    if (body.closingVersion !== closingVersion ||
        (body.version !== (existing?.savedAt || null) && (requestId || !matches(existing)))) {
      return { status: 409, record: current };
    }
    if (!requestId && matches(existing)) return { status: 200, record: current };
    let timestamp = Math.max(Date.now(), snapshots.length ? Date.parse(snapshots.at(-1).savedAt) + 1 : 0);
    const names = new Set([...snapshots, ...deleted].map(entry => entry.name));
    while (names.has(draftName(timestamp))) timestamp += 1000;
    const savedAt = new Date(timestamp).toISOString();
    const snapshot = { name: draftName(savedAt), draft, closingVersion, savedAt, ...(requestId && { requestId }) };
    records[day] = { ...current, sharedDraft: snapshot, draftSaves: [...snapshots, snapshot] };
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
    const sameAsExisting = () => existing && Object.entries(data).every(([key, value]) =>
      JSON.stringify(value) === JSON.stringify(existing[key]));
    if (type === 'lunch' && sameAsExisting()) return { status: 200, record: current };
    if (type === 'lunch' && existing && body.version !== existing.savedAt) {
      const changed = body.edited;
      if (!Array.isArray(changed) || !body.base || changed.some(key => !lunchKeys.includes(key) ||
          (existing.fields[key] !== body.base[key] && existing.fields[key] !== data.fields[key]))) {
        return { status: 409, record: current };
      }
      data.fields = { ...existing.fields, ...Object.fromEntries(changed.map(key => [key, data.fields[key]])) };
    }
    if (type === 'closing') {
      const model = await closingModel;
      const changed = body.lunchVersion !== (current.lunch?.savedAt || null) ||
        body.closingVersion !== (current.closing?.savedAt || null) ||
        (Object.hasOwn(body, 'sharedDraftVersion') && body.sharedDraftVersion !== sharedVersion);
      const fields = { ...data.draft.fields, ...current.lunch?.fields };
      if (!fields.yesterdaySales && !fields.accumulated) {
        const prior = previousClose(records, day, model);
        if (day.endsWith('-01')) fields.yesterdaySales = '0';
        else if (prior) fields.yesterdaySales = prior.accumulated;
      }
      const issue = model.closingIssue(fields);
      data.draft.fields = fields;
      if (!issue && sameAsExisting()) {
        if (sharedVersion) {
          clearActiveDraft(current);
          await writeData(file, records);
        }
        return { status: 200, record: current };
      }
      if (changed) return { status: 409, record: current };
      if (issue) return { status: 422, record: { ...current, issue } };
    }
    const savedAt = new Date(Math.max(Date.now(), existing ? Date.parse(existing.savedAt) + 1 : 0)).toISOString();
    records[day] = { ...current, [type]: { ...data, savedAt } };
    if (type === 'closing') clearActiveDraft(records[day]);
    await writeData(file, records);
    return { status: 200, record: records[day] };
  });
  writes = write.catch(() => {});
  return write;
}

module.exports = { validDate, readDay, latestClosing, monthlyYears, readMonthly, saveMonthly, saveReport,
  listClosingDrafts, readClosingDraft, deleteClosingDraft, shareClosingDraft, visibleSalesRecord };
