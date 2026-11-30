const { createHash } = require('node:crypto');
const { readData, writeData, uuid } = require('./order-history');
const model = import('./staff-meal-model.mjs');

const file = 'italyguksi-staff-meals.json';
const empty = () => ({ entries: [], calculatedAt: null, actions: [] });
let writes = Promise.resolve();

function cleanEntry(entry, day) {
  const { id, name, orderDate = day, quantity, unit, amount, unitPrice } = entry || {};
  return { id, name, orderDate, quantity, unit, amount: amount ?? unitPrice };
}

function supplierRecord(monthData, supplier) {
  return supplier === 'unassigned' ? monthData : ((monthData.suppliers ||= {})[supplier] ||= empty());
}

function monthRecord(data, month, suppliers) {
  const record = data[month] ||= empty();
  for (const [day, old] of Object.entries(data)) {
    if (!day.startsWith(month + '-')) continue;
    for (const supplier of Object.keys(suppliers)) {
      const source = supplier === 'unassigned' ? old : old.suppliers?.[supplier];
      if (!source) continue;
      const target = supplierRecord(record, supplier);
      if (source.entries.length) {
        if (!target.entries.length) target.calculatedAt = source.calculatedAt;
        else if (!target.calculatedAt || !source.calculatedAt) target.calculatedAt = null;
        else if (source.calculatedAt > target.calculatedAt) target.calculatedAt = source.calculatedAt;
        target.entries.push(...source.entries.map(entry => cleanEntry(entry, day)));
      }
      target.actions = [...target.actions, ...source.actions].slice(-1000);
    }
    delete data[day];
  }
  return record;
}

function revision(entries) {
  return createHash('sha256').update(JSON.stringify(entries)).digest('hex');
}

function publicRecord(monthData, record, legacy) {
  const entries = legacy ? record.entries.map(({ amount, ...entry }) => ({ ...entry, unitPrice: amount })) : record.entries;
  return { entries, calculatedAt: record.calculatedAt, hasUnassigned: monthData.entries.length > 0,
    revision: revision(record.entries) };
}

function matchesEntry(entry, expected, day) {
  if (!entry) return false;
  const clean = cleanEntry(expected, day);
  return Object.keys(entry).every(key => entry[key] === clean[key]);
}

async function readStaffMeal(period, supplier) {
  const { staffSuppliers } = await model;
  if (supplier && !Object.hasOwn(staffSuppliers, supplier)) return null;
  const data = await readData(file, {});
  const monthData = monthRecord(data, period.slice(0, 7), staffSuppliers);
  return publicRecord(monthData, supplierRecord(monthData, supplier || 'unassigned'), !supplier);
}

function changeStaffMeal(period, supplier, action) {
  const write = writes.then(async () => {
    const { editStaffEntries, validEntry, validStaffName, maxStaffBatch, maxStaffEntries, staffSuppliers } = await model;
    if (supplier && !Object.hasOwn(staffSuppliers, supplier)) return { status: 400, record: null };
    const data = await readData(file, {});
    const month = period.slice(0, 7);
    const day = period.length === 10 ? period : month + '-01';
    const monthData = monthRecord(data, month, staffSuppliers);
    const record = supplierRecord(monthData, supplier || 'unassigned');
    const reply = status => ({ status, record: publicRecord(monthData, record, !supplier) });
    if (typeof action?.id !== 'string' || !uuid.test(action.id)) return reply(400);
    if (record.actions.includes(action.id)) return reply(200);

    if (action.type === 'add') {
      if (!Array.isArray(action.entries) || !action.entries.length || action.entries.length > maxStaffBatch) return reply(400);
      const clean = action.entries.map(entry => cleanEntry(entry, day));
      if (!clean.every(entry => validEntry(entry) && entry.orderDate.slice(0, 7) === month &&
          typeof entry.id === 'string' && uuid.test(entry.id)) || new Set(clean.map(entry => entry.id)).size !== clean.length) return reply(400);
      const entries = editStaffEntries(record.entries, { ...action, entries: clean });
      if (entries.length > maxStaffEntries) return reply(409);
      record.entries = entries;
      record.calculatedAt = null;
    } else if (action.type === 'move') {
      if (supplier !== 'unassigned' || action.to === 'unassigned' || !Object.hasOwn(staffSuppliers, action.to)) return reply(400);
      const entry = record.entries.find(item => item.id === action.entryId);
      const target = supplierRecord(monthData, action.to);
      if (!entry || target.entries.length >= maxStaffEntries || target.entries.some(item => item.id === entry.id)) return reply(409);
      target.entries.push(entry);
      target.calculatedAt = null;
      record.entries = editStaffEntries(record.entries, action);
      record.calculatedAt = null;
    } else if (action.type === 'edit') {
      const entry = cleanEntry(action.entry, day);
      if (!validEntry(entry) || entry.orderDate.slice(0, 7) !== month || !uuid.test(entry.id)) return reply(400);
      if (!matchesEntry(record.entries.find(item => item.id === entry.id), action.before, day)) return reply(409);
      record.entries = editStaffEntries(record.entries, { type: 'edit', entry });
      record.calculatedAt = null;
    } else if (action.type === 'remove') {
      if (action.before && !matchesEntry(record.entries.find(item => item.id === action.entryId), action.before, day)) return reply(409);
      if (typeof action.entryId !== 'string' || !uuid.test(action.entryId)) return reply(400);
      record.entries = editStaffEntries(record.entries, action);
      record.calculatedAt = null;
    } else if (action.type === 'rename') {
      if (!validStaffName(action.from) || !validStaffName(action.to) || action.from === action.to) return reply(400);
      if (action.revision !== revision(record.entries) ||
          !record.entries.some(entry => entry.name === action.from) ||
          !record.entries.some(entry => entry.name === action.to)) return reply(409);
      record.entries = editStaffEntries(record.entries, action);
    } else if (action.type === 'finish') {
      const matches = typeof action.revision === 'string' ? action.revision === revision(record.entries) :
        Array.isArray(action.entries) && action.entries.length === record.entries.length &&
        record.entries.every((entry, index) => matchesEntry(entry, action.entries[index], day));
      if (!record.entries.length || !matches) return reply(409);
      record.calculatedAt = new Date().toISOString();
    } else {
      return reply(400);
    }

    record.actions.push(action.id);
    if (record.actions.length > 1000) record.actions.shift();
    await writeData(file, data);
    return reply(200);
  });
  writes = write.catch(() => {});
  return write;
}

module.exports = { readStaffMeal, changeStaffMeal };
