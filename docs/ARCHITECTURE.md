# Architecture

A static site: GitHub Pages serves the files as they are. There is no server, database or build step. A nightly GitHub Action rebuilds the data files and commits them.

## Files

| File | Role |
|---|---|
| `index.html` | Page shell: header and icon menu, map canvas, search (with the `#sugg` suggestions list) and filters, zoom and globe buttons, time bar, side panel (`#panel` with `#pbody` and the pinned footer `#pfoot`), and the About template. Share-preview (Open Graph) tags point at `img/og.png`. |
| `style.css` | All styles. Sanchaya colours as CSS variables using `light-dark()`; themes via `html[data-theme=…]`; the panel becomes a bottom sheet below 760 px. |
| `app.js` | The application (ES module). See below. |
| `langs.js` | Pure helpers shared by the app and the tests: status labels and colours, filters, URLs, citation text, plain-language query parser, family tree builder. |
| `cite.js` | Pure helpers shared by the app, the refresh and the tests: stable record ids, permalinks, what an id points to (`record()`), citations in four formats (`cite()`), release names. See [DATA.md](DATA.md#record-ids-and-citation). |
| `words.js` | Basic words and sample text on a card: loads `words/meta.json` and the card's shard when the card opens, renders the list picker, table and text, and the invitation to add words with Sanchaya where nothing is recorded. |
| `sharecard.js` | Share and print: `facts(l, ctx)` gathers what a card says about a language from the loaded files; `drawCard()` paints the share picture on a canvas in three sizes (wide 1200×630, square 1080×1080, story 1080×1920), adding blocks top down while they fit; `sheetHtml()` builds the A4 print sheet. Fonts for scripts the page doesn't load come from Google Fonts with only the letters needed (`fontsCss`). Pure apart from the canvas it is given, so the tests can draw on a stand-in. |
| `i18n.js` | Interface translations and `translate()` (see [TRANSLATING.md](TRANSLATING.md)). |
| `sw.js` | Service worker for offline use and install. Registered only on `*.sanchaya.net` and `*.github.io`. |
| `manifest.webmanifest` | Installable app (PWA) settings. |
| `vendor/` | d3 7.9, topojson-client 3.1 and qrcode-generator 1.4.4 (MIT, for the QR code on share pictures and sheets), vendored so the site never depends on a CDN. |
| `world.json` | World outline (Natural Earth via world-atlas, TopoJSON). |
| `languages.json`, `sources.json`, `changes.json`, `feed.xml`, `stages.json`, `dialects.json`, `typology.json`, `sounds.json`, `grammar.json` | Generated nightly. See [DATA.md](DATA.md). |
| `stories.json`, `migrations.json`, `data/*.json` | Curated, cited, edited by hand. |
| `scripts/refresh.mjs` | The nightly data build. |
| `scripts/typology.mjs` | Sounds and grammar: PHOIBLE, WALS and Grambank joined by Glottolog code. |
| `scripts/words.mjs` | The weekly words and texts build (`words/`). |
| `scripts/release.mjs` | Names the data release after either build: moves it when any cited file changed, so the `data-<release>` tag holds every cited value. |
| `scripts/stats.mjs` | Writes every total that isn't computed in the page from the data: the link-preview tags in `index.html`, the README's opening line, and `img/og.png`. Fonts for the picture (Noto Sans, JetBrains Mono, cut to Latin letters) and the title already drawn as a path are in `scripts/og/`. |
| `test/langs.test.mjs` | Tests for helpers, the refresh pipeline and every curated file; runs `test/words.test.mjs` for the words build, `data/concepts.json`, `data/words.json` and `words/`, and `test/share.test.mjs` for the share pictures and print sheets (drawn on a stand-in canvas). |

## How `app.js` is organised

1. **Start-up.** Waits for d3 and topojson (they load as classic scripts), reads the saved interface language and theme, loads `world.json` and `languages.json`, then the rest in the background (sources, stories, migrations, stages, census, dialects, findings, and `typology.json`, which says which languages have sounds or grammar). `sounds.json` and `grammar.json` load the first time a card that has them opens (`ensureTyp()`).
2. **State and filtering.** `state` holds the filters (status set, family, continent, country, state, script, year). `matches()` decides if a language is shown; `apply()` recomputes, recolours (`paint()` gives colours to the biggest families or scripts *among the languages shown*) and redraws.
3. **Map.** One `<canvas>`, drawn with d3-geo: Equal Earth (flat, zoomable) or orthographic (globe). `draw()` paints sea, land, borders, then dots (extinct languages as rings), dialect diamonds (`dpts`: dialects with their own `la`/`lo`, toggled by `#dpts`), census bubbles, overlay lines and labels. CSS colours are resolved through a hidden probe element because canvas can't read `light-dark()`.
4. **Overlays.** `play(o)` animates line overlays: `descent()` (a family branching from its point to its branches to its languages, optionally coloured by main branch), `routes()` (migration theories), story pins.
5. **Panel views.** `show(name, title, html)` renders into `#pbody` and keeps a back stack. Views: list, search results, filters, language card, family tree, stories and story steps, India, fun facts, origins and migrations, findings, about, themes, language. `open(name)` routes the menu.
6. **Search.** `index` holds every language name, native name and ISO code, and once `dialects.json` loads every dialect name and other name, keyed by `nk()` (lower case, no spaces or punctuation, so "Are Bhashe" finds Arebhashe). `findNames(q)` ranks exact, then starts-with, then contains, languages before dialects. Typing fills `#sugg` with the top 10; Enter on an exact language or dialect opens it, a plain question goes to `parseQuery()`, and anything else opens the `search` view with Languages and Dialects sections. A dialect opens its language's card with that dialect highlighted.
7. **Citations.** Facts on the card carry `data-rid` and a `data-cite` button; `citeBox(id)` opens a `<dialog>` with the citation in text, BibTeX, RIS and CSL-JSON. A hash like `#nucl1305/dialect/kund1259` opens the language and highlights that fact once its file has loaded.
8. **Loading.** Until a file arrives, its place shows `loading(msg, small)`: a "hello" and the language's name, in its own script, that `spin()` turns through 22 languages every 1.2 s (drawn from data attributes by CSS, so the interface translator leaves them alone), and in the big version a fact from the stories (`FUN`). The timer stops by itself once no loader is on the page; motion is dropped for people who ask for reduced motion. `index.html` carries the first loader so the panel is never blank before `app.js` runs.
9. **Share and print.** The Share button on a card opens `openShare(l)`: a dialog with the picture in three sizes, made in the browser from `sharecard.js` once the card's words, sounds and grammar, the fonts and `vendor/qrcode.js` have loaded. Share image uses the phone's share sheet when it takes files, and downloads the PNG otherwise. Print sheet opens `printSheet()`, an overlay with the A4 sheet; while it is open, print CSS hides everything else. Every picture and sheet names its sources, credits the author and licence, and links back with a QR code; UDHR Article 1 is quoted with credit and kept out of the CC BY-SA licence.
10. **Interface language.** When the language isn't Kannada, a `MutationObserver` passes every new text node through `translate()`. Changing language reloads the page.

## Mobile

Below 760 px the panel is a bottom sheet with three sizes (peek, half, full; tap the handle). The menu shows icons only. The credit, licence and install button stay pinned at the panel's foot.
