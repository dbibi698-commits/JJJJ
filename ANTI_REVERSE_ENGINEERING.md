# Anti-Reverse-Engineering — honest limits
Reverse engineering **impossible kora jay na** — APK/web code keu dekhte parbe. Exposure minimize kora hoy:
- Kono API secret/token/password APK ba web e nai; secret sudhu backend env e.
- Short-lived (10 min) room-scoped JWT, Firebase Auth verify + rate limit.
- R8 minify/obfuscation release build e on.
- TLS only, cleartext off, backup off.
- App Check / Play Integrity plan: backend e App Check token verify, Play Integrity verdict check.
- Server-side authorization: client ja bolbe tai biswas na, backend prottek request verify korbe.
Firebase web apiKey public config, secret na — security rules diye protect korte hobe.
