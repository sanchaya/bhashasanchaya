// Stable record ids, permalinks and citations. Shared by the page, the tests and anyone reusing the data.
//
// A record id is a path built from the sources' own ids, so nothing renumbers when the data is rebuilt:
//   <glottocode>                    the language
//   <glottocode>/<kind>[/<key>]     a fact about it, e.g. nucl1305/speakers/2011, nucl1305/dialect/kund1259,
//                                   nucl1305/words/asjp:KANNADA (a word list), nucl1305/text/udhr:kan (a sample text),
//                                   nucl1305/phoible/1734 (a sound inventory), nucl1305/wals/81A, nucl1305/grambank/GB020 (grammar)
// New kinds of data follow the same pattern with the source's own key.
export const SITE = 'https://bhasha.sanchaya.net/';
export const REPO = 'https://github.com/sanchaya/bhashasanchaya';
export const TITLE = 'Bhasha Sanchaya (ಭಾಷಾ ಸಂಚಯ): world language map';
export const AUTHOR = 'Omshivaprakash';
export const PUBLISHER = 'ಸಂಚಯ (Sanchaya)';
export const LICENSE = 'CC BY-SA 4.0';

export const OFFICIAL = { official: 'official language', de_facto_official: 'official in practice', official_regional: 'official in a region' };
const STATUS_EN = ['no data', 'not endangered', 'threatened', 'shifting', 'moribund', 'nearly extinct', 'extinct'];

// "Kundagannada" -> "kundagannada", "Are Bhashe" -> "are-bhashe"; letters in any script are kept.
export const slug = s => String(s || '').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/^-+|-+$/g, '');

// A dialect's key: its Glottolog code, else its Wikidata item, else its name. Every one of these resolves,
// so a link made before a dialect got a Glottolog code keeps working after. An older key that two dialects
// of one language share (Wikidata sometimes gives two dialects one item) resolves to neither, since a
// citation must not open the wrong dialect.
export const dialectKey = e => e.id || e.q || slug(e.n);
export const dialectKeys = e => [e.id, e.q, slug(e.n), ...(e.aka || []).map(slug)].filter(Boolean);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// The small ❝ Cite button beside a fact; the page opens the citation for data-cite.
export const citeBtn = id => ` <button class="cite" data-cite="${esc(id)}" aria-label="ಉಲ್ಲೇಖಿಸಿ · Cite this">❝ ಉಲ್ಲೇಖಿಸಿ · Cite</button>`;

export const rid = (...parts) => parts.filter(p => p != null && p !== '').join('/');
export function parseRid(s) {
  let t = String(s || '').replace(/^#/, '');
  try { t = decodeURIComponent(t); } catch { /* keep as typed */ }
  const [lang = '', kind = '', ...rest] = t.split('/');
  return { lang, kind, key: rest.join('/') };
}
export const permalink = id => SITE + '#' + String(id).split('/').map(encodeURIComponent).join('/');
// Each nightly build that changes the data is tagged data-<release> in the repository.
export const snapshotUrl = (release, file) => release ? `${REPO}/blob/data-${release}/${file}` : '';

const glottolog = id => `https://glottolog.org/resource/languoid/id/${id}`;
const wikidata = q => `https://www.wikidata.org/wiki/${q}`;
const glottologRef = id => `https://glottolog.org/resource/reference/id/${encodeURIComponent(id)}`;
const num = n => Number(n).toLocaleString('en');

// Indian records keyed by kind; a second record of the same kind gets "-2", and so on.
export function indiaKeys(list = []) {
  const seen = {};
  return list.map(x => { seen[x.k] = (seen[x.k] || 0) + 1; return seen[x.k] > 1 ? `${x.k}-${seen[x.k]}` : x.k; });
}

// Speaker counts by key: the Census of India for scheduled languages, Wikidata for the rest (as the card shows them).
// Keys: the year ("2011"), "l2-<year>" for second-language counts, "undated" / "l2-undated" when no year is given.
export function speakerRecords(l, census) {
  const out = [], c = census?.langs?.[l.id];
  if (c) census.years.forEach((y, i) => c.v[i] && out.push({ key: String(y), year: y, n: c.v[i], kind: 'mother tongue', source: ['Census of India', census.url], file: 'data/census.json' }));
  for (const [y, n, k] of l.sp || []) {
    const key = (k === 'L2' ? 'l2-' : '') + (y ?? 'undated');
    if (out.some(r => r.key === key)) continue;
    out.push({ key, year: y, n, kind: k === 'L2' ? 'second language' : k === 'L1' ? 'first language' : '', source: [`Wikidata ${l.q || ''}`.trim(), l.q ? wikidata(l.q) : glottolog(l.id)], file: 'languages.json' });
  }
  return out;
}

// What a record id points to, worked out from the loaded data: { id, title, value, source: [title, url], file }.
// ctx: { data (languages.json), byId (Map of languages), src (sources.json), census (data/census.json), dialects (dialects.json), countryName }
// Returns null when the id doesn't resolve (yet: some files load after the map).
export function record(id, ctx) {
  const { lang, kind, key } = parseRid(id);
  const l = ctx.byId?.get(lang) || ctx.data?.langs?.find(x => x.id === lang) || ctx.data?.more?.find(x => x.id === lang);
  if (!l) return null;
  const g = ctx.data?.groups || {}, x = ctx.src?.[l.id] || {}, cn = ctx.countryName || (c => c);
  const gl = [`Glottolog ${ctx.data?.version || ''}`.trim(), glottolog(l.id)];
  const r = (k, title, value, source, file = 'languages.json') => ({ id: rid(l.id, kind, k), lang: l.id, title: `${l.n}: ${title}`, value, source, file });
  switch (kind) {
    case '': return { id: l.id, lang: l.id, title: `${l.n} [${l.id}${l.iso ? ', ' + l.iso : ''}]`, value: [l.nn, STATUS_EN[l.s], (l.cl || []).map(c => g[c]).join(' > '), l.why && `${l.k || 'no location'} in Glottolog, not on the map`].filter(Boolean).join('; '), source: gl, file: 'languages.json' };
    case 'status': return r('', 'endangerment status', STATUS_EN[l.s] + (x.sc ? ` (“${x.sc}”)` : ''), x.sr ? [`Glottolog reference ${x.sr}`, glottologRef(x.sr)] : gl, x.sr ? 'sources.json' : 'languages.json');
    case 'family': return r('', 'classification', (l.cl || []).length ? l.cl.map(c => g[c] || c).join(' > ') : l.why ? `not classified (${l.k || 'no family in Glottolog'})` : 'isolate', gl);
    case 'place': return l.la == null ? null : r('', 'location', `${l.la}, ${l.lo}${l.st ? '; ' + l.st : ''}${l.c ? '; ' + l.c.split(';').map(cn).join(', ') : ''}`, gl);
    case 'oldest': return l.y ? r('', 'oldest description', `${l.y}${x.r ? ': ' + x.r : ''}`, x.rr ? [`Glottolog reference ${x.rr}`, glottologRef(x.rr)] : gl, 'sources.json') : null;
    case 'script': return l.w?.length ? r('', 'scripts', l.w.map(c => `${ctx.data?.scripts?.[c]?.[0] || c} (${c})`).join(', '), l.q ? [`Wikidata ${l.q} and Unicode CLDR`, wikidata(l.q)] : ['Unicode CLDR', 'https://cldr.unicode.org']) : null;
    case 'speakers': {
      // With no key, the count the card leads with: the latest Census count, else the latest dated first-language count.
      const all = speakerRecords(l, ctx.census), l1 = all.filter(p => !p.key.startsWith('l2-')), cen = l1.filter(p => p.file === 'data/census.json');
      const s = key ? all.find(p => p.key === key) : (cen.length ? cen : l1.some(p => p.year) ? l1.filter(p => p.year) : l1).at(-1);
      return s ? { ...r(s.key, `speakers${s.year ? ' in ' + s.year : ''}${s.kind ? ' (' + s.kind + ')' : ''}`, num(s.n), s.source, s.file), id: rid(l.id, 'speakers', s.key) } : null;
    }
    case 'official': {
      const of = (l.of || []).filter(([c]) => !key || c === key.toUpperCase());
      return of.length ? r(key && key.toUpperCase(), 'official status' + (key ? ' in ' + cn(key.toUpperCase()) : ''), of.map(([c, st]) => `${cn(c)}: ${OFFICIAL[st] || st}`).join('; '), ['Unicode CLDR', 'https://cldr.unicode.org']) : null;
    }
    case 'india': {
      const keys = indiaKeys(l.in), i = keys.indexOf(key), e = l.in?.[i];
      return e ? r(key, `Indian record (${e.k})`, e.t, e.src, 'data/india.json') : null;
    }
    case 'dialect': {
      const a = ctx.dialects?.langs?.[l.id] || [], k2 = slug(key);
      const alias = a.filter(d => dialectKeys(d).includes(key) || dialectKeys(d).includes(k2));
      const e = a.find(d => dialectKey(d) === key) || (alias.length === 1 ? alias[0] : null);
      if (!e) return null;
      const src = e.id ? ['Glottolog', glottolog(e.id)] : e.q ? ['Wikidata ' + e.q, wikidata(e.q)] : e.via?.includes('census') && ctx.dialects?.census ? ctx.dialects.census : e.src?.[0] || gl;
      return { ...r(dialectKey(e), '',  [e.nn && e.nn !== e.n ? e.nn : '', e.sp ? `${num(e.sp[1])} speakers (Census ${e.sp[0]})` : '', e.sep ? `counted as a separate language (${e.sepn || e.sep}) in Glottolog` : ''].filter(Boolean).join('; '), src, 'dialects.json'), id: rid(l.id, 'dialect', dialectKey(e)), title: `${e.n} (dialect or variety of ${l.n})` };
    }
    case 'words': case 'text': {
      // Word lists and texts keep their source's own id (asjp:KANNADA, udhr:kan, sanchaya:…). They live in
      // words/<shard>.json, which loads with the card, so ctx.words(langId) gives { m, entry } once it has.
      const w = ctx.words?.(l.id), list = (kind === 'words' ? w?.entry?.w : w?.entry?.t) || [];
      const e = key ? list.find(x => x.id === key) : list[0];
      if (!e) return null;
      const s = w.m.sources?.[e.id.slice(0, e.id.indexOf(':'))] || {};
      const url = e.src?.[1] || (s.page ? s.page.replace('{id}', encodeURIComponent(e.id.slice(e.id.indexOf(':') + 1))) : s.url);
      const value = kind === 'words' ? `${Object.keys(e.f || {}).length} of ${w.m.concepts?.length || 100} basic meanings${e.dn ? ', dialect ' + e.dn : ''}` : `${e.ti}, ${e.n}`;
      return { ...r(e.id, kind === 'words' ? `basic word list (${e.n}${e.dn ? ', ' + e.dn : ''})` : `sample text (${e.ti}, ${e.n})`, value,
        [[s.cite || s.n, e.by && 'contributed by ' + e.by].filter(Boolean).join(', '), url], `words/${l.id.slice(0, 2)}.json`), id: rid(l.id, kind, e.id) };
    }
    case 'phoible': {
      // PHOIBLE's inventory ids are its own and global; a language with several keeps each. No key: the first, as the card shows.
      const S = ctx.sounds, a = S?.langs?.[l.id] || [], e = key ? a.find(x => String(x.i) === key) : a[0];
      if (!e) return null;
      return { ...r(String(e.i), `sound inventory (${e.n}, PHOIBLE ${e.d})`, `${e.k[0]} consonants, ${e.k[1]} vowels, ${e.k[2]} tones`,
        [`${S.version}, inventory ${e.i} (${S.sources?.[e.d] || e.d})`, `https://phoible.org/inventories/view/${e.i}`], 'sounds.json'), id: rid(l.id, 'phoible', e.i) };
    }
    case 'wals': case 'grambank': {
      // A feature by its source's own id (81A, GB020); no key: the whole coding of this language in that source.
      const G = kind === 'wals' ? ctx.grammar?.wals : ctx.grammar?.gb, e = G?.langs?.[l.id];
      if (!e) return null;
      const name = kind === 'wals' ? 'WALS' : 'Grambank', page = kind === 'wals' ? `https://wals.info/languoid/lect/wals_code_${e[0]}` : `https://grambank.clld.org/languages/${e[0]}`;
      const lang = `${G.version}, coded for “${e[1]}” (${e[0]})`;
      if (!key) return r('', `${name} grammar features`, `${[...e[2]].filter(c => c !== '.').length} of ${G.f.length} features coded`, [lang, page], 'grammar.json');
      const f = G.f.find(x => x.toUpperCase() === key.toUpperCase()), i = G.f.indexOf(f), v = f && (kind === 'wals' ? walsValue(G, f, e[2][i]) : gbValue(G, f, e[2][i]));
      if (!v) return null;
      return { ...r(f, `${name} ${f} (${G.names[i]})`, v, [`${lang}, feature ${f}`, kind === 'wals' ? `https://wals.info/feature/${f}` : `https://grambank.clld.org/parameters/${f}`], 'grammar.json'), id: rid(l.id, kind, f) };
    }
    default: return null;
  }
}

// Feature values as the card shows them. A language's codes are one character per feature: '.' not coded,
// WALS values in base 36 from 1, Grambank '0'/'1'/... or '?' for not known.
export function walsValue(W, f, c) { return c === '.' ? '' : W.codes[f]?.[parseInt(c, 36) - 1] || c; }
export function gbValue(G, f, c) {
  if (c === '.') return ''; if (c === '?') return 'Not known';
  const codes = G.codes[f] || {}, d = codes[c] || c;
  return Object.keys(codes).length === 2 && codes[0] === 'absent' ? (c === '1' ? 'Yes' : 'No') : d.replace(/\.$/, '');
}

// The data release a citation names: the tagged nightly build when there is one, else the Glottolog version and date.
export const releaseLabel = m => m.release ? `data release ${m.release} (Glottolog ${m.version})` : `data of ${m.updated} (Glottolog ${m.version})`;

const bib = s => String(s).replace(/([&%$#_{}])/g, '\\$1');
const ymd = d => String(d || '').slice(0, 10).split('-').map(Number).filter(Boolean);

// One record in four formats. meta: { release, version, updated, accessed } (accessed: YYYY-MM-DD).
export function cite(rec, meta) {
  const url = permalink(rec.id), date = meta.release || meta.updated, year = ymd(date)[0] || '';
  const snap = snapshotUrl(meta.release, rec.file);
  const src = rec.source ? `${rec.source[0]}${rec.source[1] ? ', ' + rec.source[1] : ''}` : '';
  const note = [`Record ${rec.id}`, rec.value && `Value: ${String(rec.value).replace(/\.+$/, '')}`, src && `Original source: ${src}`, snap && `Data snapshot: ${snap}`].filter(Boolean).join('. ') + '.';
  const text = `${AUTHOR}. ${year}. “${rec.title}${/[.?!]$/.test(rec.title) ? '' : '.'}” In ${TITLE}, ${releaseLabel(meta)}. ${PUBLISHER}. ${url} (accessed ${meta.accessed}). ${note} ${LICENSE}.`;
  const key = 'bhashasanchaya:' + rec.id.replace(/[^\w]+/g, '-');
  const bibtex = `@misc{${key},
  author = {${AUTHOR}},
  title = {{${bib(rec.title)}}},
  howpublished = {${bib(TITLE)}},
  publisher = {${bib(PUBLISHER)}},
  year = {${year}},
  version = {${bib(meta.release || meta.updated)}},
  url = {${url}},
  urldate = {${meta.accessed}},
  note = {${bib(note)} ${LICENSE}}
}`;
  const ris = [['TY', 'DATA'], ['ID', rec.id], ['AU', AUTHOR], ['TI', rec.title], ['T2', TITLE], ['PB', PUBLISHER], ['PY', year], ['ET', meta.release || meta.updated],
    ['UR', url], ['Y2', meta.accessed], ['N1', note], ['C1', LICENSE], ['ER', '']].map(([k, v]) => `${k}  - ${v}`).join('\n');
  const csl = JSON.stringify([{ id: rec.id, type: 'dataset', title: rec.title, author: [{ literal: AUTHOR }], 'container-title': TITLE, publisher: PUBLISHER,
    version: meta.release || meta.updated, issued: { 'date-parts': [ymd(date)] }, accessed: { 'date-parts': [ymd(meta.accessed)] }, URL: url, note, license: LICENSE }], null, 2);
  return { text, bibtex, ris, csl, url };
}

// The data build's release name: the date of the build that changed the data, with ".2", ".3" for later builds that day.
export function nextRelease(prev, today, changed) {
  if (prev && !changed) return prev;
  if (!prev || !prev.startsWith(today)) return today;
  const n = +(prev.split('.')[1] || 1);
  return `${today}.${n + 1}`;
}
