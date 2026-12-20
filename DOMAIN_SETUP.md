# videogramapp.me Domain Setup

Website GitHub Pages diye publish hobe, custom domain **videogramapp.me**.

## Age ja lagbe
Domain ta tomar nijer registrar account e registered thakte hobe
(jemon GitHub Student Pack diye Namecheap theke .me domain).
DNS change registrar ei korte hobe, code diye hobe na.

## DNS records (registrar e bosao)
Apex `videogramapp.me` er jonno 4 ta A record:
- 185.199.108.153
- 185.199.109.153
- 185.199.110.153
- 185.199.111.153

`www` er jonno CNAME:
- Host: `www`
- Value: `dbibi698-commits.github.io`

## GitHub Pages
1. Repo Settings > Pages
2. Source: GitHub Actions
3. Custom domain: `videogramapp.me` (web/CNAME file eo ache)
4. DNS verify hole **Enforce HTTPS** on koro
5. Website: https://videogramapp.me (backup: https://dbibi698-commits.github.io/JJJJ/)

APK GitHub Actions artifact / release theke download hobe; website e APK download section ache.


## Domain options
- `videogramapp.me` — GitHub Student Pack diye free hote pare.
- `videogram.in` — registrar theke kinte hobe.
- `videogram.com.in` — registrar theke kinte hobe.
Availability registrar ei check korte hobe, code theke bola jabe na.
Ekta canonical domain becho (ekhon videogramapp.me), baki gulo sei domain e redirect koro.
Sob domain er DNS GitHub Pages record ek-i: apex A records upore, www CNAME dbibi698-commits.github.io.


## Domain expiry plan
- Free student domain er **auto-renew OFF** rakho, na hole card theke taka katte pare.
- Expiry er age calendar reminder dao.
- Free year sesh hole taka na diye Firebase Hosting e move koro:
  project `instagram-copy-a58f0`, default `web.app` domain console e confirm koro.
- `firebase.json` diye `web/` folder Firebase Hosting e deploy backup rakho.
- Switch korle canonical URL, Search Console, AdSense, sitemap update koro, purono domain theke redirect plan rakho.
- Alternative domain hisebe `videogram.live` rakha jete pare, ekhono kena hoyni.
