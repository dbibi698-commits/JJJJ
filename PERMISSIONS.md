# VideoGram Permissions Audit

| Permission | Keno lagbe | Runtime request |
|---|---|---|
| INTERNET | Firebase sync, GitHub upload, Jitsi call/live, remote video | Install-time |
| ACCESS_NETWORK_STATE | Offline banner, buffering atkate network check | Install-time |
| CAMERA | Video call, live, story/reel record | Call/live age request |
| RECORD_AUDIO | Audio/video call, live, voice note | Call/live age request |
| MODIFY_AUDIO_SETTINGS | Call e speaker/earpiece audio route | Install-time |
| READ_MEDIA_VIDEO / READ_MEDIA_IMAGES | Gallery theke video/photo post, story, reel | Android 13+ runtime |
| READ_EXTERNAL_STORAGE (maxSdk 32) | Purono Android e gallery | Legacy |
| POST_NOTIFICATIONS | Like/comment/call notification | Android 13+ runtime |
| FOREGROUND_SERVICE + FOREGROUND_SERVICE_MEDIA_PROJECTION | Screen sharing cholakalin service | Screen share permission flow |
| WAKE_LOCK | Call/live/video play e screen jaga rakha | Install-time |

**Neoya hoyni:** Bluetooth, Nearby, Contacts, Location, SMS, Call log, Biometric, Background location — karon feature gulo egulo use kore na.
Location tag manual text, tai location permission nai.

Permission na dile: call/live camera-mic chara cholbe na, gallery picker system picker diye
tobuo kaj korte pare, notification dekhabe na. App crash korbe na, toast/banner dekhabe.

V7: rationale dialog, denial handling, app-settings shortcut, one-time/limited photo access via system picker, VIBRATE + foreground-service camera/mic/media-playback types. Opt-in only: contacts discovery/location/biometric if a future feature truly needs it.
