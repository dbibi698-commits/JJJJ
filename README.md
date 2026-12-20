# VideoGram V2 — Instagram moto All-in-One

Kotlin + Gradle Android app.

## Google search kore pawa main feature gulo add kora hoyeche
Login/Sign up, Feed, Reels, Stories, Highlights, Live, Explore/Search,
Hashtags, Follow, Like, Comment, Share, Repost, Save, DM chat, Notes,
Broadcast channel, Notifications, Profile/Bio, Edit profile, Private account,
Close Friends, Archive, Insights, Shop, Location tag, People tag, Logout.

## Real-time note
App er bhitore like/comment/chat/notification sathe sathe update hobe (local real-time demo).
Kintu onno real user der sathe real-time chat/feed/live er jonno backend lagbe:
Firebase (Auth + Firestore + Storage + FCM) ba nijer server + WebSocket/WebRTC.
Server URL `UploadRepository.kt` te bosale video multipart upload hobe.

## Run
1. Zip unzip koro
2. Android Studio te VideoGram folder Open koro
3. Gradle Sync
4. Run


## V3: GitHub Video Store
`GITHUB_VIDEO_STORE_SETUP.md` dekho. `GitHubStorage.kt` te OWNER/REPO/TOKEN bosale video GitHub repo te upload hobe.


## V4: Firebase Sync
GitHub e video upload, link Firebase Realtime Database diye sob user er kache sync. `FIREBASE_SETUP.md` dekho.



## V6: Ultra Features + SmartRank + VideoGram Control Center

VideoGram branding, domain `murshidsk.me`, no admin panel, no fake seed engagement. See `FEATURE_CHECKLIST.md` for real/local/Firebase/Jitsi vs backend-needed status.

## V5: All Features + Algorithm + Icons + APK

### Algorithm (Algorithm.kt)
Instagram-er moto alada ranking system:
- **Feed**: following/closeness + interest topics + likes/comments/shares/saves + recency
- **Reels**: watch time + shares/sends + saves + interest + popularity
- **Explore**: discovery (notun author boost) + interest + popularity
- **Stories**: Close Friends age, tarpor following, chat history
- **Search/Suggested users**: naam match + following + common interest
- **🧭 Your Algorithm**: travel/music/food/comedy/sports/tech/fashion/nature/dance/gaming topic becho, ranking bodle jabe (SharedPreferences e save thake)

### Icons
🏠 Home • 🔍 Explore • 🎬 Reels • ➕ Upload/Create • 👤 Profile •
🔔 Notifications • 💬 Messages • ❤️ Like • 💬 Comment • ↗️ Share •
🔁 Repost • 🔖 Save • 🔴 Live • 🛍️ Shop • ⚙️ Settings • ⋮ Post options

### Feature UI (local/demo actions)
Carousel, Collab post, Trial Reel, Remix, Templates, Filters, Music,
Stickers, Poll/Question story stickers, Scheduling, Boost,
Professional dashboard/Insights, Quiet mode, Dark mode, Mute/Block/Report,
Archive, Close Friends, Broadcast channel, Notes, Instants,
Product tags/Shop, Location/People tags, Captions/Subtitles toggle.

### APK build
- Local: JDK 17 + Android SDK 34, `./gradlew assembleDebug`
- APK: `app/build/outputs/apk/debug/app-debug.apk`
- GitHub Actions: `.github/workflows/build-apk.yml` — push holei debug APK artifact banbe.

### Limitations
- Firebase `DATABASE_URL` ar GitHub `TOKEN` placeholder thakle real sync/upload hobe na; setup file gulo dekho.
- Eta real Instagram backend na — local/demo feature + GitHub video store + Firebase link sync architecture.


### Firebase (V5)
Project: Instagram copy (`instagram-copy-a58f0`), free Spark plan. Realtime Database test mode e ache; test-mode rules expire hobe **2027-01-19** — tar age proper Firebase Auth + rules bosate hobe. Database URL app e bosano ache.


### Website / Browser publish
- `web/` folder e PWA website ache: login/register, feed, reels, explore, upload, profile/settings, dark mode, logout/delete, Jitsi call/live/screen-share, Firebase sync, offline cache.
- GitHub Pages workflow: `.github/workflows/pages.yml`
- Expected URL: https://dbibi698-commits.github.io/JJJJ/
- Prothombar deploy na hole repo Settings > Pages > Source = GitHub Actions select korte hote pare.

### Offline
Cached feed, local video play, draft queue offline cholbe. Notun sync/GitHub upload/Firebase/Jitsi call er jonno internet lagbe. Offline banner + retry ache, endless buffering na.

### Docs
- `FEATURE_CHECKLIST.md` — prottek feature, button kothay, status.
- `PERMISSIONS.md` — permission audit.


### Auth / OTP / Email branding
- Login/register/OTP screen e 📸 VideoGram naam/logo ache.
- OTP UI 6-digit, resend timer note, 10 minute expiry note.
- Firebase Auth default email Firebase/project sender theke ashe ebong email-link flow holo link, custom 6-digit code na.
- True 6-digit email OTP + logo shoho branded email er jonno custom backend/SMTP lagbe; `OTP_API_URL` placeholder rakha ache.
- WhatsApp OTP native Firebase na; WhatsApp Business API/provider lagbe.
- Email template: Subject: `VideoGram login code` — Body: `Tomar VideoGram login code: {{code}}. Code 10 minute por expire hobe. Karo sathe share koro na.`
- Password local demo te SHA-256 hash kore rakha hoy, plain na. Real auth er jonno Firebase Auth Web API key bosao.

### Download policy
Download fully OFF. Save mane in-app Saved collection (metadata), device e video file save hobe na.
Web e `controlsList=nodownload` ache. Screen recording puropuri atk ano sombhob na.


### Domain + Auth quota
- Website custom domain: **murshidsk.me** (`web/CNAME`, `DOMAIN_SETUP.md` dekho).
- Firebase Auth: Email/Password, Email link, Phone enabled. Spark plan e phone SMS quota **10/day**; beshi lagle billing.
- Web API key ekhono bosano hoyni; bosale email/password, reset email real hobe.
