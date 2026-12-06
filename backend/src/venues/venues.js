const {store}=require('../store');
module.exports={list:()=>[...store.venues.values()],get:id=>store.venues.get(id)};
