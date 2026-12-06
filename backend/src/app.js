
const express=require('express');const {store}=require('./store');const auth=require('./auth/auth');const {fanout,autoExpand}=require('./geo/fanout');const esc=require('./escrow/escrow');const {ingest}=require('./ingestion/pipeline');const life=require('./ingestion/lifecycle');const sources=require('./ingestion/sources');const fed=require('./federation/adapters');const {TextOCR}=require('./ingestion/ocr');const {track,EVENT_TYPES}=require('./analytics/events');const {id}=require('./util');
const app=express();app.use(express.json({limit:'2mb'}));app.use(express.text({type:'text/csv'}));
app.get('/health',(_,res)=>res.json({ok:true,mode:'in-memory-fallback',escrow:'sandbox'}));
// auth
app.post('/auth/otp/request',(req,res)=>res.json(auth.requestOtp(req.body.phone)));
app.post('/auth/otp/verify',(req,res)=>{const r=auth.verifyOtp(req.body.phone,req.body.code);return r?res.json(r):res.status(400).json({error:'invalid_or_expired_code'});});
// users / FPR profiles
app.get('/users/:id',(req,res)=>{const u=store.users.get(req.params.id);return u?res.json(u):res.status(404).json({error:'not_found'});});
app.put('/users/:id/profile',auth.authRequired,(req,res)=>{const u=store.users.get(req.params.id);if(!u)return res.status(404).json({error:'not_found'});Object.assign(u,req.body);u.fpr={reliability:100,completed_gigs:0,no_shows:0,styles:[],source:'flux',...(u.fpr||{}),...(req.body.fpr||{})};track('profile.updated',{userId:u.id});res.json(u);});
app.get('/venues',(req,res)=>{let vs=[...store.venues.values()];const{borough,category,status,q,limit,offset}=req.query;if(borough)vs=vs.filter(v=>v.borough===borough);if(category)vs=vs.filter(v=>(v.categories||[]).includes(category));if(status)vs=vs.filter(v=>v.status===status);if(q)vs=vs.filter(v=>v.name.toLowerCase().includes(q.toLowerCase()));res.set('Cache-Control','public, max-age=300');if(limit!==undefined||offset!==undefined){const total=vs.length;const off=Math.max(0,parseInt(offset||'0',10)||0);const lim=limit===undefined?total:Math.max(0,parseInt(limit,10)||0);return res.json({total,limit:lim,offset:off,venues:vs.slice(off,off+lim)});}res.json(vs);});
app.get('/venues/categories',(req,res)=>{const cats={};const bors={};for(const v of store.venues.values()){for(const c of v.categories||[])cats[c]=(cats[c]||0)+1;if(v.borough)bors[v.borough]=(bors[v.borough]||0)+1;}res.set('Cache-Control','public, max-age=300');res.json({categories:cats,boroughs:bors,total:store.venues.size});});app.post('/venues',auth.authRequired,auth.requireRole('venue','admin'),(req,res)=>{const v={id:id('ven'),provisional:false,...req.body};store.venues.set(v.id,v);track('venue.created',{venue_id:v.id});res.status(201).json(v);});
app.get('/gigs',(req,res)=>res.json([...store.gigs.values()]));app.post('/gigs',auth.authRequired,auth.requireRole('venue','producer','admin'),(req,res)=>{const g={id:id('gig'),status:'published',...req.body};store.gigs.set(g.id,g);track('gig.created',{gig_id:g.id});const f=fanout(g,[...store.users.values()].filter(u=>u.role==='dancer'));if(app.locals.broadcast)app.locals.broadcast(f.channels,{type:'gig.fanout',fanout:f});res.status(201).json({gig:g,fanout:f});});
app.post('/gigs/:id/fanout',(req,res)=>{const g=store.gigs.get(req.params.id);if(!g)return res.status(404).json({error:'not_found'});const dancers=[...store.users.values()].filter(u=>u.role==='dancer');res.json(req.body.expand?autoExpand(null,g,dancers):fanout(g,dancers));});
// bookings + escrow sandbox
app.post('/bookings',auth.authRequired,(req,res)=>{const g=store.gigs.get(req.body.gig_id);if(!g)return res.status(404).json({error:'gig_not_found'});const b={id:id('bok'),status:'confirmed',starts_at:g.starts_at,amount_cents:g.amount_cents,...req.body};const e=esc.createEscrow(b,b.amount_cents);b.escrow_id=e.id;store.bookings.set(b.id,b);track('booking.created',{booking_id:b.id});track('booking.confirmed',{booking_id:b.id});res.status(201).json({booking:b,escrow:e});});
app.post('/bookings/:id/checkin',auth.authRequired,(req,res)=>{const b=store.bookings.get(req.params.id);if(!b)return res.status(404).json({error:'not_found'});b.checked_in_at=new Date().toISOString();b.status='checked_in';track('booking.checked_in',{booking_id:b.id});res.json(b);});
app.post('/bookings/:id/checkout',auth.authRequired,(req,res)=>{const b=store.bookings.get(req.params.id);if(!b)return res.status(404).json({error:'not_found'});b.checked_out_at=new Date().toISOString();b.status='checked_out';track('booking.checked_out',{booking_id:b.id});res.json({booking:b,auto_release_due:new Date(Date.now()+2*36e5).toISOString()});});
app.post('/bookings/:id/no-show',auth.authRequired,auth.requireRole('venue','admin'),(req,res)=>{const b=store.bookings.get(req.params.id);if(!b)return res.status(404).json({error:'not_found'});res.json(esc.markNoShow(b));});
app.post('/bookings/:id/cancel',auth.authRequired,(req,res)=>{const b=store.bookings.get(req.params.id);if(!b)return res.status(404).json({error:'not_found'});const fee=esc.venueCancelFee(b);b.status='cancelled';b.cancellation_fee=fee;const e=store.escrows.get(b.escrow_id);if(e&&(e.status==='funded'))esc.transition(e,'refunded','venue_cancel_fee_'+fee.fee_cents);track('booking.cancelled',{booking_id:b.id});res.json({booking:b,fee});});
app.post('/escrow/webhook',(req,res)=>{try{res.json(esc.handleWebhook(req.body));}catch(e){res.status(400).json({error:e.message});}});
app.post('/escrow/:id/:action',(req,res)=>{const e=store.escrows.get(req.params.id);if(!e)return res.status(404).json({error:'not_found'});const map={fund:'funded',release:'released',dispute:'disputed',refund:'refunded'};try{res.json(esc.transition(e,map[req.params.action],'api'));}catch(err){res.status(400).json({error:err.message});}});
app.post('/escrow/auto-release',(_,res)=>res.json({released: esc.autoReleaseDue() }));
// reviews & incidents
app.post('/reviews',auth.authRequired,(req,res)=>{const r={id:id('rev'),...req.body,created_at:new Date().toISOString()};store.reviews.push(r);track('review.created',{id:r.id});res.status(201).json(r);});
app.get('/reviews',(req,res)=>res.json(store.reviews));
app.post('/incidents',auth.authRequired,(req,res)=>{const r={id:id('inc'),status:'open',...req.body,created_at:new Date().toISOString()};store.incidents.push(r);track('incident.reported',{id:r.id});res.status(201).json(r);});
app.post('/incidents/:id/resolve',auth.authRequired,auth.requireRole('admin','producer'),(req,res)=>{const r=store.incidents.find(x=>x.id===req.params.id);if(!r)return res.status(404).json({error:'not_found'});r.status='resolved';track('incident.resolved',{id:r.id});res.json(r);});
// community
app.post('/community/posts',auth.authRequired,(req,res)=>{const p={id:id('post'),author_id:req.user.id,...req.body,created_at:new Date().toISOString()};store.posts.push(p);track('community.post_created',{id:p.id});res.status(201).json(p);});
app.get('/community/posts',(req,res)=>res.json(store.posts));
// sources & signals ingestion
app.post('/sources',auth.authRequired,auth.requireRole('admin','producer'),(req,res)=>{try{res.status(201).json(sources.registerSource(req.body));}catch(e){res.status(400).json({error:e.message});}});
app.get('/sources',(req,res)=>res.json([...store.sources.values()]));
app.post('/sources/:id/fetch',async(req,res)=>{const s=store.sources.get(req.params.id);if(!s)return res.status(404).json({error:'not_found'});const f=await sources.fetchSource(s);if(f.blocked){track('source.robots_blocked',{source_id:s.id});return res.status(403).json(f);}const results=f.posts.map(p=>ingest({raw_text:p.text,source_id:s.id,tier:s.tier}));track('source.fetched',{source_id:s.id});res.json({fetched:results.length,results});});
app.post('/signals/ingest',(req,res)=>res.status(201).json(ingest(req.body)));
app.post('/signals/upload',async(req,res)=>{const ocr=new TextOCR();const text=await ocr.recognize(req.body.content||'');res.status(201).json(ingest({raw_text:text,source_id:req.body.source_id||'t4_upload',tier:'T4'}));});
app.get('/signals',(req,res)=>res.json([...store.signals.values()].filter(s=>!req.query.status||s.status===req.query.status)));
app.post('/signals/sweep-expiry',(_,res)=>res.json({expired:life.sweepExpiry()}));
app.post('/signals/:id/takedown',(req,res)=>{const s=store.signals.get(req.params.id);if(!s)return res.status(404).json({error:'not_found'});res.json(life.requestTakedown(s,req.body.reason));});
app.post('/signals/:id/takedown/complete',auth.authRequired,auth.requireRole('admin'),(req,res)=>{const s=store.signals.get(req.params.id);if(!s)return res.status(404).json({error:'not_found'});res.json(life.completeTakedown(s));});
app.post('/signals/:id/claim',(req,res)=>{const s=store.signals.get(req.params.id);if(!s)return res.status(404).json({error:'not_found'});res.json(life.claimByVenue(s,req.body.venue_id));});
app.post('/signals/:id/convert',(req,res)=>{const s=store.signals.get(req.params.id);if(!s)return res.status(404).json({error:'not_found'});const g={id:id('gig'),venue_id:s.venue_id,title:'Converted signal gig',borough:s.extracted.borough,styles:s.extracted.styles,starts_at:s.extracted.event_date,status:'draft'};store.gigs.set(g.id,g);res.json(life.convertToGig(s,g));});
app.get('/analytics/events',(req,res)=>res.json({types:EVENT_TYPES,events:store.events}));
app.get('/audit',(req,res)=>res.json(store.audit));
// federation
app.post('/federation/euroacts/import',(req,res)=>res.json(fed.importProfiles(fed.parseEuroActs(req.body.profiles||req.body))));
app.post('/federation/poleposition/import',(req,res)=>res.json(fed.importProfiles(fed.parsePolePositionCSV(typeof req.body==='string'?req.body:req.body.csv))));
module.exports=app;
