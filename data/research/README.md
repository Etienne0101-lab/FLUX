# data/research/

`universe_join.json` was **derived** for this repo upload from the
`sla_*` fields already present on the 86 matched records in
`data/venues.json` (`sla_universe_name` + `sla_license_type`).

It was not in the v1.2.0 packet as a separate file, but
`backend/tests/venues_v12.test.js` reads it from `data/research/`,
so the file is reconstructed here — deterministically, with no new
venue/license claims — to make the backend test suite runnable in
the repo layout the code expects (`backend/src/seed.js` also reads
`data/venues.json` from the repo root, not from `backend/data/`).

Original research artefacts mentioned in `data/VENUE_DATABASE.md`
(`research/universe_report.json`, `research/promotions.json`,
`research/gap_hunt.json`, `research/enrichment.json`,
`research/universe_candidates_raw.json`) were not in the packet
and are not included here.
