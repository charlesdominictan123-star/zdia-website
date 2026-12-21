const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=__dirname,dir=process.env.ZDIA_DATA_DIR||path.join(root,'data');
const password=process.env.ZDIA_ADMIN_PASSWORD;
if(!password||password.length<12){console.error('Set ZDIA_ADMIN_PASSWORD to at least 12 characters.');process.exit(1)}
const hash=s=>crypto.createHash('sha256').update(s).digest(), passHash=hash(password), sessions=new Map(), limits=new Map();
const seed=JSON.parse(fs.readFileSync(path.join(root,'seed.json'),'utf8'));
const token=process.env.ZDIA_GITHUB_TOKEN, repo=process.env.ZDIA_GITHUB_REPO, branch='zdia-content';
const remote=!!(token&&repo&&/^[\w.-]+\/[\w.-]+$/.test(repo));
fs.mkdirSync(dir,{recursive:true});
async function gh(endpoint,method='GET',data){const r=await fetch('https://api.github.com/repos/'+repo+endpoint,{method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','User-Agent':'ZDIA-editor','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})});if(!r.ok){const e=Error('Storage request failed');e.status=r.status;throw e}return r.status===204?{}:r.json()}
let ready;
async function initRemote(){if(!remote)return;if(!ready)ready=(async()=>{const meta=await gh('');if(!meta.private)throw Error('Storage repository must be private');try{await gh('/git/ref/heads/'+branch)}catch(e){if(e.status!==404)throw e;const ref=await gh('/git/ref/heads/'+encodeURIComponent(meta.default_branch));await gh('/git/refs','POST',{ref:'refs/heads/'+branch,sha:ref.object.sha})}})().catch(e=>{ready=null;throw e});return ready}
async function readFile(name,fallback){if(remote){await initRemote();try{const f=await gh('/contents/'+name+'?ref='+branch);const blob=f.encoding==='base64'?f:await gh('/git/blobs/'+f.sha);return JSON.parse(Buffer.from(blob.content,'base64').toString('utf8'))}catch(e){if(e.status===404)return structuredClone(fallback);throw e}}const f=path.join(dir,name);return fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):structuredClone(fallback)}
async function writeFile(name,value){const json=JSON.stringify(value,null,2);if(remote){await initRemote();let sha;try{sha=(await gh('/contents/'+name+'?ref='+branch)).sha}catch(e){if(e.status!==404)throw e}await gh('/contents/'+name,'PUT',{message:'Update ZDIA '+name,content:Buffer.from(json).toString('base64'),branch,...(sha?{sha}:{})});return}const f=path.join(dir,name);fs.writeFileSync(f+'.tmp',json);fs.renameSync(f+'.tmp',f)}
let queue=Promise.resolve();function serial(fn){const p=queue.then(fn);queue=p.catch(()=>{});return p}
async function site(){const old=await readFile('site.json',seed);const keys=['contentVersion','title','brand','heroMedia','eyebrow','tagline','intro','about','mission','homeStory','solutionsIntro','contactIntro','leaders','features','programs','why','connected','pillars','principles','ranks','promotion','promotionProcess','conduct','conductGroups'];const merged={...seed,...old,...(!old.contentVersion?Object.fromEntries(keys.map(k=>[k,seed[k]])): {})};if(old.contentVersion===2){merged.contentVersion=3;const blossom=seed.leaders.find(x=>x.name==='ZDIA_Blossom');if(blossom&&!merged.leaders.some(x=>/administrator/i.test(x.role)))merged.leaders=[...merged.leaders,blossom]}return merged}
function session(req){const t=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('zdia_session='))?.slice(13);const s=sessions.get(t);if(s&&s.expires>Date.now())return {token:t,...s};if(t)sessions.delete(t);return null}
function send(res,status,data,type='application/json'){res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"frame-ancestors 'self'"});res.end(type==='application/json'?JSON.stringify(data):data)}
async function body(req){let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>9*1024*1024)throw Error('Too large');chunks.push(c)}return JSON.parse(Buffer.concat(chunks).toString()||'{}')}
function originOK(req){try{return !!req.headers.origin&&new URL(req.headers.origin).host===req.headers.host}catch{return false}}
function authorized(req){const s=session(req);return s&&originOK(req)&&req.headers['x-csrf-token']===s.csrf?s:null}
function limited(req,key,max,ms){const id=key+':'+req.socket.remoteAddress,now=Date.now();let v=limits.get(id);if(!v||v.until<now){v={count:0,until:now+ms};limits.set(id,v)}v.count++;return v.count>max}
setInterval(()=>{const n=Date.now();for(const [k,v] of limits)if(v.until<n)limits.delete(k);for(const [k,v] of sessions)if(v.expires<n)sessions.delete(k)},60000).unref();
const email=s=>typeof s==='string'&&s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const url=s=>typeof s==='string'&&s.length<=2048&&(s===''||(/^https:\/\//i.test(s)&&!/\s/.test(s)&&(()=>{try{return !!new URL(s).hostname}catch{return false}})()));
const image=s=>typeof s==='string'&&s.length<=2000000&&(s===''||url(s)||/^\/assets\/(hero\.png|badge\.png|site-icon\.png|mission\.png|about\.png|founder\.png|blossom\.png|placeholder\.jpg)$/.test(s)||/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s));
function valid(d){if(!d||typeof d!=='object')return false;for(const k of ['title','brand','eyebrow','tagline','intro','about','mission','solutionsIntro','contactIntro'])if(typeof d[k]!=='string'||d[k].length>12000)return false;
for(const k of ['joinLabel','contactLabel'])if(d[k]!==undefined&&(typeof d[k]!=='string'||!d[k].trim()||d[k].length>60))return false;
if(d.homeStory!==undefined&&(typeof d.homeStory!=='string'||d.homeStory.length>12000))return false;
for(const k of ['heroImage','badgeImage','aboutImage'])if(!image(d[k]))return false;
for(const k of ['accent','background','textColor'])if(!/^#[0-9a-f]{6}$/i.test(d[k]))return false;
if(!['video','image'].includes(d.heroMedia)||!['system','serif','mono'].includes(d.font)||!['full','compact'].includes(d.heroStyle)||!email(d.contactEmail)||!url(d.joinUrl)||!url(d.robloxUrl))return false;
const txt=(s,n)=>typeof s==='string'&&s.length<=n;
const arr=(a,f)=>Array.isArray(a)&&a.length<=60&&a.every(f);
if(d.contentVersion!==3||!['pillars','principles','promotion','promotionProcess','conductGroups'].every(k=>arr(d[k],x=>x&&txt(x.title,150)&&txt(x.text,3000)))||!['ranks','conduct'].every(k=>arr(d[k],x=>x&&txt(x.group,150)&&txt(x.title,150)&&txt(x.text,3000))))return false;
if(!d.conduct.every(x=>d.conductGroups.some(g=>g.title===x.group)))return false;
return arr(d.leaders,x=>x&&txt(x.name,100)&&txt(x.role,100)&&image(x.image)&&url(x.url))&&['programs','features','why','connected'].every(k=>arr(d[k],x=>x&&txt(x.title,150)&&txt(x.text,3000)))&&arr(d.links,x=>x&&txt(x.label,100)&&url(x.url))&&arr(d.policies,x=>x&&txt(x.title,100)&&url(x.url))&&Array.isArray(d.homeSections)&&d.homeSections.length===5&&new Set(d.homeSections.map(x=>x.id)).size===5&&d.homeSections.every(x=>['features','about','why','connected','recruitment'].includes(x.id)&&typeof x.visible==='boolean')}
const assets=new Set(['music.js','wallpaper-poster.jpg','site-icon.png','hero.png','badge.png','mission.png','about.png','founder.png','blossom.png','placeholder.jpg']);

function engagementCookie(req,name){
 const token=crypto.createHmac('sha256',passHash).update('zdia-engagement:'+name).digest('hex');
 const found=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1);
 return {token,present:found===token};
}
function setEngagementCookie(res,name,token,age){
 res.setHeader('Set-Cookie',name+'='+token+'; HttpOnly; SameSite=Lax; Path=/; Max-Age='+age+(process.env.ZDIA_SECURE_COOKIE==='1'?'; Secure':''));
}

const pages=new Set(['/','/about','/solutions','/contact','/ranks','/conduct','/terms','/privacy','/accessibility','/home-backup','/portal','/signup','/login','/join']);
http.createServer(async(req,res)=>{try{
const p=new URL(req.url,'http://localhost').pathname.replace(/\/$/,'')||'/',m=req.method;
if((m==='GET'||m==='HEAD')&&p==='/media/zdia-wallpaper.mp4'){const file=path.join(root,'zdia-wallpaper.mp4'),size=fs.statSync(file).size;let start=0,end=size-1;const range=req.headers.range;if(range){const match=/^bytes=(\d*)-(\d*)$/.exec(range);if(!match||(!match[1]&&!match[2])){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end()}if(!match[1])start=Math.max(0,size-Number(match[2]));else{start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]))}if(start>end||start>=size){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end()}}const headers={'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':end-start+1,'Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff',...(range?{'Content-Range':'bytes '+start+'-'+end+'/'+size}:{})};res.writeHead(range?206:200,headers);if(m==='HEAD')return res.end();return fs.createReadStream(file,{start,end}).pipe(res)}
if(m==='GET'&&p==='/fonts/montserrat.woff2'){res.writeHead(200,{'Content-Type':'font/woff2','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'});return res.end(fs.readFileSync(path.join(root,'montserrat.woff2')))}
if(m==='GET'&&p==='/media/zdia-background.mp3')return send(res,200,fs.readFileSync(path.join(root,'zdia-background.mp3')),'audio/mpeg');
if(m==='GET'&&(pages.has(p)||/^\/pages\/[a-z0-9-]{1,80}$/.test(p)))return send(res,200,fs.readFileSync(path.join(root,'index.html')),'text/html; charset=utf-8');
if(m==='GET'&&p==='/admin')return send(res,200,fs.readFileSync(path.join(root,'admin.html')),'text/html; charset=utf-8');
if(m==='GET'&&p.startsWith('/assets/')){const f=p.slice(8);if(assets.has(f))return send(res,200,fs.readFileSync(path.join(root,f)),f.endsWith('.js')?'text/javascript; charset=utf-8':f.endsWith('.jpg')?'image/jpeg':'image/png')}

if(m==='POST'&&(p==='/api/engagement/visit'||p==='/api/engagement/like')){
 if(!originOK(req))return send(res,403,{error:'Invalid origin'});
 if(limited(req,'engagement',1200,60000))return send(res,429,{error:'Try again later'});
 const visit=p.endsWith('/visit'), name=visit?'zdia_visit':'zdia_like', cookie=engagementCookie(req,name);
 const changed=visit?!cookie.present:true;
 const counts=await serial(async()=>{
  const c=await readFile('engagement.json',{visits:0,likes:0});
  if(changed){if(visit)c.visits++;else c.likes=Math.max(0,c.likes+(cookie.present?-1:1));await writeFile('engagement.json',c)}
  return c;
 });
 const active=visit||!cookie.present;
 if(changed)setEngagementCookie(res,name,active?cookie.token:'',active?(visit?1800:31536000):0);
 return send(res,200,{...counts,liked:visit?engagementCookie(req,'zdia_like').present:active});
}

if(m==='GET'&&p==='/api/site')return send(res,200,await site());
if(m==='GET'&&p==='/api/session'){const s=session(req);return send(res,200,{authenticated:!!s,csrf:s?.csrf,storage:remote?'GitHub private branch':process.env.ZDIA_DATA_DIR?'Configured disk':'Local instance (may reset)'})}

if(p.startsWith('/api/account/'))return accountHandler(req,res,m,p);
if(m==='GET'&&['/member-login','/login.css','/login.js'].includes(p)){
 const file=p==='/member-login'?'login.html':p.slice(1);
 const type=file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8';
 res.writeHead(200,{'Content-Type':type});return res.end(require('fs').readFileSync(require('path').join(__dirname,file)));
}
if(m==='POST'&&p==='/api/login'){if(!originOK(req))return send(res,403,{error:'Invalid origin'});if(limited(req,'login',12,60000))return send(res,429,{error:'Try again in one minute'});const b=await body(req);if(typeof b.password!=='string'||!crypto.timingSafeEqual(hash(b.password),passHash))return send(res,401,{error:'Incorrect password'});
const t=crypto.randomBytes(32).toString('hex'),csrf=crypto.randomBytes(24).toString('hex');sessions.set(t,{csrf,expires:Date.now()+28800000});res.setHeader('Set-Cookie','zdia_session='+t+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800'+(process.env.ZDIA_SECURE_COOKIE==='1'?'; Secure':''));return send(res,200,{csrf})}
if(m==='GET'&&p==='/api/inbox'){if(!session(req))return send(res,401,{error:'Sign in again'});return send(res,200,await readFile('inbox.json',[]))}
if((m==='PUT'&&p==='/api/site')||(m==='POST'&&(p==='/api/logout'||p==='/api/inbox/delete'))){
const s=authorized(req);if(!s)return send(res,403,{error:'Sign in again'});
if(p==='/api/logout'){sessions.delete(s.token);res.setHeader('Set-Cookie','zdia_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return send(res,200,{ok:true})}
const b=await body(req);
if(p==='/api/site'){if(!valid(b))return send(res,400,{error:'Check content, links and images before saving'});await serial(()=>writeFile('site.json',b));return send(res,200,{ok:true})}
if(typeof b.id!=='string')return send(res,400,{error:'Invalid message'});await serial(async()=>{const a=await readFile('inbox.json',[]);await writeFile('inbox.json',a.filter(x=>x.id!==b.id))});return send(res,200,{ok:true})
}
if(m==='POST'&&['/api/contact','/api/subscribe'].includes(p)){
if(!originOK(req))return send(res,403,{error:'Invalid origin'});if(limited(req,'forms',12,600000))return send(res,429,{error:'Please try again later'});const b=await body(req);if(!email(b.email))return send(res,400,{error:'Enter a valid email'});
if(p==='/api/contact'){const validName=x=>typeof x==='string'&&x.trim().length>0&&x.length<=50;if(!validName(b.firstName)||!validName(b.lastName)||typeof b.country!=='string'||!/^[A-Z]{2}$/.test(b.country)||typeof b.phone!=='string'||!/[0-9]/.test(b.phone)||b.phone.length>40||typeof b.message!=='string'||!b.message.trim()||b.message.length>4000)return send(res,400,{error:'Enter your name, country, phone and message'});}
if(p==='/api/subscribe'&&!b.consent)return send(res,400,{error:'Consent is required'});
const entry={id:crypto.randomUUID(),type:p==='/api/contact'?'message':'subscription',email:b.email,name:p==='/api/contact'?(b.firstName.trim()+' '+b.lastName.trim()):'',phone:p==='/api/contact'?b.phone:'',country:p==='/api/contact'?b.country:'',message:p==='/api/contact'?b.message:'',date:new Date().toISOString()};
await serial(async()=>{const a=await readFile('inbox.json',[]);if(entry.type==='subscription'&&a.some(x=>x.type==='subscription'&&x.email.toLowerCase()===entry.email.toLowerCase()))return;a.unshift(entry);if(a.length>1000)throw Error('Inbox full');await writeFile('inbox.json',a)});return send(res,200,{ok:true})}
return send(res,404,{error:'Not found'});
}catch(e){console.error('Request failed:',e.message);return send(res,503,{error:'Request could not be completed. Check storage or try again.'})}
}).listen(process.env.PORT||3000,process.env.ZDIA_HOST||'0.0.0.0',()=>console.log('ZDIA running'));

const accountHandler=require('./accounts.cjs')({send,body,originOK,limited,readFile,writeFile,serial});
