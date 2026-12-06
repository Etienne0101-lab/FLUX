process.env.NODE_ENV = 'test';
const fs = require('fs');
const path = require('path');
const { parseFeed } = require('../src/ingestion/rss_parser');
const rss = require('../src/ingestion/rss');
const { FEEDS, activeFeeds } = require('../src/sources/feeds');
const { seed } = require('../src/seed');
const { store } = require('../src/store');

const RSS2 = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'rss_rss2.xml'), 'utf8');
const ATOM = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'rss_atom.xml'), 'utf8');
const FEED = { id: 'feed_fixture', name: 'Fixture Nightlife Feed', url: 'https://example.test/feed', tier: 'T3', source_type: 'rss', venue_hint: null };
const NOW = new Date('2026-12-04T12:00:00Z'); // a Friday

beforeAll(() => seed());

describe('rss parser', () => {
  test('RSS 2.0 fields, guid, dates, author, content', () => {
    const p = parseFeed(RSS2);
    expect(p.format).toBe('rss2');
    expect(p.channel.title).toBe('Fixture Nightlife Feed');
    expect(p.items).toHaveLength(2);
    const [a] = p.items;
    expect(a.guid).toBe('fixture-guid-001');
    expect(a.link).toBe('https://example.test/posts/gogo-neon-room');
    expect(a.published_at).toBe('2026-12-04T12:00:00.000Z');
    expect(a.author).toBe('Fixture Editor');
    expect(a.description).toContain('Go-go dancers wanted');
    expect(a.content).toContain('Full post body');
    expect(a.categories).toContain('Nightlife');
  });
  test('Atom fields, link href, id as guid, author name', () => {
    const p = parseFeed(ATOM);
    expect(p.format).toBe('atom');
    expect(p.channel.title).toBe('Fixture Atom Venue Feed');
    expect(p.items).toHaveLength(1);
    const [a] = p.items;
    expect(a.link).toBe('https://venue.example.test/entries/concert');
    expect(a.guid).toBe('tag:venue.example.test,2026:concert-1');
    expect(a.published_at).toBe('2026-12-04T14:00:00.000Z');
    expect(a.updated_at).toBe('2026-12-04T15:00:00.000Z');
    expect(a.author).toBe('Venue Desk');
    expect(a.description).toContain('Three bands');
  });
  test('rejects non-feed XML/HTML', () => { expect(() => parseFeed('<html><body>x</body></html>')).toThrow(); });
});

describe('rss poller', () => {
  test('conditional GET: ETag stored, If-None-Match sent, 304 is no-op success', async () => {
    const state = rss.createFeedState();
    const seenHeaders = [];
    let calls = 0;
    const httpGet = async (url, headers) => {
      calls++; seenHeaders.push(headers);
      if (calls === 1) return { status: 200, headers: { etag: '"v1"', 'content-type': 'application/rss+xml' }, body: RSS2 };
      return { status: 304, headers: {}, body: '' };
    };
    const first = await rss.fetchFeed(FEED, { httpGet, state });
    expect(first.status).toBe('ok');
    expect(first.new_items).toHaveLength(2);
    expect(seenHeaders[0]['User-Agent']).toBe(rss.USER_AGENT);
    const second = await rss.fetchFeed(FEED, { httpGet, state });
    expect(seenHeaders[1]['If-None-Match']).toBe('"v1"');
    expect(second.status).toBe('not_modified');
    expect(second.new_items).toHaveLength(0);
    // seen-guid dedupe: a third 200 with the same body yields no new items
    const thirdHttp = async () => ({ status: 200, headers: { etag: '"v2"' }, body: RSS2 });
    const third = await rss.fetchFeed(FEED, { httpGet: thirdHttp, state });
    expect(third.new_items).toHaveLength(0);
  });

  test('item -> pipeline -> signal: relevant publishes/reviews tagged rss, irrelevant discarded', async () => {
    const httpGet = async () => ({ status: 200, headers: { etag: '"x1"', 'content-type': 'application/rss+xml' }, body: RSS2 });
    const before = store.signals.size;
    const r = await rss.pollFeed(FEED, { httpGet, state: rss.createFeedState(), now: NOW });
    expect(r.items).toBe(2);
    expect(r.published + r.to_review).toBe(1);
    expect(r.discarded).toBe(1);
    const sig = r.signals.find((s) => s.status !== 'discarded');
    expect(sig).toBeTruthy();
    expect(sig.source_type).toBe('rss');
    expect(sig.feed_name).toBe('Fixture Nightlife Feed');
    expect(sig.item_link).toBe('https://example.test/posts/gogo-neon-room');
    expect(sig.label).toBe('Unverified');
    expect(store.signals.size).toBeGreaterThan(before);
  });

  test('per-feed error isolation in pollAll', async () => {
    const bad = { ...FEED, id: 'feed_bad', name: 'Bad Feed', url: 'https://example.test/bad' };
    const httpGet = async (url) => { if (url.includes('bad')) throw new Error('boom'); return { status: 200, headers: {}, body: ATOM }; };
    const atomFeed = { ...FEED, id: 'feed_atom_fixture', name: 'Atom Fixture' };
    const r = await rss.pollAll([bad, atomFeed], { httpGet, now: NOW });
    expect(r.feeds_polled).toBe(2);
    expect(r.errors).toHaveLength(1);
    expect(r.items_fetched).toBe(1);
  });

  test('registry: active feeds all verified, candidates carry failure notes', () => {
    expect(activeFeeds().length).toBeGreaterThanOrEqual(8);
    for (const f of FEEDS) {
      expect(f.verification).toBeTruthy();
      expect(f.verification.checked_at).toBeTruthy();
      if (f.status === 'active') { expect(f.verification.http_status).toBe(200); expect(f.verification.item_count).toBeGreaterThanOrEqual(1); }
      else expect(f.verification.notes).toMatch(/FAILED/);
    }
  });
});
