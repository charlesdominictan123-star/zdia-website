const crypto=require('node:crypto');
module.exports=({send,body,originOK,limited,readFile,writeFile,serial})=>{
 const sessions=new Map();
 const token=()=>crypto.randomBytes(32).toString('hex');
 const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
 const hash=p=>{const salt=crypto.randomBytes(16).toString('hex');return salt+':'+crypto.scryptSync(p,salt,64).toString('hex')};
 const verify=(p,h)=>{try{const [salt,key]=h.split(':');const a=crypto.scryptSync(p,salt,64),b=Buffer.from(key,'hex');return a.length===b.length&&crypto.timingSafeEqual(a,b)}catch{return false}};
 const cookie=req=>(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('zdia_member='))?.slice(12);
 const setCookie=(res,t)=>res.setHeader('Set-Cookie','zdia_member='+t+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(t?86400:0)+(process.env.NODE_ENV==='production'?'; Secure':''));
 const current=req=>{const k=cookie(req),v=sessions.get(k);if(!v||v.until<Date.now()){sessions.delete(k);return null}return v.email};
 const emailOf=x=>typeof x==='string'?x.trim().toLowerCase():'';
 const validEmail=x=>x.length<=254&&/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(x);
 const validPass=x=>typeof x==='string'&&x.length>=12&&x.length<=256;
 const load=()=>readFile('accounts.json',{accounts:[]});
 const start=(res,email)=>{const t=token();sessions.set(t,{email,until:Date.now()+86400000});setCookie(res,t)};
 return async(req,res,m,p)=>{
  if(m==='GET'&&p==='/api/account/me')return send(res,200,{email:current(req)});
  if(m!=='POST')return send(res,405,{error:'Method not allowed'});
  if(!originOK(req))return send(res,403,{error:'Invalid origin'});
  if(limited(req,'account',20,60000))return send(res,429,{error:'Please try again later'});
  let b;try{b=await body(req)}catch{return send(res,400,{error:'Invalid request'})}
  const email=emailOf(b.email),password=b.password;
  if(p==='/api/account/logout'){sessions.delete(cookie(req));setCookie(res,'');return send(res,200,{ok:true})}
  if(!validEmail(email)||!validPass(password))return send(res,400,{error:'Enter a valid email and a password of at least 12 characters.'});
  return serial(async()=>{
   const db=await load();const user=db.accounts.find(x=>x.email===email);
   if(p==='/api/account/register'){
    if(user)return send(res,409,{error:'An account already exists with that email.'});
    const recovery=token();db.accounts.push({email,password:hash(password),recovery:digest(recovery)});
    await writeFile('accounts.json',db);start(res,email);return send(res,200,{email,recovery});
   }
   if(p==='/api/account/login'){
    if(!user||!verify(password,user.password))return send(res,401,{error:'Invalid email or password.'});
    start(res,email);return send(res,200,{email});
   }
   if(p==='/api/account/reset'){
    if(!user||typeof b.recovery!=='string'||digest(b.recovery)!==user.recovery)return send(res,401,{error:'Invalid email or recovery code.'});
    const recovery=token();user.password=hash(password);user.recovery=digest(recovery);
    await writeFile('accounts.json',db);
    for(const [k,v] of sessions)if(v.email===email)sessions.delete(k);
    return send(res,200,{recovery});
   }
   return send(res,404,{error:'Not found'});
  });
 };
};
