
const {store}=require('../store');const {track}=require('../analytics/events');
function expiryFor(sig){if(sig.extracted&&sig.extracted.event_date)return new Date(new Date(sig.extracted.event_date).getTime()+24*36e5);return new Date(new Date(sig.created_at).getTime()+7*24*36e5);}
function sweepExpiry(now=new Date()){const out=[];for(const s of store.signals.values()){if(['published','pending_review'].includes(s.status)&&now>=expiryFor(s)){s.status='expired';track('signal.expired',{signal_id:s.id});out.push(s.id);}}return out;}
function claimByVenue(sig,venueId){sig.status='venue_claimed';sig.venue_id=venueId;track('signal.venue_claimed',{signal_id:sig.id});return sig;}
function convertToGig(sig,gig){sig.status='converted_to_gig';sig.gig_id=gig.id;track('signal.converted_to_gig',{signal_id:sig.id});return sig;}
function requestTakedown(sig,reason,now=new Date()){sig.takedown={reason,requested_at:now.toISOString(),due_at:new Date(now.getTime()+72*36e5).toISOString(),sla_hours:72};store.audit.push({action:'takedown_requested',signal_id:sig.id,at:now.toISOString(),reason});track('signal.takedown_requested',{signal_id:sig.id});return sig;}
function completeTakedown(sig,now=new Date()){sig.status='taken_down';sig.takedown.completed_at=now.toISOString();sig.takedown.within_sla=now<=new Date(sig.takedown.due_at);store.audit.push({action:'takedown_completed',signal_id:sig.id,at:now.toISOString(),within_sla:sig.takedown.within_sla});track('signal.takedown_completed',{signal_id:sig.id});return sig;}
module.exports={expiryFor,sweepExpiry,claimByVenue,convertToGig,requestTakedown,completeTakedown};
