# FLUX — System Architecture

> Status: V1 scaffolding / analytical build. See `VALIDATION.md` for what is
> Implemented vs Sandbox vs Mock vs Not-implemented. Nothing in this document
> claims a live external integration that `VALIDATION.md` marks Mock/Sandbox.

## 1. Purpose and scope

FLUX is a standalone, mobile-first marketplace for independent go-go dancers
in New York City, with:

- a real-time, borough-geofenced gig marketplace;
- escrow-backed booking (**sandbox only** until a high-risk payment processor
  is contracted — see `COMPLIANCE.md`);
- safety tooling: scheduled check-ins, panic / SOS, incident reporting;
- portable reputation — **FPR (FLUX Portable Reputation)** — with federation
  adapters for EuroActs and Pole Position (see `ADAPTERS.md`);
- **External Signal Ingestion**: gig leads discovered outside FLUX, ingested
  in tiers T1–T5, extracted, deduplicated, confidence-scored, and always
  labelled **Unverified** (see §5 and `COMPLIANCE.md`).

One Android app serves all roles. There is no separate venue app and no
separate admin app in V1.

## 2. System context

```
                        ┌─────────────────────────────────────────┐
                        │            FLUX Android app              │
                        │  Kotlin + Jetpack Compose, single APK    │
                        │  Roles: Dancer / Venue / Producer / Admin│
                        └───────────────┬─────────────────────────┘
                     REST (HTTPS/JSON)  │  WebSocket (WSS, gig fanout,
                                        │  chat, check-in timers)
                        ┌───────────────▼─────────────────────────┐
                        │        Node / TypeScript backend         │
                        │        Express (see §7)                  │
                        │  auth · gigs · bookings · escrow-sandbox │
                        │  safety · FPR · signals · admin · WS gw  │
                        └──┬────────┬────────┬────────┬───────────┘
                           │        │        │        │
                    ┌──────▼──┐ ┌───▼────┐ ┌─▼──────┐ ┌▼───────────────┐
                    │PostgreSQL│ │ Redis  │ │ Object │ │ External (mock/ │
                    │ +PostGIS │ │pub/sub │ │ store  │ │ sandbox in V1)  │
                    │          │ │+ cache │ │(S3-    │ │ EuroActs, Pole  │
                    │ users,   │ │        │ │compat) │ │ Position, maps, │
                    │ gigs,    │ │gig:*   │ │ media, │ │ FCM, escrow,    │
                    │ bookings,│ │channels│ │ OCR    │ │ social APIs     │
                    │ signals  │ │        │ │ uploads│ │                 │
                    └──────────┘ └────────┘ └────────┘ └─────────────────┘
```

## 3. Components

### 3.1 Android client

| Layer | Choice | Notes |
|---|---|---|
| Language / UI | Kotlin, Jetpack Compose | Single-activity, Navigation Compose |
| Networking | Retrofit/OkHttp (REST), OkHttp WebSocket | Auth token in Android Keystore-backed storage |
| Local cache | Room + DataStore | Last feed, saved gigs, draft incident reports offline |
| Maps | Map composable behind a provider interface | **Placeholder without a Maps API key** — see `VALIDATION.md` |
| Push | FCM client code present | **Not live** in V1 — no production FCM project / credentials |
| Roles | Role claim from backend JWT | `DANCER`, `VENUE`, `PRODUCER`, `ADMIN`; UI is role-gated, backend re-authorises every call (UI gating is never the security boundary) |

Role model:

- **Dancer** — browse/apply to gigs, manage profile & FPR export, bookings,
  check-ins, panic, incident reports, submit Signal screenshots (T4).
- **Venue** — post gigs, review applicants, confirm bookings, release/dispute
  escrow (sandbox), venue profile & verification documents.
- **Producer** — like Venue, plus multi-venue / multi-date events and roster
  invites.
- **Admin** — moderation queues, Signal review, Source Registry, disputes,
  takedowns (see `ADMIN_RUNBOOK.md`). Admin is a role in the same app/API,
  not a separate binary.

### 3.2 Backend (Node / TypeScript, Express)

Modular monolith in V1 — one deployable, clear module boundaries, no
microservice split until load data justifies it:

```
backend/src/
  modules/
    auth/        registration, login, JWT access + refresh, role claims
    users/       dancer / venue / producer profiles, verification state
    gigs/        gig CRUD, search, PostGIS matching, fanout publisher
    bookings/    apply → accept → confirm → complete / cancel state machine
    escrow/      SANDBOX escrow ledger (see COMPLIANCE.md §6)
    safety/      check-ins, panic events, trusted contacts, incidents
    reputation/  FPR scoring, import/export, federation adapters
    signals/     T1–T5 ingestion, extraction, entity resolution, review queue
    sources/     Source Registry (allow-listed signal sources)
    admin/       moderation, disputes, takedowns, audit log
    ws/          WebSocket gateway (auth, channel subscribe, heartbeat)
  lib/           db (pg/PostGIS), redis, config, logging, errors, validation
  jobs/          check-in expiry sweeper, signal re-score, takedown SLA timer
```

State machines are explicit and server-side:

- Booking: `DRAFT → APPLIED → ACCEPTED → ESCROW_FUNDED(sandbox) → CONFIRMED
  → CHECKED_IN → COMPLETED → ESCROW_RELEASED(sandbox)` with side exits
  `CANCELLED`, `NO_SHOW`, `DISPUTED` from most states.
- Gig: `DRAFT → PUBLISHED → FILLED / EXPIRED / REMOVED`.
- Signal: `RECEIVED → EXTRACTED → RESOLVED → SCORED → AUTO_PUBLISHED |
  IN_REVIEW | DISCARDED → (TAKEDOWN)`.

### 3.3 Data stores

- **PostgreSQL + PostGIS** — system of record. Geospatial columns:
  `venues.location geography(Point,4326)`, `gigs.location`, dancer home base
  + search radius. Borough is a stored, indexed attribute *and* derivable
  from PostGIS borough polygons; stored value wins for fanout routing.
- **Redis** — pub/sub for gig fanout (§4), short-TTL caches (feed pages,
  source-registry snapshot), rate-limit counters, WS presence.
- **Object storage (S3-compatible)** — profile media, verification docs,
  T4 screenshot uploads. Private buckets; signed, expiring URLs only.
  Verification docs and incident attachments are never public.

## 4. Real-time gig fanout pipeline

The core real-time path. A gig must reach only dancers who plausibly match
it — by borough/geohash proximity, style, and availability — in near-real
time, without broadcasting every gig to every connected client.

```
 Venue posts gig
      │
      ▼
 POST /gigs ──► validate (schema, venue verified, pay/date sanity)
      │
      ▼
 INSERT gigs (PostGIS point, borough, styles[], pay, date window)
      │  transaction commits
      ▼
 EVENT  gig.created            { gigId, borough, geohash5, styles[],
      │                          date, payBand, venueId }
      ▼
 MATCH  PostGIS query
        SELECT dancers WHERE
          ST_DWithin(dancer.home_base, gig.location, dancer.radius_m)
          AND dancer.borough_pref && gig.borough
          AND dancer.styles && gig.styles          -- array overlap
          AND NOT blocked_either_direction(dancer, venue)
          AND availability_overlaps(dancer, gig)
      │
      ▼
 PUBLISH Redis (fanout, not storage — Postgres remains source of truth)
        gig:borough:{manhattan|brooklyn|queens|bronx|staten_island}
        gig:geohash:{geohash5}            -- ~4.9 km cell + neighbours on read
        gig:style:{style_slug}            -- e.g. gig:style:gogo, :pole, :aerial
        gig:dancer:{dancerId}             -- direct channel for matched set
      │
      ▼
 WS GATEWAY
        - client authenticates WS with JWT, declares subscriptions
          (its boroughs, geohashes, styles) — server intersects declared
          subscriptions with the dancer's actual profile; a client cannot
          subscribe itself into gigs it does not match
        - gateway subscribes to the union of channels for connected users,
          forwards `gig.created` / `gig.updated` / `gig.filled` to sockets
          on gig:dancer:{id} and to filtered borough/geohash/style subs
        - heartbeat 30 s, resume token = last gig event id seen; missed
          events are replayed from Postgres (`GET /gigs?since=…`), never
          assumed recoverable from Redis (pub/sub is fire-and-forget)
      │
      ▼
 Android: new-gig card in feed + in-app banner. Push (FCM) is a later,
      not-live channel — V1 does not claim background push delivery.
```

Design notes:

- **Why three channel families?** Borough channels serve the common
  "all of Brooklyn tonight" browse; geohash channels serve radius search
  without a DB hit per socket; style channels serve specialists. The
  `gig:dancer:{id}` channel is the authoritative matched delivery — the
  other three are discovery/browse and are re-filtered client- and
  server-side.
- **Backpressure / scale-out:** WS gateway is stateless apart from socket
  state; run N gateways behind a sticky-session LB, all subscribed to the
  same Redis channels. Redis pub/sub is sufficient at NYC V1 volume
  (hundreds of concurrent dancers, tens of gigs/day peak); the seam to
  move to Redis Streams (durable, replayable) is the publisher interface
  in `modules/gigs/fanout.ts` — do not scatter `redis.publish` calls.
- **Abuse controls:** gig posting rate-limited per venue; fanout events
  carry no dancer PII; venue sees applicant data only after an application.

## 5. External Signal ingestion pipeline

Signals are *leads about gigs happening outside FLUX* (a venue Instagram
post, a partner feed item, a dancer-submitted screenshot). They are never
presented as verified bookings. Full tier specs in `ADAPTERS.md §3`,
legal limits in `COMPLIANCE.md`.

```
 T1 official API ──┐
 T2 venue-authorised feed ──┐
 T3 polite public web ──────┤   (robots.txt honoured, Source Registry only)
 T4 dancer screenshot upload┤
 T5 partner feed ───────────┘
      │
      ▼
 INGEST  raw payload stored verbatim (object store + signals.raw_ref),
         source_id, tier, fetched_at, licence/consent basis recorded
      │
      ▼
 EXTRACT structured fields { venue?, date?, borough?, styles?, pay?,
         contact route?, source URL } 
         - deterministic gazetteer extractor: IMPLEMENTED
           (NYC venue name/address gazetteer, borough & neighbourhood
           aliases, date/pay/style keyword grammars)
         - LLM extractor: SEAM ONLY — interface + prompt contract defined,
           no live LLM call claimed in V1 (see VALIDATION.md)
         - T4 OCR: pluggable interface, test implementation only
      │
      ▼
 RESOLVE entity resolution against venues/places: exact name+address →
         fuzzy name + PostGIS proximity → create provisional venue stub
         (flagged provisional, never auto-verified)
      │
      ▼
 DEDUPE  fingerprint = hash(normalised venue + date + borough + title);
         near-dupe window ±1 day same venue → merge, keep all source refs
      │
      ▼
 SCORE   confidence 0.00–1.00 (source tier weight, field completeness,
         entity match strength, corroboration by ≥2 independent sources)
           ≥ 0.85  → AUTO-PUBLISH as Signal, labelled "Unverified Signal"
           0.60–0.85 → ADMIN REVIEW QUEUE (ADMIN_RUNBOOK.md §3)
           < 0.60  → DISCARD (raw retained 30 days for audit, then purged)
      │
      ▼
 PUBLISH Signal card: excerpt + link to source only (never full scrape —
         COMPLIANCE.md §5), "Unverified" badge, source tier, takedown action
      │
      ▼
 CONVERT (optional) dancer expresses interest → FLUX outreach / venue is
         invited to post a real gig → normal gig pipeline (§4). A Signal
         never becomes a Gig automatically.
```

## 6. Safety subsystem (architecture view)

- **Check-ins:** dancer starts a gig check-in with expected end time;
  a backend job (`jobs/checkin-sweeper`) marks it overdue at end + grace
  (default 30 min, dancer-configurable 15–120 min). Overdue → escalate:
  app prompt → trusted-contact notification (SMS/push channel is
  provider-dependent; V1 logs + in-app only where no provider is wired).
- **Panic / SOS:** one-tap in app (also on the check-in screen). Creates a
  `panic_events` row with timestamp + last known location *only if the
  dancer has location sharing enabled for safety*; notifies trusted
  contacts and Admin queue. Panic is never used for marketing/analytics.
- **Incidents:** structured report (venue, gig/booking ref optional,
  category, free text, attachments). Visible to Admin; reporter controls
  whether their identity is shared in any dispute process.
- Safety data is access-logged; Admin access to location/panic data is
  audit-logged per view.

## 7. Tech choices — and why

| Choice | Decision | Rationale |
|---|---|---|
| Backend framework | **Express (not NestJS)** | **Lighter build.** FLUX V1 is a modular monolith built and shipped by a small team: Express + TypeScript + `zod` validation gives the same module boundaries with a fraction of the scaffolding — no DI container, decorator metadata, code-generation, or framework-specific module system to learn/debug, faster cold start and a much smaller dependency/audit surface. NestJS's structure pays off at multi-team scale; at V1 it is ceremony that slows iteration on gig/booking/signal logic. Boundaries are enforced by folder/module conventions + lint import rules instead. Revisit if the team or service count grows. |
| Language | TypeScript (backend), Kotlin (Android) | One typed language per tier; shared API contract via OpenAPI generated from backend schemas |
| DB | PostgreSQL + PostGIS | Borough/geohash/radius matching is core domain logic, not an add-on; PostGIS does it in the system of record |
| Realtime | Redis pub/sub + WebSocket gateway | Matches §4; Streams is the documented upgrade seam |
| Auth | JWT access (short) + refresh, bcrypt/argon2 password hashing | Standard, stateless API auth; refresh rotation + revocation list in Redis |
| Payments / escrow | Sandbox ledger only in V1 | No processor contracted; a high-risk-category processor is a business/legal gate, not a code gate — see `COMPLIANCE.md §6` |
| Maps | Provider interface, placeholder impl | Avoids hard-coupling to Google Maps before an API key / billing account exists |
| Hosting | Docker Compose locally; AWS or GCP outline | See `DEPLOYMENT.md` — no cloud account is claimed provisioned |

## 8. Cross-cutting concerns

- **Validation:** every API input schema-validated server-side; Android
  validation is UX only.
- **Audit log:** append-only table for admin actions, escrow-sandbox
  movements, takedowns, safety-data access, FPR exports.
- **Rate limiting:** Redis-backed, per-account + per-IP, stricter on
  auth, gig posting, signal submission, and panic (panic is never blocked
  by a rate limit — it is de-duplicated, not refused).
- **Errors:** stable error codes (`FLUX_GIG_EXPIRED`, …), no stack traces
  or SQL in client responses.
- **Observability:** structured JSON logs, request ids propagated to WS
  events; metrics endpoint for fanout latency and signal queue depth.

## 9. Explicit non-goals (V1)

No live social-media scraping, no live escrow/payment processing, no live
push notifications, no iOS app, no public web client, no automated
verification of Signals, and no certification that any gig/venue is legal
or safe — see `COMPLIANCE.md §7`.
