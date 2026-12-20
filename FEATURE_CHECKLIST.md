# VideoGram Feature Checklist — Button Kothay, Kivabe Kaj Kore

Status: **Local working** = app er bhitore kaj kore. **Demo UI** = button/screen ache, backend chara simulation. **Real via Jitsi** = free WebRTC service diye real call/live/screen share.

| Category | Feature | Button / Screen placement | Status |
|---|---|---|---|
| Account | Login | Login screen 🔑 | Local working |
| Account | Register | Login screen theke Register toggle 📝 | Local working |
| Account | Logout | ⚙️ Settings / Profile 🚪 | Working |
| Account | Delete account | ⚙️ Settings 🗑️, confirmation dialog | Local working; real deletion needs backend/Firebase Auth |
| Account | Deactivate / Switch account | ⚙️ Settings | Demo UI |
| Profile | Edit profile/bio | 👤 Profile ✏️ | Local working |
| Profile | Highlights/grid/tagged/saved | 👤 Profile ⭕/My posts/Saved | Local/demo |
| Content | Photo post | ➕ Create > Post > 🖼 Photo | Working local; GitHub upload needs token |
| Content | Carousel | ➕ Create > Carousel, card e ●○○ | Demo UI |
| Content | Reel post + play/pause/stop/sound | ➕ Create > Reel; 🎬 Reels card controls, video tap toggle | Working |
| Content | Trial Reel | ➕ Create > Trial Reel | Demo UI |
| Content | Story 24h photo/video | 🏠 Your story / ➕ Create > Story; expiry timestamp + baki ghonta | Local working |
| Content | Live / live post | 🏠 🔴 Live, Jitsi live room | Real via Jitsi; moderator sign-in/limit hote pare |
| Content | Instants / Notes / Broadcast | 🏠 ⚡/Note, 💬 📣 | Local/demo |
| Creation | Filters/Music/Stickers/Templates | ➕ Create tool row 🎨🎵✨🧩 | Demo UI (caption tag) |
| Creation | Poll/Quiz/Question/Countdown/Link/Add Yours | Story dialog + Create tools 📊🧠❓⏳🔗➕ | Demo UI |
| Creation | Remix/Collab | Post ⋮ menu 🎞️/👥 | Local/demo |
| Creation | Scheduling | ➕ Create 🗓️, Profile/Settings list | Local working |
| Interaction | Like ♥ | Prottek post/reel card action row ❤️/🤍 | Working local |
| Interaction | Comment 💬 | Card action row 💬 dialog | Working local |
| Interaction | Share ↗ / Repost 🔁 / Save 🔖 | Card action row | Working local/share intent |
| Interaction | Follow/Following | Card header + Explore suggested | Local working |
| Interaction | Mention/People tag/Location tag | Create caption/people/location field | Demo UI |
| Interaction | Mute/Block/Report/Restrict | Post ⋮ menu + Settings list | Local working/demo |
| Messaging | DM chat | Top 💬 / bottom theke chat list | Local working + auto-reply demo |
| Messaging | Group chat / Voice note / Quick reply | 💬 Group, chat 🎙️ | Demo UI |
| Messaging | Audio call 📞 | Chat header 📞, Jitsi audio-muted room | Real via Jitsi |
| Messaging | Video call 📹 | Chat header 📹, Jitsi room | Real via Jitsi |
| Messaging | Screen share 🖥️ | Chat/Live 🖥️, MediaProjection permission + Jitsi room | Real via Jitsi; local permission flow |
| Messaging | Share/copy call link | Chat ↗️/📋, Firebase calls.json e publish | Working |
| Discovery | Explore/Search/Hashtag | 🔍 Explore search + tag chips | Working local |
| Discovery | Suggested users | 🔍 Explore 👥 ranked | Working local |
| Discovery | Your Algorithm | 🏠/🔍/👤 🧭 topic chips | Working local, persisted |
| Algorithm | Feed/Reels/Explore/Stories/Search ranking | Algorithm.kt alada score | Working local |
| Monetization | Shop/Product tag | 🔍/⋮ 🛍️, Shop 🛒 | Demo UI |
| Monetization | Boost | ⋮ 🚀 / Create 🚀 | Demo UI |
| Monetization | Insights/Professional dashboard | 👤/⚙️ 📊 | Local demo data |
| Settings | Settings screen | 👤 Profile ⚙️ Settings button | Working |
| Settings | Dark mode 🌑 | ⚙️ Settings toggle, persisted, theme switch | Working |
| Settings | Private/Quiet mode/Notifications | ⚙️ Settings switches | Local working |
| Settings | Close Friends/Archive/Saved | ⚙️ Settings + Profile | Local working |
| Settings | Comment filter/hidden words | ⚙️ Settings switch | Demo UI |
| Settings | Time limit/Language/Help | ⚙️ Settings | Demo UI |
| Settings | Permissions | ⚙️ Settings 🔐 + PERMISSIONS.md | Working request flow |
| Offline | Cached feed/banner/retry | App start cache, 📴 banner ↻ Retry | Working local |
| Offline | Local video play / draft queue | Gallery video offline play, upload queue prefs | Working local |
| Offline | Remote video placeholder | Offline hole 📴 internet lagbe, endless buffering na | Working |
| Sync | GitHub video store | Create upload > GitHubStorage.kt | Needs user token in code |
| Sync | Firebase link sync all users | FirebaseSync.kt, instagram-copy-a58f0 RTDB | Working when online; test rules expire 2027-01-19 |
| Web | Website PWA | web/ folder, GitHub Pages workflow | Static working; browser localStorage |
| Web | APK publish | GitHub Actions build-apk + release artifact | Workflow included |

## Menu bar / icon placement audit
- **Top bar:** 📸 VideoGram | ➕ Create | 🔔 Notifications | 💬 Messages
- **Bottom menu bar:** 🏠 Home | 🔍 Explore | 🎬 Reels | ➕ Upload | 👤 Profile
- **Post/Reel card:** header @user + Follow + ⋮ menu, media, ▶ Play / ⏸ Pause / 🔊 Sound / ⏹ Stop, caption, ❤️ Like | 💬 Comment | ↗️ Share | 🔁 Repost | 🔖 Save
- **Profile:** 👤 username, stats, ⭕ Highlights, ⚙️ Settings, ✏️ Edit, 📊 Dashboard, 🧭 Your Algorithm, My posts, Saved, 🚪 Logout
- **Settings:** 🌑 Dark mode, 🔒 Private, 🌙 Quiet, 🔔 Notifications, 🟢 Close Friends, 📦 Archive, 🔐 Permissions, 🚪 Logout, 🗑️ Delete account
- **Chat:** 📞 Audio | 📹 Video | 🖥️ Screen share | ↗️ Share link | 📋 Copy | 🎙️ Voice note
- **Live:** 🔴 Live, 📹 Jitsi room, 🖥️ Screen share, ↗️ Link share, 📸 Screenshot share

## Offline behavior
- **Offline cholbe:** cached feed, local/gallery video play, draft post queue, like/comment local, settings/dark mode.
- **Internet lagbe:** notun Firebase sync, GitHub upload, remote video, Jitsi call/live/screen share.
- Offline hole 📴 banner + ↻ Retry dekhabe; endless buffering/spinner hobe na.

## Calling note
Jitsi Meet free open-source WebRTC. Prothom participant/moderator ke Google/GitHub/Facebook
sign-in korte hote pare, free meeting e time limit thakte pare. Production er jonno
self-host Jitsi / JaaS / LiveKit future option.


## Upload/Auth/No-download update
| Category | Feature | Placement | Status |
|---|---|---|---|
| Upload | Title/Category/Description/Caption/Hashtag/Tag/Location | ➕ Create form | Working local; metadata Firebase e jay |
| Upload | Auto thumbnail (frame) / custom thumbnail | ➕ Create 🖼️ | Working local preview |
| Upload | Share to story / Audience / Comments on-off / Hide likes | ➕ Create switches/selectors | Working local |
| Upload | File size validation 25MB, progress %, error, retry, offline queue | ➕ Create upload | Working local |
| Playback | Mute/unmute 🔊/🔇, seek MediaController, tap play/pause | Reel/post card | Working |
| Post menu | ⋮ Save/Share/Copy/Not interested/Mute/Block/Report; own: Edit/Archive/Delete/Comments/Hide likes | Prottek card ⋮ | Working local |
| Download | Download OFF, Save = in-app collection only | Card 🔖, web controlsList=nodownload | Working; screen recording puropuri atk ano jay na |
| Auth | Email/password register/login, forgot password | Login screen | Local hashed demo; Firebase Auth REST API key bosale real |
| Auth | Phone/WhatsApp OTP 6-digit | Login 📱, 6 box UI, resend/expiry | UI ready; WhatsApp OTP native Firebase na, provider/backend lagbe |
| Auth | Email 6-digit code + VideoGram logo branding | Login 📧 OTP screen | UI ready; branded code email er jonno custom SMTP/backend lagbe |
| Settings | Change password/email/username/bio | ⚙️ Settings | Local working/demo |


## Total count (research)
- Instagram feature list research e **32–40 feature** pawa jay (list onujayi alada).
- Ei checklist e **60+ feature row** audit kora ache (sub-feature shoho).
- Ranking system: **5 main surface** — Feed, Stories, Reels, Explore, Search.
  Aro system: Comments ranking, Notifications ranking, Suggested accounts.
  VideoGram e Feed/Reels/Explore/Stories/Search ranking Algorithm.kt te ache.

## Security layers (unhackable bola jabe na)
1. Firebase Auth email/password (Web API key bosale), bhul password e login fail.
2. Password plain rakha hoy na; local demo te SHA-256 hash, real auth e Firebase token.
3. ID token Firebase REST write e `Authorization` query token hisebe jay; session 7 din por expire.
4. `firebase.rules.json`: public read, write sudhu authenticated, nijer data chara overwrite/delete na, field validation.
5. **Test-mode open rules bodlate hobe:** Firebase Console > Realtime Database > Rules > `firebase.rules.json` paste > Publish. Test rules expire 2027-01-19.
6. Input validation, OTP resend timer note, rate-limit backend e bosate hobe production e.


## Viral / Comments / Ad rules
- Share: WhatsApp/Telegram/Facebook/X share intent, copy link, invite friends, trending hashtags, QR placeholder website e.
- Comments: Firebase comments node, add/edit/delete own, like/reply/report comment, count sync, block enforcement, offline queue.
- Ads: call/live/screen-share e ad na, reel er prothom 3 second e ad na, frequency cap, close button, play/like/comment button dhakbe na.


## V6 Ultra update — VideoGram (murshidsk.me)
Branding VideoGram-i ache, domain murshidsk.me. **No admin panel/login/dashboard/controls.**
Fake seed user/post/engagement sorano hoyeche; real local/Firebase data na thakle empty state dekhabe.

| Area | V6 feature | Status |
|---|---|---|
| Profiles | Personal/Creator/Business, multiple/switch account, profile theme/music, QR/link | Local + Firebase action sync; verified badge identity-review backend-needed, fake badge na |
| Feed | For You, Following, Latest, Favorites, Friends, Nearby optional permission, Trending, Topics, Creator, Chronological | Local SmartRank ranking; Nearby location backend-needed |
| SmartRank | Interest, following, close friends, engagement, watch/share/save, recency | Local algorithm, proprietary claim na |
| Reels | Editor tools, remix, duet entry, drafts, analytics, templates, captions, voiceover, speed/timer | Local/demo tools; AR/licensed music SDK/backend-needed |
| Stories | 24h, poll/quiz/question/countdown/link/Add Yours/music stickers, highlights, archive, audience | Local + Firebase actions where wired |
| Messaging | Private/group/community/broadcast, voice note, file entry, reactions, reply/edit/unsend, disappearing/vanish, search/requests, themes/pin/archive entry, typing/read status | Firebase messages/actions; **E2EE properly implemented na, tai E2EE claim na** |
| Calling | Voice/HD video/group, PiP/waiting/controls via Jitsi, screen-share consent, call link/history entry, reconnect | Real Jitsi WebRTC, simulated call na; free-service limits thakte pare |
| AI | AI-assisted caption/hashtag, summary, spam check, translation entry, captions/safety labels | Local rule-based AI-assisted; full AI model backend-needed |
| Creator Studio | Insights, scheduling/calendar entry, collab, portfolio, reports entry, monetization placeholders | Local analytics; payment/payout backend-needed |
| Live | Chat, reactions, guest/co-host, replay, captions entry, moderation, fundraiser/product pin | Jitsi + Firebase actions; payment backend-needed |
| Search | Users/videos/hashtags/topics/groups/audio/live all-in-one entry, recent search, QR/invite | Local + Firebase data |
| Privacy/Safety | Block/mute/restrict/remove follower entry, hidden words, permissions, sessions, 2FA entry, data download request, deactivate/delete | Local/Firebase actions; 2FA/data export backend-needed |
| Control Center | Liquid Glass, Crystal Light, Neon Night, Holographic themes, reduced motion, accessibility, data saver, autoplay | Local persisted |
| Performance | Offline cache, lazy remote placeholder, background/offline upload queue, PWA service worker | Local working |
| Icons | Home/Search/Create/Reels/Profile/Likes/Messages/Calls/Alerts/Saved/Live/Groups/Audio/Topics/Settings | App/web navigation + feature hub |
| Downloads | Download OFF; Save = in-app collections only | Working; screen recording puropuri atk ano jay na |

### V6 count
Checklist e ekhon **90+ feature row/sub-feature** audit kora. Sob feature production-real na:
payment, verified identity, AR effects, licensed music, E2EE, full AI, 2FA/data export er jonno backend/provider lagbe.

## V7 Technical (55–71)
Technical Center in Settings, permission rationale/denial/settings, algorithm reset/chronological/personalization-pause, AI-assisted local tools with labels, data export JSON, network/data-saver/adaptive quality, EXIF-privacy note, notification channels/background job list. See TECHNICAL_CHECKLIST.md (36-item tracker). No admin, no fake data, no simulated calls, E2EE not claimed.

## LiveKit RTC
LiveKit Android/Web SDK path, secure JWT token endpoint, PiP/timer/reconnection/history/missed/host-cohost/moderation/adaptive-simulcast docs + backend example. Working fallback Jitsi jotokkhon LiveKit server/token configure na hoy.

## V9 Upload Studio + Ultra Navigation
User-supplied liquid-glass Upload Studio and full ultra navigation (header, dock with labels/create orb, drawer, settings) integrated same design in web + Android approximation, wired to real upload/navigation functions. Name VideoGram, domain murshidsk.me, no admin.
