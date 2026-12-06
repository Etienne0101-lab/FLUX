// FLUX — one-command data pipeline (v1.2.0).
//   npm run data:refresh
// Steps:
//   1. Rebuild the SLA bulk universe        (scripts/build_universe.js)
//   2. Re-join venues.json <-> universe     (scripts/join_universe.js)
//      (The sla_* enrichment fields in venues.json are applied from the join
//       by the data steward during a release; the join output is the audit
//       trail. This step recomputes and reports it.)
//   3. Regenerate Android assets from the single source of truth:
//      data/venues.json -> android/FluxApp/app/src/main/assets/venues.json
//      data/rss_live_run.json -> assets/rss_snapshot.json (app format)
//   4. Report counts. Backend seed reads data/venues.json directly at boot,
//      so there is no separate backend snapshot to regenerate.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const BACKEND = path.join(__dirname, '..');
const ROOT = path.join(BACKEND, '..');
const ASSETS = path.join(ROOT, 'android', 'FluxApp', 'app', 'src', 'main', 'assets');

function run(script) {
  console.log(`\n=== ${script} ===`);
  execFileSync(process.execPath, [path.join(BACKEND, 'scripts', script)], { stdio: 'inherit' });
}

run('build_universe.js');
run('join_universe.js');

// Android assets
fs.mkdirSync(ASSETS, { recursive: true });
const venuesRaw = fs.readFileSync(path.join(ROOT, 'data', 'venues.json'), 'utf8');
fs.writeFileSync(path.join(ASSETS, 'venues.json'), venuesRaw);
const venues = JSON.parse(venuesRaw);
console.log(`\nassets/venues.json <- data/venues.json (${venues.venues.length} venues)`);

const runFile = path.join(ROOT, 'data', 'rss_live_run.json');
if (fs.existsSync(runFile)) {
  const r = JSON.parse(fs.readFileSync(runFile, 'utf8'));
  const snap = {
    fetched_at: r.ran_at, feeds_polled: r.feeds_polled, items_fetched: r.items_fetched,
    items_new: r.items_new, signals_published: r.signals_published, signals_to_review: r.signals_to_review,
    items_discarded: r.items_discarded, duplicates: r.duplicates,
    feeds: (r.per_feed || []).map(f => ({ name: f.feed, items: f.items, status: f.status })),
    note: r.note || '',
  };
  fs.writeFileSync(path.join(ASSETS, 'rss_snapshot.json'), JSON.stringify(snap, null, 1));
  console.log(`assets/rss_snapshot.json <- data/rss_live_run.json (${snap.feeds_polled} feeds, ${snap.items_fetched} items)`);
} else {
  console.log('\n(no data/rss_live_run.json — run scripts/poll_rss_once.js first; rss_snapshot left unchanged)');
}
console.log('\nData refresh complete.');
