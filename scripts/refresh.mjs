// Nightly: rebuilds languages.json from a Glottolog CLDF checkout (path in argv[2]) and links each language
// to Wikidata and Wikipedia through Wikidata's Glottolog code property (P1394). Every change since the last
// run (new languages, status changes, new Wikipedia articles) is appended to changes.json, the "new findings" log.
// When Wikidata cannot be reached, yesterday's links are kept.
import { readFile, writeFile } from 'node:fs/promises';
export const CREDIT = 'Omshivaprakash, Bhasha Sanchaya (ಭಾಷಾ ಸಂಚಯ), https://bhasha.sanchaya.net';
export const LICENSE = 'CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/ (credit Omshivaprakash, Bhasha Sanchaya; Glottolog data CC BY 4.0)';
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
  // Glottolog's point for each family and branch (a centre of its languages, not a homeland): drawn as the branching on the map.
  const at = Object.fromEntries(languages.filter(l => used.has(l.ID) && l.Latitude).map(l => [l.ID, [+(+l.Longitude).toFixed(2), +(+l.Latitude).toFixed(2)]]));
  return { version, updated: today(), count: langs.length, groups, gp: at, langs };
}

// Wikidata "replaces" (P1365) and "based on" (P144) between two languages that both have Glottolog codes.
export async function wikidataStages() {
  const q = `SELECT ?to ?from WHERE { ?a wdt:P1394 ?to . ?a wdt:P1365|wdt:P144 ?b . ?b wdt:P1394 ?from }`;
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { ...UA, Accept: 'application/sparql-results+json' } });
  if (!r.ok) throw new Error('Wikidata ' + r.status);
  return (await r.json()).results.bindings.map(b => ({ from: b.from.value, to: b.to.value, via: 'wikidata' }));
}

// Wikidata: item, English and Kannada Wikipedia article for every item with a Glottolog code.
// Speaker counts over time: Wikidata P1098 with its point in time (P585) and first/second-language qualifier (P518).
export function speakers(bindings) {
  const out = {};
  for (const b of bindings) {
    const n = Math.round(+b.n.value); if (!(n > 0)) continue;
    const y = b.t ? +b.t.value.slice(0, b.t.value.startsWith('-') ? 5 : 4) : null;
    const k = b.part?.value.endsWith('/Q125421') ? 'L2' : b.part?.value.endsWith('/Q36870') ? 'L1' : '';
    const a = out[b.gc.value] ||= [];
    if (!a.some(x => x[0] === y && x[1] === n && x[2] === k)) a.push([y, n, k]);
  }
  for (const a of Object.values(out)) a.sort((p, q) => (p[0] ?? 9999) - (q[0] ?? 9999));
  return out;
}
export async function wikidataSpeakers() {
  const q = `SELECT ?gc ?n ?t ?part WHERE { ?item wdt:P1394 ?gc ; p:P1098 ?st . ?st ps:P1098 ?n ; wikibase:rank ?r .
    FILTER(?r != wikibase:DeprecatedRank) OPTIONAL { ?st pq:P585 ?t } OPTIONAL { ?st pq:P518 ?part } }`;
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), {
    headers: { 'User-Agent': 'BhashaSanchaya/1.0 (https://github.com/sanchaya; language map)', Accept: 'application/sparql-results+json' } });
  if (!r.ok) throw new Error('Wikidata speakers ' + r.status);
  return speakers((await r.json()).results.bindings);
}

export async function wikidata() {
  // Grouped so the optional columns don't multiply rows.
  const q = `SELECT ?gc ?item (SAMPLE(?en) AS ?en1) (SAMPLE(?kn) AS ?kn1) (SAMPLE(?native) AS ?nn) (SAMPLE(?own) AS ?own1)
    (GROUP_CONCAT(DISTINCT ?script; separator="|") AS ?w)
    WHERE { ?item wdt:P1394 ?gc .
    OPTIONAL { ?item wdt:P282/wdt:P506 ?script }
    OPTIONAL { ?item wdt:P1705 ?native }
    OPTIONAL { ?item wdt:P424 ?code . ?item rdfs:label ?own . FILTER(LANG(?own) = ?code) }
    OPTIONAL { ?en schema:about ?item; schema:isPartOf <https://en.wikipedia.org/> }
    OPTIONAL { ?kn schema:about ?item; schema:isPartOf <https://kn.wikipedia.org/> } } GROUP BY ?gc ?item`;
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), {
    headers: { 'User-Agent': 'BhashaSanchaya/1.0 (https://github.com/sanchaya; language map)', Accept: 'application/sparql-results+json' } });
  if (!r.ok) throw new Error('Wikidata ' + r.status);
  const out = {};
  const title = u => u && decodeURIComponent(u.value.split('/wiki/')[1]).replace(/_/g, ' ');
  for (const b of (await r.json()).results.bindings) {
    const o = out[b.gc.value] ||= { q: b.item.value.split('/').pop() };
    if (b.en1 && !o.wp) o.wp = title(b.en1);
    if (b.kn1 && !o.kn) o.kn = title(b.kn1);
    if (b.nn && !o.nn) o.nn = b.nn.value;
    if (b.own1 && !o.nn) o.nn = b.own1.value;
    if (b.w?.value) o.w = [...new Set([...(o.w || []), ...b.w.value.split('|')])];
  }
  return out;
}

const SRC = ['sr', 'sc', 'r', 'rr'];

// Point in polygon on plain longitude/latitude, good enough at state scale.
function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const polys = g => g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
export const inPolygon = (x, y, g) => polys(g).some(([outer, ...holes]) => inRing(x, y, outer) && !holes.some(h => inRing(x, y, h)));

function segDist2(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
  return (ax + t * dx - px) ** 2 + (ay + t * dy - py) ** 2;
}

// State or province of each language point, from Natural Earth admin-1 boundaries. Points just off the coast
// (Glottolog points are approximate) take the nearest state within about 50 km.
export function addStates(langs, fc) {
  const fs = fc.features.map(f => {
    let x0 = 180, y0 = 90, x1 = -180, y1 = -90;
    for (const p of polys(f.geometry)) for (const [x, y] of p[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { f, b: [x0, y0, x1, y1] };
  });
  for (const l of langs) {
    const near = fs.filter(({ b }) => l.lo >= b[0] - 0.5 && l.lo <= b[2] + 0.5 && l.la >= b[1] - 0.5 && l.la <= b[3] + 0.5);
    let hit = near.find(({ f, b }) => l.lo >= b[0] && l.lo <= b[2] && l.la >= b[1] && l.la <= b[3] && inPolygon(l.lo, l.la, f.geometry));
    if (!hit) {
      let bd = 0.5 ** 2;
      for (const n of near) for (const p of polys(n.f.geometry)) for (let i = 1; i < p[0].length; i++) {
        const d = segDist2(l.lo, l.la, p[0][i - 1], p[0][i]); if (d < bd) { bd = d; hit = n; }
      }
    }
    if (hit) { l.st = hit.f.properties.name; l.sc2 = hit.f.properties.iso_a2; }
  }
}

// RSS 2.0 feed of the newest findings.
export function rss(log, site = 'https://bhasha.sanchaya.net/') {
  const x = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  const items = log.slice(0, 100).map((c, i) => `<item><title>${x(c.n)}: ${x(c.t)}</title><link>${site}#${x(c.id)}</link><guid isPermaLink="false">${x(c.d + '-' + c.id + '-' + c.t + '-' + i)}</guid><pubDate>${new Date(c.d + 'T00:00:00Z').toUTCString()}</pubDate><description>${x(c.v)}</description></item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>ಭಾಷಾ ಸಂಚಯ · New findings in world languages</title><link>${site}</link><description>Nightly changes to the world's languages from Glottolog, Wikidata, Wikipedia and Wikimedia Commons.</description><language>en</language><copyright>${LICENSE} · ${CREDIT}</copyright>\n${items}\n</channel></rss>\n`;
}
const UA = { 'User-Agent': 'BhashaSanchaya/1.0 (https://github.com/sanchaya; language map)' };
export const fileName = u => decodeURIComponent(u.split(/Special:FilePath\/|File:/).pop()).replace(/_/g, ' ');

// Commons rate-limits bursts: pace the calls and back off on 429.
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function commons(params, tries = 4) {
  await sleep(250);
  const r = await fetch('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', ...params }), { headers: UA });
  if (r.status === 429 && tries > 1) { await sleep(+(r.headers.get('retry-after') || 10) * 1000); return commons(params, tries - 1); }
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
  // The first run that reaches Wikidata or Commons would log every link as new; only log them once a baseline exists.
  const had = k => prev.langs.some(l => l[k]?.length);
  for (const l of next.langs) {
    const o = old[l.id];
    if (!o) out.push({ d, id: l.id, n: l.n, t: 'added', v: 'new in ' + next.version });
    else {
      if (o.s !== l.s) out.push({ d, id: l.id, n: l.n, t: 'status', v: `${STATUS[o.s]} → ${STATUS[l.s]}` });
      if (had('wp') && !o.wp && l.wp) out.push({ d, id: l.id, n: l.n, t: 'wikipedia', v: l.wp });
      if (had('kn') && !o.kn && l.kn) out.push({ d, id: l.id, n: l.n, t: 'kn-wikipedia', v: l.kn });
      if (had('au') && l.au?.length && !o.au?.length) out.push({ d, id: l.id, n: l.n, t: 'recording', v: l.au[0] });
      if (l.y && (!o.y || l.y < o.y)) out.push({ d, id: l.id, n: l.n, t: 'older source', v: `${l.y}: ${l.r.slice(0, 120)}` });
    }
    delete old[l.id];
  }
  for (const o of Object.values(old)) out.push({ d, id: o.id, n: o.n, t: 'removed', v: 'no longer a mapped language in ' + next.version });
  return out;
}

async function main(dir, admin1) {
  const meta = JSON.parse(await readFile(join(dir, 'cldf/cldf-metadata.json'), 'utf8'));
  const version = (meta['dc:title'].match(/Glottolog database ([\d.]+)/) || [])[1] || 'unknown';
  const data = build(parseCSV(await readFile(join(dir, 'cldf/languages.csv'), 'utf8')),
    parseCSV(await readFile(join(dir, 'cldf/values.csv'), 'utf8')), version);
  data.cite = meta['dc:bibliographicCitation'];
  data.credit = CREDIT; data.license = LICENSE;
  const prev = await readJSON('languages.json', null);
  let wd;
  try { wd = await wikidata(); console.log('wikidata items', Object.keys(wd).length); }
  catch (e) { console.log('Wikidata unreachable, keeping yesterday\'s links:', e.message); }
  let sp;
  try { sp = await wikidataSpeakers(); console.log('speaker counts', Object.keys(sp).length); }
  catch (e) { console.log('Wikidata speakers unreachable, keeping yesterday\'s:', e.message); }
  let ll;
  try { ll = await linguaLibre(new Set(data.langs.map(l => l.iso).filter(Boolean))); console.log('Lingua Libre languages', Object.keys(ll).length); }
  catch (e) { console.log('Commons unreachable, keeping yesterday\'s recordings:', e.message); }
  const keep = Object.fromEntries((prev?.langs || []).map(l => [l.id, l]));
  const cldr = JSON.parse(await readFile(new URL('../data/cldr.json', import.meta.url), 'utf8'));
  const india = JSON.parse(await readFile(new URL('../data/india.json', import.meta.url), 'utf8'));
  for (const l of data.langs) {
    const w = wd ? wd[l.id] : keep[l.id];
    if (w?.q) l.q = w.q;
    if (w?.wp) l.wp = w.wp;
    if (w?.kn) l.kn = w.kn;
    const spk = sp ? sp[l.id] : keep[l.id]?.sp;
    if (spk?.length) l.sp = spk.slice(-12);
    // Recordings only from Lingua Libre: Wikidata's audio on language items is mostly the language's name spoken in other languages.
    const au = ll ? ll[l.iso] || [] : (keep[l.id]?.au || []).filter(f => f.includes(`(${l.iso})`));
    if (au.length) l.au = au.slice(0, 6);
    // Scripts and the name in the language itself: Wikidata first, then Unicode CLDR.
    const c = cldr.langs[l.iso] || {};
    const ws = [...new Set([...(w?.w || []), ...(c.w || [])])];
    if (ws.length) l.w = ws;
    if (c.of) l.of = c.of; // official status by country (Unicode CLDR)
    if (india[l.id]) l.in = india[l.id]; // Indian constitutional and official status (curated, cited)
    const nn = (wd ? w?.nn : undefined) || c.nn;
    if (nn && nn !== l.n) l.nn = nn;
    const old = keep[l.id];
    if (!admin1 && old?.st && old.la === l.la && old.lo === l.lo) l.st = old.st;
  }
  if (admin1) addStates(data.langs, JSON.parse(await readFile(admin1, 'utf8')));
  for (const l of data.langs) delete l.sc2;
  data.scripts = Object.fromEntries([...new Set(data.langs.flatMap(l => l.w || []))].sort().map(s => [s, cldr.scripts[s] || [s, '']]));
  const log = await readJSON('changes.json', []);
  const fresh = diff(prev, data);
  // shortcut: keeps the newest 2000 findings only; move to dated files if people want the full history
  // Historical stages: the curated, cited list first, then Wikidata's links between mapped languages.
  const ids = new Set(data.langs.map(l => l.id));
  const curated = JSON.parse(await readFile(new URL('../data/stages.json', import.meta.url), 'utf8'));
  let wst = null;
  try { wst = await wikidataStages(); } catch (e) { console.log('Wikidata stages unreachable, keeping yesterday\'s:', e.message); }
  const oldStages = await readJSON('stages.json', []);
  const st = [...curated, ...(wst ?? oldStages.filter(x => x.via === 'wikidata'))];
  const seen = new Set();
  await writeFile('stages.json', JSON.stringify(st.filter(x => ids.has(x.from) && ids.has(x.to) && !seen.has(x.from + x.to) && seen.add(x.from + x.to)), null, 0).replace(/},{/g, '},\n{'));
  await writeFile('feed.xml', rss([...fresh, ...log]));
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

if (import.meta.url === `file://${process.argv[1]}`) await main(process.argv[2] || 'glottolog-cldf', process.argv[3]);
