# videogram.me Domain Setup

Website GitHub Pages diye publish hobe, custom domain **videogram.me**.

## Age ja lagbe
Domain ta tomar nijer registrar account e registered thakte hobe
(jemon GitHub Student Pack diye Namecheap theke .me domain).
DNS change registrar ei korte hobe, code diye hobe na.

## DNS records (registrar e bosao)
Apex `videogram.me` er jonno 4 ta A record:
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
3. Custom domain: `videogram.me` (web/CNAME file eo ache)
4. DNS verify hole **Enforce HTTPS** on koro
5. Website: https://videogram.me (backup: https://dbibi698-commits.github.io/JJJJ/)

APK GitHub Actions artifact / release theke download hobe; website e APK download section ache.


## Domain options
- `videogram.me` — GitHub Student Pack diye free hote pare.
- `videogram.in` — registrar theke kinte hobe.
- `videogram.com.in` — registrar theke kinte hobe.
Availability registrar ei check korte hobe, code theke bola jabe na.
Ekta canonical domain becho (ekhon videogram.me), baki gulo sei domain e redirect koro.
Sob domain er DNS GitHub Pages record ek-i: apex A records upore, www CNAME dbibi698-commits.github.io.
