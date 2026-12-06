
const {fuzzyScore}=require('../util');const {store}=require('../store');const {id}=require('../util');
function resolveVenue(ext,boroughHint){ // exact handle/name -> fuzzy (lev+trigram) -> proximity -> provisional
 const venues=[...store.venues.values()];const name=ext.venue_name;
 if(name){for(const v of venues)if(v.handle&&ext.contact&&v.handle===ext.contact.replace('@',''))return{venue:v,match:'exact_handle',score:1};
  for(const v of venues)if(v.name.toLowerCase()===name.toLowerCase())return{venue:v,match:'exact_name',score:1};
  let best=null,bs=0;for(const v of venues){let s=fuzzyScore(name,v.name);if(boroughHint&&v.borough===boroughHint)s+=0.05;if(s>bs){bs=s;best=v;}}
  if(best&&bs>=0.72)return{venue:best,match:'fuzzy',score:+bs.toFixed(2)};}
 const prov={id:id('ven'),name:name||'Unknown Venue (provisional)',borough:boroughHint||ext.borough||null,provisional:true,claimed:false,created_at:new Date().toISOString()};store.venues.set(prov.id,prov);return{venue:prov,match:'provisional',score:0};}
module.exports={resolveVenue};
