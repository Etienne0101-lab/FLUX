
function parseRobots(txt){const groups=[];let cur=null;for(const line of String(txt).split('\n')){const t=line.trim();if(/^user-agent:/i.test(t)){cur={agent:t.split(':')[1].trim().toLowerCase(),disallow:[],allow:[]};groups.push(cur);}else if(cur&&/^disallow:/i.test(t))cur.disallow.push(t.split(':')[1].trim());else if(cur&&/^allow:/i.test(t))cur.allow.push(t.split(':')[1].trim());}return groups;}
function isAllowed(robotsTxt,path,agent='fluxbot'){const groups=parseRobots(robotsTxt);const g=groups.find(x=>x.agent===agent)||groups.find(x=>x.agent==='*');if(!g)return true;if(g.allow.some(p=>p&&path.startsWith(p)))return true;return !g.disallow.some(p=>p&&path.startsWith(p));}
module.exports={parseRobots,isAllowed};
