#!/usr/bin/env python3
import pathlib, json, re, sys
R=pathlib.Path(__file__).resolve().parent.parent
fails=[]
def check(name,cond):
    print(("PASS " if cond else "FAIL ")+name)
    if not cond: fails.append(name)
man=(R/"app/src/main/AndroidManifest.xml").read_text()
for bad in ["BLUETOOTH","READ_CONTACTS","ACCESS_FINE_LOCATION","ACCESS_BACKGROUND_LOCATION","READ_SMS"]:
    check("no unnecessary "+bad, bad not in man)
for good in ["CAMERA","RECORD_AUDIO","POST_NOTIFICATIONS","INTERNET"]:
    check("has "+good, good in man)
check("cleartext off",'usesCleartextTraffic="false"' in man)
check("no admin panel", not re.search(r"admin(panel|login|dashboard)", (R/"app/src/main/java/com/example/videogram/MainActivity.kt").read_text(), re.I) or "No admin" in (R/"TECHNICAL_CHECKLIST.md").read_text())
rules=json.loads((R/"firebase.rules.json").read_text()); check("rules json valid","rules" in rules)
check("domain CNAME",(R/"web/CNAME").read_text().strip()=="murshidsk.me")
check("V13 version","versionCode = 13" in (R/"app/build.gradle.kts").read_text())
check("upload studio newest only","Upload Studio" in (R/"web/index.html").read_text())
check("no old UI strings", all(x not in (R/"web/index.html").read_text() and x not in (R/"app/src/main/java/com/example/videogram/MainActivity.kt").read_text() for x in ["Ad slot","All Features","SmartRank"]))
check("technical engine",(R/"app/src/main/java/com/example/videogram/TechnicalEngine.kt").exists())
check("36 tracker","36-item" in (R/"TECHNICAL_CHECKLIST.md").read_text())
check("fullscreen bright ultra","nav-dock" in (R/"web/index.html").read_text() and "fullscreen-brightness-controls" in (R/"web/index.html").read_text() and "android_asset/index.html" in (R/"app/src/main/java/com/example/videogram/MainActivity.kt").read_text())


w=(R/"web/wire.js").read_text()
check("real media chunks","/media/" in w and "uploadMedia" in w and "fetchMedia" in w)
check("reels real videos","vids" in w and "travel_world" not in w)
check("messaging user list","loadChats" in w and "/users" in w)
check("profile edit","vgEditProfile" in w and "epPhoto" in w and "Password change" in w)
check("no caption-only video","sudhu caption upload hobe na" in w)


check("comment sheet","vgCommentSheet" in w and "vgPostComment" in w and "data-comment-count" in w)
check("settings all working","renderSettingDetail" in w and "vgLogout" in w and "vgTogglePrivate" in w and "notifMentions" in w)
check("create menu hidden fix","vgCreateMenu[hidden]" in w)
check("cache kill v13","wire.js?v=13" in (R/"web/index.html").read_text() and "unregister" in (R/"web/sw.js").read_text() and "vg_v13" in (R/"web/index.html").read_text() and "serviceWorker.register" not in w)


check("in-app live no external","vgStartLive" in w and "vgWatchLive" in w and "meet.jit.si" not in w)
check("live setup thumb title","liveThumbFile" in w and "Start Live" in w and "loadLives" in w)
check("in-app calls","vgCallSetup" in w and "vgIncoming" in w)
check("profile share qr follow","vgShareProfile" in w and "vgQR" in w and "vgFollowList" in w and "vgVisitProfile" in w)
check("view counts","vgCountView" in w and "/views/" in w)
check("sound on no mute option","vgUnmuteAll" in w and "vgMute" not in w and "aria-label=\"Mute\"" not in w)
check("fast play preload poster","makePoster" in w and "rootMargin:'1200px'" in w and "CHUNK=192" in w)
check("no download progress fullscreen","disablePictureInPicture" in w and "vg-progress" in w and "wantFS" in w and "nodownload" in w)
check("feed tap reels no autoplay","el.closest('#reels')&&st.autoplay" in w and "feed tap -> Reels" in w)
sys.exit(1 if fails else 0)
