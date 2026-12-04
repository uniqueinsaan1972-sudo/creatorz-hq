// Connects the Phase 1 UI to the real backend (Phases 2-5). Loaded after app.js.
let ME=null,CONN=[],ANA=null;
async function api(path,opt={}){const r=await fetch('/api'+path,{credentials:'same-origin',...opt,headers:{'x-workspace':ME?.current?.id||'',...(opt.json?{'content-type':'application/json'}:{}),...opt.headers},body:opt.json?JSON.stringify(opt.json):opt.body});
 let d={};try{d=await r.json()}catch{}if(!r.ok)throw Object.assign(new Error(d.error||'Request failed'),{status:r.status});return d}
const toVid=v=>({id:v.id,t:v.title,st:v.status,pl:v.platforms,d:v.scheduledAt?new Date(v.scheduledAt*1000).toLocaleDateString('en',{month:'short',day:'numeric'}):'—',len:v.hasFile?'file':'—',v:v.views,l:v.likes,desc:v.desc,tags:v.tags,kw:v.kw,err:v.error,at:v.scheduledAt});
async function load(){const[v,t,c,a]=await Promise.all([api('/videos'),api('/team'),api('/comments'),api('/analytics')]);
 vids=v.map(toVid);team=t.map(m=>[m.email.split('@')[0],m.email,m.role,m.status]);comments=c.map(x=>[x.platform,x.video||'—',x.body,x.date,x.replied?'replied':'unreplied',x.id]);ANA=a}
function loginScreen(mode='login'){document.body.insertAdjacentHTML('beforeend',`<div class="ov" id="lg" style="background:var(--bg)"><div class="md"><h2>${mode=='login'?'Sign in to Relay':'Create your account'}</h2>${mode=='register'?'<label for="ln">Name</label><input id="ln">':''}<label for="le">Email</label><input id="le" type="email" autocomplete="email"><label for="lp">Password</label><input id="lp" type="password" autocomplete="${mode=='login'?'current-password':'new-password'}" placeholder="8+ characters"><div class="err" id="lerr"></div><div class="ft"><button class="btn" id="lsw">${mode=='login'?'Create account':'I have an account'}</button><button class="btn p" id="lgo">${mode=='login'?'Sign in':'Create account'}</button></div></div></div>`);
 $('#lsw').onclick=()=>{$('#lg').remove();loginScreen(mode=='login'?'register':'login')};
 const go_=async()=>{try{await api('/auth/'+mode,{method:'POST',json:{email:$('#le').value,password:$('#lp').value,name:$('#ln')?.value}});$('#lg').remove();boot()}catch(e){$('#lerr').textContent=e.message}};$('#lgo').onclick=go_;$('#lp').onkeydown=e=>{if(e.key=='Enter')go_()}}
async function boot(){try{ME=await api('/me')}catch(e){if(e.status==401)return loginScreen();return toast(e.message)}
 await load();document.querySelector('.badge').textContent='Live workspace';$('#wsn').textContent=ME.current.name;$('#wsl').textContent=ME.current.name[0];
 wss.length=0;ME.workspaces.forEach(w=>wss.push([w.name,w.name[0]]));wsMenu();
 document.querySelector('.me b').textContent=ME.user.name;document.querySelector('.me small').textContent=ME.current.role;
 if(!$('#lo')){$('.me').insertAdjacentHTML('beforeend','<button class="btn s" id="lo">Sign out</button>');$('#lo').onclick=async()=>{await api('/auth/logout',{method:'POST'});location.reload()}}
 render(true)}
const reload=async()=>{try{await load();render(true)}catch(e){toast(e.message)}};
// Overview, analytics and calendar from real data
const real=`<span class="mu sm">From your workspace</span>`;
P.overview=()=>{const pub=vids.filter(v=>v.st=='published'),sch=vids.filter(v=>v.st=='scheduled'),yt=ANA.platforms.find(p=>p.platform=='youtube');
 return `<div class="ph"><div><h1>Overview</h1><p>${real}</p></div><button class="btn p" onclick="go('studio')">Quick upload</button></div>
 <div class="g g4">${[['Total video views',fmt(ANA.totals.views),'Synced from connected platforms'],['Subscribers',yt?.subs!=null?fmt(yt.subs):'—',yt?'YouTube':'Connect YouTube in Settings'],['Published videos',pub.length,''],['Connected platforms',ME.connections.length+' of 3',ME.connections.map(c=>c.platform).join(', ')||'None yet']].map(s=>`<div class="card stat"><span>${s[0]}</span><b>${s[1]}</b><span class="mu">${s[2]}</span></div>`).join('')}</div>
 <div class="g g2 mt"><div class="card"><h2>Upcoming scheduled posts</h2>${sch.map(v=>`<div class="row">${thumb(v)}<div class="grow"><div class="tr">${esc(v.t)}</div><div class="mu sm">${v.at?new Date(v.at*1000).toLocaleString():''} · ${v.pl.join(', ')}</div></div></div>`).join('')||'<div class="empty"><b>Nothing scheduled</b>Schedule a video from the Video Library.</div>'}</div>
 <div class="card"><h2>Recent videos</h2>${vids.slice(0,5).map(v=>`<div class="row">${thumb(v)}<div class="grow"><div class="tr">${esc(v.t)}</div><div class="mu sm">${tag(v.st)}</div></div></div>`).join('')||'<div class="empty"><b>No videos yet</b>Upload your first video in Content Studio.</div>'}</div></div>`};
P.analytics=()=>`<div class="ph"><div><h1>Analytics</h1><p>${real}</p></div><button class="btn" id="sy">Sync from YouTube</button></div>
 ${ANA.platforms.length?`<div class="g g4">${ANA.platforms.map(p=>`<div class="card stat"><span>${p.platform}</span><b>${p.subs!=null?fmt(p.subs):'—'}</b><span class="mu">${p.views!=null?fmt(p.views)+' views':'Not synced yet'}</span></div>`).join('')}</div>`:`<div class="card empty"><b>No platforms connected</b>Connect a platform in Settings to see real numbers.</div>`}
 <div class="card mt"><h2>Top videos</h2><div class="tw"><table><tr><th>Video</th><th>Views</th><th>Likes</th></tr>${ANA.top.map(v=>`<tr><td>${esc(v.title)}</td><td>${fmt(v.views)}</td><td>${fmt(v.likes)}</td></tr>`).join('')||'<tr><td colspan=3 class="mu">No data yet.</td></tr>'}</table></div></div>`;
P.analytics.init=()=>$('#sy').onclick=async()=>{try{await api('/sync',{method:'POST'});ANA=await api('/analytics');await load();toast('Synced');render(true)}catch(e){toast(e.message)}};
P.calendar=()=>{const d=new Date(),y=d.getFullYear(),m=d.getMonth(),first=(new Date(y,m,1).getDay()+6)%7,days=new Date(y,m+1,0).getDate(),ev={};
 vids.filter(v=>v.at).forEach(v=>{const t=new Date(v.at*1000);if(t.getMonth()==m&&t.getFullYear()==y)(ev[t.getDate()]=ev[t.getDate()]||[]).push(v)});
 const c=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=>`<div class="h">${x}</div>`);for(let i=0;i<42;i++){const n=i-first+1,o=n<1||n>days;c.push(`<div class="${o?'o':''}">${o?'':n}${(ev[n]||[]).map(v=>`<span class="ev ${v.st=='published'?'':'b'}">${esc(v.t)}</span>`).join('')}</div>`)}
 return `<div class="ph"><div><h1>Calendar</h1><p>${d.toLocaleString('en',{month:'long',year:'numeric'})}</p></div></div><div class="cal">${c.join('')}</div>`};
// Content Studio: real save + upload
const _si=P.studio.init;P.studio.init=()=>{_si();$('#sv').onclick=async()=>{const t=$('#t').value.trim();if(!t){$('#ferr').textContent='Add a title before saving.';return}
 const b=$('#sv');b.disabled=true;b.textContent='Saving…';try{const v=await api('/videos',{method:'POST',json:{title:t,desc:$('#d').value,tags:$('#h').value,kw:$('#k').value,platforms:[...plSel]}});
  const f=$('#file').files[0];if(f)await api('/videos/'+v.id+'/file',{method:'PUT',body:f,headers:{'content-type':f.type}});fileName='';plSel.clear();await load();toast('Draft saved');go('library')}catch(e){$('#ferr').textContent=e.message;b.disabled=false;b.textContent='Save as draft'}}};
// Library detail: schedule / publish / delete
function detail(id){const v=vids.find(x=>x.id==id);modal(`<h2>${esc(v.t)}</h2><p>${tag(v.st)} <span class="mu sm">${v.pl.join(', ')||'No platforms selected'}</span></p>${v.err?`<p class="err">${esc(v.err)}</p>`:''}<p class="sm" style="margin-top:8px">${esc(v.desc)||'<span class="mu">No description.</span>'}</p><p class="sm" style="color:var(--bl)">${esc(v.tags)}</p>
 ${['draft','failed'].includes(v.st)?`<label for="sa">Schedule for</label><input id="sa" type="datetime-local"><div class="err" id="ser"></div>`:''}
 <div class="ft"><button class="btn" onclick="closeM()">Close</button><button class="btn" id="dl">Delete</button>${['draft','failed'].includes(v.st)?'<button class="btn" id="pn">Publish now</button><button class="btn p" id="sc">Schedule</button>':''}</div>`);
 const act=async f=>{try{await f();closeM();await load();render(true)}catch(e){const el=$('#ser');el?el.textContent=e.message:toast(e.message)}};
 $('#dl').onclick=()=>act(()=>api('/videos/'+id,{method:'DELETE'}));
 if($('#sc')){$('#sc').onclick=()=>act(()=>api('/videos/'+id+'/schedule',{method:'POST',json:{at:$('#sa').value}}));$('#pn').onclick=()=>act(async()=>{await api('/videos/'+id+'/publish',{method:'POST'});toast('Publishing started. Check status in a minute.')})}}
// Comments, team, settings, AI
P.comments.init=()=>document.querySelectorAll('[data-c]').forEach(b=>b.onclick=async()=>{const c=comments[b.dataset.c];try{await api('/comments/'+c[5],{method:'PATCH',json:{replied:c[4]!='replied'}});await reload()}catch(e){toast(e.message)}});
P.team.init=()=>{document.querySelectorAll('[data-r]').forEach(s=>s.onchange=async()=>{try{await api('/team/'+encodeURIComponent(team[s.dataset.r][1]),{method:'PATCH',json:{role:s.value}});toast('Role updated')}catch(e){toast(e.message)}});
 $('#inv').onclick=()=>{modal(`<h2>Invite a team member</h2><label for="ie">Email</label><input id="ie" type="email"><label for="ir">Role</label><select id="ir">${Object.entries(ROLES).filter(r=>r[0]!='Owner').map(([k,n])=>`<option value="${k}">${n}</option>`).join('')}</select><div class="err" id="ier"></div><div class="ft"><button class="btn" onclick="closeM()">Cancel</button><button class="btn p" id="isend">Save invite</button></div>`);
  $('#isend').onclick=async()=>{try{const r=await api('/team',{method:'POST',json:{email:$('#ie').value,role:$('#ir').value}});closeM();toast(r.note);await reload()}catch(e){$('#ier').textContent=e.message}}}};
const _se=P.settings.init;P.settings.init=()=>{_se();document.querySelectorAll('[data-cn]').forEach(b=>{const p=b.dataset.cn.toLowerCase(),on=ME.connections.find(c=>c.platform==p);if(on){b.textContent='Connected';b.disabled=true;b.previousElementSibling.lastElementChild.textContent='Connected'}
 b.onclick=async()=>{if(!OAP.includes(p))return toast(b.dataset.cn+' isn’t supported yet');try{location.href=(await api('/connect/'+p+'/start')).url}catch(e){toast(e.message)}}})};
const OAP=['youtube','instagram','tiktok'];
P.ai.init=()=>document.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{const a=AIT[b.dataset.a],kind=['titles','description','hashtags','keywords','ideas','niches','times'][b.dataset.a];
 modal(`<h2>${a[0]}</h2>${ME.aiEnabled?'':'<p class="err">AI isn’t configured on the server. Set ANTHROPIC_API_KEY in .env.</p>'}<label for="ai">Describe your video or channel</label><textarea id="ai" rows="3"></textarea><pre id="ao" class="sm" style="white-space:pre-wrap;margin-top:10px;font:inherit"></pre><div class="ft"><button class="btn" onclick="closeM()">Close</button><button class="btn p" id="ag">Generate</button></div>`);
 $('#ag').onclick=async()=>{const g=$('#ag');g.disabled=true;g.textContent='Generating…';$('#ao').textContent='';try{$('#ao').textContent=(await api('/ai',{method:'POST',json:{kind,input:$('#ai').value}})).text}catch(e){$('#ao').innerHTML='<span class="err">'+esc(e.message)+'</span>'}g.disabled=false;g.textContent='Generate'}});
boot();
