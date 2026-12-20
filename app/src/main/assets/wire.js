// VideoGram V11 wiring — design/CSS/HTML is the user's newest file, unchanged.
// Real media: Firebase Storage bucket does not exist (404), so media files are
// stored as base64 chunks in Firebase RTDB /media and played back via blob URLs.
// No API secret/token in client (Firebase web apiKey is public config).
const DB='https://instagram-copy-a58f0-default-rtdb.firebaseio.com';
const KEY='AIzaSyDyLI_975p5PenjNeCdRmb-mp3ER6c8-_E';
const LIVEKIT_URL='wss://videogram-xlswshh0.livekit.cloud';
const $=id=>document.getElementById(id);
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const me=()=>localStorage.getItem('vg_user')||'';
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
const CHUNK=384*1024;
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
async function uploadMedia(file,onProg){
  const{blob,mime,kind}=await prepareFile(file);
  const buf=await blob.arrayBuffer();
  const chunks=Math.ceil(buf.byteLength/CHUNK);
  const id='m'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  for(let i=0;i<chunks;i++){
    const part=b64(buf.slice(i*CHUNK,(i+1)*CHUNK));
    let ok=false,err;
    for(let t=0;t<3&&!ok;t++){try{await put('/media/'+id+'/chunks/'+i,part);ok=true}catch(e){err=e;await new Promise(r=>setTimeout(r,600*(t+1)))}}
    if(!ok)throw new Error('Upload fail chunk '+(i+1)+'/'+chunks+' — internet check kore Publish abar chap dao (retry)');
    if(onProg)onProg(Math.round((i+1)/chunks*90));
  }
  await put('/media/'+id+'/meta',{mime,kind,size:buf.byteLength,chunks,username:me(),createdAt:Date.now()});
  return{mediaId:id,mime,kind,size:buf.byteLength,chunks};
}
function fetchMedia(id,mime,chunks){
  if(mediaCache[id])return mediaCache[id];
  mediaCache[id]=(async()=>{
    const parts=new Array(chunks);
    for(let i=0;i<chunks;i+=4){
      await Promise.all([0,1,2,3].map(async j=>{const n=i+j;if(n>=chunks)return;
        const s=await get('/media/'+id+'/chunks/'+n);
        if(typeof s!=='string')throw new Error('media chunk missing');
        parts[n]=unb64(s)}));
    }
    return URL.createObjectURL(new Blob(parts,{type:mime||'video/mp4'}));
  })().catch(e=>{delete mediaCache[id];throw e});
  return mediaCache[id];
}
const mediaIO=new IntersectionObserver(es=>es.forEach(async e=>{
  const el=e.target;
  if(e.isIntersecting&&!el.dataset.loaded){
    el.dataset.loaded='1';
    try{el.src=await fetchMedia(el.dataset.media,el.dataset.mime,+el.dataset.chunks||1);
      if(el.tagName==='VIDEO'){el.preload='auto';el.muted=true;el.play().catch(()=>{})}
    }catch(err){el.dataset.loaded='';const d=document.createElement('div');d.className='info';d.textContent='Media load fail — tap kore retry';d.onclick=()=>{d.remove();mediaIO.observe(el)};el.after(d)}
  }else if(!e.isIntersecting&&el.tagName==='VIDEO')el.pause();
}),{threshold:.35,rootMargin:'300px'});
function hydrate(root){(root||document).querySelectorAll('[data-media]:not([data-obs])').forEach(el=>{el.dataset.obs='1';mediaIO.observe(el)})}

// ---------- feed / reels ----------
function mediaHtml(p,cls,noControls){
  if(p.mediaId){
    if(p.mediaKind==='image')return `<img class="${cls}" data-media="${esc(p.mediaId)}" data-mime="${esc(p.mime)}" data-chunks="${p.chunks||1}" alt="${esc(p.caption)}">`;
    return `<video class="${cls}" data-media="${esc(p.mediaId)}" data-mime="${esc(p.mime)}" data-chunks="${p.chunks||1}" ${noControls?'':'controls'} controlsList="nodownload" playsinline loop preload="metadata"></video>`;
  }
  if(p.videoUrl)return `<video class="${cls}" src="${esc(p.videoUrl)}" ${noControls?'':'controls'} controlsList="nodownload" playsinline loop preload="auto"></video>`;
  if(p.imageUrl)return `<img class="${cls}" src="${esc(p.imageUrl)}">`;
  return '';
}
function postCard(p){
  return `<article class="post"><div class="posthead"><img class="avatar" src="${esc(avatarFor(p.username))}">
  <div><div class="user">${esc(nameFor(p.username))}</div><div class="sub">@${esc(p.username)} · ${esc(p.type||'Post')}</div></div><div class="more">•••</div></div>${mediaHtml(p,'photo')}
  <div class="actions"><svg onclick="vgLike(this,'${esc(p.username)}')" viewBox="0 0 24 24"><path d="M12 21s-9-5.5-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.5-9 12-9 12z"/></svg>
  <svg onclick="vgComment('${esc(p.username)}')" viewBox="0 0 24 24"><path d="M21 11.5a8.5 8.5 0 0 1-9 8.5 9 9 0 0 1-4-.9L3 21l1.9-4.5A8 8 0 0 1 3 11.5 8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5z"/></svg>
  <svg onclick="vgShare('${esc(p.username)}','${esc(p.caption)}')" viewBox="0 0 24 24"><path d="M21 3 3 10l7 3 3 8z"/></svg>
  <svg class="save" onclick="toast('Saved in VideoGram')" viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg></div>
  <div class="info"><div class="like">${p.likes||0} likes</div><b>@${esc(p.username)}</b> ${esc(p.caption)}<div class="comment" onclick="vgComment('${esc(p.username)}')">Add a comment…</div></div></article>`;
}
async function loadFeed(){
  const[data]=await Promise.all([get('/posts'),loadUsers()]);
  const list=data?Object.entries(data).map(([id,p])=>({...p,id})).filter(p=>p&&p.username&&(!p.expiresAt||p.expiresAt>Date.now()))
    .sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)):[];
  allPosts=list;
  const sig=list.map(p=>p.id+':'+(p.likes||0)).join('|')+'#'+Object.keys(usersMap).join(',');
  if(sig!==feedSig){
    feedSig=sig;
    if($('feed'))$('feed').innerHTML=list.length?list.map(postCard).join(''):'<div class="info" style="padding:20px 15px">Ekhono post nai — Create theke prothom video/photo upload koro.</div>';
    // reels: only real uploaded videos, old demo photo removed
    const vids=list.filter(p=>(p.mediaId&&p.mediaKind==='video')||p.videoUrl);
    const reels=$('reels');
    if(reels)reels.innerHTML=vids.length?vids.map(p=>`<div class="reel">${mediaHtml(p,'',true)}
      <div class="reelinfo"><b>@${esc(p.username)}</b><p>${esc(p.caption)}</p></div>
      <div class="vg-rail">
       <button aria-label="Like" onclick="vgLike(this,'${esc(p.username)}')">♥<small>${p.likes||0}</small></button>
       <button aria-label="Comment" onclick="vgComment('${esc(p.username)}')">💬<small>Comment</small></button>
       <button aria-label="Share" onclick="vgShare('${esc(p.username)}','${esc(p.caption)}')">➤<small>Share</small></button>
       <button aria-label="Message" onclick="openQuickPage('messages');openConversation('${esc(p.username)}')">✉<small>Message</small></button>
       <button aria-label="Save" onclick="toast('Saved in VideoGram ✓')">🔖<small>Save</small></button>
       <button aria-label="Mute" onclick="vgMute(this)">🔇<small>Mute</small></button>
       <button aria-label="More" onclick="vgMore('${esc(p.username)}')">•••</button>
      </div></div>`).join('')
      :'<div class="info" style="padding:30px 18px">Ekhono reel nai — Create theke video upload korle ekhane play hobe.</div>';
    reels&&reels.querySelectorAll('video').forEach(v=>{v.style.cssText='width:100%;height:100%;object-fit:cover;display:block;background:#000'});
    const gridHtml=arr=>arr.filter(p=>p.mediaId||p.imageUrl||p.videoUrl).map(p=>
      p.mediaKind==='video'||p.videoUrl
        ?`<video data-media="${esc(p.mediaId||'')}" data-mime="${esc(p.mime||'video/mp4')}" data-chunks="${p.chunks||1}" ${p.videoUrl?`src="${esc(p.videoUrl)}"`:''} muted playsinline preload="metadata" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:9px;background:#000"></video>`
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
window.vgLike=(el,target)=>{like(el);if(me())post('/likes',{username:me(),target,createdAt:Date.now()}).catch(()=>toast('Like offline — internet check koro'))};
window.vgComment=target=>{if(!me())return;const c=prompt('Comment lekho');if(c&&c.trim())post('/comments',{username:me(),target,value:c.trim(),createdAt:Date.now()}).then(()=>toast('Comment posted ✓')).catch(()=>toast('Comment fail — internet check koro'))};
window.vgShare=(u,caption)=>{const text='@'+u+': '+(caption||'')+' https://murshidsk.me/';if(navigator.share)navigator.share({text}).catch(()=>{});else{navigator.clipboard&&navigator.clipboard.writeText(text);toast('Share link copy hoyeche ✓')}};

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
      chunks:media.chunks||0,fileSize:media.size||0,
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
function openRoom(room,audio){const url='https://meet.jit.si/'+room+(audio?'#config.startWithVideoMuted=true':'#config.startWithAudioMuted=false');
  const w=window.open(url,'_blank');if(!w)location.href=url}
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
  document.querySelectorAll('p,small,div').forEach(e=>{if(e.children.length===0&&/front-end preview|Demo interface|Demo only|UI previews|prototype only|connect account service/i.test(e.textContent))e.textContent='VideoGram live — Firebase sync + real call (Jitsi WebRTC).'});
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
clearDemo();loadFeed();
document.addEventListener('click',e=>{if(e.target.tagName==='VIDEO'&&e.target.closest('#reels')){e.target.paused?e.target.play():e.target.pause()}},true);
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
   <button class="vg-create-opt" data-vgcreate="live" style="animation-delay:.21s"><span>🔴</span><span><b>Streaming / Live</b><small>Live room khulo, link share koro</small></span></button>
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
    if(k==='live'){toast('🔴 Live streaming room khulchi…');window.createMeeting();return}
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
window.vgMute=btn=>{const v=btn.closest('.reel').querySelector('video');if(!v)return;
  v.muted=!v.muted;btn.firstChild.textContent=v.muted?'🔇':'🔊';
  btn.querySelector('small').textContent=v.muted?'Mute':'Sound';
  if(!v.muted)v.play().catch(()=>{})};
window.vgMore=target=>{
  const a=prompt('@'+target+' — 1 Share, 2 Message, 3 Report, 4 Block');
  if(a==='1')vgShare(target,'');
  else if(a==='2'){openQuickPage('messages');openConversation(target)}
  else if(a==='3')post('/reports',{username:me(),target,value:'reel report',createdAt:Date.now()}).then(()=>toast('Report sent ✓')).catch(()=>toast('Report fail'));
  else if(a==='4')post('/blocks',{username:me(),target,createdAt:Date.now()}).then(()=>toast('@'+target+' blocked')).catch(()=>toast('Block fail'));
};
