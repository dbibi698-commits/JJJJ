# murshidsk.me Domain Setup

Website GitHub Pages diye publish hobe, custom domain **murshidsk.me**.

## Age ja lagbe
`murshidsk.me` already tomar Namecheap account e Active ache
(expiry 11 Dec 2027, auto-renew OFF). Domain delete koro na.
DNS change registrar ei korte hobe, code diye hobe na; ekhono DNS change kora hoyni.

## DNS records (registrar e bosao)
Apex `murshidsk.me` er jonno 4 ta A record:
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
3. Custom domain: `murshidsk.me` (web/CNAME file eo ache)
4. DNS verify hole **Enforce HTTPS** on koro
5. Website: https://murshidsk.me (backup: https://dbibi698-commits.github.io/JJJJ/)

APK GitHub Actions artifact / release theke download hobe; website e APK download section ache.


## Domain choice
- Canonical domain: `murshidsk.me` (already registered, user-er siddhanto).
- `videogramapp.me` free student claim hoyni (free .me benefit agei use hoyeche),
  tai code e ar videogramapp.me use hobe na.
- GitHub Pages DNS record: apex A records upore, www CNAME dbibi698-commits.github.io.


## Domain expiry plan
- `murshidsk.me` expiry **11 Dec 2027**, **auto-renew OFF** ache; OFF-i rakho.
- Expiry er age calendar reminder dao.
- Renew na korle taka na diye Firebase Hosting e move koro:
  project `instagram-copy-a58f0`, default `web.app` domain console e confirm koro.
- `firebase.json` diye `web/` folder Firebase Hosting e deploy backup rakho.
- Switch korle canonical URL, Search Console, AdSense, sitemap update koro, purono domain theke redirect plan rakho.
- Alternative domain hisebe `videogram.live` rakha jete pare, ekhono kena hoyni.
