
class Store{constructor(){this.users=new Map();this.venues=new Map();this.gigs=new Map();this.bookings=new Map();this.escrows=new Map();this.reviews=[];this.incidents=[];this.signals=new Map();this.sources=new Map();this.posts=[];this.events=[];this.audit=[];this.webhooks=new Set();this.otps=new Map();}}
module.exports={store:new Store()};
