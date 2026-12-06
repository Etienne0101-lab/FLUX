# FLUX 1.2.0 packet

v1.2.0 (versionCode 4) executes the venue-database **expansion path** and
adds a **streamline/optimization pass**. Signed with the same FLUX dev
keystore as 1.0.x–1.1.0, so it upgrades in place.

- `apps/FluxApp-1.2.0-debug.apk` — debug APK (Android Debug cert), installable for evaluation
- `apps/FluxApp-1.2.0-release.apk` — release APK (R8-minified), signed with the FLUX **dev** keystore only — re-sign before Play
- `apps/FluxApp-1.2.0-release.aab` — release AAB, same dev signing — re-sign before Play
- `flux-backend-1.2.0.zip` — backend source (no node_modules) **plus** `data/`: `venues.json` (108 venues), `candidates.json`, `universe.csv.gz` + `universe_summary.json` (SLA bulk universe), `VENUE_DATABASE.md`, `rss_live_run.json`, `rss_snapshot.json`. Express API, RSS poller, sandbox escrow, one-command data pipeline (`npm run data:refresh`), tests (31/31 Jest)
- `docs/` — ARCHITECTURE, ADAPTERS, COMPLIANCE, DEPLOYMENT, ADMIN_RUNBOOK, VALIDATION (honest status matrix + dated 1.2.0 addendum with all expansion numbers, size deltas and the frank still-open list)
- `README.md` — project overview and run instructions
- `SHA256SUMS.txt` — checksums for the artifacts above

**Venue database — 108 real venues** (was 82 in 1.1.0), each with at
least one fetched public source evidencing go-go / burlesque / cabaret /
dance-night programming: Manhattan 51 · Brooklyn 24 · Queens 24 ·
Bronx 6 · Staten Island 3; 96 active · 11 closed · 1 unknown.
Expansion executed per the documented path: SLA license universe
(24,684 records → 22,835 establishments; 86/108 venues license-matched
and enriched), 14,125 scored candidates → 40 verified → 11 promoted,
borough gap hunts (+2 Bronx, +12 Queens, +2 Staten Island), enrichment
of all 34 medium-confidence records (14 upgraded, 3 downgraded,
5 retired, 12 unchanged). This is the evidenced core, **NOT** all
~25,800 NYC nightlife establishments, and the 22,835-establishment SLA
universe is a licensing denominator, not a list of dancer venues — see
`data/VENUE_DATABASE.md` in the backend zip / repo.

**Optimization (measured):** release APK **11,789,744 B → 1,541,738 B
(−87%)** via R8 + resource shrinking; venue-DB loading moved off the
main thread (async, with a loading state); debounced venue search,
category counts, keyed lists, empty states; map gains a full-directory
Venues layer with category colors; backend `GET /venues` gains
pagination + cache headers. Android unit tests 29/29.

**Caveats:** the R8-minified release build was not runtime-tested (no
KVM/emulator on the build host) — the debug APK is the safe evaluation
install; on-device confirmation of all flows remains pending. Escrow is
SANDBOX, Signals are Unverified, RSS yield on general feeds is still
zero dancer gigs (see 1.1.0 notes), no live social/Maps/FCM — see
`docs/VALIDATION.md`.
