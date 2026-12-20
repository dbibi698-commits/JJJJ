# WebRTC / Call / Live Features

Jitsi Meet room er bhitore beshirbhag in-call feature pawa jay.
Android app entry point, permission ar link sync dey.

## Audio call
Mute/unmute, speaker/earpiece, hold, DTMF keypad (placeholder), call timer,
reconnect, end call, invite link.

## Video call
Camera on/off, front/back switch, mute, speaker, PiP, fullscreen, chat,
raise hand, reactions, participant list, invite link, recording note
(recording server/Jitsi config lagte pare), virtual background note.

## Screen share
Start/stop, whole screen/app share note, audio share note, presenter view.
Android MediaProjection permission flow app e ache, Jitsi room eo screen share ache.

## Live streaming
Go live, viewer count, live comments, likes/hearts, moderator, end live,
save/share replay, request to join, co-host up to 4 (Jitsi), pin comment,
Q&A sticker, comment controls, block/report/remove viewer, badges/gifts placeholder,
product tags placeholder, fundraiser placeholder, schedule live, follower notification,
filters/effects placeholder, camera switch/mute.

## Permissions kokhon lagbe
| Permission | Kokhon |
|---|---|
| CAMERA | Video call/live/story record |
| RECORD_AUDIO | Audio/video call, live, voice note |
| MODIFY_AUDIO_SETTINGS | Speaker/earpiece route |
| POST_NOTIFICATIONS | Call/live/message notification |
| FOREGROUND_SERVICE + MEDIA_PROJECTION | Screen share |
| INTERNET / ACCESS_NETWORK_STATE | Call/live/sync, offline check |
| WAKE_LOCK | Call/live e screen jaga |
| BLUETOOTH_CONNECT | Bluetooth headset use korle (Android 12+) |
