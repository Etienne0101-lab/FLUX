
const {store}=require('../store');const {id}=require('../util');const {isAllowed}=require('./robots');
const TIERS={T1:'official_api',T2:'venue_authorized',T3:'public_web_polite',T4:'dancer_screenshot_ocr',T5:'partner_feed'};
const FIXTURE_POSTS=[{source:'fixture',text:'Go-go dancers wanted at Neon Room in Williamsburg, Brooklyn this Friday 10pm $250/night DM @neonroom'},{source:'fixture',text:'Now hiring gogo dancers for rooftop club in Astoria Queens tomorrow night $60/hr'}];
function registerSource(s){if(!TIERS[s.tier])throw new Error('bad tier');const src={id:id('src'),enabled:true,created_at:new Date().toISOString(),...s};store.sources.set(src.id,src);return src;}
async function fetchSource(src){ // adapters against fixtures/mocks only — no live scraping
 if(src.tier==='T3'&&src.robots_txt!==undefined&&!isAllowed(src.robots_txt,src.path||'/'))return{blocked:true,reason:'robots.txt',posts:[]};
 return{blocked:false,posts:FIXTURE_POSTS.map(p=>({...p,source_id:src.id}))};}
module.exports={TIERS,registerSource,fetchSource,FIXTURE_POSTS};
