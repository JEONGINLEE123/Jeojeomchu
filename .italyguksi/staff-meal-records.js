const { readData, writeData, uuid } = require('./order-history');
const model = import('./staff-meal-model.mjs');

const file = 'italyguksi-staff-meals.json';
const empty = () => ({ entries: [], calculatedAt: null, actions: [] });
let writes = Promise.resolve();

function cleanEntry(entry, day) {
  const { id, name, orderDate = day, quantity, unit, amount, unitPrice } = entry || {};
  return { id, name, orderDate, quantity, unit, amount: amount ?? unitPrice };
}

function supplierRecord(dayRecord, day, supplier) {
  const record = supplier === 'unassigned' ? dayRecord : ((dayRecord.suppliers ||= {})[supplier] ||= empty());
  record.entries = record.entries.map(entry => cleanEntry(entry, day));
  return record;
}

function publicRecord(dayRecord, record, legacy) {
  const entries = legacy ? record.entries.map(({ amount, ...entry }) => ({ ...entry, unitPrice: amount })) : record.entries;
  return { entries, calculatedAt: record.calculatedAt, hasUnassigned: dayRecord.entries.length > 0 };
}

async function readStaffMeal(day, supplier) {
  const { staffSuppliers } = await model;
  if (supplier && !Object.hasOwn(staffSuppliers, supplier)) return null;
  const dayRecord = (await readData(file, {}))[day] || empty();
  return publicRecord(dayRecord, supplierRecord(dayRecord, day, supplier || 'unassigned'), !supplier);
}

function changeStaffMeal(day, supplier, action) {
  const write = writes.then(async () => {
    const { editStaffEntries, nameKey, validEntry, maxStaffEntries, staffSuppliers } = await model;
    if (supplier && !Object.hasOwn(staffSuppliers, supplier)) return { status: 400, record: null };
    const days = await readData(file, {});
    const dayRecord = days[day] ||= empty();
    const record = supplierRecord(dayRecord, day, supplier || 'unassigned');
    const reply = status => ({ status, record: publicRecord(dayRecord, record, !supplier) });
    if (typeof action?.id !== 'string' || !uuid.test(action.id)) return reply(400);
    if (record.actions.includes(action.id)) return reply(200);

    if (action.type === 'add') {
      if (!Array.isArray(action.entries) || !action.entries.length) return reply(400);
      const clean = action.entries.map(entry => cleanEntry(entry, day));
      if (!clean.every(entry => validEntry(entry) && entry.orderDate.slice(0, 7) === day.slice(0, 7) &&
          typeof entry.id === 'string' && uuid.test(entry.id)) || new Set(clean.map(entry => entry.id)).size !== clean.length) return reply(400);
      const entries = editStaffEntries(record.entries, { ...action, entries: clean });
      if (entries.length > maxStaffEntries) return reply(409);
      record.entries = entries;
      record.calculatedAt = null;
    } else if (action.type === 'move') {
      if (supplier !== 'unassigned' || action.to === 'unassigned' || !Object.hasOwn(staffSuppliers, action.to)) return reply(400);
      const entry = record.entries.find(item => item.id === action.entryId);
      const target = supplierRecord(dayRecord, day, action.to);
      if (!entry || target.entries.length >= maxStaffEntries || target.entries.some(item => item.id === entry.id)) return reply(409);
      target.entries.push(entry);
      target.calculatedAt = null;
      record.entries = editStaffEntries(record.entries, action);
      record.calculatedAt = null;
    } else if (action.type === 'remove') {
      if (typeof action.entryId !== 'string' || !uuid.test(action.entryId)) return reply(400);
      record.entries = editStaffEntries(record.entries, action);
      record.calculatedAt = null;
    } else if (action.type === 'merge') {
      if (typeof action.from !== 'string' || typeof action.into !== 'string' ||
          !record.entries.some(entry => entry.name === action.into) ||
          !record.entries.some(entry => nameKey(entry.name) === nameKey(action.from))) return reply(409);
      record.entries = editStaffEntries(record.entries, action);
    } else if (action.type === 'finish') {
      if (!record.entries.length || !Array.isArray(action.entries) || action.entries.length !== record.entries.length ||
          !record.entries.every((entry, index) => {
            const expected = cleanEntry(action.entries[index], day);
            return Object.keys(entry).every(key => entry[key] === expected[key]);
          })) return reply(409);
      record.calculatedAt = new Date().toISOString();
    } else {
      return reply(400);
    }

    record.actions.push(action.id);
    if (record.actions.length > 1000) record.actions.shift();
    await writeData(file, days);
    return reply(200);
  });
  writes = write.catch(() => {});
  return write;
}

module.exports = { readStaffMeal, changeStaffMeal };
