
const jwt=require('jsonwebtoken');const {store}=require('../store');const {track}=require('../analytics/events');
const SECRET=process.env.JWT_SECRET||'dev-secret-change-me';const ROLES=['dancer','venue','producer','admin'];
function requestOtp(phone){const code=process.env.NODE_ENV==='test'?'123456':String(Math.floor(100000+Math.random()*900000));store.otps.set(phone,{code,expires:Date.now()+10*60e3});track('user.otp_requested',{phone});return{code:process.env.NODE_ENV==='test'?code:undefined,expires_in:600};}
function verifyOtp(phone,code){const o=store.otps.get(phone);if(!o||o.expires<Date.now()||o.code!==String(code))return null;store.otps.delete(phone);let user=[...store.users.values()].find(u=>u.phone===phone);if(!user){user={id:'usr_'+phone.replace(/\D/g,'').slice(-10),phone,role:'dancer',created_at:new Date().toISOString()};store.users.set(user.id,user);track('user.registered',{userId:user.id});}track('user.otp_verified',{userId:user.id});return{user,token:sign(user)};}
function sign(u){return jwt.sign({sub:u.id,role:u.role},SECRET,{expiresIn:'7d'});}
function authRequired(req,res,next){const h=req.headers.authorization||'';if(!h.startsWith('Bearer '))return res.status(401).json({error:'unauthorized'});try{const d=jwt.verify(h.slice(7),SECRET);req.user={id:d.sub,role:d.role};next();}catch(e){return res.status(401).json({error:'invalid_token'});}}
function requireRole(...roles){return(req,res,next)=>{if(!req.user)return res.status(401).json({error:'unauthorized'});if(!roles.includes(req.user.role))return res.status(403).json({error:'forbidden',need:roles});next();};}
module.exports={requestOtp,verifyOtp,sign,authRequired,requireRole,ROLES,SECRET};
