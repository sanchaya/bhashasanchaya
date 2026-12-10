// Nightly: rebuilds languages.json from a Glottolog CLDF checkout (path in argv[2]) and links each language
// to Wikidata and Wikipedia through Wikidata's Glottolog code property (P1394). Every change since the last
// run (new languages, status changes, new Wikipedia articles) is appended to changes.json, the "new findings" log.
// When Wikidata cannot be reached, yesterday's links are kept.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const today = () => new Date().toISOString().slice(0, 10);
const readJSON = (f, dflt) => readFile(f, 'utf8').then(JSON.parse, () => dflt);

// RFC 4180 CSV: quoted fields may hold commas, doubled quotes and newlines.
export function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { f += '"'; i++; }
      else if (c === '"') q = false;
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [head, ...body] = rows;
  return body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

// The oldest work Glottolog lists among a language's best descriptions over time, with its year and reference id.
export function oldest(med) {
  if (!med?.Source) return null;
  let titles; try { titles = JSON.parse(med.Value); } catch { return null; }
  let best = null;
  med.Source.split(';').forEach((s, i) => {
    const m = s.match(/^(\d+)\[(\d{3,4})\]$/);
    if (m && (!best || +m[2] < best.y)) best = { y: +m[2], ref: m[1], r: (titles[i] || '').replace(/,? ?\{\}/g, '') };
  });
  return best;
}

export function build(languages, values, version) {
  const V = {};
  for (const v of values) (V[v.Language_ID] ||= {})[v.Parameter_ID] = v;
  const name = Object.fromEntries(languages.map(l => [l.ID, l.Name]));
  const langs = [];
  const used = new Set();
  for (const l of languages) {
    if (l.Level !== 'language' || !l.Latitude) continue;
    const v = V[l.ID] || {};
    const cat = v.category?.Value || '';
    if (cat === 'Bookkeeping' || cat === 'Unattested') continue; // Glottolog placeholders, not real languages
    const cl = (v.classification?.Value || '').split('/').filter(Boolean);
    cl.forEach(c => used.add(c));
    const o = oldest(v.medovertime);
    langs.push({
      id: l.ID, n: l.Name, la: +(+l.Latitude).toFixed(3), lo: +(+l.Longitude).toFixed(3),
      s: +(v.aes?.Value || 0), // 0 unknown, 1 not endangered … 6 extinct (Agglomerated Endangerment Status)
      ...(v.aes?.Code_ID && v.aes.Source && { sr: v.aes.Source.split(';')[0].replace(/\[.*/, '') }),
      ...(v.aes?.Comment && { sc: v.aes.Comment.slice(0, 220) }),
      ...(l.ISO639P3code && { iso: l.ISO639P3code }),
      m: l.Macroarea, ...(l.Countries && { c: l.Countries }),
      ...(cat !== 'Spoken_L1_Language' && { k: cat.replace(/_/g, ' ') }),
      cl, ...(o && { y: o.y, r: o.r, rr: o.ref }),
      // First and last year Glottolog records the language in use; the timeline uses them.
      ...(+l.First_Year_Of_Documentation && (!o || +l.First_Year_Of_Documentation < o.y) && { fy: +l.First_Year_Of_Documentation }),
      ...(+l.Last_Year_Of_Documentation && { ly: +l.Last_Year_Of_Documentation }),
    });
  }
  const groups = Object.fromEntries([...used].sort().map(c => [c, name[c] || c]));
  return { version, updated: today(), count: langs.length, groups, langs };
}

// Wikidata: item, English and Kannada Wikipedia article for every item with a Glottolog code.
export async function wikidata() {
  const q = `SELECT ?gc ?item ?en ?kn ?audio WHERE { ?item wdt:P1394 ?gc .
    OPTIONAL { ?item wdt:P51|wdt:P443 ?audio }
    OPTIONAL { ?en schema:about ?item; schema:isPartOf <https://en.wikipedia.org/> }
    OPTIONAL { ?kn schema:about ?item; schema:isPartOf <https://kn.wikipedia.org/> } }`;
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), {
    headers: { 'User-Agent': 'BhashaSanchaya/1.0 (https://github.com/sanchaya; language map)', Accept: 'application/sparql-results+json' } });
  if (!r.ok) throw new Error('Wikidata ' + r.status);
  const out = {};
  const title = u => u && decodeURIComponent(u.value.split('/wiki/')[1]).replace(/_/g, ' ');
  for (const b of (await r.json()).results.bindings) {
    const o = out[b.gc.value] ||= { q: b.item.value.split('/').pop() };
    if (b.en && !o.wp) o.wp = title(b.en);
    if (b.kn && !o.kn) o.kn = title(b.kn);
    if (b.audio) (o.au ||= []).includes(fileName(b.audio.value)) || o.au.push(fileName(b.audio.value));
  }
  return out;
}

const SRC = ['sr', 'sc', 'r', 'rr'];
const UA = { 'User-Agent': 'BhashaSanchaya/1.0 (https://github.com/sanchaya; language map)' };
export const fileName = u => decodeURIComponent(u.split(/Special:FilePath\/|File:/).pop()).replace(/_/g, ' ');

async function commons(params) {
  const r = await fetch('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', ...params }), { headers: UA });
  if (!r.ok) throw new Error('Commons ' + r.status);
  return r.json();
}

// Lingua Libre recordings on Wikimedia Commons, by ISO 639-3 code: a few files per language.
// shortcut: takes the first 5 files of each language category; pick by word list if people want specific words
export async function linguaLibre(isos, per = 5) {
  const cats = [];
  let cont = {};
  do {
    const d = await commons({ list: 'categorymembers', cmtitle: 'Category:Lingua Libre pronunciation by language', cmtype: 'subcat', cmlimit: 500, ...cont });
    cats.push(...d.query.categorymembers.map(c => c.title));
    cont = d.continue || null;
  } while (cont);
  const out = {};
  for (const c of cats) {
    const iso = (c.match(/pronunciation-([a-z]{3})$/) || [])[1];
    if (!iso || !isos.has(iso)) continue;
    const d = await commons({ list: 'categorymembers', cmtitle: c, cmtype: 'file', cmlimit: per });
    out[iso] = d.query.categorymembers.map(f => f.title.replace(/^File:/, ''));
  }
  return out;
}

const STATUS = ['unknown', 'not endangered', 'threatened', 'shifting', 'moribund', 'nearly extinct', 'extinct'];

// What changed between two builds, as dated log entries.
export function diff(prev, next) {
  const d = today(), out = [];
  const old = Object.fromEntries((prev?.langs || []).map(l => [l.id, l]));
  if (!prev?.langs?.length) return out;
  for (const l of next.langs) {
    const o = old[l.id];
    if (!o) out.push({ d, id: l.id, n: l.n, t: 'added', v: 'new in ' + next.version });
    else {
      if (o.s !== l.s) out.push({ d, id: l.id, n: l.n, t: 'status', v: `${STATUS[o.s]} → ${STATUS[l.s]}` });
      if (!o.wp && l.wp) out.push({ d, id: l.id, n: l.n, t: 'wikipedia', v: l.wp });
      if (!o.kn && l.kn) out.push({ d, id: l.id, n: l.n, t: 'kn-wikipedia', v: l.kn });
      if (l.au?.length && !o.au?.length) out.push({ d, id: l.id, n: l.n, t: 'recording', v: l.au[0] });
      if (l.y && (!o.y || l.y < o.y)) out.push({ d, id: l.id, n: l.n, t: 'older source', v: `${l.y}: ${l.r.slice(0, 120)}` });
    }
    delete old[l.id];
  }
  for (const o of Object.values(old)) out.push({ d, id: o.id, n: o.n, t: 'removed', v: 'no longer a mapped language in ' + next.version });
  return out;
}

async function main(dir) {
  const meta = JSON.parse(await readFile(join(dir, 'cldf/cldf-metadata.json'), 'utf8'));
  const version = (meta['dc:title'].match(/Glottolog database ([\d.]+)/) || [])[1] || 'unknown';
  const data = build(parseCSV(await readFile(join(dir, 'cldf/languages.csv'), 'utf8')),
    parseCSV(await readFile(join(dir, 'cldf/values.csv'), 'utf8')), version);
  data.cite = meta['dc:bibliographicCitation'];
  const prev = await readJSON('languages.json', null);
  let wd;
  try { wd = await wikidata(); console.log('wikidata items', Object.keys(wd).length); }
  catch (e) { console.log('Wikidata unreachable, keeping yesterday\'s links:', e.message); }
  let ll;
  try { ll = await linguaLibre(new Set(data.langs.map(l => l.iso).filter(Boolean))); console.log('Lingua Libre languages', Object.keys(ll).length); }
  catch (e) { console.log('Commons unreachable, keeping yesterday\'s recordings:', e.message); }
  const keep = Object.fromEntries((prev?.langs || []).map(l => [l.id, l]));
  for (const l of data.langs) {
    const w = wd ? wd[l.id] : keep[l.id];
    if (w?.q) l.q = w.q;
    if (w?.wp) l.wp = w.wp;
    if (w?.kn) l.kn = w.kn;
    const au = [...new Set([...(wd ? w?.au || [] : []), ...(ll ? ll[l.iso] || [] : []), ...(!wd || !ll ? keep[l.id]?.au || [] : [])])];
    if (au.length) l.au = au.slice(0, 6);
  }
  const log = await readJSON('changes.json', []);
  const fresh = diff(prev, data);
  // shortcut: keeps the newest 2000 findings only; move to dated files if people want the full history
  await writeFile('changes.json', JSON.stringify([...fresh, ...log].slice(0, 2000), null, 0).replace(/},{/g, '},\n{'));
  if (prev && !fresh.length && prev.version === data.version) data.updated = prev.updated;
  // Citations go in sources.json, loaded after the map is drawn, so the first load stays small.
  const src = {};
  for (const l of data.langs) {
    const x = {};
    for (const k of SRC) if (k in l) { x[k] = l[k]; delete l[k]; }
    if (Object.keys(x).length) src[l.id] = x;
  }
  await writeFile('languages.json', JSON.stringify(data));
  await writeFile('sources.json', JSON.stringify(src));
  console.log(`${data.count} languages, ${fresh.length} changes, Glottolog ${version}`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main(process.argv[2] || 'glottolog-cldf');
