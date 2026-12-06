# Upload notes — FLUX v1.2.0 packet → GitHub repo

Prepared 2026-12-06 from `FLUX_1.2.0_0_ed2w.apk` (a zip packet, not a
single APK — verified SHA-256s match `SHA256SUMS.txt`).

## Verified before upload

- Packet checksums: all four artifacts in `SHA256SUMS.txt` match
  (`apps/*.apk`, `apps/*.aab`, `flux-backend-1.2.0.zip`).
- Backend tests: **31/31 Jest passing** — verified locally on 2026-12-06
  in the repo layout below (`npm ci && npm test` in `backend/`).
  The packet's backend zip alone does *not* pass as extracted: its
  `src/seed.js` and `tests/venues_v12.test.js` read `data/venues.json`
  from the **repo root** (`../../data/`), not from `backend/data/`.
- Web demo data: `web/venues.json` = 108 venues, `web/rss_snapshot.json`
  = 194 items fetched / 0 Signals published.

## Layout changes vs the packet (deliberate, documented)

1. **Data moved to repo root `data/`** — `backend/data/*` → `data/*`,
   because the backend code expects it there. `web/venues.json` and
   `web/rss_snapshot.json` are copies for the GitHub Pages artifact
   (`web/` is deployed alone); source of truth is `data/venues.json`.
2. **`data/research/universe_join.json` reconstructed** — derived
   deterministically from the `sla_*` fields on the 86 matched records
   in `data/venues.json`. It was not a separate file in the packet, but
   `backend/tests/venues_v12.test.js` reads it. See
   `data/research/README.md`. No new venue/license claims were added.
   Other research files named in `data/VENUE_DATABASE.md`
   (`universe_report.json`, `promotions.json`, `gap_hunt.json`,
   `enrichment.json`, `universe_candidates_raw.json`) were not in the
   packet and are not included.
3. **`backend/data/universe.csv.gz` excluded** — binary, 715,931 B.
   Regenerable with `cd backend && npm run data:refresh`.
   `data/universe_summary.json` is committed instead.
4. **Binaries excluded from git** — see `apps/RELEASE_ASSETS.md`.
   They go to GitHub Release `v1.2.0` as assets.
5. **No `android/` source in the packet** — only built APK/AABs.
   CI therefore runs backend tests + web validation only; the Android
   job is noted as omitted in `.github/workflows/ci.yml`.

## GitHub Pages

`web/` is a static demo (no build step). `.github/workflows/pages.yml`
deploys `web/` via GitHub Actions. Pages must be set to “GitHub Actions”
source in repo Settings → Pages. Live URL after first deploy:
`https://<owner>.github.io/FLUX/`

The Pages site is a demo, not the Android app in a browser — an APK
cannot run on GitHub Pages, and the demo creates no bookings.
