
const {extract,classify}=require('./extractor');const {dedupe}=require('./dedupe');const {resolveVenue}=require('./entity');const {redact}=require('./pii');const {contentHash,id}=require('../util');const {store}=require('../store');const {track}=require('../analytics/events');const {expiryFor}=require('./lifecycle');
function ingest({raw_text,source_id,tier,source_type,feed_name,feed_id,item_link,item_guid,item_title,published_at},now=new Date()){const clean=redact(raw_text);const ext=extract(clean,now);const sig={id:id('sig'),raw_text:clean,source_id,tier:tier||'T3',content_hash:contentHash(clean),extracted:ext,created_at:now.toISOString(),label:'Unverified'};
 // Optional provenance (e.g. RSS RawPosts): tagged onto the signal, pipeline behaviour unchanged.
 if(source_type)sig.source_type=source_type;if(feed_name){sig.feed_name=feed_name;sig.feed=feed_name;}if(feed_id)sig.feed_id=feed_id;if(item_link)sig.item_link=item_link;if(item_guid)sig.item_guid=item_guid;if(item_title)sig.item_title=item_title;if(published_at)sig.published_at=published_at;
 const d=dedupe(sig,ext,now);if(d.duplicate){track('signal.ingested',{signal_id:sig.id,duplicate:true});return{signal:d.canonical,duplicate:true,reason:d.reason};}
 const res=resolveVenue(ext,ext.borough);sig.venue_id=res.venue.id;sig.entity_match=res;
 const c=classify(ext);sig.status=c.status;sig.decision=c.decision;sig.expires_at=expiryFor(sig).toISOString();
 store.signals.set(sig.id,sig);track('signal.ingested',{signal_id:sig.id});track(c.status==='published'?'signal.published':c.status==='pending_review'?'signal.queued_review':'signal.discarded',{signal_id:sig.id});return{signal:sig,duplicate:false};}
module.exports={ingest};
