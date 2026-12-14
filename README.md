# Crowd Ops

**Crowd Solutions · Venue intelligence**

A responsive single-page frontend for venue occupancy, footfall, dwell time, demographic analytics and visitor records. Built for the Kloudspot frontend assessment using their staging REST API and Socket.IO connection. The application never substitutes demo counts for actual data.

## Run locally

Requires Node.js 22 or newer and npm. Use the staging credentials supplied separately by Kloudspot; do not commit them.

```bash
npm install
npm test
npm run build
npm run dev
```

Open the local URL printed by Vite. `npm run preview` serves the production build. The optional layout preview is offline and never supplies fabricated metrics. Login is required for actual backend data. The token stays in memory and is cleared on logout or page reload.

## Features

| Area | Implementation |
| --- | --- |
| Login | JWT authentication, password visibility, inline errors |
| Overview | Site selection, venue-local date filters, footfall and dwell cards, occupancy chart, demographic donut and time series |
| Crowd entries | Server-side pagination, nullable exit time, dwell duration and accessible table |
| Live activity | Socket.IO connection, scoped occupancy and entry/exit alerts, disconnect handling |
| Resilience | Bounded request concurrency, 45-second request timeout, cancellation, independent errors, manual retries |
| Caching | Session-local cache; 60-second freshness, 10-minute maximum age, 60-entry cap |
| Accessibility | Keyboard navigation, skip link, visible focus, chart data tables, semantic landmarks and responsive layout |

## Architecture

```mermaid
flowchart LR
    U[Operator] --> UI[Responsive SPA]
    subgraph Browser
        UI --> A[Session and venue state]
        A --> Q[Bounded request queue]
        Q <--> C[Session memory cache]
        Q --> R[REST client]
        R --> V[Validated response adapters]
        V --> UI
        A --> S[Socket.IO client]
        S --> E[Site-scoped event adapters]
        E --> UI
    end
    R --> B[Kloudspot staging REST API]
    B --> R
    L[Kloudspot Socket.IO server] --> S
```

The browser consumes the provided backend directly; there is no new server, database, polling simulator or admin interface. The API layer is separate from response validation, caching, scheduling, time zone helpers and view rendering.

| Module | Responsibility |
| --- | --- |
| `src/main.js` | Application orchestration, session, filters and rendering |
| `src/api.js` | Fetch, bearer authentication, cancellation and errors |
| `src/contract.js` | API request/response mapping and provisional live event validation |
| `src/live.js` | Socket.IO lifecycle and cleanup |
| `src/time.js` | Venue-local calendar days, UTC request boundaries and comparisons |
| `src/cache.js`, `src/queue.js` | Session-scoped response cache and bounded concurrency |
| `src/view.js`, `src/style.css` | Safe rendering, charts, accessible data tables and responsive styling |

## Backend contract

All analytics use POST with `siteId`, `fromUtc`, `toUtc` in epoch milliseconds. Authentication uses `Authorization: Bearer <JWT>`. Sites are discovered dynamically rather than hardcoded.

| Endpoint | Mapping |
| --- | --- |
| `POST /api/auth/login` | `{email,password}` → `{token}` |
| `GET /api/sites` | Venue list with timezone and zones |
| `POST /api/analytics/footfall` | `footfall`: total entry events, not unique visitors |
| `POST /api/analytics/dwell` | `avgDwellMinutes`, `dwellRecords` |
| `POST /api/analytics/occupancy` | `buckets[{utc,local,avg}]`: hourly averages |
| `POST /api/analytics/demographics` | `buckets[{utc,local,male,female}]` |
| `POST /api/analytics/entry-exit` | `pageNumber`, `pageSize`; `records`, `totalRecords`, `totalPages` |

The donut reports summed hourly demographic counts, not unique people. Zero recorded counts are not represented as a nonzero distribution. Missing gender is not inferred. A historical hourly average is not a live occupancy total. Live events are validated for explicit site identity and scope, and zone counts are never summed to fabricate site counts. The event names are `alert` and `live_occupancy`; exact real payloads have not yet been observed.

## Performance and reliability

The app prioritizes occupancy and demographics, then loads dwell and footfall using a maximum of two simultaneous requests. Each result renders independently. Prior-day comparisons are lower priority; the comparison uses the previous full calendar day, and zero denominators are reported as unavailable. A slow-backend notice appears after five seconds. Cached results may remain visible during refresh and are explicitly labeled. Site/date/page changes cancel obsolete requests; logout clears both the session and cache. No credentials, tokens, visitor samples or diagnostic reports are committed.

## Verification and known limitations

- 30 local unit tests cover request validation, JWT envelopes, UTC ranges including DST, pagination, zero/missing data, chart accessibility, cache isolation, request cancellation and provisional Socket.IO adapters.
- Live staging and local-browser checks confirmed login, five dynamically returned venues, footfall, dwell, occupancy and demographic responses, empty visitor records, and Socket.IO connectivity. A successful v0.7 browser run displayed zero-valued analytics and an empty entries table without indefinite loading.
- An isolated Chromium source fixture passed eight UI checks, including nonzero synthetic analytics, pagination, cached navigation and mobile layout. This is not a Vite build or live backend test.
- Actual non-empty staging visitor records, nonzero analytics, live event delivery and event payload schemas remain unverified. Synthetic test fixtures are not staging evidence. The Arabic language toggle and exact Kloudspot logo are not included; the design is inspired by the supplied reference rather than a pixel-perfect reproduction.
- Backend latency is variable: a browser trace showed 18.40 s waiting for the server during an 18.51 s footfall request. The 2–5 s full-data target cannot be guaranteed when server responses take longer. Some requests timed out; the public health endpoint returned 401 despite its Swagger description.
- No simulator controls are called. Staging connectivity and CORS from the deployed origin must be checked after deployment. The production build, GitHub CI and deployment require verification on a network with npm access.

## CI and deployment

GitHub Actions runs the unit tests and Vite production build on pushes to `main` and pull requests. Generate and commit `package-lock.json` using `npm install` before publishing to make dependency resolution reproducible. `vercel.json` selects Vite and the `dist` output and adds basic security headers.

Import the repository into Vercel or run `npx vercel --prod` from its root. Test sign-in, venue/date filtering, cached revisits, all analytics, pagination, Socket.IO connection and mobile layouts on the deployed origin. A build success alone does not verify backend compatibility.
