# Changelog

## 2026-12-14
- Every language Glottolog lists is now on the site. The 593 entries the map left out (Glottolog 5.4 has 8,623 at the level of a language; the map draws 8,030) can be searched by name or code, opened and cited. They are never drawn as ordinary dots: 149 with no known place, 64 unattested languages (known only from mentions, some of them languages of uncontacted peoples) and 380 bookkeeping entries (retired names and codes Glottolog keeps for its records). Each card opens with a notice that says which it is and why it has no dot; Glottolog's category (Unclassifiable, Pidgin, Artificial language and so on) is shown too. Where Glottolog gives an unattested or bookkeeping entry a point, a dashed ring marks it while its card is open; no place is guessed for the others.
- The main list counts the matching entries that are not on the map, and "Not on the map" lists them, with All, No known place, Unattested and Bookkeeping to choose from. Filters for continent, country, script and status apply here too. Search results mark them with a hollow dashed circle.
- They carry what the sources already have: 5 more dialects from Glottolog and the Census (Imbabura and Pichincha Kara under Kara; Kol under the Munda bookkeeping entry; Apatani and Tagin under Dafla), sounds for 8 more languages from PHOIBLE and word order and other grammar for 3 more from WALS. Wikidata links, names in their own script, recordings, basic words and texts come with the nightly and weekly refreshes.
- Share pictures and print sheets name the category of these entries instead of calling them isolates.
- Fix: a refresh that cannot reach Wikidata no longer drops yesterday's native names.
- Fix: while the site loads, the short facts under the hellos now change every few seconds as meant; a mistake had stopped them at the first one.

## 2026-12-13
- Share or print any language. The Share button on a language card now makes a picture of the language, ready for WhatsApp, Instagram, X or a status: its name in its own script and in English, how safe it is, its family, where it is spoken, how many speak it, and on the bigger sizes a line of text, basic words, dialects and sounds. Three sizes (wide, square, story), each with a QR code back to the card and every source credited. On phones it opens the share sheet; elsewhere it downloads. Print sheet gives a fuller A4 page (sounds, grammar, dialects, 40 basic words, Article 1 of the UDHR with its English, and the citation) to print or save as PDF.
- Loading is friendlier: while the languages arrive, the panel names the languages one after another, each in its own script with its "hello" (ನಮಸ್ಕಾರ, ಕನ್ನಡ · Kannada; வணக்கம், தமிழ் · Tamil; and 20 more), with a short fact from the stories. Basic words, sounds and grammar show a small hello while they load, instead of an empty space.
- Fix: on iPhone the language card no longer leaves an empty band under its foot. Safari keeps its toolbar outside the page, so the extra room kept for it was not needed.
- Citations: when Wikidata gives two dialects of one language the same item (six cases today, such as Kapinawá and Paratió), a link by that item no longer opens one of them at random; links by Glottolog code or name are unchanged. This had failed the tests after the nightly refresh, which would have stopped the next refresh.
- Fix: on phones the language card's last buttons (Glottolog, Wikipedia, Share, Cite) could not be reached when the sheet was half open, because the sheet slid part of itself below the screen. The sheet now changes height instead, so its list always ends on screen, and on iPhone Safari its foot stays clear of the floating address bar.
- Dialects on the map: 589 dialects of 308 languages that Glottolog places apart from their language now show as small diamonds (◇) in their language's colour. Hover or tap one to see its name; tap to open its language's card at that dialect. A selected language's dialects grow and are joined to it by thin lines. The ◇ button beside the zoom buttons hides or shows them. Dialects without a location of their own stay on their language's card, where the others have a "◇ on the map" link. No locations are guessed.
- The data release now covers every cited file: a change to word lists, texts, sounds or grammar also gives a new release and a `data-<release>` tag, from the nightly and the weekly builds alike, so every citation links to files that hold its value.
- Sounds and grammar can be cited too: each PHOIBLE inventory (`nucl1305/phoible/1734`) and each WALS or Grambank feature value (`nucl1305/wals/81A`, `nucl1305/grambank/GB020`) has a stable id, a permalink that opens the card at it, and a ❝ Cite button.
- Cite any fact. Every language, dialect and fact on a card (status, line of descent, speakers, oldest description, scripts, official status, Indian records, each word list and sample text) has a stable id built from its source's own ids, such as `nucl1305/speakers/2011`, `nucl1305/dialect/kund1259` or `nucl1305/text/udhr:kan`, and a permalink that opens the card at it. The ❝ Cite button beside each one gives the citation as text, BibTeX, RIS or CSL-JSON, with the data release, the original source and the date accessed.
- Data releases for citations: each nightly build that changes the data gets a release name (its date) and a `data-<release>` tag in the repository, so a cited value can be found again.
- Basic words on each language card: the 100-meaning Swadesh list (ASJP), with Kannada and English glosses, for 6,059 languages and 102 dialects, from the ASJP Database and six Lexibank datasets (DravLex for Dravidian, NorthEuraLex, Austro-Asiatic, Sino-Tibetan, Kho-Bwa, Southern Chin). Kannada has 5 lists. A picker switches between lists and dialects; each list links to its source.
- Sample text on each card: Article 1 of the Universal Declaration of Human Rights in 432 languages (UDHR in Unicode, from OHCHR), with the Kannada and English text to compare.
- Where a card has no words or text, it asks speakers to add them with Sanchaya ("Add words or a text" form, or the Sanchaya contact page). Contributions go in `data/words.json`, credited by name.
- Both load only when a card opens (`words/`, one small file per two-letter code prefix), rebuilt weekly.
- Sounds on each language card: phoneme inventories from PHOIBLE 2.0.1 for 2,078 languages (2,990 inventories). Consonants are grouped by how they are made (plosives, nasals, affricates, fricatives, trills and taps, laterals, approximants, clicks) and ordered front to back as in an IPA chart, then vowels and tones; marginal sounds in brackets. Where PHOIBLE keeps several inventories (Kannada has 2, Basque 8), buttons switch between them. Each links to its PHOIBLE page for allophones and references.
- Grammar on each language card: WALS (2,439 languages) and Grambank (2,422), 3,395 languages in all. A short table of the features linguists look for first (word order, adpositions, genitive, adjective and relative clause order, prefixing or suffixing, cases, alignment, gender, tone, plural, inclusive and exclusive "we", numeral classifiers, evidentials), each with its source, then every coded feature under Show all, WALS grouped by area. Cards say plainly when a source has no data.
- Main list: how many of the languages shown have sounds and grammar. Did you know?: the most consonants (East Taa, 130), one of the smallest sound systems (Pirahã), how many languages use tone, and the most common word order (SOV, as in Kannada).
- The nightly refresh fetches the latest PHOIBLE, WALS and Grambank releases.
- Fix: the dialects card in Did you know? showed "[object Object]" in place of the count. It now reads "Japanese has the most, 119, among them Aizu, Akita, Banshū."
- Search shows dialects alongside languages. As you type, a list under the box shows matching languages and dialects, each dialect labelled with its language (ಉಪಭಾಷೆ · dialect of Kannada). Pressing Enter on a name that is not exact opens a results page with two sections, Languages and Dialects, instead of jumping to the first language. Keyboard: arrows to move, Enter to open, Esc to close.
- Dialects for every language on the map, not only India: 13,916 for 3,133 languages from Glottolog (Wikidata's join on the next nightly refresh). Japanese (119), English (115) and Modern Greek (71) have the most; India keeps its Census and cited entries.
- Main list opens with two totals: languages shown and their dialects and varieties, following the filters.
- Search finds dialects: type a dialect's name in English or Kannada (Havyaka, ಕುಂದಗನ್ನಡ, Are Bhashe, Basti) and its language opens at that dialect. The suggestions list dialects too.
- Dialect totals in the India view, in Did you know? and on the sources page; share preview text mentions dialects.

## 2026-12-12
- Dialects and varieties on each language card: 1,344 for 226 languages of India, from Glottolog, Wikidata, Census of India 2011 mother tongues (Statement 1) and a cited list for what they miss. Nested where Glottolog nests them; where sources disagree on dialect or language, both are shown.
- Kannada: 38 dialects and varieties, including Havyaka, Kundagannada, Arebhashe, Dharwad, Mangalore, Mandya, Nanjangudu and Kalaburagi Kannada, and the Kannadoid languages (Badaga, Holiya, Sholaga, Kurumba) with their standing.

## 2026-12-11
- Menu as line icons with short labels (icons only on phones); themes as a palette icon.
- Credit, licences and the Install button pinned at the foot of the side panel; the language list loads as you scroll.
- Language card in boxed sections with line icons; status, speakers and scripts as chips at the top.
- Site name next to the logo follows the interface language.
- Speakers today and over time on each card (Census of India for scheduled languages, Wikidata elsewhere); native names from Wikidata for 1,106 languages.
- Fun facts view (ಸ್ವಾರಸ್ಯ).
- Family tree redrawn as collapsible branches; branch layer on the map.
- India view: Census 1971–2011, endangered India, Brahmi script tree; Constitution, contact-zone and Brahmi tours; all stories in Kannada and English.
- Interface in Kannada, Hindi, English, Tamil, Telugu and Malayalam.
- Licences: data CC BY-SA 4.0, code MIT; CITATION.cff; credit to Omshivaprakash on every page.
- Fixes: Sources page not opening; site name clipped; logo shifting on phones.

## 2026-12-10
- First release: world map of ~8,000 languages from Glottolog with filters by continent, country and state; status, family and script colouring; time travel; globe; family tree; stories; origins and migration theories; findings and RSS; recordings; official records; themes; offline install; nightly refresh.
