const { readData, writeData, uuid } = require('./order-history');
const model = import('./staff-meal-model.mjs');

const file = 'italyguksi-staff-meals.json';
const empty = () => ({ entries: [], calculatedAt: null, actions: [] });
let writes = Promise.resolve();

function recordForDay(days, day) {
  const record = days[day] ||= empty();
  record.entries = record.entries.map(entry => entry.orderDate ? entry : { ...entry, orderDate: day });
  return record;
}

function publicRecord(record) {
  return { entries: record.entries, calculatedAt: record.calculatedAt };
}

async function readStaffMeal(day) {
  return publicRecord(recordForDay(await readData(file, {}), day));
}

function changeStaffMeal(day, action) {
  const write = writes.then(async () => {
    const { editStaffEntries, nameKey, validEntry, maxStaffEntries } = await model;
    const days = await readData(file, {});
    const record = recordForDay(days, day);
    const reply = status => ({ status, record: publicRecord(record) });
    if (typeof action?.id !== 'string' || !uuid.test(action.id)) return reply(400);
    if (record.actions.includes(action.id)) return reply(200);

    if (action.type === 'add') {
      if (!Array.isArray(action.entries) || !action.entries.length) return reply(400);
      const clean = action.entries.map(entry => {
        const { id, name, orderDate = day, quantity, unit, unitPrice } = entry || {};
        return { id, name, orderDate, quantity, unit, unitPrice };
      });
      if (!clean.every(entry => validEntry(entry) && entry.orderDate.slice(0, 7) === day.slice(0, 7) &&
          typeof entry.id === 'string' && uuid.test(entry.id)) || new Set(clean.map(entry => entry.id)).size !== clean.length) return reply(400);
      const entries = editStaffEntries(record.entries, { ...action, entries: clean });
      if (entries.length > maxStaffEntries) return reply(409);
      record.entries = entries;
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
            const expected = action.entries[index];
            return expected && Object.keys(entry).every(key => entry[key] === (key === 'orderDate' ? expected.orderDate ?? day : expected[key]));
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
