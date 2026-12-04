// Relay backend: zero npm dependencies. Needs Node 22+ (uses built-in node:sqlite).
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
try{for(const l of fs.readFileSync('.env','utf8').split('\n')){const m=l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);if(m&&!process.env[m[1]])process.env[m[1]]=m[2]}}catch{}
const E=process.env,PORT=+E.PORT||3000,BASE=E.BASE_URL||`http://localhost:${PORT}`;
const UP=path.join(__dirname,'uploads'),PUB=path.join(__dirname,'public');fs.mkdirSync(UP,{recursive:true});
const db=new DatabaseSync(E.DB_PATH||'relay.db');
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,name TEXT,pass TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user INTEGER,exp INTEGER);
CREATE TABLE IF NOT EXISTS workspaces(id INTEGER PRIMARY KEY,name TEXT);
CREATE TABLE IF NOT EXISTS members(ws INTEGER,email TEXT,user INTEGER,role TEXT,status TEXT,PRIMARY KEY(ws,email));
CREATE TABLE IF NOT EXISTS videos(id INTEGER PRIMARY KEY,ws INTEGER,title TEXT,descr TEXT,tags TEXT,kw TEXT,status TEXT DEFAULT 'draft',platforms TEXT DEFAULT '[]',file TEXT,mime TEXT,scheduled_at INTEGER,views INTEGER DEFAULT 0,likes INTEGER DEFAULT 0,error TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS connections(ws INTEGER,platform TEXT,access TEXT,refresh TEXT,exp INTEGER,account TEXT,PRIMARY KEY(ws,platform));
CREATE TABLE IF NOT EXISTS comments(id INTEGER PRIMARY KEY,ws INTEGER,platform TEXT,ext_id TEXT UNIQUE,video TEXT,body TEXT,date TEXT,replied INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS oauth_state(state TEXT PRIMARY KEY,ws INTEGER,platform TEXT,exp INTEGER);`);
const q=(s,...a)=>db.prepare(s).all(...a),one=(s,...a)=>db.prepare(s).get(...a),run=(s,...a)=>db.prepare(s).run(...a);
const now=()=>Math.floor(Date.now()/1000);
// ---- roles
const ROLES=['Owner','Admin','Editor','Social','Viewer'];
const PERM={read:ROLES,edit:['Owner','Admin','Editor','Social'],publish:['Owner','Admin','Social'],team:['Owner','Admin'],connect:['Owner','Admin'],ai:['Owner','Admin','Editor','Social']};
// ---- helpers
const hash=p=>{const s=crypto.randomBytes(16).toString('hex');return s+':'+crypto.scryptSync(p,s,64).toString('hex')};
const check=(p,h)=>{const[s,k]=h.split(':');return crypto.timingSafeEqual(Buffer.from(k,'hex'),crypto.scryptSync(p,s,64))};
const json=(r,c,o,h={})=>{r.writeHead(c,{'content-type':'application/json',...h});r.end(JSON.stringify(o))};
const body=req=>new Promise((ok,no)=>{let b='';req.on('data',d=>{b+=d;if(b.length>1e6){no(new Error('Body too large'));req.destroy()}});req.on('end',()=>{try{ok(b?JSON.parse(b):{})}catch{no(new Error('Invalid JSON'))}})});
const cookie=req=>Object.fromEntries((req.headers.cookie||'').split(';').map(s=>s.trim().split('=')).filter(a=>a[0]));
function auth(req){const t=cookie(req).sid;if(!t)return null;const s=one('SELECT * FROM sessions WHERE token=? AND exp>?',t,now());return s?one('SELECT id,email,name FROM users WHERE id=?',s.user):null}
function ctx(req,u){const ws=+req.headers['x-workspace']||null;const list=q('SELECT w.id,w.name,m.role FROM members m JOIN workspaces w ON w.id=m.ws WHERE m.user=? AND m.status=\'active\'',u.id);const w=list.find(x=>x.id==ws)||list[0];return{list,w}}
function startSession(res,uid){const t=crypto.randomBytes(32).toString('hex');run('INSERT INTO sessions VALUES(?,?,?)',t,uid,now()+7*86400);return{'set-cookie':`sid=${t}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${7*86400}${BASE.startsWith('https')?'; Secure':''}`}}
function attachInvites(u){for(const m of q('SELECT ws FROM members WHERE email=? AND status=\'pending\'',u.email))run('UPDATE members SET user=?,status=\'active\' WHERE ws=? AND email=?',u.id,m.ws,u.email)}
// ---- OAuth providers (fill keys in .env)
const OA={youtube:{auth:'https://accounts.google.com/o/oauth2/v2/auth',token:'https://oauth2.googleapis.com/token',id:E.GOOGLE_CLIENT_ID,sec:E.GOOGLE_CLIENT_SECRET,scope:'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/youtube.force-ssl',extra:{access_type:'offline',prompt:'consent'}},
instagram:{auth:'https://www.facebook.com/v19.0/dialog/oauth',token:'https://graph.facebook.com/v19.0/oauth/access_token',id:E.META_APP_ID,sec:E.META_APP_SECRET,scope:'instagram_basic,instagram_content_publish,pages_show_list',extra:{}},
tiktok:{auth:'https://www.tiktok.com/v2/auth/authorize/',token:'https://open.tiktokapis.com/v2/oauth/token/',id:E.TIKTOK_CLIENT_KEY,sec:E.TIKTOK_CLIENT_SECRET,scope:'user.info.basic,video.upload,video.publish',extra:{},idKey:'client_key'}};
async function freshToken(ws,platform){const c=one('SELECT * FROM connections WHERE ws=? AND platform=?',ws,platform);if(!c)throw new Error(platform+' is not connected');
 if(c.exp&&c.exp>now()+60)return c.access;if(!c.refresh)return c.access;const p=OA[platform];
 const r=await fetch(p.token,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:p.id,client_secret:p.sec,refresh_token:c.refresh,grant_type:'refresh_token'})});const j=await r.json();
 if(!j.access_token)throw new Error('Token refresh failed. Reconnect '+platform);run('UPDATE connections SET access=?,exp=? WHERE ws=? AND platform=?',j.access_token,now()+(j.expires_in||3600),ws,platform);return j.access_token}
// ---- publishers (YouTube implemented; others need platform approval and are intentionally explicit)
const PUB_={
 async youtube(v){const tok=await freshToken(v.ws,'youtube');const f=path.join(UP,v.file);const size=fs.statSync(f).size;
  const init=await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',{method:'POST',headers:{authorization:'Bearer '+tok,'content-type':'application/json','x-upload-content-length':size,'x-upload-content-type':v.mime||'video/*'},body:JSON.stringify({snippet:{title:v.title,description:v.descr+'\n\n'+v.tags,tags:(v.kw||'').split(',').map(s=>s.trim()).filter(Boolean)},status:{privacyStatus:'private'}})});
  if(!init.ok)throw new Error('YouTube init failed: '+init.status+' '+await init.text());
  const put=await fetch(init.headers.get('location'),{method:'PUT',headers:{'content-length':size},body:fs.createReadStream(f),duplex:'half'});
  if(!put.ok)throw new Error('YouTube upload failed: '+put.status);return'uploaded as private, review it in YouTube Studio'},
 async instagram(){throw new Error('Instagram publishing needs a public video URL and Meta app review. Adapter not implemented yet')},
 async tiktok(){throw new Error('TikTok publishing needs Content Posting API approval. Adapter not implemented yet')}};
async function publish(v){const pl=JSON.parse(v.platforms),errs=[];for(const p of pl){try{if(!PUB_[p])throw new Error('Unsupported platform '+p);await PUB_[p](v)}catch(e){errs.push(p+': '+e.message)}}
 run('UPDATE videos SET status=?,error=? WHERE id=?',errs.length?'failed':'published',errs.join(' | ')||null,v.id)}
setInterval(async()=>{for(const v of q('SELECT * FROM videos WHERE status=\'scheduled\' AND scheduled_at<=? AND file IS NOT NULL',now())){run('UPDATE videos SET status=\'publishing\' WHERE id=?',v.id);publish(v).catch(e=>run('UPDATE videos SET status=\'failed\',error=? WHERE id=?',e.message,v.id))}},30000);
// ---- analytics + comment sync (YouTube)
async function syncYouTube(ws){const tok=await freshToken(ws,'youtube');const h={authorization:'Bearer '+tok};
 const ch=await(await fetch('https://www.googleapis.com/youtube/v3/channels?part=statistics,contentDetails&mine=true',{headers:h})).json();const it=ch.items?.[0];if(!it)throw new Error('No YouTube channel found');
 const s=it.statistics;run('UPDATE connections SET account=? WHERE ws=? AND platform=\'youtube\'',JSON.stringify({subs:+s.subscriberCount,views:+s.viewCount,videos:+s.videoCount}),ws);
 const cm=await(await fetch('https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&allThreadsRelatedToChannelId='+it.id+'&maxResults=50',{headers:h})).json();
 for(const c of cm.items||[]){const t=c.snippet.topLevelComment.snippet;run('INSERT OR IGNORE INTO comments(ws,platform,ext_id,video,body,date,replied) VALUES(?,?,?,?,?,?,?)',ws,'YouTube',c.id,c.snippet.videoId||'',t.textDisplay,t.publishedAt.slice(0,10),c.snippet.totalReplyCount>0?1:0)}}
// ---- AI (server side only, key never reaches the browser)
async function ai(kind,input){if(!E.ANTHROPIC_API_KEY)throw Object.assign(new Error('AI is not configured. Set ANTHROPIC_API_KEY in .env'),{code:503});
 const T={titles:'Write 8 distinct video titles under 70 characters.',description:'Write a clear video description of about 120 words.',hashtags:'Suggest 12 relevant hashtags.',keywords:'Suggest 15 search keywords, comma separated.',ideas:'Suggest 10 specific video ideas with one line each.',niches:'Recommend 5 content niches with a short reason each.',times:'Suggest best posting times with the reasoning. State clearly these are general guidelines, not account data.'};
 if(!T[kind])throw Object.assign(new Error('Unknown AI tool'),{code:400});
 const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'x-api-key':E.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01','content-type':'application/json'},body:JSON.stringify({model:E.AI_MODEL||'claude-sonnet-5-5',max_tokens:900,system:'You help social media creators. '+T[kind]+' Reply with only the result.',messages:[{role:'user',content:String(input||'').slice(0,2000)}]})});
 const j=await r.json();if(!r.ok)throw new Error(j.error?.message||'AI request failed');return j.content.map(c=>c.text||'').join('')}
// ---- router
const MIME={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml'};
const vOut=v=>({id:v.id,title:v.title,desc:v.descr,tags:v.tags,kw:v.kw,status:v.status,platforms:JSON.parse(v.platforms),hasFile:!!v.file,scheduledAt:v.scheduled_at,views:v.views,likes:v.likes,error:v.error,created:v.created});
async function api(req,res,url){const m=req.method,p=url.pathname;
 if(p=='/api/auth/register'&&m=='POST'){const b=await body(req);if(!/^\S+@\S+\.\S+$/.test(b.email||'')||(b.password||'').length<8)return json(res,400,{error:'Use a valid email and a password of 8+ characters.'});
  const email=b.email.toLowerCase();if(one('SELECT 1 FROM users WHERE email=?',email))return json(res,409,{error:'An account with this email already exists.'});
  const id=Number(run('INSERT INTO users(email,name,pass) VALUES(?,?,?)',email,b.name||email.split('@')[0],hash(b.password)).lastInsertRowid);const u={id,email};attachInvites(u);
  if(!one('SELECT 1 FROM members WHERE user=?',id)){const w=Number(run('INSERT INTO workspaces(name) VALUES(?)',(b.name||'My')+'’s workspace').lastInsertRowid);run('INSERT INTO members VALUES(?,?,?,?,?)',w,email,id,'Owner','active')}
  return json(res,200,{ok:true},startSession(res,id))}
 if(p=='/api/auth/login'&&m=='POST'){const b=await body(req);const u=one('SELECT * FROM users WHERE email=?',(b.email||'').toLowerCase());if(!u||!check(b.password||'',u.pass))return json(res,401,{error:'Email or password is incorrect.'});attachInvites(u);return json(res,200,{ok:true},startSession(res,u.id))}
 if(p=='/api/auth/logout'&&m=='POST'){const t=cookie(req).sid;if(t)run('DELETE FROM sessions WHERE token=?',t);return json(res,200,{ok:true},{'set-cookie':'sid=; Path=/; Max-Age=0'})}
 const u=auth(req);
 if(p=='/api/oauth/callback'||p.startsWith('/api/oauth/')&&p.endsWith('/callback')){const platform=p.split('/')[3];const st=one('SELECT * FROM oauth_state WHERE state=? AND exp>?',url.searchParams.get('state')||'',now());if(!st||st.platform!=platform||!u){res.writeHead(302,{location:'/#settings'});return res.end()}
  const o=OA[platform];const r=await fetch(o.token,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({[o.idKey||'client_id']:o.id,client_secret:o.sec,code:url.searchParams.get('code'),grant_type:'authorization_code',redirect_uri:`${BASE}/api/oauth/${platform}/callback`})});const j=await r.json();
  if(j.access_token){run('INSERT OR REPLACE INTO connections VALUES(?,?,?,?,?,?)',st.ws,platform,j.access_token,j.refresh_token||null,now()+(j.expires_in||3600),null);run('DELETE FROM oauth_state WHERE state=?',st.state)}
  res.writeHead(302,{location:'/#settings'});return res.end()}
 if(!u)return json(res,401,{error:'Please sign in.'});
 const {list,w}=ctx(req,u);if(!w)return json(res,403,{error:'No workspace.'});const can=a=>PERM[a].includes(w.role);const deny=()=>json(res,403,{error:'Your role can’t do this.'});
 if(p=='/api/me')return json(res,200,{user:u,workspaces:list,current:w,connections:q('SELECT platform,account FROM connections WHERE ws=?',w.id).map(c=>({platform:c.platform,account:c.account?JSON.parse(c.account):null})),aiEnabled:!!E.ANTHROPIC_API_KEY,providers:Object.fromEntries(Object.entries(OA).map(([k,v])=>[k,!!(v.id&&v.sec)]))});
 if(p=='/api/videos'&&m=='GET')return json(res,200,q('SELECT * FROM videos WHERE ws=? ORDER BY id DESC',w.id).map(vOut));
 if(p=='/api/videos'&&m=='POST'){if(!can('edit'))return deny();const b=await body(req);if(!(b.title||'').trim())return json(res,400,{error:'Add a title.'});const id=Number(run('INSERT INTO videos(ws,title,descr,tags,kw,platforms,created) VALUES(?,?,?,?,?,?,?)',w.id,b.title.trim(),b.desc||'',b.tags||'',b.kw||'',JSON.stringify(b.platforms||[]),now()).lastInsertRowid);return json(res,200,vOut(one('SELECT * FROM videos WHERE id=?',id)))}
 let mm=p.match(/^\/api\/videos\/(\d+)(\/file|\/schedule|\/publish)?$/);
 if(mm){const v=one('SELECT * FROM videos WHERE id=? AND ws=?',+mm[1],w.id);if(!v)return json(res,404,{error:'Video not found.'});
  if(!mm[2]&&m=='GET')return json(res,200,vOut(v));
  if(!mm[2]&&m=='PATCH'){if(!can('edit'))return deny();const b=await body(req);run('UPDATE videos SET title=?,descr=?,tags=?,kw=?,platforms=?,status=? WHERE id=?',b.title??v.title,b.desc??v.descr,b.tags??v.tags,b.kw??v.kw,JSON.stringify(b.platforms??JSON.parse(v.platforms)),['draft'].includes(b.status)?'draft':v.status,v.id);return json(res,200,vOut(one('SELECT * FROM videos WHERE id=?',v.id)))}
  if(!mm[2]&&m=='DELETE'){if(!can('edit'))return deny();if(v.file)fs.rmSync(path.join(UP,v.file),{force:true});run('DELETE FROM videos WHERE id=?',v.id);return json(res,200,{ok:true})}
  if(mm[2]=='/file'&&m=='PUT'){if(!can('edit'))return deny();const mime=req.headers['content-type']||'';if(!mime.startsWith('video/'))return json(res,415,{error:'Only video files are accepted.'});const max=+E.MAX_UPLOAD_MB||2048;const name=crypto.randomUUID()+'.bin';let n=0,bad=false;const ws_=fs.createWriteStream(path.join(UP,name));
   req.on('data',d=>{n+=d.length;if(n>max*1048576&&!bad){bad=true;req.destroy();ws_.destroy();fs.rmSync(path.join(UP,name),{force:true})}});
   await new Promise(r=>{req.pipe(ws_);ws_.on('finish',r);ws_.on('close',r)});if(bad)return json(res,413,{error:'File is larger than '+max+' MB.'});
   if(v.file)fs.rmSync(path.join(UP,v.file),{force:true});run('UPDATE videos SET file=?,mime=? WHERE id=?',name,mime,v.id);return json(res,200,vOut(one('SELECT * FROM videos WHERE id=?',v.id)))}
  if(mm[2]=='/schedule'&&m=='POST'){if(!can('publish'))return deny();const b=await body(req);const t=Math.floor(new Date(b.at).getTime()/1000);if(!t||t<now())return json(res,400,{error:'Pick a time in the future.'});if(!v.file)return json(res,400,{error:'Upload the video file first.'});if(!JSON.parse(v.platforms).length)return json(res,400,{error:'Select at least one platform.'});run('UPDATE videos SET status=\'scheduled\',scheduled_at=?,error=NULL WHERE id=?',t,v.id);return json(res,200,vOut(one('SELECT * FROM videos WHERE id=?',v.id)))}
  if(mm[2]=='/publish'&&m=='POST'){if(!can('publish'))return deny();if(!v.file)return json(res,400,{error:'Upload the video file first.'});run('UPDATE videos SET status=\'publishing\' WHERE id=?',v.id);publish(v).catch(()=>{});return json(res,202,{ok:true})}}
 if(p=='/api/analytics'){const vs=q('SELECT * FROM videos WHERE ws=?',w.id);const c=q('SELECT platform,account FROM connections WHERE ws=?',w.id);return json(res,200,{totals:{views:vs.reduce((a,v)=>a+v.views,0),likes:vs.reduce((a,v)=>a+v.likes,0),published:vs.filter(v=>v.status=='published').length},platforms:c.map(x=>({platform:x.platform,...(x.account?JSON.parse(x.account):{})})),top:vs.sort((a,b)=>b.views-a.views).slice(0,5).map(vOut)})}
 if(p=='/api/sync'&&m=='POST'){if(!can('connect'))return deny();try{await syncYouTube(w.id);return json(res,200,{ok:true})}catch(e){return json(res,400,{error:e.message})}}
 if(p=='/api/comments')return json(res,200,q('SELECT id,platform,video,body,date,replied FROM comments WHERE ws=? ORDER BY date DESC',w.id));
 mm=p.match(/^\/api\/comments\/(\d+)$/);if(mm&&m=='PATCH'){if(!can('publish'))return deny();const b=await body(req);run('UPDATE comments SET replied=? WHERE id=? AND ws=?',b.replied?1:0,+mm[1],w.id);return json(res,200,{ok:true})}
 if(p=='/api/team'&&m=='GET')return json(res,200,q('SELECT email,role,status FROM members WHERE ws=?',w.id));
 if(p=='/api/team'&&m=='POST'){if(!can('team'))return deny();const b=await body(req);const e=(b.email||'').toLowerCase();if(!/^\S+@\S+\.\S+$/.test(e)||!ROLES.includes(b.role)||b.role=='Owner')return json(res,400,{error:'Enter a valid email and role.'});const user=one('SELECT id FROM users WHERE email=?',e);run('INSERT OR REPLACE INTO members VALUES(?,?,?,?,?)',w.id,e,user?.id||null,b.role,user?'active':'pending');return json(res,200,{ok:true,note:'Invite saved. Email sending is not set up, so ask them to register with this address.'})}
 mm=p.match(/^\/api\/team\/(.+)$/);if(mm&&m=='PATCH'){if(!can('team'))return deny();const b=await body(req);if(!ROLES.includes(b.role)||b.role=='Owner')return json(res,400,{error:'Invalid role.'});run('UPDATE members SET role=? WHERE ws=? AND email=? AND role!=\'Owner\'',b.role,w.id,decodeURIComponent(mm[1]));return json(res,200,{ok:true})}
 mm=p.match(/^\/api\/connect\/(\w+)\/start$/);if(mm){if(!can('connect'))return deny();const o=OA[mm[1]];if(!o)return json(res,404,{error:'Unknown platform.'});if(!o.id||!o.sec)return json(res,400,{error:'Add the '+mm[1]+' keys to .env first (see README).'});
  const st=crypto.randomBytes(16).toString('hex');run('INSERT INTO oauth_state VALUES(?,?,?,?)',st,w.id,mm[1],now()+600);
  const a=new URLSearchParams({[o.idKey||'client_id']:o.id,redirect_uri:`${BASE}/api/oauth/${mm[1]}/callback`,response_type:'code',scope:o.scope,state:st,...o.extra});return json(res,200,{url:o.auth+'?'+a})}
 if(p=='/api/ai'&&m=='POST'){if(!can('ai'))return deny();const b=await body(req);try{return json(res,200,{text:await ai(b.kind,b.input)})}catch(e){return json(res,e.code||500,{error:e.message})}}
 json(res,404,{error:'Not found.'})}
http.createServer(async(req,res)=>{const url=new URL(req.url,BASE);
 try{if(url.pathname.startsWith('/api/'))return await api(req,res,url);
  let f=path.normalize(path.join(PUB,url.pathname=='/'?'index.html':url.pathname));if(!f.startsWith(PUB)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('Not found')}
  res.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream','x-content-type-options':'nosniff'});fs.createReadStream(f).pipe(res)}
 catch(e){console.error(e);if(!res.headersSent)json(res,500,{error:'Something went wrong on the server.'})}}).listen(PORT,()=>console.log('Relay running at '+BASE));
