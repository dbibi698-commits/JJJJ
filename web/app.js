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
 const navTab={settings:'profile',features:'profile',messages:'profile',notifications:'profile',shop:'profile',live:'upload',login:'home',register:'home'}[tab]||tab;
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
  let feed=ranked(posts.filter(p=>p.type!=='Story'||!p.expiresAt||p.expiresAt>Date.now()));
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
  app.innerHTML=`<section class="upload-page">
   <div class="upload-top">
    <div><div class="upload-eyebrow">CREATE SOMETHING</div><h2>Upload Studio <span>✦</span></h2><p>Your next moment starts here.</p></div>
    <button type="button" class="upload-avatar" aria-label="Go live" title="Live" onclick="show('live')">＋</button>
   </div>
   <div class="upload-switch" role="tablist" aria-label="Upload type">
    <button type="button" class="upload-tab active" data-kind="video" onclick="switchUpload('video',this)">▶ <span>Video</span></button>
    <button type="button" class="upload-tab" data-kind="photo" onclick="switchUpload('photo',this)">▧ <span>Photo</span></button>
    <button type="button" class="upload-tab" data-kind="story" onclick="switchUpload('story',this)">◉ <span>Story</span></button>
   </div>
   <div class="upload-drop" id="uploadDrop" role="button" tabindex="0" aria-label="Choose media" onclick="document.getElementById('mediaPicker').click()" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();document.getElementById('mediaPicker').click()}" ondragover="event.preventDefault();this.classList.add('dragging')" ondragleave="this.classList.remove('dragging')" ondrop="dropMedia(event)">
    <input id="mediaPicker" type="file" accept="video/*" hidden onchange="selectMedia(this.files[0])">
    <div class="upload-orbit"><div class="upload-cloud">↑</div><i></i><b></b></div>
    <h3 id="dropTitle">Drop your video here</h3>
    <p id="dropDesc">Choose a clip from your device to begin creating.</p>
    <span class="choose-file">Choose from device <span>↗</span></span>
    <small>MP4 · MOV · WEBM · Max 25 MB · GitHub/Firebase sync</small>
   </div>
   <div class="media-preview" id="mediaPreview" hidden>
    <div class="preview-head"><b>Media preview</b><button type="button" onclick="clearMedia()">Remove ×</button></div>
    <div class="preview-frame" id="previewFrame"></div>
    <div class="selected-file" id="selectedFile"></div>
   </div>
   <div class="upload-fields">
    <label for="caption">CAPTION <span>Tell your story</span></label>
    <textarea id="caption" placeholder="Write a caption that captures the moment..." maxlength="2200" oninput="document.getElementById('captionCount').textContent=this.value.length+' / 2200'"></textarea>
    <div class="caption-meta"><span>Add a little personality ✨</span><span id="captionCount">0 / 2200</span></div>
    <label>ADD DETAILS</label>
    <div class="upload-detail-row">
     <button type="button" onclick="tagPeople()">♙ <span>Tag people</span> ›</button>
     <button type="button" onclick="addLocation()">⌖ <span>Add location</span> ›</button>
    </div>
    <label for="title">TITLE <span>Optional</span></label>
    <input type="text" id="title" placeholder="📌 Title">
    <div class="upload-options">
     <div><b>Category</b><small>Helps SmartRank find viewers</small></div>
     <select id="category"><option>Travel</option><option>Music</option><option>Food</option><option>Comedy</option><option>Sports</option><option>Tech</option></select>
    </div>
    <div class="upload-options">
     <div><b>Audience</b><small>Choose who can see this post</small></div>
     <select id="audience"><option>Everyone</option><option>Followers</option><option>Close Friends</option><option>Only me</option></select>
    </div>
    <div class="upload-options">
     <div><b>Allow comments</b><small>People can respond to your post</small></div>
     <div class="toggle on" id="commentsToggle" role="switch" aria-checked="true" tabindex="0" onclick="toggleComments(this)"></div>
    </div>
    <div class="upload-options">
     <div><b>Share to story</b><small>Also add this to your 24h story</small></div>
     <div class="toggle" id="shareStoryToggle" role="switch" aria-checked="false" tabindex="0" onclick="this.classList.toggle('on');this.setAttribute('aria-checked',this.classList.contains('on'))"></div>
    </div>
    <div class="upload-options">
     <div><b>Hide like count</b><small>Only you see the total</small></div>
     <div class="toggle" id="hideLikesToggle" role="switch" aria-checked="false" tabindex="0" onclick="this.classList.toggle('on');this.setAttribute('aria-checked',this.classList.contains('on'))"></div>
    </div>
   </div>
   <input id="type" value="Reel" hidden><input id="description" hidden><input id="loc" hidden><input id="people" hidden>
   <input type="checkbox" id="commentsOn" checked hidden><input type="checkbox" id="shareStory" hidden><input type="checkbox" id="hideLikes" hidden>
   <div class="row" style="margin-top:14px">${['🎨 Filters','🎵 Music','✨ Stickers','📊 Poll','🗓️ Schedule'].map(t=>`<button type="button" onclick="uploadTool('${t}')">${t}</button>`).join('')}<button type="button" onclick="show('live')">🔴 Live</button></div>
   <div class="upload-progress" id="uploadProgress" hidden>
    <div class="progress-label"><b>Publishing your post</b><span id="progressPercent">0%</span></div>
    <div class="progress-track"><div id="progressFill"></div></div>
    <small id="progressText">Getting everything ready...</small>
   </div>
   <button type="button" class="publish-button" onclick="publish()"><span>✦</span> Publish <span>↗</span></button>
   <p class="upload-footnote">Media preview device-e thake; post metadata Firebase diye sync hoy. Boro media GitHub storage backend/token connect hole online jabe — token chat-e dio na.</p>
  </section><div class="action-toast" id="toast"></div>`;return;
 }
 if(tab==='live'){app.innerHTML=`<h2>🔴 Live</h2><p>Real live room Jitsi WebRTC diye khulbe.</p><button onclick="liveRoom()">🔴 Live shuru koro</button> <button onclick="show('upload')">⬆️ Upload Studio</button>`;return}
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
 if(tab==='settings'){
  app.innerHTML=`<section class="settings-page">
   <div class="settings-navhead"><div><div class="settings-kicker">YOUR EXPERIENCE</div><h2>Settings <span>✦</span></h2></div>
   <button type="button" class="settings-help" aria-label="Help" onclick="settingAction('help')">?</button></div>
   <div class="settings-search"><span>⌕</span><input id="settingsSearch" placeholder="Search settings..." oninput="filterSettings(this.value)"><kbd>⌘ K</kbd></div>
   <div class="settings-profile-card" onclick="show('profile')">
    <div class="settings-profile-avatar"><span class="drawer-logo" style="width:100%;height:100%">${esc((store.user||'V')[0].toUpperCase())}</span></div>
    <div class="settings-profile-copy"><b>Your account</b><small>@${esc(store.user)} · Personal profile</small><em>Manage profile and account details</em></div>
    <span class="settings-arrow">›</span></div>
   <div class="settings-quick-grid">
    <button type="button" onclick="settingAction('hidden')"><span class="quick-icon purple">◈</span><b>Privacy</b><small>Who sees you</small></button>
    <button type="button" onclick="alert('2FA/login activity backend lagbe; password share koro na')"><span class="quick-icon blue">⌑</span><b>Security</b><small>Protect account</small></button>
    <button type="button" onclick="show('notifications')"><span class="quick-icon pink">♧</span><b>Alerts</b><small>Stay updated</small></button>
   </div>
   <div class="settings-group" data-search="account center profile edit personal information username password login">
    <div class="settings-group-title">ACCOUNT CENTER <span>MANAGE</span></div>
    <div class="settings-item" onclick="show('profile')"><span class="setting-symbol violet">♙</span><span class="setting-text"><b>Edit profile</b><small>Name, username, bio and profile photo</small></span><span class="settings-arrow">›</span></div>
    <div class="settings-item" onclick="settingAction('data')"><span class="setting-symbol blue">◎</span><span class="setting-text"><b>Download your data</b><small>Export your VideoGram data</small></span><span class="settings-arrow">›</span></div>
    <div class="settings-item" onclick="alert('Password reset email Firebase theke jabe')"><span class="setting-symbol orange">⌑</span><span class="setting-text"><b>Password and login</b><small>Change password and login activity</small></span><span class="settings-arrow">›</span></div>
   </div>
   <div class="settings-group" data-search="privacy private account comments mentions tags blocked hidden">
    <div class="settings-group-title">PRIVACY & SAFETY <span>CONTROL</span></div>
    <div class="settings-item" onclick="settingAction('hidden')"><span class="setting-symbol violet">◈</span><span class="setting-text"><b>Hidden words</b><small>Filter comments and messages</small></span><span class="settings-arrow">›</span></div>
    <div class="settings-item" onclick="settingAction('algo')"><span class="setting-symbol pink">♡</span><span class="setting-text"><b>Reset recommendations</b><small>Clear SmartRank interests</small></span><span class="settings-arrow">›</span></div>
    <div class="settings-item" onclick="alert('Blocked accounts post menu theke manage hoy')"><span class="setting-symbol red">⊘</span><span class="setting-text"><b>Blocked accounts</b><small>Manage accounts you blocked</small></span><span class="settings-arrow">›</span></div>
   </div>
   <div class="settings-group" data-search="notifications push appearance dark motion language accessibility">
    <div class="settings-group-title">PREFERENCES <span>CUSTOMIZE</span></div>
    <div class="settings-item"><span class="setting-symbol blue">♧</span><span class="setting-text"><b>Push notifications</b><small>Likes, comments and messages</small></span><div class="toggle ${localStorage.getItem('vg_notifications')==='0'?'':'on'}" onclick="settingToggle(this,'vg_notifications')"></div></div>
    <div class="settings-item"><span class="setting-symbol violet">☼</span><span class="setting-text"><b>Dark appearance</b><small>Comfortable low-light interface</small></span><div class="toggle on" onclick="toggleDark();this.classList.toggle('on')"></div></div>
    <div class="settings-item"><span class="setting-symbol orange">◉</span><span class="setting-text"><b>Motion effects</b><small>Page transitions and tap animations</small></span><div class="toggle ${localStorage.getItem('vg_reduced_motion')==='1'?'':'on'}" onclick="settingToggle(this,'vg_reduced_motion')"></div></div>
   </div>
   <div class="settings-group" data-search="media upload data saver autoplay quality storage saved archive">
    <div class="settings-group-title">MEDIA & DATA <span>SMART</span></div>
    <div class="settings-item" onclick="show('upload')"><span class="setting-symbol pink">▷</span><span class="setting-text"><b>Upload Studio</b><small>Video, photo and story</small></span><span class="settings-arrow">›</span></div>
    <div class="settings-item" onclick="show('features')"><span class="setting-symbol blue">▣</span><span class="setting-text"><b>Saved and archive</b><small>Collections, stories and posts</small></span><span class="settings-arrow">›</span></div>
   </div>
   <div class="settings-group" data-search="help support report about terms privacy policy logout delete">
    <div class="settings-group-title">SUPPORT & ABOUT <span>INFO</span></div>
    <div class="settings-item" onclick="settingAction('help')"><span class="setting-symbol green">ⓘ</span><span class="setting-text"><b>Help and support</b><small>Help center and report a problem</small></span><span class="settings-arrow">›</span></div>
    <div class="settings-item" onclick="settingAction('about')"><span class="setting-symbol violet">✦</span><span class="setting-text"><b>About VideoGram</b><small>Version, terms and privacy policy</small></span><span class="settings-arrow">›</span></div>
    <div class="settings-item" onclick="settingAction('logout')"><span class="setting-symbol orange">↩</span><span class="setting-text"><b>Logout</b><small>Sign out of this device</small></span><span class="settings-arrow">›</span></div>
    <div class="settings-item" onclick="settingAction('delete')"><span class="setting-symbol red">🗑</span><span class="setting-text"><b>Delete account</b><small>Permanently remove local account</small></span><span class="settings-arrow">›</span></div>
   </div>
   <div id="settingsEmpty" class="settings-empty" style="display:none">No matching settings found.</div>
   <div class="settings-footer"><span class="footer-mark">V.</span><b>VIDEOGRAM</b><span>VERSION 9.0 · LIQUID GLASS</span></div>
  </section><div class="action-toast" id="toast"></div>`;return;
 }
 if(tab==='profile'){
  app.innerHTML=`<h2>👤 @${esc(store.user)}</h2><p>${posts.filter(p=>p.username===store.user).length} Posts • 0 Followers</p>
  <div class="row"><button onclick="show('settings')">⚙️ Settings</button><button onclick="insights()">📊 Insights</button><button onclick="show('features')">✨ All Features</button><button onclick="show('shop')">🛍️ Shop</button></div>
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
function commentPost(i){if(posts[i].commentsOn===false)return alert('Ei post-e comments off ache');const c=prompt('Comment lekho');if(c&&c.trim()){posts[i].comments=posts[i].comments||[];posts[i].comments.push(store.user+': '+c.trim());save();fetch(DB+'/comments.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:store.user,target:posts[i].username,value:c.trim(),createdAt:Date.now()})}).then(r=>{if(!r.ok)alert('Comment save hoyeche, Firebase sync fail — internet check kore abar try koro')}).catch(()=>alert('Comment save hoyeche, offline — internet ele sync hobe'));render()}}
function sharePost(i){const text='@'+posts[i].username+': '+posts[i].caption;if(navigator.share)navigator.share({text});else{navigator.clipboard&&navigator.clipboard.writeText(text);alert('Share text copy hoyeche')}}
function exploreFilter(q){const list=ranked(posts.filter(p=>!q||p.caption.toLowerCase().includes(q.toLowerCase())||p.username.includes(q.replace('@',''))));
 $('results').innerHTML=list.map(p=>card(p,posts.indexOf(p))).join('')||'<p>Kichu pawa jayni</p>'}
function roomFor(u){const pair=[store.user,u].map(x=>x.toLowerCase().replace(/[^a-z0-9]+/g,'-')).sort();return `https://meet.jit.si/VideoGram-${pair[0]}-${pair[1]}`}
function callUser(u,audio){u=(u||'').trim();if(!u)return alert('Age username dao');if(u===store.user)return alert('Nijer sathe call hobe na');const url=roomFor(u)+(audio?'#config.startWithVideoMuted=true&config.startWithAudioMuted=false':'#config.startWithAudioMuted=false&config.resolution=720');const w=window.open(url,'_blank');if(!w)location.href=url}
function liveRoom(){const url='https://meet.jit.si/VideoGram-Live-'+store.user.toLowerCase().replace(/[^a-z0-9]+/g,'-');const w=window.open(url,'_blank');if(!w)location.href=url}
let uploadKind='video',selectedObjectUrl=null,selectedMedia=null,toastTimer=null;
function toast(message){const el=document.getElementById('toast');if(!el){alert(message);return}el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),1900)}
function switchUpload(kind,button){uploadKind=kind;document.querySelectorAll('.upload-tab').forEach(x=>x.classList.remove('active'));button.classList.add('active');
 const titles={video:['Drop your video here','Choose a clip from your device to begin creating.','video/*','Reel'],photo:['Drop your photo here','Choose an image and make it your moment.','image/*','Post'],story:['Add to your story','Choose a photo or video for your story.','image/*,video/*','Story']};
 document.getElementById('dropTitle').textContent=titles[kind][0];document.getElementById('dropDesc').textContent=titles[kind][1];
 document.getElementById('mediaPicker').accept=titles[kind][2];document.getElementById('type').value=titles[kind][3];clearMedia()}
function dropMedia(event){event.preventDefault();document.getElementById('uploadDrop').classList.remove('dragging');const f=event.dataTransfer.files[0];if(f)selectMedia(f)}
function selectMedia(file){if(!file)return;const isVideo=file.type.startsWith('video/'),isImage=file.type.startsWith('image/');
 if((uploadKind==='video'&&!isVideo)||(uploadKind==='photo'&&!isImage)||(uploadKind==='story'&&!isVideo&&!isImage)){toast('Please choose the right media type');return}
 if(file.size>25*1024*1024){toast('Media 25 MB er beshi — chhoto file dao');return}
 if(selectedObjectUrl)URL.revokeObjectURL(selectedObjectUrl);
 selectedMedia=file;selectedObjectUrl=URL.createObjectURL(file);
 const frame=document.getElementById('previewFrame');frame.innerHTML='';
 const media=document.createElement(isVideo?'video':'img');media.src=selectedObjectUrl;
 if(isVideo){media.controls=true;media.playsInline=true;media.setAttribute('controlsList','nodownload')}else media.alt='Selected photo preview';
 frame.appendChild(media);
 document.getElementById('selectedFile').textContent=file.name+' · '+(file.size/1024/1024).toFixed(2)+' MB';
 document.getElementById('mediaPreview').hidden=false;toast('Media added to preview')}
function clearMedia(){if(selectedObjectUrl)URL.revokeObjectURL(selectedObjectUrl);selectedObjectUrl=null;selectedMedia=null;
 const p=document.getElementById('mediaPreview');if(p)p.hidden=true;const picker=document.getElementById('mediaPicker');if(picker)picker.value=''}
function tagPeople(){const v=prompt('Tag people (@username)',document.getElementById('people').value);if(v!==null){document.getElementById('people').value=v;toast(v?'Tagged: '+v:'Tag clear')}}
function addLocation(){const v=prompt('Add location',document.getElementById('loc').value);if(v!==null){document.getElementById('loc').value=v;toast(v?'Location: '+v:'Location clear')}}
function toggleComments(el){el.classList.toggle('on');const on=el.classList.contains('on');el.setAttribute('aria-checked',on);document.getElementById('commentsOn').checked=on}
function uploadTool(t){const c=document.getElementById('caption');c.value=(c.value+' '+t).trim();document.getElementById('captionCount').textContent=c.value.length+' / 2200';toast(t+' caption-e add hoyeche')}
async function publish(){
 const type=document.getElementById('type')?.value||'Reel';
 if(!selectedMedia&&(type==='Reel')){toast('Video choose koro — othoba Photo/Story tab-e caption post koro');document.getElementById('uploadDrop')?.focus();return}
 if(!selectedMedia&&!document.getElementById('caption').value.trim()){toast('Media ba caption ekta dao');return}
 const caption=document.getElementById('caption').value||('New '+type);
 const progress=document.getElementById('uploadProgress'),fill=document.getElementById('progressFill'),pct=document.getElementById('progressPercent'),txt=document.getElementById('progressText');
 const setProgress=(n,t)=>{if(progress){progress.hidden=false;fill.style.width=n+'%';pct.textContent=n+'%';txt.textContent=t}};
 setProgress(20,'Preparing your selected media...');
 const post={username:store.user,title:document.getElementById('title')?.value||'',category:document.getElementById('category')?.value||'',description:document.getElementById('description')?.value||'',audience:document.getElementById('audience')?.value||'Everyone',caption,type,likes:0,comments:[],createdAt:Date.now(),fileName:selectedMedia?.name||'',fileSize:selectedMedia?.size||0,location:document.getElementById('loc')?.value||'',people:document.getElementById('people')?.value||'',commentsOn:document.getElementById('commentsToggle')?.classList.contains('on')!==false,hideLikes:document.getElementById('hideLikesToggle')?.classList.contains('on')||false};
 if(type==='Story')post.expiresAt=Date.now()+24*3600*1000;
 posts.unshift(post);save();setProgress(60,'Saving post...');
 let synced=false;
 if(navigator.onLine){try{const r=await fetch(DB+'/videos.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(post)});synced=r.ok}catch(e){}}
 if(!synced){const q=JSON.parse(localStorage.getItem('vg_pending')||'[]');q.push(post);localStorage.setItem('vg_pending',JSON.stringify(q))} setProgress(100,synced?'Published — Firebase sync hoyeche':'Saved on this device — internet ele auto retry hobe');
 toast(synced?'Published ✓':'Saved — sync pending');
 setTimeout(()=>show(type.includes('Reel')?'reels':'home'),650);
}
async function syncFeed(){
 $('offline').hidden=navigator.onLine;
 if(!navigator.onLine)return;
 try{
  const r=await fetch(DB+'/videos.json');const data=await r.json();
  if(data){Object.values(data).forEach(v=>{const key=v.videoUrl||(v.username+'|'+v.createdAt);if(!posts.some(p=>(p.videoUrl||(p.username+'|'+p.createdAt))===key))posts.unshift({...v,likes:v.likes||0,comments:v.comments||[]})});save();render()}
  const q=JSON.parse(localStorage.getItem('vg_pending')||'[]');const left=[];for(const p of q){try{const r=await fetch(DB+'/videos.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});if(!r.ok)left.push(p)}catch(e){left.push(p)}}localStorage.setItem('vg_pending',JSON.stringify(left))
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
async function sendMsg(u){const t=$('msg').value.trim();if(!t)return alert('Message lekho');if(u===store.user)return alert('Nijer sathe chat hobe na');const chats=JSON.parse(localStorage.getItem('vg_chats')||'{}');chats[u]=chats[u]||[];chats[u].push('You: '+t+' ✓');localStorage.setItem('vg_chats',JSON.stringify(chats));
 const conv=[store.user,u].sort().join('_').toLowerCase().replace(/[^a-z0-9_]+/g,'-');let ok=false;try{const r=await fetch(DB+'/messages/'+conv+'.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({from:store.user,to:u,text:t,status:'sent',createdAt:Date.now()})});ok=r.ok}catch(e){}openChat(u);if(!ok)alert('Message device-e save hoyeche, Firebase sync fail — internet check kore abar pathao')}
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

function toggleAppMenu(){const d=document.getElementById('appDrawer'),s=document.getElementById('menuScrim');const open=!d.classList.contains('open');d.classList.toggle('open',open);s.classList.toggle('open',open);document.body.style.overflow=open?'hidden':'';const u=document.getElementById('drawerUser');if(u)u.textContent='@'+(store.user||'username');const a=document.getElementById('drawerAvatar');if(a)a.textContent=(store.user||'V')[0].toUpperCase()}
function closeAppMenu(){document.getElementById('appDrawer').classList.remove('open');document.getElementById('menuScrim').classList.remove('open');document.body.style.overflow=''}
function filterSettings(q){const query=q.trim().toLowerCase();let shown=0;document.querySelectorAll('.settings-group').forEach(g=>{const match=!query||g.dataset.search.includes(query)||g.textContent.toLowerCase().includes(query);g.style.display=match?'':'none';if(match)shown++});let empty=document.getElementById('settingsEmpty');if(empty)empty.style.display=query&&shown===0?'block':'none'}
function settingAction(a){if(a==='logout')return logout();if(a==='delete')return deleteAccount();if(a==='dark')return toggleDark();if(a==='profile')return show('profile');if(a==='features')return show('features');if(a==='shop')return show('shop');if(a==='insights')return insights();if(a==='data')return dataExport();if(a==='algo')return algoReset();if(a==='hidden')return hiddenWords();if(a==='help')return location.href='contact.html';if(a==='about')return location.href='about.html';if(a==='privacy')return location.href='privacy.html';alert(a)}
function settingToggle(el,key){el.classList.toggle('on');const on=el.classList.contains('on');localStorage.setItem(key,on?'1':'0');if(key==='vg_reduced_motion')document.body.classList.toggle('reduced-motion',on);toast(on?'Enabled':'Disabled')}

// V9 Maximum Animations ripple/reveal — user code, wired to live DOM
(function(){const selectors='button,.navitem,.drawer-link,.settings-item,.settings-quick-grid button';
 document.addEventListener('pointerdown',function(e){const target=e.target.closest(selectors);if(!target)return;
  const rect=target.getBoundingClientRect();const ripple=document.createElement('span');ripple.className='motion-ripple';
  const size=Math.max(rect.width,rect.height)*1.35;ripple.style.width=size+'px';ripple.style.height=size+'px';
  ripple.style.left=(e.clientX-rect.left-size/2)+'px';ripple.style.top=(e.clientY-rect.top-size/2)+'px';
  target.appendChild(ripple);setTimeout(()=>ripple.remove(),650)},{passive:true});
 if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('motion-visible');observer.unobserve(entry.target)}}),{threshold:.08});
  new MutationObserver(()=>document.querySelectorAll('.card,.settings-group').forEach(el=>{if(!el.classList.contains('motion-reveal')){el.classList.add('motion-reveal');observer.observe(el)}})).observe(document.getElementById('app'),{childList:true,subtree:true})}
})();
