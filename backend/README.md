# FLUX Backend + Ingestion

Node.js + TypeScript-typed (plain JS with JSDoc-style structure and a `tsconfig.json`; JS chosen so `npm test` runs with zero build step and no ts-jest fragility — types are mirrored in schemas/OpenAPI) + **Express**.

**Why Express over NestJS:** FLUX is a single-team MVP with ~30 flat REST endpoints, one WebSocket gateway, and a pipeline of pure functions (extractor, fanout, escrow). NestJS's DI/module ceremony and decorator metadata would slow iteration and add build risk without buying anything at this scale; Express + small service modules keeps every rule unit-testable in isolation. Revisit Nest if the team/endpoints grow past ~100 routes.

## Run
```
npm install && npm test          # jest, in-memory store — no Postgres/Redis needed
npm start                        # http://localhost:4000, WS at /ws, seeds NYC data
npm run eval:golden              # golden-set precision/recall
docker compose up                # postgres(PostGIS)+redis+backend for real deployment
```
Storage is an in-memory fallback implementing the same entities as `src/db/schema.sql` (PostgreSQL 15 + PostGIS); swap the store module for pg/redis in production.

## Subsystems
- **Auth:** mock OTP (code `123456` in test), JWT, RBAC (`dancer|venue|producer|admin`).
- **Geo fanout:** haversine + borough coverage + availability + travel radius; channels `gig:borough:{}`, `gig:geohash:{}`, `gig:style:{}`; acceptance windows 8 min same-day / 45 min standard; auto-expand (+10 km, borough added) after window.
- **Escrow (SANDBOX only — no real money):** `created->funded->released|disputed|refunded`, idempotent webhooks, auto-release at check-out +2h, venue cancel <24h = 20% fee, no-show = −10 FPR reliability.
- **Ingestion:** Source Registry T1–T5, fixture/mock fetchers only (no live scraping), robots.txt check for T3, T4 upload via pluggable OCR interface, content-hash dedupe (24h) + cross-source clustering with `source_count`, rule extractor (spec 5.6.3 schema, gazetteer/negative keywords, borough hints, relative dates, rate normalization, evidence spans, confidence) with an LLM-extractor seam, entity resolution (exact handle → Levenshtein/trigram fuzzy → proximity → provisional venue), classifier ≥0.85 publish / 0.60–0.85 review / <0.60 discard, lifecycle expiry (event+24h / 7d no-date), takedown 72h SLA + audit log, PII redaction. All Signals labelled `Unverified`.
- **Federation:** EuroActs JSON and Pole Position CSV import parsers -> FPR profiles.
- **Analytics:** all spec §11 event types in `src/analytics/events.js` (unknown types throw).

Golden set: `src/ingestion/golden.json` (32 labeled NYC posts incl. negatives) — see eval output in delivery report.
