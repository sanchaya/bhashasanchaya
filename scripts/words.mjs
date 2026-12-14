// Builds the basic words and sample texts shown on language cards.
//   node scripts/words.mjs <glottolog-cldf dir> <udhr checkout>
// Words: about 100 basic meanings (the ASJP/Holman 2008 Swadesh list, data/concepts.json) from ASJP and other
// Lexibank CLDF datasets, matched by Concepticon ID and joined to the map by Glottolog code. Texts: Article 1 of
// the Universal Declaration of Human Rights from the UDHR in Unicode project, joined by ISO 639-3. Lists and texts
// contributed to Sanchaya (data/words.json) are added last. Output is sharded by the first two letters of the
// language's Glottolog code (words/ab.json …) so a card loads only its own shard; words/meta.json holds the
// meanings, the sources and the totals. Dialect lists sit under their language with the dialect's own code.
import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { parseCSV } from './refresh.mjs';

// CLDF datasets. Only datasets whose metadata carries an open licence that allows reuse with credit are used.
export const DATASETS = [
  { key: 'asjp', repo: 'lexibank/asjp', name: 'ASJP Database', page: 'https://asjp.clld.org/languages/{id}' },
  { key: 'dravlex', repo: 'lexibank/dravlex', name: 'DravLex (Kolipakam et al. 2018)' },
  { key: 'northeuralex', repo: 'lexibank/northeuralex', name: 'NorthEuraLex' },
  { key: 'peirosaustroasiatic', repo: 'lexibank/peirosaustroasiatic', name: 'Peiros, Austro-Asiatic' },
  { key: 'sagartst', repo: 'lexibank/sagartst', name: 'Sino-Tibetan Database of Lexical Cognates (Sagart et al. 2019)' },
  { key: 'lieberherrkhobwa', repo: 'lexibank/lieberherrkhobwa', name: 'Kho-Bwa wordlists (Lieberherr and Bodt 2017)' },
  { key: 'sohartmannchin', repo: 'lexibank/sohartmannchin', name: 'Southern Chin (So-Hartmann 1988)' },
];
export const MAX_LISTS = 20; // per language; the rest are counted and left to the source
export const OPEN = /creativecommons\.org\/(licenses\/by(-sa)?\/|publicdomain\/zero\/)|^CC[- ]BY(-SA)?[- ]4\.0$|^CC0/i;

const shard = id => id.slice(0, 2);
// Lexibank segments are space-separated sounds; "+" and "_" mark word boundaries.
export const formOf = r => (r.Segments ? r.Segments.split(' ').map(s => s === '+' || s === '_' ? ' ' : s).join('').replace(/\s+/g, ' ').trim() : '') || (r.Form || r.Value || '').trim();

// Turns one CLDF wordlist into records keyed by map language: { lang: [{ id, n, g, dn?, f: { index: form } }] }.
// The id is "<source>:<the source's own variety id>", so every list can be cited and found again upstream.
export function wordlists(key, { languages, parameters, forms }, concepts, place) {
  const idx = new Map(concepts.map(([c], i) => [String(c), i]));
  const pidx = new Map(parameters.filter(p => idx.has(p.Concepticon_ID)).map(p => [p.ID, idx.get(p.Concepticon_ID)]));
  const lists = new Map();
  for (const l of languages) {
    const at = place(l.Glottocode);
    if (!at) continue;
    lists.set(l.ID, { id: `${key}:${l.ID}`, n: l.Name.replace(/_/g, ' '), g: l.Glottocode, ...(at.dn ? { dn: at.dn } : {}), f: {}, lang: at.lang });
  }
  for (const r of forms) {
    const w = lists.get(r.Language_ID), i = pidx.get(r.Parameter_ID);
    if (!w || i === undefined) continue;
    const v = formOf(r);
    if (!v) continue;
    const a = w.f[i] ? w.f[i].split(', ') : [];
    if (!a.includes(v) && a.length < 3) w.f[i] = [...a, v].join(', ');
  }
  const out = {};
  for (const w of lists.values()) {
    if (!Object.keys(w.f).length) continue;
    const { lang, ...rec } = w;
    (out[lang] ||= []).push(rec);
  }
  return out;
}

// Article 1 of one UDHR in Unicode XML file, as plain text.
export function article1(xml) {
  const m = xml.match(/<article\s+number=["']1["'][^>]*>([\s\S]*?)<\/article>/);
  if (!m) return '';
  const paras = [...m[1].matchAll(/<para[^>]*>([\s\S]*?)<\/para>/g)].map(p => p[1]);
  const txt = (paras.length ? paras : [m[1].replace(/<title>[\s\S]*?<\/title>/, '')]).join(' ');
  return txt.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/\s+/g, ' ').trim();
}
// The index of translations: one entry per file, with ISO 639-3, BCP 47, script, direction and stage.
export function udhrIndex(xml) {
  return [...xml.matchAll(/<udhr\s([^>]*?)\/>/g)].map(([, a]) => Object.fromEntries([...a.matchAll(/([\w:-]+)=['"]([^'"]*)['"]/g)].map(([, k, v]) => [k, v])));
}

async function getText(url, tries = 3) {
  for (let i = 1; ; i++) {
    try { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return await r.text(); }
    catch (e) { if (i >= tries) throw e; await new Promise(r => setTimeout(r, 2000 * i)); }
  }
}
async function latestTag(repo) {
  try { const r = await fetch(`https://api.github.com/repos/${repo}/releases/latest`); if (r.ok) return (await r.json()).tag_name; } catch { /* fall back */ }
  return 'master';
}
async function dataset(d) {
  const tag = await latestTag(d.repo), base = `https://raw.githubusercontent.com/${d.repo}/${tag}/cldf/`;
  const meta = JSON.parse(await getText(base + 'cldf-metadata.json'));
  const lic = String(meta['dc:license'] || '');
  if (!OPEN.test(lic)) { console.log(`${d.key}: skipped, licence "${lic}" does not allow reuse with credit`); return null; }
  const [languages, parameters, forms] = await Promise.all(['languages.csv', 'parameters.csv', 'forms.csv'].map(f => getText(base + f).then(parseCSV)));
  const cite = String(meta['dc:bibliographicCitation'] || meta['dc:title'] || d.name).replace(/\s+/g, ' ').trim();
  return { languages, parameters, forms, src: { n: d.name, v: tag, cite, lic, url: `https://github.com/${d.repo}${tag === 'master' ? '' : '/releases/tag/' + tag}`, ...(d.page ? { page: d.page } : {}) } };
}

export function texts(index, read, isoToLang) {
  const out = {};
  for (const e of index) {
    const lang = isoToLang.get(e['iso639-3']);
    if (!lang || +e.stage < 2) continue;
    const t = article1(read(e.f));
    if (!t) continue;
    (out[lang] ||= []).push({
      id: `udhr:${e.f}`, n: e.n, ti: 'Article 1', t, l: e.bcp47 || e['iso639-3'], w: e.iso15924, ...(e.dir === 'rtl' ? { dir: 'rtl' } : {}),
      ...(+e.stage < 4 ? { part: 1 } : {}), u: `https://github.com/unicode-org/udhr/blob/main/data/udhr/udhr_${e.f}.xml`,
    });
  }
  return out;
}

// Contributed entries (data/words.json): lists give forms by Concepticon ID, texts give a title and the text.
export function contributed(cur, concepts, place) {
  const idx = new Map(concepts.map(([c], i) => [String(c), i])), lists = {}, txt = {};
  for (const x of cur.lists || []) {
    const at = place(x.g); if (!at) continue;
    const f = {}; for (const [c, v] of Object.entries(x.f || {})) if (idx.has(c) && v) f[idx.get(c)] = v;
    (lists[at.lang] ||= []).push({ id: x.id, n: x.n, g: x.g, ...(at.dn ? { dn: at.dn } : {}), by: x.by, src: x.src, ...(x.w ? { w: x.w } : {}), f });
  }
  for (const x of cur.texts || []) {
    const at = place(x.g); if (!at) continue;
    (txt[at.lang] ||= []).push({ id: x.id, n: x.n, g: x.g, ti: x.ti, t: x.t, l: x.l, by: x.by, src: x.src, ...(x.tr ? { tr: x.tr } : {}), ...(x.dir ? { dir: x.dir } : {}) });
  }
  return { lists, txt };
}

async function main([glotDir, udhrDir]) {
  const data = JSON.parse(await readFile('languages.json', 'utf8'));
  const dialects = JSON.parse(await readFile('dialects.json', 'utf8').catch(() => '{"langs":{}}'));
  const concepts = JSON.parse(await readFile('data/concepts.json', 'utf8'));
  const cur = JSON.parse(await readFile('data/words.json', 'utf8'));
  // Every language record, on the map or not (data.more); a mapped language wins where two share a code.
  const onMap = new Map([...(data.more || []), ...data.langs].map(l => [l.id, l]));
  // Glottolog: a dialect's language, so dialect word lists sit under their language on the card.
  const glot = new Map();
  if (glotDir) for (const r of parseCSV(await readFile(join(glotDir, 'cldf', 'languages.csv'), 'utf8'))) glot.set(r.ID, r);
  for (const [lang, ds] of Object.entries(dialects.langs || {})) for (const e of ds) if (e.id && !glot.has(e.id)) glot.set(e.id, { ID: e.id, Name: e.n, Level: 'dialect', Language_ID: lang });
  const place = g => {
    if (onMap.has(g)) return { lang: g };
    const r = glot.get(g);
    return r?.Level === 'dialect' && onMap.has(r.Language_ID) ? { lang: r.Language_ID, dn: r.Name } : null;
  };

  const prevMeta = JSON.parse(await readFile('words/meta.json', 'utf8').catch(() => 'null'));
  const out = {}, sources = {};
  const add = (by, field) => { for (const [lang, recs] of Object.entries(by)) ((out[lang] ||= {})[field] ||= []).push(...recs); };
  for (const d of DATASETS) {
    let ds;
    try { ds = await dataset(d); } catch (e) { console.log(`${d.key}: not reachable (${e.message}); keeping the last build`); }
    if (ds === undefined && prevMeta?.sources?.[d.key]) { console.log('Keeping old shards: rerun when every source can be reached.'); return; }
    if (!ds) continue;
    sources[d.key] = ds.src;
    const w = wordlists(d.key, ds, concepts, place);
    add(w, 'w');
    console.log(`${d.key}: ${Object.values(w).flat().length} lists for ${Object.keys(w).length} languages`);
  }

  if (udhrDir) {
    const isoToLang = new Map([...(data.more || []), ...data.langs].filter(l => l.iso).map(l => [l.iso, l.id]));
    const dir = join(udhrDir, 'data', 'udhr');
    const files = new Map();
    for (const f of await readdir(dir)) if (/^udhr_.*\.xml$/.test(f)) files.set(f.slice(5, -4), await readFile(join(dir, f), 'utf8'));
    const index = udhrIndex(await readFile(join(dir, 'index.xml'), 'utf8'));
    const t = texts(index, f => files.get(f) || '', isoToLang);
    add(t, 't');
    sources.udhr = { n: 'UDHR in Unicode', cite: 'Universal Declaration of Human Rights, translations collected by the Office of the UN High Commissioner for Human Rights (OHCHR), in XML by the UDHR in Unicode project (Unicode Consortium)', url: 'https://github.com/unicode-org/udhr', lic: 'Not stated by the project; quoted with credit to OHCHR and the project' };
    sources.udhr.en = article1(files.get('eng') || ''); sources.udhr.kn = article1(files.get('kan') || '');
    console.log(`udhr: ${Object.values(t).flat().length} texts for ${Object.keys(t).length} languages`);
  } else if (prevMeta?.sources?.udhr) { console.log('No UDHR checkout given; keeping the last build.'); return; }

  const c = contributed(cur, concepts, place);
  add(c.lists, 'w'); add(c.txt, 't');
  sources.sanchaya = { n: 'Contributed to Sanchaya', cite: 'Word lists and texts contributed by speakers (data/words.json); each entry names its contributor and source', url: 'https://github.com/sanchaya/bhashasanchaya/blob/main/data/words.json', lic: 'CC BY-SA 4.0' };

  // Lists of the language itself first, then dialects; within each, the fullest list first.
  const tally = counts(out, onMap, dialects);
  // Contributed lists always stay; at most MAX_LISTS in all, the number left out is kept in "more".
  for (const v of Object.values(out)) {
    if (!v.w) continue;
    const own = x => x.id.startsWith('sanchaya:') ? 0 : 1;
    v.w.sort((a, b) => own(a) - own(b) || (!!a.dn - !!b.dn) || Object.keys(b.f).length - Object.keys(a.f).length || a.n.localeCompare(b.n));
    if (v.w.length > MAX_LISTS) { v.more = v.w.length - MAX_LISTS; v.w = v.w.slice(0, MAX_LISTS); }
  }

  const shards = {};
  for (const [lang, v] of Object.entries(out)) (shards[shard(lang)] ||= {})[lang] = v;
  await mkdir('words', { recursive: true });
  for (const f of await readdir('words')) if (/^[a-z0-9]{2}\.json$/.test(f) && !shards[f.slice(0, 2)]) await unlink(join('words', f));
  for (const [k, v] of Object.entries(shards)) await writeFile(join('words', k + '.json'), JSON.stringify(v));

  const meta = { version: today(), updated: today(), concepts, sources, counts: tally };
  if (prevMeta && JSON.stringify({ ...prevMeta, version: 0, updated: 0 }) === JSON.stringify({ ...meta, version: 0, updated: 0 })) meta.version = meta.updated = prevMeta.updated;
  await writeFile('words/meta.json', JSON.stringify(meta));
  console.log(JSON.stringify(meta.counts));
}
const today = () => new Date().toISOString().slice(0, 10);

export function counts(out, onMap, dialects) {
  const india = id => (onMap.get(id)?.c || '').split(';').includes('IN');
  const knd = new Set(['nucl1305', ...(dialects.langs?.nucl1305 || []).map(e => e.id).filter(Boolean)]);
  const langsW = new Set(), langsT = new Set(), dialW = new Set();
  let lists = 0, txt = 0;
  for (const [id, v] of Object.entries(out)) {
    for (const w of v.w || []) { lists++; if (w.dn) dialW.add(w.g); else langsW.add(id); }
    for (const _ of v.t || []) txt++;
    if (v.t?.length) langsT.add(id);
  }
  const ind = s => [...s].filter(india).length;
  return {
    languages: onMap.size, withWords: langsW.size, withText: langsT.size, dialectsWithWords: dialW.size, lists, texts: txt,
    india: [...onMap.keys()].filter(india).length, indiaWithWords: ind(langsW), indiaWithText: ind(langsT),
    indiaDialectsWithWords: new Set(Object.entries(out).filter(([id]) => india(id)).flatMap(([, v]) => (v.w || []).filter(w => w.dn).map(w => w.g))).size,
    kannadaLists: (out.nucl1305?.w || []).length, kannadaDialectLists: (out.nucl1305?.w || []).filter(w => w.dn && knd.has(w.g)).length,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2)).catch(e => { console.error(e); process.exit(1); });
