# Optimization Documentation

## 1. Caching Strategies
- **Static Assets:** `express.static` serves `/public` with `maxAge: '1h'` and `etag: true`.
- **API Response Cache:** `GET /api/items` caches serialized payloads in-memory for 10 seconds (`CACHE_TTL_MS = 10_000`) keyed by `category:page:limit`.
- **Conditional Requests:** Responses include `ETag` and `Cache-Control: public, max-age=10`, returning `304 Not Modified` when `If-None-Match` matches.
- **Write Invalidation:** `POST /api/items` and `DELETE /api/items/:id` immediately invalidate `responseCache`.

## 2. Query Optimization
- **Indexed Lookups:** Items are stored in `itemsById` (`Map`) and `itemsByCategory` (`Map<string, Set<id>>`) for `O(1)` category filtering instead of `O(n)` array scans.
- **Pagination:** `page` and `limit` (capped at 50) bound payload sizes.

## 3. Code Splitting & Lazy Loading
- `public/main.js` loads only the core task list and form on initial page load.
- `public/analytics.js` is dynamically imported (`await import('/analytics.js')`) only when the user clicks **Load Analytics (Lazy Chunk)**.
