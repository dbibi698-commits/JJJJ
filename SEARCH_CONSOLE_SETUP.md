# Google Search Console + Indexing — videogramapp.me

1. search.google.com/search-console e jao, Google login koro.
2. Add property > **Domain** > `videogramapp.me`
3. DNS TXT record ta registrar (Namecheap) DNS e bosao, Verify koro.
   Alternative: URL-prefix property nile `web/index.html` er
   `google-site-verification` meta te code bosao.
4. Sitemaps > submit: `https://videogramapp.me/sitemap.xml`
5. URL Inspection > `https://videogramapp.me/` > Request indexing.
6. AdSense account er sathe site link koro.
7. `robots.txt`, `sitemap.xml`, canonical, Open Graph, JSON-LD ready ache.

## AdSense approval checklist
- [ ] Original content/video
- [ ] Privacy / About / Contact / Terms page (ready)
- [ ] Domain DNS + HTTPS chalu
- [ ] Search Console e index
- [ ] ads.txt e publisher ID
- [ ] Real traffic, self-click na
