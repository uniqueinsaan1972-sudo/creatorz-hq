const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ic=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const PAGES=[['overview','Overview','<rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>'],['studio','Content Studio','<path d="M12 3v12M7 8l5-5 5 5M4 17v3h16v-3"/>'],['library','Video Library','<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>'],['publishing','Publishing','<path d="m22 2-7 20-4-9-9-4z"/>'],['calendar','Calendar','<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'],['analytics','Analytics','<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>'],['ai','AI Assistant','<path d="M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>'],['comments','Comments','<path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5.5A8 8 0 1 1 21 12z"/>'],['team','Team Management','<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6M17 5a3.5 3.5 0 0 1 0 6M22 20c0-3-1.5-4.5-4-5"/>'],['settings','Settings','<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>']];
const TH=['#1f7a5a,#2c6a9e','#2c6a9e,#1b4d6b','#3d8c6b,#8fb59a','#4a6f8a,#26475e','#2f8f83,#1c5a54','#5a7d6a,#2d4a3a'];
const thumb=(v)=>`<div class="th" style="background:linear-gradient(135deg,${TH[v.id%6]})">${ic('<path d="m9 7 8 5-8 5z" fill="currentColor"/>')}<i>${v.len}</i></div>`;
let vids=[
{id:1,t:'How I plan a month of content in one afternoon',st:'published',pl:['YouTube','Instagram'],d:'Mar 2',len:'12:40',v:48200,l:3100,desc:'A walkthrough of my batching workflow.',tags:'#planning #creator',kw:'content planning'},
{id:2,t:'Studio tour: small-room lighting setup',st:'published',pl:['YouTube'],d:'Feb 24',len:'8:15',v:31900,l:2200,desc:'Lighting on a budget.',tags:'#studio #lighting',kw:'lighting setup'},
{id:3,t:'5 editing shortcuts nobody tells you',st:'scheduled',pl:['TikTok','Instagram'],d:'Mar 9',len:'0:58',v:0,l:0,desc:'Quick edit tips.',tags:'#editing #tips',kw:'editing tips'},
{id:4,t:'Behind the scenes: channel rebrand',st:'draft',pl:[],d:'—',len:'6:02',v:0,l:0,desc:'',tags:'',kw:''},
{id:5,t:'Q&A: your questions on growing slowly',st:'scheduled',pl:['YouTube'],d:'Mar 12',len:'21:10',v:0,l:0,desc:'Answering viewer questions.',tags:'#qna',kw:'channel growth'},
{id:6,t:'Thumbnail teardown: what worked this year',st:'published',pl:['YouTube','TikTok'],d:'Feb 10',len:'10:22',v:22400,l:1800,desc:'Thumbnail lessons.',tags:'#thumbnails',kw:'thumbnail design'}];
const comments=[['YouTube','How I plan a month of content…','The batching tip saved me hours. Do you use a template?','Mar 3','unreplied'],['Instagram','How I plan a month of content…','Love this. Which calendar app is that?','Mar 3','replied'],['YouTube','Studio tour: small-room lighting…','Could you link the exact lights?','Mar 1','unreplied'],['TikTok','Thumbnail teardown…','Number 3 is such a good point.','Feb 28','replied'],['YouTube','Studio tour: small-room lighting…','Great video, thanks!','Feb 26','unreplied']];
let team=[['Nadia Khan','nadia@example.com','Owner','active'],['Imran Shah','imran@example.com','Admin','active'],['Sara Ali','sara@example.com','Editor','active'],['Bilal Ahmed','bilal@example.com','Social','active'],['Hina Raza','hina@example.com','Viewer','pending']];
const ROLES={Owner:'Owner',Admin:'Admin',Editor:'Editor',Social:'Social Media Manager',Viewer:'Viewer'};
const notes=['Draft “Behind the scenes” was saved 2 hours ago','“5 editing shortcuts” is scheduled for Mar 9','Hina Raza hasn’t accepted the invite yet'];
const fmt=n=>n>=1e3?(n/1e3).toFixed(n>=1e4?0:1)+'K':n;
function toast(m){const t=$('#toast');t.textContent=m;t.classList.remove('hid');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.add('hid'),2400)}
function modal(h,wide){$('#modal').innerHTML=`<div class="ov" onclick="if(event.target===this)closeM()"><div class="md" role="dialog" aria-modal="true">${h}</div></div>`}
function closeM(){$('#modal').innerHTML=''}
const tag=s=>`<span class="tag ${s}">${{published:'Published',scheduled:'Scheduled',draft:'Draft',replied:'Replied',unreplied:'Needs reply',pending:'Invite pending'}[s]||s}</span>`;
const demo=`<span class="mu sm">Demo data</span>`;

// ---- charts
function line(data,h=150){const w=600,m=Math.max(...data)*1.1,p=data.map((d,i)=>[i*w/(data.length-1),h-d/m*h]);
return `<svg viewBox="0 0 ${w} ${h+4}" width="100%" role="img" aria-label="Line chart, demo data"><path d="M0 ${h}L${p.map(q=>q.join(' ')).join('L')}L${w} ${h}Z" fill="var(--acs)"/><path d="M${p.map(q=>q.join(' ')).join('L')}" fill="none" stroke="var(--ac)" stroke-width="2"/></svg>`}
function bars(d){return d.map(([n,v,c])=>`<div style="margin:10px 0"><div style="display:flex;justify-content:space-between" class="sm"><span>${n}</span><span class="mu">${c}</span></div><div class="bar"><i style="width:${v}%"></i></div></div>`).join('')}

// ---- pages
const P={};
P.overview=()=>`<div class="ph"><div><h1>Good morning, Nadia</h1><p>Here’s how your channels are doing. ${demo}</p></div><button class="btn p" onclick="go('studio')">Quick upload</button></div>
<div class="g g4">${[['Total video views','1.24M','+8.2% this month'],['Followers & subscribers','86.4K','+1,240 this month'],['Published videos','142','6 this month'],['Connected platforms','3 of 5','YouTube, Instagram, TikTok']].map(s=>`<div class="card stat"><span>${s[0]}</span><b>${s[1]}</b><span class="up">${s[2]}</span></div>`).join('')}</div>
<div class="g g2 mt"><div class="card"><h2>Subscriber growth <span class="mu sm">Last 12 weeks</span></h2>${line([52,58,61,60,67,72,70,78,85,83,92,100])}</div>
<div class="card"><h2>Upcoming scheduled posts <a href="#calendar" class="sm" style="color:var(--ac)">Calendar</a></h2>${vids.filter(v=>v.st=='scheduled').map(v=>`<div class="row">${thumb(v)}<div class="grow"><div class="tr">${esc(v.t)}</div><div class="mu sm">${v.d} · ${v.pl.join(', ')}</div></div></div>`).join('')||'<div class="empty"><b>Nothing scheduled</b>Schedule a post from Content Studio.</div>'}</div></div>
<div class="g g2 mt"><div class="card"><h2>Recent content performance</h2>${vids.filter(v=>v.st=='published').map(v=>`<div class="row">${thumb(v)}<div class="grow"><div class="tr">${esc(v.t)}</div><div class="mu sm">${fmt(v.v)} views · ${fmt(v.l)} likes</div></div></div>`).join('')}</div>
<div class="card"><h2>Recent activity</h2>${[['Sara Ali edited “5 editing shortcuts”','2h ago'],['Imran Shah scheduled “Q&A”','Yesterday'],['You saved a draft','Yesterday'],['Bilal Ahmed replied to 4 comments','2 days ago']].map(a=>`<div class="row"><span class="av">${a[0][0]}</span><div class="grow sm">${a[0]}</div><span class="mu sm">${a[1]}</span></div>`).join('')}</div></div>`;

let plSel=new Set(),fileName='';
P.studio=()=>`<div class="ph"><div><h1>Content Studio</h1><p>Prepare a video and save it as a draft. Publishing to platforms isn’t connected yet.</p></div></div>
<div class="g g2"><div class="card"><div class="drop" id="drop" tabindex="0" role="button">${fileName?'Selected: '+esc(fileName):'Choose a video file (MP4, MOV, WebM)'}</div><input type="file" id="file" accept="video/*" class="hid"><div class="err" id="ferr"></div>
<label for="t">Title</label><input id="t" maxlength="100" placeholder="Add a clear, specific title"><label for="d">Description</label><textarea id="d" rows="4"></textarea>
<label for="h">Hashtags</label><input id="h" placeholder="#creator #tips"><label for="k">Keywords</label><input id="k" placeholder="Comma-separated">
<label>Platforms</label><div class="chips">${['YouTube','Instagram','TikTok','Facebook','X'].map(p=>`<button class="chip ${plSel.has(p)?'on':''}" data-p="${p}" aria-pressed="${plSel.has(p)}">${p}</button>`).join('')}</div>
<div class="ft"><button class="btn" id="clr">Clear</button><button class="btn p" id="sv">Save as draft</button></div></div>
<div class="card"><h2>Preview</h2><div class="th" id="pv" style="background:linear-gradient(135deg,${TH[0]})">${ic('<path d="m9 7 8 5-8 5z" fill="currentColor"/>')}</div><h2 id="pt" style="margin-top:12px">Your title appears here</h2><p class="mu sm" id="pd">Your description appears here.</p><p class="sm" id="ph" style="color:var(--bl)"></p><p class="mu sm" id="pp" style="margin-top:8px">No platforms selected</p></div></div>`;
P.studio.init=()=>{let url=null;const up=()=>{$('#pt').textContent=$('#t').value||'Your title appears here';$('#pd').textContent=$('#d').value||'Your description appears here.';$('#ph').textContent=$('#h').value;$('#pp').textContent=plSel.size?'Platforms: '+[...plSel].join(', '):'No platforms selected'};
['t','d','h','k'].forEach(i=>$('#'+i).oninput=up);
document.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{const p=c.dataset.p;plSel.has(p)?plSel.delete(p):plSel.add(p);c.classList.toggle('on');c.setAttribute('aria-pressed',plSel.has(p));up()});
const dr=$('#drop');dr.onclick=()=>$('#file').click();dr.onkeydown=e=>{if(e.key=='Enter'||e.key==' '){e.preventDefault();$('#file').click()}};
$('#file').onchange=e=>{const f=e.target.files[0];$('#ferr').textContent='';if(!f)return;if(!f.type.startsWith('video/')){$('#ferr').textContent='That file isn’t a video. Choose an MP4, MOV, or WebM file.';return}
fileName=f.name;dr.textContent='Selected: '+f.name;if(!$('#t').value){$('#t').value=f.name.replace(/\.[^.]+$/,'');up()}
$('#pv').innerHTML=`<video src="${URL.createObjectURL(f)}" controls style="width:100%;height:100%;object-fit:cover"></video>`};
$('#clr').onclick=()=>{fileName='';plSel.clear();render()};
$('#sv').onclick=()=>{const t=$('#t').value.trim();if(!t){$('#ferr').textContent='Add a title before saving.';$('#t').focus();return}
vids.unshift({id:Date.now()%1e6,t,st:'draft',pl:[...plSel],d:'—',len:'0:00',v:0,l:0,desc:$('#d').value,tags:$('#h').value,kw:$('#k').value});fileName='';plSel.clear();toast('Draft saved');go('library')}};

let lq='',lf='all',busy=false;
P.library=()=>{const l=vids.filter(v=>(lf=='all'||v.st==lf)&&v.t.toLowerCase().includes(lq.toLowerCase()));
return `<div class="ph"><div><h1>Video Library</h1><p>${vids.length} videos</p></div><button class="btn p" onclick="go('studio')">Upload video</button></div>
<div class="tb"><input id="q" type="search" placeholder="Search videos" value="${esc(lq)}" aria-label="Search videos"><select id="f" aria-label="Filter by status">${['all','published','scheduled','draft'].map(s=>`<option value="${s}" ${s==lf?'selected':''}>${s=='all'?'All statuses':s[0].toUpperCase()+s.slice(1)}</option>`).join('')}</select></div>
${l.length?`<div class="vgrid">${l.map(v=>`<button class="card vc" data-id="${v.id}">${thumb(v)}<div style="margin:8px 0 4px">${esc(v.t)}</div><div style="display:flex;justify-content:space-between;align-items:center">${tag(v.st)}<span class="mu sm">${v.pl.join(', ')||'No platforms'}</span></div></button>`).join('')}</div>`:`<div class="card empty"><b>No videos found</b>Try a different search or filter, or upload a new video.</div>`}`};
P.library.init=()=>{const q=$('#q');q.oninput=()=>{lq=q.value;const p=q.selectionStart;render(true);const n=$('#q');n.focus();n.setSelectionRange(p,p)};$('#f').onchange=e=>{lf=e.target.value;render(true)};
document.querySelectorAll('.vc').forEach(c=>c.onclick=()=>detail(+c.dataset.id))};
function detail(id){const v=vids.find(x=>x.id==id);modal(`<h2>${esc(v.t)}</h2><div style="margin:8px 0">${thumb(v)}</div><p>${tag(v.st)} <span class="mu sm">${v.pl.join(', ')||'No platforms selected'}</span></p><p class="sm" style="margin-top:8px">${esc(v.desc)||'<span class="mu">No description yet.</span>'}</p><p class="sm" style="color:var(--bl)">${esc(v.tags)}</p><p class="mu sm">Keywords: ${esc(v.kw)||'none'}</p>
<div class="ft"><button class="btn" onclick="closeM()">Close</button>${v.st!='draft'?`<button class="btn" onclick="setSt(${v.id},'draft')">Move to drafts</button>`:`<button class="btn" onclick="setSt(${v.id},'scheduled')">Mark as scheduled</button>`}<button class="btn" onclick="del(${v.id})">Delete</button></div>`)}
function setSt(id,s){vids.find(v=>v.id==id).st=s;closeM();toast('Moved to '+s);render(true)}
function del(id){vids=vids.filter(v=>v.id!=id);closeM();toast('Video deleted');render(true)}

let pt='scheduled';
P.publishing=()=>{const l=vids.filter(v=>v.st==pt);return `<div class="ph"><div><h1>Publishing</h1><p>Plan and track posts. Real publishing integrations arrive in a later phase.</p></div></div>
<div class="tabs" role="tablist">${[['scheduled','Scheduled'],['published','Published'],['draft','Drafts']].map(([k,n])=>`<button class="${pt==k?'on':''}" data-k="${k}">${n} (${vids.filter(v=>v.st==k).length})</button>`).join('')}</div>
<div class="g g2"><div class="card">${l.length?l.map(v=>`<div class="row">${thumb(v)}<div class="grow"><div class="tr">${esc(v.t)}</div><div class="mu sm">${v.d} · ${v.pl.join(', ')||'No platforms'}</div></div><button class="btn s" onclick="detail(${v.id})">Open</button></div>`).join(''):`<div class="empty"><b>Nothing here yet</b>Posts in this state appear in this list.</div>`}</div>
<div class="card"><h2>Upcoming timeline</h2>${[['Mar 9','5 editing shortcuts nobody tells you','TikTok, Instagram'],['Mar 12','Q&A: your questions on growing slowly','YouTube'],['Mar 16','Open slot','Add a post']].map(t=>`<div class="row"><b style="width:54px">${t[0]}</b><div class="grow"><div class="tr">${t[1]}</div><div class="mu sm">${t[2]}</div></div></div>`).join('')}</div></div>`};
P.publishing.init=()=>document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{pt=b.dataset.k;render(true)});

P.calendar=()=>{const ev={9:['5 editing shortcuts','b'],12:['Q&A session','b'],2:['Planning video',''],24:['Studio tour','']},cells=[];
['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].forEach(d=>cells.push(`<div class="h">${d}</div>`));
for(let i=0;i<35;i++){const n=i-5,o=n<1||n>31;cells.push(`<div class="${o?'o':''}">${o?'':n}${!o&&ev[n]?`<span class="ev ${ev[n][1]}">${ev[n][0]}</span>`:''}</div>`)}
return `<div class="ph"><div><h1>Calendar</h1><p>March 2026 · sample schedule. <span class="ev" style="display:inline">Published</span> <span class="ev b" style="display:inline">Scheduled</span></p></div><button class="btn p" onclick="go('studio')">New post</button></div><div class="cal">${cells.join('')}</div>`};

P.analytics=()=>`<div class="ph"><div><h1>Analytics</h1><p>Performance across platforms. ${demo}</p></div><select aria-label="Range"><option>Last 30 days</option><option>Last 90 days</option></select></div>
<div class="g g4">${[['Total views','312K','+8.2%'],['Engagement rate','6.4%','+0.7 pts'],['New subscribers','1,240','+12%'],['Avg. watch time','4:12','-3%']].map(s=>`<div class="card stat"><span>${s[0]}</span><b>${s[1]}</b><span class="up">${s[2]}</span></div>`).join('')}</div>
<div class="g g2 mt"><div class="card"><h2>Views over time</h2>${line([30,42,38,55,50,64,60,72,68,85,80,96])}</div><div class="card"><h2>Platform comparison</h2>${bars([['YouTube',82,'182K views'],['Instagram',46,'84K views'],['TikTok',25,'46K views']])}</div></div>
<div class="card mt"><h2>Best-performing content</h2><div class="tw"><table><tr><th>Video</th><th>Views</th><th>Likes</th><th>Engagement</th></tr>${vids.filter(v=>v.v).sort((a,b)=>b.v-a.v).map((v,i)=>`<tr><td>${esc(v.t)}</td><td>${fmt(v.v)}</td><td>${fmt(v.l)}</td><td>${(6.8-i*.6).toFixed(1)}%</td></tr>`).join('')}</table></div></div>`;

const AIT=[['Generate video titles','Title ideas from your topic'],['Generate descriptions','Draft descriptions that match your voice'],['Suggest hashtags','Relevant tags per platform'],['Suggest keywords','Search terms for your niche'],['Content ideas','Fresh topics based on past results'],['Recommend niches','Where your audience is growing'],['Best publishing times','Times your followers are active']];
P.ai=()=>`<div class="ph"><div><h1>AI Assistant</h1><p>Planned for a later phase. These tools aren’t connected to an AI service yet.</p></div></div>
<div class="g g4">${AIT.map((a,i)=>`<button class="card" style="text-align:left" data-a="${i}"><b>${a[0]}</b><div class="mu sm">${a[1]}</div><span class="tag draft" style="margin-top:8px">Coming soon</span></button>`).join('')}</div>`;
P.ai.init=()=>document.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{const a=AIT[b.dataset.a];modal(`<h2>${a[0]}</h2><p class="mu sm">This feature isn’t connected yet. You can describe what you’d want here and we’ll keep it as a note for the next phase.</p><label for="an">Your request</label><textarea id="an" rows="3"></textarea><div class="ft"><button class="btn" onclick="closeM()">Close</button><button class="btn p" onclick="closeM();toast('Note saved for the next phase')">Save note</button></div>`)});

P.comments=()=>`<div class="ph"><div><h1>Comments</h1><p>All platforms in one inbox. ${demo}</p></div></div><div class="card"><div class="tw"><table><tr><th>Platform</th><th>Video</th><th>Comment</th><th>Date</th><th>Status</th></tr>${comments.map((c,i)=>`<tr><td>${c[0]}</td><td class="sm">${esc(c[1])}</td><td>${esc(c[2])}</td><td class="mu">${c[3]}</td><td><button class="btn s" data-c="${i}">${c[4]=='replied'?'Replied':'Needs reply'}</button></td></tr>`).join('')}</table></div></div>`;
P.comments.init=()=>document.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{const c=comments[b.dataset.c];c[4]=c[4]=='replied'?'unreplied':'replied';toast(c[4]=='replied'?'Marked as replied':'Marked as needs reply');render(true)});

P.team=()=>`<div class="ph"><div><h1>Team Management</h1><p>Invite people by email. Nobody needs your social media passwords.</p></div><button class="btn p" id="inv">Invite member</button></div>
<div class="card"><div class="tw"><table><tr><th>Member</th><th>Role</th><th>Status</th></tr>${team.map((m,i)=>`<tr><td><b>${esc(m[0])}</b><div class="mu sm">${esc(m[1])}</div></td><td>${m[2]=='Owner'?'Owner':`<select data-r="${i}" aria-label="Role for ${esc(m[0])}">${Object.entries(ROLES).filter(r=>r[0]!='Owner').map(([k,n])=>`<option value="${k}" ${k==m[2]?'selected':''}>${n}</option>`).join('')}</select>`}</td><td>${tag(m[3]=='active'?'published':'pending').replace('Published','Active')}</td></tr>`).join('')}</table></div></div>`;
P.team.init=()=>{document.querySelectorAll('[data-r]').forEach(s=>s.onchange=()=>{team[s.dataset.r][2]=s.value;toast('Role updated')});
$('#inv').onclick=()=>modal(`<h2>Invite a team member</h2><label for="ie">Email</label><input id="ie" type="email" placeholder="name@example.com"><label for="ir">Role</label><select id="ir">${Object.entries(ROLES).filter(r=>r[0]!='Owner').map(([k,n])=>`<option value="${k}">${n}</option>`).join('')}</select><div class="err" id="ier"></div><div class="ft"><button class="btn" onclick="closeM()">Cancel</button><button class="btn p" id="isend">Send invite</button></div>`)||($('#isend').onclick=()=>{const e=$('#ie').value.trim();if(!/^\S+@\S+\.\S+$/.test(e)){$('#ier').textContent='Enter a valid email address.';return}team.push([e.split('@')[0],e,$('#ir').value,'pending']);closeM();toast('Invite added (demo only, no email sent)');render(true)})};

let stab='Account';const sets={Account:[['Email','nadia@example.com'],['Language','English']],Profile:[['Display name','Nadia Khan'],['Bio','Video creator']],Workspace:[['Workspace name','Nadia Studio'],['Time zone','Asia/Karachi']]};
const tog={Notifications:[['Comment replies needed',1],['Scheduled post reminders',1],['Weekly performance summary',0]],Security:[['Two-factor authentication',0],['Alert on new sign-in',1]],'Team permissions':[['Editors can schedule posts',1],['Viewers can see analytics',1]]};
P.settings=()=>{const tabs=['Account','Profile','Workspace','Connected platforms','Team permissions','Notifications','Security'];let b='';
if(sets[stab])b=sets[stab].map(f=>`<label>${f[0]}</label><input value="${esc(f[1])}">`).join('')+`<div class="ft"><button class="btn p" id="ss">Save changes</button></div>`;
else if(tog[stab])b=tog[stab].map((t,i)=>`<div class="row"><div class="grow">${t[0]}</div><button class="sw" role="switch" aria-label="${t[0]}" aria-checked="${!!t[1]}" data-t="${i}"></button></div>`).join('');
else b=['YouTube','Instagram','TikTok','Facebook','X'].map(p=>`<div class="row"><div class="grow"><b>${p}</b><div class="mu sm">Not connected. Real connections arrive in a later phase.</div></div><button class="btn s" data-cn="${p}">Connect</button></div>`).join('');
return `<div class="ph"><div><h1>Settings</h1></div></div><div class="tabs">${tabs.map(t=>`<button class="${t==stab?'on':''}" data-s="${t}">${t}</button>`).join('')}</div><div class="card" style="max-width:640px">${b}</div>`};
P.settings.init=()=>{document.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{stab=b.dataset.s;render(true)});
document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{const t=tog[stab][b.dataset.t];t[1]=t[1]?0:1;b.setAttribute('aria-checked',!!t[1])});
document.querySelectorAll('[data-cn]').forEach(b=>b.onclick=()=>modal(`<h2>Connect ${b.dataset.cn}</h2><p class="mu sm">Platform connections aren’t available in this phase. Nothing will be linked or published.</p><div class="ft"><button class="btn p" onclick="closeM()">Got it</button></div>`));
const s=$('#ss');if(s)s.onclick=()=>toast('Changes saved (demo only)')};

// ---- shell
function render(quick){const k=location.hash.slice(1),id=P[k]?k:'overview',v=$('#view');
$('#nav').innerHTML=PAGES.map(p=>`<a href="#${p[0]}" class="${p[0]==id?'on':''}">${ic(p[2])}${p[1]}</a>`).join('');document.title=PAGES.find(p=>p[0]==id)[1]+' — Relay';
const draw=()=>{v.innerHTML=P[id]();P[id].init&&P[id].init()};
if(quick===true){draw();return}
v.innerHTML='<div class="sk"></div><div class="sk"></div><div class="sk"></div>';clearTimeout(render.t);render.t=setTimeout(draw,220)}
function go(p){location.hash=p}
addEventListener('hashchange',()=>{$('#app').classList.remove('open');window.scrollTo(0,0);render()});
$('#burger').onclick=()=>$('#app').classList.add('open');$('#scrim').onclick=()=>$('#app').classList.remove('open');
const wss=[['Nadia Studio','N'],['Kitchen Notes','K'],['Agency Client A','A']];
function wsMenu(){$('#wsm').innerHTML=wss.map((w,i)=>`<button data-w="${i}">${w[0]}</button>`).join('');document.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{const w=wss[b.dataset.w];$('#wsn').textContent=w[0];$('#wsl').textContent=w[1];$('#wsm').classList.add('hid');toast('Switched to '+w[0]+' (demo)')})}
wsMenu();$('#wsb').onclick=e=>{e.stopPropagation();$('#nm').classList.add('hid');$('#wsm').classList.toggle('hid')};
$('#nm').innerHTML=`<b style="padding:8px;display:block">Notifications</b>`+notes.map(n=>`<div class="sm" style="padding:8px">${n}</div>`).join('')+`<button id="mr">Mark all as read</button>`;
$('#nb').onclick=e=>{e.stopPropagation();$('#wsm').classList.add('hid');$('#nm').classList.toggle('hid')};
$('#mr').onclick=()=>{$('#nd').remove();$('#nm').classList.add('hid');toast('All caught up')};
document.addEventListener('click',e=>{if(!e.target.closest('.menu'))document.querySelectorAll('.menu').forEach(m=>m.classList.add('hid'))});
addEventListener('keydown',e=>{if(e.key=='Escape')closeM()});
$('#help').onclick=()=>modal(`<h2>Help center</h2><p class="sm mu">Guides aren’t published yet. Here’s how this preview works:</p><ul class="sm" style="padding-left:18px;margin-top:8px"><li>All numbers are demo data.</li><li>Videos you add stay in this browser tab only.</li><li>Nothing is published to social platforms.</li></ul><div class="ft"><button class="btn p" onclick="closeM()">Close</button></div>`);
$('#theme').onclick=()=>{const d=document.documentElement,dark=getComputedStyle(d).colorScheme=='dark';d.dataset.theme=dark?'light':'dark'};
render();