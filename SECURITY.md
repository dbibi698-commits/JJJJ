# Security — VideoGram V7
TLS only (cleartext off), secure token storage plan, session expiry 7 days, password hashing/Firebase Auth, input validation, output escaping on web, file type/size validation, abuse/report/block, rate-limit plan, App Check + rules deployment backend steps.
E2EE: NOT properly implemented, so VideoGram does not claim E2EE. No admin panel/login. Never share password/OTP/token/card in chat.

Backend: rate limiting, App Check/Play Integrity plan, short-lived JWT. See ANTI_REVERSE_ENGINEERING.md — reverse engineering impossible na, exposure minimize kora hoy.
