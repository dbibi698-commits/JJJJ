# Ads + Earning Setup

## Android — Google AdMob
- App e AdMob SDK ache, ekhon Google **TEST** ad unit cholche.
- Placement: Feed banner proti 5 post por, Explore banner, Profile banner,
  upload success er por interstitial (3 minute frequency cap), Reels interstitial plan proti 10 reel.
- Real earning: admob.google.com e account > app banao > banner + interstitial ad unit banao.
- `Ads.kt` te BANNER/INTERSTITIAL ID bosao, AndroidManifest e APPLICATION_ID bosao.
- `web/app-ads.txt` te publisher ID bosao.
- Nijer ad e nije click koro na — invalid traffic hole account bondho hote pare.
- Payment threshold AdMob account e dekha jabe (sadharonoto $100).

## Website — AdSense + Adsterra
- Slot ache: header, in-feed (plan proti 6 post), sidebar, footer, reels side.
- AdSense: adsense.google.com e videogram.me add koro, approval er por code `web/index.html` ad slot e bosao, `web/ads.txt` te publisher ID dao.
- Adsterra: publisher signup > website add > banner/native code nao > ad slot e bosao.
- Popunder default off rakha hoyeche (kharap UX/policy risk).
- True video pre-roll/in-stream ad er jonno AdMob IMA / AdSense for video partner setup lagbe; ekhon banner/interstitial/native slot.

## Policy
Privacy policy page ache (`web/privacy.html`). Original content, real traffic lagbe.
Self-click, bot traffic, onner content diye earning hobe na.
