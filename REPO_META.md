# FLUX — repo metadata to set on GitHub

Fill in `<owner>` after the repo is created / found. These are the values
to populate in Settings → General (About) and Settings → Pages.

## Repository

- **Name:** `FLUX`
- **Visibility:** Public (recommended for GitHub Pages on a free account;
  confirm before making the packet public — it contains real venue data
  and demo gigs, no secrets, no production keystore)
- **Default branch:** `main`
- **Description (About):**
  > FLUX — mobile-first gig marketplace for independent go-go dancers in New York City: borough-geofenced gigs, sandbox escrow, safety check-ins, portable reputation, and labelled Unverified external Signals. Android v1.2.0 + Node backend + 108-venue NYC directory.
- **Website (About):** `https://<owner>.github.io/FLUX/`
- **Topics:**
  `android`, `kotlin`, `jetpack-compose`, `gig-economy`, `nightlife`,
  `new-york-city`, `go-go`, `escrow`, `safety`, `websocket`, `postgis`,
  `express`, `rss`, `openapi`

## GitHub Pages

- **Source:** GitHub Actions (`.github/workflows/pages.yml`), deploying
  `web/` — do not use “Deploy from a branch” with the repo root, or the
  Pages site will serve the README instead of the web demo.
- **Live URL (after first Pages deploy):** `https://<owner>.github.io/FLUX/`
- **What the Pages site is:** a static web demo (`web/index.html`) —
  role switcher, 4 demo gigs, searchable 108-venue directory, RSS live-run
  card, safety/escrow explainer, and download links to Release v1.2.0
  assets. It is **not** the Android APK running in a browser (an APK
  cannot run on GitHub Pages), and it creates no bookings — it is demo-only.
- **First-run check:** open the Pages URL, confirm the venue count reads
  108, search “House of Yes”, and confirm the RSS card reads
  “13 feeds · 194 items · 0 Signals published”.

## Release

- **Tag:** `v1.2.0`
- **Title:** `FLUX v1.2.0 — 108-venue directory + streamlined release`
- **Assets (upload from the original packet, verify SHA-256 first):**
  `apps/FluxApp-1.2.0-debug.apk`, `apps/FluxApp-1.2.0-release.apk`,
  `apps/FluxApp-1.2.0-release.aab` — see `apps/RELEASE_ASSETS.md`.
- **Release notes:** use `PACKET_CONTENTS.md` + the v1.2.0 addendum in
  `docs/VALIDATION.md`, including the caveats (release build not
  runtime-tested, escrow sandbox, Signals Unverified, no live social/Maps/FCM).

## What is NOT in this upload (honest gaps)

- No `android/` source tree — the packet contains built binaries only.
  The CI workflow therefore runs backend tests + web validation only;
  the Android job is commented out until `android/` is added.
- `backend/data/universe.csv.gz` (715,931 B, binary) was **not** committed
  via the snapshot path — it is regenerable with
  `cd backend && npm run data:refresh` (`scripts/build_universe.js`).
  `backend/data/universe_summary.json` is committed in its place.
- No secrets, no `.env`, no keystore are committed (see `.gitignore`).
- `data/` lives at the repo root (not `backend/data/`), because
  `backend/src/seed.js` and the tests read `../../data/venues.json`.
  `data/research/universe_join.json` was reconstructed from the
  `sla_*` fields in `venues.json` — see `UPLOAD_NOTES.md` and
  `data/research/README.md`. Backend tests verified 31/31 locally
  in this layout on 2026-12-06.
