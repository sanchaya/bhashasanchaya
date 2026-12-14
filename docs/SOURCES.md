# Source register

Every source behind Bhasha Sanchaya, for India and the world, with the version the site uses, the newest version seen upstream and when it was last checked. The record is [`data/register.json`](../data/register.json); this page is written from it by `node scripts/register.mjs`, so edit the JSON, not this page. How each source is used is in [DATA.md](DATA.md).

When you check a source, update `version`, `latest` and `checked` in the JSON, then run the script.

Every Monday at 09:00 IST, `.github/workflows/sources.yml` asks each source that has releases on GitHub or Zenodo for its newest one. When a release isn't in the register yet, or a source that has to be read by hand hasn't been checked for 90 days, it opens an issue labelled `source-updates`, or updates the one already open. Set `watch.seen` to a tag once you have looked at it, so the check stops listing it.

## Needs attention

- **Unicode CLDR**: From 49 the JSON release no longer ships its least-covered locales, so 47 names in the language itself and 7 retired codes are kept from the 46 extract.
- **ASJP Database, via Lexibank**: words/meta.json records master, not v21.1, for all seven Lexibank sets: the weekly refresh asks GitHub for the latest release without a token and falls back to master when GitHub refuses it.
- **Census of India 2011, table C-16 (mother tongues by state)**: Highest value for India. Check which catalogue entries hold the state C-16 tables before extracting.
- **Linguistic Survey of India, state volumes (Office of the Registrar General, Language Division)**: Not looked at yet: find which state volumes are online.
- **CIIL Scheme for Protection and Preservation of Endangered Languages (SPPEL)**: Not looked at yet.

## In use: India

| Source | Gives the site | Version used | Newest seen | Licence | Updates | Picked up | Checked |
|---|---|---|---|---|---|---|---|
| [Census of India 2011, Paper 1 of 2018, Statement 5](https://cdn.downtoearth.org.in/library/0.58521300_1530794876_census-of-india-2011.pdf) | Speakers of the 22 scheduled languages, 1971 to 2011 | Census 2011 (published 2018) | Census 2011; Census 2027 under way (see census-2027) | Government of India | Every census; language tables come years after the count | By hand: Typed into data/census.json | 2026-12-14 |
| [Census of India 2011, Paper 1 of 2018, Statement 1](https://cdn.downtoearth.org.in/library/0.58521300_1530794876_census-of-india-2011.pdf) | Mother tongues grouped under each language, with speakers (those with 10,000 or more speakers) | Census 2011 (published 2018) | Census 2011 | Government of India | Every census | By hand: Typed into data/mothertongues.json; the nightly refresh adds them to dialects.json | 2026-12-14 |
| [DravLex (Kolipakam et al. 2018), via Lexibank](https://github.com/lexibank/dravlex) | Basic words for Dravidian languages and dialects | master branch | v1.1 (GitHub release) | CC BY 4.0 | Rare | Automatic: Weekly words refresh | 2026-12-14 |
| [Peiros, Austro-Asiatic, via Lexibank](https://github.com/lexibank/peirosaustroasiatic) | Basic words for Austroasiatic languages, including Munda | master branch | v1.1 (GitHub release) | CC BY 4.0 | Rare | Automatic: Weekly words refresh | 2026-12-14 |
| [Sino-Tibetan Database of Lexical Cognates (Sagart et al. 2019), via Lexibank](https://github.com/lexibank/sagartst) | Basic words for Sino-Tibetan languages, including the Northeast | master branch | v2.1 | CC BY 4.0 | Rare | Automatic: Weekly words refresh | 2026-12-14 |
| [Kho-Bwa wordlists (Lieberherr and Bodt 2017), via Lexibank](https://github.com/lexibank/lieberherrkhobwa) | Basic words for Kho-Bwa languages of Arunachal Pradesh | master branch | v2.1 (GitHub release) | CC BY 4.0 | Rare | Automatic: Weekly words refresh | 2026-12-14 |
| [Southern Chin (So-Hartmann 1988), via Lexibank](https://github.com/lexibank/sohartmannchin) | Basic words for Southern Chin languages | master branch | v3.1 (GitHub release) | CC BY 4.0 | Rare | Automatic: Weekly words refresh | 2026-12-14 |
| [Constitution of India (Eighth Schedule), classical-language decisions, state official language acts](https://www.mha.gov.in) | Scheduled languages and the amendments that added them, classical languages, union and state official languages | As of 2026-12-13 | Check for new amendments or classical-language notifications | Government of India | When Parliament or the government decides | By hand: Edited in data/india.json, each entry cited | 2026-12-14 |
| [Curated dialect list (books and papers cited per entry)](https://github.com/sanchaya/bhashasanchaya/blob/main/data/dialects.json) | Dialects that Glottolog and Wikidata miss, Kannada first | As of 2026-12-13 | Grows by hand | CC BY-SA 4.0 (this site), each entry cites its source | When new entries are added | By hand: Edited in data/dialects.json | 2026-12-14 |

## In use: World

| Source | Gives the site | Version used | Newest seen | Licence | Updates | Picked up | Checked |
|---|---|---|---|---|---|---|---|
| [Glottolog CLDF](https://glottolog.org) | Languages, map points, families and classification, endangerment status (AES), oldest description, years of documentation, dialect languoids | 5.4 | 5.4 (Zenodo, 10 Nov 2026) | CC BY 4.0 | About twice a year | Automatic: Nightly refresh (.github/workflows/refresh.yml) clones the latest release; weekly words refresh uses it for dialect codes | 2026-12-14 |
| [Wikidata](https://www.wikidata.org) | Item links, Wikipedia titles, scripts, native names, speaker counts with dates, older and newer stages, dialects (P4913) | Live, queried nightly | Live | CC0 | Continuous | Automatic: Nightly refresh queries the SPARQL endpoint; yesterday's values stay if it can't be reached | 2026-12-14 |
| [Wikipedia (English and Kannada)](https://www.wikipedia.org) | Summaries on language cards, and sources for stories, migrations, stages and Indian records | Live | Live | CC BY-SA | Continuous | Live in the browser: Cards fetch the summary when opened; curated files cite articles by hand | 2026-12-14 |
| [Lingua Libre on Wikimedia Commons](https://lingualibre.org) | Recordings of words spoken in each language | Live, queried nightly | Live | Per file, mostly CC BY-SA | Continuous | Automatic: Nightly refresh asks the Commons API, paced with back-off | 2026-12-14 |
| [Natural Earth admin-1 (states and provinces)](https://www.naturalearthdata.com) | Which state or province each language point falls in | master branch of natural-earth-vector | v5.1.2 | Public domain | Rare, every year or two | Automatic: Nightly refresh downloads the 10m admin-1 GeoJSON from the master branch | 2026-12-14 |
| [Unicode CLDR](https://cldr.unicode.org) | Official status by country, script names, native names | 49 | 49 (22 Oct 2026) | Unicode License v3 | One or two releases a year, with point releases between | By hand: node scripts/cldr.mjs rebuilds data/cldr.json from a release's cldr-core and cldr-localenames-full packages; the nightly refresh reads it | 2026-12-14 |
| [ASJP Database, via Lexibank](https://asjp.clld.org) | Basic words: the 100-meaning list for about 11,000 varieties | v21 data, read from the master branch | v21.1 (GitHub release, Sep 2025) | CC BY 4.0 | A new ASJP version every few years | Automatic: Weekly words refresh (.github/workflows/words.yml) asks GitHub for the latest release | 2026-12-14 |
| [NorthEuraLex, via Lexibank](https://github.com/lexibank/northeuralex) | Basic words for northern Eurasia | master branch | v4.1 (GitHub release) | CC BY 4.0 | Rare | Automatic: Weekly words refresh | 2026-12-14 |
| [UDHR in Unicode](https://github.com/unicode-org/udhr) | Sample text: Article 1 of the Universal Declaration of Human Rights | main branch | main branch (no tagged releases used) | No licence stated; only Article 1 is quoted, credited to OHCHR and the project | Translations added from time to time | Automatic: Weekly words refresh clones the repository | 2026-12-14 |
| [PHOIBLE CLDF](https://phoible.org) | Sound inventories: consonants, vowels, tones | 2.0.1 | 2.0.1 | CC BY-SA 3.0 | Rare, years apart | Automatic: Nightly refresh clones the newest tag and runs scripts/typology.mjs | 2026-12-14 |
| [WALS Online CLDF](https://wals.info) | 192 grammar and sound features | 2020.6 | 2020.6 (Zenodo, 28 Sep 2026) | CC BY 4.0 | Small corrections about once a year | Automatic: Nightly refresh clones the newest tag | 2026-12-14 |
| [Grambank CLDF](https://grambank.clld.org) | 195 grammar features | 1.0.3 | 1.0.3 | CC BY 4.0 | Occasional point releases | Automatic: Nightly refresh clones the newest tag | 2026-12-14 |
| [Concepticon](https://concepticon.clld.org) | IDs that match the 100 basic meanings across word lists | Not recorded | v3.5.0 (GitHub release) | CC BY 4.0 | About once a year | By hand: IDs typed into data/concepts.json; they rarely change | 2026-12-14 |
| [Words and texts sent in by speakers](https://github.com/sanchaya/bhashasanchaya/blob/main/data/words.json) | Basic words and texts the datasets miss, credited by name | As of 2026-12-13 | Grows as people write in | CC BY-SA 4.0 | When people write in | By hand: Added to data/words.json; the weekly words refresh builds them in | 2026-12-14 |
| [Internet Archive](https://archive.org) | Search links on cards to books and recordings about each language; nothing is copied | Live | Live | Per item | Continuous | Live in the browser: The card builds a search link | 2026-12-14 |

## Still to add: India

| Source | Would give the site | Newest seen | Licence | Updates | Checked |
|---|---|---|---|---|---|
| [Census of India 2011, table C-16 (mother tongues by state)](https://censusindia.gov.in/nada/index.php/catalog/10193) | Mother tongues by state, including those under the 10,000-speaker line used in Statement 1. The census rationalised 19,569 raw returns into 1,369 mother tongues. | Census 2011 | Government of India | Every census | 2026-12-14 |
| [Census of India 2027](https://censusindia.gov.in) | Newer speaker counts and mother tongues once language tables are published | Count under way: population enumeration February 2027, reference date 1 March 2027 | Government of India | Once; 2011's language tables came out in 2018 | 2026-12-14 |
| [Grierson's Linguistic Survey of India (1903 to 1927), digital edition](https://spraakbanken.gu.se/en/resources/lsi) | Old names and records of more than 250 varieties across South Asia's four main families | Språkbanken data set, 25 Aug 2020 | Survey public domain; Språkbanken's data set CC BY 4.0 | Fixed; the data set is rarely updated | 2026-12-14 |
| [Linguistic Survey of India, state volumes (Office of the Registrar General, Language Division)](https://censusindia.gov.in) | Modern descriptions of languages and mother tongues state by state | Not read yet | Government of India | Volumes appear over years | 2026-12-14 |
| [CIIL Scheme for Protection and Preservation of Endangered Languages (SPPEL)](https://www.ciil.org) | India's own list of endangered languages, with documentation | Not read yet | Not checked | Not known | 2026-12-14 |

## Still to add: World

| Source | Would give the site | Newest seen | Licence | Updates | Checked |
|---|---|---|---|---|---|
| [ELAR, Endangered Languages Archive](https://www.elararchive.org) | Recordings and documentation of endangered languages, some without codes yet | Live | Per deposit | Continuous | 2026-12-14 |
| [PARADISEC](https://www.paradisec.org.au) | Recordings from the Pacific and Asia, including South Asia | Live | Per item | Continuous | 2026-12-14 |
| [AILLA, Archive of the Indigenous Languages of Latin America](https://ailla.utexas.org) | Recordings and texts of Latin American languages | Live | Per item | Continuous | 2026-12-14 |
| [UNESCO World Atlas of Languages](https://en.wal.unesco.org) | Country-reported languages and their vitality | Beta | Terms of use not yet read (the page didn't load) | Not known | 2026-12-14 |
| [Mozilla Common Voice](https://commonvoice.mozilla.org) | Recorded sentences in over 100 languages, including many Indian ones | Not read yet | CC0 | A few releases a year | 2026-12-14 |

## Read and cite only: India

| Source | Would give the site | Newest seen | Licence | Updates | Checked |
|---|---|---|---|---|---|
| [People's Linguistic Survey of India (Bhasha Research and Publication Centre, G. N. Devy)](https://en.wikipedia.org/wiki/People%27s_Linguistic_Survey_of_India) | About 780 languages of India in 50 volumes, many missing from Glottolog | Volumes published from 2012 onwards | Published books under copyright; cite names and volumes, don't copy text | Volumes appear over years | 2026-12-14 |

## Read and cite only: World

| Source | Would give the site | Newest seen | Licence | Updates | Checked |
|---|---|---|---|---|---|
| [FUNAI (Brazil) and Survival International](https://www.survivalinternational.org/uncontacted) | Uncontacted peoples, whose languages exist but have no name or code | Live | Not open data; cite only | Continuous | 2026-12-14 |
| [Ethnologue](https://www.ethnologue.com) | The fullest dialect lists and speaker estimates | Yearly edition | Subscription; terms don't allow reuse | Yearly | 2026-12-14 |

## Covered through another source: World

| Source | Would give the site | Newest seen | Licence | Updates | Checked |
|---|---|---|---|---|---|
| [ISO 639-3 code changes (SIL, registration authority)](https://iso639-3.sil.org) | New, merged and retired language codes, often the first public sign of a newly recognised language | Changes effective 15 Apr 2026 (16 new or changed entries) | Code tables free to use under SIL's terms | Changes take effect a few times a year; quarterly newsletter | 2026-12-14 |

## Where new releases appear

- **Glottolog CLDF**: https://github.com/glottolog/glottolog-cldf/releases (also archived on Zenodo)
- **Wikidata**: https://query.wikidata.org (SPARQL)
- **Wikipedia (English and Kannada)**: https://www.wikipedia.org
- **Lingua Libre on Wikimedia Commons**: https://commons.wikimedia.org/w/api.php
- **Natural Earth admin-1 (states and provinces)**: https://github.com/nvkelso/natural-earth-vector/releases
- **Unicode CLDR**: https://cldr.unicode.org/index/downloads (JSON on npm as cldr-core and cldr-localenames-full)
- **Census of India 2011, Paper 1 of 2018, Statement 5**: https://censusindia.gov.in
- **Census of India 2011, Paper 1 of 2018, Statement 1**: https://censusindia.gov.in
- **ASJP Database, via Lexibank**: https://github.com/lexibank/asjp/releases
- **DravLex (Kolipakam et al. 2018), via Lexibank**: https://github.com/lexibank/dravlex/releases
- **NorthEuraLex, via Lexibank**: https://github.com/lexibank/northeuralex/releases
- **Peiros, Austro-Asiatic, via Lexibank**: https://github.com/lexibank/peirosaustroasiatic/releases
- **Sino-Tibetan Database of Lexical Cognates (Sagart et al. 2019), via Lexibank**: https://github.com/lexibank/sagartst/releases
- **Kho-Bwa wordlists (Lieberherr and Bodt 2017), via Lexibank**: https://github.com/lexibank/lieberherrkhobwa/releases
- **Southern Chin (So-Hartmann 1988), via Lexibank**: https://github.com/lexibank/sohartmannchin/releases
- **UDHR in Unicode**: https://github.com/unicode-org/udhr
- **PHOIBLE CLDF**: https://github.com/cldf-datasets/phoible (archived on Zenodo)
- **WALS Online CLDF**: https://github.com/cldf-datasets/wals (archived on Zenodo)
- **Grambank CLDF**: https://github.com/grambank/grambank (archived on Zenodo)
- **Concepticon**: https://github.com/concepticon/concepticon-data/releases
- **Constitution of India (Eighth Schedule), classical-language decisions, state official language acts**: Gazette of India; Ministry of Culture and Ministry of Home Affairs announcements
- **Curated dialect list (books and papers cited per entry)**: This repository
- **Words and texts sent in by speakers**: GitHub issue form on the site
- **Internet Archive**: https://archive.org
- **Census of India 2011, table C-16 (mother tongues by state)**: https://censusindia.gov.in/nada/index.php/catalog
- **Census of India 2027**: https://censusindia.gov.in
- **People's Linguistic Survey of India (Bhasha Research and Publication Centre, G. N. Devy)**: Publishers' catalogues (Orient Blackswan and others)
- **Grierson's Linguistic Survey of India (1903 to 1927), digital edition**: https://spraakbanken.gu.se/en/resources/lsi; scans at https://dsal.uchicago.edu/books/lsi/
- **Linguistic Survey of India, state volumes (Office of the Registrar General, Language Division)**: https://censusindia.gov.in
- **CIIL Scheme for Protection and Preservation of Endangered Languages (SPPEL)**: https://www.ciil.org
- **ISO 639-3 code changes (SIL, registration authority)**: https://iso639-3.sil.org (quarterly newsletter, change request index)
- **ELAR, Endangered Languages Archive**: https://www.elararchive.org
- **PARADISEC**: https://catalog.paradisec.org.au
- **AILLA, Archive of the Indigenous Languages of Latin America**: https://ailla.utexas.org
- **UNESCO World Atlas of Languages**: https://en.wal.unesco.org
- **FUNAI (Brazil) and Survival International**: https://www.gov.br/funai
- **Ethnologue**: https://www.ethnologue.com
- **Mozilla Common Voice**: https://commonvoice.mozilla.org/datasets
