const crypto = require('crypto');
const path = require('path');
const express = require('express');

const PORT = process.env.PORT || 3001;
const app = express();

// --- 1. Security Headers Middleware ---
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'"
  );
  next();
});

app.use(express.json({ limit: '16kb' }));

// --- 2. Rate Limiting (Sliding Window) ---
const rateStore = new Map();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 120;

function rateLimiter(req, res, next) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = rateStore.get(ip) || { count: 0, resetAt: now + RATE_WINDOW_MS };

  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + RATE_WINDOW_MS;
  }

  entry.count += 1;
  rateStore.set(ip, entry);

  res.setHeader('X-RateLimit-Limit', String(RATE_MAX));
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, RATE_MAX - entry.count)));
  res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

  if (entry.count > RATE_MAX) {
    return res.status(429).json({ error: 'Too many requests. Please try again later.' });
  }
  next();
}

app.use('/api', rateLimiter);

// --- 3. CSRF Protection (Double-Submit Cookie Pattern) ---
function parseCookies(cookieHeader = '') {
  const out = {};
  cookieHeader.split(';').forEach((part) => {
    const [k, ...v] = part.trim().split('=');
    if (k) out[k] = decodeURIComponent(v.join('='));
  });
  return out;
}

app.get('/api/csrf-token', (_req, res) => {
  const token = crypto.randomBytes(24).toString('hex');
  res.setHeader('Set-Cookie', `csrf_token=${token}; Path=/; SameSite=Strict`);
  res.json({ csrfToken: token });
});

function csrfProtection(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const cookies = parseCookies(req.headers.cookie);
  const headerToken = req.headers['x-csrf-token'];
  if (!cookies.csrf_token || !headerToken || cookies.csrf_token !== headerToken) {
    return res.status(403).json({ error: 'Invalid or missing CSRF token' });
  }
  next();
}

app.use('/api', csrfProtection);

// --- 4. Input Sanitization ---
function sanitizeText(input, maxLen = 200) {
  if (typeof input !== 'string') return '';
  return input
    .trim()
    .slice(0, maxLen)
    .replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[ch]));
}

// --- 5. Indexed Data Store (Query Optimization: O(1) lookups) ---
const itemsById = new Map();
const itemsByCategory = new Map();

function seedItem(item) {
  itemsById.set(item.id, item);
  if (!itemsByCategory.has(item.category)) {
    itemsByCategory.set(item.category, new Set());
  }
  itemsByCategory.get(item.category).add(item.id);
}

[
  { id: '1', title: 'Enable ETag &amp; Cache-Control', category: 'performance', priority: 'high', createdAt: Date.now() - 50000 },
  { id: '2', title: 'Add CSRF Double-Submit Cookie', category: 'security', priority: 'high', createdAt: Date.now() - 40000 },
  { id: '3', title: 'Code-split Analytics Module', category: 'performance', priority: 'medium', createdAt: Date.now() - 30000 },
].forEach(seedItem);

// --- 6. In-Memory TTL + ETag Response Cache ---
const responseCache = new Map();
const CACHE_TTL_MS = 10_000;

function invalidateCache() {
  responseCache.clear();
}

app.use(
  express.static(path.join(__dirname, 'public'), {
    maxAge: '1h',
    etag: true,
  })
);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

app.get('/api/items', (req, res) => {
  const category = req.query.category ? sanitizeText(String(req.query.category), 40) : 'all';
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const cacheKey = `items:${category}:${page}:${limit}`;

  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.setHeader('X-Cache', 'HIT');
    res.setHeader('Cache-Control', 'public, max-age=10');
    res.setHeader('ETag', cached.etag);
    if (req.headers['if-none-match'] === cached.etag) {
      return res.status(304).end();
    }
    return res.json(cached.data);
  }

  let list;
  if (category !== 'all' && itemsByCategory.has(category)) {
    list = Array.from(itemsByCategory.get(category)).map((id) => itemsById.get(id));
  } else if (category !== 'all') {
    list = [];
  } else {
    list = Array.from(itemsById.values());
  }

  const total = list.length;
  const start = (page - 1) * limit;
  const items = list.slice(start, start + limit);
  const payload = { items, total, page, limit };

  const etag = `"${crypto.createHash('sha1').update(JSON.stringify(payload)).digest('hex')}"`;
  responseCache.set(cacheKey, { data: payload, etag, expiresAt: Date.now() + CACHE_TTL_MS });

  res.setHeader('X-Cache', 'MISS');
  res.setHeader('Cache-Control', 'public, max-age=10');
  res.setHeader('ETag', etag);
  res.json(payload);
});

app.post('/api/items', (req, res) => {
  const title = sanitizeText(req.body?.title, 120);
  const category = sanitizeText(req.body?.category || 'general', 40).toLowerCase();
  const priority = ['low', 'medium', 'high'].includes(req.body?.priority) ? req.body.priority : 'medium';

  if (!title) {
    return res.status(400).json({ error: 'Valid title is required' });
  }

  const item = {
    id: crypto.randomUUID().slice(0, 8),
    title,
    category,
    priority,
    createdAt: Date.now(),
  };

  seedItem(item);
  invalidateCache();
  res.status(201).json({ item });
});

app.delete('/api/items/:id', (req, res) => {
  const id = sanitizeText(req.params.id, 32);
  const item = itemsById.get(id);
  if (!item) return res.status(404).json({ error: 'Item not found' });

  itemsById.delete(id);
  itemsByCategory.get(item.category)?.delete(id);
  invalidateCache();
  res.json({ deleted: id });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Optimized app running on http://localhost:${PORT}`);
  });
}

module.exports = app;
