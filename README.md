<div align="center">

<img src="docs/diagrams/cover.svg" alt="Crowd Ops — venue intelligence, conceptual dashboard illustration" width="100%"/>

# Crowd Ops

**A responsive, API-driven crowd management frontend for real-time venue operations.**

[Live application](https://crowd-ops.vercel.app) · [Source code](https://github.com/Manu577228/crowd-ops) · [CI runs](https://github.com/Manu577228/crowd-ops/actions)

[![Frontend CI](https://github.com/Manu577228/crowd-ops/actions/workflows/ci.yml/badge.svg)](https://github.com/Manu577228/crowd-ops/actions/workflows/ci.yml)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20modules-2463EB?style=flat-square)
![Vite](https://img.shields.io/badge/Vite-6-101827?style=flat-square)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-E5484D?style=flat-square)
![Node](https://img.shields.io/badge/Node.js-22%2B-2463EB?style=flat-square)
![Tests](https://img.shields.io/badge/unit%20tests-30-101827?style=flat-square)

*Kloudspot Frontend Software Engineer Technical Assessment · v0.8 release*

</div>

---

## Contents

- [01 · Project overview](#01--project-overview)
- [02 · Product capabilities](#02--product-capabilities)
- [03 · System architecture](#03--system-architecture)
- [04 · Analytics and API contracts](#04--analytics-and-api-contracts)
- [05 · Real-time Socket.IO implementation](#05--real-time-socketio-implementation)
- [06 · Performance and resilience](#06--performance-and-resilience)
- [07 · Security and accessibility](#07--security-and-accessibility)
- [08 · Technology and repository structure](#08--technology-and-repository-structure)
- [09 · Local development](#09--local-development)
- [10 · Tests and deployment](#10--tests-and-deployment)
- [11 · Verification and known limitations](#11--verification-and-known-limitations)
- [12 · Reviewer walkthrough](#12--reviewer-walkthrough)

## 01 · Project overview

Crowd Ops brings operational crowd intelligence into a single browser-based workspace. It translates the supplied Kloudspot APIs into readable venue metrics, historical trends, visitor-level entry/exit records and a dedicated live activity surface.

The implementation focuses on three questions:

- **What is happening now?** Surface verified live occupancy and entry/exit alerts when supported events arrive for the selected venue.
- **How has activity changed?** Present hourly occupancy averages, footfall, dwell duration and demographic trends across venue-local dates.
- **Which records support the metrics?** Provide paginated visitor activity with entry, exit and dwell information.

This is a frontend-only assessment solution. The provided backend remains the source of truth for identity, sites, analytics and events. There is no replacement backend, database, synthetic live stream or simulator dependency.

### Engineering priorities

- **Correctness first:** differentiate missing data, legitimate zero counts, saved results and request failures.
- **Operational clarity:** keep venue selection, date context, metrics and navigation discoverable.
- **Resilience:** render successful results independently, tolerate slow responses and cancel obsolete requests.
- **Maintainability:** separate transport, contracts, time calculations, caching, rendering and live-event handling.
- **Evidence over assumptions:** disclose unverified staging behavior instead of presenting fixtures as production data.

> [!NOTE]
> The custom SVG illustrations describe the implementation and its data flow. The cover is a conceptual interface illustration, not a screenshot or a representation of actual visitor counts.

## 02 · Product capabilities

### Authentication

- Dedicated sign-in screen with email/login ID and password.
- Password masking and a visibility toggle.
- Inline error feedback for failed authentication.
- Authenticated navigation into the dashboard.
- In-memory session handling and logout cleanup.

### Overview dashboard

- Dynamically discover venues and their time zones from the supplied API.
- Filter analytics using **Today** and **Yesterday** in the selected venue's local calendar.
- Display the live occupancy KPI when an explicit site total is received.
- Display today's or yesterday's footfall and average dwell time.
- Compare current metrics with the previous full calendar day where available.
- Visualize historical hourly occupancy, male/female demographic trends and the distribution of summed hourly demographic counts.
- Show recent alerts and separate zone/floor occupancy counts.
- Provide accessible chart data tables and clear empty, loading and error states.

### Crowd Entries

- Server-side pagination with 20 records per page.
- Visitor name, gender, entry time, exit time and dwell duration.
- Distinguish a null exit from a recorded departure.
- Show missing gender as **Not provided** rather than guessing it.
- Retain legitimate zero-record results and display a meaningful empty state.

### Layout preview

An optional unauthenticated layout preview lets reviewers inspect the UI without accessing protected staging data. It is explicitly labeled offline and supplies no fabricated metrics.

## 03 · System architecture

<img src="docs/diagrams/architecture.svg" alt="Browser architecture: state, request queue, cache, REST client, response adapters and Socket.IO integration with the provided backend" width="100%"/>

### Separation of concerns

| Layer | Responsibility |
| --- | --- |
| Presentation | Semantic HTML, responsive CSS, SVG charts and accessible controls |
| Application orchestration | Session lifecycle, navigation, selected site, date range and rendering |
| Request scheduling | Limit current-view reads to two concurrent tasks; prevent obsolete queued work |
| REST transport | JSON requests, bearer authorization, bounded timeout and cancellation |
| Contract adapters | Validate documented response structures, preserve legitimate zeros and normalize records |
| Session cache | Bounded in-memory storage isolated by venue, date, metric and pagination |
| Event channel | Socket.IO authentication, lifecycle, event validation and cleanup |
| Supplied backend | Authentication, site metadata, historical analytics and live event generation |

The frontend communicates directly with the supplied backend over HTTPS and WebSocket. Vercel serves the built static assets; it does not proxy or generate analytics.

## 04 · Analytics and API contracts

<img src="docs/diagrams/analytics-flow.svg" alt="Analytics lifecycle: context selection, cancellation, cache lookup, bounded queue, response validation, independent rendering and explicit retry" width="100%"/>

### Endpoint map

The integration follows the supplied Swagger contract. All analytics operations are POST requests with the selected site and a UTC epoch-millisecond time range.

| Operation | Method and path | Response data used |
| --- | --- | --- |
| Sign in | `POST /api/auth/login` | JWT token envelope |
| Discover venues | `GET /api/sites` | Site ID, name, time zone and zones |
| Footfall | `POST /api/analytics/footfall` | `footfall` |
| Dwell | `POST /api/analytics/dwell` | `avgDwellMinutes`, optional `dwellRecords` |
| Occupancy | `POST /api/analytics/occupancy` | Hourly `buckets[{utc,local,avg}]` |
| Demographics | `POST /api/analytics/demographics` | Hourly `buckets[{utc,local,male,female}]` |
| Visitor records | `POST /api/analytics/entry-exit` | Records, total records and total pages |

Protected requests carry the `Authorization: Bearer <JWT>` header. Credentials are supplied separately by Kloudspot and are not included in this repository.

### Time and pagination

- The venue's IANA time zone determines its calendar midnight.
- Local day boundaries are converted to UTC epoch milliseconds before requests.
- Today ends at the current instant; yesterday ends immediately before today's local midnight.
- The entries API receives a one-based `pageNumber` and `pageSize`.
- Previous-day comparisons use the prior full day, not a matched partial-day interval.
- If the denominator is zero or unavailable, the comparison is reported as unavailable.

### Metric semantics

| Metric | Meaning and guardrail |
| --- | --- |
| Live occupancy | Explicit current site count from a supported event; not a historical average |
| Footfall | Entry events, not necessarily distinct individuals |
| Average dwell | Backend-provided average visit duration |
| Occupancy timeline | Historical hourly averages |
| Demographic donut | Share of summed hourly male/female counts, not unique visitors |
| Gender | Displayed only if supplied by the backend |
| Zero | A legitimate returned value, not a fallback for an error |

The adapters reject unsupported metric shapes, negative or non-finite counts and invalid/duplicate hourly buckets. Charts use chronological bucket order.

## 05 · Real-time Socket.IO implementation

<img src="docs/diagrams/realtime-flow.svg" alt="Socket.IO handshake, connection lifecycle, defensive event validation, site filtering, scoped counts and cleanup" width="100%"/>

The live channel uses the Socket.IO client with WebSocket transport and the JWT in the Socket.IO authentication payload. Socket.IO handles reconnection using its default behavior; the UI reflects connection, disconnection and connection-error states.

### Event subscriptions

- **`alert`** — accepts recognized site/zone entry or exit events and displays available severity information in the recent-alert list.
- **`live_occupancy`** — accepts an explicit site count or a recognized zone/floor count. The latter remains separate from the site-level KPI.
- Events not belonging to the selected venue do not update the active workspace.
- Unsupported payloads produce a warning rather than being coerced into valid-looking metrics.
- A site change clears current alerts and scoped occupancy state.
- On disconnection, current live counts are cleared; logout removes listeners and disconnects the socket.

> [!IMPORTANT]
> Authentication and Socket.IO connectivity were confirmed locally and on the deployed origin. Actual event delivery and exact emitted payload schemas remain unverified because no live events were observed during staging tests. Event adapters have been exercised with synthetic unit-test payloads; these are not evidence of live event delivery.

## 06 · Performance and resilience

The application is intentionally lightweight: Vite, browser-native APIs, ES modules and a single runtime dependency for the live channel. No external charting framework is required.

| Mechanism | Behavior |
| --- | --- |
| Concurrency | Up to two current-period analytics requests at a time |
| Priority | Occupancy and demographics first; dwell and footfall next |
| Independent rendering | Each successful endpoint can update the UI without waiting for all others |
| Timeout | 45 seconds per request |
| Slow-state feedback | Notice appears after five seconds |
| Cancellation | Abort obsolete requests on context changes and logout |
| Freshness | 60-second session cache freshness window |
| Retention | Maximum reusable cached age of 10 minutes; at most 60 entries |
| Retry | Manual refresh and per-metric retry after the active batch finishes |
| Comparison | Lower-priority previous-day reads run sequentially after current-period work |
| Real time | Socket.IO event delivery instead of repeated analytics polling |

### Data state model

- **Loading:** no result yet; do not manufacture a number.
- **Valid:** display the returned value, including zero.
- **Saved result:** retain and label cached data during refresh or refresh failure where available.
- **Unavailable:** display the explicit timeout, response error or missing-data state.
- **Disconnected:** remove live counts that are no longer confirmed.

The session cache is intentionally not persisted across reloads or logout. Today's moving end time shares a cache key within the same venue-local calendar day.

### Measured release baseline

The local v0.8 Vite production build completed in approximately **100 ms** on the candidate's Mac, with emitted CSS and JS assets totaling approximately **27.35 kB gzip**, plus **0.29 kB gzip** for the HTML entry point. These measurements describe build output, not backend response time or a Lighthouse score.

The assessment's approximately 2–5 second normal-condition dashboard target is an end-to-end goal, not a verified SLA. A recorded footfall request took 18.51 seconds, including 18.40 seconds waiting for the server; other staging requests exceeded the configured timeout. The UI surfaces that condition and continues rendering independent successful responses.

## 07 · Security and accessibility

### Security boundaries

- Staging credentials are not embedded in source or committed diagnostic files.
- The JWT is held in application memory, not persistent browser storage.
- Protected analytics calls require a session; HTTP 401 ends the active session.
- API response text is escaped when rendered into HTML.
- Unknown live payloads are rejected instead of trusted by default.
- Vercel configuration includes `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and a restrictive camera/microphone/geolocation permissions policy.
- The supplied simulator is not invoked by the application.

This is a browser-based frontend, not a server-side authorization boundary. Backend authentication and authorization remain the responsibility of the provided service.

### Accessible interface

- Semantic landmarks, labeled form fields and table headings.
- Skip navigation and visible keyboard focus.
- Accessible chart descriptions and expandable data tables.
- Text-based status indicators instead of color alone.
- Responsive layouts and scrollable record tables.
- Explicit empty/error messages for unavailable data.

The design is inspired by the supplied product reference, not a pixel-perfect reproduction.

## 08 · Technology and repository structure

| Technology | Purpose |
| --- | --- |
| JavaScript / ES modules | Application logic, state and adapters |
| HTML5 / CSS3 | Layout, responsive UI and accessibility |
| SVG | Dependency-light charts and documentation illustrations |
| Vite 6 | Development server and production bundling |
| Fetch / AbortController | REST calls, deadlines and cancellation |
| Socket.IO Client 4 | Authenticated live event connection |
| Node.js Test Runner | Unit testing without a separate testing framework |
| GitHub Actions | Automated install, tests and production build |
| Vercel | Static frontend hosting over HTTPS |

```text
crowd-ops/
├── .github/workflows/ci.yml
├── docs/diagrams/
│   ├── cover.svg
│   ├── architecture.svg
│   ├── analytics-flow.svg
│   ├── realtime-flow.svg
│   └── delivery.svg
├── src/
│   ├── api.js          # REST transport and HTTP errors
│   ├── cache.js        # Bounded session response cache
│   ├── contract.js     # API and live-event adapters
│   ├── live.js         # Socket.IO lifecycle
│   ├── main.js         # State, navigation and orchestration
│   ├── queue.js        # Bounded asynchronous scheduling
│   ├── style.css       # Responsive visual system
│   ├── time.js         # Venue-local date calculations
│   └── view.js         # Charts, formatting and escaping
├── tests/              # Six focused unit-test files
├── index.html
├── package.json
├── package-lock.json
├── vercel.json
└── README.md
```

## 09 · Local development

### Prerequisites

- Node.js 22 or newer.
- npm and Git.
- Network access to the supplied staging service for authenticated testing.
- Valid credentials provided by Kloudspot.

```bash
git clone https://github.com/Manu577228/crowd-ops.git
cd crowd-ops
npm ci
npm run dev
```

Open the local URL printed by Vite. No separate backend process or required environment variables are needed for this release.

| Command | Purpose |
| --- | --- |
| `npm ci` | Install dependencies using the committed lockfile |
| `npm run dev` | Start the development server |
| `npm test` | Execute the Node.js unit-test suite |
| `npm run build` | Produce optimized assets in `dist/` |
| `npm run preview` | Serve the local production build |

For actual data, sign in with the supplied staging account. Never commit tokens, credentials or visitor records.

## 10 · Tests and deployment

<img src="docs/diagrams/delivery.svg" alt="GitHub Actions, Vite build, Vercel production release and separate staging checks" width="100%"/>

### Automated checks

- **30 unit tests passed** on the v0.8 release baseline.
- Request tests cover authentication, documented POST payloads, pagination, expiration and cancellation.
- Contract tests cover JWT envelopes, metrics, bucket ordering, venue-local date ranges and nullable visitor fields.
- Cache tests cover context isolation, freshness, eviction bounds and logout cleanup.
- Queue tests cover maximum concurrency and canceled work.
- Live adapter tests cover event routing, validation and listener cleanup using synthetic payloads.
- View tests cover zero-valued charts, accessible values and escaped display text.
- A separate isolated browser fixture passed eight UI checks, including populated synthetic data, pagination, caching and mobile layout. This fixture is not part of the committed CI workflow.

### Continuous integration

GitHub Actions runs on pushes to `main` and pull requests. It installs dependencies, executes the unit tests, builds production assets and checks that `dist/index.html` exists.

The initial v0.8 commit passed GitHub CI. The workflow badge reflects the current workflow status.

### Hosting

- **Platform:** Vercel, Hobby.
- **Framework preset:** Vite.
- **Install command:** `npm ci`.
- **Build command:** `npm run build`.
- **Output directory:** `dist`.
- **Production:** [crowd-ops.vercel.app](https://crowd-ops.vercel.app).

The initial deployment reached READY. Production login, dynamic site discovery and Socket.IO connection were verified in a real browser. A successful build alone does not establish availability of every staging endpoint.

## 11 · Verification and known limitations

| Area | Verification |
| --- | --- |
| Local npm install / production build | Passed on v0.8 |
| Automated unit tests | 30/30 passed on release baseline |
| GitHub Actions | Initial release passed |
| Production deployment | READY |
| Production authentication and sites | Verified |
| Production Socket.IO connectivity | Verified |
| Historical analytics | Successful zero-valued staging responses observed locally; intermittent timeouts remain |
| Entry records | Empty response verified; populated staging pagination unverified |
| Nonzero staging analytics | Unverified |
| Actual live event payloads and updates | Unverified |
| End-to-end 2–5 second full-data target | Not established under observed staging latency |

### Current staging constraints

- Successful staging queries returned zero counts and empty visitor records in tested windows.
- Actual live events were not observed during testing.
- Exact Socket.IO payload field mappings are provisional until real events can be captured.
- Some analytics requests exceed the timeout, despite successful authentication and a connected socket.
- The entry contract does not document gender; the UI displays it only when present.
- Figma styling is interpreted rather than reproduced pixel-for-pixel; Arabic language switching and the exact Kloudspot logo are not included.
- Simulator controls are not called. Clarification regarding the staging simulator was requested from Kloudspot.

## 12 · Reviewer walkthrough

1. Open the [deployed application](https://crowd-ops.vercel.app).
2. Sign in with the separately supplied staging credentials.
3. Confirm venue selection and choose Today or Yesterday.
4. Review occupancy, footfall, dwell and demographics as responses arrive.
5. Open Crowd Entries and inspect the paginated table when records are available.
6. Observe Socket.IO connectivity, scoped activity and live occupancy when the backend emits supported events.
7. Use Refresh or Retry if staging requests fail.
8. Log out and verify that the application returns to the authentication screen.

For a layout-only review without credentials, select **Explore layout preview**. This mode does not authenticate or present synthetic operational data.

---

<div align="center">

**Crowd Ops** · Built by [Manu Bharadwaj](https://github.com/Manu577228)

Frontend engineering assessment · API-first architecture · Transparent data states

[Live application](https://crowd-ops.vercel.app) · [Repository](https://github.com/Manu577228/crowd-ops)

</div>
