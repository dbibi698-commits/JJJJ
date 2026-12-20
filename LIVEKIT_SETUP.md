# LiveKit Real-Time Communication — VideoGram V8
Status: LiveKit Cloud free project **VideoGram** created. Client URL: `wss://videogram-xlswshh0.livekit.cloud`. Token backend deploy + API key/secret env setup baki. **LiveKit production tested bola hobe na** jotokkhon na server + token backend configure kore real call test hoy. Totodin working fallback: **Jitsi Meet WebRTC** (1:1/group/audio/video/live/screen-share).

## Architecture
Android/Web client -> Firebase Auth ID token -> secure backend JWT token endpoint -> LiveKit server (Cloud free tier first, pore self-host) -> room join.
- Client e kokhono LiveKit API secret rakha hobe na. Secret sudhu backend env e.
- Config placeholders: `LIVEKIT_URL=wss://videogram-xlswshh0.livekit.cloud`, `TOKEN_ENDPOINT=https://YOUR_BACKEND/v1/livekit/token`
- Android SDK path: `io.livekit:livekit-android` + Compose components; Web: `livekit-client` npm.
- Features: 1:1, group, audio-only, video, live host/co-host, screen share (consent), PiP, call timer, reconnection, adaptive bitrate/simulcast, speaker/camera/mic controls, network quality, moderation (mute/remove via backend room admin API), history/missed call sync Firebase `calls/` node e.
- FCM push call notification: backend theke FCM, client notification channel `calls`.
- Firestore: users/calls/liveRooms metadata; RTDB existing sync thakbe migration porjonto.
## Free-first / self-host
LiveKit Cloud free tier diye shuru, usage limit monitor koro (participant-minutes/bandwidth). Limit par hole self-host LiveKit server + TURN (coturn) — cost sudhu server. Jitsi fallback free thakbe.
## Token endpoint contract
POST /v1/livekit/token  Authorization: Bearer <Firebase ID token>
Body: {room, identity, role: participant|host|cohost, canPublish, canSubscribe}
Response: {token, url, expiresAt}  — short expiry, room-scoped, rate-limited, audit logged.

## Secret setup (user only)
LiveKit dashboard > project VideoGram > Settings/Keys theke API key + secret copy kore **sudhu backend server env** e bosao: `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `LIVEKIT_URL=wss://videogram-xlswshh0.livekit.cloud`. Secret kokhono APK/web/GitHub/chat e na.
