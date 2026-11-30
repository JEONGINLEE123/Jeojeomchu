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

test('an empty closing never replaces a completed record', async () => {
  await sandbox;
  const day = '2026-11-22';
  const draft = { fields: { gross: '5000' }, entries: [], edits: {} };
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
  const openAIKey = process.env.OPENAI_API_KEY;
  const values = [
    { key: 'pasta-jangjorim-spicy', value: '24', sourceLabel: '안맵게', rowBox: [720, 100, 740, 800] },
    { key: 'pasta-jangjorim-mild', value: '18', sourceLabel: '기본(매콤)' },
    { key: 'pasta-jangjorim-mild', value: '42', sourceLabel: '장조림버터파스타' },
  ];
  try {
    delete process.env.OPENAI_API_KEY;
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
    if (openAIKey !== undefined) process.env.OPENAI_API_KEY = openAIKey;
  }
});

test('GPT photo reader uses the Responses API and never sends a changed provider or retries through Claude', async t => {
  const before = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-secret';
  t.after(() => {
    if (before === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = before;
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
