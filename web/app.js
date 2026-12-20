const firebaseConfig={apiKey:"AIzaSyDyLI_975p5PenjNeCdRmb-mp3ER6c8-_E",authDomain:"instagram-copy-a58f0.firebaseapp.com",databaseURL:"https://instagram-copy-a58f0-default-rtdb.firebaseio.com",projectId:"instagram-copy-a58f0",storageBucket:"instagram-copy-a58f0.firebasestorage.app",messagingSenderId:"806977326299",appId:"1:806977326299:web:076e88786733739497d0fe",measurementId:"G-QJMXE7T5P3"};
const LIVEKIT_URL='wss://videogram-xlswshh0.livekit.cloud'; // public client URL only; token backend theke asbe, secret client e nai
const DB='https://instagram-copy-a58f0-default-rtdb.firebaseio.com';
const $=id=>document.getElementById(id);
const store={
 get user(){return localStorage.getItem('vg_user')||''},
 set user(v){localStorage.setItem('vg_user',v)},
 get posts(){try{return JSON.parse(localStorage.getItem('vg_posts')||'[]')}catch(e){return[]}},
 set posts(v){localStorage.setItem('vg_posts',JSON.stringify(v))}
};
let posts=store.posts; // fake post/engagement nai
let interests=new Set(JSON.parse(localStorage.getItem('vg_interests')||'["travel","music"]'));
if(localStorage.getItem('vg_dark')==='1')document.body.classList.add('dark');
if(localStorage.getItem('vg_reduced_motion')==='1')document.body.classList.add('reduced-motion');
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
 return `<article class="card"><b>👤 @${esc(p.username)} • ${esc(p.type||'Post')}</b> ${p.pinned?'📌':''} ${p.paidPartnership?'🤝 Paid partnership':''} <button onclick="followUser('${esc(p.username)}')">Follow</button>
 ${media}<p>${esc(p.caption)}</p>
 <div class="row"><button onclick="like(${i})">${p.liked?'❤️':'🤍'} ${p.likes||0}</button>
 <button onclick="commentPost(${i})">💬 ${(p.comments||[]).length}</button>
 <button onclick="sharePost(${i})">↗️ Share</button>
 <button onclick="repost(${i})">🔁 Repost</button>
 <button onclick="saveCollection(${i})">🔖 ${p.saved?esc(p.collection||'Saved'):'Save'} (download na)</button>
 <button onclick="postMenu(${i})">⋮</button></div>
 ${(p.comments||[]).slice(-2).map(c=>`<div>${esc(c)}</div>`).join('')}</article>`;
}
let current='home';let feedMode='For You';let cart=JSON.parse(localStorage.getItem('vg_cart')||'[]');let collections=JSON.parse(localStorage.getItem('vg_collections')||'["All Posts","Travel","Music"]');
function render(){show(current)}
function show(tab){
 current=tab;
 const navTab={settings:'profile',features:'profile',messages:'profile',notifications:'profile',shop:'profile',login:'home',register:'home'}[tab]||tab;
 document.querySelectorAll('#menu .nav-item').forEach(b=>{const on=b.dataset.tab===navTab;b.classList.toggle('active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});requestAnimationFrame(moveNavSlider);$('offline').hidden=navigator.onLine;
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
  let feed=ranked(posts);
  if(feedMode==='Latest'||feedMode==='Chronological')feed=[...posts].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  if(feedMode==='Trending')feed=[...posts].sort((a,b)=>((b.likes||0)+(b.comments||[]).length*3)-((a.likes||0)+(a.comments||[]).length*3));
  if(feedMode==='Creator')feed=feed.filter(p=>p.username===store.user);
  if(feedMode==='Topics')feed=feed.filter(p=>[...interests].some(t=>(p.caption||'').toLowerCase().includes('#'+t)));
  const storyUsers=[...new Set(posts.map(p=>p.username).filter(u=>u&&u!==store.user))];
  app.innerHTML=`<section class="stories"><button class="story" onclick="show('upload')"><span class="story-ring"><span>+</span></span><span class="story-name">Your story</span></button>${storyUsers.map(u=>`<button class="story" onclick="openChat('${esc(u)}')"><span class="story-ring"><span>${esc(u[0].toUpperCase())}</span></span><span class="story-name">${esc(u)}</span></button>`).join('')}</section><div class="row"><button onclick="show('features')">✨ All Features</button></div>
  <div class="row">${['For You','Following','Latest','Favorites','Friends','Nearby','Trending','Topics','Creator','Chronological'].map(m=>`<button onclick="feedMode='${m}';render()">${feedMode===m?'✓ ':''}${m}</button>`).join('')}</div>
  ${feedMode==='Nearby'?'<p>📍 Nearby optional — location permission dilei cholbe.</p>':''}
  <h3>🧭 SmartRank — Your Algorithm</h3><div class="row">${topics.map(t=>`<button class="chip ${interests.has(t)?'on':''}" onclick="toggleTopic('${t}')">${interests.has(t)?'✓':''} #${t}</button>`).join('')}</div>
  <p><button onclick="liveRoom()">🔴 Live</button></p>`+(feed.length?feed.map(p=>card(p,posts.indexOf(p))).join(''):'<p>Ekhono real post nai. Upload koro ba Firebase sync hote dao.</p>');return;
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
  const chats=JSON.parse(localStorage.getItem('vg_chats')||'{}');
  app.innerHTML=`<h2>💬 Messages</h2><p>🔒 E2EE ekhono properly implemented na — tai E2EE bola hobe na.</p>
  <div class="row"><button onclick="groupChat()">👥 Group</button><button onclick="broadcast()">📣 Broadcast</button><button onclick="community()">🌐 Community</button><button onclick="alert('Message requests Firebase sync hole asbe')">📥 Requests</button></div>
  <input id="chatUser" placeholder="@username"><button onclick="openChat(document.getElementById('chatUser').value)">Chat khulo</button>
  ${Object.keys(chats).map(u=>`<div class="card"><b>@${esc(u)}</b><p>${esc((chats[u]||[]).slice(-1)[0]||'')}</p><div class="row"><button onclick="openChat('${esc(u)}')">💬 Chat</button><button onclick="callUser('${esc(u)}',true)">📞 Audio</button><button onclick="callUser('${esc(u)}',false)">📹 Video</button><button onclick="callUser('${esc(u)}',false)">🖥️ Screen share</button></div></div>`).join('')||'<p>Ekhono chat nai. Username diye chat shuru koro.</p>'}`;return;
 }
 if(tab==='notifications'){app.innerHTML='<h2>🔔 Notifications</h2><div class="row">'+['All','Likes','Comments','Follows','Mentions','Live'].map(f=>`<button onclick="alert('${f} notifications')">${f}</button>`).join('')+'</div><p>Real notification Firebase sync hole asbe. Fake notification nai.</p>';return}
 if(tab==='features'){
  app.innerHTML=`<h2>✨ VideoGram Ultra Features</h2>
  <h3>👤 Profiles</h3><div class="row"><button onclick="profileType()">Personal/Creator/Business</button><button onclick="alert('Verified badge identity review backend lagbe; fake badge na')">☑️ Verified</button><button onclick="shareProfile()">🔳 QR/Profile link</button></div>
  <h3>🎬 Create</h3><div class="row"><button onclick="show('upload')">Post/Reel/Story/Live</button><button onclick="alert('Remix/Duet post menu theke; editor speed/timer/captions/voiceover local, AR SDK lagbe')">🎞️ Remix/Duet/Editor</button><button onclick="alert('Drafts localStorage e save hoy')">📝 Drafts</button></div>
  <h3>🤖 AI Tools</h3><div class="row"><button onclick="aiCaption()">AI caption/hashtag</button><button onclick="aiText()">AI summary/spam</button></div>
  <h3>📊 Creator Studio</h3><div class="row"><button onclick="insights()">Insights</button><button onclick="show('upload')">Schedule</button><button onclick="alert('Subscriptions/badges/gifts payment backend lagbe')">💎 Monetization</button><button onclick="show('shop')">🛍️ Shop</button></div>
  <h3>🎛️ VideoGram Control Center</h3><div class="row">${['Liquid Glass','Crystal Light','Neon Night','Holographic'].map(t=>`<button onclick="setTheme('${t}')">${t}</button>`).join('')}</div>
  <p><label><input type="checkbox" onchange="localStorage.setItem('vg_reduced_motion',this.checked?'1':'0')"> Reduced motion</label>
  <label><input type="checkbox" onchange="localStorage.setItem('vg_activity',this.checked?'1':'0')"> Activity status</label>
  <label><input type="checkbox" onchange="localStorage.setItem('vg_read_receipts',this.checked?'1':'0')"> Read receipts</label></p>
  <div class="row"><button onclick="hiddenWords()">Hidden words</button><button onclick="alert('2FA/login activity backend lagbe')">🔐 Security</button><button onclick="alert('Data download request backend lagbe')">⬇️ Download data</button><button onclick="show('settings')">⚙️ Settings</button></div>
  <h3>🛠️ Technical Center V8</h3><div class="row"><button onclick="algoReset()">🧭 Algorithm reset</button><button onclick="dataExport()">⬇️ Download my data</button><button onclick="alert('Permissions: camera/mic/media/notifications only dorkar hole. Bluetooth/contacts/location chaowa hoy na.')">🔐 Permissions</button><button onclick="alert('Network: '+(navigator.onLine?'online':'offline')+' • Data saver local setting')">🌐 Network/Data saver</button></div><p>No admin panel. Real call Jitsi WebRTC diye, simulated call na. E2EE claim na.</p>`;return;
 }
 if(tab==='shop'){
  const products=JSON.parse(localStorage.getItem('vg_products')||'[]');
  app.innerHTML=`<h2>🛍️ Shop</h2><button onclick="addProduct()">➕ Product add</button>`+
  (products.map((p,i)=>`<div class="card"><b>${esc(p)}</b><div class="row"><button onclick="addCart(${i})">🛒 Cart</button><button onclick="alert('Wishlist e add hoyeche')">🤍 Wishlist</button></div></div>`).join('')||'<p>Ekhono product nai.</p>')+
  `<p>🛒 Cart (${cart.length}): ${esc(cart.join(', '))}</p><button onclick="alert(cart.length?'Checkout payment backend lagbe':'Cart khali')">💳 Checkout</button>`;return;
 }
 if(tab==='profile'||tab==='settings'){
  app.innerHTML=`<h2>👤 @${esc(store.user)}</h2><p>${posts.filter(p=>p.username===store.user).length} Posts • 0 Followers</p>
  <div class="row"><button onclick="show('settings')">⚙️ Settings</button><button>✏️ Edit profile</button><button onclick="insights()">📊 Insights</button><button onclick="show('features')">✨ All Features</button><button onclick="show('shop')">🛍️ Shop</button></div>
  ${tab==='settings'?`<h3>⚙️ Settings</h3>
  <p><button onclick="toggleDark()">🌑 Dark mode</button></p>
  <p><button onclick="alert('Private account demo')">🔒 Private account</button>
  <button onclick="alert('Quiet mode demo')">🌙 Quiet mode</button>
  <button onclick="alert('Close Friends real follower theke select hobe')">🟢 Close Friends</button></p>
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

function followUser(u){if(u===store.user)return alert('Nijer account');fetch(DB+'/follows.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:store.user,target:u,value:'follow',createdAt:Date.now()})}).catch(()=>{});alert('@'+u+' follow request/action pathano hoyeche')}
function repost(i){posts.unshift({...posts[i],username:store.user,caption:'Repost: '+posts[i].caption,createdAt:Date.now()});save();render()}
function saveCollection(i){const c=prompt('Collection naam',collections[0]);if(!c)return;if(!collections.includes(c))collections.push(c);localStorage.setItem('vg_collections',JSON.stringify(collections));posts[i].saved=true;posts[i].collection=c;save();render();alert(c+' collection e save hoyeche (download na)')}
function postMenu(i){const a=prompt('Menu: pin, collection, paid, product, collab, block, report, restrict, mute, archive, delete','pin');if(!a)return;const p=posts[i];
 if(a==='pin')p.pinned=!p.pinned; else if(a==='collection')return saveCollection(i); else if(a==='paid')p.paidPartnership=!p.paidPartnership;
 else if(a==='product')p.productTag=prompt('Product naam','Creator product'); else if(a==='collab')p.collaborator=prompt('Collaborator username','');
 else if(['block','report','restrict','mute'].includes(a)){fetch(DB+'/'+a+'s.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:store.user,target:p.username,value:a,createdAt:Date.now()})}).catch(()=>{});alert(a+' action pathano hoyeche')}
 else if(a==='archive')p.archived=true; else if(a==='delete'&&p.username===store.user)posts.splice(i,1);
 save();render()}
function openChat(u){u=(u||'').trim().replace('@','');if(!u)return alert('Username dao');const chats=JSON.parse(localStorage.getItem('vg_chats')||'{}');chats[u]=chats[u]||[];
 $('app').innerHTML=`<button onclick="show('messages')">← Back</button><h2>@${esc(u)}</h2><div class="row"><button onclick="callUser('${esc(u)}',true)">📞 Audio</button><button onclick="callUser('${esc(u)}',false)">📹 Video</button><button onclick="callUser('${esc(u)}',false)">🖥️ Screen share</button></div>
 ${chats[u].map(m=>`<p>${esc(m)}</p>`).join('')}<input id="msg" placeholder="Message..."><div class="row"><button onclick="sendMsg('${esc(u)}')">Send</button><button onclick="reactMsg('${esc(u)}')">❤️ React</button><button onclick="unsendMsg('${esc(u)}')">🗑️ Unsend</button><button onclick="alert('Vanish mode on/off local setting')">👻 Vanish</button></div>`}
function sendMsg(u){const t=$('msg').value.trim();if(!t)return;const chats=JSON.parse(localStorage.getItem('vg_chats')||'{}');chats[u]=chats[u]||[];chats[u].push('You: '+t+' ✓');localStorage.setItem('vg_chats',JSON.stringify(chats));
 const conv=[store.user,u].sort().join('_').toLowerCase();fetch(DB+'/messages/'+conv+'.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({from:store.user,to:u,text:t,status:'sent',createdAt:Date.now()})}).catch(()=>{});openChat(u)}
function reactMsg(u){const chats=JSON.parse(localStorage.getItem('vg_chats')||'{}');if(chats[u]?.length)chats[u][chats[u].length-1]+=' ❤️';localStorage.setItem('vg_chats',JSON.stringify(chats));openChat(u)}
function unsendMsg(u){const chats=JSON.parse(localStorage.getItem('vg_chats')||'{}');const i=(chats[u]||[]).map((m,j)=>m.startsWith('You:')?j:-1).filter(j=>j>=0).pop();if(i!==undefined)chats[u][i]='You unsent a message';localStorage.setItem('vg_chats',JSON.stringify(chats));openChat(u)}
function groupChat(){openChat('Group chat')}
function community(){openChat('Community')}
function broadcast(){const t=prompt('Broadcast announcement');if(t){fetch(DB+'/broadcasts.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:store.user,target:'followers',value:t,createdAt:Date.now()})}).catch(()=>{});alert('Broadcast pathano hoyeche')}}
function profileType(){const t=prompt('Personal, Creator, Business','Creator');if(t){localStorage.setItem('vg_profile_type',t);alert('Profile type: '+t)}}
function shareProfile(){const url='https://murshidsk.me/@'+store.user;if(navigator.share)navigator.share({url});else{navigator.clipboard&&navigator.clipboard.writeText(url);alert('Profile QR/link copy: '+url)}}
function aiCaption(){const topic=prompt('Video topic');if(topic)alert('AI-assisted caption: '+topic+' niye notun video! #'+topic.toLowerCase().replace(/\s+/g,'')+' #videogram #reels')}
function aiText(){const t=prompt('Text lekho');if(t)alert('AI-assisted summary: '+t.split(' ').slice(0,12).join(' ')+'\nSpam risk: '+(/free money|click here|password dao/i.test(t)?'beshi':'kom'))}
function insights(){const likes=posts.reduce((a,p)=>a+(p.likes||0),0);alert('Creator Studio\nReach: '+(likes*9)+'\nViews: '+(likes*12)+'\nPosts: '+posts.length+'\nBest time: 7-10 PM')}
function setTheme(t){localStorage.setItem('vg_theme',t);document.body.dataset.theme=t;alert('Theme: '+t)}
function hiddenWords(){const w=prompt('Hidden words comma diye',localStorage.getItem('vg_hidden_words')||'');if(w!==null){localStorage.setItem('vg_hidden_words',w);alert('Hidden words save hoyeche')}}
function addProduct(){const p=prompt('Product naam + dam');if(!p)return;const products=JSON.parse(localStorage.getItem('vg_products')||'[]');products.push(p);localStorage.setItem('vg_products',JSON.stringify(products));show('shop')}
function addCart(i){const products=JSON.parse(localStorage.getItem('vg_products')||'[]');cart.push(products[i]);localStorage.setItem('vg_cart',JSON.stringify(cart));show('shop')}

function algoReset(){localStorage.removeItem('vg_interests');interests=new Set();alert('Recommendations reset hoyeche');render()}
function dataExport(){const data=JSON.stringify({user:store.user,posts:posts.filter(p=>p.username===store.user).length,domain:'murshidsk.me'});navigator.clipboard&&navigator.clipboard.writeText(data);alert('Data JSON copy hoyeche: '+data)}

function moveNavSlider(){const nav=$('menu'),slider=$('navSlider'),active=document.querySelector('#menu .nav-item.active');if(!nav||!slider||!active)return;const nr=nav.getBoundingClientRect(),r=active.getBoundingClientRect();slider.style.left=(r.left-nr.left+(r.width-slider.offsetWidth)/2)+'px'}
window.addEventListener('resize',moveNavSlider);window.addEventListener('load',moveNavSlider);
