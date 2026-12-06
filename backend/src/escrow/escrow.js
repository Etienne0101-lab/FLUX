
const {store}=require('../store');const {track}=require('../analytics/events');const {id}=require('../util');
const TRANSITIONS={created:['funded','cancelled'],funded:['released','disputed','refunded'],disputed:['released','refunded'],released:[],refunded:[],cancelled:[]};
function createEscrow(booking,amount_cents){const e={id:id('esc'),booking_id:booking.id,amount_cents,status:'created',mode:'sandbox',created_at:new Date().toISOString(),history:[{to:'created',at:new Date().toISOString()}]};store.escrows.set(e.id,e);return e;}
function transition(e,to,reason){if(!TRANSITIONS[e.status].includes(to))throw new Error(`invalid escrow transition ${e.status}->${to}`);e.status=to;e.history.push({to,reason,at:new Date().toISOString()});track('escrow.'+to,{escrow_id:e.id});return e;}
function handleWebhook(event){ // idempotency: same event.id processed once
 if(store.webhooks.has(event.id))return{duplicate:true,processed:false};store.webhooks.add(event.id);track('escrow.webhook_received',{id:event.id});
 const e=[...store.escrows.values()].find(x=>x.id===event.data.escrow_id);if(!e)return{processed:false,error:'escrow_not_found'};
 if(event.type==='payment.succeeded'&&e.status==='created')transition(e,'funded','webhook');
 if(event.type==='payment.refunded'&&(e.status==='funded'||e.status==='disputed'))transition(e,'refunded','webhook');
 return{processed:true,duplicate:false,status:e.status};}
function autoReleaseDue(now=new Date()){const released=[];for(const b of store.bookings.values()){if(b.checked_out_at&&now-new Date(b.checked_out_at)>=2*36e5&&b.escrow_id){const e=store.escrows.get(b.escrow_id);if(e&&e.status==='funded'){transition(e,'released','auto_release_checkout_plus_2h');b.status='completed';track('booking.completed',{booking_id:b.id});released.push(e.id);}}}return released;}
function venueCancelFee(booking,now=new Date()){const hrs=(new Date(booking.starts_at)-now)/36e5;return hrs<24?{fee_pct:20,fee_cents:Math.round((booking.amount_cents||0)*0.20)}:{fee_pct:0,fee_cents:0};}
function markNoShow(booking){booking.status='no_show';const d=store.users.get(booking.dancer_id);if(d){d.fpr=d.fpr||{reliability:100};d.fpr.reliability=Math.max(0,(d.fpr.reliability??100)-10);d.fpr.no_shows=(d.fpr.no_shows||0)+1;}track('booking.no_show',{booking_id:booking.id});return booking;}
module.exports={createEscrow,transition,handleWebhook,autoReleaseDue,venueCancelFee,markNoShow,TRANSITIONS};
