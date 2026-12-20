const firebaseConfig={apiKey:"AIzaSyDyLI_975p5PenjNeCdRmb-mp3ER6c8-_E",authDomain:"instagram-copy-a58f0.firebaseapp.com",databaseURL:"https://instagram-copy-a58f0-default-rtdb.firebaseio.com",projectId:"instagram-copy-a58f0",storageBucket:"instagram-copy-a58f0.firebasestorage.app",messagingSenderId:"806977326299",appId:"1:806977326299:web:076e88786733739497d0fe",measurementId:"G-QJMXE7T5P3"};
const DB='https://instagram-copy-a58f0-default-rtdb.firebaseio.com';
const $=id=>document.getElementById(id);
const store={
 get user(){return localStorage.getItem('vg_user')||''},
 set user(v){localStorage.setItem('vg_user',v)},
 get posts(){try{return JSON.parse(localStorage.getItem('vg_posts')||'[]')}catch(e){return[]}},
 set posts(v){localStorage.setItem('vg_posts',JSON.stringify(v))}
};
let posts=store.posts.length?store.posts:[
 {username:'priya',caption:'Sunset reel #travel',type:'Reel',likes:128,comments:['sneha: Sundor']},
 {username:'sneha',caption:'Food vlog #food',type:'Reel',likes:214,comments:[]},
 {username:'arjun',caption:'Song cover #music',type:'Post',likes:86,comments:[]}
];
let interests=new Set(JSON.parse(localStorage.getItem('vg_interests')||'["travel","music"]'));
if(localStorage.getItem('vg_dark')==='1')document.body.classList.add('dark');
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
function esc(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function score(p){let s=Math.log1p(p.likes||0)*4+(p.comments||[]).length*8;interests.forEach(t=>{if((p.caption||'').toLowerCase().includes('#'+t))s+=30});return s}
function ranked(list){return [...list].sort((a,b)=>score(b)-score(a))}
function save(){store.posts=posts}
function card(p,i){
 const media=p.videoUrl?`<video src="${esc(p.videoUrl)}" controls controlsList="nodownload" disablepictureinpicture oncontextmenu="return false" playsinline preload="metadata"></video>
 <div class="row"><button onclick="this.closest('.card').querySelector('video').play()">▶ Play</button>
 <button onclick="this.closest('.card').querySelector('video').pause()">⏸ Pause</button>
 <button onclick="let v=this.closest('.card').querySelector('video');v.pause();v.currentTime=0">⏹ Stop</button></div>`
 :`<div style="font-size:42px">🖼️ ${esc(p.type||'Post')}</div>`;
 return `<article class="card"><b>👤 @${esc(p.username)} • ${esc(p.type||'Post')}</b>
 ${media}<p>${esc(p.caption)}</p>
 <div class="row"><button onclick="like(${i})">${p.liked?'❤️':'🤍'} ${p.likes||0}</button>
 <button onclick="commentPost(${i})">💬 ${(p.comments||[]).length}</button>
 <button onclick="sharePost(${i})">↗️ Share</button>
 <button onclick="posts[${i}].saved=!posts[${i}].saved;save();render()">🔖 ${p.saved?'Saved':'Save'} (download na)</button>
 <button onclick="alert('⋮ Save / Share / Copy link / Not interested / Mute / Block / Report / Edit / Archive / Delete')">⋮</button></div>
 ${(p.comments||[]).slice(-2).map(c=>`<div>${esc(c)}</div>`).join('')}</article>`;
}
let current='home';
function render(){show(current)}
function show(tab){
 current=tab;$('offline').hidden=navigator.onLine;
 if(!store.user&&tab!=='login'&&tab!=='register')tab='login';
 const app=$('app');
 if(tab==='login'||tab==='register'){
  const reg=tab==='register';
  app.innerHTML=`<h2>${reg?'📝 Register':'🔑 Login'}</h2>
  <input id="u" placeholder="👤 Username"><input id="p" type="password" placeholder="🔒 Password">
  ${reg?'<input id="p2" type="password" placeholder="🔒 Confirm password">':''}
  <button onclick="auth(${reg})">${reg?'📝 Register':'🔑 Login'}</button>
  <button onclick="show('${reg?'login':'register'}')">${reg?'Account ache? Login':'Account nai? Register'}</button>
  <button onclick="alert('Password reset email: Firebase Web API key lagbe')">🔑 Forgot password</button>
  <button onclick="otpScreen()">📱 Phone/WhatsApp OTP (6-digit)</button>
  <p>Local/demo account. Real auth er jonno Firebase Auth lagbe.</p>`;return;
 }
 if(tab==='home'){
  const topics=['travel','music','food','comedy','sports','tech'];
  app.innerHTML=`<div class="row"><button>⭕ Your story</button><button>🟢 priya</button><button>⭕ arjun</button></div>
  <h3>🧭 Your Algorithm</h3><div class="row">${topics.map(t=>`<button class="chip ${interests.has(t)?'on':''}" onclick="toggleTopic('${t}')">${interests.has(t)?'✓':''} #${t}</button>`).join('')}</div>
  <p><button onclick="liveRoom()">🔴 Live</button></p>`+ranked(posts).map(p=>card(p,posts.indexOf(p))).join('');return;
 }
 if(tab==='reels'){app.innerHTML='<h2>🎬 Reels</h2>'+ranked(posts.filter(p=>p.type==='Reel')).map(p=>card(p,posts.indexOf(p))).join('');return}
 if(tab==='explore'){
  app.innerHTML=`<h2>🔍 Explore</h2><input id="q" placeholder="Search user/hashtag" oninput="exploreFilter(this.value)"><div id="results"></div>`;
  exploreFilter('');return;
 }
 if(tab==='upload'){
  app.innerHTML=`<h2>➕ Create</h2>
  <div class="row">${['Post','Carousel','Reel','Trial Reel','Story','Live'].map(t=>`<button onclick="document.getElementById('type').value='${t}'">${t}</button>`).join('')}</div>
  <input id="title" placeholder="📌 Title">
  <select id="category"><option>Travel</option><option>Music</option><option>Food</option><option>Comedy</option><option>Sports</option><option>Tech</option></select>
  <input id="type" value="Reel"><input id="file" type="file" accept="video/*,image/*">
  <video id="preview" controls hidden></video>
  <textarea id="caption" placeholder="Caption #hashtag @mention"></textarea>
  <textarea id="description" placeholder="📝 Description"></textarea>
  <select id="audience"><option>Public</option><option>Followers</option><option>Close Friends</option></select>
  <label><input type="checkbox" id="shareStory"> 📖 Story teo share</label>
  <label><input type="checkbox" id="commentsOn" checked> 💬 Comments on</label>
  <label><input type="checkbox" id="hideLikes"> ❤️ Like count lukao</label>
  <input id="thumb" type="file" accept="image/*">
  <input id="loc" placeholder="📍 Location"><input id="people" placeholder="👥 Tag people">
  <div class="row"><button>🎨 Filters</button><button>🎵 Music</button><button>✨ Stickers</button><button>📊 Poll</button><button>🗓️ Schedule</button></div>
  <button onclick="publish()">⬆️ Upload / Share</button>
  <p>GitHub token browser localStorage e nijer dayitte bosate hobe; token share koro na. Link Firebase diye sync hobe.</p>`;
  $('file').onchange=e=>{const f=e.target.files[0];if(f){$('preview').src=URL.createObjectURL(f);$('preview').hidden=false}};return;
 }
 if(tab==='messages'){
  app.innerHTML=`<h2>💬 Messages</h2>`+['priya','rahim','sneha'].map(u=>`<div class="card"><b>@${u}</b>
  <div class="row"><button onclick="callUser('${u}',true)">📞 Audio</button>
  <button onclick="callUser('${u}',false)">📹 Video</button>
  <button onclick="callUser('${u}',false)">🖥️ Screen share</button></div></div>`).join('');return;
 }
 if(tab==='notifications'){app.innerHTML='<h2>🔔 Notifications</h2><p>🔔 priya like diyeche</p><p>🔔 arjun follow koreche</p>';return}
 if(tab==='profile'||tab==='settings'){
  app.innerHTML=`<h2>👤 @${esc(store.user)}</h2><p>${posts.filter(p=>p.username===store.user).length} Posts • 1,248 Followers</p>
  <div class="row"><button onclick="show('settings')">⚙️ Settings</button><button>✏️ Edit profile</button><button>📊 Insights</button></div>
  ${tab==='settings'?`<h3>⚙️ Settings</h3>
  <p><button onclick="toggleDark()">🌑 Dark mode</button></p>
  <p><button onclick="alert('Private account demo')">🔒 Private account</button>
  <button onclick="alert('Quiet mode demo')">🌙 Quiet mode</button>
  <button onclick="alert('Close Friends: priya, sneha')">🟢 Close Friends</button></p>
  <p><button onclick="logout()">🚪 Logout</button>
  <button onclick="deleteAccount()">🗑️ Delete account</button></p>`:''}
  ${posts.filter(p=>p.username===store.user).map(p=>card(p,posts.indexOf(p))).join('')}`;return;
 }
}
function auth(reg){
 const u=$('u').value.trim(),p=$('p').value;
 if(u.length<3||p.length<4)return alert('Username 3+ ar password 4+ dao');
 if(reg&&p!==$('p2').value)return alert('Password milche na');
 localStorage.setItem('vg_account',JSON.stringify({u,p}));store.user=u;show('home');
}
function logout(){localStorage.removeItem('vg_user');show('login')}
function deleteAccount(){if(confirm('Account delete korbe? Local data muche jabe.')){localStorage.clear();posts=[];show('register')}}
function toggleDark(){document.body.classList.toggle('dark');localStorage.setItem('vg_dark',document.body.classList.contains('dark')?'1':'0')}
function toggleTopic(t){interests.has(t)?interests.delete(t):interests.add(t);localStorage.setItem('vg_interests',JSON.stringify([...interests]));render()}
function like(i){posts[i].liked=!posts[i].liked;posts[i].likes=(posts[i].likes||0)+(posts[i].liked?1:-1);save();render()}
function commentPost(i){const c=prompt('Comment lekho');if(c){posts[i].comments=posts[i].comments||[];posts[i].comments.push(store.user+': '+c);save();render()}}
function sharePost(i){const text='@'+posts[i].username+': '+posts[i].caption;if(navigator.share)navigator.share({text});else{navigator.clipboard&&navigator.clipboard.writeText(text);alert('Share text copy hoyeche')}}
function exploreFilter(q){const list=ranked(posts.filter(p=>!q||p.caption.toLowerCase().includes(q.toLowerCase())||p.username.includes(q.replace('@',''))));
 $('results').innerHTML=list.map(p=>card(p,posts.indexOf(p))).join('')||'<p>Kichu pawa jayni</p>'}
function roomFor(u){const pair=[store.user,u].map(x=>x.toLowerCase().replace(/[^a-z0-9]+/g,'-')).sort();return `https://meet.jit.si/VideoGram-${pair[0]}-${pair[1]}`}
function callUser(u,audio){window.open(roomFor(u)+(audio?'#config.startWithVideoMuted=true':''),'_blank')}
function liveRoom(){window.open('https://meet.jit.si/VideoGram-Live-'+store.user.toLowerCase().replace(/[^a-z0-9]+/g,'-'),'_blank')}
async function publish(){
 const type=$('type').value,caption=$('caption').value||('New '+type);
 const post={username:store.user,title:document.getElementById('title')?.value||'',category:document.getElementById('category')?.value||'',description:document.getElementById('description')?.value||'',audience:document.getElementById('audience')?.value||'Public',caption,type,likes:0,comments:[],createdAt:Date.now()};
 if(type==='Story')post.expiresAt=Date.now()+24*3600*1000;
 posts.unshift(post);save();
 if(navigator.onLine){try{await fetch(DB+'/videos.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(post)})}catch(e){}}
 alert(navigator.onLine?'Post hoyeche, Firebase sync try hoyeche':'Offline draft save holo');
 show(type.includes('Reel')?'reels':'home');
}
async function syncFeed(){
 $('offline').hidden=navigator.onLine;
 if(!navigator.onLine)return;
 try{
  const r=await fetch(DB+'/videos.json');const data=await r.json();
  if(data){Object.values(data).forEach(v=>{if(v.videoUrl&&!posts.some(p=>p.videoUrl===v.videoUrl))posts.unshift({...v,likes:v.likes||0,comments:v.comments||[]})});save();render()}
 }catch(e){}
}
window.addEventListener('online',syncFeed);
window.addEventListener('offline',()=>{$('offline').hidden=false});
document.getElementById('app').insertAdjacentHTML('beforeend','<p><a href="https://github.com/dbibi698-commits/JJJJ/actions" target="_blank">📱 APK download (GitHub Actions artifact)</a></p>');
show('home');syncFeed();

function otpScreen(){document.getElementById('app').innerHTML=`<h2>📸 VideoGram</h2><h3>6-digit login code</h3><input id='otp' inputmode='numeric' maxlength='6' placeholder='------'><p>Code 10 minute por expire hobe. Resend 60 second por. Code share koro na.</p><button onclick="alert(document.getElementById('otp').value.length===6?'OTP provider connect hoyni':'6-digit code dao')">✅ Verify</button>`}
