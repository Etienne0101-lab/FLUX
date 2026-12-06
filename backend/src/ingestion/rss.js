// RSS/Atom ingestion adapter + poller for FLUX.
// Items are normalized to RawPost and run through the EXISTING pipeline
// (src/ingestion/pipeline.js: extraction -> entity resolution -> classify ->
// dedupe), so RSS signals get exactly the same dedupe/clustering as every
// other source. No parallel path.

const { parseFeed } = require('./rss_parser');
const { ingest } = require('./pipeline');

const USER_AGENT = 'FLUX/1.1 (+https://flux.nyc/bot)';
const DEFAULT_INTERVAL_MS = 15 * 60 * 1000;

function headerGet(headers, name) {
  if (!headers) return null;
  if (typeof headers.get === 'function') return headers.get(name);
  const k = Object.keys(headers).find((x) => x.toLowerCase() === name.toLowerCase());
  return k ? headers[k] : null;
}

// Default HTTP layer: global fetch (Node >= 18). Injectable for tests.
async function defaultHttpGet(url, headers) {
  const res = await fetch(url, { headers, redirect: 'follow' });
  return { status: res.status, headers: res.headers, body: await res.text() };
}

function itemToRawPost(feed, item) {
  const textParts = [item.title, item.description || item.content].filter(Boolean);
  const raw_text = textParts.join('. ').slice(0, 2000);
  return {
    source_type: 'rss',
    source_id: feed.source_id || feed.id,
    feed_id: feed.id,
    feed_name: feed.name,
    item_link: item.link,
    item_guid: item.guid,
    item_title: item.title,
    author: item.author,
    published_at: item.published_at,
    venue_hint: feed.venue_hint || null,
    tier: feed.tier || 'T3',
    raw_text,
  };
}

// Per-feed poller state: conditional-GET validators + seen item keys.
function createFeedState() { return new Map(); }
function stateFor(state, feedId) {
  if (!state.has(feedId)) state.set(feedId, { etag: null, lastModified: null, seen: new Set() });
  return state.get(feedId);
}

async function fetchFeed(feed, { httpGet = defaultHttpGet, state = createFeedState() } = {}) {
  const st = stateFor(state, feed.id);
  const headers = { 'User-Agent': USER_AGENT, Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5' };
  if (st.etag) headers['If-None-Match'] = st.etag;
  if (st.lastModified) headers['If-Modified-Since'] = st.lastModified;
  const res = await httpGet(feed.url, headers);
  if (res.status === 304) return { feed, status: 'not_modified', items: [], new_items: [], http_status: 304 };
  if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status} for ${feed.url}`);
  const etag = headerGet(res.headers, 'etag'); if (etag) st.etag = etag;
  const lm = headerGet(res.headers, 'last-modified'); if (lm) st.lastModified = lm;
  const parsed = parseFeed(res.body);
  const new_items = [];
  for (const item of parsed.items) {
    const key = item.guid || item.link || item.title;
    if (key && st.seen.has(key)) continue;
    if (key) st.seen.add(key);
    new_items.push(item);
  }
  return { feed, status: 'ok', format: parsed.format, channel: parsed.channel, items: parsed.items, new_items, http_status: res.status, content_type: headerGet(res.headers, 'content-type') };
}

async function pollFeed(feed, opts = {}) {
  const fetched = await fetchFeed(feed, opts);
  const out = { feed: feed.name, feed_id: feed.id, status: fetched.status, items: fetched.items.length, new_items: fetched.new_items.length, published: 0, to_review: 0, discarded: 0, duplicates: 0, signals: [] };
  if (fetched.status === 'not_modified') return out;
  for (const item of fetched.new_items) {
    const post = itemToRawPost(feed, item);
    const r = ingest(post, opts.now || new Date());
    if (r.duplicate) { out.duplicates++; continue; }
    const s = r.signal;
    if (s.status === 'published') out.published++;
    else if (s.status === 'pending_review') out.to_review++;
    else out.discarded++;
    out.signals.push(s);
  }
  return out;
}

// One bad feed never kills the run: per-feed try/catch.
async function pollAll(feeds, opts = {}) {
  const state = opts.state || createFeedState();
  const started = new Date();
  const per_feed = []; const errors = [];
  let items_fetched = 0, items_new = 0, published = 0, to_review = 0, discarded = 0, duplicates = 0;
  const example_signals = [];
  for (const feed of feeds) {
    try {
      const r = await pollFeed(feed, { ...opts, state });
      per_feed.push({ feed: r.feed, items: r.items, new_signals: r.published + r.to_review, published: r.published, to_review: r.to_review, discarded: r.discarded, duplicates: r.duplicates, status: r.status });
      items_fetched += r.items; items_new += r.new_items;
      published += r.published; to_review += r.to_review; discarded += r.discarded; duplicates += r.duplicates;
      for (const s of r.signals) {
        if (example_signals.length < 10 && s.status !== 'discarded') {
          example_signals.push({ title: s.raw_text.slice(0, 140), feed: r.feed, venue_matched: s.entity_match ? s.entity_match.match : null, confidence: s.extracted ? s.extracted.confidence : null, status: s.status });
        }
      }
    } catch (e) {
      errors.push({ feed: feed.name, error: String(e && e.message || e) });
      per_feed.push({ feed: feed.name, items: 0, new_signals: 0, status: 'error', error: String(e && e.message || e) });
    }
  }
  return {
    ran_at: started.toISOString(),
    feeds_polled: feeds.length,
    items_fetched, items_new,
    signals_published: published,
    signals_to_review: to_review,
    items_discarded: discarded,
    duplicates, errors, per_feed, example_signals,
    pipeline_stages: { fetched: items_fetched, new_after_seen_dedupe: items_new, duplicates_in_pipeline: duplicates, published, to_review, discarded },
  };
}

function startPoller(feeds, opts = {}) {
  const intervalMs = opts.intervalMs || (process.env.FLUX_RSS_POLL_MS ? +process.env.FLUX_RSS_POLL_MS : DEFAULT_INTERVAL_MS);
  const state = opts.state || createFeedState();
  let running = false;
  const tick = async () => {
    if (running) return null; running = true;
    try { const r = await pollAll(feeds, { ...opts, state }); if (opts.onRun) opts.onRun(r); return r; }
    finally { running = false; }
  };
  if (opts.runImmediately) tick();
  const timer = setInterval(tick, intervalMs);
  if (timer.unref) timer.unref();
  return { stop: () => clearInterval(timer), timer, intervalMs, state, pollOnce: tick };
}

module.exports = { USER_AGENT, DEFAULT_INTERVAL_MS, defaultHttpGet, itemToRawPost, createFeedState, fetchFeed, pollFeed, pollAll, startPoller };
