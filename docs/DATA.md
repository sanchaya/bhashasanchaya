# Data

Every fact on the site comes from a named source and links back to it. Nothing is invented; where sources disagree, the site says so.

## Sources

| Source | Used for | Licence |
|---|---|---|
| [Glottolog](https://glottolog.org) CLDF (latest release) | Languages, locations, families and classification, endangerment status (AES: UNESCO, Ethnologue and ElCat combined), oldest description, first and last years of documentation, branch centre points | CC BY 4.0 |
| [Wikidata](https://www.wikidata.org) (via Glottolog code P1394) | Item links, English and Kannada Wikipedia articles, scripts (P282), native names (P1705, or the item's label in its own language), speaker counts with dates (P1098 with P585, first/second language via P518), older and newer stages (P1365, P144) | CC0 |
| [Wikipedia](https://www.wikipedia.org) | Summaries on cards (fetched live), and the sources for stories, migrations, stages and Indian official records | CC BY-SA |
| [Census of India 2011, Paper 1 of 2018, Statement 5](https://cdn.downtoearth.org.in/library/0.58521300_1530794876_census-of-india-2011.pdf) | Speakers of the 22 scheduled languages, 1971–2011 | Government of India |
| [Unicode CLDR](https://cldr.unicode.org) 46 | Official status by country, script names, native names | Unicode License |
| [Natural Earth](https://www.naturalearthdata.com) admin-1 | Which state or province each language point falls in | Public domain |
| [Lingua Libre](https://lingualibre.org) on Wikimedia Commons | Recordings | Per file, mostly CC BY-SA |

Recordings come only from Lingua Libre: Wikidata's audio on language items is usually the language's *name* spoken in other languages, which is wrong for "hear it".

## Nightly refresh

`.github/workflows/refresh.yml` runs at 21:00 UTC (02:30 IST) and on demand (Actions → Nightly language refresh → Run workflow):

1. Clones the latest Glottolog CLDF release and downloads Natural Earth admin-1.
2. Runs the tests.
3. Runs `node scripts/refresh.mjs glottolog-cldf admin1.geojson`, which builds languages, adds Wikidata links, speaker counts and native names, Lingua Libre recordings (paced, with back-off), CLDR and Indian records, states, then compares with yesterday.
4. Commits the generated files as Om.

If Wikidata or Commons can't be reached, yesterday's values are kept. Changes are only logged as findings when there was a previous value to compare with.

## Generated files

**`languages.json`**: `{ version, updated, count, groups, gp, langs, cite, credit, license, scripts }`. `groups` maps Glottolog ids to names, `gp` gives each family or branch its centre point, `scripts` maps ISO 15924 codes to [English, Kannada] names. Each entry in `langs`:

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

**`sources.json`**: per language, the status source (`sr`, `sc`) and the oldest description (`r`, `rr`) with Glottolog reference ids. **`changes.json`** and **`feed.xml`**: the newest 2,000 findings. **`stages.json`**: curated stages first, then Wikidata's.

## Curated files (edited by hand, every entry cited)

| File | Contents |
|---|---|
| `stories.json` | Guided tours. Each step: `at` (language id) or `ll` ([lon, lat, label] pin), `k` zoom, optional `g` family, `c` country, `col` colour mode, `text` (English), `kn` (Kannada), `src` [[title, url]]. `india: 1` lists a tour in the India view. |
| `migrations.json` | Homeland debates: theories with standing, colour, routes [[lon, lat, label]] and sources. |
| `data/stages.json` | Older → newer stages of a language with a note and source. |
| `data/india.json` | Eighth Schedule (and the amendment that added each language), classical languages, union and state official languages, Constituent Assembly debate. |
| `data/census.json` | Census of India speakers of the scheduled languages, 1971–2011, with notes on missing years (no 1981 census in Assam, no 1991 census in Jammu and Kashmir). |
| `data/cldr.json` | The CLDR extract used by the refresh. |

## Known limits

- A dot is one point per language, so widely spoken languages look small and scattered ones look like one place.
- "Oldest description" is the oldest work Glottolog lists, not when the language began, and Glottolog occasionally attaches a reference to the wrong language (for example /Gwi lists a 1937 work on the Wi people of South Australia). Report these upstream to Glottolog.
- Speaker counts depend on how each census or survey asked. Compare with care.
- Homeland theories are hypotheses and are shown as competing views.
