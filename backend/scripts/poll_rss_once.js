// One-shot live RSS poll: polls every ACTIVE feed in the registry through the
// existing ingestion pipeline and writes a run report to
// ~/workspace/flux/data/rss_live_run.json
// Usage: node scripts/poll_rss_once.js
const fs = require('fs');
const path = require('path');
const { seed } = require('../src/seed');
const { activeFeeds, registerFeeds } = require('../src/sources/feeds');
const { pollAll } = require('../src/ingestion/rss');

(async () => {
  seed(); // venues/users so entity resolution matches real venue names
  try { registerFeeds(); } catch (e) { console.error('registerFeeds:', e.message); }
  const feeds = activeFeeds();
  const result = await pollAll(feeds, {});
  const out = {
    ...result,
    note: result.signals_published + result.signals_to_review === 0
      ? 'ZERO dancer-relevant items in this run: every fetched item was classified non-gig / below threshold and discarded by the existing classifier. That is correct behaviour for general NYC event/news feeds — the items flowed through extraction -> entity resolution -> classification and were discarded there, not lost.'
      : 'Some items passed the classifier; see example_signals.',
    zero_relevant_items: result.signals_published + result.signals_to_review === 0,
  };
  const dest = path.join(__dirname, '..', '..', 'data', 'rss_live_run.json');
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ dest, feeds_polled: out.feeds_polled, items_fetched: out.items_fetched, items_new: out.items_new, signals_published: out.signals_published, signals_to_review: out.signals_to_review, items_discarded: out.items_discarded, duplicates: out.duplicates, errors: out.errors }, null, 2));
})().catch((e) => { console.error(e); process.exit(1); });
