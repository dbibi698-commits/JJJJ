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
