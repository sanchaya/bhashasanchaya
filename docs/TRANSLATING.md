# Interface languages

The interface is written in **Kannada and English** ("ಕನ್ನಡ · English"). Hindi, Tamil, Telugu and Malayalam are first drafts and need review by native speakers. The aim is all 22 scheduled languages.

## How it works

- `i18n.js` holds `LANGS` (code and name) and `UI`: each Kannada phrase used in the interface mapped to `[English, Hindi, Tamil, Telugu, Malayalam]`.
- `translate(text, lang)` replaces known Kannada phrases (longest first). In English, the Kannada half of a "ಕನ್ನಡ · English" pair is dropped. In other languages, any Kannada half with no translation is dropped too, so the English stays.
- `app.js` runs `translate()` on every text node and on `placeholder` and `aria-label` as the page renders. Elements marked `translate="no"` keep their Kannada in English mode (the credit and the citation).
- Stories carry `kn` beside `text`. A story step can carry any language code (`hi`, `ta`…) and it is shown when that language is chosen.

## Adding a language (for example Marathi)

1. Add `['mr', 'मराठी']` to `LANGS` and `mr: 5` to `COL` in `i18n.js`.
2. Add a sixth value to every entry in `UI`.
3. Add the script's Noto font to the Google Fonts link in `index.html` and to the `body` and `.bar h1` font lists in `style.css`.
4. Update the length check in `test/langs.test.mjs` and run the tests.
5. Optionally add `mr` text to story steps in `stories.json`.

## Word choices agreed with the editor

- Dormant / sleeping languages: **ಸುಪ್ತ** (not ಮಲಗಿದ್ದ).
- Suggest better wording through the site's "Suggest a better translation" link.
