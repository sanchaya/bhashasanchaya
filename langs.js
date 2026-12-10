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
  parts.push(`Accessed via Bhasha Sanchaya, ${data.updated}.`);
  return parts.join('\n');
}
