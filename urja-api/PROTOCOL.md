# Urja Meter Ops Protocol (What I Observed)

This document captures how the portal behaves under the hood, based on my investigation through browser network requests and response payloads.

## 1. Authentication flow

The portal does not use JWTs for this flow. It uses session cookies.

- Login page: `GET /login`
- Login submit: `POST /login`
- Success result: server sets `__Secure-better-auth.session_token`

After that, all data requests depend on this cookie.

### Practical implication for my API

In my wrapper service, I implemented login once, stored the session cookie in memory, and reused it for portal calls. If the portal returns auth failure (`401/403`), the client logs in again and retries.

## 2. Meter list behavior

Portal screen URL:

- `GET /meters`

Actual data source behind that screen:

- `GET /portal/meters/search?q=&page=1`

Response is JSON with pagination fields:

- `data` (array)
- `total`
- `page`
- `pageSize`

Each row contains:

- `meterId`
- `serialNo`
- `make`
- `phaseType`
- `installStatus`
- `dtCode`

Search is done through the same endpoint using `q=<text>`.

## 3. Meter detail behavior

Detail page URL:

- `GET /meters/{meterId}`

This page is server-rendered, but detail data is split:

- Nameplate fields and breadcrumb hierarchy are in the rendered HTML.
- Coordinates are fetched from `GET /portal/meters/{meterId}/geo`.
- Consumption readings are fetched from `GET /portal/meters/{meterId}/energy`.

### Practical implication for my API

My `GET /api/meters/:meterId` endpoint merges all three sources into one response object so API clients do not need to know this split.

## 4. Transformers behavior

Portal screen URL:

- `GET /transformers`

Actual data source:

- `GET /portal/dts?page=1`

Response fields:

- `data`
- `total`
- `page`
- `pageSize`

Each transformer object includes:

- `code`
- `name`
- `feederCode`
- `capacityKva`

## 5. Quirks and important notes

- The portal already exposes useful internal JSON endpoints for list pages.
- Meter detail is not a single clean API call; it is assembled from HTML + JSON calls.
- The stack appears SSR-based (SvelteKit-style structure), which explains mixed rendering patterns.

## 6. What I used from this protocol in implementation

I mapped the above behavior into these wrapper endpoints:

- `GET /api/meters`
- `GET /api/meters/:meterId`
- `GET /api/transformers`

I normalized the response fields and hid portal-specific complexity so consumers only need one clean API.
