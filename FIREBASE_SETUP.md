# Firebase Sync Setup — GitHub Video + Firebase Link

## Flow
1. User video select kore
2. Video GitHub repo te upload hoy (`GitHubStorage.kt`)
3. GitHub video link Firebase Realtime Database e jay (`FirebaseSync.kt`)
4. Sob user er app 4 second por por Firebase theke notun link sync kore
5. Feed / Reels e video show kore, sound shoho play, pause, stop hobe

## Firebase setup
1. https://console.firebase.google.com e jao
2. Notun project banao: VideoGram
3. Build > Realtime Database > Create database
4. Location select kore Start in test mode dao (test er jonno)
5. Database URL copy koro, jemon:
   `https://videogram-12345-default-rtdb.firebaseio.com`
6. App er `FirebaseSync.kt` file e `DATABASE_URL` e oi URL boshao

## Test rules
Realtime Database > Rules:
```json
{
  "rules": {
    "videos": {
      ".read": true,
      ".write": true
    }
  }
}
```
Warning: Eta public test rules. Real public app er jonno Firebase Auth + proper rules lagbe.

## GitHub token
Video GitHub e upload er jonno `GitHubStorage.kt` te token bosate hobe.
Token karo sathe share koro na.
