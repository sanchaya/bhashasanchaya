# ಭಾಷಾ ಸಂಚಯ · Bhasha Sanchaya

A map of the world's languages, living and lost: about 8,000 languages from [Glottolog](https://glottolog.org), coloured by endangerment status or by family, each with its line of descent, the oldest description on record, and citable links to Glottolog, Wikidata, Wikipedia (English and Kannada) and Archive.org. Static site for GitHub Pages; no backend.

**What is shown, and how far to trust it**
- Every Glottolog languoid of level *language* with a location, except Glottolog's bookkeeping and unattested placeholders. The point is Glottolog's location for the language, not a boundary or a homeland.
- *Line of descent* is Glottolog's genealogical classification. Homeland theories are debated and are not drawn.
- *Living or lost* is Glottolog's Agglomerated Endangerment Status (UNESCO, Ethnologue, ElCat combined), linked to the reference it rests on. *Extinct* includes dormant languages.
- *Oldest description* is the earliest work in Glottolog's "descriptive status over time" for that language. It is a lower bound for when the language was written about, and sometimes a misattributed reference: report those.

**How it stays up to date:** `.github/workflows/refresh.yml` runs every night at 02:30 IST. It clones the latest Glottolog CLDF release, runs `scripts/refresh.mjs`, which rebuilds `languages.json` (map) and `sources.json` (citations), and links each language to its Wikidata item and Wikipedia articles through Wikidata's Glottolog code (P1394). Everything that changed since the last run (new languages, status changes, older sources, new Wikipedia articles) is prepended to `changes.json`, shown on the site as *New findings*. If Wikidata is unreachable, yesterday's links are kept.

**Suggest a finding:** the site links to an issue form that asks for a citable source. A maintainer checks it; corrections to the underlying data go upstream to Glottolog or Wikidata, so the nightly refresh picks them up.

Run locally: `python3 -m http.server` and open http://localhost:8000. Test: `node test/langs.test.mjs`. Rebuild data: `git clone --depth 1 https://github.com/glottolog/glottolog-cldf && node scripts/refresh.mjs glottolog-cldf`.

Data: Glottolog (CC BY 4.0), Wikidata (CC0), Wikipedia (CC BY-SA). World outline: Natural Earth via world-atlas.

ಪರಿಕಲ್ಪನೆ ಮತ್ತು ಅಭಿವೃದ್ಧಿ: ಓಂಶಿವಪ್ರಕಾಶ್ · Conceived and developed by [Omshivaprakash](https://omshivaprakash.github.io)

## Licence and citation

Data, stories and text: [CC BY-SA 4.0](LICENSE-DATA.md). Code: [MIT](LICENSE). Reuse must credit:

> [Omshivaprakash](https://omshivaprakash.github.io). *Bhasha Sanchaya (ಭಾಷಾ ಸಂಚಯ): world language map.* [ಸಂಚಯ (Sanchaya)](https://sanchaya.org), 2026. https://bhasha.sanchaya.net

© [ಸಂಚಯ](https://sanchaya.org) ಮತ್ತು [ಸಂಚಿ ಫೌಂಡೇಶನ್](https://sanchifoundation.org)
