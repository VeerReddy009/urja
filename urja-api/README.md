# Urja API

This repository contains my take-home implementation for the Urja Meter Ops assignment.

In short, I built an Express service that sits in front of the portal and exposes a cleaner API for programmatic access. A client can now fetch meters, meter details, and transformers without using the UI directly.

## What I implemented

I implemented a wrapper service with these parts:

- Session-based portal client with automatic login and cookie reuse.
- Public REST endpoints for meter list, meter detail, and transformer list.
- Response normalization so consumers get predictable JSON fields.
- Basic error handling for upstream portal failures.
- OpenAPI spec and Swagger UI for easy API exploration.

### Public endpoints

- `GET /health`
- `POST /api/auth/login`
- `GET /api/meters?page=1&search=J100000`
- `GET /api/meters/:meterId`
- `GET /api/transformers?page=1`

### Docs endpoints

- `GET /openapi.json`
- `GET /docs`

## Project structure

- `src/app.js`: Express app setup, routes, docs, and middleware
- `src/server.js`: server entry point
- `src/services/portalService.js`: portal client (login, session handling, portal fetches)
- `src/controllers/`: request handlers
- `src/routes/`: route definitions
- `docs/openapi.json`: API contract
- `PROTOCOL.md`: how the original portal works
- `REFLECTION.md`: answers to reflection questions

## Setup and run

### Prerequisites

- Node.js 18+

### Environment variables

- `PORT` (default: `3000`)
- `PORTAL_URL` (default: `https://urja-ops.flockenergy.tech`)
- `PORTAL_USERNAME`
- `PORTAL_PASSWORD`

The repo includes a working `.env` file for local execution.

### Commands

```bash
npm install
npm start
```

For development mode:

```bash
npm run dev
```

## Example usage

```bash
curl "http://localhost:3000/api/meters?page=1&search=J100000"
```

## Design choices and trade-offs

### Why I used internal JSON endpoints

During investigation I found that list and transformer views already call JSON APIs internally (`/portal/meters/search` and `/portal/dts`). Using those directly is more stable and faster than HTML scraping.

### How I handled meter detail

Meter detail is split across multiple sources:

- base detail comes from the server-rendered meter page
- geo comes from `/portal/meters/{meterId}/geo`
- consumption comes from `/portal/meters/{meterId}/energy`

I combine these into one clean response in the wrapper API.

### Authentication handling

The portal uses a secure session cookie (`__Secure-better-auth.session_token`).
I keep this cookie in memory, attach it to portal requests, and re-login on auth failure.

### What I intentionally did not build

- Database or local persistence
- Background sync jobs
- Caching layer
- Frontend app on top of this API
- Automated test suite

I kept scope focused on the core requirement: a working, documented API wrapper.

## Known gaps

These are the main gaps I would address next:

- No automated tests yet
- Session state is in-memory only (single-process)
- Limited retry/backoff strategy for transient upstream issues
- No cache/freshness policy

## What I would improve with more time

- Add integration tests around each endpoint
- Add a small cache with TTL for repeated list/detail calls
- Persist session/token state in a shared store for multi-instance usage
- Add request metrics and structured logging
- Add one optional endpoint that exposes hierarchy in a more query-friendly shape

## Assumptions

- Portal internal endpoints are stable enough for this assignment
- Supplied credentials are valid for service access
- Portal remains read-only from this wrapper

## Where to find required deliverables

- Source code: this repository
- Protocol write-up: `PROTOCOL.md`
- OpenAPI spec: `docs/openapi.json`
- Reflection: `REFLECTION.md`
