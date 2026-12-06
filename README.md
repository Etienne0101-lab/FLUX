# FLUX

Mobile-first gig marketplace for independent go-go dancers in New York City —
real-time borough-geofenced gigs, escrow-backed booking (**sandbox in V1**),
safety check-ins / panic / incident tooling, portable reputation (FPR) with
EuroActs & Pole Position federation adapters, and external Signal ingestion
(T1–T5) with every Signal labelled **Unverified**.

> **Honest status:** read [`docs/VALIDATION.md`](docs/VALIDATION.md) before
> believing any feature claim. In V1: escrow is a **sandbox** (no real money),
> social/EuroActs/Pole Position integrations are **mock / adapter-ready**,
> maps are a **placeholder without an API key**, push (FCM) is **not live**,
> OCR is a **pluggable test implementation**, and LLM extraction is a
> **seam only** (the deterministic gazetteer extractor is the live one).
>
> **New in v1.2.0 (2026-12-06):** the v1.1.0 expansion path, executed —
> the SLA license universe (22,835 NYC establishments) is built and
> joined (86/108 venues license-enriched), gap hunts + candidate
> verification + enrichment grow the directory **82 → 108 venues**, the
> data pipeline is one command (`npm run data:refresh` in backend), and
> an optimization pass cuts the release APK **11.2 MB → 1.5 MB** (R8),
> moves venue-DB loading off the main thread, and adds debounced venue
> search + a full-DB map layer. Details in `docs/VALIDATION.md`.
>
> **New in v1.1.0 (2026-12-06):** the venue directory is a **real,
> researched database** — 82 NYC venues with public evidence of go-go /
> burlesque / dance-night programming (`data/venues.json`; the evidenced
> core, not all ~25,800 NYC nightlife establishments) — and **RSS
> ingestion is real**: 13 verified public feeds polled every 15 min
> through the signal pipeline. First live run: 194 items fetched,
> 0 dancer-relevant (classifier correctly discarded general event/news
> items). Gigs/reviews/scores remain labelled demo data.
> FLUX does not certify the legality of any gig or venue —
> see [`docs/COMPLIANCE.md`](docs/COMPLIANCE.md).

## Roles (one app)

**Dancer** · **Venue** · **Producer** · **Admin** — a single Android app
(Kotlin + Jetpack Compose) with role-gated UI; the backend re-authorises
every request.

## Repository structure

```
flux/
  android/                  Kotlin + Jetpack Compose app (single APK/AAB)
  backend/                  Node + TypeScript + Express API, WS gateway,
                            signal pipeline, sandbox escrow
  docs/
    ARCHITECTURE.md         System design, gig fanout & signal pipelines
    ADAPTERS.md             FPR field mappings (EuroActs / Pole Position),
                            CSV/JSON import, Signal tiers T1–T5, mocks
    DEPLOYMENT.md           Docker Compose local dev, AWS/GCP outline, CI/CD
    COMPLIANCE.md           Source Registry, takedown (72h SLA), privacy,
                            PII redaction, hard limits, sandbox disclaimer
    ADMIN_RUNBOOK.md        Moderation, signal ops, disputes, incident SLAs
    VALIDATION.md           Implemented / Sandbox / Mock / Not-implemented
  .github/workflows/ci.yml  Backend tests + Android assembleDebug
```

## How to run

### Backend (Docker Compose — recommended)

Prerequisites: Docker + Docker Compose v2.

```bash
cp backend/.env.example backend/.env   # local-only values; never commit .env
docker compose up -d db redis          # PostgreSQL+PostGIS, Redis
docker compose up backend              # API + WS gateway on :3000
curl http://localhost:3000/health
docker compose --profile mocks up -d   # optional: EuroActs / Pole Position /
                                       # T1 signal mock servers
```

Backend without Docker: Node 20+, a local PostgreSQL+PostGIS and Redis, then
`cd backend && npm ci && npm run dev` (see `docs/DEPLOYMENT.md` for the
service/env contract). Run backend tests with `npm test`.

### Android

Prerequisites: Android Studio (or JDK 17 + Android SDK).

```bash
cd android/FluxApp
./gradlew assembleDebug     # debug APK (or use the system Gradle 8.7 binary)
./gradlew testDebugUnitTest # unit tests — 24/24 passing (2026-12-05 build)
./gradlew assembleRelease bundleRelease  # signed with the DEV keystore only — re-sign before Play
```

The app ships with a bundled **Demo mode (default)**: full product on first
install, offline, with local seed data mirroring the backend seed, labelled
"Demo data". Live API mode is a toggle in Profile; the default base URL is
`http://10.0.2.2:4000/` (emulator host loopback to the backend on port 4000;
use your machine's LAN IP on a real device). The map is an in-app dark
Compose-canvas map view with real seed geo pins/clustering — **not** the
Google Maps SDK (no key provisioned; see `docs/VALIDATION.md`).

## Key concepts

- **Gig fanout:** `gig.created` → PostGIS match (radius + borough + style +
  availability) → Redis channels `gig:borough:*` / `gig:geohash:*` /
  `gig:style:*` / `gig:dancer:*` → WebSocket gateway → matched dancers.
- **Signals:** external gig leads from tiers T1 (official APIs) · T2
  (venue-authorised) · T3 (polite public web, robots.txt honoured) · T4
  (dancer screenshots) · T5 (partner feeds) → extraction → entity
  resolution → dedupe → confidence score (≥0.85 auto-publish / 0.60–0.85
  human review / <0.60 discard). Always labelled **Unverified**; excerpt +
  link only; takedown within 72 hours.
- **FPR:** dancer-owned portable reputation; import/export as JSON or CSV
  with the EuroActs / Pole Position mappings in `docs/ADAPTERS.md`.
- **Safety:** gig check-ins with overdue escalation, panic/SOS, trusted
  contacts, structured incident reports.

## Docs

Start with [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), then
[`docs/VALIDATION.md`](docs/VALIDATION.md) for what is real today.
Operators: [`docs/ADMIN_RUNBOOK.md`](docs/ADMIN_RUNBOOK.md) ·
[`docs/COMPLIANCE.md`](docs/COMPLIANCE.md).

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs on push/PR to `main`:
backend `npm ci` + `npm test`, and Android `./gradlew assembleDebug`
(debug APK uploaded as a build artifact).
