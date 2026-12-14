# ಭಾಷಾ ಸಂಚಯ · Bhasha Sanchaya

**A map of the world's languages, living and lost.** <!--stats-->8,243 languages, 8,030 of them on one map, and 14,863 dialects and varieties<!--/stats-->, with their families, history, scripts, speakers, recordings and official records, every fact linked to a citable source. Kannada first, in six interface languages, refreshed every night.

**Live:** https://bhasha.sanchaya.net

ಪರಿಕಲ್ಪನೆ ಮತ್ತು ಅಭಿವೃದ್ಧಿ: ಓಂಶಿವಪ್ರಕಾಶ್ · Conceived and developed by [Omshivaprakash](https://omshivaprakash.github.io)

## What you can do on the site

| Menu | What it shows |
|---|---|
| Map and list (home) | Every language as a dot, coloured by status, family or script, and dialects with a location of their own as diamonds (◇, can be hidden). Filter by continent, country, state, family, status and script. Search by language or dialect name (suggestions show both, with each dialect's language) or ask a plain question ("extinct languages of Karnataka"). The list loads as you scroll. |
| Time travel (bottom bar) | Slide from 1500 to today and watch languages enter the written record and fall silent. |
| ಭಾರತ · India | India's 486 mapped languages; Census of India speaker counts for the 22 scheduled languages, 1971–2011, as a chart and as circles on the map; endangered India by state; the Brahmi script tree; India tours. |
| ಸ್ವಾರಸ್ಯ · Fun facts | Cited records (oldest writing, most speakers, designed scripts…) and facts worked out from the data (country with the most languages, largest family…). |
| ಮೂಲ · Origins | Families branching across the map, and competing homeland theories (Indo-European, Austronesian, Bantu, Dravidian, Dene-Yeniseian) drawn side by side. |
| ಕಥೆಗಳು · Stories | Guided tours, told in Kannada and English: the Constitution and languages, where language families meet, from Brahmi to today's scripts, the journey of Kannada, the Andaman Islands, the first written languages, dormant languages. |
| ಹೊಸತು · Findings | What changed in each nightly refresh, also as an RSS feed (`feed.xml`). |
| ಆಧಾರ · Sources | Where every piece of data comes from, how to cite, licences. |
| ಭಾಷೆ · Language | Interface in Kannada, Hindi, English, Tamil, Telugu or Malayalam. |
| ಬಣ್ಣ · Themes | Six colour themes, including dark and high contrast. |

Each **language card** shows: name in its own script; status with the reference it rests on; line of descent and a collapsible family tree; a branch layer on the map; older and newer stages (Old Kannada → Kannada); speakers today and over time; official status (Unicode CLDR, Indian Constitution, classical status, state languages); finders for gazettes, census reports, Constituent Assembly debates and books; scripts; sounds (phoneme inventories from PHOIBLE, grouped as in an IPA chart); grammar features from WALS and Grambank (word order, adpositions, case, gender, tone and the full lists); recordings from Lingua Libre; the oldest description on record; a Wikipedia summary; share and cite buttons. Every fact on the card has a stable id, a permalink and a ❝ Cite button (text, BibTeX, RIS, CSL-JSON); see [Record ids and citation](docs/DATA.md#record-ids-and-citation).

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): files, how the page is built, how the map and panels work.
- [docs/DATA.md](docs/DATA.md): every data source, the nightly refresh, the fields in each JSON file, curated data and how far to trust it.
- [docs/SOURCES.md](docs/SOURCES.md): the source register: every source in use or still to add, for India and the world, with the version used, the newest release seen and when it was last checked.
- [docs/TRANSLATING.md](docs/TRANSLATING.md): interface languages and how to add one.
- [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md): stories, curated data, tests, style rules, commit rules.
- [docs/DEPLOY.md](docs/DEPLOY.md): GitHub Pages, the domain, Cloudflare, the service worker.
- [CHANGELOG.md](CHANGELOG.md): what changed and when.

## Quick start

```sh
python3 -m http.server 8000          # then open http://localhost:8000
node test/langs.test.mjs             # tests (no dependencies)
git clone --depth 1 https://github.com/glottolog/glottolog-cldf
node scripts/refresh.mjs glottolog-cldf   # rebuild the data (needs internet for Wikidata and Commons)
```

No build step and no npm packages: plain HTML, CSS and ES modules, with d3 and topojson-client vendored in `vendor/`.

## Licence and citation

Data, stories and text: [CC BY-SA 4.0](LICENSE-DATA.md). Code: [MIT](LICENSE). Reuse must credit:

> [Omshivaprakash](https://omshivaprakash.github.io). *Bhasha Sanchaya (ಭಾಷಾ ಸಂಚಯ): world language map.* [ಸಂಚಯ (Sanchaya)](https://sanchaya.org), 2026. https://bhasha.sanchaya.net

GitHub's "Cite this repository" button uses [CITATION.cff](CITATION.cff). Upstream sources keep their own licences: Glottolog (CC BY 4.0), Wikidata (CC0), Wikipedia (CC BY-SA), Unicode CLDR (Unicode License), Natural Earth (public domain), Lingua Libre / Wikimedia Commons (per file), PHOIBLE (CC BY-SA 3.0), WALS and Grambank (CC BY 4.0).

© [ಸಂಚಯ](https://sanchaya.org) ಮತ್ತು [ಸಂಚಿ ಫೌಂಡೇಶನ್](https://sanchifoundation.org)
