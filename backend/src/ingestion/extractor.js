
// Rule-based extractor implementing spec 5.6.3 schema. LLM extractor is a seam (see llm.js).
const POSITIVE=['go-go','gogo','go go','dancers wanted','dancer wanted','casting','now hiring dancers','hiring dancers','gogo dancers','go-go dancers','dance gig','dancers needed','seeking dancers','audition'];
const NEGATIVE=['go-go juice','gogo gadget','go go gadget','go-go boots fashion','gogo bar tour','historical tour','juice cleanse','energy drink','gadget','go-go dancer costume','costume for sale','halloween costume'];
const NIGHTLIFE=['club','bar','lounge','nightclub','rooftop','venue','speakeasy','cabaret'];
const BOROUGHS={'manhattan':['manhattan','midtown','chelsea','hell\'s kitchen','lower east side','les','harlem','soho','tribeca','east village','west village','upper west','times square'],'Brooklyn':['brooklyn','williamsburg','bushwick','greenpoint','park slope','bed-stuy','flatbush','bay ridge'],'Queens':['queens','astoria','flushing','jamaica','long island city','lic','ridgewood','sunnyside'],'Bronx':['bronx','south bronx','fordham','riverdale'],'Staten Island':['staten island','st. george','tottenville']};
const STYLES=['go-go','gogo','hip-hop','hip hop','house','pole','aerial','burlesque','freestyle','heels','latin'];
function span(text,needle,field){const i=text.toLowerCase().indexOf(needle);return i<0?null:{field,text:text.slice(i,i+needle.length),start:i,end:i+needle.length};}
function resolveDate(text,now){const t=text.toLowerCase();const d=new Date(now);
 const m=t.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);if(m)return m[0];
 const m2=t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);if(m2){const y=m2[3]?+m2[3]:d.getFullYear();return new Date(y,+m2[1]-1,+m2[2]).toISOString().slice(0,10);}
 if(/\btonight\b|\btoday\b/.test(t))return d.toISOString().slice(0,10);
 if(/\btomorrow\b/.test(t)){d.setDate(d.getDate()+1);return d.toISOString().slice(0,10);}
 const days={sunday:0,monday:1,tuesday:2,wednesday:3,thursday:4,friday:5,saturday:6};
 for(const[name,idx]of Object.entries(days)){const re=new RegExp(`\\b(this|next)?\\s*${name}\\b`);const mm=t.match(re);if(mm){const cur=d.getDay();let add=(idx-cur+7)%7;if(mm[1]==='next')add+=7;if(add===0&&mm[1]!=='this')add=7;d.setDate(d.getDate()+add);return d.toISOString().slice(0,10);}}
 if(/\bthis weekend\b|\bsaturday\b/.test(t))return null; return null;}
function normalizeRate(text){const m=text.match(/\$\s?(\d+(?:\.\d+)?)\s*(?:\/|per\s*)?(night|shift|hour|hr|set|event)?/i)||text.match(/(\d+)\s*(?:dollars)?\s*(?:\/|per\s*)(night|shift|hour|hr)/i);
 if(!m)return null;let amt=+m[1];let period=(m[2]||'shift').toLowerCase();if(period==='hr')period='hour';let perShift=period==='hour'?amt*4:amt;return{amount:amt,currency:'USD',period,per_shift_cents:Math.round(perShift*100),raw:m[0]};}
function extract(rawText,now=new Date()){const text=String(rawText);const low=text.toLowerCase();const spans=[];
 const negative_matches=NEGATIVE.filter(k=>low.includes(k));negative_matches.forEach(k=>{const s=span(text,k,'negative');if(s)spans.push(s);});
 const posHits=POSITIVE.filter(k=>low.includes(k));posHits.forEach(k=>{const s=span(text,k,'keyword');if(s)spans.push(s);});
 const nightlife=NIGHTLIFE.some(k=>low.includes(k));
 // is_gig: a gogo-specific term, or dancers-wanted/casting + nightlife context; negatives veto unless a strong hiring phrase co-occurs
 const gogoTerm=posHits.some(k=>k.includes('go'));const hiring=posHits.some(k=>['dancers wanted','dancer wanted','casting','hiring','dancers needed','seeking dancers','audition','now hiring'].some(h=>k.includes(h)));
 let is_gig=(gogoTerm||(hiring&&nightlife));
 if(negative_matches.length&&!(hiring&&nightlife&&gogoTerm))is_gig=false;
 if(negative_matches.length&&!posHits.some(k=>k.includes('wanted')||k.includes('hiring')))is_gig=false;
 let borough=null,neighborhood=null;for(const[b,hoods]of Object.entries(BOROUGHS)){for(const h of hoods){if(low.includes(h)){borough=b==='manhattan'?'Manhattan':b;neighborhood=h;const s=span(text,h,'borough');if(s)spans.push(s);break;}}if(borough)break;}
 const event_date=is_gig?resolveDate(text,now):null;if(event_date){const s=span(text,'tonight','event_date')||span(text,'tomorrow','event_date');}
 const timeM=text.match(/\b(\d{1,2}(?::\d{2})?\s*(?:pm|am))\b/i);
 const pay=normalizeRate(text);if(pay)spans.push({field:'pay',text:pay.raw,start:text.indexOf(pay.raw),end:text.indexOf(pay.raw)+pay.raw.length});
 const styles=STYLES.filter(s=>low.includes(s)).map(s=>s==='gogo'?'go-go':s);
 const venueM=text.match(/(?:at|@)\s+([A-Z][A-Za-z0-9'& ]{2,30}?)(?:\s+in\b|\s+on\b|,|\.|$)/);const venue_name=venueM?venueM[1].trim():null;if(venue_name)spans.push({field:'venue_name',text:venue_name,start:text.indexOf(venue_name),end:text.indexOf(venue_name)+venue_name.length});
 const contactM=text.match(/[\w.+-]+@[\w-]+\.[\w.]+/)||text.match(/DM\s+@?[\w.]+/i);
 let confidence=0;if(is_gig)confidence=0.45+Math.min(0.2,posHits.length*0.07)+(borough?0.12:0)+(event_date?0.1:0)+(pay?0.08:0)+(venue_name?0.05:0);
 if(negative_matches.length)confidence=Math.min(confidence,0.3);if(!is_gig)confidence=Math.min(0.4,negative_matches.length?0.15:0.25);
 return{is_gig,venue_name,borough,neighborhood,event_date,start_time:timeM?timeM[1]:null,pay,styles:[...new Set(styles)],requirements:/21\+|must be 21|experience/i.test(text)?text.match(/[^.]*?(21\+|must be 21|experience)[^.]*\.?/i)[0].trim():null,contact:contactM?contactM[0]:null,evidence_spans:spans,confidence:+confidence.toFixed(2),negative_matches,keywords:posHits};}
function classify(ext){if(!ext.is_gig||ext.confidence<0.60)return{decision:'discard',status:'discarded'};if(ext.confidence>=0.85)return{decision:'auto_publish',status:'published'};return{decision:'review',status:'pending_review'};}
module.exports={extract,classify,POSITIVE,NEGATIVE,BOROUGHS,resolveDate,normalizeRate};
