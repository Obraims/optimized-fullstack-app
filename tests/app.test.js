const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server');

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('Security headers and rate-limit headers are present', async () => {
  const res = await fetch(`${baseUrl}/api/items`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.ok(res.headers.get('content-security-policy'));
  assert.ok(res.headers.get('x-ratelimit-limit'));
});

test('CSRF protection blocks POST without token and allows with valid token', async () => {
  const blocked = await fetch(`${baseUrl}/api/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Blocked' }),
  });
  assert.equal(blocked.status, 403);

  const tokenRes = await fetch(`${baseUrl}/api/csrf-token`);
  const { csrfToken } = await tokenRes.json();
  const cookie = tokenRes.headers.get('set-cookie').split(';')[0];

  const allowed = await fetch(`${baseUrl}/api/items`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookie,
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify({ title: '<script>alert(1)</script>Safe', category: 'security' }),
  });
  assert.equal(allowed.status, 201);
  const { item } = await allowed.json();
  assert.equal(item.title, '&lt;script&gt;alert(1)&lt;/script&gt;Safe');
});

test('Response caching returns MISS then HIT with ETag', async () => {
  const first = await fetch(`${baseUrl}/api/items?category=performance`);
  assert.equal(first.headers.get('x-cache'), 'MISS');
  const etag = first.headers.get('etag');
  assert.ok(etag);

  const second = await fetch(`${baseUrl}/api/items?category=performance`);
  assert.equal(second.headers.get('x-cache'), 'HIT');

  const notModified = await fetch(`${baseUrl}/api/items?category=performance`, {
    headers: { 'If-None-Match': etag },
  });
  assert.equal(notModified.status, 304);
});
