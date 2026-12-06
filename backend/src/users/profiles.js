// FPR (Flux Portable Reputation) profile schema + helpers
const FPR_SCHEMA={reliability:'0-100',completed_gigs:'int',no_shows:'int',avg_rating:'0-5',styles:'string[]',boroughs:'string[]',source:'flux|euroacts|pole_position',verified:'bool'};
function emptyFPR(){return{reliability:100,completed_gigs:0,no_shows:0,avg_rating:null,styles:[],source:'flux',verified:false};}
function recomputeReliability(f){return Math.max(0,100-(f.no_shows||0)*10);}
module.exports={FPR_SCHEMA,emptyFPR,recomputeReliability};
