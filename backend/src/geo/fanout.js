
const {haversineKm,geohash}=require('../util');const {track}=require('../analytics/events');
const BOROUGH_CENTERS={Manhattan:{lat:40.7831,lng:-73.9712},Brooklyn:{lat:40.6782,lng:-73.9442},Queens:{lat:40.7282,lng:-73.7949},Bronx:{lat:40.8448,lng:-73.8648},"Staten Island":{lat:40.5795,lng:-74.1502}};
function acceptanceWindow(gig,now=new Date()){const hrs=(new Date(gig.starts_at)-now)/36e5;return hrs<24?{type:'same_day',minutes:8}:{type:'standard',minutes:45};}
function overlaps(a,b){return a.some(w=>b.some(g=>w.day===g.day&&w.start<g.end&&g.start<w.end));}
function matchDancer(gig,dancer,now=new Date()){
 const center=BOROUGH_CENTERS[gig.borough];let dist=null;
 if(dancer.home&&center)dist=haversineKm(dancer.home,center);
 const boroughOk=(dancer.borough_coverage||[]).includes(gig.borough);
 const radiusOk=dist!==null&&(dancer.travel_radius_km??25)>=dist;
 const availOk=!(dancer.availability&&gig.availability)||overlaps(dancer.availability,gig.availability);
 const styleOk=!(gig.styles&&dancer.styles)||gig.styles.some(s=>dancer.styles.includes(s));
 const matched=(boroughOk||radiusOk)&&availOk; // style is ranking signal, not hard gate
 return{matched,distance_km:dist===null?null:+dist.toFixed(2),boroughOk,radiusOk,availOk,styleOk,score:(matched?50:0)+(styleOk?30:0)+(dist!==null?Math.max(0,20-dist):0)};
}
function channelsFor(gig){return[`gig:borough:${gig.borough.toLowerCase().replace(/ /g,'-')}`,`gig:geohash:${geohash(gig.lat??BOROUGH_CENTERS[gig.borough].lat,gig.lng??BOROUGH_CENTERS[gig.borough].lng)}`,...(gig.styles||[]).map(s=>`gig:style:${s.toLowerCase().replace(/ /g,'-')}`)];}
function fanout(gig,dancers,now=new Date()){const win=acceptanceWindow(gig,now);const matches=dancers.map(d=>({dancer_id:d.id,...matchDancer(gig,d,now)})).filter(m=>m.matched).sort((a,b)=>b.score-a.score);const out={gig_id:gig.id,channels:channelsFor(gig),acceptance_window:win,matches,expanded:false};track('fanout.sent',{gig_id:gig.id,count:matches.length});return out;}
function autoExpand(prev,gig,dancers,now=new Date()){ // after window elapses with no accept: widen radius & boroughs
 const widened=dancers.map(d=>({...d,travel_radius_km:(d.travel_radius_km??25)+10,borough_coverage:[...new Set([...(d.borough_coverage||[]),gig.borough])]}));const out=fanout(gig,widened,now);out.expanded=true;out.expansion={radius_bonus_km:10,borough_added:gig.borough};track('fanout.expanded',{gig_id:gig.id});return out;}
module.exports={BOROUGH_CENTERS,acceptanceWindow,matchDancer,channelsFor,fanout,autoExpand};
