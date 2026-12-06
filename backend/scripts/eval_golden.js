
const golden=require('../src/ingestion/golden.json');const {extract}=require('../src/ingestion/extractor');const now=new Date('2026-12-04T12:00:00Z');
let TP=0,FP=0,FN=0,TN=0;const misses=[];
for(const g of golden){const e=extract(g.text,now);const pred=e.is_gig;
 if(pred&&g.is_gig)TP++;else if(pred&&!g.is_gig){FP++;misses.push({id:g.id,kind:'FP',conf:e.confidence});}else if(!pred&&g.is_gig){FN++;misses.push({id:g.id,kind:'FN',conf:e.confidence,kw:e.keywords});}else TN++;}
const P=TP/(TP+FP||1),R=TP/(TP+FN||1);
console.log(JSON.stringify({n:golden.length,TP,FP,FN,TN,precision:+P.toFixed(3),recall:+R.toFixed(3),f1:+(2*P*R/(P+R||1)).toFixed(3),misses},null,2));
