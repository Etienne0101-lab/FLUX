
const crypto=require('crypto');
function haversineKm(a,b){const R=6371,d=Math.PI/180;const dLat=(b.lat-a.lat)*d,dLng=(b.lng-a.lng)*d;const s=Math.sin(dLat/2)**2+Math.cos(a.lat*d)*Math.cos(b.lat*d)*Math.sin(dLng/2)**2;return 2*R*Math.asin(Math.sqrt(s));}
function geohash(lat,lng,prec=5){const chars='0123456789bcdefghjkmnpqrstuvwxyz';let idx=0,bit=0,even=true,out='',loLng=-180,hiLng=180,loLat=-90,hiLat=90;while(out.length<prec){if(even){const mid=(loLng+hiLng)/2;if(lng>=mid){idx=idx*2+1;loLng=mid;}else idx*=2;}else{const mid=(loLat+hiLat)/2;if(lat>=mid){idx=idx*2+1;loLat=mid;}else idx*=2;}even=!even;if(++bit===5){out+=chars[idx];bit=0;idx=0;}}return out;}
function levenshtein(a,b){a=a.toLowerCase();b=b.toLowerCase();const m=a.length,n=b.length,dp=Array.from({length:m+1},(_,i)=>[i,...Array(n).fill(0)]);for(let j=0;j<=n;j++)dp[0][j]=j;for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return dp[m][n];}
function trigrams(s){s='  '+s.toLowerCase()+' ';const t=new Set();for(let i=0;i<s.length-2;i++)t.add(s.slice(i,i+3));return t;}
function trigramSim(a,b){const x=trigrams(a),y=trigrams(b);let inter=0;x.forEach(v=>{if(y.has(v))inter++});return (2*inter)/(x.size+y.size||1);}
function fuzzyScore(a,b){const lev=1-levenshtein(a,b)/Math.max(a.length,b.length,1);return Math.max(lev,trigramSim(a,b));}
function contentHash(text){return crypto.createHash('sha256').update(String(text).toLowerCase().replace(/\s+/g,' ').trim()).digest('hex');}
function normalizeText(t){return String(t).toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();}
const id=p=>p+'_'+crypto.randomBytes(6).toString('hex');
module.exports={haversineKm,geohash,levenshtein,trigramSim,fuzzyScore,contentHash,normalizeText,id};
