# FLUX — Validation & Honest Status Matrix

> Purpose: one page that says, for every major feature, what actually
> exists. Statuses: **Implemented** (built and in the codebase) ·
> **Sandbox** (works, but against a simulated provider / test money) ·
> **Mock** (adapter/interface + mock server or fixtures; no live external
> integration) · **Not-implemented** (designed, not built / not live).
>
> Rule: marketing copy, the README, and app strings must not claim a
> higher status than this matrix. Update this file in the same change that
> changes a feature's status.

_Last updated: 2026-12-04 (scaffolding packet). Coordinator to re-verify
each "Implemented" row against the merged backend/android builds._

## 1. Feature matrix

| # | Feature | Status | Notes |
|---|---|---|---|
| 1 | Accounts: register / login / JWT + refresh | Implemented | Role claims: Dancer / Venue / Producer / Admin |
| 2 | Profiles (dancer, venue, producer) | Implemented | Venue verification = documents-checked, not legality-certified (`COMPLIANCE.md §7`) |
| 3 | Gig posting (venue/producer) | Implemented | Schema + pay/date sanity validation server-side |
| 4 | Gig search / browse feed (borough, style, date, pay filters) | Implemented | PostGIS-backed; feed works over REST without realtime |
| 5 | PostGIS proximity matching | Implemented | `ST_DWithin` + borough + style-overlap + availability + block-list (see `ARCHITECTURE.md §4`) |
| 6 | Real-time gig fanout (Redis pub/sub → WS gateway) | Implemented | Channels `gig:borough:*`, `gig:geohash:*`, `gig:style:*`, `gig:dancer:*`; replay via `GET /gigs?since=` |
| 7 | Booking state machine (apply → … → complete/cancel) | Implemented | Server-side transitions only |
| 8 | **Escrow / payments** | **Sandbox** | Internal ledger simulation only. **No real processor, no real money, no cards, no bank transfers.** Blocked on contracting a high-risk processor + NY legal review (`COMPLIANCE.md §6`) |
| 9 | In-app messaging (per-booking) | Implemented | Booking-scoped threads; no general DM system (by design, `COMPLIANCE.md §5.2`) |
| 10 | Safety: scheduled check-ins + overdue sweeper | Implemented | Escalation inside the app; external SMS/push notification depends on #16/#17 |
| 11 | Safety: panic / SOS | Implemented | Creates event, notifies in-app + admin queue; external notification limited by #16/#17; requires staffed coverage before launch (`ADMIN_RUNBOOK.md §6`) |
| 12 | Safety: trusted contacts | Implemented | Dancer-managed; contact notification channel limited by #16/#17 |
| 13 | Safety: incident reports | Implemented | Structured report + private attachments, admin queue |
| 14 | FPR — FLUX-native reputation | Implemented | Computed from FLUX bookings; dancer-exportable JSON (§ADAPTERS 1.1) |
| 15 | FPR federation — EuroActs adapter | **Mock (adapter-ready)** | Field mapping + CSV/JSON import/export + fixtures + mock server implemented; **no live EuroActs API integration** |
| 16 | FPR federation — Pole Position adapter | **Mock (adapter-ready)** | As #15, Pole Position mapping (`ADAPTERS.md §2.2`) |
| 17 | **Push notifications (FCM)** | **Not-implemented (not live)** | Client-side groundwork only; no production FCM project/credentials, no delivery claim. V1 notifications are in-app / WS while the app is connected |
| 18 | **Maps / location display** | **In-app map view (not Google Maps)** | Dark Compose-canvas map with real seed geo pins, neighbourhood clustering and borough zones, labelled in-app as "not Google Maps"; real map tiles/geocoding require a Maps API key & billing account that are not provisioned |
| 19 | Signal ingestion — T1 official APIs | **Mock (adapter-ready)** | Adapter interface + `mock-signal-api`; no live API keys or sources |
| 20 | Signal ingestion — T2 venue-authorised feeds | Implemented (formats) | iCal/JSON/RSS feed parsing against local/mock feeds; no live venue feeds claimed; Registry authorisation required per source |
| 21 | Signal ingestion — T3 polite public web | Implemented (pipeline, operator-gated) | Crawler + robots.txt + rate caps exist; runs **only** against Source-Registry-approved sources when an operator enables it; no live scraping run is claimed in V1 validation |
| 22 | Signal ingestion — T4 dancer screenshots | Implemented (upload) / see #24 for OCR | Upload + attestation + review routing implemented |
| 23 | Signal extraction — deterministic gazetteer | Implemented | NYC venue gazetteer, borough/neighbourhood aliases, date/pay/style grammars |
| 24 | **Signal extraction — OCR (T4)** | **Pluggable test implementation** | OCR provider interface with a test/stub implementation; no production OCR accuracy is claimed — T4 signals route to human review |
| 25 | **Signal extraction — LLM** | **Not-implemented (seam only)** | Interface + prompt contract defined ("LLM seam"); no live LLM call in V1. The gazetteer extractor (#23) is the live extractor |
| 26 | Signal entity resolution + dedupe | Implemented | Name/address match + PostGIS proximity; fingerprint dedupe (±1 day, same venue) |
| 27 | Signal confidence scoring + routing (≥0.85 auto / 0.60–0.85 review / <0.60 discard) | Implemented | Thresholds per `ARCHITECTURE.md §5`; auto-published Signals are labelled Unverified |
| 28 | **Real social-media APIs / scraping (Instagram etc.)** | **Mock (adapter-ready)** | **No live social API integration and no live social scraping.** Social sources exist only as mock fixtures / T1-style adapter stubs; anything social must enter via T1 (official API + terms), T2 (authorised), or T4 (dancer-submitted screenshot) |
| 29 | Source Registry + takedown workflow | Implemented | Registry CRUD, robots status, 72h SLA timers (`COMPLIANCE.md §§3–4`) |
| 30 | Admin: moderation / signal / dispute queues | Implemented | Per `ADMIN_RUNBOOK.md`; audit-logged actions |
| 31 | Android app (single APK, all roles) | Implemented (rebuilt 2026-12-05) | Kotlin + Jetpack Compose, Hilt + Room + Retrofit + WorkManager; role switching in-app; Demo mode offline by default, Live API mode toggle; debug APK 16.2 MiB / release APK 11.2 MiB / AAB 10.9 MiB, 24/24 unit tests (see §3) |
| 32 | iOS / web client | Not-implemented | Non-goal for V1 |
| 33 | Docker Compose local dev stack | Implemented | db (PostGIS) + redis + backend (+ optional mocks) — `DEPLOYMENT.md §1` |
| 34 | Cloud deployment (AWS/GCP) | Not-implemented | Outline only (`DEPLOYMENT.md §§4–5`); no account provisioned |
| 35 | CI (GitHub Actions) | Implemented | `.github/workflows/ci.yml`: backend tests + Android `assembleDebug` |

## 2. Known limitations (plainly stated)

- No real money can be paid, held, or guaranteed through FLUX V1 (#8).
- A dancer with the app closed will not receive a real-time gig push in
  V1 (#17) — gigs appear on next app open / feed refresh.
- Map screens without a Maps key show a placeholder, not a map (#18).
- Signals from screenshots depend on human review because OCR is a test
  implementation (#24); LLM extraction is not running (#25).
- Nothing external is "connected": EuroActs, Pole Position, social
  platforms, maps, FCM, and any payment processor are mock, sandbox, or
  not-implemented as marked above.

## 3. Build & test results

_Android rebuild completed 2026-12-05 (the original Android workstream was
lost before delivery; this section records the rebuild's real results)._

### Test counts

- Backend: `cd backend && npm test` — **16/16 Jest tests passing** (verified
  in the first delivery).
- Android unit tests: `gradle testDebugUnitTest` — **24/24 passing, 0
  failures/errors/skipped**, across 5 suites: ExtractorTest 6 (gazetteer,
  rate/date normalisation, negative-keyword discards incl. "go-go juice",
  review band), FanoutTest 6 (borough matching, auto-expand, 8/45-min
  acceptance windows, channels, haversine), EscrowTest 6 (state machine,
  webhook idempotency, <24h venue-cancel fee, +2h auto-release, no-show
  reliability), DedupeTest 4 (24h content-hash window, cluster key, expiry
  rules), FederationTest 2 (EuroActs JSON + Pole Position CSV parsers).
- Android instrumented/Compose UI tests: a minimal smoke test
  (`FluxSmokeTest`, added 2026-12-05) was **built but never executed** —
  `connectedDebugAndroidTest` failed with "No connected devices!" when
  the emulator process crashed mid-build. **Not run; not claimed.** See
  §3 addendum below and `~/workspace/flux/emulator-tests/`.

### APK size

| Artifact | File | Size |
|---|---|---|
| Debug APK | `FluxApp-1.0.0-debug.apk` | 17,010,258 bytes (16.2 MiB) |
| Release APK | `FluxApp-1.0.0-release.apk` | 11,763,102 bytes (11.2 MiB) |
| Release AAB | `FluxApp-1.0.0-release.aab` | 11,449,902 bytes (10.9 MiB) |

- aapt badging (both APKs): package `com.flux.nyc`, versionCode 1,
  versionName `1.0.0`, minSdk 26, targetSdk 34, label `FLUX`.
- apksigner: debug APK verifies (Android Debug cert); release APK verifies
  with the **FLUX dev keystore** (`CN=FLUX Dev, O=FLUX, C=US`, created for
  this build in `~/workspace/tools/keystore/flux-dev.jks`, dev-only —
  **re-sign with a production keystore before Play**). AAB: `jarsigner
  -verify` → "jar verified" with the same dev cert.
- Permissions (manifest): INTERNET, ACCESS_NETWORK_STATE,
  ACCESS_COARSE_LOCATION, POST_NOTIFICATIONS, VIBRATE, plus
  library-added WAKE_LOCK / RECEIVE_BOOT_COMPLETED / FOREGROUND_SERVICE
  (WorkManager) and the app-scoped DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION.
- Build environment note: the egress proxy's TLS CA had rotated; the current
  CA was imported into the toolchain JDK's cacerts before downloads would
  verify. Build used the locally installed Gradle 8.7 binary (the wrapper
  distribution download hit the same CA issue first).

### Manual verification log

- _Superseded by the 2026-12-05 emulator addendum below (an emulator was
  set up after this section was written)._

### Addendum 2026-12-05 — Emulator test session (software emulation, no KVM)

Full report: `~/workspace/flux/emulator-tests/EMULATOR_TEST_REPORT.md`
(screenshots, UI dumps, logcat excerpts in the same folder).

- **Environment:** Android Emulator 37.3.10, API 34 x86_64 images
  (google_apis r14 and default/AOSP r4), QEMU **TCG software emulation**
  (`ANDROID_I_WANT_MY_TCG=yes`; the host has **no `/dev/kvm`** and
  ~1.5 shared CPUs / 7.7 GB RAM). Cold boot to `sys.boot_completed=1`:
  **≈ 17 min** (default image) and **≈ 40 min** (google_apis image).
- **Install: PASS (after retries).** Streamed `adb install` and early
  `pm install` attempts failed because the platform Watchdog repeatedly
  killed `system_server` (main thread blocked 100–123 s under TCG).
  After `device_config put activity_manager watchdog_timeout_millis
  1800000` + `pm.dexopt.install=verify`, **`pm install` returned
  `Success` (rc=0, 51 s)** for the packet debug APK.
- **Launch: PASS.** App launched (monkey), process stayed alive ~50 min.
  **No application-code crash observed**; the only `FATAL EXCEPTION`
  for `com.flux.nyc` was a `DeadSystemException` when `system_server`
  itself was watchdog-killed.
- **Flows verified on-device:** onboarding **role-selection screen**
  (screenshot + UI hierarchy dump) and the **OTP sign-in screen**
  ("Sign in — phone or email OTP (sandbox)", "Phone or email",
  "Send code") — both render exactly as designed.
- **Flows NOT verified:** OTP completion and everything behind it
  (Now feed, Venues/Map/Safety/Community/Profile tabs, Venue/Admin role
  switch, Signal Scout submissions) — blocked by the emulator's ANR
  dialog loop and two QEMU process deaths, **not** by any observed app
  defect. The instrumented smoke test was built but never executed
  (emulator crashed during the Gradle run). **A KVM-enabled host or a
  physical device is still required for a full on-device flow pass
  before any launch claim.**

### Addendum 2026-12-05 — v1.0.1 text-contrast fix

- **Defect (found in the emulator session above):** on the onboarding
  role-selection and OTP screenshots (02/03), body and heading text
  rendered near-black on the dark background, effectively unreadable.
- **Root cause:** `FluxTheme` applied `MaterialTheme` with a dark
  `darkColorScheme`, but Material 3's `MaterialTheme` does **not** set
  `LocalContentColor` — only `Surface` does. Screens built as bare
  `Text` inside a plain `Column`/`LazyColumn` with no `Surface` and no
  background modifier therefore fell back to the default (near-black)
  content color. The scheme was also incomplete (no explicit
  `onPrimary`, `surfaceVariant`/`onSurfaceVariant`, `onSecondary`, etc.).
  The defect was app-wide, not onboarding-specific.
- **Fix (systemic, in `ui/ScreensA.kt` `FluxTheme`):**
  1. Content is now wrapped in a root `Surface`
     (`color = colorScheme.background`, `contentColor = onBackground`,
     `fillMaxSize`), so `LocalContentColor` is correct on every screen.
  2. The dark scheme was completed with explicit high-contrast roles:
     body text `onBackground`/`onSurface` = `#F5F5F7`,
     `surfaceVariant` = `#26262F` with `onSurfaceVariant` = `#C8C8D0`,
     plus explicit primary/secondary/tertiary containers, error,
     inverse and outline roles.
  3. Small pink text: `FluxPink` `#E91E63` measures only 4.51:1 on the
     background and 4.10:1 on the surface (below WCAG AA 4.5:1 for body
     text), so small/body pink text and pink chip labels now use
     `FluxPinkLight` `#F48FB1`. `FluxPink` is retained for containers,
     borders, large display text and graphics. Amber `#FFCC80` notes
     were already fine on dark (13.26:1) and are unchanged; the white
     signature pad with black ink is intentional and unchanged.
- **Computed contrast ratios (WCAG relative-luminance formula):**
  - Body text `#F5F5F7` on background `#0B0B12`: **18.01:1**; on surface
    `#17171F`: **16.36:1**.
  - Secondary text `#C8C8D0` on background: **11.79:1**; on surface:
    **10.71:1**; on surfaceVariant `#26262F`: **9.02:1**.
  - Button label on primary: black on `#E91E63` = **4.83:1**, chosen
    over white on `#E91E63` = 4.35:1; `onPrimary` is therefore black.
  - `FluxPinkLight` `#F48FB1` on background: **8.79:1**; on surface:
    **7.98:1**; as chip text on its own 18% tint over surface: **5.72:1**
    (was 3.54:1 for `FluxPink`).
- **Version:** versionCode 2, versionName `1.0.1`. No other app
  behavior changed; backend untouched.
- **Tests:** Android unit tests `gradle testDebugUnitTest` — **24/24
  passing, 0 failures/errors** (read from the test XMLs: ExtractorTest
  6, FanoutTest 6, EscrowTest 6, DedupeTest 4, FederationTest 2).
  Backend remains 16/16 Jest (unchanged in this release).
- **Artifacts (packet `apps/`, signed with the same FLUX dev keystore
  as 1.0.0 — `CN=FLUX Dev`, cert SHA-256
  `C2:99:45:24:D4:4D:A2:85:18:80:DC:5A:33:9D:99:3D:FF:65:38:B6:8B:71:A4:7F:47:D5:D6:DE:B0:5A:CE:05`
  — so 1.0.1 upgrades 1.0.0 in place; dev-only, re-sign before Play):**

  | Artifact | File | Size | SHA-256 |
  |---|---|---|---|
  | Debug APK | `FluxApp-1.0.1-debug.apk` | 17,010,262 bytes (16.2 MiB) | `779bcb35f194624e3f76cc9933b2dec25e259dd1bbffedd5d4b735d3b76cfd22` |
  | Release APK | `FluxApp-1.0.1-release.apk` | 11,763,106 bytes (11.2 MiB) | `f94658313ba40cd2b1c1384a6f2ce08474b6a0908e8b998801aaf3110de67e53` |
  | Release AAB | `FluxApp-1.0.1-release.aab` | 11,451,631 bytes (10.9 MiB) | `94958a77cd09b35ce0927b48474dfe7b10d0ac2dc55d980d3ad6b496e838d7df` |

  - aapt2 badging (both APKs): package `com.flux.nyc`, versionCode 2,
    versionName `1.0.1`, minSdk 26, targetSdk 34. apksigner: both APKs
    verify; AAB `jarsigner -verify` → "jar verified". Permissions
    unchanged from 1.0.0.
  - Row #31's 1.0.0 sizes/test note is superseded by this addendum for
    the Android artifacts.
- **On-device re-verification of the fix is still PENDING.** The
  emulator host has no KVM and TCG runs take hours, so no emulator
  re-run was attempted for 1.0.1. The fix is verified at source/theme
  level and by the computed ratios above; a screenshot confirmation on
  a KVM host or physical device is still required before claiming the
  defect is visually confirmed fixed.

---

## Addendum — v1.1.0 (2026-12-06): real venue database + real RSS ingestion

Supersedes the fictional seed venues and the "RSS formats against mocks"
framing in earlier sections.

- **Venue database (real, researched):** `data/venues.json` — **82 venues**,
  every one verified 2026-12-06 against at least one fetched public source
  evidencing go-go / burlesque / cabaret / dancer-booked dance-night
  programming. By borough: Manhattan 47 · Brooklyn 22 · Queens 8 · Bronx 4 ·
  Staten Island 1. By category (multi-tag): dance-night 44 · burlesque 32 ·
  queer-nightlife 31 · cabaret 27 · go-go 18. Status: 67 active · 9 closed
  (historical) · 6 unknown. Confidence: 48 high · 34 medium (reasons in each
  record's notes; see `data/VENUE_DATABASE.md`). **This is the evidenced
  core, NOT all ~25,800 NYC nightlife establishments.** Backend seed now
  loads this file (fictional Neon Room / Club Mirage / etc. removed); demo
  gigs re-pointed at Industry Bar, House of Yes, Icon Astoria, Sin City
  Cabaret. Venue API gained `?borough=&category=&status=&q=` filters and
  `GET /venues/categories`; each venue exposes categories + evidence_count +
  an evidence summary. Android bundles the same `venues.json` as an asset
  (single source of truth), loads it via `VenueDb`, and the Venues screen
  filters by borough / category / status; venue detail shows categories,
  status, address and the "Known for" evidence summary with source name.
  Directory facts are real; gigs, rates, reviews and scores remain labelled
  demo data, and real venues show safety "not yet rated" / rates "Not yet
  reported" rather than invented numbers.
- **RSS ingestion (real):** backend RSS 2.0 + Atom parser
  (`src/ingestion/rss_parser.js`, no new dependencies) and poller
  (`src/ingestion/rss.js`): 15-min default interval, conditional GET
  (ETag/Last-Modified, 304 = no-op), User-Agent `FLUX/1.1 (+https://flux.nyc/bot)`,
  per-feed error isolation, items → existing extraction/entity/classifier
  pipeline, Signals tagged `source_type:"rss"` with feed name + item link.
  Feed registry (`src/sources/feeds.js`, 18 entries) — **verified by live
  fetch 2026-12-06**:

  | Feed | Status | HTTP | Items | Last item |
  |---|---|---|---|---|
  | BrooklynVegan | active | 200 | 15 | 2026-11-27 |
  | stupidDOPE | active | 200 | 20 | 2026-12-06 |
  | Gothamist | active | 200 | 40 | 2026-12-06 |
  | Eater NY (Atom) | active | 200 | 10 | 2026-12-04 |
  | Secret NYC | active | 200 | 10 | 2026-12-06 |
  | Brooklyn Magazine | active | 200 | 10 | 2026-12-04 |
  | Bushwick Daily | active | 200 | 36 | 2026-12-05 |
  | Greenpointers | active | 200 | 10 | 2026-12-04 |
  | amNewYork | active | 200 | 10 | 2026-12-06 |
  | The Village Voice | active | 200 | 10 | 2026-12-05 |
  | EDM Maniac | active | 200 | 10 | 2026-12-03 |
  | Dancing Astronaut | active | 200 | 10 | 2026-12-03 |
  | NY Nightlife | active (low-yield, stale) | 200 | 3 | 2026-10-18 |
  | House of Yes /feed/ | candidate | 404 HTML | 0 | — failed check recorded |
  | Time Out New York /rss | candidate | 404 HTML | 0 | — failed check recorded |
  | Knockdown Center /feed | candidate | 429 | 0 | — rate-limited/bot check |
  | Guest of a Guest /rss | candidate | 503 empty | 0 | — failed check recorded |
  | Paper Magazine /feed.rss | candidate | 404 HTML | 0 | — failed check recorded |

- **Live poll run (2026-12-06T16:31:53Z, `data/rss_live_run.json`):**
  13 feeds polled, **194 items fetched, 0 published, 0 to review,
  194 discarded** — a full-text scan confirmed none of the 194 items
  contained dancer-hiring content, so zero is the classifier working
  correctly on general NYC event/news feeds, not a pipeline loss. The
  Android Now feed bundles this run as `assets/rss_snapshot.json` and shows
  an "RSS live feeds" card with the real numbers; RSS-tagged Signal cards
  (source_type labelling in `SignalCard`) appear automatically when a
  polled item classifies as a dancer opportunity.
- **Tests:** Backend Jest **23/23 passing** (16 pre-existing + 7 new RSS:
  parser RSS2/Atom, conditional GET, item→signal flow, error isolation,
  registry invariant; the entity-resolution test was updated from the
  fictional "Neon Room" to the real seeded "Industry Bar" — the only test
  change the seed replacement required). Android unit tests
  **27/27 passing** (24 pre-existing + 3 new VenueDbTest: parse, category/
  borough/status filter, snapshot parse).
- **Version:** versionCode 3, versionName `1.1.0`. Artifacts signed with
  the same FLUX dev keystore as 1.0.x (`CN=FLUX Dev`; upgrades in place;
  dev-only, re-sign before Play):

  | Artifact | File | Size | SHA-256 |
  |---|---|---|---|
  | Debug APK | `FluxApp-1.1.0-debug.apk` | 17,039,264 bytes (16.2 MiB) | `2b62bdd3335d4c87fd019cb1105349c91bd5f406226983ad2fe2c2ddaf914568` |
  | Release APK | `FluxApp-1.1.0-release.apk` | 11,789,744 bytes (11.2 MiB) | `23ffd039e02f99bb803c06b40a39353a7e76e6fa515fabcbf91f441fe5273ee4` |
  | Release AAB | `FluxApp-1.1.0-release.aab` | 11,468,150 bytes (10.9 MiB) | `62de79f49e2798aa9c99bde0ded8a2fb402bfc7eebbbf9260d26e262acb19620` |

  aapt2 badging (both APKs): `com.flux.nyc`, versionCode 3, `1.1.0`,
  minSdk 26, targetSdk 34. apksigner verify passes on both APKs; AAB
  `jarsigner -verify` → "jar verified". APK assets include
  `assets/venues.json` (69,655 B) and `assets/rss_snapshot.json`.
  Backend zip `flux-backend-1.1.0.zip` (195,657 B, SHA-256
  `f39604ae98934d1f14d7e5db53388d21365fcb8c3c9f657709c3e2560e4582bc`)
  now includes `data/venues.json`, `data/rss_live_run.json` and
  `data/rss_snapshot.json` alongside the backend source.
- **Build note:** the egress proxy CA rotated again during this build and
  broke JVM TLS (Gradle plugin resolution PKIX failure); the current CA
  (SHA-256 `7A:23:50:E9…F0:61:56`) was extracted via `openssl s_client
  -proxy` and imported into the toolchain JDK cacerts as
  `hatch-egress-2026-12-06`, after which downloads and builds succeeded.
- **Still pending:** on-device confirmation (no KVM on this host; not
  attempted, as established). Live API mode remains compile-verified only.
  The 5 candidate feeds are NOT polled. Poller ETag/seen-guid state is
  in-memory per process (pipeline dedupe absorbs re-fetches after restart).

---

## Addendum — v1.2.0 (2026-12-06): expansion path executed + streamline/optimization

**Venue database expansion (the v1.1.0 expansion path, followed step by step):**
- **Bulk universe:** SLA "Current Liquor Authority Active Licenses" (data.ny.gov Socrata `9s3h-dpkz`, catalog-verified; legacy id `9s8c-vfqj` is dead). 24,684 license records → **22,835 deduplicated NYC establishments** (1,849 collapsed): Manhattan 8,764 · Brooklyn 6,147 · Queens 4,939 · Bronx 2,194 · Staten Island 791. Top types: Restaurant 8,113 · Grocery 6,408 · Food & Beverage 3,044 · Liquor Store 1,468 · Additional Bar 932 · Cabaret 35 · Night Club 2. Full data `data/universe.csv.gz` (715,931 B gz; CSV 3,927,074 B; sha256 `6068d939f4772cbabae5ad1c5e3dc0fea1cf5803ab45e9da51b21bf8306e8331`), regeneration `backend/scripts/build_universe.js`. **22,835 SLA establishments ≠ ~25,800 external nightlife estimate ≠ dancer venues** — see `data/research/universe_report.json` for the gap analysis.
- **Join:** 66/82 v1.1.0 venues matched the universe (35 exact-name, 31 address) and gained `sla_license_type/status/expiry` fields; recomputed on the expanded DB, **86/108 matched**. Unmatched: mostly closed venues (no active license) and DBA variants.
- **Candidates:** 14,125 scored in-data (`data/candidates.json` + full pool in `research/`); 40-row focused shortlist verified against fetched sources → **11 promoted, 21 rejected, 8 not checked**. An SLA Cabaret license alone never promotes (theatres/steakhouse/rink/caterers rejected on evidence).
- **Gap hunts:** Bronx **+2**, Queens **+12**, Staten Island **+2** (16 finds, all with fetched sources; 10 leads left unverified, listed in `research/gap_hunt.json`).
- **Enrichment (34 medium records):** **14 upgraded, 3 downgraded, 5 retired, 12 unchanged** (`research/enrichment.json`).
- **Net: 82 → 108 venues** (Manhattan 51 · Brooklyn 24 · Queens 24 · Bronx 6 · Staten Island 3; go-go 23 · burlesque 37 · cabaret 33 · dance-night 61 · queer-nightlife 36; 96 active · 11 closed · 1 unknown; 82 high · 26 medium confidence; 135 evidence items; every record still carries ≥1 fetched-source evidence item — enforced by a Jest test).

**Streamline / optimization (measured):**
- **Release APK 11,789,744 B (1.1.0) → 1,541,738 B (1.2.0), −87%**: R8 minify + resource shrinking enabled (was off), with conservative keep rules for Gson-reflected data classes, Retrofit and Room. AAB 3,691,159 B. *Caveat: the minified release was not runtime-tested (no KVM/emulator); unit tests exercise the debug variant. Debug APK remains the safe evaluation install.*
- **Startup:** `VenueDb.load()` no longer runs synchronously in `Application.onCreate`; load is async on Dispatchers.IO (elapsed-ms timing logged), the ViewModel awaits it and exposes `venuesLoading`, and the Venues screen shows a loading state instead of blocking first paint.
- **Venues UX:** debounced (300 ms) search over name/neighborhood/borough/categories (`VenueDb.search`, unit-tested), category chips with live counts, LazyColumn items keyed by venue id, results sorted borough→name, clear empty state; new strings in EN + ES.
- **Map:** new Venues layer pins the full 108-venue DB with per-category colors and the existing grid clustering (bounds widened to cover Staten Island); list is keyed and capped labels keep it readable at DB scale.
- **Backend:** `GET /venues` gains `limit`/`offset` pagination (`{total, limit, offset, venues}` envelope; unpaginated array response unchanged for back-compat) and `Cache-Control: public, max-age=300` on `/venues` + `/venues/categories`. One-command pipeline **`npm run data:refresh`** (rebuild universe → recompute join → regenerate Android assets + RSS snapshot) ran end-to-end successfully for this release.
- **Tests:** Backend Jest **31/31** (23 + 8 new: pagination ×3, cache headers, join consistency ×2, candidate-pool consistency ×2). Android unit tests **29/29** from test XMLs (27 + 2 new VenueDb search/filter-sort tests), 0 failures/errors.

**Version:** versionCode 4, versionName `1.2.0`. aapt2 badging (both APKs): `com.flux.nyc` v4/1.2.0, minSdk 26, targetSdk 34. apksigner verify passes; release signer `CN=FLUX Dev` — the same cert as 1.0.x–1.1.0 (SHA-256 `c2994524…5ace05`), so it upgrades in place; dev-only, re-sign before Play. Both APKs contain `assets/venues.json` with all 108 venues (verified by reading the APK zip). Artifact sizes + hashes are in the packet's `SHA256SUMS.txt` and `PACKET_CONTENTS.md`.

**Still open (frank list):** on-device confirmation of everything (no KVM host — established); R8 release build not runtime-smoke-tested (see caveat above); Live API mode still compile-verified only; RSS yield for dancer gigs still zero on general-publication feeds and no venue-authorized (T2) feed exists yet; 8 focused candidates not checked; 22 venues unmatched in the SLA universe (mostly closed/DBA variants — acceptable, unmatched ≠ unverified); poller state still in-memory per process; Brooklyn explicit go-go evidence still zero in public sources.
