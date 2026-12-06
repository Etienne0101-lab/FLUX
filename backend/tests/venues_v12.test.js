// FLUX v1.2.0 — venue database expansion: pagination, caching, SLA join and
// candidate-pool consistency. Data files are read from ~/workspace/flux/data.
const fs = require('fs');
const path = require('path');
const request = require('supertest');

const DATA = path.join(__dirname, '..', '..', 'data');
const venuesDb = JSON.parse(fs.readFileSync(path.join(DATA, 'venues.json'), 'utf8'));
const join = JSON.parse(fs.readFileSync(path.join(DATA, 'research', 'universe_join.json'), 'utf8'));
const candidates = JSON.parse(fs.readFileSync(path.join(DATA, 'candidates.json'), 'utf8'));

let app; let apiTotal;
beforeAll(async () => {
  const { seed } = require('../src/seed');
  seed();
  app = require('../src/app');
  // Other suites share this in-memory store and may create a venue via the
  // API, so take the API's own total as the baseline for count assertions.
  apiTotal = (await request(app).get('/venues')).body.length;
});

describe('GET /venues pagination (v1.2.0)', () => {
  test('unpaginated still returns the full array (back-compat)', async () => {
    const r = await request(app).get('/venues');
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body)).toBe(true);
    expect(r.body.length).toBe(apiTotal);
    expect(r.body.length).toBeGreaterThanOrEqual(venuesDb.venues.length);
    const ids = new Set(r.body.map(v => v.id));
    for (const v of venuesDb.venues) expect(ids.has(v.id)).toBe(true);
  });
  test('limit/offset returns an envelope with total and a slice', async () => {
    const r = await request(app).get('/venues?limit=10&offset=5');
    expect(r.status).toBe(200);
    expect(r.body.total).toBe(apiTotal);
    expect(r.body.limit).toBe(10);
    expect(r.body.offset).toBe(5);
    expect(r.body.venues.length).toBe(10);
    const all = await request(app).get('/venues');
    expect(r.body.venues[0].id).toBe(all.body[5].id);
  });
  test('pagination composes with borough filter', async () => {
    const allQ = await request(app).get('/venues?borough=Queens');
    const r = await request(app).get('/venues?borough=Queens&limit=3');
    expect(r.body.total).toBe(allQ.body.length);
    expect(r.body.total).toBeGreaterThanOrEqual(venuesDb.venues.filter(v => v.borough === 'Queens').length);
    expect(r.body.venues.length).toBe(3);
    expect(r.body.venues.every(v => v.borough === 'Queens')).toBe(true);
  });
  test('venue endpoints send cache headers', async () => {
    const r = await request(app).get('/venues?limit=1');
    expect(r.headers['cache-control']).toMatch(/max-age=300/);
    const c = await request(app).get('/venues/categories');
    expect(c.headers['cache-control']).toMatch(/max-age=300/);
    expect(c.body.total).toBe(apiTotal);
  });
});

describe('SLA universe join consistency', () => {
  test('every join entry references a real venue and matched venues carry sla_* fields', async () => {
    const ids = new Set(venuesDb.venues.map(v => v.id));
    expect(join.length).toBeGreaterThan(0);
    for (const j of join) expect(ids.has(j.venue_id)).toBe(true);
    const byId = Object.fromEntries(venuesDb.venues.map(v => [v.id, v]));
    const enriched = join.filter(j => byId[j.venue_id].sla_license_type);
    // The v1.2.0 release applied the join to venues.json; all matched records are enriched.
    expect(enriched.length).toBe(join.length);
  });
  test('seeded API exposes sla_license_type on a matched venue', async () => {
    const r = await request(app).get('/venues?q=' + encodeURIComponent(join[0].universe_name.split(' ')[0]));
    expect(r.status).toBe(200);
    const all = await request(app).get('/venues');
    const matched = all.body.find(v => v.id === join[0].venue_id);
    expect(matched.sla_license_type).toBe(join[0].license_type);
  });
});

describe('candidate pool consistency', () => {
  test('top_scored_unverified is sorted by score desc and the focused shortlist has outcomes', () => {
    const scores = candidates.top_scored_unverified.map(c => c.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(candidates.focused_shortlist.length).toBeGreaterThan(0);
    for (const c of candidates.focused_shortlist) expect(typeof c.verification_outcome).toBe('string');
    const promoted = candidates.focused_shortlist.filter(c => c.verification_outcome.startsWith('promoted'));
    expect(promoted.length).toBeGreaterThan(0);
  });
  test('no candidate was promoted into venues.json without evidence', () => {
    for (const v of venuesDb.venues) {
      expect(Array.isArray(v.evidence)).toBe(true);
      expect(v.evidence.length).toBeGreaterThan(0);
      for (const e of v.evidence) expect(e.source_url).toMatch(/^https?:\/\//);
    }
  });
});
