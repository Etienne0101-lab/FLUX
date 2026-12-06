# FLUX — Real NYC Venue Database

Built: 2026-12-06 · File: `venues.json` (108 records; v1.2.0 expansion executed 2026-12-06 — see "Expansion path — EXECUTED" below; the v1.1.0 82-record baseline is preserved in `venues.v1.1.0.bak.json`)

> **Honesty note:** This is the *evidenced core* of NYC venues with public evidence of go-go, burlesque, cabaret or dancer-booked dance-night programming. It is **NOT** the full universe of ~25,800 NYC nightlife establishments — only a fraction of those book dancers, and only venues with a fetched public source are included here.

## Method

- Every venue was researched with web search and verified against at least one fetched public source on 2026-12-06. No venue was added from memory alone.
- Each record carries: slug id, name, borough, neighborhood, address (null only where a source did not publicly list one — never guessed), lat/lng with `geo_precision` (`exact` from a listed address, `neighborhood` = centroid), categories, venue type, status (active / closed / unknown, with evidence), at least one evidence item (short claim in our own words, source name + URL, accessed 2026-12-06), publicly listed socials/website only, confidence, and notes.
- Known-closed institutions are included as `closed` and flagged "historical only" — the ask explicitly covered venues that hosted such nights *in the past*.
- Legal posture: public facts only (names, addresses, categories). Evidence claims are short summaries in our own words with source links. No review text or long excerpts were copied.
- Deliberate exclusion: **Red Velvet Burlesque** appears in Bronx/Queens/Brooklyn event listings, but a fetched venue guide establishes it is a touring production that rents rooms (e.g. Harbor NYC Rooftop), not a venue — so it is not a record. Its host rooms would need their own dancer-programming evidence.

## Source types used

| Type | Examples |
|---|---|
| Curated venue guides (fetched in full) | Happy Hour NYC "Best Burlesque Shows NYC: 17 Rooms" (all 17 verified, with addresses/schedules); DejaVu NYC burlesque dinner-show guide |
| LGBTQ+ nightlife guides | GayWater (48 bars), OUT NYC (Hell's Kitchen / Queens guides), Hostelworld, Pride Travelers, FindLucid club guides, Gay Express |
| Venue / event pages | Coney Island USA events, DoNYC Wasabassco archive, Eventbrite listings, venue's own site (Hardware, Green Room 42) |
| Social / flyer evidence | Instagram go-go event flyers (Boxers "Cock Fight", Hush "COMMANDO" go-go squad), Boxers HK event listing |
| Directories (medium confidence only) | LocalityBiz cabaret directory (sole source for Bronx/Staten Island gentlemen's cabarets), BestInHood cabaret list |
| Reference / news | Wikipedia (McKittrick Hotel closure), Brokelyn (Galapagos closure/move) |

## Coverage — borough × category (venue counts per category; venues can carry several)

| Borough | Venues | go-go | burlesque | dance-night | cabaret | queer-nightlife |
|---|---:|---:|---:|---:|---:|---:|
| Manhattan | 51 | 16 | 18 | 25 | 23 | 15 |
| Brooklyn | 24 | 0 | 15 | 12 | 4 | 10 |
| Queens | 24 | 4 | 3 | 19 | 2 | 9 |
| Bronx | 6 | 2 | 1 | 3 | 2 | 2 |
| Staten Island | 3 | 1 | 0 | 2 | 2 | 0 |
| **Total** | **108** | **23** | **37** | **61** | **33** | **36** |

Status: **96 active · 11 closed · 1 unknown**. Confidence: **82 high · 26 medium** (v1.2.0 enrichment upgraded or retired most v1.1.0 mediums; reasons per-record in `notes`). Records carry 135 evidence items in total; 88 pins are address-exact, 20 neighborhood-level. **86 of 108 records matched the SLA license universe** and carry `sla_license_type` / `sla_status` / `sla_expiry` enrichment fields.

## Coverage limits (honest)

*(This section describes the v1.1.0 baseline. v1.2.0 narrowed several of these gaps — Queens burlesque, Bronx/Staten Island counts, medium-confidence backlog — see "Expansion path — EXECUTED" for what changed and what did not. Brooklyn explicit go-go evidence is still zero.)*

- **Staten Island (1) and Bronx (4) are thin.** The burlesque/cabaret-revue and queer go-go scenes are overwhelmingly Manhattan/Brooklyn in public sources. For the Bronx and Staten Island the only evidenced dancer venues found were gentlemen's-cabaret directory listings (Sin City, J.R's — Bronx; Ten's — Staten Island) plus Bronx Latin dance clubs (Salsa Con Fuego, Club Patron). No evidenced burlesque revue, queer go-go bar, or cabaret theater was found for Staten Island despite searching; we did not invent one.
- **Queens (8) has no evidenced burlesque/cabaret record.** Its evidenced scene is queer bars/clubs in Astoria and Jackson Heights (Icon and Hombres with explicit go-go evidence; the rest dance/drag) plus Ridgewood/Maspeth dance clubs (Nowadays, BASEMENT).
- **Brooklyn go-go = 0 as a named category.** Brooklyn evidence is burlesque- and dance-night-led; no fetched source explicitly evidences booked go-go dancers at a Brooklyn venue in this pass.
- **Medium-confidence records (34)** fall into four buckets: (1) directory-only evidence (Bronx/SI cabarets, Vivid); (2) historical-only programming where a current booking could not be confirmed (City Winery/Wasabassco, Union Hall, Parkside, Hotel Chantelle/Room 69); (3) a source that itself flags inconsistency (Grace and Ruby's address listings, Posh→FLEX transition, Lucky Cheng's repeated moves); (4) dance/drag evidence without a named go-go/dancer program (Friend's Tavern, Albatross, Kween).
- **Social handles:** most fetched sources did not publish handles, so `socials` is empty for most records rather than filled from memory. This is a known enrichment gap, not missing venues.
- **Geocoding:** coordinates are from source-listed addresses where available; `neighborhood` precision marks centroid-level pins (9 records).

## Known-closed / historical share

15 of 82 records (18%) are historical in whole or part: 9 `closed` (McKittrick Hotel, Galapagos Art Space, Therapy, Splash, Our Wicked Lady, The Way Station, Bizarre Bushwick, Metropolitan Room, Highline Ballroom) plus `unknown`/active records whose *burlesque* evidence is historical only (City Winery, Union Hall, Parkside Lounge, Hotel Chantelle, Branded Saloon). These are flagged "historical only" in `notes` so the app can exclude them from live gig matching while keeping them for scene history.

## Expansion path — EXECUTED in v1.2.0 (2026-12-06)

The path proposed in v1.1.0 was followed step by step. Results:

1. **Bulk universe — DONE.** SLA "Current Liquor Authority Active Licenses" (data.ny.gov Socrata dataset `9s3h-dpkz`, verified via the Socrata catalog; the older remembered id `9s8c-vfqj` is superseded and returns nothing). Retrieved 2026-12-06: **24,684 license records → 22,835 deduplicated NYC establishments** (1,849 records collapsed), by borough: Manhattan 8,764 · Brooklyn 6,147 · Queens 4,939 · Bronx 2,194 · Staten Island 791. Full data: `universe.csv.gz` (715,931 B gz; sha256 in `universe_summary.json`); regeneration: `backend/scripts/build_universe.js`. **Denominator honesty:** 22,835 SLA establishments ≠ the ~25,800 external nightlife estimate ≠ dancer venues — the SLA set includes restaurants, groceries, liquor stores, wholesalers and vessels, and misses unlicensed or parent-licensed rooms. Details in `research/universe_report.json`.
2. **Filter + promote — DONE.** Join: **66 of the original 82 venues matched the SLA universe** (35 by exact name, 31 by address) and gained `sla_*` enrichment; recomputed against the expanded 108-record DB the join matches **86/108**. Unmatched records are mostly closed venues (no active license — expected) and DBA/legal-name variants. Candidate generation scored 14,125 establishments in-data (license class + name keywords + zip density; full pool in `research/universe_candidates_raw.json`, curated list in `candidates.json`). A 40-row focused shortlist (Cabaret/Night Club licenses + gentlemen/strip/burlesque/cabaret name signals) was verified against fetched sources: **11 promoted, 21 rejected, 8 not checked** (`research/promotions.json`). Rejections are instructive: an SLA "Cabaret" license is held by Broadway theatres, ballrooms, a steakhouse ("Strip House"), a skating rink and caterers — the license earns a look, never a listing. Promoted: Headquarters, Sapphire 60, Spearmint Rhino, NYC Gentlemen's Club, Vanity (gentlemen's clubs); Le Poisson Rouge (burlesque festival host); Kiss Lounge, Melrose Ballroom, Knockdown Center, Superior Ingredients (74 Wythe), The Brooklyn Monarch (dance-night).
3. **Borough gap hunts — DONE.** Yield: **Bronx +2** (Solera — the borough's only gay nightclub, opened 2026; BAAD! with Black-burlesque festival programming), **Queens +12** (the Ridgewood/Maspeth club cluster — H0L0, The Deep End, Mansions, Knockdown Center — plus Q.E.D. Astoria and Culture Lab LIC with burlesque evidence, Code Astoria, Amazura, Ritmos 60, Sanger Hall, and 2 closed records: Club Evolution, La Boom), **Staten Island +2** (Z Two drag-dinner venue, Boulevard Lounge). 10 further leads stayed unverified and are listed as such in `research/gap_hunt.json`. Queens' "no burlesque" gap is now closed (3 records); Brooklyn explicit go-go remains 0 — still no fetched source evidences it.
4. **Enrichment — DONE.** All 34 v1.1.0 medium-confidence records re-checked against venue-owned sites/pages: **14 upgraded to high, 3 downgraded, 5 retired to closed with evidence, 12 unchanged** (no firmer fetched source; each entry in `research/enrichment.json` lists what was checked). Corrections captured in record notes: City Winery's move to Pier 57, Salsa Con Fuego's address discrepancy, ANIMAL's previously missing address (from its own site). Only one social handle was firmly published on a venue's own site (ANIMAL, @animal.nyc) — handles remain sparse because sources don't publish them, not from lack of looking.
5. **Freshness:** re-verify active status quarterly; NYC churn is high (v1.2.0's single enrichment pass surfaced 5 more closures). The one-command pipeline `npm run data:refresh` (backend) rebuilds the universe, recomputes the join, and regenerates the Android assets + RSS snapshot from this file — future updates are a command, not hand edits.

**Net v1.2.0 result: 82 → 108 venues** (Manhattan 47→51, Brooklyn 22→24, Queens 8→24, Bronx 4→6, Staten Island 1→3), with the evidenced-core honesty note unchanged: this is still not the ~25,800-establishment universe, and the universe is still not a list of dancer venues.
