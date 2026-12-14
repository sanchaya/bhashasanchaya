// Shared by the page and the tests: status labels, filters and the outbound links each language card shows.
export const STATUS = [
  { en: 'no data', kn: 'ಮಾಹಿತಿ ಇಲ್ಲ', c: '#b9b4c4', desc: 'Glottolog has no endangerment assessment for this language yet.' },
  { en: 'not endangered', kn: 'ಸುರಕ್ಷಿತ', c: '#4b3c9e', desc: 'Spoken by children and passed on: UNESCO “safe”.' },
  { en: 'threatened', kn: 'ಅಪಾಯದಲ್ಲಿ', c: '#8a5cc8', desc: 'Still learned by children, but losing ground: UNESCO “vulnerable”.' },
  { en: 'shifting', kn: 'ಬದಲಾಗುತ್ತಿದೆ', c: '#d06aa8', desc: 'Children no longer learn it at home: UNESCO “definitely endangered”.' },
  { en: 'moribund', kn: 'ಅಳಿವಿನಂಚಿನಲ್ಲಿ', c: '#e0527a', desc: 'Only grandparents and older people speak it: UNESCO “severely endangered”.' },
  { en: 'nearly extinct', kn: 'ಬಹುತೇಕ ಅಳಿದಿದೆ', c: '#c2410c', desc: 'A few elderly speakers remain: UNESCO “critically endangered”.' },
  { en: 'extinct', kn: 'ಅಳಿದುಹೋಗಿದೆ', c: '#1a1a2e', desc: 'No speakers today. Includes dormant languages known from records and being revived.' },
];

// Distinct colours for the biggest families; everything else is grey.
export const FAMILY_COLOURS = ['#6a3aa0', '#0f7c8c', '#c2410c', '#b0327e', '#2f7d32', '#a07a00', '#3355cc', '#8c4f2b', '#d06aa8', '#5b6b00'];

export function visible(l, { status, group, year }) {
  return status.has(l.s) && (!group || l.cl.includes(group)) && (year >= 9999 || firstYear(l) <= year);
}

// When a language enters the record: its first attestation, or else its oldest description.
export const firstYear = l => Math.min(l.fy ?? Infinity, l.y ?? Infinity);

// Extinct languages turn into rings once their last record is past (today: all of them).
export const silent = (l, year) => l.s === 6 && (year >= 9999 || !l.ly || l.ly <= year);

export const commonsFile = f => 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(f.replace(/ /g, '_'));
export const commonsPage = f => 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(f.replace(/ /g, '_'));
// Lingua Libre names files "LL-Q<lang> (<iso>)-<speaker>-<word>.wav": show the word.
export const audioLabel = f => (f.match(/^LL-Q\d+ \([^)]*\)-[^-]+-(.+)\.\w+$/) || [, f.replace(/\.\w+$/, '')])[1];

export const wikidataUrl = l => l.q ? `https://www.wikidata.org/wiki/${l.q}`
  : `https://www.wikidata.org/w/index.php?search=${encodeURIComponent('haswbstatement:P1394=' + l.id)}`;

export function wikipediaUrl(l, lang) {
  const t = lang === 'kn' ? l.kn : l.wp;
  return t ? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(t.replace(/ /g, '_'))}`
    : `https://${lang}.wikipedia.org/w/index.php?search=${encodeURIComponent(l.n + ' language')}`;
}

export const archiveUrl = (l, type = 'texts') => `https://archive.org/search?query=${encodeURIComponent(`"${l.n} language"${l.iso ? ` OR language:${l.iso}` : ''}`)}&and%5B%5D=${encodeURIComponent(`mediatype:"${type}"`)}`;

export const glottologRef = id => `https://glottolog.org/resource/reference/id/${encodeURIComponent(id)}`;

export function citation(l, data, x = {}) {
  const parts = [`${l.n} [${l.id}${l.iso ? ', ' + l.iso : ''}]. In: ${data.cite || 'Glottolog ' + data.version}. https://glottolog.org/resource/languoid/id/${l.id}`];
  if (l.q) parts.push(`Wikidata ${l.q}: https://www.wikidata.org/wiki/${l.q}`);
  if (x.r) parts.push(`Oldest description: ${x.r}`);
  parts.push(`Omshivaprakash. Bhasha Sanchaya (ಭಾಷಾ ಸಂಚಯ): world language map. https://bhasha.sanchaya.net, accessed ${data.updated}. CC BY-SA 4.0.`);
  return parts.join('\n');
}

// Glottolog's macroareas, with the everyday names people type.
export const MACRO = {
  Africa: ['africa', 'african', 'ಆಫ್ರಿಕಾ'],
  Eurasia: ['eurasia', 'asia', 'europe', 'asian', 'european', 'ಏಷ್ಯಾ', 'ಯುರೋಪ್'],
  Papunesia: ['papunesia', 'oceania', 'pacific', 'new guinea', 'ಪೆಸಿಫಿಕ್'],
  Australia: ['australia', 'australian', 'ಆಸ್ಟ್ರೇಲಿಯಾ'],
  'North America': ['north america', 'north american', 'ಉತ್ತರ ಅಮೆರಿಕ'],
  'South America': ['south america', 'south american', 'latin america', 'ದಕ್ಷಿಣ ಅಮೆರಿಕ'],
};

const STATUS_WORDS = [
  [['nearly extinct', 'critically endangered', 'ಬಹುತೇಕ ಅಳಿದ'], [5]],
  [['extinct', 'dead', 'lost', 'dormant', 'gone', 'ಅಳಿದ', 'ಅಳಿದುಹೋದ', 'ಸುಪ್ತ'], [6]],
  [['endangered', 'dying', 'at risk', 'ಅಪಾಯ', 'ಅಳಿವಿನಂಚಿನ'], [2, 3, 4, 5]],
  [['moribund', 'severely endangered'], [4]],
  [['shifting'], [3]],
  [['threatened', 'vulnerable'], [2]],
  [['safe', 'not endangered', 'ಸುರಕ್ಷಿತ'], [1]],
  [['living', 'alive', 'spoken', 'ಜೀವಂತ'], [0, 1, 2, 3, 4, 5]],
];

// Phrases the plain-language search understands, longest first, built from the data itself.
export function vocabulary(data, countryName) {
  const v = [];
  const add = (phrase, f) => phrase && phrase.length > 2 && v.push([phrase.toLowerCase(), f]);
  for (const [phrases, s] of STATUS_WORDS) for (const p of phrases) add(p, { status: s });
  for (const [m, names] of Object.entries(MACRO)) for (const p of [m, ...names]) add(p, { macro: m });
  const codes = new Set(), states = new Set();
  for (const l of data.langs) { (l.c || '').split(';').forEach(c => c && codes.add(c)); if (l.st) states.add(l.st); }
  for (const c of codes) add(countryName(c), { country: c });
  for (const s of states) add(s, { state: s });
  for (const [id, name] of Object.entries(data.groups)) add(name, { group: id });
  for (const [code, [en, kn]] of Object.entries(data.scripts || {})) { add(en + ' script', { script: code }); add(kn, { script: code }); }
  return v.sort((a, b) => b[0].length - a[0].length);
}

// "Dravidian languages extinct before 1900" -> { group, status, year }. Unknown words are ignored.
export function parseQuery(q, vocab) {
  let s = ' ' + q.toLowerCase().replace(/[^\p{L}\p{N}\p{M}\s-]/gu, ' ').replace(/\s+/g, ' ') + ' ';
  const out = {};
  const yr = s.match(/\b(?:before|by|until|ಮೊದಲು)\s+(\d{3,4})\b/) || s.match(/\b(\d{3,4})\s*(?:ಕ್ಕೂ ಮೊದಲು|ರ ಮೊದಲು)/);
  if (yr) { out.year = +yr[1]; s = s.replace(yr[0], ' '); }
  for (const [p, f] of vocab) {
    const i = s.indexOf(' ' + p + ' ');
    if (i < 0) continue;
    for (const k in f) if (!(k in out)) out[k] = f[k];
    s = s.slice(0, i) + ' ' + s.slice(i + p.length + 1);
  }
  return out;
}

// Nested tree of a family from the languages' classification paths, for the radial tree.
export function familyTree(langs, rootId, groups) {
  const root = { id: rootId, name: groups[rootId], children: [] };
  const index = new Map([[rootId, root]]);
  for (const l of langs) {
    const i = l.cl.indexOf(rootId);
    if (i < 0) continue;
    let node = root;
    for (const g of l.cl.slice(i + 1)) {
      if (!index.has(g)) { const n = { id: g, name: groups[g], children: [] }; index.set(g, n); node.children.push(n); }
      node = index.get(g);
    }
    node.children.push({ id: l.id, name: l.n, lang: l });
  }
  return root;
}

// A handful of features a linguist looks for first; the full lists follow in "Show all".
export const KEY_WALS = [['81A', 'ಪದಕ್ರಮ · Subject, object and verb'], ['85A', 'ಪೂರ್ವಸರ್ಗ, ಪರಸರ್ಗ · Adpositions'], ['86A', 'ಷಷ್ಠಿ ಮತ್ತು ನಾಮಪದ · Genitive and noun'], ['87A', 'ಗುಣವಾಚಕ ಮತ್ತು ನಾಮಪದ · Adjective and noun'],
  ['90A', 'ಸಂಬಂಧಸೂಚಕ ಉಪವಾಕ್ಯ · Relative clause and noun'], ['26A', 'ಪ್ರತ್ಯಯಗಳು · Prefixes or suffixes'], ['49A', 'ವಿಭಕ್ತಿಗಳು · Number of cases'], ['98A', 'ಕರ್ತೃ, ಕರ್ಮ · Case alignment of nouns'], ['30A', 'ಲಿಂಗಗಳು · Number of genders'], ['13A', 'ಟೋನ್ · Tone']];
export const KEY_GB = [['GB133', 'ಕ್ರಿಯಾಪದ ಕೊನೆಗೆ · Verb-final order'], ['GB131', 'ಕ್ರಿಯಾಪದ ಮೊದಲು · Verb-initial order'], ['GB074', 'ಪೂರ್ವಸರ್ಗಗಳು · Prepositions'], ['GB075', 'ಪರಸರ್ಗಗಳು · Postpositions'],
  ['GB070', 'ವಿಭಕ್ತಿ ಪ್ರತ್ಯಯ · Case on nouns'], ['GB409', 'ಎರ್ಗೇಟಿವ್ · Ergative case marking'], ['GB044', 'ಬಹುವಚನ · Plural on nouns'], ['GB030', 'ಸರ್ವನಾಮದಲ್ಲಿ ಲಿಂಗ · Gender in he/she'],
  ['GB028', 'ನಾವು: ಒಳಗೊಂಡು, ಹೊರತು · Inclusive and exclusive we'], ['GB057', 'ಸಂಖ್ಯಾ ವರ್ಗಕಗಳು · Numeral classifiers'], ['GB323', 'ಪರೋಕ್ಷ ಆಧಾರ · Marks indirect evidence']];

// Glottolog entries the map leaves out (languages.json `more`): why each has no dot, in Kannada, in English, and what that means.
export const OFF_MAP = {
  b: ['ಲೆಕ್ಕದ ನಮೂದು', 'Bookkeeping entry', 'Glottolog keeps this entry for its own records: usually a name or code that was retired, merged into another language, or found not to be a separate language. It is not counted as a language of its own, so the map does not draw it.'],
  u: ['ದಾಖಲೆ ಇಲ್ಲದ ಭಾಷೆ', 'Unattested language', 'Known only from mentions in other sources, with no words or texts recorded. Some are the languages of uncontacted peoples. It is listed, not drawn as a documented language.'],
  p: ['ಸ್ಥಳ ಗೊತ್ತಿಲ್ಲ', 'No known place', 'Glottolog gives this language no location, so it is listed here instead of being drawn at a guessed point.'],
};
// Glottolog's categories for languages that are not spoken first languages of a community.
export const CATEGORY = {
  Unclassifiable: ['ವರ್ಗೀಕರಿಸಲಾಗದ', 'Unclassifiable'], Pidgin: ['ಪಿಜಿನ್', 'Pidgin'], 'Artificial Language': ['ಕೃತಕ ಭಾಷೆ', 'Artificial language'],
  'Speech Register': ['ಮಾತಿನ ಶೈಲಿ', 'Speech register'], 'Sign Language': ['ಸಂಜ್ಞಾ ಭಾಷೆ', 'Sign language'], 'Mixed Language': ['ಮಿಶ್ರ ಭಾಷೆ', 'Mixed language'],
  Unattested: ['ದಾಖಲೆ ಇಲ್ಲದ ಭಾಷೆ', 'Unattested language'], Bookkeeping: ['ಲೆಕ್ಕದ ನಮೂದು', 'Bookkeeping entry'],
};
// One short English label for a left-out entry: its category, and that it has no dot on the map.
export const offLabel = l => [CATEGORY[l.k]?.[1] || OFF_MAP[l.why]?.[1], l.why === 'p' || l.la == null ? 'no place on the map' : 'not drawn on the map'].filter(Boolean).join(' · ');
