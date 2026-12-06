const {store}=require('../store');
module.exports={list:()=>[...store.gigs.values()],get:id=>store.gigs.get(id)};
