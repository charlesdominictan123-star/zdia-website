const http=require('http'), fs=require('fs'), path=require('path'), crypto=require('crypto');
const root=__dirname, dataFile=path.join(root,'data','site.json');
const password=process.env.ZDIA_ADMIN_PASSWORD;
if(!password || password.length<12){console.error('Set ZDIA_ADMIN_PASSWORD to at least 12 characters.');process.exit(1)}
const hash=s=>crypto.createHash('sha256').update(s).digest();
const passwordHash=hash(password), sessions=new Map(), attempts=new Map();
fs.mkdirSync(path.dirname(dataFile),{recursive:true});
if(!fs.existsSync(dataFile))fs.copyFileSync(path.join(root,'seed.json'),dataFile);
const read=()=>JSON.parse(fs.readFileSync(dataFile,'utf8'));
function session(req){const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('zdia_session='))?.slice(13);const s=sessions.get(token);if(s&&s.expires>Date.now())return {token,...s};if(token)sessions.delete(token);return null}
function send(res,status,body,type='application/json'){res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(res.zdiaPublic ? {'Content-Security-Policy':"frame-ancestors 'self' https://*.wixstudio.com https://*.wixsite.com https://*.wix.com https://*.wixstatic.com"} : {'X-Frame-Options':'DENY'}),'Referrer-Policy':'strict-origin-when-cross-origin'});res.end(type==='application/json'?JSON.stringify(body):body)}
async function body(req){let n=0, chunks=[];for await(const c of req){n+=c.length;if(n>5*1024*1024)throw Error('Too large');chunks.push(c)}return JSON.parse(Buffer.concat(chunks).toString()||'{}')}
function validUrl(s){return typeof s==='string' && (s==='' || /^https:\/\/[^\s]+$/i.test(s))}
function validate(d){if(!d||typeof d!=='object')return false;for(const k of ['title','tagline','intro','about','contactEmail','joinUrl','robloxUrl','heroImage'])if(typeof d[k]!=='string'||d[k].length>(k==='heroImage'?4500000:12000))return false;
if(!validUrl(d.joinUrl)||!validUrl(d.robloxUrl)||!(/^(https:\/\/[^\s]+|data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+)?$/i.test(d.heroImage)))return false;
return Array.isArray(d.leaders)&&d.leaders.length<=30&&d.leaders.every(x=>x&&typeof x.name==='string'&&x.name.length<=100&&typeof x.role==='string'&&x.role.length<=100&&typeof x.image==='string'&&/^(https:\/\/[^\s]+|data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+)?$/i.test(x.image)&&validUrl(x.url))&&Array.isArray(d.programs)&&d.programs.length<=20&&d.programs.every(x=>x&&typeof x.title==='string'&&x.title.length<=100&&typeof x.text==='string'&&x.text.length<=2000)}
http.createServer(async(req,res)=>{try{
const u=new URL(req.url,'http://localhost'), p=u.pathname, method=req.method; res.zdiaPublic = p === '/';
if(method==='GET'&&p==='/api/site')return send(res,200,read());
if(method==='GET'&&(p==='/'||p==='/admin'||p==='/admin/'))return send(res,200,fs.readFileSync(path.join(root,p==='/'?'index.html':'admin.html')),'text/html; charset=utf-8');
if(method==='GET'&&p==='/api/session'){const s=session(req);return send(res,200,{authenticated:!!s,csrf:s?.csrf})}
if(method==='POST'&&p==='/api/login'){
const origin=req.headers.origin;if(!origin||new URL(origin).host!==req.headers.host)return send(res,403,{error:'Invalid origin'});
const ip=req.socket.remoteAddress, a=attempts.get(ip)||{count:0,until:Date.now()+60000};if(a.until<Date.now()){a.count=0;a.until=Date.now()+60000}if(a.count>=10)return send(res,429,{error:'Try again in one minute'});a.count++;attempts.set(ip,a);
const b=await body(req);if(typeof b.password!=='string'||!crypto.timingSafeEqual(hash(b.password),passwordHash))return send(res,401,{error:'Incorrect password'});
attempts.delete(ip);const token=crypto.randomBytes(32).toString('hex'),csrf=crypto.randomBytes(24).toString('hex');sessions.set(token,{csrf,expires:Date.now()+8*3600000});res.setHeader('Set-Cookie','zdia_session='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800'+(process.env.ZDIA_SECURE_COOKIE==='1'?'; Secure':''));return send(res,200,{csrf})}
if((method==='PUT'&&p==='/api/site')||(method==='POST'&&p==='/api/logout')){
const s=session(req);if(!s||req.headers['x-csrf-token']!==s.csrf||!req.headers.origin||new URL(req.headers.origin).host!==req.headers.host)return send(res,403,{error:'Sign in again'});
if(p==='/api/logout'){sessions.delete(s.token);res.setHeader('Set-Cookie','zdia_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return send(res,200,{ok:true})}
const d=await body(req);if(!validate(d))return send(res,400,{error:'Invalid site content or image URL'});
fs.copyFileSync(dataFile,dataFile+'.previous');fs.writeFileSync(dataFile+'.tmp',JSON.stringify(d,null,2));fs.renameSync(dataFile+'.tmp',dataFile);return send(res,200,{ok:true})}
return send(res,404,{error:'Not found'});
}catch(e){return send(res,400,{error:'Request could not be processed'})}}).listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('ZDIA running on port '+(process.env.PORT||3000)));
