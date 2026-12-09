// FLUX web demo — functional demo components (local only, no server).
// Everything here is labelled Demo and stored in this browser only
// (localStorage, key below). No booking, payment, message or incident
// leaves this page. Real gigs, escrow and safety alerts live in the
// Android app / backend, not in this static demo.
import { buildViewer, describeScene, drawFallback2D } from './viewer3d.js';

const STORE_KEY = 'flux-web-demo-v1';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let VENUES = [];
let RSS = null;
let PHOTOS = {};
function photoFor(id) { return PHOTOS[id] || null; }
let state = loadState();
function loadState() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; }
}
function saveState() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {} }
state.applications = state.applications || [];
state.postedGigs = state.postedGigs || [];
state.signalReviews = state.signalReviews || {};
state.contacts = state.contacts || [];
state.incidents = state.incidents || [];
state.escrow = state.escrow || { status: 'created', amount: 250, log: ['Escrow created (sandbox) — $250 demo gig'] };
state.checkin = state.checkin || null;

const DEMO_GIGS = [
  { id: 'gig_1', venue: 'industry-bar', title: 'Industry Bar go-go night', pay: 250, when: 'Friday · 10pm–2am', styles: ['go-go'] },
  { id: 'gig_2', venue: 'house-of-yes', title: 'House of Yes go-go night', pay: 250, when: 'Friday · 10pm–2am', styles: ['go-go'] },
  { id: 'gig_3', venue: 'icon-astoria', title: 'Icon Astoria go-go night', pay: 250, when: 'Friday · 10pm–2am', styles: ['go-go'] },
  { id: 'gig_4', venue: 'sin-city-cabaret', title: 'Sin City Cabaret go-go night', pay: 250, when: 'Friday · 10pm–2am', styles: ['go-go'] },
];
const DEMO_SIGNALS = [
  { id: 'sig_1', text: 'Go-go dancers wanted at Industry Bar in Hell\u2019s Kitchen, Manhattan this Friday 10pm $250/night', source: 'T1 · mock signal API', confidence: 0.91, tier: 'T1' },
  { id: 'sig_2', text: 'Now hiring gogo dancers for rooftop club in Astoria Queens tomorrow night $60/hr', source: 'T2 · venue-authorised feed', confidence: 0.72, tier: 'T2' },
  { id: 'sig_3', text: 'Burlesque revue needs two dancers Saturday, House of Yes, Brooklyn', source: 'T4 · dancer screenshot (demo)', confidence: 0.58, tier: 'T4' },
];
let currentRole = 'Dancer';
let viewer = null; let viewerVenue = null;

function venueById(id) { return VENUES.find(v => v.id === id) || { name: id, borough: '', neighborhood: '', address: '', categories: [], status: 'unknown' }; }
function allGigs() { return [...DEMO_GIGS, ...state.postedGigs]; }

// ---------- Tabs & roles ----------
$$('.tabs button').forEach(b => b.onclick = () => {
  $$('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b));
  $$('main section[id^="tab-"]').forEach(s => s.hidden = s.id !== 'tab-' + b.dataset.tab);
  if (b.dataset.tab === 'venues') renderVenues();
});
$$('.roles button').forEach(b => b.onclick = () => {
  $$('.roles button').forEach(x => x.setAttribute('aria-pressed', x === b));
  currentRole = b.dataset.role;
  $('#roleNote').textContent = {
    Dancer: 'Dancer view: apply to gigs, track applications, check in, and manage your FPR. All demo-only in this browser.',
    Venue: 'Venue / Booker view: post a gig below (demo, stored in this browser only), see applicants, fund sandbox escrow.',
    Producer: 'Producer view: post multi-venue nights and track bookings. Posting is demo-only in this browser.',
    Admin: 'Admin view: review Signals, moderation and incident queues below. Actions are demo-only in this browser.',
  }[currentRole];
  renderGigs(); renderPostGigForm(); renderAdmin();
});

function renderAdmin() { if (currentRole === 'Admin') renderSignals(); }

// ---------- Gigs ----------
function renderGigs() {
  const list = allGigs();
  $('#gigs').innerHTML = list.map(g => {
    const v = venueById(g.venue);
    const applied = state.applications.find(a => a.gig === g.id);
    return `<article class="card"><h3>${esc(g.title)}</h3>
    <p class="muted">${esc(v.name)} · ${esc(v.neighborhood || '')}, ${esc(v.borough)} · ${esc(v.address || '')}</p>
    <p><span class="pill demo">Demo data</span>${(g.styles || ['go-go']).map(c => `<span class="pill">${esc(c)}</span>`).join('')}<span class="pill">${esc(g.when || '')}</span> <b>$${g.pay} / night (demo)</b></p>
    <p>${applied ? `<span class="pill active">Applied — ${esc(applied.status)}</span> <button data-withdraw="${g.id}">Withdraw</button>` : `<button class="apply" data-apply="${g.id}">Apply (demo)</button>`}
    <button data-venue3d="${v.id}">3D venue</button>
    <button data-escrow="${g.id}">Escrow (sandbox)</button></p></article>`;
  }).join('') || '<p class="muted">No gigs yet.</p>';
  const apps = state.applications.map(a => {
    const g = list.find(x => x.id === a.gig); if (!g) return '';
    return `<li>${esc(g.title)} — ${esc(a.status)} · applied ${esc(a.at)}</li>`;
  }).join('');
  $('#myApps').innerHTML = apps ? `<h3>My applications (this browser)</h3><ul>${apps}</ul><button id="clearApps">Clear applications</button>` : '<p class="muted">No applications yet in this browser.</p>';
  const ca = $('#clearApps'); if (ca) ca.onclick = () => { state.applications = []; saveState(); renderGigs(); };
  $$('#gigs [data-apply]').forEach(b => b.onclick = () => {
    state.applications.push({ gig: b.dataset.apply, status: 'applied', at: new Date().toLocaleString() });
    saveState(); renderGigs();
  });
  $$('#gigs [data-withdraw]').forEach(b => b.onclick = () => {
    state.applications = state.applications.filter(a => a.gig !== b.dataset.withdraw);
    saveState(); renderGigs();
  });
  $$('#gigs [data-venue3d]').forEach(b => b.onclick = () => openVenue(b.dataset.venue3d));
  $$('#gigs [data-escrow]').forEach(b => b.onclick = () => { showTab('safety'); $('#escrowBox').scrollIntoView({ behavior: 'smooth' }); });
}
function showTab(name) { $(`.tabs button[data-tab="${name}"]`).click(); }

function renderPostGigForm() {
  const box = $('#postGig');
  if (!box) return;
  if (currentRole !== 'Venue' && currentRole !== 'Producer') {
    box.innerHTML = '<p class="muted">Switch to Venue / Booker or Producer to post a gig (demo).</p>'; return;
  }
  const options = VENUES.filter(v => v.status === 'active').map(v => `<option value="${v.id}">${esc(v.name)} — ${esc(v.borough)}</option>`).join('');
  box.innerHTML = `<h3>Post a gig (demo — stored in this browser only)</h3>
  <div class="controls"><select id="pgVenue">${options}</select>
  <input id="pgTitle" placeholder="Gig title, e.g. Friday go-go night">
  <input id="pgPay" type="number" min="0" value="250" aria-label="Pay per night in dollars">
  <input id="pgWhen" placeholder="Friday · 10pm–2am" value="Friday · 10pm–2am"></div>
  <button class="apply" id="pgSubmit">Post gig (demo)</button> <span class="muted" id="pgMsg"></span>`;
  $('#pgSubmit').onclick = () => {
    const venue = $('#pgVenue').value, title = $('#pgTitle').value.trim() || (venueById(venue).name + ' go-go night');
    const pay = Number($('#pgPay').value) || 0, when = $('#pgWhen').value.trim();
    if (pay <= 0) { $('#pgMsg').textContent = 'Enter a pay amount above $0 (demo).'; return; }
    state.postedGigs.push({ id: 'gig_user_' + Date.now(), venue, title, pay, when, styles: ['go-go'] });
    saveState(); renderGigs(); $('#pgMsg').textContent = 'Posted to the demo feed below.';
  };
}

// ---------- Venues + 3D ----------
function renderVenues() {
  const q = ($('#q').value || '').toLowerCase(), b = $('#borough').value, c = $('#category').value, s = $('#status').value;
  const list = VENUES.filter(v => (!q || (v.name + ' ' + v.neighborhood + ' ' + v.borough + ' ' + (v.address || '')).toLowerCase().includes(q)) && (!b || v.borough === b) && (!c || v.categories.includes(c)) && (!s || v.status === s));
  $('#count').textContent = list.length + ' of ' + VENUES.length + ' venues shown';
  $('#venues').innerHTML = list.map(v => `<article class="card"><h3>${esc(v.name)}</h3>
    <p class="muted">${esc(v.neighborhood || '')}, ${esc(v.borough)} · ${esc(v.address || 'address not publicly listed')} · <span class="pill ${v.status}">${esc(v.status)}</span> <span class="pill">${esc(v.confidence)} confidence</span>${photoFor(v.id) ? ' <span class="pill demo">Photo-backed pilot</span>' : ''}</p>
    <p>${v.categories.map(x => `<span class="pill">${esc(x)}</span>`).join('')}</p>
    <p><button class="apply" data-open="${v.id}">3D view + full description</button></p></article>`).join('') || '<p class="muted">No venues match — try clearing a filter.</p>';
  $$('#venues [data-open]').forEach(btn => btn.onclick = () => openVenue(btn.dataset.open));
}
['q', 'borough', 'category', 'status'].forEach(id => document.getElementById(id).addEventListener('input', renderVenues));

function venueDetailHTML(v) {
  const ev = (v.evidence || []).map(e => `<li>${esc(e.claim)} — <a href="${esc(e.source_url)}" target="_blank" rel="noopener">${esc(e.source_name)}</a> (accessed ${esc(e.accessed_date || '2026-12-06')})</li>`).join('');
  const missing = [];
  if (!v.address) missing.push('address');
  if (!v.website) missing.push('website');
  if (!Object.keys(v.socials || {}).length) missing.push('social handles');
  missing.push('capacity', 'opening hours', 'rates', 'interior photos / floor plan');
  const photo = photoFor(v.id);
  const photoHTML = photo ? `<figure style="margin:12px 0"><img src="${esc(photo.file)}" alt="${esc(photo.caption)}" style="width:100%;border-radius:12px;border:1px solid var(--border)"><figcaption class="muted">Real interior photo — ${esc(photo.caption)}. Source: <a href="${esc(photo.source_url)}" target="_blank" rel="noopener">${esc(photo.source_name)}</a>. ${esc(photo.license)}. This is one viewpoint, one date — not a 3D scan or a complete interior. The 3D scene below textures this photo onto the back wall of a procedural room.</figcaption></figure>` : '<p class="muted">No real interior photo in the pilot for this venue — the 3D scene is schematic-only.</p>';
  return `<h3>${esc(v.name)}</h3>
  ${photo ? '<p><span class="pill demo">Photo-backed pilot venue</span></p>' : ''}
  ${photoHTML}
  <p class="muted">${esc(v.neighborhood || '')}, ${esc(v.borough)} · ${esc(v.address || 'Address not publicly listed — never guessed.')}</p>
  <p><span class="pill ${v.status}">${esc(v.status)}</span> <span class="pill">${esc(v.confidence)} confidence</span> <span class="pill">${esc(v.venue_type)}</span> ${v.categories.map(x => `<span class="pill">${esc(x)}</span>`).join('')}</p>
  <dl class="facts">
    <dt>Coordinates</dt><dd>${v.lat}, ${v.lng} (${esc(v.geo_precision || '')} precision${v.geo_precision === 'neighborhood' ? ' — pin is a neighbourhood centroid, not an exact address' : ''})</dd>
    <dt>Website</dt><dd>${v.website ? `<a href="${esc(v.website)}" target="_blank" rel="noopener">${esc(v.website)}</a>` : 'Not publicly listed'}</dd>
    <dt>Socials</dt><dd>${Object.entries(v.socials || {}).map(([k, val]) => `${esc(k)}: ${esc(val)}`).join(', ') || 'Not publicly listed'}</dd>
    ${v.sla_license_type ? `<dt>SLA licence</dt><dd>${esc(v.sla_license_type)} · ${esc(v.sla_status || '')} · expires ${esc(v.sla_expiry || '—')} · universe name: ${esc(v.sla_universe_name || '')}</dd>` : '<dt>SLA licence</dt><dd>Not matched in the SLA license universe (mostly closed venues / DBA variants)</dd>'}
    <dt>Notes</dt><dd>${esc(v.notes || '—')}</dd>
  </dl>
  <h4>Evidence (${(v.evidence || []).length} item${(v.evidence || []).length === 1 ? '' : 's'})</h4><ul>${ev}</ul>
  <p class="muted"><b>What we do not know:</b> ${missing.join(', ')} — none of these are invented for this venue.</p>
  <p class="muted"><b>3D scene:</b> ${esc(describeScene(v))} This is a stylised schematic generated from the categories and venue type above, not a photo or floor plan of the real venue.</p>`;
}

async function openVenue(id) {
  const v = venueById(id); if (!v.id) return;
  viewerVenue = v;
  $('#venueModal').hidden = false;
  $('#venueDetail').innerHTML = venueDetailHTML(v);
  $('#viewerNote').textContent = 'Loading 3D scene… drag to orbit, scroll to zoom. Schematic only — not the real interior.';
  const container = $('#viewer3d');
  const photo = photoFor(v.id);
  try {
    if (viewer) viewer.dispose();
    viewer = await buildViewer(container, v, photo ? photo.file : null);
    $('#viewerNote').textContent = photo ? 'Photo-backed 3D loaded: the real interior photo is textured onto the back wall behind the procedural stage, dance floor and bar. Drag to orbit, scroll to zoom, or use a preset view. This is not a reconstruction of the real room.' : '3D schematic loaded. Drag to orbit, scroll to zoom, or use a preset view.';
  } catch (e) {
    const c = document.createElement('canvas');
    c.style.width = '100%'; c.style.height = '360px';
    container.innerHTML = ''; container.appendChild(c);
    drawFallback2D(c, v);
    $('#viewerNote').textContent = '3D (Three.js CDN) could not load — showing a 2D schematic instead. Check your connection and try again.';
  }
  $('#venueModal').scrollIntoView({ behavior: 'smooth' });
}
function closeVenue() { if (viewer) { viewer.dispose(); viewer = null; } $('#venueModal').hidden = true; }
$('#closeVenue').onclick = closeVenue;
$$('#venueModal [data-view]').forEach(b => b.onclick = () => viewer && viewer.setView(b.dataset.view));
$('#viewerRotate').onclick = e => { const on = e.target.textContent.includes('On'); if (viewer) viewer.setAutoRotate(!on); e.target.textContent = on ? 'Auto-rotate: Off' : 'Auto-rotate: On'; };

// ---------- Signals ----------
function renderSignals() {
  const rss = RSS;
  $('#rss').innerHTML = rss ? `<h3>RSS live run — ${esc(rss.fetched_at)}</h3>
    <p><b>${rss.feeds_polled} feeds polled · ${rss.items_fetched} items fetched · ${rss.signals_published} Signals published · ${rss.signals_to_review} to review · ${rss.items_discarded} discarded</b></p>
    <p class="muted">${esc(rss.note || '')}</p>
    <p>${(rss.feeds || []).map(f => `<span class="pill">${esc(f.name)} · ${f.items}</span>`).join('')}</p>
    <p><span class="pill unverified">All Signals: Unverified</span></p>` : '<p class="muted">RSS snapshot unavailable.</p>';
  $('#signalQueue').innerHTML = DEMO_SIGNALS.map(s => {
    const st = state.signalReviews[s.id] || 'pending review';
    return `<article class="card"><p>${esc(s.text)}</p>
    <p><span class="pill unverified">Unverified Signal</span> <span class="pill">${esc(s.tier)}</span> <span class="pill">confidence ${s.confidence}</span> <span class="pill">${esc(s.source)}</span> <span class="pill">${esc(st)}</span></p>
    <p><button data-sig-approve="${s.id}">Approve to review</button> <button data-sig-discard="${s.id}">Discard</button> <button data-sig-gig="${s.id}">Turn into demo gig</button></p></article>`;
  }).join('');
  $$('#signalQueue [data-sig-approve]').forEach(b => b.onclick = () => { state.signalReviews[b.dataset.sigApprove] = 'approved for review'; saveState(); renderSignals(); });
  $$('#signalQueue [data-sig-discard]').forEach(b => b.onclick = () => { state.signalReviews[b.dataset.sigDiscard] = 'discarded'; saveState(); renderSignals(); });
  $$('#signalQueue [data-sig-gig]').forEach(b => b.onclick = () => {
    const s = DEMO_SIGNALS.find(x => x.id === b.dataset.sigGig);
    state.postedGigs.push({ id: 'gig_sig_' + Date.now(), venue: 'industry-bar', title: 'Signal gig (demo): ' + s.text.slice(0, 60), pay: 250, when: 'Friday · 10pm–2am', styles: ['go-go'] });
    state.signalReviews[s.id] = 'turned into demo gig'; saveState(); renderSignals(); renderGigs();
  });
}

// ---------- Safety & escrow ----------
function renderSafety() {
  $('#contacts').innerHTML = state.contacts.length ? state.contacts.map((c, i) => `<li>${esc(c)} <button data-del-contact="${i}">Remove</button></li>`).join('') : '<li class="muted">No trusted contacts added in this browser.</li>';
  $$('#contacts [data-del-contact]').forEach(b => b.onclick = () => { state.contacts.splice(Number(b.dataset.delContact), 1); saveState(); renderSafety(); });
  $('#incidents').innerHTML = state.incidents.length ? state.incidents.map(i => `<li>${esc(i.at)} — ${esc(i.kind)}: ${esc(i.text)}</li>`).join('') : '<li class="muted">No incidents recorded in this browser.</li>';
  const ci = state.checkin;
  $('#checkinStatus').textContent = ci ? `Check-in active — gig ${esc(ci.gig)} · started ${esc(ci.at)} · due ${esc(ci.due)}` : 'No check-in active.';
  const e = state.escrow;
  $('#escrowStatus').innerHTML = `<p><b>Status: ${esc(e.status)}</b> · Amount: $${e.amount} (sandbox, no real money)</p><ul>${e.log.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
}
$('#addContact').onclick = () => {
  const v = $('#contactName').value.trim(); if (!v) return;
  state.contacts.push(v); $('#contactName').value = ''; saveState(); renderSafety();
};
$('#startCheckin').onclick = () => {
  const due = new Date(Date.now() + 2 * 60 * 60 * 1000);
  state.checkin = { gig: 'demo gig', at: new Date().toLocaleString(), due: due.toLocaleString() };
  saveState(); renderSafety();
};
$('#endCheckin').onclick = () => { state.checkin = null; saveState(); renderSafety(); };
$('#panicBtn').onclick = () => {
  state.incidents.push({ at: new Date().toLocaleString(), kind: 'Panic / SOS (demo)', text: 'Panic pressed in the web demo. In the real app this creates an in-app + admin-queue event; no SMS/push is sent from this page.' });
  saveState(); renderSafety(); alert('Demo panic recorded in this browser only. No alert was sent to anyone.');
};
$('#reportIncident').onclick = () => {
  const t = $('#incidentText').value.trim(); if (!t) return;
  state.incidents.push({ at: new Date().toLocaleString(), kind: 'Incident report (demo)', text: t });
  $('#incidentText').value = ''; saveState(); renderSafety();
};
function escrowStep(action) {
  const e = state.escrow; const now = new Date().toLocaleString();
  if (action === 'fund' && e.status === 'created') { e.status = 'funded'; e.log.push(now + ' — Funded (sandbox)'); }
  else if (action === 'release' && e.status === 'funded') { e.status = 'released'; e.log.push(now + ' — Released to dancer (sandbox, +2h auto-release rule)'); }
  else if (action === 'dispute' && e.status === 'funded') { e.status = 'disputed'; e.log.push(now + ' — Disputed — sent to admin queue (demo)'); }
  else if (action === 'refund' && (e.status === 'funded' || e.status === 'disputed')) { e.status = 'refunded'; e.log.push(now + ' — Refunded (sandbox)'); }
  else if (action === 'reset') { e.status = 'created'; e.log = ['Escrow created (sandbox) — $250 demo gig']; }
  else { e.log.push(now + ` — ${action} not allowed from ${e.status}`); }
  saveState(); renderSafety();
}
$$('[data-escrow-step]').forEach(b => b.onclick = () => escrowStep(b.dataset.escrowStep));

// ---------- FPR ----------
$('#exportFpr').onclick = () => {
  const fpr = { dancer: 'Demo dancer', reliability: 95, completed_gigs: 20, no_shows: 0, styles: ['go-go'], source: 'flux-web-demo', exported_at: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(fpr, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'flux-fpr-demo.json'; a.click();
};

// ---------- Load data ----------
fetch('venues.json').then(r => r.json()).then(d => {
  VENUES = d.venues || [];
  const byBorough = {}; VENUES.forEach(v => byBorough[v.borough] = (byBorough[v.borough] || 0) + 1);
  $('#stats').innerHTML = [['108', 'venues in directory'], ['96', 'active'], ['51', 'Manhattan'], ['24', 'Brooklyn'], ['24', 'Queens'], ['6', 'Bronx'], ['3', 'Staten Island']].map(([n, l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('');
  renderGigs(); renderVenues(); renderPostGigForm(); renderSignals(); renderSafety();
}).catch(() => { $('#venues').innerHTML = '<p class="muted">Could not load venues.json — serve this folder over HTTP (GitHub Pages does this).</p>'; renderGigs(); });
fetch('rss_snapshot.json').then(r => r.json()).then(d => { RSS = d; renderSignals(); }).catch(() => renderSignals());
fetch('photos.json').then(r => r.json()).then(d => { PHOTOS = Object.fromEntries((d.photos || []).map(p => [p.venue_id, p])); renderVenues(); }).catch(() => {});
$('#resetDemo').onclick = () => { if (confirm('Clear all demo data stored in this browser?')) { localStorage.removeItem(STORE_KEY); location.reload(); } };
