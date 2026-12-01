const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

let records;
const sandbox = fs.mkdtemp(path.join(os.tmpdir(), 'ig-workflows-')).then(dir => {
  delete process.env.RAILWAY_VOLUME_MOUNT_PATH;
  process.env.ITALYGUKSI_DATA_DIR = dir;
  records = require('./sales-records');
  return dir;
});
after(async () => {
  const dir = path.resolve(await sandbox);
  assert.equal(path.dirname(dir), path.resolve(os.tmpdir()));
  assert.match(path.basename(dir), /^ig-workflows-[a-zA-Z0-9]+$/);
  await fs.rm(dir, { recursive: true, force: true });
});

test('lunch merges independent fields and rejects changes to the same field', async () => {
  await sandbox;
  const day = '2026-11-21';
  const base = { lunchSales: '100', lunchTables: '2', lunchGuests: '5' };
  const first = await records.saveReport(day, 'lunch', { fields: base });
  const version = first.record.lunch.savedAt;
  const save = (field, value) => records.saveReport(day, 'lunch', {
    fields: { ...base, [field]: value }, version, base, edited: [field],
  });
  assert.equal((await save('lunchGuests', '7')).status, 200);
  const merged = await save('lunchTables', '3');
  assert.deepEqual(merged.record.lunch.fields, { ...base, lunchTables: '3', lunchGuests: '7' });
  assert.equal((await save('lunchTables', '9')).status, 409);
});

test('closing handoff stays separate, detects other editors and clears on final save', async () => {
  await sandbox;
  const day = '2026-11-24';
  const draft = { fields: { dinnerSales: '46000', lunchSales: '20000' }, entries: [],
    edits: { closing: '직원 메모' }, editBases: { closing: '기존 문안' } };
  const body = { draft, version: null, closingVersion: null };
  const first = await records.shareClosingDraft(day, body);
  assert.equal(first.status, 200);
  assert.equal(first.record.closing, undefined);
  assert.equal(first.record.sharedDraft.draft.fields.lunchSales, undefined);
  assert.equal(first.record.sharedDraft.draft.editBases.closing, '기존 문안');
  assert.match(first.record.sharedDraft.name, /^\d{4}(?:-\d{2}){5}$/);
  assert.deepEqual(await records.shareClosingDraft(day, body), first);

  const next = { ...draft, fields: { dinnerSales: '50000' } };
  assert.equal((await records.shareClosingDraft(day, { ...body, draft: next })).status, 409);
  const updated = await records.shareClosingDraft(day, { ...body, version: first.record.sharedDraft.savedAt, draft: next });
  assert.equal(updated.status, 200);
  const { sharedDraft } = await records.readDay(day);
  assert.equal(sharedDraft.draft.fields.dinnerSales, '50000');
  assert.notEqual(sharedDraft.name, first.record.sharedDraft.name);
  assert.deepEqual((await records.listClosingDrafts(day)).map(entry => entry.name), [sharedDraft.name, first.record.sharedDraft.name]);
  assert.equal((await records.readClosingDraft(day, first.record.sharedDraft.name)).draft.fields.dinnerSales, '46000');
  assert.equal((await records.readDay(day)).draftSaves, undefined);
  const final = { draft: { ...next, fields: { todaySales: '50000', yesterdaySales: '0' } }, report: '마감', lunchVersion: null, closingVersion: null };
  assert.equal((await records.saveReport(day, 'closing', final)).status, 409);
  assert.equal((await records.saveReport(day, 'closing', { ...final, sharedDraftVersion: first.record.sharedDraft.savedAt })).status, 409);
  const completed = await records.saveReport(day, 'closing', { ...final, sharedDraftVersion: sharedDraft.savedAt });
  assert.equal(completed.status, 200);
  assert.equal(completed.record.sharedDraft, undefined);
  assert.equal(completed.record.closing.report, '마감');
  assert.equal((await records.listClosingDrafts(day)).length, 2);
  assert.equal((await records.shareClosingDraft(day, body)).status, 409);
});

test('an explicit new save can copy the same content while a request retry is idempotent', async () => {
  await sandbox;
  const day = '2026-11-18';
  const draft = { fields: { todaySales: '123' }, entries: [], edits: {} };
  const payload = { draft, closingVersion: null, version: null, requestId: randomUUID() };
  const first = await records.shareClosingDraft(day, payload);
  assert.equal(first.status, 200);
  const second = await records.shareClosingDraft(day, { ...payload, version: first.record.sharedDraft.savedAt, requestId: randomUUID() });
  assert.equal(second.status, 200);
  const replay = await records.shareClosingDraft(day, payload);
  assert.equal(replay.status, 200);
  assert.equal(replay.savedDraft.name, first.record.sharedDraft.name);
  assert.equal(replay.record.sharedDraft.name, second.record.sharedDraft.name);
  assert.equal((await records.listClosingDrafts(day)).length, 2);
});

test('deleting one temporary save preserves the others and the final closing', async () => {
  await sandbox;
  const day = '2026-11-17';
  const draft = { fields: { todaySales: '123', yesterdaySales: '0' }, entries: [], edits: {} };
  const final = await records.saveReport(day, 'closing', { draft, report: '마감', closingVersion: null, lunchVersion: null });
  assert.equal(final.status, 200);
  const payload = { draft, closingVersion: final.record.closing.savedAt, version: null, requestId: randomUUID() };
  const first = (await records.shareClosingDraft(day, payload)).record.sharedDraft;
  const second = (await records.shareClosingDraft(day, { ...payload, version: first.savedAt, requestId: randomUUID() })).record.sharedDraft;
  await records.deleteClosingDraft(day, second.name);
  assert.equal(await records.readClosingDraft(day, second.name), null);
  assert.deepEqual((await records.listClosingDrafts(day)).map(entry => entry.name), [first.name]);
  assert.equal((await records.readDay(day)).sharedDraft, undefined);
  assert.equal((await records.readDay(day)).closing.savedAt, final.record.closing.savedAt);
  await records.deleteClosingDraft(day, first.name);
  await records.deleteClosingDraft(day, first.name);
  assert.equal((await records.shareClosingDraft(day, payload)).status, 409);
  const next = (await records.shareClosingDraft(day, { ...payload, requestId: randomUUID() })).record.sharedDraft;
  assert.notEqual(next.name, first.name);
  assert.notEqual(next.name, second.name);
  assert.deepEqual((await records.listClosingDrafts(day)).map(entry => entry.name), [next.name]);
});

test('a legacy temporary save retains its Seoul timestamp and stays in the list after closing', async () => {
  const file = path.join(await sandbox, 'italyguksi-sales.json');
  const entries = JSON.parse(await fs.readFile(file, 'utf8'));
  const day = '2026-11-19';
  const draft = { fields: { todaySales: '5000', yesterdaySales: '0' }, entries: [], edits: {} };
  const savedAt = '2026-11-19T14:30:45.000Z';
  entries[day] = { sharedDraft: { draft, savedAt, closingVersion: null } };
  await fs.writeFile(file, JSON.stringify(entries));
  const name = '2026-11-19-23-30-45';
  assert.deepEqual(await records.listClosingDrafts(day), [{ name, savedAt }]);
  assert.deepEqual((await records.readClosingDraft(day, name)).draft, draft);
  const result = await records.saveReport(day, 'closing', { draft, report: '마감', sharedDraftVersion: savedAt,
    closingVersion: null, lunchVersion: null });
  assert.equal(result.status, 200);
  assert.deepEqual(await records.listClosingDrafts(day), [{ name, savedAt }]);
  assert.equal(await records.readClosingDraft('2026-11-18', name), null);
});

test('an empty closing never replaces a completed record', async () => {
  await sandbox;
  const day = '2026-11-22';
  const draft = { fields: { todaySales: '5000', yesterdaySales: '0' }, entries: [], edits: {} };
  const saved = await records.saveReport(day, 'closing', { draft, report: '마감', closingVersion: null, lunchVersion: null });
  assert.equal(saved.status, 200);
  const empty = await records.saveReport(day, 'closing', { draft: { ...draft, fields: {} },
    report: '빈 양식', closingVersion: saved.record.closing.savedAt, lunchVersion: null });
  assert.equal(empty.status, 422);
  assert.equal((await records.readDay(day)).closing.report, '마감');
});

test('competing quantity drafts cannot overwrite each other, retries are idempotent', async () => {
  await sandbox;
  const { changeOrderWorkspace } = require('./order-workspace');
  const id = randomUUID(), day = '2026-11-23', category = '음료';
  const change = action => changeOrderWorkspace(day, { id, category, ...action });
  await change({ action: 'add', name: '테스트' });
  const edit = (previous, quantity) => change({ action: 'draft', orderId: null, previous, quantity });
  assert.equal((await edit('', '2병')).status, 200);
  assert.equal((await edit('', '2병')).status, 200);
  assert.equal((await edit('', '3병')).status, 409);
  assert.equal((await edit('2병', '3병')).status, 200);
});

test('a daily snapshot restores the same records to a new directory', async () => {
  const dir = await sandbox;
  const { backupDay, restoreCopy } = require('./backup');
  await backupDay(dir);
  const root = path.join(dir, 'daily-backups');
  const [day] = await fs.readdir(root);
  const target = path.join(dir, 'separate-restore');
  await restoreCopy(path.join(root, day), target);
  const file = 'italyguksi-sales.json';
  assert.deepEqual(await fs.readFile(path.join(target, file)), await fs.readFile(path.join(dir, file)));
  await assert.rejects(restoreCopy(path.join(root, day), dir), { code: 'EEXIST' });
});

test('Gemini response maps the two printed option labels and drops the unsplit total', async () => {
  const old = global.fetch, key = process.env.GEMINI_API_KEY;
  const openAIKey = process.env.OPENAI_API_KEY, claudeKey = process.env.ANTHROPIC_API_KEY;
  const values = [
    { key: 'pasta-jangjorim-spicy', value: '24', sourceLabel: '안맵게', rowBox: [720, 100, 740, 800] },
    { key: 'pasta-jangjorim-mild', value: '18', sourceLabel: '기본(매콤)' },
    { key: 'pasta-jangjorim-mild', value: '42', sourceLabel: '장조림버터파스타' },
  ];
  try {
    process.env.OPENAI_API_KEY = 'test-only';
    delete process.env.ANTHROPIC_API_KEY;
    process.env.GEMINI_API_KEY = 'test';
    global.fetch = async (url, options) => {
      assert.equal(new URL(url).hostname, 'generativelanguage.googleapis.com');
      assert.equal(JSON.parse(options.body).store, false);
      return Response.json({ status: 'completed', steps: [{ type: 'model_output', content: [
        { type: 'text', text: JSON.stringify({ period: '2026-11', values }) },
      ] }] });
    };
    const result = await require('./photo-reader').readClosingPhoto('monthly', { images: ['/9j/2Q=='] });
    assert.equal(result.status, 200);
    assert.deepEqual(result.record.fields, { 'pasta-jangjorim-spicy': '18', 'pasta-jangjorim-mild': '24' });
    assert.equal(result.record.evidence['pasta-jangjorim-mild'].label, '안맵게');
  } finally {
    global.fetch = old;
    if (key === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = key;
    if (openAIKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = openAIKey;
    if (claudeKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = claudeKey;
  }
});

test('GPT photo reader uses the Responses API and never sends a changed provider or retries through Claude', async t => {
  const before = process.env.OPENAI_API_KEY, claudeKey = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  process.env.OPENAI_API_KEY = 'test-secret';
  t.after(() => {
    if (before === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = before;
    if (claudeKey !== undefined) process.env.ANTHROPIC_API_KEY = claudeKey;
  });
  const { photoProvider, readClosingPhoto } = require('./photo-reader');
  assert.equal(photoProvider(), 'openai');

  const image = '/9j/2Q==';
  let incomplete = false;
  let limitCode;
  const fetch = t.mock.method(global, 'fetch', async (url, request) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.equal(request.headers.Authorization, 'Bearer test-secret');
    const body = JSON.parse(request.body);
    assert.equal(body.model, 'gpt-6.2-sol');
    assert.equal(body.store, false);
    assert.deepEqual(body.input[0].content[1], { type: 'input_image', image_url: 'data:image/jpeg;base64,' + image, detail: 'high' });
    assert.equal(body.text.format.strict, true);
    assert.deepEqual(body.text.format.schema.properties.values.items.required, ['key', 'value', 'sourceLabel', 'rowBox']);
    if (limitCode) return Response.json({ error: { code: limitCode } }, { status: 429 });
    const values = [
      { key: 'pasta-jangjorim-spicy', value: '24', sourceLabel: '안맵게', rowBox: [720, 100, 740, 800] },
      { key: 'pasta-jangjorim-mild', value: '18', sourceLabel: '기본(매콤)', rowBox: [] },
    ];
    return Response.json({
      status: incomplete ? 'incomplete' : 'completed',
      output: [{ type: 'reasoning' }, { type: 'message', role: 'assistant', content: [
        { type: 'output_text', text: JSON.stringify({ period: '2026-11', values }) },
      ] }],
    });
  });
  const request = { images: [image], provider: 'openai' };
  assert.equal((await readClosingPhoto('monthly', { ...request, provider: 'claude' })).status, 409);
  assert.equal(fetch.mock.callCount(), 0);
  const result = await readClosingPhoto('monthly', request);
  assert.equal(result.status, 200);
  assert.deepEqual(result.record.fields, { 'pasta-jangjorim-spicy': '18', 'pasta-jangjorim-mild': '24' });
  assert.deepEqual(result.record.evidence['pasta-jangjorim-mild'].box, [720, 100, 740, 800]);
  incomplete = true;
  assert.equal((await readClosingPhoto('monthly', request)).status, 503);
  limitCode = 'insufficient_quota';
  assert.deepEqual(await readClosingPhoto('monthly', request), { status: 429, record: { reason: 'openai_quota' } });
  limitCode = 'rate_limit_exceeded';
  assert.deepEqual(await readClosingPhoto('monthly', request), { status: 429, record: { reason: 'openai_rate' } });
  limitCode = 'credit_balance_exhausted';
  assert.deepEqual(await readClosingPhoto('monthly', request), { status: 429, record: { reason: 'openai_credit' } });
  assert.equal(fetch.mock.callCount(), 5);
});

test('Claude Haiku 5.5 is selected with all production keys configured', async t => {
  for (const name of ['ANTHROPIC_API_KEY', 'GEMINI_API_KEY', 'OPENAI_API_KEY']) {
    const before = process.env[name];
    process.env[name] = 'test-only';
    t.after(() => {
      if (before === undefined) delete process.env[name];
      else process.env[name] = before;
    });
  }
  const { photoProvider, readClosingPhoto } = require('./photo-reader');
  assert.equal(photoProvider(), 'claude');
  t.mock.method(global, 'fetch', async (url, { body }) => {
    assert.equal(url, 'https://api.anthropic.com/v1/messages');
    const request = JSON.parse(body);
    assert.equal(request.model, 'claude-haiku-5-5');
    assert.equal(request.output_config.effort, 'low');
    assert.equal(request.output_config.format.type, 'json_schema');
    assert.equal(request.temperature, undefined);
    return Response.json({ stop_reason: 'end_turn', content: [
      { type: 'thinking', thinking: '' },
      { type: 'text', text: JSON.stringify({ period: '2026-11-30', values: [
        { key: 'lunchSales', value: '426800', sourceLabel: '실매출', rowBox: [] },
      ] }) },
    ] });
  });
  const result = await readClosingPhoto('lunch', { provider: 'claude', images: ['/9j/2Q=='] });
  assert.equal(result.status, 200);
  assert.deepEqual(result.record.fields, { lunchSales: '426800' });
});

test('monthly revisions merge separate fields, preserve deletions and reject a conflicting edit', async () => {
  await sandbox;
  const month = '2026-10';
  const save = (fields, base, version = null) => records.saveMonthly(month, { fields, base, version });
  const first = await save({ card: '100', cash: '0' }, {});
  const base = first.record.fields, version = first.record.savedAt;
  await save({ ...base, card: '105' }, base, version);
  const merged = await save({ card: '100', discount: '3' }, base, version);
  assert.deepEqual(merged.record.fields, { card: '105', discount: '3' });
  assert.equal((await save({ ...base, card: '999' }, base, version)).status, 409);
  assert.match(merged.record.report, /105/);
  assert((await records.monthlyYears()).includes('2026'));
});

test('previous closing carries the latest complete day in the same month across gaps', async () => {
  await sandbox;
  const day = '2026-10-28';
  const draft = { fields: { yesterdaySales: '100', todaySales: '75' }, entries: [], edits: {} };
  await records.saveReport(day, 'closing', { draft, report: '마감', closingVersion: null, lunchVersion: null });
  const file = path.join(await sandbox, 'italyguksi-sales.json');
  const stored = JSON.parse(await fs.readFile(file, 'utf8'));
  stored['2026-10-30'] = { closing: { savedAt: '2026-10-30T12:00:00Z', draft: { fields: { yesterdaySales: '175' } } } };
  await fs.writeFile(file, JSON.stringify(stored));
  assert.equal((await records.latestClosing('2026-10-31')).date, day);
  assert.deepEqual((await records.readDay('2026-10-31')).previousClose, { date: day, accumulated: '175' });
  assert.equal((await records.readDay('2026-11-01')).previousClose, undefined);
});

test('latest closing before a work date skips the selected day and later records', async () => {
  await sandbox;
  for (const day of ['2026-09-27', '2026-09-29', '2026-09-30']) {
    const draft = { fields: { todaySales: '75', yesterdaySales: '0' }, entries: [], edits: {} };
    assert.equal((await records.saveReport(day, 'closing', { draft, report: '마감', closingVersion: null, lunchVersion: null })).status, 200);
  }
  assert.equal((await records.latestClosing('2026-09-29')).date, '2026-09-27');
  assert.equal(await records.latestClosing('2026-09-27'), null);
});

test('reusing a closing keeps target edits and uses only the current month cumulative amount', async () => {
  const { accumulatedSales, carryClosingTemplate } = await import('./sales-calculation.mjs');
  const previous = {
    date: '2026-11-27',
    closing: { draft: {
      fields: { lunchSales: '60', yesterdaySales: '900', todaySales: '100', card: '100', notes: '기존 안내', soldOut: '계절메뉴', complaints: '전날 응대', broken: '접시', staff: '- 김 : D/O' },
      entries: [{ name: '이아현', teams: '9' }], edits: { closing: '어제 문안' },
    }},
  };
  const current = { fields: { todaySales: '75', notes: '', lunchSales: '25' }, entries: [], edits: { closing: '오늘 문안' }, version: 'today' };
  const merged = carryClosingTemplate('2026-11-29', current, previous, ['soldOut']);
  assert.deepEqual(merged.fields, { todaySales: '75', notes: '', lunchSales: '25', soldOut: '계절메뉴', staff: '- 김 : D/O', yesterdaySales: '1000' });
  assert.deepEqual(merged.workLogReview, { staff: ['- 김 : D/O'] });
  assert.equal(carryClosingTemplate('2026-11-29', current, previous).fields.soldOut, undefined);
  assert.deepEqual(merged.entries, [{ name: '이아현' }]);
  assert.deepEqual(merged.edits, current.edits);
  assert.equal(merged.version, 'today');
  assert.equal(accumulatedSales(merged.fields), 1075);
  assert.deepEqual(carryClosingTemplate('2026-11-29', { ...merged, entries: [] }, previous).entries, []);
  assert.equal(carryClosingTemplate('2026-12-01', current, previous).fields.yesterdaySales, undefined);
});

test('finalization rejects empty, contradictory or unbalanced amounts and saves an explicit zero', async () => {
  await sandbox;
  const day = '2026-08-01';
  const save = fields => records.saveReport(day, 'closing', {
    draft: { fields, entries: [], edits: {} }, report: '마감', closingVersion: null, lunchVersion: null,
  });
  assert.equal((await save({ yesterdaySales: '0', staff: '근무일지' })).status, 422);
  assert.equal((await save({ todaySales: '824800', net: '817800' })).status, 422);
  assert.equal((await save({ todaySales: '817800', card: '810800', cash: '0', easyPay: '0' })).status, 422);
  assert.equal((await save({ todaySales: '817800', card: '818000' })).status, 422);
  assert.equal((await save({ todaySales: '0' })).status, 200);
  assert.equal((await records.readDay(day)).closing.draft.fields.yesterdaySales, '0');
});

test('edited reports update untouched numeric lines and preserve deliberate edits for review', async () => {
  const { reconcileReport } = await import('./report-edit.mjs');
  const old = '• 순매출액 : 80,000\n• 카드매출 : 80,000';
  const generated = old.replaceAll('80,000', '90,000');
  const mine = old.replace('카드매출 : 80,000', '카드매출 : 7,000') + '\n전달사항';
  const result = reconcileReport(mine, old, generated);
  assert.equal(result.conflicts.length, 1);
  assert.equal(reconcileReport('• 카드매출 : 80,000원 (확인)', old, generated).text, '• 카드매출 : 90,000원 (확인)');
  assert.equal(result.text, '• 순매출액 : 90,000\n• 카드매출 : 7,000\n전달사항');
  assert.equal(reconcileReport(result.text, generated, generated, true).text, generated + '\n전달사항');
});

test('a zero quantity never completes an order or updates its last-order date', async () => {
  await sandbox;
  const { changeOrderWorkspace } = require('./order-workspace');
  const day = '2026-10-20', category = '음료';
  const items = ['0.00병', '2병'].map((quantity, i) => ({ id: randomUUID(), category, name: '수량검증' + i, quantity }));
  for (const item of items) {
    await changeOrderWorkspace(day, { ...item, action: 'add' });
    await changeOrderWorkspace(day, { ...item, action: 'draft', previous: '', orderId: null });
  }
  const result = await changeOrderWorkspace(day, { action: 'finish', order: { id: randomUUID(), date: day, items } });
  assert.deepEqual(result.completed.items, [items[1]]);
  assert.equal(result.workspace.lastOrders[items[0].id], undefined);
});

test('staff edits check the original line and restored lines keep their dates and total prices', async () => {
  await sandbox;
  const { changeStaffMeal } = require('./staff-meal-records');
  const send = action => changeStaffMeal('2026-10', 'vegetables', { id: randomUUID(), ...action });
  const before = { id: randomUUID(), name: '양파', orderDate: '2026-10-12', quantity: 2000, unit: 'kg', amount: 6000 };
  const entry = { ...before, orderDate: '2026-10-13', amount: 7200 };
  await send({ type: 'add', entries: [before] });
  assert.equal((await send({ type: 'edit', before, entry })).status, 200);
  assert.equal((await send({ type: 'remove', before, entryId: entry.id })).status, 409);
  assert.equal((await send({ type: 'remove', before: entry, entryId: entry.id })).record.entries.length, 0);
  assert.deepEqual((await send({ type: 'add', entries: [entry] })).record.entries, [entry]);
});

function printedTable(withAmounts) {
  const width = 430, height = 720, data = new Uint8ClampedArray(width * height * 4).fill(255);
  const first = 84, pitch = 14, count = 39, labelX = 90, quantityX = 265, amountX = 334;
  // This fold moves the label by more than one printed row near the middle.
  const fold = y => 3 - 17 * Math.sin(Math.PI * Math.max(0, Math.min(1, (y - first) / (count * pitch))));
  function mark(x, y) {
    const at = 4 * (Math.round(y) * width + x);
    data[at] = data[at + 1] = data[at + 2] = 24;
  }
  const shift = (x, y) => fold(y) * Math.max(0, (quantityX - x) / (quantityX - labelX));
  for (const y of [first - 2, first + count * pitch + 2]) {
    for (let x = labelX; x < amountX + 8; x++) mark(x, y + shift(x, y));
  }
  for (let i = 0; i < count; i++) {
    const y = first + i * pitch + 7;
    for (const [start, length] of [[labelX, 39 + i % 6 * 12], [quantityX - 5, 10], ...(withAmounts ? [[amountX - 7, 15]] : [])]) {
      for (let x = start; x < start + length; x++) {
        for (let dy = -4; dy <= 4; dy++) if ((x - start) % 4 < 2 || Math.abs(dy) === 4) mark(x, y + dy + shift(x, y));
      }
    }
  }
  return { pixels: { width, height, data }, first, pitch, count, fold };
}

test('curved product rows keep each quantity inside the same two cuts as its label', async () => {
  const { findReceiptRows } = await import('./receipt-rows.mjs');
  const { pixels, first, pitch, count, fold } = printedTable(true);
  const layout = findReceiptRows(pixels);
  assert.equal(layout?.bounds.length, count + 1);
  for (let i = 0; i < count; i++) {
    const center = first + (i + .5) * pitch;
    const upper = layout.bounds[i], lower = layout.bounds[i + 1];
    assert(upper[0][1] < center + fold(center) && lower[0][1] > center + fold(center));
    assert(upper[2][1] < center && lower[2][1] > center);
  }
});

test('a missing numeric column or an empty image requires manual alignment', async () => {
  const { findReceiptRows } = await import('./receipt-rows.mjs');
  const { pixels } = printedTable(false);
  assert.equal(findReceiptRows(pixels), null);
  pixels.data.fill(255);
  assert.equal(findReceiptRows(pixels), null);
});

test('photo intake targets only eligible empty fields, including when the entered value is zero', async () => {
  const { emptyPhotoFields } = await import('./photo-fields.mjs');
  assert.deepEqual(emptyPhotoFields('lunch', null), []);
  assert.deepEqual(emptyPhotoFields('lunch', {
    lunchSales: '30,000', lunchTables: '   ', lunchGuests: 0, todaySales: '',
  }).map(([key]) => key), ['lunchTables']);
});
