
const {WebSocketServer}=require('ws');
function attachGateway(server){const wss=new WebSocketServer({server,path:'/ws'});const subs=new Map();
 wss.on('connection',ws=>{ws.channels=new Set();ws.on('message',raw=>{try{const m=JSON.parse(raw);if(m.type==='subscribe'&&m.channel){ws.channels.add(m.channel);if(!subs.has(m.channel))subs.set(m.channel,new Set());subs.get(m.channel).add(ws);ws.send(JSON.stringify({type:'subscribed',channel:m.channel}));}}catch(e){}});ws.on('close',()=>subs.forEach(s=>s.delete(ws)));});
 function broadcast(channels,payload){let n=0;for(const ch of channels){for(const ws of subs.get(ch)||[]){ws.send(JSON.stringify({channel:ch,...payload}));n++;}}return n;}
 return{wss,broadcast};}
module.exports={attachGateway};
