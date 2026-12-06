// FLUX v1.2.0 — join the evidenced venue DB (data/venues.json) against the
// SLA bulk universe (data/universe.csv.gz, built by build_universe.js).
// Matching: (1) exact normalized name, then (2) street number + zip +
// distinctive street token (catches DBA/legal-name variants).
// Output: data/research/universe_join.json — one entry per matched venue.
// The join result is applied to venues.json by the data steward (sla_* fields);
// this script only computes the join so it stays reproducible and auditable.
// Usage: node scripts/join_universe.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..', '..');
const venues = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'venues.json'), 'utf8')).venues;
const csvText = zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'data', 'universe.csv.gz'))).toString('utf8');

// Minimal RFC4180 CSV parser (quoted fields, embedded commas/newlines).
function parseCsv(text) {
  const rows = []; let row = [], field = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
      else field += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field); field = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
    else if (ch !== '\r') field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const head = rows[0];
  return rows.slice(1).filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const snum = a => { const m = /^\s*(\d+)/.exec(a || ''); return m ? m[1] : ''; };
const GENERIC = new Set(['street', 'avenue', 'ave', 'st', 'broadway', 'blvd', 'boulevard', 'new', 'york', 'ny']);
const streetTokens = a => new Set(((a || '').toLowerCase().match(/[a-z]+/g) || []).filter(t => !GENERIC.has(t)));

const uni = parseCsv(csvText);
const byName = new Map(); const byAddr = new Map();
for (const r of uni) {
  if (!byName.has(norm(r.name))) byName.set(norm(r.name), []);
  byName.get(norm(r.name)).push(r);
  const key = snum(r.address) + '|' + r.zip;
  if (snum(r.address)) { if (!byAddr.has(key)) byAddr.set(key, []); byAddr.get(key).push(r); }
}

const out = []; const unmatched = [];
for (const v of venues) {
  let hit = (byName.get(norm(v.name)) || [])[0]; let method = hit ? 'name' : null;
  if (!hit && v.address) {
    const zipM = /NY (\d{5})/.exec(v.address);
    const cands = byAddr.get(snum(v.address) + '|' + (zipM ? zipM[1] : '')) || [];
    const vt = streetTokens(v.address);
    hit = cands.find(c => [...streetTokens(c.address)].some(t => vt.has(t)));
    if (hit) method = 'address';
  }
  if (hit) out.push({ venue_id: v.id, match_method: method, license_type: hit.license_type, status: hit.status, expiry: hit.expiration_date, universe_name: hit.name, universe_address: hit.address, universe_borough: hit.borough, universe_zip: hit.zip });
  else unmatched.push(v.id);
}

const dest = path.join(ROOT, 'data', 'research', 'universe_join.json');
fs.writeFileSync(dest, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ venues_total: venues.length, matched: out.length, unmatched: unmatched.length, unmatched_ids: unmatched, dest }, null, 2));
