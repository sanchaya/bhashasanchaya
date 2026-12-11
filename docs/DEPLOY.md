# Deploying

- **Hosting:** GitHub Pages from the `main` branch, root folder. Every push to `main` publishes within a minute or two.
- **Domain:** `CNAME` holds `bhasha.sanchaya.net`. DNS for sanchaya.net points the subdomain at GitHub Pages.
- **Cloudflare:** sanchaya.net is served through Cloudflare. Its Rocket Loader delays scripts and left the page stuck on "Loading". Every `<script>` tag therefore carries `data-cfasync="false"`, and `app.js` waits up to 15 seconds for d3 and topojson before starting. Keep both.
- **Service worker:** `sw.js` caches the app shell for offline use. It only registers on `*.sanchaya.net` and `*.github.io`. After changing `app.js` or `style.css`, bump the `?v=` numbers (in `index.html` and `sw.js`) and the `CACHE` name in `sw.js`.
- **Nightly data:** see [DATA.md](DATA.md). The workflow needs `contents: write` permission to commit; it can also be run by hand from the Actions tab.
- **Share preview:** `img/og.png` (1200×630) and the Open Graph tags in `index.html`.
