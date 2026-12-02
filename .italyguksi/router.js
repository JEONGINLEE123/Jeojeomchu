const express = require('express');
const { existsSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createHash, createHmac, randomBytes, timingSafeEqual } = require('node:crypto');
const { isDay, readOrders } = require('./order-history');
const { readOrderWorkspace, changeOrderWorkspace } = require('./order-workspace');
const { validDate, readDay, latestClosing, monthlyYears, readMonthly, saveMonthly, saveReport, listClosingDrafts, readClosingDraft, deleteClosingDraft, shareClosingDraft, visibleSalesRecord } = require('./sales-records');
const { readStaffMeal, changeStaffMeal } = require('./staff-meal-records');
const { photoProvider, readClosingPhoto } = require('./photo-reader');

const router = express.Router();
const base = '/italyguksi';
const password = process.env.ITALYGUKSI_PASSWORD;
const sessionKey = process.env.ITALYGUKSI_SESSION_KEY;
const cookieName = 'italyguksi_session';
const sessionLifetime = 12 * 60 * 60 * 1000;
const liquidAssets = join(__dirname, 'liquid-ui');
const liquidVersion = '288d8fc-2';
const hasLiquidUI = existsSync(join(liquidAssets, 'index.js')) && existsSync(join(liquidAssets, 'style.css'));
const attemptWindow = 10 * 60 * 1000;
const attempts = new Map();
const passwordHash = password && hash(password);
let nextCleanup = 0;

function hash(value) {
  return createHash('sha256').update(value).digest();
}

function signature(value) {
  return createHmac('sha256', sessionKey).update(value).digest('base64url');
}

function authorized(req) {
  const cookie = (req.headers.cookie || '').split(';')
    .map(value => value.trim()).find(value => value.startsWith(cookieName + '='));
  const token = cookie?.slice(cookieName.length + 1) || '';
  const [expires, nonce, signatureValue] = token.split('.');
  if (!/^\d{13}\.[\w-]{24}\.[\w-]{43}$/.test(token) || Number(expires) <= Date.now()) return false;
  return timingSafeEqual(Buffer.from(signatureValue), Buffer.from(signature(expires + '.' + nonce)));
}

function cookieOptions(req) {
  return {
    path: base,
    httpOnly: true,
    sameSite: 'strict',
    secure: req.secure || Boolean(process.env.RAILWAY_ENVIRONMENT_ID),
  };
}

function canTry(req, now) {
  if (now >= nextCleanup) {
    for (const [address, record] of attempts) {
      if (record.until <= now) attempts.delete(address);
    }
    nextCleanup = now + 60_000;
  }
  const address = process.env.RAILWAY_ENVIRONMENT_ID
    ? req.get('x-forwarded-for')?.split(',').at(-1).trim() || req.ip
    : req.ip;
  const record = attempts.get(address);
  if (record && record.until > now) return { address, record };
  if (attempts.size >= 10_000) return null;
  const fresh = { count: 0, until: now + attemptWindow };
  attempts.set(address, fresh);
  return { address, record: fresh };
}

function page(res, file) {
  return res.sendFile(file, { root: __dirname, cacheControl: false, lastModified: false });
}

router.use((_req, res, next) => {
  res.set({
    'Cache-Control': 'no-store, private',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' blob:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
  });
  next();
});

for (const file of ['style.css', 'login.js', 'install.js', 'brand-logo.png', 'app-icon-180.png', 'app-icon-192.png', 'app-icon-512.png']) {
  router.get('/' + file, (_req, res) => page(res, file));
}
router.get('/fonts/suit-variable-v2.0.5.woff2', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  return page(res.type('font/woff2'), 'fonts/suit-variable-v2.0.5.woff2');
});
router.get('/fonts/suit-ofl.txt', (_req, res) => page(res, 'fonts/suit-ofl.txt'));
router.get('/manifest.webmanifest', (_req, res) => page(res.type('application/manifest+json'), 'manifest.webmanifest'));
router.get('/', (req, res) => {
  if (!req.originalUrl.startsWith(base + '/')) return res.redirect(base + '/');
  if (!passwordHash || !sessionKey) return res.status(503).send('이태리국시 운영표의 접속 설정이 필요합니다.');
  if (!authorized(req)) return page(res, 'login.html');
  if (!hasLiquidUI) return page(res, 'index.html');
  const html = readFileSync(join(__dirname, 'index.html'), 'utf8').replace('</head>',
    `<link rel="stylesheet" href="${base}/liquid-ui/style.css?v=${liquidVersion}">\n` +
    `<meta name="italyguksi-liquid-ui" content="${base}/liquid-ui/index.js?v=${liquidVersion}">\n</head>`);
  const glassPolicy = res.get('Content-Security-Policy').replace("img-src 'self' blob:", "img-src 'self' blob: data:");
  res.set('Content-Security-Policy', glassPolicy + "; style-src 'self' 'unsafe-inline'");
  return res.type('html').send(html);
});
router.post('/login', express.urlencoded({ extended: false, limit: '2kb' }), (req, res) => {
  if (!passwordHash || !sessionKey) return res.sendStatus(503);
  const now = Date.now();
  const attempt = canTry(req, now);
  if (!attempt || attempt.record.count >= 8) return res.redirect(303, base + '/?error=retry');
  const entered = typeof req.body.password === 'string' ? req.body.password : '';
  if (!timingSafeEqual(hash(entered), passwordHash)) {
    attempt.record.count += 1;
    return res.redirect(303, base + '/?error=password');
  }
  attempts.delete(attempt.address);
  const value = (now + sessionLifetime) + '.' + randomBytes(18).toString('base64url');
  res.cookie(cookieName, value + '.' + signature(value), { ...cookieOptions(req), maxAge: sessionLifetime });
  return res.redirect(303, base + '/');
});
router.post('/logout', (req, res) => {
  res.clearCookie(cookieName, cookieOptions(req));
  res.redirect(303, base + '/');
});

router.use((req, res, next) => {
  if (!passwordHash || !sessionKey || !authorized(req)) return res.sendStatus(401);
  next();
});
router.use('/liquid-ui', (req, res, next) => {
  const asset = /^\/(?:chunks\/)?[A-Za-z0-9_.-]+\.(js|css)$/.exec(req.path);
  if (!asset) return next();
  res.vary('Accept-Encoding');
  const compressed = req.path.slice(1) + '.br';
  if (!req.get('Range') && req.acceptsEncodings('br') && existsSync(join(liquidAssets, compressed))) {
    res.type(asset[1]).set('Content-Encoding', 'br');
    if (req.path.startsWith('/chunks/') || req.query.v) res.set('Cache-Control', 'private, max-age=31536000, immutable');
    return res.sendFile(compressed, { root: liquidAssets, cacheControl: false });
  }
  return next();
}, express.static(liquidAssets, {
  index: false,
  redirect: false,
  setHeaders(res, file) {
    if (file.includes(join('liquid-ui', 'chunks'))) {
      res.set('Cache-Control', 'private, max-age=31536000, immutable');
    }
  },
}));
router.get('/app.js', (_req, res) => page(res, 'app.js'));
router.get('/report-edit.mjs', (_req, res) => page(res.type('js'), 'report-edit.mjs'));
router.get('/reports.js', (_req, res) => page(res, 'reports.js'));
router.get('/sales-calculation.mjs', (_req, res) => page(res.type('js'), 'sales-calculation.mjs'));
router.get('/orders.js', (_req, res) => page(res, 'orders.js'));
router.get('/order-quantity.mjs', (_req, res) => page(res.type('js'), 'order-quantity.mjs'));
router.get('/order-sync.js', (_req, res) => page(res, 'order-sync.js'));
router.get('/sales.js', (_req, res) => page(res, 'sales.js'));
router.get('/monthly.js', (_req, res) => page(res, 'monthly.js'));
router.get('/monthly-model.mjs', (_req, res) => page(res.type('js'), 'monthly-model.mjs'));
router.get('/photo-fields.mjs', (_req, res) => page(res.type('js'), 'photo-fields.mjs'));
router.get('/receipt-rows.mjs', (_req, res) => page(res.type('js'), 'receipt-rows.mjs'));
router.get('/photo-import.js', (_req, res) => page(res, 'photo-import.js'));
router.get('/sales/photo-provider', (_req, res) => res.json({ provider: photoProvider() }));
router.post('/sales/photo/:mode', express.json({ limit: '6mb' }), async (req, res) => {
  try {
    const { status, record } = await readClosingPhoto(req.params.mode, req.body);
    return res.status(status).json(record ?? null);
  } catch (error) {
    console.error('[ITALYGUKSI] Closing photo could not be read:', error.name);
    return res.sendStatus(503);
  }
});
router.get('/staff-meal.js', (_req, res) => page(res, 'staff-meal.js'));
router.get('/staff-meal-model.mjs', (_req, res) => page(res.type('js'), 'staff-meal-model.mjs'));
router.route('/staff-meal/:period/:supplier?')
  .all((req, res, next) => isDay(req.params.period) || /^20\d\d-(0[1-9]|1[0-2])$/.test(req.params.period) ? next() : res.sendStatus(400))
  .get(async (req, res) => {
    try {
      const record = await readStaffMeal(req.params.period, req.params.supplier);
      return record ? res.json(record) : res.sendStatus(400);
    } catch (error) {
      console.error('[ITALYGUKSI] Cannot read staff meal:', error.message);
      return res.sendStatus(503);
    }
  })
  .post(express.json({ limit: '128kb' }), async (req, res) => {
    try {
      const { status, record } = await changeStaffMeal(req.params.period, req.params.supplier, req.body);
      return res.status(status).json(record);
    } catch (error) {
      console.error('[ITALYGUKSI] Cannot update staff meal:', error.message);
      return res.sendStatus(503);
    }
  });
router.get('/sales/latest', async (req, res) => {
  const { before } = req.query;
  if (before !== undefined && (typeof before !== 'string' || !validDate(before))) return res.sendStatus(400);
  try {
    return res.json(await latestClosing(before));
  } catch (error) {
    console.error('[ITALYGUKSI] Cannot read latest closing:', error.message);
    return res.sendStatus(503);
  }
});
router.route('/sales/monthly/:month')
  .get(async (req, res) => {
    try {
      const { status, record } = await readMonthly(req.params.month);
      return res.status(status).json(record ?? null);
    } catch (error) {
      console.error('[ITALYGUKSI] Cannot read monthly closing:', error.message);
      return res.sendStatus(503);
    }
  })
  .put(express.json({ limit: '24kb' }), async (req, res) => {
    try {
      const { status, record } = await saveMonthly(req.params.month, req.body);
      return res.status(status).json(record ?? null);
    } catch (error) {
      console.error('[ITALYGUKSI] Cannot save monthly closing:', error.message);
      return res.sendStatus(503);
    }
  });
router.get('/sales/monthly-years', async (_req, res) => {
  try { res.json(await monthlyYears()); }
  catch { res.sendStatus(503); }
});
router.get('/sales/:day', async (req, res) => {
  if (!isDay(req.params.day)) return res.sendStatus(400);
  try {
    return res.json(await readDay(req.params.day));
  } catch (error) {
    console.error('[ITALYGUKSI] Cannot read sales:', error.message);
    return res.sendStatus(503);
  }
});
router.get('/sales/:day/draft', async (req, res) => {
  if (!isDay(req.params.day)) return res.sendStatus(400);
  try {
    return res.json(await listClosingDrafts(req.params.day));
  } catch (error) {
    console.error('[ITALYGUKSI] Cannot list closing drafts:', error.message);
    return res.sendStatus(503);
  }
});
router.route('/sales/:day/draft/:name')
  .all((req, res, next) => isDay(req.params.day) && /^\d{4}(?:-\d{2}){5}$/.test(req.params.name)
    ? next() : res.sendStatus(400))
  .get(async (req, res) => {
    try {
      const record = await readClosingDraft(req.params.day, req.params.name);
      return res.status(record ? 200 : 404).json(record);
    } catch (error) {
      console.error('[ITALYGUKSI] Cannot read closing draft:', error.message);
      return res.sendStatus(503);
    }
  })
  .delete(async (req, res) => {
    try {
      return res.json(visibleSalesRecord(await deleteClosingDraft(req.params.day, req.params.name)));
    } catch (error) {
      console.error('[ITALYGUKSI] Cannot delete closing draft:', error.message);
      return res.sendStatus(503);
    }
  });
router.put('/sales/:day/:type', express.json({ limit: '1mb' }), async (req, res) => {
  const { day, type } = req.params;
  if (!validDate(day) || !['lunch', 'closing', 'draft'].includes(type)) return res.sendStatus(400);
  try {
    const { status, record, savedDraft } = type === 'draft'
      ? await shareClosingDraft(day, req.body)
      : await saveReport(day, type, req.body);
    return res.status(status).json(savedDraft ? { ...visibleSalesRecord(record), savedDraft } : visibleSalesRecord(record));
  } catch (error) {
    console.error('[ITALYGUKSI] Cannot save sales:', error.message);
    return res.sendStatus(503);
  }
});
router.route('/order-workspace/:day')
  .all((req, res, next) => isDay(req.params.day) ? next() : res.sendStatus(400))
  .get(async (req, res) => {
    try {
      return res.json(await readOrderWorkspace(req.params.day));
    } catch (error) {
      console.error('[ITALYGUKSI] Cannot read shared orders:', error.message);
      return res.sendStatus(503);
    }
  })
  .post(express.json({ limit: '1mb' }), async (req, res) => {
    if (!req.body || typeof req.body.action !== 'string') return res.sendStatus(400);
    try {
      const { status, ...result } = await changeOrderWorkspace(req.params.day, req.body);
      return res.status(status).json(result);
    } catch (error) {
      console.error('[ITALYGUKSI] Cannot update shared orders:', error.message);
      return res.sendStatus(503);
    }
  });
// Installed clients used this endpoint recently.
router.post('/example', (_req, res) => {
  const example = process.env.ITALYGUKSI_EXAMPLE;
  return example ? res.type('json').send(example) : res.sendStatus(404);
});
router.post('/orders/read', async (_req, res) => {
  try {
    return res.json(await readOrders());
  } catch (error) {
    console.error('[ITALYGUKSI] Cannot read order history:', error.message);
    return res.sendStatus(503);
  }
});
router.get('/orders/history', async (req, res) => {
  try {
    const rows = await readOrders();
    const latest = rows.at(-1)?.id || null;
    const total = rows.length;
    if (typeof req.query.since === 'string') {
      const index = rows.findIndex(row => row.id === req.query.since);
      if (index >= 0) return res.json({ records: rows.slice(index + 1), total, latest, incremental: true });
    }
    rows.sort((a, b) => b.date.localeCompare(a.date) || b.savedAt.localeCompare(a.savedAt) || b.id.localeCompare(a.id));
    const cursor = typeof req.query.after === 'string' ? rows.findIndex(row => row.id === req.query.after) + 1 : 0;
    return res.json({ records: rows.slice(cursor, cursor + 20), total, latest });
  } catch { res.sendStatus(503); }
});
router.use((_req, res) => res.sendStatus(404));

module.exports = router;
