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

// Glottolog's own placeholder families: a Bookkeeping or Unattested entry is listed under one, which is not a family of languages.
export const PSEUDO = new Set(['book1242', 'unat1236']);
// Language-level entries the map leaves out, by Glottolog category, with a short reason the card shows.
export const OFF_MAP = { Bookkeeping: 'b', Unattested: 'u' };

export function build(languages, values, version) {
  const V = {};
  for (const v of values) (V[v.Language_ID] ||= {})[v.Parameter_ID] = v;
  const name = Object.fromEntries(languages.map(l => [l.ID, l.Name]));
  const langs = [], more = [];
  const used = new Set();
  for (const l of languages) {
    if (l.Level !== 'language') continue;
    const v = V[l.ID] || {};
    const cat = v.category?.Value || '';
    // On the map: a language with a place in Glottolog. Everything else at language level (Bookkeeping placeholders,
    // unattested languages, and languages Glottolog gives no place) goes in `more`: searchable, with a card, never drawn at a made-up point.
    const off = !l.Latitude || cat in OFF_MAP;
    const cl = (v.classification?.Value || '').split('/').filter(c => c && !PSEUDO.has(c));
    cl.forEach(c => used.add(c));
    const o = oldest(v.medovertime);
    (off ? more : langs).push({
      id: l.ID, n: l.Name, ...(l.Latitude && { la: +(+l.Latitude).toFixed(3), lo: +(+l.Longitude).toFixed(3) }),
      s: +(v.aes?.Value || 0), // 0 unknown, 1 not endangered … 6 extinct (Agglomerated Endangerment Status)
      ...(v.aes?.Code_ID && v.aes.Source && { sr: v.aes.Source.split(';')[0].replace(/\[.*/, '') }),
      ...(v.aes?.Comment && { sc: v.aes.Comment.slice(0, 220) }),
      ...(l.ISO639P3code && { iso: l.ISO639P3code }),
      m: l.Macroarea, ...(l.Countries && { c: l.Countries }),
      ...(cat && cat !== 'Spoken_L1_Language' && { k: cat.replace(/_/g, ' ') }),
      ...(off && { why: OFF_MAP[cat] || 'p' }), // b Bookkeeping, u unattested, p no place in Glottolog
      cl, ...(o && { y: o.y, r: o.r, rr: o.ref }),
      // First and last year Glottolog records the language in use; the timeline uses them.
      ...(+l.First_Year_Of_Documentation && (!o || +l.First_Year_Of_Documentation < o.y) && { fy: +l.First_Year_Of_Documentation }),
      ...(+l.Last_Year_Of_Documentation && { ly: +l.Last_Year_Of_Documentation }),
    });
  }
  const groups = Object.fromEntries([...used].sort().map(c => [c, name[c] || c]));
  // Glottolog's point for each family and branch (a centre of its languages, not a homeland): drawn as the branching on the map.
  const at = Object.fromEntries(languages.filter(l => used.has(l.ID) && l.Latitude).map(l => [l.ID, [+(+l.Longitude).toFixed(2), +(+l.Latitude).toFixed(2)]]));
  return { version, updated: today(), count: langs.length, groups, gp: at, langs, more };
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

// Wikidata items marked "dialect of" (P4913) a language with a Glottolog code: catches dialects Glottolog doesn't list.
export async function wikidataDialects() {
  const q = `SELECT ?pgc ?d ?gc ?en ?knl ?enw ?knw WHERE { ?p wdt:P1394 ?pgc . ?d wdt:P4913 ?p .
    OPTIONAL { ?d wdt:P1394 ?gc } OPTIONAL { ?d rdfs:label ?en . FILTER(LANG(?en) = "en") } OPTIONAL { ?d rdfs:label ?knl . FILTER(LANG(?knl) = "kn") }
    OPTIONAL { ?enw schema:about ?d; schema:isPartOf <https://en.wikipedia.org/> } OPTIONAL { ?knw schema:about ?d; schema:isPartOf <https://kn.wikipedia.org/> } }`;
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { ...UA, Accept: 'application/sparql-results+json' } });
  if (!r.ok) throw new Error('Wikidata dialects ' + r.status);
  return wikidataDialectRows((await r.json()).results.bindings);
}
export function wikidataDialectRows(bindings) {
  const title = u => u && decodeURIComponent(u.value.split('/wiki/')[1]).replace(/_/g, ' ');
  const out = new Map();
  for (const b of bindings) {
    const q = b.d.value.split('/').pop(), k = b.pgc.value + q;
    if (!out.has(k)) out.set(k, { p: b.pgc.value, q, n: b.en?.value || '', ...(b.gc && { gc: b.gc.value }), ...(b.knl && { nn: b.knl.value }), ...(b.enw && { wp: title(b.enw) }), ...(b.knw && { kn: title(b.knw) }) });
  }
  return [...out.values()].filter(x => x.n);
}

// Dialects and varieties of the mapped languages of India, merged from four sources, each entry naming its sources:
// Dialects of every language on the map: Glottolog's dialect-level languoids, Wikidata "dialect of", the 2011 Census mother-tongue groupings (data/mothertongues.json)
// and a curated, cited list (data/dialects.json). Where the Census or a curated source groups under a language something
// Glottolog counts as a separate language, the entry says so (sep), and the separate language's card shows it (under).
export const key = s => s.toLowerCase().normalize('NFKD').replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^a-z]/g, '');
export function buildDialects(languages, values, langs, { census, curated, wd, wdd, prev } = {}) {
  const onMap = new Set(langs.map(l => l.id));
  const byId = Object.fromEntries(languages.map(l => [l.ID, l]));
  const cls = {};
  for (const v of values) if (v.Parameter_ID === 'classification') cls[v.Language_ID] = v.Value.split('/');
  const old = {};
  for (const [lid, a] of Object.entries(prev?.langs || {})) for (const e of a) old[lid + (e.id || e.q || key(e.n))] = e;
  const out = {}, list = id => (out[id] ||= []);
  const find = (id, e) => (out[id] || []).find(x => (e.id && x.id === e.id) || (e.sep && x.sep === e.sep) || (e.q && x.q === e.q) || key(x.n) === key(e.n)
    || x.n.split('/').some(a => e.n.split('/').some(b => key(a) && key(a) === key(b))));
  const via = (x, v) => { if (!x.via.includes(v)) x.via.push(v); };
  // 1. Glottolog: dialect-level languoids; a dialect of a dialect keeps its parent (p); la/lo where it has its own location.
  for (const l of languages) {
    if (l.Level !== 'dialect' || !onMap.has(l.Language_ID)) continue;
    const up = (cls[l.ID] || []).at(-1), e = { n: l.Name, id: l.ID, ...(up && byId[up]?.Level === 'dialect' && { p: up }), via: ['glottolog'] };
    // A place of its own only where Glottolog gives one; most dialects just repeat their language's point.
    const pl = byId[l.Language_ID];
    if (l.Latitude && pl && (l.Latitude !== pl.Latitude || l.Longitude !== pl.Longitude)) { e.la = +(+l.Latitude).toFixed(3); e.lo = +(+l.Longitude).toFixed(3); }
    const w = wd ? wd[l.ID] : old[l.Language_ID + l.ID];
    for (const k of ['q', 'wp', 'kn', 'nn']) if (w?.[k] && w[k] !== l.Name) e[k] = w[k];
    list(l.Language_ID).push(e);
  }
  // 2. Wikidata "dialect of": merge into a Glottolog dialect with the same code or name, else add.
  const wrows = wdd ?? Object.entries(prev?.langs || {}).flatMap(([p, a]) => a.filter(e => e.via.includes('wikidata') && e.q).map(e => ({ ...e, gc: e.id || e.sep, p })));
  for (const r of wrows) {
    if (!onMap.has(r.p) || r.gc === r.p) continue;
    const own = r.gc && byId[r.gc]?.Level === 'dialect' && byId[r.gc].Language_ID === r.p;
    const e = { n: r.n, q: r.q, ...(own && { id: r.gc }), ...(r.gc && byId[r.gc] && !own && { sep: r.gc, sepn: byId[r.gc].Name }) };
    const x = find(r.p, e);
    if (x) { via(x, 'wikidata'); for (const k of ['q', 'wp', 'kn', 'nn']) if (r[k] && !x[k] && r[k] !== x.n) x[k] = r[k]; }
    else list(r.p).push({ ...e, ...(r.nn && { nn: r.nn }), ...(r.wp && { wp: r.wp }), ...(r.kn && { kn: r.kn }), via: ['wikidata'] });
  }
  // 3. Census 2011 mother tongues grouped under a language (the language's own row and "Others" are not varieties).
  const under = {};
  for (const g of census?.groups || []) {
    if (!g.id || !onMap.has(g.id)) continue;
    for (const [n, c, gc] of g.mt) {
      if (n === 'Others' || gc === g.id || key(n) === key(g.n)) continue;
      const lv = gc && byId[gc]?.Level, e = { n, ...(lv === 'dialect' && byId[gc].Language_ID === g.id && { id: gc }), ...(lv === 'language' && { sep: gc }), ...(lv === 'dialect' && byId[gc].Language_ID !== g.id && { sep: gc }) };
      if (e.sep) e.sepn = byId[gc].Name + (lv === 'dialect' ? ', a dialect of ' + byId[byId[gc].Language_ID].Name : '');
      if (lv === 'language') (under[gc] ||= []).push([g.id, n, c]);
      if (lv === 'dialect' && byId[gc].Language_ID !== g.id) (under[byId[gc].Language_ID] ||= []).push([g.id, n, c]);
      const x = find(g.id, e) || (list(g.id).push({ ...e, via: [] }), out[g.id].at(-1));
      x.sp = [2011, c]; via(x, 'census');
      if (e.sep && !x.sep) { x.sep = e.sep; x.sepn = e.sepn; }
    }
  }
  // 4. Curated, cited entries: add sources and notes to a matching entry, else add.
  for (const [lid, a] of Object.entries(curated?.langs || {})) for (const c of a) {
    const x = find(lid, c);
    if (x) { x.src = [...(x.src || []), ...c.src]; if (c.note) x.note = c.note; if (c.nn && !x.nn) x.nn = c.nn; if (c.sep && !x.sep) x.sep = c.sep; if (c.la != null && x.la == null) { x.la = c.la; x.lo = c.lo; } if (c.n.toLowerCase() !== x.n.toLowerCase()) x.aka = [...new Set([...(x.aka || []), c.n])]; }
    else list(lid).push({ ...c, via: [] });
    const e = find(lid, c);
    if (e.sep && byId[e.sep] && !e.sepn) e.sepn = byId[e.sep].Name;
    if (c.sep) for (const [t, u] of c.src) (under[c.sep] ||= []).push([lid, c.n, 0, t, u]);
  }
  for (const a of Object.values(out)) a.sort((p, q) => p.n.localeCompare(q.n));
  const count = Object.values(out).reduce((t, a) => t + a.length, 0);
  return { updated: today(), count, langs: out, under, census: census && [census.title, census.url] };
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
  const languages = parseCSV(await readFile(join(dir, 'cldf/languages.csv'), 'utf8')), values = parseCSV(await readFile(join(dir, 'cldf/values.csv'), 'utf8'));
  const data = build(languages, values, version);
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
  // Every record gets the same links: the mapped languages and the ones the map leaves out (data.more).
  const all = [...data.langs, ...data.more];
  try { ll = await linguaLibre(new Set(all.map(l => l.iso).filter(Boolean))); console.log('Lingua Libre languages', Object.keys(ll).length); }
  catch (e) { console.log('Commons unreachable, keeping yesterday\'s recordings:', e.message); }
  const keep = Object.fromEntries([...(prev?.langs || []), ...(prev?.more || [])].map(l => [l.id, l]));
  const cldr = JSON.parse(await readFile(new URL('../data/cldr.json', import.meta.url), 'utf8'));
  const india = JSON.parse(await readFile(new URL('../data/india.json', import.meta.url), 'utf8'));
  for (const l of all) {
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
    const nn = (wd ? w?.nn : keep[l.id]?.nn) || c.nn; // offline: keep yesterday's name
    if (nn && nn !== l.n) l.nn = nn;
    const old = keep[l.id];
    if (!admin1 && old?.st && old.la != null && old.la === l.la && old.lo === l.lo) l.st = old.st;
  }
  if (admin1) addStates(all.filter(l => l.la != null), JSON.parse(await readFile(admin1, 'utf8')));
  for (const l of all) delete l.sc2;
  data.scripts = Object.fromEntries([...new Set(all.flatMap(l => l.w || []))].sort().map(s => [s, cldr.scripts[s] || [s, '']]));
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
  // Dialects: Glottolog, Wikidata, the 2011 Census and the curated list (keeps yesterday's Wikidata rows when it can't be reached).
  let wdd = null;
  try { wdd = await wikidataDialects(); console.log('wikidata dialects', wdd.length); } catch (e) { console.log('Wikidata dialects unreachable, keeping yesterday\'s:', e.message); }
  const prevD = await readJSON('dialects.json', null);
  const dial = buildDialects(languages, values, all, { census: JSON.parse(await readFile(new URL('../data/mothertongues.json', import.meta.url), 'utf8')),
    curated: JSON.parse(await readFile(new URL('../data/dialects.json', import.meta.url), 'utf8')), wd, wdd, prev: prevD });
  dial.version = data.version;
  if (prevD && JSON.stringify(prevD.langs) === JSON.stringify(dial.langs)) dial.updated = prevD.updated;
  console.log('dialects', dial.count);
  // Citations go in sources.json, loaded after the map is drawn, so the first load stays small.
  const src = {};
  for (const l of all) {
    const x = {};
    for (const k of SRC) if (k in l) { x[k] = l[k]; delete l[k]; }
    if (Object.keys(x).length) src[l.id] = x;
  }
  // The release name for citations is kept here and moved by scripts/release.mjs once every file of the build is written.
  data.release = dial.release = prev?.release;
  await writeFile('dialects.json', JSON.stringify(dial).replace(/\],"/g, '],\n"'));
  await writeFile('languages.json', JSON.stringify(data));
  await writeFile('sources.json', JSON.stringify(src));
  console.log(`${data.count} languages on the map, ${data.more.length} more without a place on it, ${fresh.length} changes, Glottolog ${version}`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main(process.argv[2] || 'glottolog-cldf', process.argv[3]);
