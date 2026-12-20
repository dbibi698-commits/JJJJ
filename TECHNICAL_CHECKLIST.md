# VideoGram V7 — Technical Checklist (Sections 55–71)
Name: VideoGram • Domain: murshidsk.me • No admin panel/login • No fake data • No simulated calls • No dead buttons

## 36-item tracker
| # | Item | Status |
|---|---|---|
|1|All screens|Real local/Firebase/Jitsi entry|
|2|All icons|Real (emoji/icon buttons, original branding)|
|3|All navigation|Real bottom/top nav|
|4|All animations|Partial — themes/transitions, reduced-motion setting|
|5|All gestures|Partial — tap play/pause, swipe nav backend/UI|
|6|All themes|Real Liquid Glass/Crystal/Neon/Holographic + dark|
|7|Camera permission|Real runtime + rationale|
|8|Microphone permission|Real runtime + rationale|
|9|Media picker|Real system picker, limited access friendly|
|10|Notifications permission|Real runtime (Android 13+)|
|11|Location where needed|Opt-in only; manual tag default, no background location|
|12|Runtime permission handling|Real rationale/denial/settings shortcut|
|13|Feed ranking|Real SmartRank local|
|14|Reels ranking|Real watch/share/save signals|
|15|Explore ranking|Real discovery score|
|16|Search ranking|Real user/topic score|
|17|Personalization|Real interests + pause/reset/chronological|
|18|Feedback controls|Real not-interested/hidden topics/mute/block|
|19|Authentication|Firebase Auth REST + local; OTP provider backend-needed|
|20|Database|Firebase RTDB collections + rules file; publish rules in console|
|21|Storage|GitHub small video + Firebase link; secure backend needed for token|
|22|APIs|Contracts in BACKEND_API.md; REST/Firebase/Jitsi real entry|
|23|Real-time sync|Firebase RTDB polling/publish|
|24|Security rules|firebase.rules.json; console publish pending, test rules expire 2027-01-19|
|25|Messaging|Firebase + local; E2EE not claimed|
|26|Voice calls|Real Jitsi WebRTC|
|27|Video calls|Real Jitsi WebRTC|
|28|Group calls|Real Jitsi room|
|29|Push notifications|Permission + channels; FCM server backend-needed|
|30|Call reconnection|Jitsi handles; network quality depends on internet|
|31|Automated tests|Static/unit tests in tests/ + app/src/test|
|32|Performance tests|Static checks; device profiling backend/manual|
|33|Security tests|Static permission/rules/no-admin checks|
|34|Accessibility tests|Reduced motion, labels; manual TalkBack pending|
|35|Crash monitoring|Backend-needed (Crashlytics setup)|
|36|Release signing|Debug signed APK; release keystore user-owned|

Sections 55–71 detail: PERMISSIONS.md, BACKEND_API.md, DATABASE_ARCHITECTURE.md, SECURITY.md, ARCHITECTURE.md, RELEASE.md, WEBRTC_FEATURES.md.

LiveKit: SDK path, token contract, backend example, Jitsi fallback — LIVEKIT_SETUP.md. Production tested claim na server configure na hole.
