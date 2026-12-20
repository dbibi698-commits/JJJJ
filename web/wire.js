// VideoGram V10 wiring only — design/CSS/HTML is the user's newest file, unchanged.
// Deletes all old/demo data, wires its own buttons to Firebase + Jitsi (LiveKit URL config, secret backend-only).
const DB='https://instagram-copy-a58f0-default-rtdb.firebaseio.com';
const LIVEKIT_URL='wss://videogram-xlswshh0.livekit.cloud';
const $=id=>document.getElementById(id);
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function me(){let u=localStorage.getItem('vg_user');if(!u){u=(prompt('VideoGram username dao')||'').trim().replace(/^@/,'');if(u)localStorage.setItem('vg_user',u)}return u||''}
const post=(path,data)=>fetch(DB+path+'.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()});
const get=path=>fetch(DB+path+'.json').then(r=>r.ok?r.json():null).catch(()=>null);
let peer='',uploadType='video';

// --- delete demo/old data, keep design containers ---
function clearDemo(){
  const stories=document.querySelector('#home .stories');
  if(stories)stories.innerHTML='<div class="story" onclick="openQuickPage(\'upload\')"><div class="ring"><img src="https://i.pravatar.cc/100?img=11"></div><small>Your story</small></div>';
  if($('feed'))$('feed').innerHTML='';
  const reel=document.querySelector('#reels .reelinfo');if(reel)reel.innerHTML='<b>VideoGram Reels</b><p>Upload korle ekhane dekhabe</p>';
  const chats=$('chatList');if(chats)chats.innerHTML='';
  if($('chatMessages'))$('chatMessages').innerHTML='';
  if($('exploregrid'))$('exploregrid').innerHTML='';
  if($('profilegrid'))$('profilegrid').innerHTML='';
  document.querySelectorAll('#notifications .chatrow,#notifications .activity-row').forEach(e=>e.remove());
  const stats=document.querySelectorAll('#profile .stats b');stats.forEach(b=>b.textContent='0');
  const u=localStorage.getItem('vg_user');
  document.querySelectorAll('#profile p,#settings .settings-profile-copy small,.drawer-user small').forEach(e=>{if(e.textContent.includes('@'))e.textContent='@'+(u||'your_username')});
  document.querySelectorAll('p,small,div').forEach(e=>{if(e.children.length===0&&/front-end preview|Demo interface|Demo only|UI previews|prototype only/i.test(e.textContent))e.textContent='VideoGram live — Firebase sync + real call (Jitsi WebRTC).'});
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}

// --- feed: real Firebase posts in newest .post design ---
function postCard(p){
  const media=p.videoUrl?`<video class="photo" src="${esc(p.videoUrl)}" controls controlsList="nodownload" playsinline preload="auto"></video>`
    :p.imageUrl?`<img class="photo" src="${esc(p.imageUrl)}">`:'';
  return `<article class="post"><div class="posthead"><img class="avatar" src="https://i.pravatar.cc/100?u=${encodeURIComponent(p.username||'vg')}">
  <div><div class="user">${esc(p.username)}</div><div class="sub">${esc(p.type||'Post')}</div></div><div class="more">•••</div></div>${media}
  <div class="actions"><svg onclick="vgLike(this,'${esc(p.username)}')" viewBox="0 0 24 24"><path d="M12 21s-9-5.5-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.5-9 12-9 12z"/></svg>
  <svg onclick="vgComment('${esc(p.username)}')" viewBox="0 0 24 24"><path d="M21 11.5a8.5 8.5 0 0 1-9 8.5 9 9 0 0 1-4-.9L3 21l1.9-4.5A8 8 0 0 1 3 11.5 8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5z"/></svg>
  <svg onclick="vgShare('${esc(p.username)}','${esc(p.caption)}')" viewBox="0 0 24 24"><path d="M21 3 3 10l7 3 3 8z"/></svg>
  <svg class="save" onclick="toast('Saved in VideoGram')" viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg></div>
  <div class="info"><div class="like">${p.likes||0} likes</div><b>${esc(p.username)}</b> ${esc(p.caption)}<div class="comment" onclick="vgComment('${esc(p.username)}')">Add a comment…</div></div></article>`;
}
async function loadFeed(){
  const data=await get('/posts');
  const list=data?Object.values(data).filter(p=>p&&p.username&&(!p.expiresAt||p.expiresAt>Date.now())).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)):[];
  if($('feed'))$('feed').innerHTML=list.length?list.map(postCard).join(''):'<div class="info" style="padding:20px 15px">Ekhono post nai — Create theke prothom upload koro.</div>';
  const mine=list.filter(p=>p.username===localStorage.getItem('vg_user'));
  const stats=document.querySelectorAll('#profile .stats b');if(stats[0])stats[0].textContent=mine.length;
  const grid=list.filter(p=>p.imageUrl||p.videoUrl).map(p=>`<img src="${esc(p.imageUrl||p.videoUrl)}">`).join('');
  if($('exploregrid'))$('exploregrid').innerHTML=grid;if($('profilegrid'))$('profilegrid').innerHTML=mine.filter(p=>p.imageUrl).map(p=>`<img src="${esc(p.imageUrl)}">`).join('');
  const users=[...new Set(list.map(p=>p.username).filter(u=>u!==localStorage.getItem('vg_user')))];
  const stories=document.querySelector('#home .stories');
  if(stories)users.slice(0,12).forEach(u=>stories.insertAdjacentHTML('beforeend',`<div class="story" onclick="openConversation('${esc(u)}','12')"><div class="ring"><img src="https://i.pravatar.cc/100?u=${encodeURIComponent(u)}"></div><small>${esc(u)}</small></div>`));
  const chats=$('chatList');
  if(chats)chats.innerHTML=users.length?users.map(u=>`<button class="chat-entry" onclick="openConversation('${esc(u)}','12')"><img src="https://i.pravatar.cc/100?u=${encodeURIComponent(u)}"><span><b>${esc(u)}</b><small>Message pathao</small></span></button>`).join(''):'<div class="info" style="padding:15px">Ekhono chat nai — post theke user ke message koro.</div>';
}
window.vgLike=(el,target)=>{like(el);const u=me();if(u)post('/likes',{username:u,target,createdAt:Date.now()}).catch(()=>toast('Like offline — internet check koro'))};
window.vgComment=target=>{const u=me();if(!u)return;const c=prompt('Comment lekho');if(c&&c.trim())post('/comments',{username:u,target,value:c.trim(),createdAt:Date.now()}).then(()=>toast('Comment posted')).catch(()=>toast('Comment fail — internet check koro'))};
window.vgShare=(u,caption)=>{const text='@'+u+': '+caption+' https://murshidsk.me/';if(navigator.share)navigator.share({text}).catch(()=>{});else{navigator.clipboard&&navigator.clipboard.writeText(text);toast('Share link copy hoyeche')}};

// --- upload: publish metadata to Firebase (media storage token/backend chara file device-e thake) ---
const origSwitch=window.switchUpload;
window.switchUpload=(kind,btn)=>{uploadType=kind;if(origSwitch)origSwitch(kind,btn);const p=$('mediaPicker');if(p)p.accept=kind==='photo'?'image/*':'video/*,image/*'};
window.publishPreview=async()=>{
  const u=me();if(!u)return toast('Age username dao');
  const caption=($('uploadCaption')?$('uploadCaption').value:'').trim();
  const file=$('mediaPicker')&&$('mediaPicker').files[0];
  if(!file&&!caption)return toast('Photo/video ba caption dao');
  const prog=$('uploadProgress'),fill=$('progressFill'),pct=$('progressPercent'),txt=$('progressText');
  if(prog)prog.hidden=false;if(fill)fill.style.width='40%';if(pct)pct.textContent='40%';if(txt)txt.textContent='Publishing…';
  try{
    await post('/posts',{username:u,caption,type:uploadType==='story'?'Story':uploadType==='photo'?'Photo':'Reel',
      audience:$('audience')?$('audience').value:'Everyone',fileName:file?file.name:'',fileSize:file?file.size:0,
      createdAt:Date.now(),expiresAt:uploadType==='story'?Date.now()+86400000:null,likes:0});
    if(fill)fill.style.width='100%';if(pct)pct.textContent='100%';if(txt)txt.textContent='Published — sob user dekhbe (media file storage backend lagle alada setup).';
    toast('Published ✓');loadFeed();openQuickPage('home');
  }catch(e){if(txt)txt.textContent='Publish fail — internet check kore abar try koro';toast('Publish fail, retry koro')}
};

// --- messaging ---
const origOpen=window.openConversation;
window.openConversation=async(name,img)=>{peer=name;if(origOpen)origOpen(name,img);
  const data=await get('/messages');const u=localStorage.getItem('vg_user')||'';
  const list=data?Object.values(data).filter(m=>m&&((m.username===u&&m.target===peer)||(m.username===peer&&m.target===u))).sort((a,b)=>a.createdAt-b.createdAt):[];
  if($('chatMessages')){$('chatMessages').innerHTML=list.map(m=>`<div class="bubble ${m.username===u?'sent':'received'}">${esc(m.value)}</div>`).join('');$('chatMessages').scrollTop=999999}};
window.sendChatMessage=async e=>{e.preventDefault();const input=$('chatInput'),v=input.value.trim();if(!v)return;
  const u=me();if(!u||!peer)return toast('Age chat select koro');
  const b=document.createElement('div');b.className='bubble sent';b.textContent=v;$('chatMessages').appendChild(b);input.value='';
  try{await post('/messages',{username:u,target:peer,value:v,createdAt:Date.now()});toast('Message sent ✓')}
  catch(err){toast('Message fail — internet check koro')}};

// --- real calls / meetings (Jitsi WebRTC; LiveKit token backend ready hole switch) ---
const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-');
function openRoom(room,audio){const url='https://meet.jit.si/'+room+(audio?'#config.startWithVideoMuted=true':'#config.startWithAudioMuted=false');
  const w=window.open(url,'_blank');if(!w)location.href=url}
window.startCall=type=>{const u=me();if(!u)return;
  let target=peer||prompt('Kake call korbe? Username dao');if(!target)return;target=target.trim().replace(/^@/,'');
  if(target===u)return toast('Nijer sathe call hobe na');
  const pair=[slug(u),slug(target)].sort();
  post('/calls',{username:u,target,value:type,createdAt:Date.now()}).catch(()=>{});
  toast((type==='video'?'Video':'Voice')+' call: @'+target);openRoom('VideoGram-'+pair[0]+'-'+pair[1],type!=='video')};
window.endCall=()=>{const s=$('callScreen');if(s)s.hidden=true;toast('Call ended')};
window.createMeeting=()=>{const u=me();if(!u)return;const code='VG-'+Math.random().toString(36).slice(2,7).toUpperCase();
  const el=$('meetingCode');if(el){el.hidden=false;el.textContent='ROOM CODE  '+code}
  post('/meetings',{username:u,value:code,createdAt:Date.now()}).catch(()=>{});openRoom('VideoGram-'+code,false)};
window.joinMeeting=()=>{const v=($('meetingInput').value||'').trim().toUpperCase();if(!v)return toast('Meeting code dao');
  openRoom('VideoGram-'+(v.startsWith('VG-')?v:'VG-'+v),false)};

clearDemo();loadFeed();
// fast preload + realtime refresh (Firebase REST poll, no old UI)
const io=new IntersectionObserver(es=>es.forEach(e=>{const v=e.target;if(e.isIntersecting){v.preload='auto';v.muted=true;v.play().catch(()=>{})}else v.pause()}),{threshold:.55});
new MutationObserver(()=>document.querySelectorAll('#feed video,#reels video').forEach(v=>io.observe(v))).observe(document.body,{childList:true,subtree:true});
document.addEventListener('click',e=>{if(e.target.tagName==='VIDEO'){e.target.muted=false;e.target.paused?e.target.play():e.target.pause()}},true);
setInterval(()=>{if(!document.hidden&&document.querySelector('#home.active'))loadFeed()},20000);

// --- first screen: Login / Register (newest dark liquid-glass style, reuses its classes) ---
(function(){
  if(localStorage.getItem('vg_user')&&localStorage.getItem('vg_token'))return;
  const KEY='AIzaSyDyLI_975p5PenjNeCdRmb-mp3ER6c8-_E';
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
    const user=$('authUser').value.trim().replace(/^@/,'').toLowerCase(),email=$('authEmail').value.trim(),pass=$('authPass').value;
    if(!user||!email||pass.length<6)return msg('Username, email ar 6+ character password dao');
    msg('Please wait…');
    try{
      const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:'+(reg?'signUp':'signInWithPassword')+'?key='+KEY,
        {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:pass,returnSecureToken:true})});
      const d=await r.json();
      if(!r.ok)throw new Error((d.error&&d.error.message)||'Auth fail');
      localStorage.setItem('vg_user',user);localStorage.setItem('vg_token',d.idToken);
      post('/users',{username:user,email,createdAt:Date.now()}).catch(()=>{});
      ov.remove();document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id==='home'));
      toast('Welcome @'+user+' ✓');clearDemo();loadFeed();
    }catch(e){msg(/EMAIL_EXISTS/.test(e.message)?'Email diye account ache — Login koro':/INVALID|NOT_FOUND|PASSWORD/.test(e.message)?'Email/password vul — abar check koro':e.message)}
  };
})();

// --- screen sharing: desktop getDisplayMedia, mobile browser limit handled ---
window.vgScreenShare=async()=>{
  if(navigator.mediaDevices&&navigator.mediaDevices.getDisplayMedia){
    try{const s=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true});
      toast('Screen share ready — meeting room-e share koro');s.getTracks().forEach(t=>t.stop());
      window.createMeeting();
    }catch(e){toast('Screen share cancel/permission nai')}
  }else{
    toast('Mobile browser-e screen share support nai — VideoGram APK ba desktop browser use koro, meeting room khulchi');
    window.createMeeting();
  }
};
document.querySelectorAll('#meetings *').forEach(e=>{if(e.children.length===0&&/screen share/i.test(e.textContent)){const card=e.closest('div,button');if(card)card.onclick=()=>window.vgScreenShare()}});
