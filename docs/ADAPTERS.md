# FLUX — Adapters: FPR Federation, Imports, and Signal Sources

> Honesty note: EuroActs and Pole Position adapters in V1 are **file-based
> federation adapters (CSV/JSON import/export) plus mock API servers**.
> No live third-party API integration is claimed. See `VALIDATION.md`.

## 1. FPR — FLUX Portable Reputation

FPR is a dancer-owned, exportable reputation record: completed gigs,
reliability, ratings (aggregated, not raw comments by default), verification
level, and tenure — computed by FLUX, exportable by the dancer at any time,
importable from partner platforms with the dancer's consent.

Principles:

1. **Dancer-owned.** Export is a dancer action, never a venue/admin action.
   Every export is audit-logged.
2. **Consent-scoped import.** Import requires an import file the dancer
   obtained from the source platform, or (future API mode) an OAuth grant.
   FLUX never pulls a profile by name/URL alone.
3. **Provenance preserved.** Imported scores are stored as
   `source_platform + source_value + imported_at`, displayed as imported,
   and blended into the FLUX composite only under the rules in §2.3.
   Imported data never overwrites FLUX-native history.
4. **No negative-history import in V1.** Cancellations/disputes from external
   platforms are imported as counts only if the source file contains them
   and the dancer chooses to include the full file; FLUX does not selectively
   import only positives — the file is imported whole or not at all.

### 1.1 Canonical FPR record (FLUX internal / export format)

```json
{
  "fpr_version": "1.0",
  "subject": {
    "flux_dancer_id": "dnc_…",
    "display_name": "Stage Name",
    "home_city": "New York, NY",
    "styles": ["gogo", "pole"]
  },
  "verification": { "level": "id_verified | platform_verified | unverified",
                    "verified_at": "2026-01-15T00:00:00Z" },
  "summary": {
    "completed_gigs": 42,
    "on_time_rate": 0.97,
    "cancellation_rate": 0.02,
    "repeat_booking_rate": 0.31,
    "rating_mean": 4.8,
    "rating_count": 37,
    "member_since": "2025-06-01"
  },
  "provenance": [
    { "platform": "flux", "exported_at": "…", "signature": "…" }
  ]
}
```

## 2. Federation adapters

### 2.1 EuroActs field mapping

EuroActs profile/export fields (as represented in the V1 mock fixtures) →
FLUX FPR:

| EuroActs field | Type (source) | FLUX FPR field | Transform / notes |
|---|---|---|---|
| `performer_id` | string | `provenance[].external_id` | Stored namespaced `euroacts:<id>`; never becomes the FLUX id |
| `stage_name` | string | `subject.display_name` (suggestion) | Imported as a suggestion only; does not rename the FLUX profile without dancer confirmation |
| `base_city` / `base_country` | string | `subject.home_city` (suggestion) | Non-NYC values kept verbatim; borough mapping not attempted |
| `act_types[]` | enum (`gogo`, `pole_dance`, `aerial`, `fire`, `burlesque`, …) | `subject.styles[]` | Map: `gogo→gogo`, `pole_dance→pole`, `aerial→aerial`; unmapped values stored in `styles_external[]`, not dropped |
| `shows_completed` | int | `summary.completed_gigs` (imported bucket) | Added to imported bucket, shown separately from FLUX-native count until blending rule §2.3 |
| `avg_rating` | float 0–10 | `summary.rating_mean` | **Rescaled ÷2 to FLUX 0–5 scale**; original value + scale kept in provenance |
| `ratings_count` | int | `summary.rating_count` (imported bucket) | Used as weight in blended mean |
| `reliability_pct` | float 0–100 | `summary.on_time_rate` | ÷100; EuroActs does not split on-time vs cancellation — imported `cancellation_rate` is left `null`, not inferred as `1 − reliability` |
| `id_verified` | bool | `verification.level` | `true → platform_verified` (not `id_verified`: FLUX does not treat a partner's check as its own ID check) |
| `member_since` | date | `summary.member_since` (earliest wins for display) | FLUX tenure for scoring still uses FLUX join date |
| `languages[]` | string[] | profile `languages[]` | Direct copy |

### 2.2 Pole Position field mapping

| Pole Position field | Type (source) | FLUX FPR field | Transform / notes |
|---|---|---|---|
| `artist_uuid` | uuid | `provenance[].external_id` | Namespaced `poleposition:<uuid>` |
| `display_name` | string | `subject.display_name` (suggestion) | Same suggestion-only rule as EuroActs |
| `home_studio` | string | — (profile note) | Studio affiliation is not a FLUX field; kept in `external_notes` on import record |
| `disciplines[]` | enum (`pole_sport`, `pole_art`, `exotic`, `floorwork`, `chair`) | `subject.styles[]` | Map: `pole_sport→pole`, `pole_art→pole`, `exotic→pole` + tag `exotic`; `floorwork`, `chair` → `styles_external[]` |
| `competition_titles[]` | object[] | profile `credentials[]` | `{title, year, placement}` copied verbatim; displayed as self/partner-reported, not verified by FLUX |
| `classes_taught` | int | — | Not a gig-reputation field; ignored for FPR score, retained in raw import |
| `gigs_completed` | int | `summary.completed_gigs` (imported bucket) | As EuroActs |
| `star_rating` | float 0–5 | `summary.rating_mean` | Native 0–5, no rescale; original kept in provenance |
| `review_count` | int | `summary.rating_count` (imported bucket) | Weight for blended mean |
| `no_show_count` | int | `summary` (imported, count only) | Converted to a rate only if `gigs_completed > 0`: `no_show_count / gigs_completed`; shown as imported |
| `verified` | enum (`email`, `id`, `studio`) | `verification.level` | `id → platform_verified`, `studio → platform_verified`, `email → unverified` |
| `joined_at` | datetime | `summary.member_since` (earliest wins for display) | As EuroActs |

### 2.3 Blending rule (imported → FLUX composite)

- Ratings: weighted mean by `rating_count`, imported platforms capped at
  50% total weight so external history cannot dominate FLUX-native history.
- Completed gigs: displayed as `FLUX-native + imported (labelled)`;
  scoring uses FLUX-native count, imported count shown for context.
- Rates (on-time / cancellation): **not blended** in V1 — shown side-by-side
  per platform. Blending unlike definitions (see EuroActs reliability note)
  would fabricate precision.
- Any import can be removed by the dancer, which removes the imported bucket
  and its provenance entry (audit log retains "import removed", not the data).

## 3. Import / export file formats

### 3.1 JSON (preferred)

- Export: the canonical record in §1.1, UTF-8, `Content-Type:
  application/json`, filename `fpr-export-<dancerId>-<yyyyMMdd>.json`.
- Import: FLUX accepts its own export format, plus the EuroActs and Pole
  Position export shapes defined by the mock fixtures in
  `backend/src/modules/reputation/adapters/fixtures/` (paths/names to be
  confirmed against the backend build — if the backend agent places fixtures
  elsewhere, that location supersedes this reference). Unknown fields are
  preserved in the raw import record and ignored for scoring.
- Validation: schema-checked; a file failing schema, or whose subject name
  mismatches the importing account with no dancer confirmation, is rejected
  whole — never partially imported.

### 3.2 CSV (legacy / spreadsheet path)

One row per dancer, header row required, UTF-8, comma-delimited:

```csv
platform,external_id,display_name,home_city,styles,completed_gigs,rating_mean,rating_scale,rating_count,on_time_rate,cancellation_rate,verification_level,member_since
euroacts,EA-1234,Stage Name,"Berlin, DE","gogo;pole",120,9.1,10,98,0.96,,platform_verified,2023-04-01
poleposition,550e8400-e29b-41d4-a716-446655440000,Stage Name,"New York, NY",pole,58,4.7,5,44,,,platform_verified,2024-09-15
```

Rules: `styles` is `;`-separated inside the cell; `rating_scale` is mandatory
(FLUX rescales from it — a CSV without it is rejected, ratings are never
guessed onto a scale); empty = `null`, never `0`. Import preview shows the
exact mapped FPR record before the dancer confirms.

## 4. Signal source tiers T1–T5

All tiers feed the pipeline in `ARCHITECTURE.md §5`. Tier determines trust
weight, fetch method, and legal basis — not importance.

| Tier | Source | Fetch method | Trust weight | Legal / consent basis | V1 status |
|---|---|---|---|---|---|
| **T1** | Official APIs (e.g. venue/event platform APIs with FLUX API keys) | Scheduled API poll / webhook | Highest (0.30 base) | API terms + key agreement recorded in Source Registry | **Mock adapter-ready** — adapter interface + mock server (§5); no live keys |
| **T2** | Venue-authorised feeds (a venue gives FLUX its calendar feed / grants scraping permission in writing) | Feed poll (iCal/JSON/RSS) or authorised crawl | High (0.25) | Written authorisation stored against the Source Registry entry | Feed formats implemented; **RSS is now REAL (v1.1.0)** — see the RSS note below the table. No live venue-specific feed is active yet: the two venue-site candidates (House of Yes, Knockdown Center) failed verification and are registry candidates, not polled |
| **T3** | Polite public web (public pages, no login) | Low-rate crawler, `robots.txt` honoured, FLUX user-agent + contact, per-source rate cap in Source Registry | Medium (0.15) | Public page + excerpt-and-link rule (`COMPLIANCE.md §5`); registry review before activation | Gazetteer extraction implemented; **RSS sub-channel is LIVE (v1.1.0)** — 13 verified public feeds polled by the real RSS poller (see RSS note at end). HTML page crawling still runs only against registry-approved sources when an operator enables it |
| **T4** | Dancer-submitted screenshots | In-app upload → OCR seam → extraction | Medium-low (0.10) — a screenshot is a claim, not a source fetch | Submitting dancer's attestation (in-app checkbox + timestamp); submitter identity retained for abuse handling | Upload implemented; **OCR = pluggable interface, test implementation only** |
| **T5** | Partner feeds (EuroActs / Pole Position / other platforms sending gig leads) | Partner file drop / API poll, per-partner schema adapter | High (0.25) | Partner agreement in Source Registry | **Mock adapter-ready** — same adapters as §2, mock server (§5) |

Confidence scoring combines tier weight with field completeness, entity-match
strength, and corroboration; thresholds (≥0.85 auto-publish / 0.60–0.85
review / <0.60 discard) are defined in `ARCHITECTURE.md §5`. Every published
Signal is labelled **Unverified**, shows its tier and source link, and is
subject to the 72-hour takedown SLA (`COMPLIANCE.md §4`).

## 5. Mock servers

For development and tests, FLUX ships mock servers (backend dev tooling,
not production services):

| Mock | Simulates | Behaviour |
|---|---|---|
| `mock-euroacts` | EuroActs profile export + gig-lead feed | Serves fixture dancers/gigs from JSON files, supports the §2.1 field set, injectable latency/error modes (`?chaos=500` etc. in dev only) |
| `mock-poleposition` | Pole Position export + feed | Same pattern, §2.2 field set |
| `mock-signal-api` (T1) | A generic official-API source | Paginated gig-lead JSON, API-key header check (any non-empty key accepted), rate-limit headers |
| `mock-escrow` | Escrow processor | See `COMPLIANCE.md §6` — the production path itself is a sandbox ledger; the mock models processor webhooks (`funded`, `released`, `disputed`) for the sandbox to consume |

Mocks bind to localhost / Compose network only, use obviously fake data
(stage names like "Mock Dancer One"), and must never be pointed at real
third-party endpoints. Switching an adapter from mock to live is a config
change **plus** a compliance review (Source Registry entry, terms check) —
not config alone.

## 6. Adding an adapter (checklist)

1. Source Registry entry + legal basis recorded (`COMPLIANCE.md §3`).
2. Field-mapping table added to this document *before* code.
3. Fixtures + mock server; adapter behind the common
   `FederationAdapter` / `SignalSourceAdapter` interface.
4. Import preview + dancer consent flow (FPR) or review-queue routing (Signals).
5. `VALIDATION.md` row updated — Mock until a live integration is actually
   tested end-to-end.

---

## RSS note (v1.1.0, 2026-12-06) — what is now real

RSS/Atom ingestion moved from "formats against mocks" to a working
implementation in the backend: parser `src/ingestion/rss_parser.js`,
poller `src/ingestion/rss.js` (15-min default, conditional GET with
ETag/Last-Modified, identifying User-Agent, per-feed error isolation),
registry `src/sources/feeds.js`. **13 public feeds were verified live on
2026-12-06 and are active** (BrooklynVegan, Gothamist, Secret NYC,
Bushwick Daily, Village Voice, amNewYork, Eater NY, Brooklyn Magazine,
Greenpointers, stupidDOPE, EDM Maniac, Dancing Astronaut, NY Nightlife —
all T3, publicly offered feeds, polite polling). The first live run
fetched 194 items and published **0** Signals: none contained
dancer-hiring content and the classifier correctly discarded them
(`data/rss_live_run.json`). Five candidate feeds (incl. the T2-pattern
venue sites House of Yes and Knockdown Center) failed verification
(404/429/503) and are recorded as candidates — they are **not** polled
and no venue feed is claimed live. T1/T5 remain mock adapter-ready as
described above.
