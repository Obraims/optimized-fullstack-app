# Security Audit Report

## Implemented Controls
1. **Security Headers (`server.js`)**
   - `Content-Security-Policy`: Restricts scripts, styles, and connections to `'self'` and blocks framing (`frame-ancestors 'none'`).
   - `X-Content-Type-Options: nosniff`
   - `X-Frame-Options: DENY`
   - `Referrer-Policy: strict-origin-when-cross-origin`
   - `Permissions-Policy`: Disables geolocation, microphone, and camera.
2. **CSRF Protection**
   - Double-submit cookie pattern via `GET /api/csrf-token` (`SameSite=Strict` cookie + `X-CSRF-Token` header) enforced on all `POST`/`DELETE` routes under `/api`.
3. **Input Sanitization & Payload Limits**
   - `express.json({ limit: '16kb' })` prevents oversized payload DoS.
   - `sanitizeText()` trims, truncates, and HTML-escapes `& < > " '` to prevent stored XSS.
4. **Rate Limiting**
   - Sliding-window rate limiter (`120` requests per `60s` per IP) returning `429 Too Many Requests` and `X-RateLimit-*` headers.
