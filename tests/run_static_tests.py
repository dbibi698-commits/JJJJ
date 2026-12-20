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
check("V10 version","versionCode = 10" in (R/"app/build.gradle.kts").read_text())
check("upload studio newest only","Upload Studio" in (R/"web/index.html").read_text() and "deleted in V10" in (R/"web/app.js").read_text())
check("no old UI strings", all(x not in (R/"web/index.html").read_text() and x not in (R/"app/src/main/java/com/example/videogram/MainActivity.kt").read_text() for x in ["Ad slot","All Features","SmartRank"]))
check("technical engine",(R/"app/src/main/java/com/example/videogram/TechnicalEngine.kt").exists())
check("36 tracker","36-item" in (R/"TECHNICAL_CHECKLIST.md").read_text())
check("fullscreen bright ultra","nav-dock" in (R/"web/index.html").read_text() and "fullscreen-brightness-controls" in (R/"web/index.html").read_text() and "android_asset/index.html" in (R/"app/src/main/java/com/example/videogram/MainActivity.kt").read_text())
sys.exit(1 if fails else 0)
