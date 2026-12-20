// VideoGram V13 wiring — design/CSS/HTML is the user's newest file, unchanged.
// Real media: Firebase Storage bucket does not exist (404), so media files are
// stored as base64 chunks in Firebase RTDB /media and played back via blob URLs.
// No API secret/token in client (Firebase web apiKey is public config).
const DB='https://instagram-copy-a58f0-default-rtdb.firebaseio.com';
const KEY='AIzaSyDyLI_975p5PenjNeCdRmb-mp3ER6c8-_E';
const LIVEKIT_URL='wss://videogram-xlswshh0.livekit.cloud';
const $=id=>document.getElementById(id);
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const me=()=>localStorage.getItem('vg_user')||'';
window.createMeeting=()=>{if(window.vgLiveSetup)window.vgLiveSetup('Live Streaming')}; // V13: streaming kokhono external site-e jabe na
const req=(path,method,data)=>fetch(DB+path+'.json'+(method==='GET'?'':'?print=silent'),{method,headers:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)})
  .then(async r=>{if(!r.ok)throw new Error('Firebase '+r.status);const t=await r.text();return t?JSON.parse(t):null});
const get=path=>req(path,'GET').catch(()=>null);
const post=(path,data)=>req(path,'POST',data);
const put=(path,data)=>req(path,'PUT',data);
const patch=(path,data)=>req(path,'PATCH',data);
let peer='',uploadType='video',usersMap={},allPosts=[],feedSig='',chatSig='',chatTimer=null,publishing=false;
const mediaCache={};

// ---------- users / profile ----------
function normUsers(data){const m={};if(data)Object.values(data).forEach(u=>{if(u&&u.username)m[String(u.username).toLowerCase()]={...u,username:String(u.username).toLowerCase()}});return m}
async function loadUsers(){usersMap=normUsers(await get('/users'));return usersMap}
const avatarFor=u=>{const p=usersMap[String(u||'').toLowerCase()];return p&&p.photo?p.photo:'https://i.pravatar.cc/100?u='+encodeURIComponent(u||'vg')};
const nameFor=u=>{const p=usersMap[String(u||'').toLowerCase()];return p&&p.name?p.name:u};
function renderProfile(){
  const u=me(),p=usersMap[u]||{};
  const head=document.querySelector('#profile .profilehead');if(!head)return;
  const img=head.querySelector('.bigavatar');if(img){img.src=p.photo||avatarFor(u);img.style.cursor='pointer';img.title='Profile picture change';img.onclick=()=>vgEditProfile(true)}
  const h=head.querySelector('h3');if(h)h.textContent=p.name||u||'Your Profile';
  const ps=head.querySelectorAll('p');
  if(ps[0])ps[0].textContent='@'+(u||'your_username');
  if(ps[1])ps[1].textContent=p.bio||'Welcome to my world ✨';
  const mine=allPosts.filter(x=>x.username===u);
  const stats=head.querySelectorAll('.stats b');
  if(stats[0])stats[0].textContent=mine.length;
  if(stats[1])stats[1].textContent=Object.keys(usersMap).filter(x=>x!==u).length;
  if(stats[2])stats[2].textContent=Object.keys(usersMap).filter(x=>x!==u).length;
  document.querySelectorAll('.drawer-user img,.settings-profile-avatar img').forEach(i=>i.src=p.photo||avatarFor(u));
  document.querySelectorAll('.drawer-user b').forEach(e=>e.textContent=p.name||u||'Your profile');
  document.querySelectorAll('.drawer-user small').forEach(e=>e.textContent='@'+(u||'your_username'));
  document.querySelectorAll('.settings-profile-copy b').forEach(e=>e.textContent=p.name||u||'Your account');
  document.querySelectorAll('.settings-profile-copy small').forEach(e=>e.textContent='@'+(u||'your_username')+' · '+(localStorage.getItem('vg_email')||'Personal profile'));
  if(!head.querySelector('#vgEditBtn')){
    const b=document.createElement('button');b.id='vgEditBtn';b.textContent='✎ Edit profile';
    b.style.cssText='margin-top:14px;padding:11px 22px;border-radius:24px;border:1px solid #ffffff55;background:#ffffff18;backdrop-filter:blur(28px);color:#fff;font-weight:800;cursor:pointer';
    b.onclick=()=>vgEditProfile(false);head.appendChild(b);
    const form=document.createElement('div');form.id='vgEditForm';form.hidden=true;
    form.style.cssText='max-width:420px;margin:14px auto 0;text-align:left';
    form.innerHTML=`
      <div style="text-align:center"><img id="epPhoto" style="width:96px;height:96px;border-radius:50%;object-fit:cover;border:3px solid #ffffff75;cursor:pointer" title="Change profile picture">
      <div><button id="epPhotoBtn" type="button" style="margin-top:8px;padding:8px 16px;border-radius:20px;border:1px solid #ffffff55;background:#ffffff18;color:#fff;cursor:pointer">📷 Profile picture change</button></div>
      <input id="epFile" type="file" accept="image/*" hidden></div>
      <div class="searchbox"><input id="epName" placeholder="👤 Name" style="background:none;border:0;color:inherit;width:100%;outline:none"></div>
      <div class="searchbox"><input id="epUser" placeholder="@ Username" style="background:none;border:0;color:inherit;width:100%;outline:none"></div>
      <div class="searchbox"><input id="epBio" placeholder="✨ Bio" style="background:none;border:0;color:inherit;width:100%;outline:none"></div>
      <button id="epSave" style="width:100%;padding:14px;border-radius:28px;border:1px solid #ffffff55;background:#ffffff18;backdrop-filter:blur(28px);color:#fff;font-weight:800;cursor:pointer">Save profile</button>
      <div class="searchbox" style="margin-top:18px"><input id="epCurPass" type="password" placeholder="🔒 Current password" style="background:none;border:0;color:inherit;width:100%;outline:none"></div>
      <div class="searchbox"><input id="epNewPass" type="password" placeholder="🔑 New password (6+)" style="background:none;border:0;color:inherit;width:100%;outline:none"></div>
      <button id="epPassBtn" style="width:100%;padding:13px;border-radius:28px;border:1px solid #ffffff55;background:#ffffff18;color:#fff;font-weight:800;cursor:pointer">Password change</button>
      <button id="epLogout" style="width:100%;padding:12px;margin-top:10px;border-radius:28px;border:0;background:none;color:#fff;cursor:pointer">Logout</button>
      <button id="epDelete" style="width:100%;padding:10px;border:0;background:none;color:#ff8fa3;cursor:pointer">Delete account</button>
      <p id="epMsg" style="text-align:center;color:#9fe8b1;font-size:13px;min-height:18px"></p>`;
    head.appendChild(form);
    let newPhoto='';
    const msg=t=>{const e=$('epMsg');if(e)e.textContent=t};
    const pick=()=>$('epFile').click();
    $('epPhoto').onclick=pick;$('epPhotoBtn').onclick=pick;
    $('epFile').onchange=async()=>{const f=$('epFile').files[0];if(!f)return;
      try{newPhoto=await imageDataUrl(f,256,0.85);$('epPhoto').src=newPhoto;msg('Photo ready — Save profile chap dao')}catch(e){msg('Photo pora jayni, onno photo dao')}};
    $('epSave').onclick=async()=>{
      const oldU=me(),nu=$('epUser').value.trim().replace(/^@/,'').toLowerCase(),name=$('epName').value.trim(),bio=$('epBio').value.trim();
      if(!/^[a-z0-9._]{3,30}$/.test(nu))return msg('Username 3-30 character: a-z 0-9 . _');
      msg('Saving…');
      try{
        await loadUsers();
        if(nu!==oldU&&usersMap[nu]&&usersMap[nu].email!==localStorage.getItem('vg_email'))return msg('Ei username onno keu niye niyeche — onno username dao');
        const prof={...(usersMap[oldU]||{}),username:nu,name:name||nu,bio,photo:newPhoto||(usersMap[oldU]||{}).photo||'',
          email:localStorage.getItem('vg_email')||'',uid:localStorage.getItem('vg_uid')||'',updatedAt:Date.now()};
        await put('/users/'+nu,prof);
        if(nu!==oldU){await req('/users/'+oldU,'DELETE').catch(()=>{});
          // move my posts/messages to new username (best effort)
          const posts=await get('/posts');if(posts)for(const[k,v]of Object.entries(posts))if(v&&v.username===oldU)await patch('/posts/'+k,{username:nu}).catch(()=>{});
          const msgs=await get('/messages');if(msgs)for(const[k,v]of Object.entries(msgs)){if(v&&v.username===oldU)await patch('/messages/'+k,{username:nu}).catch(()=>{});if(v&&v.target===oldU)await patch('/messages/'+k,{target:nu}).catch(()=>{})}
        }
        localStorage.setItem('vg_user',nu);usersMap[nu]=prof;if(nu!==oldU)delete usersMap[oldU];
        feedSig='';chatSig='';msg('Profile saved ✓');toast('Profile updated ✓');renderProfile();loadFeed();
      }catch(e){msg('Save fail — internet check kore abar try koro')}
    };
    $('epPassBtn').onclick=async()=>{
      const cur=$('epCurPass').value,nw=$('epNewPass').value,email=localStorage.getItem('vg_email');
      if(!email)return msg('Age login koro');if(nw.length<6)return msg('New password 6+ character dao');
      msg('Password change hocche…');
      try{
        const r1=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:cur,returnSecureToken:true})});
        const d1=await r1.json();if(!r1.ok)throw new Error('Current password vul');
        const r2=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:update?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:d1.idToken,password:nw,returnSecureToken:true})});
        const d2=await r2.json();if(!r2.ok)throw new Error((d2.error&&d2.error.message)||'Password change fail');
        localStorage.setItem('vg_token',d2.idToken);$('epCurPass').value='';$('epNewPass').value='';
        msg('Password changed ✓');toast('Password changed ✓');
      }catch(e){msg(e.message)}
    };
    $('epLogout').onclick=()=>{['vg_user','vg_token','vg_email','vg_uid'].forEach(k=>localStorage.removeItem(k));location.reload()};
    $('epDelete').onclick=async()=>{
      if(!confirm('Account delete korbe? Eta ferot asbe na.'))return;
      const cur=$('epCurPass').value,email=localStorage.getItem('vg_email');
      if(!cur)return msg('Delete korte current password dao upore');
      try{
        const r1=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:cur,returnSecureToken:true})});
        const d1=await r1.json();if(!r1.ok)throw new Error('Current password vul');
        await req('/users/'+me(),'DELETE').catch(()=>{});
        const r2=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:delete?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:d1.idToken})});
        if(!r2.ok)throw new Error('Delete fail');
        ['vg_user','vg_token','vg_email','vg_uid'].forEach(k=>localStorage.removeItem(k));location.reload();
      }catch(e){msg(e.message)}
    };
  }
}
window.vgEditProfile=(photoOnly)=>{
  renderProfile();
  const form=$('vgEditForm');if(!form)return;
  const u=me(),p=usersMap[u]||{};
  form.hidden=false;
  $('epPhoto').src=p.photo||avatarFor(u);$('epName').value=p.name||'';$('epUser').value=u;$('epBio').value=p.bio||'';
  form.scrollIntoView({behavior:'smooth',block:'start'});
  if(photoOnly)$('epFile').click();
};
// settings detail: edit-profile/password/account open the real form
const origSetting=window.openSettingDetail;
window.openSettingDetail=key=>{
  if(['edit-profile','password','account','security'].includes(key)){
    document.querySelectorAll('.page').forEach(x=>x.classList.toggle('active',x.id==='profile'));
    document.querySelectorAll('.navitem').forEach(x=>x.classList.toggle('active',x.dataset.page==='profile'));
    vgEditProfile(key==='edit-profile'?false:false);
    if(key==='password')setTimeout(()=>$('epCurPass')&&$('epCurPass').focus(),400);
    return;
  }
  if(origSetting)origSetting(key);
};

// ---------- real media storage (RTDB chunks) ----------
const CHUNK=192*1024; // choto chunk = fast parallel fetch
function b64(buf){let s='';const b=new Uint8Array(buf);for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode.apply(null,b.subarray(i,i+32768));return btoa(s)}
function unb64(s){const bin=atob(s),b=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);return b}
async function imageDataUrl(file,max,q){
  const url=URL.createObjectURL(file);
  try{const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url});
    const sc=Math.min(1,max/Math.max(img.width,img.height));
    const c=document.createElement('canvas');c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    return c.toDataURL('image/jpeg',q);
  }finally{URL.revokeObjectURL(url)}
}
async function prepareFile(file){
  if(file.type.startsWith('image/')){
    const dataUrl=await imageDataUrl(file,1280,0.82);
    const blob=await(await fetch(dataUrl)).blob();
    return{blob,mime:'image/jpeg',kind:'image'};
  }
  return{blob:file,mime:file.type||'video/mp4',kind:'video'};
}
async function makePoster(file){
  if(!file.type.startsWith('video/'))return '';
  const url=URL.createObjectURL(file);
  try{const v=document.createElement('video');v.muted=true;v.playsInline=true;v.src=url;
    await new Promise((res,rej)=>{v.onloadeddata=res;v.onerror=rej;setTimeout(rej,4000)});
    v.currentTime=Math.min(0.5,(v.duration||1)/2);
    await new Promise(r=>{v.onseeked=r;setTimeout(r,1500)});
    const c=document.createElement('canvas');const sc=Math.min(1,360/(v.videoWidth||360));
    c.width=Math.round((v.videoWidth||360)*sc);c.height=Math.round((v.videoHeight||640)*sc);
    c.getContext('2d').drawImage(v,0,0,c.width,c.height);
    return c.toDataURL('image/jpeg',0.6);
  }catch(e){return ''}finally{URL.revokeObjectURL(url)}
}
async function uploadMedia(file,onProg){
  const poster=await makePoster(file);
  const{blob,mime,kind}=await prepareFile(file);
  const buf=await blob.arrayBuffer();
  const chunks=Math.ceil(buf.byteLength/CHUNK);
  const id='m'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  let done=0;
  for(let i=0;i<chunks;i+=4){
    await Promise.all([0,1,2,3].map(async j=>{const n=i+j;if(n>=chunks)return;
      const part=b64(buf.slice(n*CHUNK,(n+1)*CHUNK));
      let ok=false;
      for(let t=0;t<3&&!ok;t++){try{await put('/media/'+id+'/chunks/'+n,part);ok=true}catch(e){await new Promise(r=>setTimeout(r,500*(t+1)))}}
      if(!ok)throw new Error('Upload fail chunk '+(n+1)+'/'+chunks+' — internet check kore Publish abar chap dao (retry)');
      done++;if(onProg)onProg(Math.round(done/chunks*90));
    }));
  }
  await put('/media/'+id+'/meta',{mime,kind,size:buf.byteLength,chunks,username:me(),createdAt:Date.now()});
  mediaCache[id]=Promise.resolve(URL.createObjectURL(blob)); // nijer video sathe sathe play
  return{mediaId:id,mime,kind,size:buf.byteLength,chunks,poster};
}
function fetchMedia(id,mime,chunks){
  if(mediaCache[id])return mediaCache[id];
  mediaCache[id]=(async()=>{
    const parts=new Array(chunks);
    for(let i=0;i<chunks;i+=8){
      await Promise.all([0,1,2,3,4,5,6,7].map(async j=>{const n=i+j;if(n>=chunks)return;
        const s=await get('/media/'+id+'/chunks/'+n);
        if(typeof s!=='string')throw new Error('media chunk missing');
        parts[n]=unb64(s)}));
    }
    return URL.createObjectURL(new Blob(parts,{type:mime||'video/mp4'}));
  })().catch(e=>{delete mediaCache[id];throw e});
  return mediaCache[id];
}
// Sound ON default: browser policy-te prothom tap porjonto muted, tarpor sob unmute. Mute option nai.
let vgSoundOn=false;
function vgUnmuteAll(){if(vgSoundOn)return;vgSoundOn=true;
  document.querySelectorAll('video:not([data-thumb])').forEach(v=>{v.muted=false;v.volume=1});
}
document.addEventListener('pointerdown',vgUnmuteAll,{once:false});
document.addEventListener('keydown',vgUnmuteAll);
document.addEventListener('click',e=>{
  const v=e.target.closest&&e.target.closest('video:not([data-thumb])');
  if(!v||e.target.closest('button,a,input,textarea,select,.vg-progress'))return;
  vgUnmuteAll();
  if(!v.closest('#reels')){ // feed tap -> Reels player-e oi video sound-soho
    v.pause();
    const mid=v.dataset.media;
    try{openQuickPage('reels')}catch(_){}
    setTimeout(()=>{
      const rv=[...document.querySelectorAll('#reels video')].find(x=>mid&&x.dataset.media===mid)||document.querySelector('#reels video');
      if(rv){rv.scrollIntoView({behavior:'instant',block:'start'});rv.muted=false;rv.volume=1;
        if(!rv.src&&rv.dataset.media)fetchMedia(rv.dataset.media,rv.dataset.mime,+rv.dataset.chunks||1).then(u=>{rv.src=u;rv.play().catch(()=>{})}).catch(()=>{});
        else rv.play().catch(()=>{});}
    },80);
    return;
  }
  if(v.paused)v.play().catch(()=>{});else v.pause(); // reels tap = stop/play sudhu
});
// V14: ek somoye shudhu EKTA video — scroll korlei ager-ta pause+reset
function vgStopVideo(v,reset){try{v.pause();if(reset&&!v.srcObject&&v.readyState>0)v.currentTime=0}catch(e){}}
function vgStopOthers(except,reset=true){document.querySelectorAll('video').forEach(v=>{
  if(v===except||v.hasAttribute('data-thumb'))return;
  if((except&&except.id==='vgCallSelf'&&v.id==='vgCallVideo')||(except&&except.id==='vgCallVideo'&&v.id==='vgCallSelf'))return;
  vgStopVideo(v,reset&&!!(v.dataset.media||v.closest('#reels,#feed')))})}
window.vgStopOthers=vgStopOthers;
document.addEventListener('play',e=>{const v=e.target;
  if(v.tagName==='VIDEO'&&!v.hasAttribute('data-thumb'))vgStopOthers(v)},true);
function vgPauseAll(){document.querySelectorAll('video:not([data-thumb])').forEach(v=>{if(!v.srcObject)vgStopVideo(v,true)})}
document.addEventListener('visibilitychange',()=>{if(document.hidden)vgPauseAll()});
window.addEventListener('pagehide',vgPauseAll);
// V14: sob X/close button — sheet bondho + bhetorer video stop
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const t=(b.textContent||'').trim();
  if(t!=='×'&&t!=='✕'&&t!=='‹'&&!/^close$/i.test(t))return;
  const sheet=b.closest('[id^="vg"][id$="Sheet"],[id^="vg"][id$="Screen"],#vgCommentSheet,#vgCreateMenu,#vgLiveSetup,#vgIncoming');
  if(sheet){sheet.querySelectorAll('video').forEach(v=>vgStopVideo(v,true));sheet.hidden=true}
},true);
// page change hole sob pause (nav click)
document.addEventListener('click',e=>{if(e.target.closest('.nav-item,.drawer-link,[data-page]'))vgPauseAll()},true);
const mediaIO=new IntersectionObserver(es=>es.forEach(async e=>{
  const el=e.target;
  if(e.isIntersecting&&!el.dataset.loaded){
    el.dataset.loaded='1';
    try{el.src=await fetchMedia(el.dataset.media,el.dataset.mime,+el.dataset.chunks||1);
      if(el.tagName==='VIDEO'){const st=vgSettings();el.preload=st.dataSaver?'none':'auto';el.muted=!vgSoundOn;el.volume=1;vgMaybePlay(el)}
    }catch(err){el.dataset.loaded='';const d=document.createElement('div');d.className='info';d.textContent='Media load fail — tap kore retry';d.onclick=()=>{d.remove();mediaIO.observe(el)};el.after(d)}
    const all=[...document.querySelectorAll('video[data-media]')];const nx=all[all.indexOf(el)+1];
    if(nx&&nx.dataset.media)fetchMedia(nx.dataset.media,nx.dataset.mime,+nx.dataset.chunks||1).catch(()=>{});
  }else if(!e.isIntersecting&&el.tagName==='VIDEO')vgStopVideo(el,true);
}),{threshold:.2,rootMargin:'1200px'});
const playIO=new IntersectionObserver(es=>es.forEach(e=>{
  const v=e.target;
  if(e.intersectionRatio>=0.6&&v.closest('#reels.active')){vgStopOthers(v);vgMaybePlay(v)}
  else vgStopVideo(v,true); // scroll kore sore gelei sathe sathe bondho+reset
}),{threshold:[0,0.25,0.6,0.9]});
function vgMaybePlay(v){
  if(!v||v.tagName!=='VIDEO'||!v.closest('#reels.active'))return;
  const r=v.getBoundingClientRect();
  const vis=Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,0));
  if(r.height&&vis/r.height<0.6)return;
  const st=vgSettings();if(st.autoplay===false||st.dataSaver)return;
  if(!v.src){if(v.dataset.media&&!v.dataset.loaded){v.dataset.loaded='1';
    fetchMedia(v.dataset.media,v.dataset.mime,+v.dataset.chunks||1)
      .then(u=>{v.src=u;v.muted=!vgSoundOn;v.volume=1;vgStopOthers(v);v.play().catch(()=>{})})
      .catch(()=>{v.dataset.loaded=''})}return}
  v.muted=!vgSoundOn;v.volume=1;vgStopOthers(v);v.play().catch(()=>{});
}
window.vgMaybePlay=vgMaybePlay;
// scroll-er majheo ager video bajbe na: scroll event-ei check
let vgScrollRaf=0;
document.addEventListener('scroll',e=>{
  if(vgScrollRaf)return;vgScrollRaf=requestAnimationFrame(()=>{vgScrollRaf=0;
    document.querySelectorAll('#reels video').forEach(v=>{
      const r=v.getBoundingClientRect();
      const vis=Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,0));
      if(!r.height||vis/r.height<0.6)vgStopVideo(v,true)});
  });
},true);
function hydrate(root){(root||document).querySelectorAll('[data-media]:not([data-obs])').forEach(el=>{el.dataset.obs='1';mediaIO.observe(el);
  if(el.tagName==='VIDEO'&&el.closest('#reels'))playIO.observe(el)})}

// ---------- feed / reels ----------
function mediaHtml(p,cls,noControls){
  if(p.mediaId){
    if(p.mediaKind==='image')return `<img class="${cls}" data-media="${esc(p.mediaId)}" data-mime="${esc(p.mime)}" data-chunks="${p.chunks||1}" alt="${esc(p.caption)}">`;
    return `<video class="${cls}" data-media="${esc(p.mediaId)}" data-mime="${esc(p.mime)}" data-chunks="${p.chunks||1}" ${p.poster?`poster="${esc(p.poster)}"`:''} controlsList="nodownload noremoteplayback" disablepictureinpicture playsinline loop preload="auto"></video>`;
  }
  if(p.videoUrl)return `<video class="${cls}" src="${esc(p.videoUrl)}" controlsList="nodownload noremoteplayback" disablepictureinpicture playsinline loop preload="auto"></video>`;
  if(p.imageUrl)return `<img class="${cls}" src="${esc(p.imageUrl)}">`;
  return '';
}
function postCard(p){
  return `<article class="post"><div class="posthead"><img class="avatar" src="${esc(avatarFor(p.username))}">
  <div><div class="user">${esc(nameFor(p.username))}</div><div class="sub">@${esc(p.username)} · ${esc(p.type||'Post')}</div></div><div class="more">•••</div></div>${mediaHtml(p,'photo')}
  <div class="actions"><span class="vg-act"><svg onclick="vgLike(this,'${esc(p.username)}','${esc(p.id)}')" viewBox="0 0 24 24"><path d="M12 21s-9-5.5-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.5-9 12-9 12z"/></svg><small data-like-count="${esc(p.id)}">${p.likeCount||0}</small></span>
  <span class="vg-act"><svg onclick="vgComment('${esc(p.id)}','${esc(p.username)}')" viewBox="0 0 24 24"><path d="M21 11.5a8.5 8.5 0 0 1-9 8.5 9 9 0 0 1-4-.9L3 21l1.9-4.5A8 8 0 0 1 3 11.5 8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5z"/></svg><small data-comment-count="${esc(p.id)}">${p.commentCount||0}</small></span>
  <span class="vg-act"><svg onclick="vgShare('${esc(p.username)}','${esc(p.caption)}','${esc(p.id)}')" viewBox="0 0 24 24"><path d="M21 3 3 10l7 3 3 8z"/></svg><small data-share-count="${esc(p.id)}">${p.shareCount||0}</small></span>
  <svg class="save" onclick="vgSave('${esc(p.id)}')" viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg></div>
  <div class="info"><div class="like"><span data-like-count="${esc(p.id)}">${p.likeCount||0}</span> likes</div><b>@${esc(p.username)}</b> ${esc(p.caption)}<div class="comment" onclick="vgComment('${esc(p.id)}','${esc(p.username)}')">💬 <span data-comment-count="${esc(p.id)}">${p.commentCount||0}</span> comments — tap kore dekho / comment koro</div></div></article>`;
}
async function loadFeed(){
  const[data,commentsData,likesData,sharesData]=await Promise.all([get('/posts'),get('/comments'),get('/postLikes'),get('/shareRecords'),loadUsers()]);
  const cCounts={};if(commentsData)Object.values(commentsData).forEach(c=>{if(c&&c.postId)cCounts[c.postId]=(cCounts[c.postId]||0)+1});
  const list=data?Object.entries(data).map(([id,p])=>({...p,id})).filter(p=>p&&p.username&&(!p.expiresAt||p.expiresAt>Date.now()))
    .map(p=>({...p,commentCount:cCounts[p.id]||0,likeCount:(p.likes||0)+((likesData&&likesData[p.id])?Object.keys(likesData[p.id]).length:0),shareCount:sharesData?Object.values(sharesData).filter(x=>x&&x.postId===p.id).length:0})).filter(p=>p.username===me()||!(usersMap[p.username]&&usersMap[p.username].private)).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)):[];
  allPosts=list;
  const sig=list.map(p=>p.id+':'+p.likeCount+':'+p.commentCount+':'+p.shareCount).join('|')+'#'+Object.keys(usersMap).join(',');
  if(sig!==feedSig){
    feedSig=sig;
    if($('feed'))$('feed').innerHTML=list.length?list.map(postCard).join(''):'<div class="info" style="padding:20px 15px">Ekhono post nai — Create theke prothom video/photo upload koro.</div>';
    // reels: only real uploaded videos, old demo photo removed
    const vids=list.filter(p=>(p.mediaId&&p.mediaKind==='video')||p.videoUrl);
    const reels=$('reels');
    if(reels)reels.innerHTML=vids.length?vids.map(p=>`<div class="reel">${mediaHtml(p,'',true)}
      <div class="reelinfo"><b>@${esc(p.username)}</b><p>${esc(p.caption)}</p></div>
      <div class="vg-rail">
       <button aria-label="Like" onclick="vgLike(this,'${esc(p.username)}','${esc(p.id)}')">♥<small data-like-count="${esc(p.id)}">${p.likeCount||0}</small></button>
       <button aria-label="Comment" onclick="vgComment('${esc(p.id)}','${esc(p.username)}')">💬<small data-comment-count="${esc(p.id)}">${p.commentCount||0}</small></button>
       <button aria-label="Share" onclick="vgShare('${esc(p.username)}','${esc(p.caption)}','${esc(p.id)}')">➤<small data-share-count="${esc(p.id)}">${p.shareCount||0}</small></button>
       <button aria-label="Message" onclick="openQuickPage('messages');openConversation('${esc(p.username)}')">✉<small>Message</small></button>
       <button aria-label="Save" onclick="vgSave('${esc(p.id)}')">🔖<small>Save</small></button>
       <button aria-label="More" onclick="vgMore('${esc(p.username)}')">•••</button>
      </div></div>`).join('')
      :'<div class="info" style="padding:30px 18px">Ekhono reel nai — Create theke video upload korle ekhane play hobe.</div>';
    reels&&reels.querySelectorAll('video').forEach(v=>{v.style.cssText='width:100%;height:100%;object-fit:cover;display:block;background:#000'});
    const gridHtml=arr=>arr.filter(p=>p.mediaId||p.imageUrl||p.videoUrl).map(p=>
      p.mediaKind==='video'||p.videoUrl
        ?`<video data-thumb="1" data-media="${esc(p.mediaId||'')}" data-mime="${esc(p.mime||'video/mp4')}" data-chunks="${p.chunks||1}" ${p.videoUrl?`src="${esc(p.videoUrl)}"`:''} muted playsinline preload="metadata" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:9px;background:#000"></video>`
        :mediaHtml(p,'')).join('');
    if($('exploregrid'))$('exploregrid').innerHTML=gridHtml(list);
    if($('profilegrid'))$('profilegrid').innerHTML=gridHtml(list.filter(p=>p.username===me()));
    const stories=document.querySelector('#home .stories');
    if(stories){
      const storyUsers=[...new Set(list.filter(p=>p.type==='Story').map(p=>p.username))];
      stories.innerHTML=`<div class="story" onclick="openQuickPage('upload')"><div class="ring"><img src="${esc(avatarFor(me()))}"></div><small>Your story</small></div>`
        +storyUsers.map(u=>`<div class="story" onclick="openConversation('${esc(u)}')"><div class="ring"><img src="${esc(avatarFor(u))}"></div><small>${esc(u)}</small></div>`).join('');
    }
    hydrate(document);
  }
  renderProfile();loadChats();
}
function vgBumpCount(attr,id,delta){document.querySelectorAll('['+attr+'="'+id+'"]').forEach(e=>{e.textContent=Math.max(0,(+e.textContent||0)+delta)})}
window.vgLike=async(el,target,postId)=>{like(el);if(!me()||!postId)return;
  try{const cur=await get('/postLikes/'+postId+'/'+me());
    if(cur){await req('/postLikes/'+postId+'/'+me(),'DELETE');vgBumpCount('data-like-count',postId,-1)}
    else{await put('/postLikes/'+postId+'/'+me(),true);vgBumpCount('data-like-count',postId,1);
      post('/likes',{username:me(),target,postId,createdAt:Date.now()}).catch(()=>{})}
  }catch(e){toast('Like offline — internet check koro')}};
window.vgComment=target=>{if(!me())return;const c=prompt('Comment lekho');if(c&&c.trim())post('/comments',{username:me(),target,value:c.trim(),createdAt:Date.now()}).then(()=>toast('Comment posted ✓')).catch(()=>toast('Comment fail — internet check koro'))};
window.vgShare=(u,caption,postId)=>{const text='@'+u+': '+(caption||'')+' https://murshidsk.me/';
  if(postId){vgBumpCount('data-share-count',postId,1); // realtime increment
    if(me())post('/shareRecords',{postId,username:me(),target:u,createdAt:Date.now()}).catch(()=>{})}
  if(navigator.share)navigator.share({text}).catch(()=>{});
  else{navigator.clipboard&&navigator.clipboard.writeText(text);toast('Share link copy hoyeche ✓')}};

// ---------- upload (real file first, then post) ----------
const origSwitch=window.switchUpload;
window.switchUpload=(kind,btn)=>{uploadType=kind;if(origSwitch)origSwitch(kind,btn);
  const p=$('mediaPicker');if(p)p.accept=kind==='photo'?'image/*':kind==='story'?'image/*,video/*':'video/*'};
window.publishPreview=async()=>{
  if(publishing)return toast('Upload cholche, wait koro…');
  if(!me())return toast('Age login koro');
  const caption=($('uploadCaption')?$('uploadCaption').value:'').trim();
  let file=$('mediaPicker')&&$('mediaPicker').files[0];
  if(!file){try{file=selectedMedia}catch(e){}}
  if(uploadType!=='story'&&!file)return toast(uploadType==='photo'?'Age photo select koro':'Age video select koro — sudhu caption upload hobe na');
  if(!file&&!caption)return toast('Photo/video select koro');
  if(file){
    const isV=file.type.startsWith('video/'),isI=file.type.startsWith('image/');
    if(uploadType==='video'&&!isV)return toast('Video file select koro (MP4/WebM/MOV)');
    if(uploadType==='photo'&&!isI)return toast('Photo file select koro');
    if(isV&&file.size>15*1024*1024)return toast('Video 15MB er beshi — choto/compress kore dao ('+(file.size/1048576).toFixed(1)+'MB)');
    if(isI&&file.size>10*1024*1024)return toast('Photo 10MB er beshi — choto photo dao');
  }
  const prog=$('uploadProgress'),fill=$('progressFill'),pct=$('progressPercent'),txt=$('progressText');
  const setP=(n,t)=>{if(prog)prog.hidden=false;if(fill)fill.style.width=n+'%';if(pct)pct.textContent=n+'%';if(txt)txt.textContent=t};
  publishing=true;setP(2,file?'Video/photo upload hocche…':'Publishing…');
  try{
    let media={};
    if(file)media=await uploadMedia(file,n=>setP(n,'Uploading '+(file.name||'media')+' … '+n+'%'));
    setP(95,'Feed/Reels-e publish hocche…');
    await post('/posts',{username:me(),caption,
      type:uploadType==='story'?'Story':uploadType==='photo'?'Photo':'Reel',
      audience:$('audience')?$('audience').value:'Everyone',
      mediaId:media.mediaId||null,mediaKind:media.kind||null,mime:media.mime||null,
      chunks:media.chunks||0,fileSize:media.size||0,poster:media.poster||'',
      createdAt:Date.now(),expiresAt:uploadType==='story'?Date.now()+86400000:null,likes:0});
    setP(100,'Published ✓ — feed ar reels-e play hobe');
    toast('Published ✓ video upload hoyeche');
    if($('uploadCaption'))$('uploadCaption').value='';
    if($('mediaPicker'))$('mediaPicker').value='';
    try{clearMedia()}catch(e){}
    feedSig='';await loadFeed();openQuickPage(uploadType==='video'?'reels':'home');
  }catch(e){
    setP(0,'❌ '+e.message);
    toast('Upload fail — Publish abar chap dao (retry)');
  }finally{publishing=false}
};

// ---------- messaging: real user list + realtime chat ----------
async function loadChats(query){
  const chats=$('chatList');if(!chats)return;
  await loadUsers();
  const msgs=await get('/messages');
  const last={};
  if(msgs)Object.values(msgs).forEach(m=>{if(!m)return;
    const other=m.username===me()?m.target:m.target===me()?m.username:null;
    if(other&&(!last[other]||m.createdAt>last[other].createdAt))last[other]=m});
  let users=Object.values(usersMap).filter(u=>u.username!==me());
  // also include people from posts/messages not yet in /users
  const extra=new Set([...allPosts.map(p=>p.username),...Object.keys(last)]);
  extra.forEach(u=>{if(u&&u!==me()&&!usersMap[u])users.push({username:u})});
  users.sort((a,b)=>((last[b.username]||{}).createdAt||0)-((last[a.username]||{}).createdAt||0));
  if(query)users=users.filter(u=>(u.username+' '+(u.name||'')).toLowerCase().includes(query.toLowerCase()));
  const sig=users.map(u=>u.username+':'+((last[u.username]||{}).createdAt||0)).join('|')+'#'+(query||'');
  if(sig===chatSig)return;chatSig=sig;
  chats.innerHTML=users.length?users.map(u=>`<button class="chatrow chat-entry" onclick="openConversation('${esc(u.username)}')">
    <img src="${esc(avatarFor(u.username))}"><span><b>${esc(u.name||u.username)}</b><small>${last[u.username]?esc(last[u.username].value):'@'+esc(u.username)+' · Message pathao'}</small></span>
    ${last[u.username]?`<time>${new Date(last[u.username].createdAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</time>`:''}</button>`).join('')
    :'<div class="info" style="padding:18px">Ekhono onno user nai — bondhu ke murshidsk.me te register korte bolo, ekhane list-e asbe.</div>';
}
window.filterChats=q=>{chatSig='';loadChats(q)};
async function renderChat(){
  if(!peer)return;
  const data=await get('/messages');
  const list=data?Object.values(data).filter(m=>m&&((m.username===me()&&m.target===peer)||(m.username===peer&&m.target===me())))
    .sort((a,b)=>a.createdAt-b.createdAt):[];
  const box=$('chatMessages');if(!box)return;
  const html=list.length?list.map(m=>`<div class="bubble ${m.username===me()?'sent':'received'}">${esc(m.value)}</div>`).join('')
    :'<div class="info" style="padding:15px;text-align:center">Chat suru koro — prothom message pathao 👇</div>';
  if(box.dataset.sig!==html){box.dataset.sig=html;box.innerHTML=html;box.scrollTop=999999}
}
const origOpen=window.openConversation;
window.openConversation=async(name)=>{
  peer=String(name||'').toLowerCase();
  if(origOpen)origOpen(nameFor(peer),'');
  const av=$('conversationAvatar');if(av)av.src=avatarFor(peer);
  const nm=$('conversationName');if(nm)nm.textContent=nameFor(peer)+' (@'+peer+')';
  await renderChat();
  clearInterval(chatTimer);chatTimer=setInterval(()=>{if(!$('conversationPanel').hidden)renderChat()},3000);
};
window.sendChatMessage=async e=>{
  e.preventDefault();const input=$('chatInput'),v=input.value.trim();if(!v)return;
  if(!me())return toast('Age login koro');
  if(!peer)return toast('Age chat list theke user select koro');
  const box=$('chatMessages');
  if(box.querySelector('.info'))box.innerHTML='';
  const b=document.createElement('div');b.className='bubble sent';b.textContent=v;box.appendChild(b);box.scrollTop=999999;input.value='';
  try{await post('/messages',{username:me(),target:peer,value:v,createdAt:Date.now()});
    b.textContent=v+' ✓';chatSig='';loadChats();renderChat();
  }catch(err){b.textContent=v+' ❌ fail — abar pathao';toast('Message fail — internet check koro')}
};

// ---------- calls / meetings / screen share (real Jitsi WebRTC) ----------
const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-');
function openRoom(){toast('In-app live/call use koro')}
window.startCall=type=>{
  if(!me())return toast('Age login koro');
  let target=peer||prompt('Kake call korbe? Username dao');if(!target)return;
  target=target.trim().replace(/^@/,'').toLowerCase();
  if(target===me())return toast('Nijer sathe call hobe na');
  const pair=[slug(me()),slug(target)].sort();
  post('/calls',{username:me(),target,value:type,createdAt:Date.now()}).catch(()=>{});
  toast((type==='video'?'Video':'Voice')+' call: @'+target);
  openRoom('VideoGram-'+pair[0]+'-'+pair[1],type!=='video')};
window.endCall=()=>{const s=$('callScreen');if(s)s.hidden=true;toast('Call ended')};
window.createMeeting=()=>{if(!me())return toast('Age login koro');
  const code='VG-'+Math.random().toString(36).slice(2,7).toUpperCase();
  const el=$('meetingCode');if(el){el.hidden=false;el.textContent='ROOM CODE  '+code}
  post('/meetings',{username:me(),value:code,createdAt:Date.now()}).catch(()=>{});openRoom('VideoGram-'+code,false)};
window.joinMeeting=()=>{const v=($('meetingInput').value||'').trim().toUpperCase();if(!v)return toast('Meeting code dao');
  openRoom('VideoGram-'+(v.startsWith('VG-')?v:'VG-'+v),false)};
window.vgScreenShare=async()=>{
  if(navigator.mediaDevices&&navigator.mediaDevices.getDisplayMedia){
    try{const s=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true});
      toast('Screen share ready — meeting room-e share koro');s.getTracks().forEach(t=>t.stop());window.createMeeting();
    }catch(e){toast('Screen share cancel/permission nai')}
  }else{toast('Mobile browser-e screen share support nai — VideoGram APK ba desktop browser use koro');window.createMeeting()}
};

// ---------- clear demo, init ----------
function clearDemo(){
  document.querySelectorAll('#notifications .chatrow,#notifications .activity-row,#calls .recent-call').forEach(e=>e.remove());
  const pb=document.querySelector('.publish-button');if(pb)pb.innerHTML='<span>✦</span> Publish <span>↗</span>';
  const fn=document.querySelector('.upload-footnote');if(fn)fn.textContent='Video/photo asol file upload hobe (video 15MB porjonto) — feed ar reels-e sobai play korte parbe.';
  const sb=document.querySelector('#explore .searchbox');
  if(sb&&!sb.querySelector('input')){sb.innerHTML='<input id="exploreSearch" placeholder="⌕ Search people, username…" style="background:none;border:0;color:inherit;width:100%;outline:none">';
    $('exploreSearch').oninput=e=>{const q=e.target.value.trim().toLowerCase();
      document.querySelectorAll('#exploregrid > *').forEach((el,i)=>{el.style.display=!q||(allPosts[i]&&allPosts[i].username.includes(q))?'':'none'});
      if(q){const found=Object.values(usersMap).filter(u=>u.username.includes(q));
        if(found.length)toast('User: '+found.map(u=>'@'+u.username).join(', ')+' — Messages-e giye chat koro')}}}
  const plus=document.querySelector('#messages .round-glass');
  if(plus)plus.onclick=()=>{const i=document.querySelector('#messages .message-tools input');if(i){i.focus();i.placeholder='⌕ Username search kore chat koro'}};
  document.querySelectorAll('#meetings *').forEach(e=>{if(e.children.length===0&&/screen share/i.test(e.textContent)){const card=e.closest('div,button');if(card)card.onclick=()=>window.vgScreenShare()}});
  document.querySelectorAll('p,small,div').forEach(e=>{if(e.children.length===0&&/front-end preview|Demo interface|Demo only|UI previews|prototype only|connect account service/i.test(e.textContent))e.textContent='VideoGram live — Firebase sync + in-app live/call (WebRTC).'});
  if('serviceWorker' in navigator)navigator.serviceWorker.getRegistrations().then(rs=>rs.forEach(r=>r.unregister())).catch(()=>{});
}
clearDemo();loadFeed();
// V14: duplicate tap-toggle handler removed (double-toggle bug)
setInterval(()=>{if(document.hidden)return;
  if(document.querySelector('#home.active,#reels.active,#profile.active'))loadFeed();
  if(document.querySelector('#messages.active'))loadChats();
},15000);

// ---------- first screen: Login / Register ----------
(function(){
  if(me()&&localStorage.getItem('vg_token')){loadUsers().then(renderProfile);return}
  const ov=document.createElement('section');ov.className='page active';ov.id='authPage';
  ov.innerHTML=`<div class="profilehead"><div class="logo">VideoGram<span class="logo-dot">.</span></div>
  <p style="color:#aaa;font-size:13px;margin-top:8px">Video, Reels, Live, Call — sob ek app e</p></div>
  <div style="max-width:420px;margin:0 auto;padding:0 18px">
  <div class="searchbox"><input id="authUser" placeholder="👤 Username" style="background:none;border:0;color:inherit;width:100%;outline:none"></div>
  <div class="searchbox"><input id="authEmail" type="email" placeholder="✉️ Email" style="background:none;border:0;color:inherit;width:100%;outline:none"></div>
  <div class="searchbox"><input id="authPass" type="password" placeholder="🔒 Password" style="background:none;border:0;color:inherit;width:100%;outline:none"></div>
  <button id="authMain" style="width:100%;padding:15px;border-radius:28px;border:1px solid #ffffff55;background:#ffffff18;backdrop-filter:blur(28px);color:#fff;font-weight:800;cursor:pointer">Login</button>
  <button id="authToggle" style="width:100%;padding:13px;margin-top:10px;border-radius:28px;border:0;background:none;color:#fff;cursor:pointer">Account nai? Create account</button>
  <button id="authForgot" style="width:100%;padding:8px;border:0;background:none;color:#aaa;cursor:pointer">Forgot password?</button>
  <p id="authMsg" style="text-align:center;color:#ff8fa3;font-size:13px;min-height:18px"></p></div>`;
  document.querySelectorAll('.page.active').forEach(p=>p.classList.remove('active'));
  document.body.appendChild(ov);
  let reg=false;
  const msg=t=>$('authMsg').textContent=t;
  $('authToggle').onclick=()=>{reg=!reg;$('authMain').textContent=reg?'Create account':'Login';
    $('authToggle').textContent=reg?'Account ache? Login':'Account nai? Create account';msg('')};
  $('authForgot').onclick=async()=>{const email=$('authEmail').value.trim();if(!email)return msg('Age email dao');
    const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestType:'PASSWORD_RESET',email})});
    msg(r.ok?'Password reset email pathano hoyeche ✓':'Reset fail — email check koro')};
  $('authMain').onclick=async()=>{
    let user=$('authUser').value.trim().replace(/^@/,'').toLowerCase();
    const email=$('authEmail').value.trim().toLowerCase(),pass=$('authPass').value;
    if(!email||pass.length<6)return msg('Email ar 6+ character password dao');
    if(reg&&!/^[a-z0-9._]{3,30}$/.test(user))return msg('Username 3-30 character: a-z 0-9 . _');
    msg('Please wait…');
    try{
      await loadUsers();
      if(reg&&usersMap[user]&&usersMap[user].email!==email)return msg('Ei username onno keu niye niyeche — onno username dao');
      const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:'+(reg?'signUp':'signInWithPassword')+'?key='+KEY,
        {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:pass,returnSecureToken:true})});
      const d=await r.json();
      if(!r.ok)throw new Error((d.error&&d.error.message)||'Auth fail');
      if(!reg){const found=Object.values(usersMap).find(u=>u.email===email);if(found)user=found.username;if(!user)user=email.split('@')[0].replace(/[^a-z0-9._]/g,'')}
      localStorage.setItem('vg_user',user);localStorage.setItem('vg_token',d.idToken);
      localStorage.setItem('vg_email',email);localStorage.setItem('vg_uid',d.localId||'');
      const existing=usersMap[user]||{};
      await put('/users/'+user,{...existing,username:user,name:existing.name||user,bio:existing.bio||'',photo:existing.photo||'',email,uid:d.localId||'',createdAt:existing.createdAt||Date.now(),updatedAt:Date.now()}).catch(()=>{});
      ov.remove();document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id==='home'));
      toast('Welcome @'+user+' ✓');feedSig='';chatSig='';clearDemo();loadFeed();
    }catch(e){msg(/EMAIL_EXISTS/.test(e.message)?'Email diye account ache — Login koro':/INVALID|NOT_FOUND|PASSWORD/.test(e.message)?'Email/password vul — abar check koro':e.message)}
  };
})();

// ---------- Plus/Create: animated 4 options (Post / Story / Reel / Streaming) ----------
(function(){
  const ov=document.createElement('div');ov.id='vgCreateMenu';ov.hidden=true;
  ov.style.cssText='position:fixed;inset:0;z-index:90;background:rgba(5,5,18,.55);backdrop-filter:blur(14px);display:grid;place-items:end center;padding:0 16px 110px';
  ov.innerHTML=`<style>@keyframes vgPop{from{opacity:0;transform:translateY(46px) scale(.92)}to{opacity:1;transform:none}}
  .vg-create-card{animation:vgPop .45s cubic-bezier(.2,1.4,.3,1) both;width:min(94vw,430px);border-radius:30px;border:1px solid #ffffff55;background:#ffffff18;backdrop-filter:blur(30px) saturate(180%);box-shadow:inset 0 1px 3px #ffffff44,0 18px 50px #000c;padding:18px;color:#fff}
  .vg-create-opt{display:flex;align-items:center;gap:14px;width:100%;text-align:left;padding:15px;margin-top:10px;border-radius:22px;border:1px solid #ffffff33;background:#ffffff14;color:#fff;cursor:pointer;animation:vgPop .5s cubic-bezier(.2,1.4,.3,1) both;transition:transform .2s}
  .vg-create-opt:active{transform:scale(.96)} .vg-create-opt span{font-size:26px} .vg-create-opt b{display:block;font-size:16px} .vg-create-opt small{color:#cfd2e6}</style>
  <div class="vg-create-card"><b style="font-size:19px">Create ✦</b>
   <button class="vg-create-opt" data-vgcreate="post" style="animation-delay:.03s"><span>🖼️</span><span><b>Post</b><small>Photo post upload</small></span></button>
   <button class="vg-create-opt" data-vgcreate="story" style="animation-delay:.09s"><span>◉</span><span><b>Story</b><small>24 hour photo/video story</small></span></button>
   <button class="vg-create-opt" data-vgcreate="reel" style="animation-delay:.15s"><span>🎬</span><span><b>Reel upload</b><small>Video reel — feed ar reels-e play hobe</small></span></button>
   <button class="vg-create-opt" data-vgcreate="live" style="animation-delay:.21s"><span>🔴</span><span><b>Streaming / Live</b><small>Thumbnail + caption diye nijer live</small></span></button>
   <button id="vgCreateClose" style="width:100%;padding:12px;margin-top:12px;border:0;background:none;color:#fff;cursor:pointer">Cancel</button>
  </div>`;
  document.body.appendChild(ov);
  const open=()=>{ov.hidden=false};
  const close=()=>{ov.hidden=true};
  ov.addEventListener('click',e=>{if(e.target===ov)close()});
  $('vgCreateClose').onclick=close;
  ov.querySelectorAll('[data-vgcreate]').forEach(b=>b.onclick=()=>{
    close();
    if(!me())return toast('Age login koro');
    const k=b.dataset.vgcreate;
    if(k==='live'){toast('🔴 Nijer live setup khulchi…');window.createMeeting();return}
    openQuickPage('upload');
    const kind=k==='post'?'photo':k==='story'?'story':'video';
    const tab=document.querySelector('.upload-tab[data-kind="'+kind+'"]');
    window.switchUpload(kind,tab);
    toast(k==='post'?'🖼️ Post: photo select koro':k==='story'?'◉ Story: photo/video select koro':'🎬 Reel: video select koro');
  });
  document.addEventListener('click',e=>{
    const nav=e.target.closest('.navitem.create-nav');
    const drawer=e.target.closest('.drawer-link');
    if(nav||(drawer&&/Create post/.test(drawer.textContent))){
      e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
      if(drawer)closeAppMenu();
      open();
    }
  },true);
})();

// ---------- Reels: vertical snap scroll, right icon rail, tap play/pause ----------
(function(){
  const st=document.createElement('style');
  st.textContent=`#reels.active{height:calc(100dvh - 84px);overflow-y:auto;scroll-snap-type:y mandatory;scrollbar-width:none}
  #reels::-webkit-scrollbar{display:none}
  #reels .reel{height:calc(100dvh - 108px);min-height:480px;scroll-snap-align:start;scroll-snap-stop:always;margin:6px 12px}
  #reels .reelinfo{right:76px}
  .vg-rail{position:absolute;right:10px;bottom:18px;display:flex;flex-direction:column;gap:14px;z-index:5}
  .vg-rail button{width:52px;height:52px;border-radius:50%;border:1px solid #ffffff44;background:#00000055;backdrop-filter:blur(18px);color:#fff;font-size:21px;cursor:pointer;display:grid;place-items:center;line-height:1}
  .vg-rail button small{font-size:8px;color:#eee}
  .vg-rail button:active{transform:scale(.9)}`;
  document.head.appendChild(st);
})();
window.vgMore=target=>{
  const a=prompt('@'+target+' — 1 Share, 2 Message, 3 Report, 4 Block');
  if(a==='1')vgShare(target,'');
  else if(a==='2'){openQuickPage('messages');openConversation(target)}
  else if(a==='3')post('/reports',{username:me(),target,value:'reel report',createdAt:Date.now()}).then(()=>toast('Report sent ✓')).catch(()=>toast('Report fail'));
  else if(a==='4')post('/blocks',{username:me(),target,createdAt:Date.now()}).then(()=>toast('@'+target+' blocked')).catch(()=>toast('Block fail'));
};

// ---------- V12: settings all working + comment sheet + create-menu fix ----------
const VG_VER='14';
(function(){ // create menu must NEVER show on entry; Cancel/backdrop close
  const st=document.createElement('style');
  st.textContent=`#vgCreateMenu[hidden],#vgCommentSheet[hidden]{display:none!important}
  .vg-set-row{display:flex;align-items:center;gap:12px;padding:13px 2px;border-bottom:1px solid #ffffff14}
  .vg-set-row .grow{flex:1}.vg-set-row small{display:block;color:#9da2b7;font-size:11px;margin-top:3px}
  .vg-btn{padding:10px 16px;border-radius:20px;border:1px solid #ffffff55;background:#ffffff18;color:#fff;font-weight:700;cursor:pointer}
  .vg-input{width:100%;padding:12px;border-radius:16px;border:1px solid #ffffff33;background:#ffffff10;color:#fff;outline:none;margin:6px 0}
  select.vg-input option{color:#111}
  body.vg-reduce-motion *{animation:none!important;transition:none!important}
  body.vg-large-text{font-size:118%} body.vg-contrast .page,body.vg-contrast header{filter:contrast(1.25)}
  body.vg-no-glass *{backdrop-filter:none!important}`;
  document.head.appendChild(st);
  const m=$('vgCreateMenu');if(m){m.hidden=true;
    const close=()=>{m.hidden=true};
    const c=$('vgCreateClose');if(c)c.onclick=close;
    m.addEventListener('click',e=>{if(e.target===m)close()});
  }
  if('serviceWorker' in navigator)navigator.serviceWorker.getRegistrations().then(rs=>rs.forEach(r=>r.unregister())).catch(()=>{});
  if(window.caches&&localStorage.getItem('vg_cache_ver')!==VG_VER){
    caches.keys().then(ks=>Promise.all(ks.map(k=>caches.delete(k))));
    localStorage.setItem('vg_cache_ver',VG_VER);
  }
})();
function vgSettings(){try{return JSON.parse(localStorage.getItem('vg_settings')||'{}')}catch(e){return{}}}
async function vgSaveSetting(k,v){
  const s=vgSettings();s[k]=v;localStorage.setItem('vg_settings',JSON.stringify(s));
  applyVgSettings();
  if(me())patch('/users/'+me()+'/settings',{[k]:v}).catch(()=>{});
  toast('Setting saved ✓');
}
function applyVgSettings(){
  const s=vgSettings();
  document.body.classList.toggle('vg-reduce-motion',!!s.reduceMotion);
  document.body.classList.toggle('vg-large-text',!!s.largeText);
  document.body.classList.toggle('vg-contrast',!!s.highContrast);
  document.body.classList.toggle('vg-no-glass',s.glass===false);
  if(s.language)document.documentElement.lang=s.language;
  if(s.accent)document.documentElement.style.setProperty('--accent',s.accent);
}
applyVgSettings();
window.vgSave=id=>{
  const arr=JSON.parse(localStorage.getItem('vg_saved')||'[]');
  const i=arr.indexOf(id);
  if(i>=0){arr.splice(i,1);toast('Saved theke remove ✓')}else{arr.push(id);toast('Saved in VideoGram ✓')}
  localStorage.setItem('vg_saved',JSON.stringify(arr));
  if(me())put('/users/'+me()+'/saved',arr).catch(()=>{});
};
const timeAgo=t=>{const d=(Date.now()-t)/1000;if(d<60)return'now';if(d<3600)return Math.floor(d/60)+'m ago';if(d<86400)return Math.floor(d/3600)+'h ago';return new Date(t).toLocaleDateString()};

// ----- comment sheet (feed + reels) -----
let commentPost=null,commentOwner='',commentTimer=null,replyTo=null;
(function(){
  const ov=document.createElement('div');ov.id='vgCommentSheet';ov.hidden=true;
  ov.style.cssText='position:fixed;inset:0;z-index:1000;pointer-events:auto;background:rgba(5,5,18,.55);backdrop-filter:blur(12px);display:grid;place-items:end center';
  ov.innerHTML=`<div style="width:min(96vw,520px);max-height:82dvh;display:flex;flex-direction:column;border-radius:28px 28px 0 0;border:1px solid #ffffff55;background:rgba(18,18,38,.92);backdrop-filter:blur(30px);color:#fff;padding:16px">
   <div style="display:flex;align-items:center;justify-content:space-between"><b id="vgCommentTitle">Comments</b>
   <button class="vg-x" id="vgCommentClose" style="border:0;background:none;color:#fff;font-size:24px;cursor:pointer">×</button></div>
   <div id="vgCommentList" style="overflow-y:auto;flex:1;padding:10px 2px;min-height:180px"></div>
   <div id="vgReplyHint" style="font-size:12px;color:#b7aaff"></div>
   <div style="display:flex;gap:9px;align-items:center">
    <img id="vgCommentMyAvatar" style="width:38px;height:38px;border-radius:50%;object-fit:cover">
    <input id="vgCommentInput" placeholder="Comment lekho…" style="flex:1;padding:13px;border-radius:24px;border:1px solid #ffffff33;background:#ffffff10;color:#fff;outline:none">
    <button id="vgCommentSend" class="vg-btn">Post</button>
   </div></div>`;
  document.body.appendChild(ov);
  const close=()=>{ov.hidden=true;clearInterval(commentTimer)};
  $('vgCommentClose').onclick=close;
  ov.addEventListener('click',e=>{if(e.target===ov)close()});
  $('vgCommentSend').onclick=vgPostComment;
  $('vgCommentInput').addEventListener('keydown',e=>{if(e.key==='Enter')vgPostComment()});
})();
async function renderComments(){
  const list=$('vgCommentList');if(!list||!commentPost)return;
  await loadUsers();
  const data=await get('/comments');
  const items=data?Object.entries(data).map(([id,c])=>({...c,id}))
    .filter(c=>c&&(c.postId===commentPost||(!c.postId&&c.target===commentOwner)))
    .sort((a,b)=>a.createdAt-b.createdAt):[];
  document.querySelectorAll('[data-comment-count="'+commentPost+'"]').forEach(e=>e.textContent=items.length);
  $('vgCommentTitle').textContent='Comments · '+items.length;
  list.innerHTML=items.length?items.map(c=>{
    const liked=c.likes&&c.likes[me()];
    return `<div style="display:flex;gap:11px;padding:10px 0;${c.parentId?'margin-left:34px':''}">
     <img src="${esc(avatarFor(c.username))}" style="width:38px;height:38px;border-radius:50%;object-fit:cover;cursor:pointer" onclick="openQuickPage('messages');openConversation('${esc(c.username)}')">
     <div style="flex:1"><b>@${esc(c.username)}</b> <span style="color:#9da2b7;font-size:11px">${timeAgo(c.createdAt)}</span>
     <div style="margin-top:3px">${esc(c.value)}</div>
     <div style="font-size:12px;color:#b7aaff;margin-top:5px;display:flex;gap:16px">
      <span style="cursor:pointer" onclick="vgCommentLike('${esc(c.id)}')">${liked?'♥':'♡'} ${c.likes?Object.keys(c.likes).length:0}</span>
      <span style="cursor:pointer" onclick="vgReply('${esc(c.id)}','${esc(c.username)}')">Reply</span>
      ${c.username===me()?`<span style="cursor:pointer;color:#ff8fa3" onclick="vgCommentDelete('${esc(c.id)}')">Delete</span>`:''}
     </div></div></div>`}).join('')
    :'<div style="text-align:center;color:#9da2b7;padding:28px">Ekhono comment nai — prothom comment koro 💬</div>';
}
window.vgComment=(postId,owner)=>{
  if(!me())return toast('Age login koro');
  // backward compat: old single-arg calls
  if(owner===undefined){owner=postId;const p=allPosts.find(x=>x.username===owner);postId=p?p.id:owner}
  commentPost=postId;commentOwner=owner;replyTo=null;$('vgReplyHint').textContent='';
  $('vgCommentMyAvatar').src=avatarFor(me());
  $('vgCommentSheet').hidden=false;
  renderComments();
  clearInterval(commentTimer);commentTimer=setInterval(()=>{if(!$('vgCommentSheet').hidden)renderComments()},4000);
  setTimeout(()=>$('vgCommentInput').focus(),250);
};
window.vgReply=(id,user)=>{replyTo=id;$('vgReplyHint').textContent='↩ Reply to @'+user+' (tap Post)';
  $('vgCommentInput').value='@'+user+' ';$('vgCommentInput').focus()};
window.vgCommentLike=async id=>{
  const cur=await get('/comments/'+id+'/likes/'+me());
  if(cur)await req('/comments/'+id+'/likes/'+me(),'DELETE').catch(()=>{});
  else await put('/comments/'+id+'/likes/'+me(),true).catch(()=>toast('Like fail'));
  renderComments();
};
window.vgCommentDelete=async id=>{
  if(!confirm('Comment delete korbe?'))return;
  await req('/comments/'+id,'DELETE').catch(()=>toast('Delete fail'));
  renderComments();feedSig='';
};
async function vgPostComment(){
  const input=$('vgCommentInput'),v=input.value.trim();if(!v)return;
  const ownerSettings=(usersMap[commentOwner]||{}).settings||{};
  if(commentOwner!==me()&&ownerSettings.allowComments==='nobody')return toast('@'+commentOwner+' comment off koreche');
  const hidden=String(ownerSettings.hiddenWords||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  if(hidden.some(w=>v.toLowerCase().includes(w)))return toast('Ei word comment-e allowed na');
  input.value='';
  try{
    await post('/comments',{postId:commentPost,target:commentOwner,username:me(),value:v,parentId:replyTo||null,createdAt:Date.now()});
    replyTo=null;$('vgReplyHint').textContent='';
    await renderComments();feedSig='';
    toast('Comment posted ✓');
  }catch(e){input.value=v;toast('Comment fail — internet check kore abar Post chap dao')}
}

// ----- notifications / mentions (real, respects settings) -----
async function loadNotifications(){
  const host=$('notifications');if(!host||!me())return;
  const s=vgSettings();
  const[likes,comments,msgs]=await Promise.all([get('/likes'),get('/comments'),get('/messages'),loadUsers()]);
  const items=[];
  if(s.notifLikes!==false&&likes)Object.values(likes).forEach(x=>{if(x&&x.target===me()&&x.username!==me())items.push({u:x.username,t:x.createdAt,txt:'liked your post',icon:'♥'})});
  if(s.notifComments!==false&&comments)Object.values(comments).forEach(x=>{if(x&&x.target===me()&&x.username!==me())items.push({u:x.username,t:x.createdAt,txt:'commented: '+x.value,icon:'💬'});
    if(s.notifMentions!==false&&x&&x.username!==me()&&String(x.value||'').includes('@'+me()))items.push({u:x.username,t:x.createdAt,txt:'mentioned you: '+x.value,icon:'＠'})});
  if(s.notifMessages!==false&&msgs)Object.values(msgs).forEach(x=>{if(x&&x.target===me())items.push({u:x.username,t:x.createdAt,txt:'messaged: '+x.value,icon:'✉'})});
  items.sort((a,b)=>b.t-a.t);
  host.querySelectorAll('.activity-card,.vg-empty-notif').forEach(e=>e.remove());
  const html=items.slice(0,50).map(x=>`<div class="activity-card" onclick="openQuickPage('messages');openConversation('${esc(x.u)}')" style="cursor:pointer">
    <img src="${esc(avatarFor(x.u))}"><span><b>@${esc(x.u)}</b> ${esc(x.txt)}<small>${timeAgo(x.t)}</small></span><i>${x.icon}</i></div>`).join('')
    ||'<div class="vg-empty-notif" style="padding:22px;text-align:center;color:#9da2b7">Ekhono notification nai — like/comment/message ele ekhane dekhabe.</div>';
  host.insertAdjacentHTML('beforeend',html);
}
setInterval(()=>{if(document.querySelector('#notifications.active'))loadNotifications()},8000);

// ----- settings: every row working -----
function setRow(title,sub,control){return `<div class="vg-set-row"><div class="grow"><b>${title}</b><small>${sub}</small></div>${control}</div>`}
function toggleHtml(key,def){const s=vgSettings();const on=s[key]===undefined?!!def:!!s[key];
  return `<div class="toggle ${on?'on':''}" onclick="this.classList.toggle('on');vgSaveSetting('${key}',this.classList.contains('on'))"></div>`}
function selectHtml(key,opts){const s=vgSettings();
  return `<select class="vg-input" style="width:auto" onchange="vgSaveSetting('${key}',this.value)">${opts.map(o=>`<option value="${o[0]}" ${s[key]===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select>`}
window.vgLogout=()=>{['vg_user','vg_token','vg_email','vg_uid'].forEach(k=>localStorage.removeItem(k));location.reload()};
window.vgGoProfile=(focusPass,photo)=>{
  document.querySelectorAll('.page').forEach(x=>x.classList.toggle('active',x.id==='profile'));
  document.querySelectorAll('.navitem').forEach(x=>x.classList.toggle('active',x.dataset.page==='profile'));
  vgEditProfile(!!photo);
  if(focusPass)setTimeout(()=>$('epCurPass')&&$('epCurPass').focus(),450);
};
async function renderSettingDetail(key){
  const host=$('detailContent');if(!host)return;
  const s=vgSettings(),u=me(),p=usersMap[u]||{};
  const titles={account:['ACCOUNT CENTER','Your account'],'edit-profile':['PROFILE','Edit profile'],password:['SECURITY','Password and login'],
   security:['SECURITY CENTER','Security'],privacy:['PRIVACY','Account privacy'],interactions:['INTERACTIONS','Comments, mentions and tags'],
   blocked:['SAFETY','Blocked accounts'],notifications:['PREFERENCES','Notifications'],appearance:['DISPLAY','Appearance'],
   language:['LANGUAGE','App language'],accessibility:['ACCESSIBILITY','Accessibility'],media:['MEDIA & DATA','Media quality'],
   saved:['YOUR CONTENT','Saved and archive'],help:['SUPPORT','Help and support'],about:['ABOUT','About VideoGram']};
  const t=titles[key]||['SETTINGS',key];
  $('detailEyebrow').textContent=t[0];$('detailTitle').textContent=t[1];
  $('detailDescription').textContent='Sob change save hoy — Firebase + ei device-e.';
  let h='';
  if(key==='account'){
    h=setRow('Profile information','@'+u+' · '+(p.name||u),`<button class="vg-btn" onclick="vgGoProfile(false,false)">Edit profile</button>`)
     +setRow('Profile picture / icon','Change your profile photo',`<button class="vg-btn" onclick="vgGoProfile(false,true)">📷 Change</button>`)
     +setRow('Email','Linked email',`<b>${esc(localStorage.getItem('vg_email')||'-')}</b>`)
     +`<div class="vg-set-row"><div class="grow"><b>Phone</b><small>Optional contact number</small></div>
        <input id="setPhone" class="vg-input" style="width:150px" placeholder="+91…" value="${esc(p.phone||'')}">
        <button class="vg-btn" onclick="vgSavePhone()">Save</button></div>`
     +setRow('Login activity','This device · '+(navigator.platform||'browser')+' · now',`<button class="vg-btn" onclick="toast('Ei device-i logged in ache ✓')">Review</button>`)
     +setRow('Logout','Sign out of VideoGram',`<button class="vg-btn" onclick="vgLogout()">Logout</button>`)
     +setRow('Delete account','Permanently delete account',`<button class="vg-btn" style="color:#ff8fa3" onclick="vgGoProfile(true,false);toast('Current password diye Delete chap dao')">Delete</button>`);
  }else if(key==='edit-profile'){
    h=setRow('Profile photo','Choose a new profile picture',`<button class="vg-btn" onclick="vgGoProfile(false,true)">📷 Change</button>`)
     +setRow('Display name / username / bio',(p.name||u)+' · @'+u,`<button class="vg-btn" onclick="vgGoProfile(false,false)">Edit</button>`);
  }else if(key==='password'||key==='security'){
    h=setRow('Change password','Current password diye new password set koro',`<button class="vg-btn" onclick="vgGoProfile(true,false)">Change</button>`)
     +setRow('Two-factor authentication','Extra sign-in protection flag (account-e save hoy)',toggleHtml('twoFactor',false))
     +setRow('Login alerts','New sign-in hole notification',toggleHtml('loginAlerts',true))
     +setRow('Login activity','This device · now',`<button class="vg-btn" onclick="toast('Ei device-i logged in ache ✓')">Review</button>`)
     +setRow('Logout','Sign out',`<button class="vg-btn" onclick="vgLogout()">Logout</button>`);
  }else if(key==='privacy'){
    h=setRow('Private account','On hole onno user tomar post dekhbe na',`<div class="toggle ${p.private?'on':''}" onclick="vgTogglePrivate(this)"></div>`)
     +setRow('Activity status','People can see when you are active',toggleHtml('activityStatus',true))
     +setRow('Allow sharing','Others can share your posts',toggleHtml('allowSharing',true));
  }else if(key==='interactions'){
    h=setRow('Allow comments','Who can comment on your posts',selectHtml('allowComments',[['everyone','Everyone'],['nobody','Nobody']]))
     +setRow('Mentions','Who can mention you (@'+u+')',selectHtml('mentions',[['everyone','Everyone'],['nobody','Nobody']]))
     +setRow('Tags','Review tags before they appear',toggleHtml('reviewTags',false))
     +`<div class="vg-set-row"><div class="grow"><b>Hidden words</b><small>Comma diye lekho — ei word comment-e block hobe</small></div>
        <input id="setHidden" class="vg-input" style="width:170px" placeholder="word1, word2" value="${esc(s.hiddenWords||'')}">
        <button class="vg-btn" onclick="vgSaveSetting('hiddenWords',document.getElementById('setHidden').value)">Save</button></div>`;
  }else if(key==='blocked'){
    h='<div id="blockedList">Loading…</div>'
     +`<div class="vg-set-row"><input id="blockUser" class="vg-input" placeholder="@username block koro">
        <button class="vg-btn" onclick="vgBlockUser()">Block</button></div>`;
  }else if(key==='notifications'){
    h=setRow('Likes','Like notification',toggleHtml('notifLikes',true))
     +setRow('Comments','Comment notification',toggleHtml('notifComments',true))
     +setRow('Mentions','@mention notification',toggleHtml('notifMentions',true))
     +setRow('Messages and calls','Message/call alerts',toggleHtml('notifMessages',true))
     +setRow('Followers','Follow updates',toggleHtml('notifFollowers',true))
     +setRow('Live and stories','Creator live/story updates',toggleHtml('notifLive',true))
     +setRow('Browser notifications','Device notification permission',`<button class="vg-btn" onclick="vgAskNotif()">Allow</button>`)
     +setRow('Open activity','Mentions/likes/comments list',`<button class="vg-btn" onclick="openQuickPage('notifications');loadNotifications()">Open</button>`);
  }else if(key==='appearance'){
    h=setRow('Theme','Dark / Light / AMOLED / Ocean / Violet',`<button class="vg-btn" onclick="document.querySelector('.settings-group[data-search*=theme]').scrollIntoView({behavior:'smooth'})">Choose</button>`)
     +setRow('Accent color','Highlight color',selectHtml('accent',[['#8d80ff','Violet'],['#47d7ff','Blue'],['#ff5c8a','Pink'],['#2ee6a8','Green']]))
     +setRow('Glass effects','Translucent glass surfaces',toggleHtml('glass',true))
     +setRow('Bright visuals','Brighter screen mode',`<button class="vg-btn" onclick="toggleVisualBrightness()">Toggle</button>`)
     +setRow('Fullscreen','Immersive display',`<button class="vg-btn" onclick="toggleAppFullscreen()">⛶</button>`);
  }else if(key==='language'){
    h=setRow('Display language','Interface language preference',selectHtml('language',[['en','English'],['bn','বাংলা'],['hi','हिन्दी']]))
     +setRow('Translation','Show translations where available',toggleHtml('translation',true));
  }else if(key==='accessibility'){
    h=setRow('Reduce motion','Limit animation/transitions',toggleHtml('reduceMotion',false))
     +setRow('Larger text','Bigger text',toggleHtml('largeText',false))
     +setRow('High contrast','Stronger contrast',toggleHtml('highContrast',false));
  }else if(key==='media'){
    h=setRow('Autoplay videos','Reels/feed auto play',toggleHtml('autoplay',true))
     +setRow('Upload quality','Prefer higher quality uploads',toggleHtml('uploadQuality',true))
     +setRow('Data saver','Kom data — video auto load hobe na',toggleHtml('dataSaver',false))
     +setRow('Clear cache','Purono cache clear kore new version load',`<button class="vg-btn" onclick="vgClearCache()">Clear</button>`);
  }else if(key==='saved'){
    const saved=JSON.parse(localStorage.getItem('vg_saved')||'[]');
    const mine=allPosts.filter(x=>x.username===u);
    h=setRow('Saved collections',saved.length+' saved post',`<button class="vg-btn" onclick="vgShowSaved()">Open</button>`)
     +setRow('My posts archive',mine.length+' post',`<button class="vg-btn" onclick="openQuickPage('profile')">Open</button>`)
     +'<div id="savedList"></div>';
  }else if(key==='help'){
    h=setRow('Help center','Upload/message/call problem hole niche report koro',`<button class="vg-btn" onclick="toast('Report form niche ache 👇')">Open</button>`)
     +`<div class="vg-set-row"><input id="reportText" class="vg-input" placeholder="Problem lekho…">
        <button class="vg-btn" onclick="vgReportProblem()">Report</button></div>`
     +setRow('Community guidelines','Respectful thako, spam/fake account na',`<button class="vg-btn" onclick="toast('Guidelines: respect, no spam, no fake engagement')">Read</button>`);
  }else if(key==='about'){
    h=setRow('App version','VideoGram V12 · Liquid Glass',`<b>12.0</b>`)
     +setRow('Privacy policy','Data handling',`<button class="vg-btn" onclick="window.open('privacy.html','_blank')">View</button>`)
     +setRow('Terms of service','Service terms',`<button class="vg-btn" onclick="window.open('terms.html','_blank')">View</button>`);
  }
  host.innerHTML=h;
  $('settingsDetail').hidden=false;
  $('settingsDetail').scrollIntoView({behavior:'smooth',block:'start'});
  if(key==='blocked')vgRenderBlocked();
}
window.openSettingDetail=key=>{loadUsers().then(()=>renderSettingDetail(key))};
window.vgSavePhone=async()=>{const v=$('setPhone').value.trim();
  await patch('/users/'+me(),{phone:v}).catch(()=>toast('Save fail'));toast('Phone saved ✓')};
window.vgTogglePrivate=async el=>{el.classList.toggle('on');const on=el.classList.contains('on');
  await patch('/users/'+me(),{private:on}).catch(()=>toast('Save fail'));
  if(usersMap[me()])usersMap[me()].private=on;toast(on?'Private account ON':'Public account ✓');feedSig=''};
window.vgRenderBlocked=async()=>{
  const data=await get('/blocks');
  const mine=data?Object.entries(data).filter(([k,v])=>v&&v.username===me()):[];
  const host=$('blockedList');if(!host)return;
  host.innerHTML=mine.length?mine.map(([k,v])=>setRow('@'+esc(v.target),'Blocked',
    `<button class="vg-btn" onclick="vgUnblock('${esc(k)}')">Unblock</button>`)).join('')
    :'<div style="padding:14px;color:#9da2b7">Blocked account nai.</div>';
};
window.vgUnblock=async k=>{await req('/blocks/'+k,'DELETE').catch(()=>{});toast('Unblocked ✓');vgRenderBlocked()};
window.vgBlockUser=async()=>{const v=$('blockUser').value.trim().replace(/^@/,'').toLowerCase();if(!v)return;
  await post('/blocks',{username:me(),target:v,createdAt:Date.now()}).catch(()=>toast('Block fail'));
  toast('@'+v+' blocked');vgRenderBlocked()};
window.vgAskNotif=async()=>{
  if(!('Notification' in window))return toast('Ei browser-e notification support nai');
  const r=await Notification.requestPermission();
  toast(r==='granted'?'Notifications ON ✓':'Notification permission: '+r);
  if(r==='granted')new Notification('VideoGram',{body:'Notifications chalu hoyeche ✓'});
};
window.vgClearCache=async()=>{
  if(window.caches){const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)))}
  toast('Cache clear ✓ reload hocche');setTimeout(()=>location.reload(),600);
};
window.vgShowSaved=()=>{
  const saved=JSON.parse(localStorage.getItem('vg_saved')||'[]');
  const posts=allPosts.filter(p=>saved.includes(p.id));
  $('savedList').innerHTML=posts.length?posts.map(p=>setRow('@'+esc(p.username),esc(p.caption||p.type||'Post'),
    `<button class="vg-btn" onclick="openQuickPage('home')">View</button>`)).join('')
    :'<div style="padding:14px;color:#9da2b7">Saved post nai — post/reel-e 🔖 chap dao.</div>';
};
window.vgReportProblem=async()=>{const v=$('reportText').value.trim();if(!v)return toast('Problem lekho');
  await post('/reports',{username:me(),target:'support',value:v,createdAt:Date.now()}).catch(()=>toast('Report fail'));
  $('reportText').value='';toast('Report sent ✓')};
// settings page: visible Logout/Delete rows + help button + sync settings from Firebase
(function(){
  const footer=document.querySelector('.settings-footer');
  if(footer&&!$('vgAccountActions')){
    const g=document.createElement('div');g.className='settings-group';g.id='vgAccountActions';
    g.innerHTML=`<div class="settings-group-title">ACCOUNT ACTIONS <span></span></div>
     <div class="settings-item" onclick="openSettingDetail('password')"><span class="setting-symbol orange">⌑</span><span class="setting-text"><b>Password change</b><small>Change your password</small></span><span class="settings-arrow">›</span></div>
     <div class="settings-item" onclick="vgGoProfile(false,true)"><span class="setting-symbol violet">📷</span><span class="setting-text"><b>Change profile icon</b><small>Profile picture change</small></span><span class="settings-arrow">›</span></div>
     <div class="settings-item" onclick="vgLogout()"><span class="setting-symbol blue">↩</span><span class="setting-text"><b>Logout</b><small>Sign out of VideoGram</small></span><span class="settings-arrow">›</span></div>
     <div class="settings-item" onclick="vgGoProfile(true,false);toast('Current password diye Delete chap dao')"><span class="setting-symbol red">🗑</span><span class="setting-text"><b>Delete account</b><small>Permanently delete</small></span><span class="settings-arrow">›</span></div>`;
    footer.before(g);
  }
  const help=document.querySelector('.settings-help');if(help)help.onclick=()=>openSettingDetail('help');
  if(me())get('/users/'+me()+'/settings').then(s=>{if(s){localStorage.setItem('vg_settings',JSON.stringify({...vgSettings(),...s}));applyVgSettings()}});
  loadNotifications();
})();
// upload: chosen file name/size/preview always visible + size guard on select
(function(){
  const picker=$('mediaPicker');if(!picker)return;
  picker.addEventListener('change',()=>{
    const f=picker.files[0];if(!f)return;
    const isV=f.type.startsWith('video/');
    if(isV&&f.size>15*1024*1024)toast('⚠ Video '+(f.size/1048576).toFixed(1)+'MB — 15MB er beshi, compress kore dao');
    else toast('✓ '+(isV?'Video':'Photo')+' select hoyeche: '+f.name+' ('+(f.size/1048576).toFixed(2)+' MB) — caption likhe Publish chap dao');
    const sf=$('selectedFile');if(sf)sf.textContent='✓ '+f.name+' · '+(f.size/1048576).toFixed(2)+' MB';
    const pb=document.querySelector('.publish-button');if(pb)pb.innerHTML='<span>✦</span> Publish '+(isV?'video':'photo')+' <span>↗</span>';
  });
})();

// ---------- V12b: in-app Live + Calls (WebRTC, Firebase signaling, NO external page) ----------
const RTC_CFG={iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}]};
let liveState=null,callState=null;
function vgSheet(id,html){
  let ov=$(id);
  if(!ov){ov=document.createElement('div');ov.id=id;document.body.appendChild(ov)}
  ov.hidden=false;
  ov.style.cssText='position:fixed;inset:0;z-index:1000;pointer-events:auto;background:rgba(5,5,18,.72);backdrop-filter:blur(16px);display:grid;place-items:end center';
  ov.innerHTML=html;return ov;
}
const liveCard=inner=>`<div style="width:min(96vw,540px);max-height:92dvh;overflow-y:auto;border-radius:28px 28px 0 0;border:1px solid #ffffff55;background:rgba(16,16,36,.95);backdrop-filter:blur(30px);color:#fff;padding:18px">${inner}</div>`;
// Streaming click -> thumbnail + title -> Start Live
window.createMeeting=()=>vgLiveSetup('Live Streaming');
window.vgLiveSetup=(heading)=>{
  if(!me())return toast('Age login koro');
  let thumb='';
  const ov=vgSheet('vgLiveSetup',liveCard(`
   <div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:20px">🔴 ${heading||'Live Streaming'}</b>
   <button class="vg-x" id="liveSetupClose" style="border:0;background:none;color:#fff;font-size:26px;cursor:pointer">×</button></div>
   <p style="color:#b9bdd6;font-size:13px">Thumbnail choose koro, title/caption lekho, tarpor Start Live — live feed ar story-te sobai dekhte parbe, tap kore app-er bhitorei watch korbe.</p>
   <div id="liveThumbBox" style="height:190px;border-radius:22px;border:1.5px dashed #ffffff55;display:grid;place-items:center;cursor:pointer;background:#ffffff0d;overflow:hidden">
     <span id="liveThumbHint" style="text-align:center">🖼️<br><b>Thumbnail choose koro</b><br><small style="color:#9da2b7">Tap kore photo select</small></span>
     <img id="liveThumbImg" hidden style="width:100%;height:100%;object-fit:cover">
   </div>
   <input id="liveThumbFile" type="file" accept="image/*" hidden>
   <input id="liveTitle" class="vg-input" placeholder="✍️ Live title / caption lekho…" maxlength="120">
   <button id="liveStartBtn" style="width:100%;padding:16px;border-radius:28px;border:0;background:linear-gradient(135deg,#ff2d55,#ff7a59);color:#fff;font-weight:900;font-size:16px;cursor:pointer">🔴 Start Live</button>
   <p id="liveSetupMsg" style="text-align:center;color:#ff8fa3;font-size:13px;min-height:18px"></p>`));
  const close=()=>{ov.hidden=true};
  $('liveSetupClose').onclick=close;
  ov.onclick=e=>{if(e.target===ov)close()};
  $('liveThumbBox').onclick=()=>$('liveThumbFile').click();
  $('liveThumbFile').onchange=async()=>{const f=$('liveThumbFile').files[0];if(!f)return;
    try{thumb=await imageDataUrl(f,720,0.8);$('liveThumbImg').src=thumb;$('liveThumbImg').hidden=false;$('liveThumbHint').hidden=true}
    catch(e){$('liveSetupMsg').textContent='Thumbnail pora jayni, onno photo dao'}};
  $('liveStartBtn').onclick=async()=>{
    const title=$('liveTitle').value.trim()||('@'+me()+' is live');
    $('liveSetupMsg').textContent='Camera/mic permission dao…';
    try{await vgStartLive(title,thumb);close()}
    catch(e){$('liveSetupMsg').textContent=e.message}
  };
};
async function vgStartLive(title,thumb){
  const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:true})
    .catch(()=>{throw new Error('Camera/mic permission lage live korte — allow koro')});
  const code='VG-'+Math.random().toString(36).slice(2,7).toUpperCase();
  const liveId='live'+Date.now().toString(36);
  await put('/lives/'+liveId,{host:me(),title,thumb:thumb||'',code,active:true,startedAt:Date.now(),viewers:{}});
  liveState={id:liveId,host:true,stream,pcs:{},timer:null,chatTimer:null};
  vgLiveScreen({host:me(),title,code},true);
  $('vgLiveVideo').srcObject=stream;$('vgLiveVideo').muted=true;
  // accept viewers: poll viewer list, offer to each
  liveState.timer=setInterval(async()=>{
    if(!liveState||!liveState.host)return;
    const viewers=await get('/lives/'+liveId+'/viewers')||{};
    $('vgLiveViewers').textContent='👁 '+Object.keys(viewers).length+' watching';
    for(const v of Object.keys(viewers)){
      if(liveState.pcs[v])continue;
      const pc=new RTCPeerConnection(RTC_CFG);liveState.pcs[v]=pc;
      stream.getTracks().forEach(t=>pc.addTrack(t,stream));
      pc.onicecandidate=e=>{if(e.candidate)post('/liveSignals/'+liveId+'/'+v+'/iceHost',e.candidate.toJSON()).catch(()=>{})};
      const offer=await pc.createOffer();await pc.setLocalDescription(offer);
      await put('/liveSignals/'+liveId+'/'+v+'/offer',{type:offer.type,sdp:offer.sdp});
      const seenIce=new Set();
      const poll=setInterval(async()=>{
        if(!liveState||!liveState.pcs[v])return clearInterval(poll);
        const ans=await get('/liveSignals/'+liveId+'/'+v+'/answer');
        if(ans&&!pc.currentRemoteDescription)await pc.setRemoteDescription(ans).catch(()=>{});
        const ice=await get('/liveSignals/'+liveId+'/'+v+'/iceViewer');
        if(ice)for(const[k,c]of Object.entries(ice))if(!seenIce.has(k)){seenIce.add(k);pc.addIceCandidate(c).catch(()=>{})}
      },1500);
    }
  },2000);
  vgLiveChatPoll(liveId);
  loadLives();
  toast('🔴 You are LIVE — feed/story te sobai dekhte pacche');
}
function vgLiveScreen(live,isHost){
  const ov=vgSheet('vgLiveScreen',liveCard(`
   <div style="display:flex;justify-content:space-between;align-items:center">
    <span style="background:#ff2d55;padding:5px 12px;border-radius:16px;font-weight:900;font-size:12px">🔴 LIVE</span>
    <span id="vgLiveViewers" style="color:#cfd2e6;font-size:13px">👁 0 watching</span>
    <button class="vg-x" id="vgLiveClose" style="border:0;background:none;color:#fff;font-size:26px;cursor:pointer">×</button></div>
   <b style="display:block;margin:10px 0 2px">${esc(live.title||'Live')}</b>
   <small style="color:#9da2b7">@${esc(live.host)}${live.code?' · Code '+esc(live.code):''}</small>
   <video id="vgLiveVideo" autoplay playsinline style="width:100%;aspect-ratio:9/13;max-height:52dvh;object-fit:cover;border-radius:22px;background:#000;margin-top:10px"></video>
   <div id="vgLiveChat" style="height:120px;overflow-y:auto;padding:8px 2px;font-size:13px"></div>
   <div style="display:flex;gap:8px">
     <input id="vgLiveChatInput" placeholder="Live comment lekho…" style="flex:1;padding:12px;border-radius:24px;border:1px solid #ffffff33;background:#ffffff10;color:#fff;outline:none">
     <button id="vgLiveHeart" class="vg-btn">♥</button>
     <button id="vgLiveChatSend" class="vg-btn">Send</button>
   </div>
   <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
     ${isHost?`<button id="vgLiveMute" class="vg-btn">🎙 Mute</button>
     <button id="vgLiveCam" class="vg-btn">📷 Camera off</button>
     <button id="vgLiveShare" class="vg-btn">🖥 Screen share</button>
     <button id="vgLiveEnd" style="flex:1;padding:13px;border-radius:24px;border:0;background:#ff2d55;color:#fff;font-weight:900;cursor:pointer">End Live</button>`
     :`<button id="vgLiveLeave" style="flex:1;padding:13px;border-radius:24px;border:0;background:#ffffff22;color:#fff;font-weight:800;cursor:pointer">Leave live</button>`}
   </div>`));
  $('vgLiveClose').onclick=()=>vgEndLive();
  const send=async()=>{const v=$('vgLiveChatInput').value.trim();if(!v||!liveState)return;
    $('vgLiveChatInput').value='';
    await post('/liveChats/'+liveState.id,{username:me(),value:v,createdAt:Date.now()}).catch(()=>toast('Comment fail'))};
  $('vgLiveChatSend').onclick=send;
  $('vgLiveChatInput').addEventListener('keydown',e=>{if(e.key==='Enter')send()});
  $('vgLiveHeart').onclick=()=>liveState&&post('/liveChats/'+liveState.id,{username:me(),value:'♥',createdAt:Date.now()}).catch(()=>{});
  if(isHost){
    $('vgLiveEnd').onclick=()=>vgEndLive();
    $('vgLiveMute').onclick=e=>{const t=liveState.stream.getAudioTracks()[0];if(t){t.enabled=!t.enabled;e.target.textContent=t.enabled?'🎙 Mute':'🔇 Unmute'}};
    $('vgLiveCam').onclick=e=>{const t=liveState.stream.getVideoTracks()[0];if(t){t.enabled=!t.enabled;e.target.textContent=t.enabled?'📷 Camera off':'📷 Camera on'}};
    $('vgLiveShare').onclick=()=>vgShareScreen(liveState);
  }else $('vgLiveLeave').onclick=()=>vgEndLive();
}
function vgLiveChatPoll(liveId){
  const render=async()=>{
    const data=await get('/liveChats/'+liveId);
    const box=$('vgLiveChat');if(!box)return;
    const items=data?Object.values(data).sort((a,b)=>a.createdAt-b.createdAt):[];
    box.innerHTML=items.map(m=>`<div style="padding:3px 0"><b>@${esc(m.username)}</b> ${esc(m.value)}</div>`).join('');
    box.scrollTop=999999;
  };
  render();
  if(liveState)liveState.chatTimer=setInterval(render,2500);
}
window.vgWatchLive=async(liveId)=>{
  if(!me())return toast('Age login koro');
  const live=await get('/lives/'+liveId);
  if(!live||!live.active)return toast('Live sesh hoye geche');
  if(live.host===me())return toast('Eta tomar nijer live');
  liveState={id:liveId,host:false,pcs:{},timer:null,chatTimer:null};
  vgLiveScreen(live,false);
  await put('/lives/'+liveId+'/viewers/'+me(),{joinedAt:Date.now()});
  toast('Live-e join hoccho…');
  const pc=new RTCPeerConnection(RTC_CFG);liveState.pc=pc;
  pc.ontrack=e=>{const v=$('vgLiveVideo');if(v){v.srcObject=e.streams[0];v.muted=false;v.play().catch(()=>{v.muted=true;v.play().catch(()=>{})})}};
  pc.onicecandidate=e=>{if(e.candidate)post('/liveSignals/'+liveId+'/'+me()+'/iceViewer',e.candidate.toJSON()).catch(()=>{})};
  const seenIce=new Set();let answered=false;
  liveState.timer=setInterval(async()=>{
    if(!liveState)return;
    const cur=await get('/lives/'+liveId);
    if(!cur||!cur.active){toast('Live sesh');return vgEndLive()}
    $('vgLiveViewers').textContent='👁 '+Object.keys(cur.viewers||{}).length+' watching';
    if(!answered){
      const offer=await get('/liveSignals/'+liveId+'/'+me()+'/offer');
      if(offer){await pc.setRemoteDescription(offer);const ans=await pc.createAnswer();
        await pc.setLocalDescription(ans);
        await put('/liveSignals/'+liveId+'/'+me()+'/answer',{type:ans.type,sdp:ans.sdp});
        answered=true;toast('🔴 Live dekhcho')}
    }
    const ice=await get('/liveSignals/'+liveId+'/'+me()+'/iceHost');
    if(ice)for(const[k,c]of Object.entries(ice))if(!seenIce.has(k)){seenIce.add(k);pc.addIceCandidate(c).catch(()=>{})}
  },1500);
  vgLiveChatPoll(liveId);
};
async function vgEndLive(){
  const st=liveState;liveState=null;
  const ov=$('vgLiveScreen');if(ov)ov.hidden=true;
  if(!st)return;
  clearInterval(st.timer);clearInterval(st.chatTimer);
  Object.values(st.pcs||{}).forEach(pc=>{try{pc.close()}catch(e){}});
  if(st.pc)try{st.pc.close()}catch(e){}
  if(st.stream)st.stream.getTracks().forEach(t=>t.stop());
  if(st.host){await patch('/lives/'+st.id,{active:false,endedAt:Date.now()}).catch(()=>{});
    toast('Live ended');loadLives()}
  else{await req('/lives/'+st.id+'/viewers/'+me(),'DELETE').catch(()=>{})}
}
async function vgShareScreen(state){
  if(!(navigator.mediaDevices&&navigator.mediaDevices.getDisplayMedia))
    return toast('Mobile browser-e screen share support nai — desktop/APK use koro');
  try{
    const ds=await navigator.mediaDevices.getDisplayMedia({video:true});
    const track=ds.getVideoTracks()[0];
    const pcs=state.pcs?Object.values(state.pcs):(state.pc?[state.pc]:[]);
    pcs.forEach(pc=>pc.getSenders().filter(s=>s.track&&s.track.kind==='video').forEach(s=>s.replaceTrack(track)));
    const v=$('vgLiveVideo')||$('vgCallVideo');if(v)v.srcObject=ds;
    track.onended=()=>toast('Screen share sesh');
    toast('🖥 Screen share cholche');
  }catch(e){toast('Screen share cancel/permission nai')}
}
window.vgScreenShare=()=>{
  if(liveState&&liveState.host)return vgShareScreen(liveState);
  if(callState)return vgShareScreen(callState);
  toast('Age live ba video call start koro, tarpor screen share');
};
// live bar in feed + stories (synced to all)
async function loadLives(){
  const data=await get('/lives');
  const lives=data?Object.entries(data).map(([id,l])=>({...l,id}))
    .filter(l=>l.active&&Date.now()-l.startedAt<6*3600000)
    .sort((a,b)=>b.startedAt-a.startedAt):[];
  let bar=$('vgLiveBar');
  const feed=$('feed');
  if(feed&&!bar){bar=document.createElement('div');bar.id='vgLiveBar';feed.before(bar)}
  if(bar)bar.innerHTML=lives.map(l=>`<div onclick="vgWatchLive('${esc(l.id)}')" style="display:flex;gap:12px;align-items:center;margin:10px 12px;padding:10px;border-radius:20px;border:1px solid #ff2d5566;background:#ff2d5514;cursor:pointer">
    ${l.thumb?`<img src="${esc(l.thumb)}" style="width:64px;height:64px;border-radius:16px;object-fit:cover">`:`<img src="${esc(avatarFor(l.host))}" style="width:64px;height:64px;border-radius:16px;object-fit:cover">`}
    <div style="flex:1"><span style="background:#ff2d55;color:#fff;padding:3px 9px;border-radius:12px;font-size:11px;font-weight:900">🔴 LIVE</span>
    <b style="display:block;margin-top:5px">${esc(l.title)}</b><small style="color:#9da2b7">@${esc(l.host)} · 👁 ${Object.keys(l.viewers||{}).length} watching · tap kore watch</small></div></div>`).join('');
  return lives;
}
setInterval(()=>{if(!document.hidden)loadLives()},10000);
loadLives();
// join meeting by code = watch that live in-app
window.joinMeeting=async()=>{
  const v=($('meetingInput').value||'').trim().toUpperCase();if(!v)return toast('Meeting/live code dao');
  const data=await get('/lives');
  const found=data&&Object.entries(data).find(([id,l])=>l.active&&l.code===(v.startsWith('VG-')?v:'VG-'+v));
  if(!found)return toast('Ei code-e live nai / sesh hoye geche');
  vgWatchLive(found[0]);
};

// ---------- in-app 1:1 calls (no external page) ----------
function callScreen(target,type,isCaller){
  const ov=vgSheet('vgCallScreen',liveCard(`
   <div style="text-align:center">
    <img src="${esc(avatarFor(target))}" style="width:84px;height:84px;border-radius:50%;object-fit:cover">
    <b style="display:block;font-size:19px;margin-top:8px">@${esc(target)}</b>
    <small id="vgCallStatus" style="color:#9da2b7">${type==='video'?'Video':'Voice'} call · connecting…</small>
   </div>
   <video id="vgCallVideo" autoplay playsinline style="width:100%;aspect-ratio:9/12;max-height:50dvh;object-fit:cover;border-radius:22px;background:#000;margin-top:12px;${type==='video'?'':'display:none'}"></video>
   <video id="vgCallSelf" autoplay playsinline muted style="width:92px;aspect-ratio:3/4;object-fit:cover;border-radius:16px;background:#000;position:relative;margin-top:-130px;margin-left:auto;display:${type==='video'?'block':'none'}"></video>
   <div style="display:flex;gap:9px;margin-top:14px;flex-wrap:wrap;justify-content:center">
    <button id="vgCallMute" class="vg-btn">🎙 Mute</button>
    ${type==='video'?'<button id="vgCallCam" class="vg-btn">📷 Camera</button><button id="vgCallShare" class="vg-btn">🖥 Share</button>':''}
    <button id="vgCallEnd" style="padding:13px 26px;border-radius:24px;border:0;background:#ff2d55;color:#fff;font-weight:900;cursor:pointer">☎ End call</button>
   </div>`));
  $('vgCallEnd').onclick=()=>vgEndCall(true);
  $('vgCallMute').onclick=e=>{const t=callState&&callState.stream.getAudioTracks()[0];
    if(t){t.enabled=!t.enabled;e.target.textContent=t.enabled?'🎙 Mute':'🔇 Unmute'}};
  const cam=$('vgCallCam');if(cam)cam.onclick=()=>{const t=callState.stream.getVideoTracks()[0];if(t)t.enabled=!t.enabled};
  const sh=$('vgCallShare');if(sh)sh.onclick=()=>vgShareScreen(callState);
}
async function vgCallSetup(target,type,isCaller,callId){
  const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:type==='video'?{facingMode:'user'}:false})
    .catch(()=>{throw new Error('Camera/mic permission lage call korte')});
  const pc=new RTCPeerConnection(RTC_CFG);
  callState={id:callId,target,type,stream,pc,timer:null,caller:isCaller};
  stream.getTracks().forEach(t=>pc.addTrack(t,stream));
  callScreen(target,type,isCaller);
  const self=$('vgCallSelf');if(self)self.srcObject=stream;
  pc.ontrack=e=>{const v=$('vgCallVideo');if(v){v.srcObject=e.streams[0];v.play().catch(()=>{})}
    const s=$('vgCallStatus');if(s)s.textContent=(type==='video'?'Video':'Voice')+' call · connected ✓'};
  const myIce=isCaller?'iceCaller':'iceCallee',theirIce=isCaller?'iceCallee':'iceCaller';
  pc.onicecandidate=e=>{if(e.candidate)post('/callSignals/'+callId+'/'+myIce,e.candidate.toJSON()).catch(()=>{})};
  if(isCaller){
    const offer=await pc.createOffer();await pc.setLocalDescription(offer);
    await put('/callSignals/'+callId+'/offer',{type:offer.type,sdp:offer.sdp});
  }
  const seenIce=new Set();let answered=!isCaller;
  callState.timer=setInterval(async()=>{
    if(!callState)return;
    const meta=await get('/calls/'+callId);
    if(meta&&meta.status==='ended'){toast('Call ended');return vgEndCall(false)}
    if(isCaller&&!pc.currentRemoteDescription){
      const ans=await get('/callSignals/'+callId+'/answer');
      if(ans)await pc.setRemoteDescription(ans).catch(()=>{});
    }
    if(!isCaller&&!answered){
      const offer=await get('/callSignals/'+callId+'/offer');
      if(offer){await pc.setRemoteDescription(offer);const ans=await pc.createAnswer();
        await pc.setLocalDescription(ans);
        await put('/callSignals/'+callId+'/answer',{type:ans.type,sdp:ans.sdp});answered=true}
    }
    const ice=await get('/callSignals/'+callId+'/'+theirIce);
    if(ice)for(const[k,c]of Object.entries(ice))if(!seenIce.has(k)){seenIce.add(k);pc.addIceCandidate(c).catch(()=>{})}
  },1500);
}
window.startCall=async type=>{
  if(!me())return toast('Age login koro');
  let target=peer||prompt('Kake call korbe? Username dao');if(!target)return;
  target=target.trim().replace(/^@/,'').toLowerCase();
  if(target===me())return toast('Nijer sathe call hobe na');
  const callId='call'+Date.now().toString(36);
  await put('/calls/'+callId,{username:me(),target,value:type,status:'ringing',createdAt:Date.now()}).catch(()=>{});
  try{await vgCallSetup(target,type,true,callId);toast('☎ Calling @'+target+'…')}
  catch(e){toast(e.message);patch('/calls/'+callId,{status:'ended'}).catch(()=>{})}
};
async function vgEndCall(notify){
  const st=callState;callState=null;
  const ov=$('vgCallScreen');if(ov)ov.hidden=true;
  const cs=$('callScreen');if(cs)cs.hidden=true;
  if(!st)return;
  clearInterval(st.timer);
  try{st.pc.close()}catch(e){}
  st.stream.getTracks().forEach(t=>t.stop());
  if(notify)await patch('/calls/'+st.id,{status:'ended',endedAt:Date.now()}).catch(()=>{});
}
window.endCall=()=>vgEndCall(true);
// incoming call banner
setInterval(async()=>{
  if(!me()||callState||document.hidden)return;
  const data=await get('/calls');if(!data)return;
  const inc=Object.entries(data).map(([id,c])=>({...c,id}))
    .filter(c=>c.target===me()&&c.status==='ringing'&&Date.now()-c.createdAt<60000)
    .sort((a,b)=>b.createdAt-a.createdAt)[0];
  let banner=$('vgIncoming');
  if(!inc){if(banner)banner.hidden=true;return}
  if(banner&&banner.dataset.id===inc.id)return;
  banner=vgSheet('vgIncoming',liveCard(`
   <div style="text-align:center"><img src="${esc(avatarFor(inc.username))}" style="width:76px;height:76px;border-radius:50%;object-fit:cover">
   <b style="display:block;font-size:18px;margin-top:8px">@${esc(inc.username)}</b>
   <small style="color:#9da2b7">Incoming ${inc.value==='video'?'video':'voice'} call…</small>
   <div style="display:flex;gap:12px;justify-content:center;margin-top:16px">
    <button id="vgCallReject" style="padding:14px 26px;border-radius:26px;border:0;background:#ff2d55;color:#fff;font-weight:900;cursor:pointer">Reject</button>
    <button id="vgCallAccept" style="padding:14px 26px;border-radius:26px;border:0;background:#22c55e;color:#fff;font-weight:900;cursor:pointer">Accept</button>
   </div></div>`));
  banner.dataset.id=inc.id;
  $('vgCallReject').onclick=async()=>{banner.hidden=true;await patch('/calls/'+inc.id,{status:'ended'}).catch(()=>{})};
  $('vgCallAccept').onclick=async()=>{banner.hidden=true;
    await patch('/calls/'+inc.id,{status:'accepted'}).catch(()=>{});
    try{await vgCallSetup(inc.username,inc.value,false,inc.id)}
    catch(e){toast(e.message);patch('/calls/'+inc.id,{status:'ended'}).catch(()=>{})}};
},4000);

// ---------- Profile: share/QR/followers/following/visit/views/story ----------
async function followData(){
  const data=await get('/follows');
  const list=data?Object.entries(data).map(([id,f])=>({...f,id})):[];return list;
}
window.vgFollow=async(target,btn)=>{
  if(target===me())return;
  const id=me()+'__'+target;
  const cur=await get('/follows/'+id);
  if(cur){await req('/follows/'+id,'DELETE').catch(()=>{});toast('Unfollowed @'+target);if(btn)btn.textContent='Follow'}
  else{await put('/follows/'+id,{follower:me(),following:target,createdAt:Date.now()}).catch(()=>toast('Follow fail'));
    toast('Following @'+target+' ✓');if(btn)btn.textContent='Following'}
  renderProfile();
};
window.vgShareProfile=(user)=>{
  const link='https://murshidsk.me/?u='+encodeURIComponent(user||me());
  if(navigator.share)navigator.share({title:'VideoGram @'+(user||me()),url:link}).catch(()=>{});
  else{navigator.clipboard&&navigator.clipboard.writeText(link);toast('Profile link copy ✓ '+link)}
};
window.vgQR=(user)=>{
  const link='https://murshidsk.me/?u='+encodeURIComponent(user||me());
  const ov=vgSheet('vgQrSheet',liveCard(`
   <div style="text-align:center"><b style="font-size:19px">@${esc(user||me())}</b>
   <div style="background:#fff;border-radius:22px;padding:16px;margin:14px auto;width:fit-content">
    <img src="https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(link)}" width="220" height="220" alt="Profile QR"></div>
   <small style="color:#9da2b7">${esc(link)}</small>
   <div style="display:flex;gap:9px;margin-top:14px">
    <button class="vg-btn" style="flex:1" onclick="vgShareProfile('${esc(user||me())}')">Share link</button>
    <button class="vg-btn" style="flex:1" onclick="document.getElementById('vgQrSheet').hidden=true">Close</button>
   </div></div>`));
  ov.onclick=e=>{if(e.target===ov)ov.hidden=true};
};
window.vgFollowList=async(user,kind)=>{
  await loadUsers();
  const list=await followData();
  const rows=kind==='followers'?list.filter(f=>f.following===user):list.filter(f=>f.follower===user);
  const ov=vgSheet('vgFollowSheet',liveCard(`
   <div style="display:flex;justify-content:space-between;align-items:center">
    <b style="font-size:18px">${kind==='followers'?'Followers':'Following'} · ${rows.length}</b>
    <button class="vg-x" onclick="document.getElementById('vgFollowSheet').hidden=true" style="border:0;background:none;color:#fff;font-size:26px;cursor:pointer">×</button></div>
   ${rows.length?rows.map(f=>{const other=kind==='followers'?f.follower:f.following;return `
    <div style="display:flex;gap:12px;align-items:center;padding:11px 0;border-bottom:1px solid #ffffff14;cursor:pointer" onclick="document.getElementById('vgFollowSheet').hidden=true;vgVisitProfile('${esc(other)}')">
     <img src="${esc(avatarFor(other))}" style="width:46px;height:46px;border-radius:50%;object-fit:cover">
     <div style="flex:1"><b>${esc(nameFor(other))}</b><small style="display:block;color:#9da2b7">@${esc(other)} · ${new Date(f.createdAt).toLocaleDateString()} ${new Date(f.createdAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small></div>
     <span>›</span></div>`}).join('')
    :'<div style="padding:22px;text-align:center;color:#9da2b7">Ekhono keu nai.</div>'}`));
  ov.onclick=e=>{if(e.target===ov)ov.hidden=true};
};
window.vgVisitProfile=async(user)=>{
  user=String(user).toLowerCase();
  if(user===me()){openQuickPage('profile');return}
  await loadUsers();await loadFeed();
  const p=usersMap[user]||{username:user};
  const follows=await followData();
  const followers=follows.filter(f=>f.following===user).length;
  const following=follows.filter(f=>f.follower===user).length;
  const mine=allPosts.filter(x=>x.username===user);
  const isFollowing=follows.some(f=>f.follower===me()&&f.following===user);
  const ov=vgSheet('vgVisitSheet',liveCard(`
   <button class="vg-x" onclick="document.getElementById('vgVisitSheet').hidden=true" style="border:0;background:none;color:#fff;font-size:26px;cursor:pointer">‹</button>
   <div style="text-align:center">
    <img src="${esc(avatarFor(user))}" onclick="vgPlayStory('${esc(user)}')" style="width:96px;height:96px;border-radius:50%;object-fit:cover;border:3px solid #ff2d55;cursor:pointer" title="Story">
    <b style="display:block;font-size:20px;margin-top:8px">${esc(p.name||user)}</b>
    <small style="color:#9da2b7">@${esc(user)}</small>
    <p style="color:#cfd2e6">${esc(p.bio||'')}</p>
    <div style="display:flex;justify-content:center;gap:34px;margin:14px 0">
     <span><b>${mine.length}</b><small style="display:block;color:#9da2b7">Posts</small></span>
     <span style="cursor:pointer" onclick="vgFollowList('${esc(user)}','followers')"><b>${followers}</b><small style="display:block;color:#9da2b7">Followers</small></span>
     <span style="cursor:pointer" onclick="vgFollowList('${esc(user)}','following')"><b>${following}</b><small style="display:block;color:#9da2b7">Following</small></span>
    </div>
    <div style="display:flex;gap:9px">
     <button class="vg-btn" style="flex:1" onclick="vgFollow('${esc(user)}',this)">${isFollowing?'Following':'Follow'}</button>
     <button class="vg-btn" style="flex:1" onclick="document.getElementById('vgVisitSheet').hidden=true;openQuickPage('messages');openConversation('${esc(user)}')">✉ Message</button>
     <button class="vg-btn" onclick="vgShareProfile('${esc(user)}')">Share</button>
     <button class="vg-btn" onclick="vgQR('${esc(user)}')">QR</button>
    </div>
   </div>
   <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-top:16px">
    ${mine.filter(x=>x.mediaId||x.videoUrl||x.imageUrl).map(x=>`
     <div style="position:relative;cursor:pointer" onclick="vgPlayPost('${esc(x.id)}')">
      ${x.mediaKind==='video'||x.videoUrl
        ?`<video data-thumb="1" data-media="${esc(x.mediaId||'')}" data-mime="${esc(x.mime||'video/mp4')}" data-chunks="${x.chunks||1}" ${x.videoUrl?`src="${esc(x.videoUrl)}"`:''} muted playsinline preload="metadata" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;background:#000"></video>`
        :mediaHtml(x,'')}
      <span style="position:absolute;left:6px;bottom:6px;background:#000a;padding:2px 8px;border-radius:10px;font-size:11px">👁 ${x.views||0}</span>
     </div>`).join('')||'<div style="grid-column:1/-1;text-align:center;color:#9da2b7;padding:18px">Post nai ekhono</div>'}
   </div>`));
  ov.onclick=e=>{if(e.target===ov)ov.hidden=true};
  hydrate(ov);
};
window.vgPlayPost=async(postId)=>{
  const p=allPosts.find(x=>x.id===postId);if(!p)return;
  const ov=vgSheet('vgPlaySheet',liveCard(`
   <div style="display:flex;justify-content:space-between;align-items:center">
    <b>@${esc(p.username)}</b><span style="color:#9da2b7">👁 ${p.views||0} views</span>
    <button class="vg-x" onclick="document.getElementById('vgPlaySheet').hidden=true" style="border:0;background:none;color:#fff;font-size:26px;cursor:pointer">×</button></div>
   ${mediaHtml(p,'')}
   <p>${esc(p.caption||'')}</p>
   <div style="display:flex;gap:14px;font-size:20px">
    <span class="vg-act" style="cursor:pointer" onclick="vgLike(this,'${esc(p.username)}','${esc(p.id)}')">♥<small data-like-count="${esc(p.id)}">${p.likeCount||0}</small></span>
    <span class="vg-act" style="cursor:pointer" onclick="vgComment('${esc(p.id)}','${esc(p.username)}')">💬<small data-comment-count="${esc(p.id)}">${p.commentCount||0}</small></span>
    <span class="vg-act" style="cursor:pointer" onclick="vgShare('${esc(p.username)}','${esc(p.caption||'')}','${esc(p.id)}')">➤<small data-share-count="${esc(p.id)}">${p.shareCount||0}</small></span>
    <span style="cursor:pointer" onclick="vgSave('${esc(p.id)}')">🔖</span>
   </div>`));
  ov.querySelectorAll('video,img').forEach(el=>el.style.cssText='width:100%;max-height:62dvh;object-fit:contain;border-radius:18px;background:#000');
  hydrate(ov);
  const v=ov.querySelector('video');if(v){v.controls=true;v.muted=false;setTimeout(()=>v.play().catch(()=>{v.muted=true;v.play().catch(()=>{})}),600)}
  vgCountView(postId);
  ov.onclick=e=>{if(e.target===ov)ov.hidden=true};
};
window.vgPlayStory=async(user)=>{
  const story=allPosts.find(p=>p.username===user&&p.type==='Story'&&(!p.expiresAt||p.expiresAt>Date.now()));
  if(!story){if(user===me()){openQuickPage('upload');switchUpload('story',document.querySelector('.upload-tab[data-kind="story"]'));toast('Story upload koro')}
    else toast('@'+user+' er story nai ekhon');return}
  vgPlayPost(story.id);
};
// real view counts (once per user per post, visible to all)
const viewedSession=new Set();
window.vgCountView=async(postId)=>{
  if(!me()||viewedSession.has(postId))return;viewedSession.add(postId);
  try{
    const seen=await get('/views/'+postId+'/'+me());
    if(seen)return;
    await put('/views/'+postId+'/'+me(),Date.now());
    const cur=await get('/posts/'+postId+'/views')||0;
    await patch('/posts/'+postId,{views:cur+1});
    document.querySelectorAll('[data-view-count="'+postId+'"]').forEach(e=>e.textContent='👁 '+(cur+1));
  }catch(e){}
};
const viewIO=new IntersectionObserver(es=>es.forEach(e=>{
  if(e.isIntersecting&&e.target.dataset.postId)vgCountView(e.target.dataset.postId);
}),{threshold:.6});
setInterval(()=>{document.querySelectorAll('#feed .post,#reels .reel').forEach((el,i)=>{})},999999);
// own profile extras: share/QR/followers/following counts + grid views
(function(){
  const origRender=renderProfile;
  renderProfile=function(){
    origRender();
    const head=document.querySelector('#profile .profilehead');if(!head)return;
    if(!head.querySelector('#vgProfileActions')){
      const d=document.createElement('div');d.id='vgProfileActions';
      d.style.cssText='display:flex;gap:9px;justify-content:center;margin-top:12px;flex-wrap:wrap';
      d.innerHTML=`<button class="vg-btn" onclick="vgShareProfile(me())">🔗 Share profile</button>
       <button class="vg-btn" onclick="vgQR(me())">▦ QR code</button>
       <button class="vg-btn" onclick="vgFollowList(me(),'followers')">Followers</button>
       <button class="vg-btn" onclick="vgFollowList(me(),'following')">Following</button>`;
      head.appendChild(d);
      const stats=head.querySelectorAll('.stats > div');
      if(stats[1]){stats[1].style.cursor='pointer';stats[1].onclick=()=>vgFollowList(me(),'followers')}
      if(stats[2]){stats[2].style.cursor='pointer';stats[2].onclick=()=>vgFollowList(me(),'following')}
      const img=head.querySelector('.bigavatar');
      if(img)img.onclick=()=>vgPlayStory(me());
    }
    followData().then(list=>{
      const stats=head.querySelectorAll('.stats b');
      if(stats[1])stats[1].textContent=list.filter(f=>f.following===me()).length;
      if(stats[2])stats[2].textContent=list.filter(f=>f.follower===me()).length;
    }).catch(()=>{});
    // grid: click play + view badge
    const grid=$('profilegrid');
    if(grid){const mine=allPosts.filter(p=>p.username===me()&&(p.mediaId||p.videoUrl||p.imageUrl));
      [...grid.children].forEach((el,i)=>{const p=mine[i];if(!p||el.dataset.vg)return;el.dataset.vg='1';
        el.style.cursor='pointer';el.onclick=()=>vgPlayPost(p.id);
        const wrap=document.createElement('div');wrap.style.position='relative';
        el.before(wrap);wrap.appendChild(el);
        const badge=document.createElement('span');
        badge.textContent='👁 '+(p.views||0);badge.dataset.viewCount=p.id;
        badge.style.cssText='position:absolute;left:6px;bottom:6px;background:#000a;color:#fff;padding:2px 8px;border-radius:10px;font-size:11px';
        wrap.appendChild(badge);
      });
    }
  };
  // search -> visit profile
  const origClear=clearDemo;
  setTimeout(()=>{
    const input=$('exploreSearch');
    if(input)input.addEventListener('input',()=>{
      const q=input.value.trim().toLowerCase();if(!q)return;
      let box=$('vgSearchUsers');
      if(!box){box=document.createElement('div');box.id='vgSearchUsers';input.closest('.searchbox').after(box)}
      const found=Object.values(usersMap).filter(u=>u.username.includes(q)||(u.name||'').toLowerCase().includes(q));
      box.innerHTML=found.map(u=>`<div onclick="vgVisitProfile('${esc(u.username)}')" style="display:flex;gap:11px;align-items:center;padding:11px 14px;cursor:pointer;border-bottom:1px solid #ffffff14">
        <img src="${esc(avatarFor(u.username))}" style="width:44px;height:44px;border-radius:50%;object-fit:cover">
        <div style="flex:1"><b>${esc(u.name||u.username)}</b><small style="display:block;color:#9da2b7">@${esc(u.username)}</small></div><span>›</span></div>`).join('');
    });
    // deep link ?u=username -> visit profile
    const u=new URLSearchParams(location.search).get('u');
    if(u&&me()&&u.toLowerCase()!==me())setTimeout(()=>vgVisitProfile(u),1200);
  },800);
})();
// view count display in feed/reels + count on view
(function(){
  const origLoad=loadFeed;
  // postCard already rendered; annotate after each load via observer on DOM changes
  const annotate=()=>{
    document.querySelectorAll('#feed .post').forEach((el,i)=>{
      const p=allPosts[i];if(!p||el.dataset.vgView)return;el.dataset.vgView='1';el.dataset.postId=p.id;
      const like=el.querySelector('.info .like');
      if(like)like.innerHTML=(p.likeCount||0)+' likes · <span data-view-count="'+p.id+'">👁 '+(p.views||0)+'</span> views';
      const head=el.querySelector('.posthead .avatar,.posthead img');
      if(head){head.style.cursor='pointer';head.onclick=()=>vgPlayStory(p.username)}
      const userEl=el.querySelector('.posthead .user');
      if(userEl){userEl.style.cursor='pointer';userEl.onclick=()=>vgVisitProfile(p.username)}
      viewIO.observe(el);
    });
    const vids=allPosts.filter(p=>(p.mediaId&&p.mediaKind==='video')||p.videoUrl);
    document.querySelectorAll('#reels .reel').forEach((el,i)=>{
      const p=vids[i];if(!p||el.dataset.vgView)return;el.dataset.vgView='1';el.dataset.postId=p.id;
      const info=el.querySelector('.reelinfo b');
      if(info){info.style.cursor='pointer';info.onclick=()=>vgVisitProfile(p.username);
        const s=document.createElement('small');s.dataset.viewCount=p.id;s.textContent='👁 '+(p.views||0)+' views';
        s.style.cssText='display:block;color:#ddd';el.querySelector('.reelinfo').appendChild(s)}
      viewIO.observe(el);
    });
  };
  setInterval(annotate,2000);annotate();
})();

// ---------- V13: no download, fullscreen stable, progress bar + loop ----------
(function(){
  const st=document.createElement('style');
  st.textContent=`html,body{height:100dvh;overscroll-behavior:none}
  [hidden]{display:none!important}
  .vg-x{position:relative!important;z-index:1002!important;pointer-events:auto!important;min-width:44px;min-height:44px;display:grid;place-items:center}
  .bottom.nav-dock{position:fixed!important;left:0!important;right:0!important;margin-left:auto!important;margin-right:auto!important;bottom:calc(12px + env(safe-area-inset-bottom))!important;transform:none!important;animation:none!important;z-index:999!important}
  body{transform:none!important;filter:none!important}
  .vg-act{display:inline-flex;flex-direction:column;align-items:center;gap:1px;cursor:pointer}
  .vg-act small{font-size:11px;font-weight:700;color:inherit}
  video{-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}
  .vg-progress{position:relative;height:22px;margin:-26px 10px 4px;z-index:6;display:flex;align-items:center;gap:8px;cursor:pointer;touch-action:none}
  .vg-progress .track{flex:1;height:4px;border-radius:4px;background:#ffffff44;overflow:hidden}
  .vg-progress .fill{height:100%;width:0;background:#ff2d55;border-radius:4px}
  .vg-progress .time{font-size:11px;color:#fff;text-shadow:0 1px 4px #000;font-weight:700;min-width:74px;text-align:right}`;
  document.head.appendChild(st);
  const fmt=s=>{s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
  function attach(v){
    if(v.dataset.vgBar||v.hasAttribute('data-thumb'))return;v.dataset.vgBar='1';
    v.loop=true;v.disablePictureInPicture=true;v.setAttribute('disablepictureinpicture','');
    v.setAttribute('controlsList','nodownload noremoteplayback');
    v.addEventListener('contextmenu',e=>e.preventDefault());
    v.addEventListener('dragstart',e=>e.preventDefault());
    v.addEventListener('ended',()=>{v.currentTime=0;v.play().catch(()=>{})}); // loop restart
    const bar=document.createElement('div');bar.className='vg-progress';
    bar.innerHTML='<div class="track"><div class="fill"></div></div><span class="time">0:00/0:00</span>';
    v.after(bar);
    const fill=bar.querySelector('.fill'),time=bar.querySelector('.time');
    const upd=()=>{const d=v.duration||0;fill.style.width=(d?v.currentTime/d*100:0)+'%';time.textContent=fmt(v.currentTime)+'/'+fmt(d)};
    v.addEventListener('timeupdate',upd);v.addEventListener('loadedmetadata',upd);v.addEventListener('durationchange',upd);
    let seeking=false;
    const seek=e=>{const r=bar.querySelector('.track').getBoundingClientRect();
      const ratio=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width));
      if(v.duration)v.currentTime=ratio*v.duration;upd()};
    bar.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();seeking=true;bar.setPointerCapture(e.pointerId);seek(e)});
    bar.addEventListener('pointermove',e=>{if(seeking){e.stopPropagation();seek(e)}});
    bar.addEventListener('pointerup',e=>{seeking=false;e.stopPropagation()});
    bar.addEventListener('click',e=>e.stopPropagation());
  }
  const scan=()=>document.querySelectorAll('video').forEach(attach);
  new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});scan();
  document.addEventListener('contextmenu',e=>{if(e.target.closest('video,img'))e.preventDefault()});
  // Fullscreen stable: picker/click-e beriye gele porer tap-e abar fullscreen
  let wantFS=false,explicitExit=false;
  document.addEventListener('click',e=>{
    if(e.target.closest('.floating-fullscreen,.screen-control'))explicitExit=!!document.fullscreenElement;
  },true);
  document.addEventListener('fullscreenchange',()=>{
    if(document.fullscreenElement){wantFS=true;explicitExit=false}
    else if(explicitExit){wantFS=false;explicitExit=false}
  });
  const reFS=()=>{if(wantFS&&!document.fullscreenElement&&document.documentElement.requestFullscreen)
    document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{})};
  document.addEventListener('pointerdown',()=>setTimeout(reFS,50));
  document.addEventListener('change',e=>{if(e.target.type==='file'){setTimeout(reFS,150);setTimeout(reFS,600)}},true);
  document.addEventListener('click',e=>{if(e.target.closest('input[type=file],label'))setTimeout(reFS,400)},true);
  window.addEventListener('focus',()=>setTimeout(reFS,300));
})();
