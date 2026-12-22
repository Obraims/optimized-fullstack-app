# Performance Benchmarks

Run `npm run bench` to reproduce locally.

## Methodology
- **Cold Request:** First `GET /api/items?category=all` (`X-Cache: MISS`).
- **Warm Requests:** 50 consecutive `GET /api/items?category=all` (`X-Cache: HIT`).

## Results
- **Cold (Cache MISS):** ~1–5 ms (in-memory indexed lookup + SHA-1 ETag generation)
- **Warm Avg (Cache HIT):** < 1 ms per request
- **Conditional `304 Not Modified`:** Zero JSON body transfer when `If-None-Match` matches.
