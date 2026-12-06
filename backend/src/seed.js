
const fs = require('fs');
const path = require('path');
const { store } = require('./store');
const { ingest } = require('./ingestion/pipeline');

// v1.1.0: venues load from the researched real-venue database
// (~/workspace/flux/data/venues.json) — the single source of truth shared
// with the Android app. Fictional placeholder venues were removed.
const VENUE_DB = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'venues.json'), 'utf8'));
const VENUES = VENUE_DB.venues;

function handleFor(v) {
  const ig = v.socials && v.socials.instagram;
  if (ig) return ig.replace('@', '');
  return v.name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function seed() {
  VENUES.forEach((v) => {
    store.venues.set(v.id, {
      id: v.id,
      name: v.name,
      neighborhood: v.neighborhood,
      borough: v.borough,
      address: v.address,
      lat: v.lat,
      lng: v.lng,
      geo_precision: v.geo_precision,
      categories: v.categories,
      venue_type: v.venue_type,
      status: v.status,
      website: v.website,
      confidence: v.confidence,
      evidence_count: (v.evidence || []).length,
      evidence_summary: (v.evidence && v.evidence[0])
        ? { claim: v.evidence[0].claim, source_name: v.evidence[0].source_name, source_url: v.evidence[0].source_url }
        : null,
      handle: handleFor(v),
      // v1.2.0: SLA universe-join enrichment (present on matched records only)
      sla_license_type: v.sla_license_type || null,
      sla_status: v.sla_status || null,
      sla_expiry: v.sla_expiry || null,
      provisional: false,
    });
  });

  const dancers = [['Nova','Brooklyn',40.6782,-73.9442,['Brooklyn','Manhattan','Queens']],['Rio','Queens',40.7282,-73.7949,['Queens','Brooklyn']],['Lux','Manhattan',40.7831,-73.9712,['Manhattan','Bronx']],['Mia','Bronx',40.8448,-73.8648,['Bronx','Manhattan']],['Sia','Staten Island',40.5795,-74.1502,['Staten Island','Brooklyn']]];
  dancers.forEach((d,i)=>store.users.set('dnc_'+(i+1),{id:'dnc_'+(i+1),role:'dancer',stage_name:d[0],home:{lat:d[2],lng:d[3]},borough_coverage:d[4],travel_radius_km:30,styles:['go-go','house','freestyle'],availability:[{day:'friday',start:20,end:28},{day:'saturday',start:20,end:28}],fpr:{reliability:95-i*2,completed_gigs:20-i,no_shows:0,styles:['go-go'],source:'flux'}}));
  store.users.set('venue_user_1',{id:'venue_user_1',role:'venue',phone:'+12125550101'});
  store.users.set('admin_1',{id:'admin_1',role:'admin'});

  // Demo gigs re-pointed at REAL venues from the database (the gigs
  // themselves are illustrative demo data; the venues are not).
  const gigVenueIds = ['industry-bar', 'house-of-yes', 'icon-astoria', 'sin-city-cabaret'];
  const now = Date.now();
  gigVenueIds.forEach((vid, i) => {
    const v = store.venues.get(vid);
    if (!v) return;
    const cat = v.categories.includes('go-go') ? 'go-go' : v.categories[0];
    store.gigs.set('gig_' + (i + 1), {
      id: 'gig_' + (i + 1), venue_id: v.id,
      title: v.name + ' ' + cat + ' night',
      borough: v.borough, lat: v.lat, lng: v.lng,
      styles: ['go-go'],
      starts_at: new Date(now + (i + 1) * 36e5).toISOString(),
      amount_cents: 25000,
      availability: [{ day: 'friday', start: 20, end: 28 }],
      status: 'published',
    });
  });

  // dedupe pair: same post from two sources -> source_count>=2 via cluster
  const txt = "Go-go dancers wanted at Industry Bar in Hell's Kitchen, Manhattan this Friday 10pm $250/night";
  const a = ingest({ raw_text: txt, source_id: 'src_t1', tier: 'T1' });
  ingest({ raw_text: txt, source_id: 'src_t5', tier: 'T5' });
  ingest({ raw_text: 'Now hiring gogo dancers for rooftop club in Astoria Queens tomorrow night $60/hr', source_id: 'src_t2', tier: 'T2' });
  return { venues: store.venues.size, dancers: 5, gigs: store.gigs.size, signals: store.signals.size, dedupe_pair_source_count: a.signal.source_count };
}
module.exports = { seed, VENUES };
