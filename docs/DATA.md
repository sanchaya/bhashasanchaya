# Data

Every fact on the site comes from a named source and links back to it. Nothing is invented; where sources disagree, the site says so.

## Sources

| Source | Used for | Licence |
|---|---|---|
| [Glottolog](https://glottolog.org) CLDF (latest release) | Languages, locations, families and classification, endangerment status (AES: UNESCO, Ethnologue and ElCat combined), oldest description, first and last years of documentation, branch centre points | CC BY 4.0 |
| [Wikidata](https://www.wikidata.org) (via Glottolog code P1394) | Item links, English and Kannada Wikipedia articles, scripts (P282), native names (P1705, or the item's label in its own language), speaker counts with dates (P1098 with P585, first/second language via P518), older and newer stages (P1365, P144), dialects (P4913 "dialect of") | CC0 |
| [Wikipedia](https://www.wikipedia.org) | Summaries on cards (fetched live), and the sources for stories, migrations, stages and Indian official records | CC BY-SA |
| [Census of India 2011, Paper 1 of 2018, Statement 5](https://cdn.downtoearth.org.in/library/0.58521300_1530794876_census-of-india-2011.pdf) | Speakers of the 22 scheduled languages, 1971–2011 | Government of India |
| [Census of India 2011, Paper 1 of 2018, Statement 1](https://cdn.downtoearth.org.in/library/0.58521300_1530794876_census-of-india-2011.pdf) | Mother tongues grouped under each language, with speakers (dialects and varieties in India) | Government of India |
| [Unicode CLDR](https://cldr.unicode.org) 49 | Official status by country, script names, native names | Unicode License |
| [Natural Earth](https://www.naturalearthdata.com) admin-1 | Which state or province each language point falls in | Public domain |
| [Lingua Libre](https://lingualibre.org) on Wikimedia Commons | Recordings | Per file, mostly CC BY-SA |
| [ASJP Database](https://asjp.clld.org) v21 (Wichmann et al. 2025), via [Lexibank](https://github.com/lexibank/asjp) | Basic words: the 100-meaning list for about 11,000 varieties | CC BY 4.0 |
| Lexibank CLDF datasets: [DravLex](https://github.com/lexibank/dravlex) (Kolipakam et al. 2018), [NorthEuraLex](https://github.com/lexibank/northeuralex), [Peiros Austro-Asiatic](https://github.com/lexibank/peirosaustroasiatic), [Sino-Tibetan Database of Lexical Cognates](https://github.com/lexibank/sagartst), [Kho-Bwa](https://github.com/lexibank/lieberherrkhobwa), [Southern Chin](https://github.com/lexibank/sohartmannchin) | Basic words, matched to the same 100 meanings by [Concepticon](https://concepticon.clld.org) ID | CC BY 4.0 (checked in each dataset's metadata at every build) |
| [UDHR in Unicode](https://github.com/unicode-org/udhr), from the translations collected by the UN Office of the High Commissioner for Human Rights (OHCHR) | Sample text: Article 1 of the Universal Declaration of Human Rights | No licence stated; only Article 1 is quoted, credited to OHCHR and the project, and it is not covered by this site's CC BY-SA licence |
| Speakers who write to Sanchaya ([`data/words.json`](../data/words.json)) | Basic words and texts the datasets miss | CC BY-SA 4.0, credited by name |
| [PHOIBLE](https://phoible.org) 2.0.1 CLDF ([cldf-datasets/phoible](https://github.com/cldf-datasets/phoible)) | Phoneme inventories: consonants, vowels, tones, marginal sounds; every inventory PHOIBLE keeps for a language | CC BY-SA 3.0 |
| [WALS Online](https://wals.info) CLDF ([cldf-datasets/wals](https://github.com/cldf-datasets/wals)) | 192 grammar and sound features (word order, case, gender, tone …) | CC BY 4.0 |
| [Grambank](https://grambank.clld.org) CLDF ([grambank/grambank](https://github.com/grambank/grambank)) | 195 grammar features | CC BY 4.0 |

Recordings come only from Lingua Libre: Wikidata's audio on language items is usually the language's *name* spoken in other languages, which is wrong for "hear it".

## Nightly refresh

`.github/workflows/refresh.yml` runs at 21:00 UTC (02:30 IST) and on demand (Actions → Nightly language refresh → Run workflow):

1. Clones the latest Glottolog CLDF release and downloads Natural Earth admin-1.
2. Runs the tests.
3. Runs `node scripts/refresh.mjs glottolog-cldf admin1.geojson`, which builds languages, adds Wikidata links, speaker counts and native names, Lingua Libre recordings (paced, with back-off), CLDR and Indian records, states, dialects (Glottolog dialect languoids and Wikidata P4913 for every language; Census 2011 mother tongues and the curated list for India), then compares with yesterday.
4. Clones the latest PHOIBLE, WALS and Grambank releases and runs `node scripts/typology.mjs glottolog-cldf phoible wals grambank` (sounds and grammar). This step may fail without stopping the refresh; yesterday's files then stay.
5. Runs `node scripts/release.mjs`, which moves the data release if any cited file changed, then commits the generated files as Om and tags the commit `data-<release>`.

If Wikidata or Commons can't be reached, yesterday's values are kept. Changes are only logged as findings when there was a previous value to compare with.

## Weekly words and texts refresh

`.github/workflows/words.yml` runs on Mondays at 04:00 IST and on demand. It clones the latest Glottolog CLDF release (for dialect codes) and UDHR in Unicode, runs the tests, then `node scripts/words.mjs glottolog-cldf udhr`, which downloads each Lexibank dataset's latest release, keeps it only if its metadata carries an open licence, and rewrites `words/`. If any source can't be reached, last week's files are kept. If the words or texts changed, `node scripts/release.mjs` moves the data release, and the commit is tagged `data-<release>` as in the nightly refresh.

## Generated files

**`languages.json`**: `{ version, updated, release, count, groups, gp, langs, more, cite, credit, license, scripts }` (`release`: see [Record ids and citation](#record-ids-and-citation)). `groups` maps Glottolog ids to names, `gp` gives each family or branch its centre point, `scripts` maps ISO 15924 codes to [English, Kannada] names. Each entry in `langs`:

| Field | Meaning |
|---|---|
| `id`, `n`, `iso` | Glottolog code, name, ISO 639-3 |
| `la`, `lo` | Glottolog's point (not a boundary or homeland) |
| `s` | Status 0–6: no data, not endangered, threatened, shifting, moribund, nearly extinct, extinct |
| `m`, `c`, `st` | Continent (Glottolog macroarea), countries (`;`-separated ISO codes), state or province |
| `cl` | Classification, family first |
| `k` | Category when not a spoken first language (e.g. sign language, pidgin) |
| `y`, `fy`, `ly` | Year of the oldest description; first and last years of documentation |
| `q`, `wp`, `kn` | Wikidata item; English and Kannada Wikipedia titles |
| `w`, `nn` | Scripts (ISO 15924); name in its own language |
| `sp` | Speaker counts `[year or null, count, "L1" / "L2" / ""]`, oldest first |
| `of`, `in` | Official status by country (CLDR); Indian records (Constitution, classical, union, state, debates) |
| `au` | Lingua Libre recording file names |

`count` counts `langs`, the languages drawn on the map. `more` holds every other language-level entry in Glottolog, with the same fields where Glottolog has them, so that all of Glottolog's languages can be searched, listed and cited. None of them is drawn as a dot. Each has `why`:

| `why` | Meaning |
|---|---|
| `p` | No known place: Glottolog gives no location. `la` and `lo` are left out; nothing is guessed. |
| `u` | Unattested: known only from mentions in other sources (Glottolog category Unattested), some of them languages of uncontacted peoples. |
| `b` | Bookkeeping: an entry Glottolog keeps for its records, usually a retired name or code, or one found not to be a separate language (category Bookkeeping). |

Unattested and bookkeeping entries keep Glottolog's point when it has one; the site marks it with a dashed ring only while the entry is open. Glottolog's two pseudo families for them (Bookkeeping `book1242`, Unattested `unat1236`) are left out of `cl`, so these entries are not shown as members of a family. Entries with no place have their category in `k` (for example Unclassifiable, Pidgin, Artificial Language).

**`dialects.json`**: `{ version, updated, release, count, langs, under, census }`, for every language on the map and the Glottolog entries in `more` (Census and curated entries for India only). `langs` maps a language id to its dialects and varieties, sorted by name. Each entry:

| Field | Meaning |
|---|---|
| `n`, `nn` | Name; name in Kannada or in its own script (curated or Wikidata) |
| `aka` | Other names, from the curated list where it names the dialect differently (e.g. Kundagannada for Glottolog's Kundapura Kannada); search finds these too |
| `id` | Glottolog code of the dialect, when Glottolog has one |
| `p` | Parent dialect's Glottolog code, for nested dialects (e.g. Basti under Northern Standard Bhojpuri) |
| `la`, `lo` | Latitude and longitude, only where Glottolog gives the dialect a location different from its language's (589 dialects), or a curated entry gives one with its source. Most Glottolog dialects repeat their language's point, so they get none and are not drawn on the map |
| `q`, `wp`, `kn` | Wikidata item; English and Kannada Wikipedia titles |
| `sp` | `[2011, speakers]` when the Census counts it as a mother tongue |
| `sep`, `sepn` | Set when another source counts it as a separate language: that language's Glottolog id and name. Both views are shown. |
| `via` | Where it came from: `glottolog`, `wikidata`, `census` (empty for an entry only in the curated list) |
| `note`, `src` | Curated note and sources `[[title, url]]` |

`under` is the reverse: for a language that the Census or a curated source places under another, `[[parent id, name, speakers (0 if not a Census count), source title, url]]`. `census` is the Census title and link.

**`sounds.json`** (PHOIBLE, loaded when a card with sounds opens): `{ version, cite, license, count, inventories, sources, langs }`. `sources` names each PHOIBLE collection (SPA, UPSID, EA …). `langs` maps a language id to its inventories, in PHOIBLE's order. Each inventory:

| Field | Meaning |
|---|---|
| `i` | PHOIBLE inventory id (`https://phoible.org/inventories/view/{i}`) |
| `d`, `n` | Collection and the inventory's own name (often a dialect, e.g. Basque (Baztan)) |
| `c` | Consonants by manner: `plosive`, `nasal`, `affricate`, `fricative`, `trill` (trills and taps), `lateral`, `approximant`, `click`, `other`. Each a space-separated list ordered front to back of the mouth, voiceless before voiced. Marginal sounds in brackets. |
| `v`, `t` | Vowels (close to open, front to back) and tones |
| `k` | PHOIBLE's counts: `[consonants, vowels, tones]` |

Manner and order are worked out from PHOIBLE's distinctive features (a click with a fricated release is still a click; prenasalised stops count as stops). Allophones are not copied: the inventory page has them with the references.

**`grammar.json`** (WALS and Grambank, loaded when a card with grammar opens): `{ wals, gb }`, each `{ version, cite, license, count, f, names, codes, langs }` (WALS also `area`: Phonology, Morphology …). `f` lists feature ids in order; `langs` maps a language id to `[source id, source name, values, also?]`. `values` has one character per feature in `f`: `.` no data, `?` not known (Grambank), otherwise the code number in base 36 (WALS: `codes[f][n - 1]`; Grambank: `codes[f][n]`). Where a source has several entries for one map language (dialects, or more than one WALS lect), the fullest is used and the others are listed in `also`.

**`typology.json`** (small, loaded with the map): versions and counts, `ids.s` (languages with sounds), `ids.g` (with WALS or Grambank data), how many source languages could not be placed on the map (`unmatched`), and facts for Did you know?, each cited.

All three join on Glottolog codes; a code for a dialect is rolled up to its language with Glottolog, so a dialect's inventory shows on its language's card.

**`sources.json`**: per language, the status source (`sr`, `sc`) and the oldest description (`r`, `rr`) with Glottolog reference ids. **`changes.json`** and **`feed.xml`**: the newest 2,000 findings. **`stages.json`**: curated stages first, then Wikidata's.

**`words/`**: basic words and sample texts, loaded only when a card opens. `words/meta.json` is `{ version, updated, concepts, sources, counts }`: `concepts` is the 100 meanings (from `data/concepts.json`), `sources` names each source with its citation, licence and link (`page` is the source's page for one variety, with `{id}` for its own id), and `counts` the totals. `words/ab.json` holds the languages whose Glottolog code starts with `ab`: `{ id: { w, t, more } }`.

| Field | Meaning |
|---|---|
| `w` | Word lists, the language's own first and then its dialects', fullest first, at most 20 (`more` counts the rest) |
| `w[].id` | `source:variety`, the source's own id for the list (e.g. `asjp:KANNADA`, `dravlex:Kannada`, `sanchaya:…`), so every list can be cited and found again upstream |
| `w[].n`, `g`, `dn` | The source's name for the variety; its Glottolog code; the dialect's name when the code is a dialect of this language |
| `w[].f` | Forms by meaning: `{ index in concepts: "form, form" }`, at most three per meaning. Lexibank's segments joined into IPA, so not the language's own script |
| `w[].by`, `src`, `w` | For contributed lists: who gave it, its source `[title, url]` and its script |
| `t` | Texts: `id` (`udhr:kan`, `sanchaya:…`), `n` (the translation's name), `ti` (title, e.g. Article 1), `t` (text), `l` (BCP 47), `w` (script), `dir`, `u` (the file), `part` (marked incomplete by UDHR in Unicode), `by`, `src`, `tr` (translation, for contributed texts) |

## Curated files (edited by hand, every entry cited)

| File | Contents |
|---|---|
| `stories.json` | Guided tours. Each step: `at` (language id) or `ll` ([lon, lat, label] pin), `k` zoom, optional `g` family, `c` country, `col` colour mode, `text` (English), `kn` (Kannada), `src` [[title, url]]. `india: 1` lists a tour in the India view. |
| `migrations.json` | Homeland debates: theories with standing, colour, routes [[lon, lat, label]] and sources. |
| `data/stages.json` | Older → newer stages of a language with a note and source. |
| `data/india.json` | Eighth Schedule (and the amendment that added each language), classical languages, union and state official languages, Constituent Assembly debate. |
| `data/census.json` | Census of India speakers of the scheduled languages, 1971–2011, with notes on missing years (no 1981 census in Assam, no 1991 census in Jammu and Kashmir). |
| `data/dialects.json` | Dialects that Glottolog and Wikidata miss, per language: `n`, `nn`, optional `id` / `sep` (Glottolog code of the dialect, or of the separate language some sources count it as), `note`, `src`. Kannada first (30 entries). |
| `data/mothertongues.json` | Census of India 2011, Statement 1: each language's mother tongues with speakers (`mt: [[name, persons, glottocode?]]`), Part A (scheduled) and Part B. Rows sum to the printed totals; codes are only given where the match is clear. |
| `data/cldr.json` | The CLDR extract used by the refresh, rebuilt with `node scripts/cldr.mjs`. |
| `data/concepts.json` | The 100 basic meanings, `[Concepticon ID, English, Kannada]`, in ASJP's order (Holman et al. 2008). The Kannada glosses need review by a native speaker. |
| `data/words.json` | Word lists and texts sent to Sanchaya by speakers through the "Add words or a text" form. `lists`: `{ id: "sanchaya:…", g (Glottolog code of the language or dialect), n, by, src: [title, url], w (script), f: { Concepticon ID: form } }`. `texts`: `{ id, g, n, ti, t, l, by, src, tr }`. |

## Record ids and citation

Every language, dialect and fact has a **stable id** made from its sources' own ids, so the nightly refresh and new source releases never renumber anything. The rules live in `cite.js` (`rid`, `record`, `dialectKey`), shared by the site, the refresh and the tests.

| Id | Record | Rests on |
|---|---|---|
| `<glottocode>` | The language, e.g. `nucl1305` (Kannada) | Glottolog |
| `<glottocode>/status` | Endangerment status, with the reference it rests on | Glottolog (AES) |
| `<glottocode>/family` | Classification (line of descent) | Glottolog |
| `<glottocode>/place` | Glottolog's point, state or province and countries | Glottolog, Natural Earth |
| `<glottocode>/oldest` | Oldest description | Glottolog references |
| `<glottocode>/script` | Scripts | Wikidata, Unicode CLDR |
| `<glottocode>/speakers/<year>` | A speaker count; `l2-<year>` for second-language counts, `undated` when no year is given. With no key, the count the card leads with. | Census of India, Wikidata |
| `<glottocode>/official`, `…/official/<country>` | Official status, all countries or one (ISO 3166 code) | Unicode CLDR |
| `<glottocode>/india/<kind>` | An Indian record: `constitution`, `classical`, `union`, `state`, `debate` (a second record of the same kind is `state-2`) | `data/india.json` |
| `<glottocode>/dialect/<key>` | A dialect or variety. The key is the dialect's Glottocode, else its Wikidata item, else its name in lower case with dashes (`kundagannada`). Every one of these, and every other name in `aka`, resolves to the same entry, so links made before a dialect got a Glottocode keep working. | `dialects.json` |
| `<glottocode>/words/<list id>` | A basic word list, by its source's own id, e.g. `nucl1305/words/asjp:KANNADA`. With no key, the first list, as the card shows. | `words/<shard>.json` (ASJP, Lexibank, Sanchaya) |
| `<glottocode>/text/<text id>` | A sample text, e.g. `nucl1305/text/udhr:kan` (Article 1 in Kannada) | `words/<shard>.json` (UDHR in Unicode, Sanchaya) |
| `<glottocode>/phoible/<inventory id>` | A sound inventory, by PHOIBLE's own inventory id, e.g. `nucl1305/phoible/1734`. With no key, the first inventory, as the card shows. | `sounds.json` (PHOIBLE) |
| `<glottocode>/wals/<feature id>` | A WALS feature value, e.g. `nucl1305/wals/81A` (order of subject, object and verb). With no key, the language's whole WALS coding. | `grammar.json` (WALS) |
| `<glottocode>/grambank/<parameter id>` | A Grambank feature value, e.g. `nucl1305/grambank/GB020`. With no key, the whole Grambank coding. | `grammar.json` (Grambank) |

New kinds of data use the same pattern with the source's own key.

**Permalinks** are `https://bhasha.sanchaya.net/#<id>`. Old `#<glottocode>` links keep working; a fact link opens the language card and highlights that fact.

**Citations.** The ❝ Cite button beside each fact gives the citation as plain text, BibTeX, RIS and CSL-JSON. Each names Bhasha Sanchaya, the record and its id, the value, the original source, the data release and the date accessed.

**Data releases.** `languages.json` and `dialects.json` carry `release`: the date of the build that last changed any cited data (`2026-12-14`, then `2026-12-14.2` for a second build that day). `scripts/release.mjs` sets it at the end of both the nightly refresh and the weekly words refresh, comparing every cited file with the last commit: `languages.json`, `dialects.json`, `sources.json`, `sounds.json`, `grammar.json` and every file in `words/`, leaving out build dates and version stamps. The workflow tags that commit `data-<release>`, and citations link to the file at that tag (e.g. `https://github.com/sanchaya/bhashasanchaya/blob/data-2026-12-14/dialects.json`), so a cited value, word list, text, sound inventory or grammar feature can always be found again. Before the first tagged build, citations name the Glottolog version and the date instead.

## Known limits

- A dot is one point per language, so widely spoken languages look small and scattered ones look like one place.
- The map draws 8,030 of Glottolog's 8,623 language-level entries. The other 593 (380 bookkeeping entries, 64 unattested languages and 149 with no known place) are listed under "Not on the map", searchable and citable, each card saying why it has no dot. Most have only a name, a code and a category until Wikidata, sources and recordings catch up.
- "Oldest description" is the oldest work Glottolog lists, not when the language began, and Glottolog occasionally attaches a reference to the wrong language (for example /Gwi lists a 1937 work on the Wi people of South Australia). Report these upstream to Glottolog.
- Speaker counts depend on how each census or survey asked. Compare with care.
- Dialect lists mix sources that draw the line between dialect and language differently. Glottolog, the Census and older surveys often disagree (Badaga is a separate language in Glottolog and a Kannada mother tongue in the Census); the card shows both. Census mother-tongue names are not always dialects (some are tribe or caste names), and ambiguous ones are left without a Glottolog code. Only 589 dialects have a location of their own; none of Kannada's do yet, and a cited location in `data/dialects.json` (`la`, `lo`) would put one on the map.
- Homeland theories are hypotheses and are shown as competing views.
- Basic words are written in the sources' phonetic spelling (ASJP's simplified transcription converted to IPA by Lexibank), not in the language's own script, and many ASJP lists have only 40 of the 100 meanings. ASJP attaches some lists to a language code where a dialect code would fit; those show under the language.
- Article 1 is matched to a language by ISO 639-3 code, so translations into dialects without their own code don't show yet.
- Sounds and grammar cover only part of the map: PHOIBLE has inventories for about a quarter of the languages on the map, WALS and Grambank for about two fifths between them. A missing section means the source has no data yet, not that the language lacks the feature. PHOIBLE and WALS use older Glottolog codes in places; a few source languages that no longer match a language on the map are left out (counted in `typology.json`).
- WALS and Grambank ask different questions (WALS: "the dominant order"; Grambank: "is verb-final order possible"), so the card shows each answer with its source rather than merging them.
