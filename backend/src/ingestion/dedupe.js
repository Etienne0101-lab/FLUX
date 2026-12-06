
const {contentHash,normalizeText}=require('../util');const {store}=require('../store');
function isDuplicateHash(hash,now=new Date()){for(const s of store.signals.values()){if(s.content_hash===hash&&(now-new Date(s.created_at))<24*36e5)return s;}return null;}
function clusterKey(ext,text){return[ (ext.venue_name||'').toLowerCase(), ext.event_date||'', normalizeText(text).split(' ').filter(w=>w.length>3).slice(0,6).join(' ')].join('|');}
function dedupe(signal,ext,now=new Date()){const dup=isDuplicateHash(signal.content_hash,now);if(dup){dup.source_count=(dup.source_count||1)+1;dup.sources=[...new Set([...(dup.sources||[dup.source_id]),signal.source_id])];return{duplicate:true,canonical:dup,reason:'content_hash_24h',source_count:dup.source_count};}
 const key=clusterKey(ext,signal.raw_text);for(const s of store.signals.values()){if(s.cluster_key===key){s.source_count=(s.source_count||1)+1;s.sources=[...new Set([...(s.sources||[s.source_id]),signal.source_id])];return{duplicate:true,canonical:s,reason:'cluster',source_count:s.source_count};}}
 signal.cluster_key=key;signal.source_count=1;signal.sources=[signal.source_id];return{duplicate:false};}
module.exports={isDuplicateHash,clusterKey,dedupe};
