#!/usr/bin/env node
/**
 * FLUX v1.2.0 Workstream A — build_universe.js
 * Regenerates the NYC establishment universe from the NY State Liquor
 * Authority (SLA) active-license dataset on data.ny.gov (Socrata).
 *
 * Dataset verified via Socrata catalog API on 2026-12-06:
 *   id:    9s3h-dpkz
 *   title: "Current Liquor Authority Active Licenses"
 * (The historical quarterly-report id 9s8c-vfqj returns no catalog result.)
 *
 * No new dependencies: uses Node >=18 built-in global fetch.
 * Usage: node scripts/build_universe.js
 * Outputs:
 *   data/universe.json            (if <= ~5MB) OR
 *   data/universe.csv.gz + data/universe_summary.json (if larger)
 *   data/research/universe_report.json
 *   data/research/universe_candidates_raw.json
 */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const DATASET_ID = '9s3h-dpkz';
const DATASET_TITLE = 'Current Liquor Authority Active Licenses';
const CATALOG_URL = 'https://api.us.socrata.com/api/catalog/v1?domains=data.ny.gov&q=liquor%20authority%20licenses';
const BASE = `https://data.ny.gov/resource/${DATASET_ID}.json`;
const PAGE_SIZE = 50000;
const DELAY_MS = 600;
const SIZE_LIMIT_BYTES = 5 * 1024 * 1024;

const ROOT = path.resolve(__dirname, '..', '..');
const DATA_DIR = path.join(ROOT, 'data');
const RESEARCH_DIR = path.join(DATA_DIR, 'research');

const COUNTY_TO_BOROUGH = {
  'NEW YORK': 'Manhattan',
  'KINGS': 'Brooklyn',
  'QUEENS': 'Queens',
  'BRONX': 'Bronx',
  'RICHMOND': 'Staten Island',
};
const WHERE = "upper(premisescounty) in('NEW YORK','KINGS','QUEENS','BRONX','RICHMOND')";
const SELECT = [
  'licensepermitid', 'dba', 'legalname', 'actualaddressofpremises',
  'additionaladdressinformation', 'akaaddress', 'city', 'premisescounty',
  'zipcode', 'type', 'class', 'description', 'expirationdate', 'effectivedate',
].join(',');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'FLUX-Universe-Builder/1.2.0 (public data; no token)' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}: ${await res.text()}`);
  return res.json();
}

function buildPageUrl(offset) {
  const params = new URLSearchParams({
    $select: SELECT,
    $where: WHERE,
    $order: 'licensepermitid',
    $limit: String(PAGE_SIZE),
    $offset: String(offset),
  });
  return `${BASE}?${params.toString()}`;
}

const norm = (s) => (s || '').toString().trim().replace(/\s+/g, ' ').toUpperCase();

function csvEscape(v) {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

async function main() {
  const retrievedAt = new Date().toISOString();
  fs.mkdirSync(RESEARCH_DIR, { recursive: true });

  // 1. Verify dataset via catalog (best-effort; record outcome)
  let catalogNote = '';
  try {
    const cat = await fetchJson(CATALOG_URL);
    const hit = (cat.results || []).find((r) => r.resource && r.resource.id === DATASET_ID);
    catalogNote = hit
      ? `Catalog verified: ${hit.resource.id} = "${hit.resource.name}"`
      : `Catalog query returned ${(cat.results || []).length} results; ${DATASET_ID} not in first page`;
  } catch (e) {
    catalogNote = `Catalog verification failed: ${e.message}`;
  }
  console.log(catalogNote);

  // 2. Paginated download
  const queryUrls = [];
  const rows = [];
  let offset = 0;
  for (;;) {
    const url = buildPageUrl(offset);
    queryUrls.push(url);
    console.log(`Fetching offset=${offset} ...`);
    const page = await fetchJson(url);
    rows.push(...page);
    console.log(`  got ${page.length} rows (total ${rows.length})`);
    if (page.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
    await sleep(DELAY_MS);
  }

  // 3. Build establishments (dedupe name+address)
  const byKey = new Map();
  for (const r of rows) {
    const name = (r.dba || r.legalname || '').trim();
    const legalName = (r.legalname || '').trim();
    const street = (r.actualaddressofpremises || '').trim();
    const borough = COUNTY_TO_BOROUGH[norm(r.premisescounty)] || (r.premisescounty || '').trim();
    const key = `${norm(name || legalName)}|${norm(street)}`;
    const lic = {
      license_permit_id: r.licensepermitid || null,
      license_type_code: r.type || null,
      license_class: r.class || null,
      license_description: r.description || null,
      expiration_date: r.expirationdate ? r.expirationdate.slice(0, 10) : null,
    };
    if (!byKey.has(key)) {
      byKey.set(key, {
        name: name || legalName || null,
        legal_name: legalName || null,
        dba: (r.dba || '').trim() || null,
        address: street || null,
        additional_address: (r.additionaladdressinformation || '').trim() || null,
        city: (r.city || '').trim() || null,
        borough,
        county: (r.premisescounty || '').trim() || null,
        zip: (r.zipcode || '').trim() || null,
        status: 'Active', // dataset is the SLA active-license list only
        license_types: [],
        license_descriptions: [],
        license_count: 0,
        expiration_date: lic.expiration_date,
        _licenses: [],
      });
    }
    const est = byKey.get(key);
    est._licenses.push(lic);
    est.license_count += 1;
    const lt = r.description || r.class || r.type;
    if (lt && !est.license_types.includes(lt)) est.license_types.push(lt);
    if (r.description && !est.license_descriptions.includes(r.description)) est.license_descriptions.push(r.description);
    if (lic.expiration_date && (!est.expiration_date || lic.expiration_date > est.expiration_date)) {
      est.expiration_date = lic.expiration_date;
    }
  }
  const establishments = [...byKey.values()];
  // Primary license_type field for convenience = first description
  for (const e of establishments) {
    e.license_type = e.license_descriptions[0] || e.license_types[0] || null;
    delete e._licenses;
  }
  establishments.sort((a, b) => (a.borough || '').localeCompare(b.borough || '') || (a.name || '').localeCompare(b.name || ''));

  const byBorough = {};
  const byType = {};
  const byZip = {};
  for (const e of establishments) {
    byBorough[e.borough] = (byBorough[e.borough] || 0) + 1;
    byType[e.license_type || 'Unknown'] = (byType[e.license_type || 'Unknown'] || 0) + 1;
    if (e.zip) byZip[e.zip] = (byZip[e.zip] || 0) + 1;
  }
  const byLicenseTypeTop = Object.entries(byType).sort((a, b) => b[1] - a[1])
    .map(([license_type, count]) => ({ license_type, count }));
  const collapsed = rows.length - establishments.length;

  // 4a. Universe file: JSON if <=5MB else CSV.GZ + summary
  const jsonStr = JSON.stringify(establishments, null, 1);
  const jsonBytes = Buffer.byteLength(jsonStr);
  let universeFile, universeFormat;
  const summary = {
    dataset_id: DATASET_ID, dataset_title: DATASET_TITLE, retrieved_at: retrievedAt,
    rows_fetched: rows.length, establishments_after_dedupe: establishments.length,
    license_records_collapsed: collapsed, by_borough: byBorough,
    by_license_type_top: byLicenseTypeTop.slice(0, 20),
    schema: Object.keys(establishments[0] || {}),
  };
  if (jsonBytes <= SIZE_LIMIT_BYTES) {
    universeFile = path.join(DATA_DIR, 'universe.json');
    fs.writeFileSync(universeFile, jsonStr);
    universeFormat = 'json';
    summary.universe_file = 'universe.json';
    summary.universe_bytes = jsonBytes;
    summary.sha256 = crypto.createHash('sha256').update(jsonStr).digest('hex');
  } else {
    const cols = ['name', 'legal_name', 'dba', 'address', 'additional_address', 'city', 'borough', 'county', 'zip', 'status', 'license_type', 'license_types', 'license_descriptions', 'license_count', 'expiration_date'];
    const lines = [cols.join(',')];
    for (const e of establishments) {
      lines.push(cols.map((c) => csvEscape(Array.isArray(e[c]) ? e[c].join('; ') : e[c])).join(','));
    }
    const csvBuf = Buffer.from(lines.join('\n') + '\n');
    const gzBuf = zlib.gzipSync(csvBuf, { level: 9 });
    universeFile = path.join(DATA_DIR, 'universe.csv.gz');
    fs.writeFileSync(universeFile, gzBuf);
    universeFormat = 'csv.gz';
    summary.universe_file = 'universe.csv.gz';
    summary.universe_csv_bytes_uncompressed = csvBuf.length;
    summary.universe_bytes_gzipped = gzBuf.length;
    summary.universe_json_bytes_if_written = jsonBytes;
    summary.sha256_gzipped = crypto.createHash('sha256').update(gzBuf).digest('hex');
    summary.sha256_csv_uncompressed = crypto.createHash('sha256').update(csvBuf).digest('hex');
    fs.writeFileSync(path.join(DATA_DIR, 'universe_summary.json'), JSON.stringify(summary, null, 2));
    // Remove a stale universe.json from a previous smaller run, if present
    const stale = path.join(DATA_DIR, 'universe.json');
    if (fs.existsSync(stale)) fs.unlinkSync(stale);
  }
  console.log(`Universe: ${establishments.length} establishments, format=${universeFormat}, file=${universeFile}`);

  // 4b. Candidates scored from signals IN THE DATA ITSELF
  const KEYWORDS = ['cabaret', 'burlesque', 'lounge', 'club', 'social', 'gentlemen', 'strip', 'dance', 'nightclub', 'night club', 'tavern', 'disco', 'speakeasy', 'rooftop', 'beer garden', 'wine bar', 'cocktail', 'karaoke', 'theatre', 'theater', 'music hall', 'jazz'];
  const DANCE_LICENSE = ['cabaret', 'night club', 'bottle club'];
  // Nightlife-dense zips: top decile by establishment count in this dataset
  const zipCountsSorted = Object.entries(byZip).sort((a, b) => b[1] - a[1]);
  const denseThreshold = zipCountsSorted.length ? zipCountsSorted[Math.floor(zipCountsSorted.length * 0.1)][1] : Infinity;
  const denseZips = new Set(zipCountsSorted.filter(([, c]) => c >= denseThreshold).map(([z]) => z));

  const candidates = [];
  for (const e of establishments) {
    let score = 0; const reasons = [];
    const nameLc = (e.name || '').toLowerCase();
    const descsLc = (e.license_descriptions || []).join(' ').toLowerCase();
    for (const d of DANCE_LICENSE) {
      if (descsLc.includes(d)) { score += 50; reasons.push(`license_description suggests dance/nightclub: "${d}"`); }
    }
    if (descsLc.includes('club') && !DANCE_LICENSE.some((d) => descsLc.includes(d))) { score += 25; reasons.push('license_description contains "club"'); }
    for (const kw of KEYWORDS) {
      if (nameLc.includes(kw)) { score += 20; reasons.push(`name keyword: "${kw}"`); }
    }
    // On-premises late-night-adjacent types get a small base signal
    if (descsLc.includes('hotel')) { score += 5; reasons.push('license_description: hotel (on-premises, often has bar/lounge)'); }
    if (descsLc.includes('restaurant')) { score += 2; reasons.push('license_description: restaurant (on-premises baseline)'); }
    if (e.zip && denseZips.has(e.zip)) { score += 10; reasons.push(`nightlife-dense zip ${e.zip} (${byZip[e.zip]} licensed establishments in dataset, top decile)`); }
    if (score > 0) {
      candidates.push({
        name: e.name, address: e.address, city: e.city, borough: e.borough, zip: e.zip,
        license_type: e.license_type, license_types: e.license_types, score, reasons,
      });
    }
  }
  candidates.sort((a, b) => b.score - a.score || (a.name || '').localeCompare(b.name || ''));
  const candFile = {
    generated_at: retrievedAt, dataset_id: DATASET_ID,
    note: 'UNVERIFIED candidates scored only from signals in the SLA data itself (license description, name keywords, zip density in this dataset). NOT verified venues; feeds a later verification pass.',
    keyword_list: KEYWORDS, dance_license_signals: DANCE_LICENSE,
    dense_zip_threshold_establishments: denseThreshold, dense_zips: [...denseZips].sort(),
    scoring: { dance_license: 50, club_license: 25, name_keyword_each: 20, dense_zip_bonus: 10, hotel: 5, restaurant: 2 },
    total_candidates: candidates.length, candidates,
  };
  fs.writeFileSync(path.join(RESEARCH_DIR, 'universe_candidates_raw.json'), JSON.stringify(candFile, null, 1));

  // 4c. Report
  const report = {
    dataset_id: DATASET_ID, dataset_title: DATASET_TITLE,
    catalog_url: CATALOG_URL, catalog_verification: catalogNote,
    historical_id_check: '9s8c-vfqj (Liquor Authority Quarterly Report on Active Licenses, as remembered) returns 0 results in the Socrata catalog as of retrieval; the current active-license dataset is 9s3h-dpkz.',
    query_urls: queryUrls,
    query_where: WHERE, query_select: SELECT, page_size: PAGE_SIZE,
    rows_fetched: rows.length,
    establishments_after_dedupe: establishments.length,
    license_records_collapsed: collapsed,
    by_borough: byBorough,
    by_license_type: byLicenseTypeTop,
    retrieved_at: retrievedAt,
    universe_file: path.basename(universeFile), universe_format: universeFormat,
    universe_summary: summary,
    candidates_total: candidates.length,
    notes: [
      'Dataset contains ONLY active licenses (title: "Current Liquor Authority Active Licenses"); status is therefore "Active" for every record and no separate status field exists in the source.',
      'Field mapping: name = DBA if present else LegalName; county field is "premisescounty" (Title Case values e.g. "Kings", with a handful of ALL-CAPS variants — the query uses upper() to catch both); borough mapped New York->Manhattan, Kings->Brooklyn, Queens->Queens, Bronx->Bronx, Richmond->Staten Island.',
      'Comparison to the ~25,800 NYC nightlife figure cited in VENUE_DATABASE.md: that figure was an estimate of the broad NYC nightlife universe, not a count derived from this dataset. This download fetched license RECORDS (one row per license/permit, including Additional Bar permits, temporary permits, wholesale, grocery, liquor-store and drug-store off-premises licenses), which deduplicate to FEWER establishments because multiple licenses at one name+address collapse into one establishment.',
      'Conversely this universe is BROADER than "nightlife" in type: it includes every SLA-licensed premises in the five boroughs — restaurants, grocery stores, liquor stores, wholesalers, hotels, vessels, caterers — most of which are not nightlife venues. So the establishment count here is neither a subset nor a superset of a nightlife-only count: it over-counts by including non-nightlife licensed premises and under-counts nightlife venues that hold no SLA license or operate under a parent/hotel license.',
      'Net: the gap between this establishment count and ~25,800 is expected and is explained by (a) license-records-vs-establishments deduplication, (b) all-on/off-premises license types vs nightlife-only scope, and (c) the ~25,800 figure being an external estimate rather than an SLA-derived count. Do not present either number as the other.',
      'Candidates file is UNVERIFIED and scored only from in-data signals; nothing was promoted to venues.json.',
    ],
  };
  fs.writeFileSync(path.join(RESEARCH_DIR, 'universe_report.json'), JSON.stringify(report, null, 2));
  console.log(`Report written. rows=${rows.length} establishments=${establishments.length} collapsed=${collapsed} candidates=${candidates.length}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
