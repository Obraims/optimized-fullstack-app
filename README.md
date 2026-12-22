# Optimized Full-Stack App

A performance- and security-hardened full-stack Node.js + Express application.

## Features
- **Performance:** In-memory TTL cache, `ETag` + `304 Not Modified`, `O(1)` indexed category queries, pagination, and ES Module code splitting (`public/analytics.js`).
- **Security:** CSP & security headers, double-submit CSRF protection, XSS input sanitization, 16KB JSON body limit, and sliding-window rate limiting.

## Quick Start
```bash
npm install
npm start
```

## Tests & Benchmarks
```bash
npm test
npm run bench
```

## Deliverables
- [OPTIMIZATION_DOCS.md](./OPTIMIZATION_DOCS.md)
- [SECURITY_AUDIT.md](./SECURITY_AUDIT.md)
- [PERFORMANCE_BENCHMARKS.md](./PERFORMANCE_BENCHMARKS.md)
