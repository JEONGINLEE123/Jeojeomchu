const express = require('express');
const path = require('node:path');
const { Readable } = require('node:stream');
const { startBackups } = require('./.italyguksi/backup');

const PORT = process.env.PORT || 3000;
const SHUTDOWN_TIMEOUT_MS = 12_000;
const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY;
const ANTHROPIC_VERSION = '2023-06-01';
// Optional. If unset, /api/image returns 503 and the client falls back to emoji cards.
const UNSPLASH_KEY = process.env.UNSPLASH_ACCESS_KEY;
// Optional. If unset, /api/local returns 503 and the client hides the "내 주변" feature.
const KAKAO_KEY = process.env.KAKAO_REST_API_KEY;

if (!ANTHROPIC_KEY) console.warn('[INFO] 메뉴 추천용 Anthropic API 키가 설정되지 않았습니다.');

if (!UNSPLASH_KEY) {
  console.warn('[INFO] UNSPLASH_ACCESS_KEY 미설정 — 메뉴 사진 없이 이모지 카드로 표시됩니다.');
}

if (!KAKAO_KEY) {
  console.warn('[INFO] KAKAO_REST_API_KEY 미설정 — 내 주변 맛집 기능이 비활성화됩니다.');
}

const app = express();
app.use('/italyguksi', require('./.italyguksi/router'));
// Optional encrypted study sync; no plaintext or restaurant data access.
app.use('/elec/api/sync', require('./.elec-sync'));
app.use('/cert/api/sync', require('./.cert-sync'));
app.use(express.json({ limit: '12mb' })); // base64 images can be ~5MB
app.set('etag', false);

// Proxy to Anthropic
app.post('/api/chat', async (req, res) => {
  if (!ANTHROPIC_KEY) return res.status(503).json({ error: '메뉴 추천 서비스를 사용할 수 없습니다.' });
  try {
    const upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': ANTHROPIC_KEY,
        'anthropic-version': ANTHROPIC_VERSION,
      },
      body: JSON.stringify(req.body),
    });

    const isStream = req.body?.stream === true && upstream.ok && upstream.body;

    if (isStream) {
      res.status(upstream.status);
      res.setHeader('content-type', 'text/event-stream; charset=utf-8');
      res.setHeader('cache-control', 'no-cache');
      res.setHeader('connection', 'keep-alive');
      const stream = Readable.fromWeb(upstream.body);
      stream.pipe(res);
      req.on('close', () => stream.destroy());
    } else {
      const ct = upstream.headers.get('content-type') || 'application/json';
      const body = await upstream.text();
      res.status(upstream.status);
      res.setHeader('content-type', ct);
      res.send(body);
    }
  } catch (err) {
    console.error('[PROXY ERROR]', err);
    res.status(502).json({ error: { message: '상위 API 호출 실패: ' + err.message } });
  }
});

// Unsplash image search proxy.
// Fetches multiple candidates, scores each by how well its description matches
// the query terms (and known food keywords), and only returns a URL when the
// match feels confident. When confidence is low, returns null so the client
// shows the emoji fallback instead of a wrong photo.
const imageCache = new Map();
const IMAGE_CACHE_MAX = 500;

// Words that boost the score when they appear in a photo's description/tags.
const POSITIVE_KEYWORDS = [
  'food', 'dish', 'meal', 'cuisine', 'plate', 'bowl', 'restaurant',
  'korean', 'asian', 'japanese', 'chinese', 'vietnamese', 'thai', 'italian',
];
// Words that suggest the photo isn't really the dish (raw ingredients, etc.).
const NEGATIVE_KEYWORDS = [
  'raw', 'ingredient', 'farm', 'market', 'vegetable display',
  'cocktail', 'drink', 'beverage', 'menu card', 'sign', 'logo',
];

function tokenize(s) {
  return String(s || '').toLowerCase().split(/[^a-z0-9가-힣]+/).filter(Boolean);
}

function scorePhoto(photo, queryTokens) {
  const haystack = [
    photo.alt_description || '',
    photo.description || '',
    ...(photo.tags || []).map(t => t.title || ''),
  ].join(' ').toLowerCase();
  if (!haystack.trim()) return 0;

  let score = 0;
  // +3 per query word match (these are the most important signal)
  for (const tok of queryTokens) {
    if (tok.length < 3) continue;
    if (haystack.includes(tok)) score += 3;
  }
  // +1 per positive keyword
  for (const kw of POSITIVE_KEYWORDS) {
    if (haystack.includes(kw)) score += 1;
  }
  // -3 per negative keyword
  for (const kw of NEGATIVE_KEYWORDS) {
    if (haystack.includes(kw)) score -= 3;
  }
  return score;
}

app.get('/api/image', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) {
    return res.status(400).json({ error: { message: 'query required' } });
  }
  if (!UNSPLASH_KEY) {
    return res.status(503).json({ error: { message: 'image search not configured' } });
  }
  if (imageCache.has(q)) {
    return res.json({ url: imageCache.get(q) });
  }
  try {
    const url = new URL('https://api.unsplash.com/search/photos');
    url.searchParams.set('query', q);
    url.searchParams.set('per_page', '5');
    url.searchParams.set('orientation', 'landscape');
    url.searchParams.set('content_filter', 'high');
    const upstream = await fetch(url, {
      headers: { 'Authorization': `Client-ID ${UNSPLASH_KEY}` },
    });
    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: { message: 'unsplash error' } });
    }
    const data = await upstream.json();
    const results = data.results || [];

    // Score each candidate. Minimum threshold = at least one query-word match.
    const queryTokens = tokenize(q);
    let best = null;
    let bestScore = -Infinity;
    for (const photo of results) {
      const s = scorePhoto(photo, queryTokens);
      if (s > bestScore) { bestScore = s; best = photo; }
    }

    // Confidence threshold: need at least one strong signal.
    // A query-word match scores +3, so anything >= 3 means we found the dish.
    const MIN_CONFIDENCE = 3;
    const imgUrl = (best && bestScore >= MIN_CONFIDENCE) ? (best.urls?.small || null) : null;

    if (imageCache.size >= IMAGE_CACHE_MAX) {
      imageCache.delete(imageCache.keys().next().value);
    }
    imageCache.set(q, imgUrl); // cache null result too — don't retry the same query

    res.json({ url: imgUrl, score: bestScore });
  } catch (err) {
    console.error('[IMAGE ERROR]', err);
    res.status(502).json({ error: { message: err.message } });
  }
});

// Kakao Local — keyword search around a user's lat/lng
app.get('/api/local', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  const radius = Math.min(parseInt(req.query.radius || '2000', 10) || 2000, 20000);

  if (!q) return res.status(400).json({ error: { message: 'query required' } });
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: { message: 'lat/lng required' } });
  }
  if (!KAKAO_KEY) {
    return res.status(503).json({ error: { message: 'kakao local not configured' } });
  }

  try {
    const url = new URL('https://dapi.kakao.com/v2/local/search/keyword.json');
    url.searchParams.set('query', q);
    url.searchParams.set('x', String(lng)); // Kakao expects longitude as x
    url.searchParams.set('y', String(lat));
    url.searchParams.set('radius', String(radius));
    url.searchParams.set('sort', 'distance');
    url.searchParams.set('size', '10');
    url.searchParams.set('category_group_code', 'FD6'); // 음식점만

    const upstream = await fetch(url, {
      headers: { 'Authorization': `KakaoAK ${KAKAO_KEY}` },
    });
    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: { message: 'kakao error' } });
    }
    const data = await upstream.json();
    const places = (data.documents || []).map(d => ({
      name: d.place_name,
      address: d.road_address_name || d.address_name,
      category: d.category_name,
      phone: d.phone,
      distance: d.distance ? parseInt(d.distance, 10) : null, // meters
      url: d.place_url,
      lat: parseFloat(d.y),
      lng: parseFloat(d.x),
    }));
    res.json({ places });
  } catch (err) {
    console.error('[LOCAL ERROR]', err);
    res.status(502).json({ error: { message: err.message } });
  }
});

// Study release boundary: no old worker may fetch assets from a different release.
const STUDY_RELEASE='v556-20261216';
app.use(['/cert','/elec'],(req,res,next)=>{
 if(req.path.startsWith('/api/'))return next();
 if(req.query.release!==undefined&&req.query.release!==STUDY_RELEASE)return res.status(409).type('text/plain').send('Study release unavailable');
 res.setHeader('X-Study-Release',STUDY_RELEASE);
 res.setHeader('Cache-Control','no-cache');
 next();
});
// A single canonical electric lesson engine is also mounted inside /cert/.
// The embedded document retains the legacy electric30-v1 storage and sync route.
app.get('/cert/electric.html', (_req,res) => {
  res.setHeader('Cache-Control','no-cache');
  res.sendFile(path.join(__dirname,'elec','index.html'));
});

// Keep private saves and API credentials behind the game's original sign-in.
app.get('/game', (_req, res) => {
  res.set('Cache-Control', 'private, no-store');
  res.redirect(302, 'https://summer-postcard-7days.windy-poppy-7135.chatgpt.site/');
});

// Static files
app.use(express.static(__dirname, {
  dotfiles: 'ignore',
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('service-worker.js')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    } else if (filePath.endsWith('.html') || filePath.endsWith('manifest.json')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));

// Missing study resources must never be returned as successful restaurant HTML.
app.use(['/cert','/elec'],(_req,res)=>res.status(404).type('text/plain').send('Study resource not found'));

// SPA fallback
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

let stopBackups;
const server = app.listen(PORT, () => {
  stopBackups = startBackups();
  console.log(`저점추 서버가 포트 ${PORT}에서 실행 중`);
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[SERVER] Received ${signal}; draining requests and backups`);
  // Keep the deadline shorter than Railway's 15-second draining window.
  setTimeout(() => {
    console.error('[SERVER] Graceful shutdown timed out');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();

  try {
    const drained = new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });
    server.closeIdleConnections?.();
    await Promise.all([drained, stopBackups?.()]);
    console.log('[SERVER] Graceful shutdown complete');
  } catch (error) {
    console.error('[SERVER] Graceful shutdown failed:', error.message);
    process.exitCode = 1;
  }
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
