# Contributing

## Suggest a finding or correction

Use the site's "Suggest a source or correction" link (a GitHub issue form). Every suggestion needs a citable source. Corrections to languages, families or status belong upstream in Glottolog or Wikidata, so the nightly refresh picks them up.

## Add words or a text

Where a card says no basic word list or sample text is recorded, speakers can add one with the site's "Add words or a text" link (a GitHub issue form), or get in touch through [sanchaya.org](https://sanchaya.org). Sanchaya adds what comes in to `data/words.json`, credited to the person who gave it.

## Edit curated data

Stories, migrations, stages, dialects and Indian records are JSON files described in [DATA.md](DATA.md). Rules:

- Every step or entry cites a source with a working `https://` link.
- Story steps carry English (`text`) and Kannada (`kn`). Have Kannada read by a native speaker.
- A dialect entry in `data/dialects.json` sits under the language its source places it in. Where another source counts it as a separate language, set `sep` to that language's Glottolog code and say so in `note`.
- Say "oldest known" or "usually dated", not "first ever", unless the source says so. Show debated theories side by side.
- Run `node test/langs.test.mjs`: it checks every story points at a mapped language or a valid pin, is cited and has Kannada text; every migration and stage is valid; the Eighth Schedule still has 22 languages; Census mother tongues add up to their totals; every curated dialect is cited and sits under a mapped language.

## Keep the source register current

[SOURCES.md](SOURCES.md) lists every source, in use or still to add. When you check a source or add one, edit `data/register.json` (`version`, `latest`, `checked`), run `node scripts/register.mjs` to rewrite the page, then `node test/register.test.mjs`. The weekly source check opens a `source-updates` issue when a source has a release the register doesn't know; work through it the same way.

## Code style

- No build step, no npm dependencies. Vendor any library in `vendor/`.
- Kannada first in the interface; add new phrases to `i18n.js`.
- Line icons as inline SVG. No emoji in the interface.
- Every script tag carries `data-cfasync="false"` (see [DEPLOY.md](DEPLOY.md)).
- When changing `app.js` or `style.css`, bump the `?v=` query in `index.html` and `sw.js` and the cache name in `sw.js`, so returning visitors get the new files.
- Update the docs and `CHANGELOG.md` with every change.

## Commits

Commits are authored as Omshivaprakash (`Om <115216+omshivaprakash@users.noreply.github.com>`). Do not add co-author or tool-attribution trailers.
