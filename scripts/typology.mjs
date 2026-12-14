// Sounds and grammar for the language cards, from three CLDF datasets keyed to Glottolog codes:
// PHOIBLE (phoneme inventories), WALS and Grambank (grammar features). Run after refresh.mjs:
//   node scripts/typology.mjs glottolog-cldf phoible wals grambank
// Writes sounds.json and grammar.json (loaded when a card opens) and typology.json (small: who has data, totals, facts).
// Dialect-level codes are rolled up to their language with Glottolog, so a dialect's inventory shows on its language.
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseCSV } from './refresh.mjs';

const csv = async (dir, f) => parseCSV(await readFile(join(dir, 'cldf', f), 'utf8'));
const has = (dir, f) => existsSync(join(dir, 'cldf', f));
// The release tag of a checkout (the workflow clones each dataset at its latest release).
const tag = dir => { try { return execFileSync('git', ['-C', dir, 'describe', '--tags'], { encoding: 'utf8' }).trim(); } catch { return 'latest'; } };

// Glottolog dialect → language, so data keyed to a dialect lands on the language the map shows.
export function rollUp(glottolog, ids) {
  const up = {};
  for (const l of glottolog) if (l.Level === 'dialect' && l.Language_ID) up[l.ID] = l.Language_ID;
  return code => ids.has(code) ? code : ids.has(up[code]) ? up[code] : null;
}

// Last part of a PHOIBLE feature value: complex segments carry one value per part ("+,-"), and the release decides the manner.
const last = v => (v || '').split(',').at(-1);
export const MANNERS = ['plosive', 'nasal', 'affricate', 'fricative', 'trill', 'lateral', 'approximant', 'click', 'other'];
export function manner(f) {
  const v = k => last(f[k]);
  if ((f.click || '').split(',').includes('+')) return 'click'; // any part: clicks with a velar or uvular release are still clicks
  if (v('nasal') === '+') return 'nasal';
  if (v('trill') === '+' || v('tap') === '+') return 'trill';
  if (v('sonorant') === '+') return v('lateral') === '+' ? 'lateral' : v('approximant') === '+' ? 'approximant' : 'other';
  if (v('continuant') === '+') return 'fricative';
  if (v('delayedRelease') === '+') return 'affricate';
  if (v('consonantal') === '+' || v('constrictedGlottis') === '+' || v('spreadGlottis') === '+') return 'plosive';
  return 'other';
}
// Front of the mouth to the back, then voiceless before voiced (by the base letter, so p pʰ b bʰ stay together): an IPA chart row.
export function place(f, voiced = last(f.periodicGlottalSource) === '+') {
  const v = k => last(f[k]);
  let p = 9; // glottal
  if (v('labial') === '+') p = v('labiodental') === '+' ? 1 : 0;
  if (v('coronal') === '+') p = v('anterior') === '+' ? 2 : v('distributed') === '+' ? 4 : 3;
  if (v('dorsal') === '+' && v('labial') !== '+' && v('coronal') !== '+') p = v('front') === '+' ? 5 : v('high') === '+' ? 6 : 7;
  return p * 2 + (voiced ? 1 : 0);
}
// Close to open, front to back, unrounded before rounded.
export function vowelKey(f) {
  const v = k => (f[k] || '').split(',')[0];
  const h = v('high') === '+' ? 0 : v('low') === '+' ? 2 : 1, b = v('front') === '+' ? 0 : v('back') === '+' ? 2 : 1;
  return h * 10 + b * 2 + (v('round') === '+' ? 1 : 0);
}

export function buildSounds({ values, params, contribs, contributors, langs }, find) {
  const P = Object.fromEntries(params.map(p => [p.ID, p]));
  const C = Object.fromEntries(contribs.map(c => [c.ID, c]));
  const byName = Object.fromEntries(params.map(p => [p.Name, p]));
  const base = seg => byName[[...seg.normalize('NFD')][0]];
  const inv = new Map(); // inventory id → { lang, rows }
  let unmatched = new Set();
  const lname = Object.fromEntries(langs.map(l => [l.ID, l.Glottocode || l.ID]));
  for (const v of values) {
    const iid = v.Inventory_ID || v.Contribution_ID, code = find(lname[v.Language_ID] || v.Language_ID);
    if (!code) { unmatched.add(v.Language_ID); continue; }
    if (!inv.has(iid)) inv.set(iid, { lang: code, rows: [] });
    inv.get(iid).rows.push(v);
  }
  const out = {};
  for (const [iid, { lang, rows }] of [...inv].sort((a, b) => +a[0] - +b[0])) {
    const c = C[iid] || {}, groups = {}, vowels = [], tones = [];
    for (const r of rows) {
      const f = P[r.Parameter_ID] || {}, seg = r.Value, shown = r.Marginal === 'true' || r.Marginal === 'TRUE' ? `(${seg})` : seg;
      if (f.SegmentClass === 'vowel') vowels.push([vowelKey(f), seg, shown]);
      else if (f.SegmentClass === 'tone') tones.push([0, seg, shown]);
      else { const b = base(seg); (groups[manner(f)] ||= []).push([b ? place(f, last(b.periodicGlottalSource) === '+') : place(f), seg, shown]); }
    }
    const line = a => a.sort((x, y) => x[0] - y[0] || x[1].length - y[1].length || x[1].localeCompare(y[1])).map(x => x[2]).join(' ');
    (out[lang] ||= []).push({
      i: +iid, d: c.Contributor_ID || c.Inventory_source_ID || '', n: c.Name || '',
      c: Object.fromEntries(MANNERS.filter(m => groups[m]).map(m => [m, line(groups[m])])),
      v: line(vowels), t: line(tones),
      k: [+c.count_consonants || 0, +c.count_vowels || 0, +c.count_tones || 0],
    });
  }
  return { langs: out, unmatched: unmatched.size, sources: Object.fromEntries(contributors.map(c => [c.ID, c.Name.trim().replace(/\.$/, '')])) };
}

// Dense encoding: one character per feature, in the order of `f`. '.' is no data, '?' is "not known" (Grambank),
// any other character is the code number in base 36. Several source languages for one map language: the fullest wins.
export function buildFeatures({ values, langs, features }, find, { idOf = v => v.Language_ID } = {}) {
  const fi = new Map(features.map((f, i) => [f, i]));
  const by = {};
  for (const v of values) {
    const i = fi.get(v.Parameter_ID); if (i === undefined) continue;
    const s = (by[idOf(v)] ||= Array(features.length).fill('.'));
    s[i] = v.Value === '?' ? '?' : (+v.Value).toString(36);
  }
  const L = Object.fromEntries(langs.map(l => [l.ID, l]));
  const out = {};
  let unmatched = 0;
  for (const [id, s] of Object.entries(by)) {
    const l = L[id], code = l && find(l.Glottocode || l.ID);
    if (!code) { unmatched++; continue; }
    const n = s.filter(c => c !== '.').length, e = [id, l.Name, s.join('')];
    if (!out[code]) out[code] = { e, n, also: [] };
    else if (n > out[code].n) { out[code].also.push(out[code].e[0]); Object.assign(out[code], { e, n }); }
    else out[code].also.push(id);
  }
  return { langs: Object.fromEntries(Object.entries(out).map(([k, x]) => [k, x.also.length ? [...x.e, x.also] : x.e])), unmatched };
}

const share = (n, t) => Math.round(n / t * 100) + '%';
export function facts(sounds, wals, names) {
  const out = [], PH = ['PHOIBLE 2.0', 'https://phoible.org'], W = ['WALS Online, feature 81A', 'https://wals.info/feature/81A'];
  const all = Object.entries(sounds.langs).flatMap(([id, a]) => a.map(x => ({ id, ...x })));
  if (all.length) {
    const most = all.reduce((a, b) => b.k[0] > a.k[0] ? b : a), few = all.reduce((a, b) => b.k[0] + b.k[1] < a.k[0] + a.k[1] ? b : a);
    out.push({ k: 'ಹೆಚ್ಚು ವ್ಯಂಜನಗಳು', big: String(most.k[0]), id: most.id, t: `${names[most.id]} has the most consonants of any inventory in PHOIBLE: ${most.k[0]}${most.c.click ? `, ${most.c.click.split(' ').length} of them clicks` : ''}.`, src: [`PHOIBLE inventory ${most.i}`, `https://phoible.org/inventories/view/${most.i}`] });
    out.push({ k: 'ಕಡಿಮೆ ಧ್ವನಿಮಾಗಳು', big: String(few.k[0] + few.k[1]), id: few.id, t: `${names[few.id]} has one of the smallest sound systems in PHOIBLE: ${few.k[0]} consonants and ${few.k[1]} vowels.`, src: [`PHOIBLE inventory ${few.i}`, `https://phoible.org/inventories/view/${few.i}`] });
    const ids = Object.keys(sounds.langs), toned = ids.filter(id => sounds.langs[id].some(x => x.k[2] > 0)).length;
    out.push({ k: 'ಟೋನ್ ಭಾಷೆಗಳು', big: share(toned, ids.length), t: `${share(toned, ids.length)} of the ${ids.length.toLocaleString('en-IN')} languages with a sound inventory in PHOIBLE use tone (pitch) to tell words apart.`, src: PH });
  }
  const i81 = wals.f.indexOf('81A');
  if (i81 >= 0) {
    const n = {}; let t = 0;
    for (const [, , s] of Object.values(wals.langs)) { const c = s[i81]; if (c !== '.') { n[c] = (n[c] || 0) + 1; t++; } }
    const name = c => wals.codes['81A'][parseInt(c, 36) - 1], kn = wals.langs.nucl1305?.[2][i81];
    const [top, second] = Object.entries(n).sort((a, b) => b[1] - a[1]);
    if (top && second) out.push({ k: 'ಪದಕ್ರಮ', big: name(top[0]), id: kn === top[0] ? 'nucl1305' : undefined,
      t: `Of the ${t.toLocaleString('en-IN')} languages WALS gives a dominant order of subject, object and verb, ${top[1].toLocaleString('en-IN')} use ${name(top[0])}${kn === top[0] ? ', as Kannada does' : ''}. ${name(second[0])} comes next with ${second[1].toLocaleString('en-IN')}.`, src: W });
  }
  return out;
}

async function main(gdir, pdir, wdir, bdir) {
  const map = JSON.parse(await readFile('languages.json', 'utf8'));
  const every = [...map.langs, ...(map.more || [])]; // languages on the map and the ones it leaves out
  const ids = new Set(every.map(l => l.id)), names = Object.fromEntries(every.map(l => [l.id, l.n]));
  const find = rollUp(await csv(gdir, 'languages.csv'), ids);

  // PHOIBLE: the 2.0.1 release calls inventories "contributions"; newer builds call them "inventories".
  const inv = has(pdir, 'inventories.csv') ? 'inventories.csv' : 'contributions.csv';
  const srcs = has(pdir, 'inventory_sources.csv') ? 'inventory_sources.csv' : 'contributors.csv';
  const params = await csv(pdir, 'parameters.csv');
  const sounds = buildSounds({ values: await csv(pdir, 'values.csv'), params, contribs: await csv(pdir, inv), contributors: await csv(pdir, srcs), langs: await csv(pdir, 'languages.csv') }, find);
  const snd = { version: 'PHOIBLE ' + tag(pdir).replace(/^v/, ''), cite: 'Moran, Steven & McCloy, Daniel (eds.) 2019. PHOIBLE 2.0. https://phoible.org (doi:10.5281/zenodo.2593234)', license: 'CC BY-SA 3.0',
    count: Object.keys(sounds.langs).length, inventories: Object.values(sounds.langs).flat().length, sources: sounds.sources, langs: sounds.langs };

  // WALS: features in chapter order with their area (Phonology, Morphology …) and value names.
  const wp = await csv(wdir, 'parameters.csv'), wc = await csv(wdir, 'codes.csv'), ch = Object.fromEntries((await csv(wdir, 'chapters.csv')).map(c => [c.ID, c]));
  const areas = Object.fromEntries((await csv(wdir, 'areas.csv')).map(a => [a.ID, a.Name]));
  const codes = (rows, sort) => { const o = {}; for (const c of rows) (o[c.Parameter_ID] ||= [])[+(c.Number ?? c.Name) - sort] = c.Name; return o; };
  const wf = wp.map(p => p.ID);
  const wals = buildFeatures({ values: await csv(wdir, 'values.csv'), langs: await csv(wdir, 'languages.csv'), features: wf }, find);
  const wmeta = JSON.parse(await readFile(join(wdir, 'cldf/StructureDataset-metadata.json'), 'utf8'));
  // Grambank: language-level entries win over dialect-level ones (the fullest wins either way).
  const gp = await csv(bdir, 'parameters.csv'), gl = await csv(bdir, 'languages.csv'), gf = gp.map(p => p.ID);
  const gb = buildFeatures({ values: await csv(bdir, 'values.csv'), langs: gl, features: gf }, find);
  const gcodes = {}; for (const c of await csv(bdir, 'codes.csv')) (gcodes[c.Parameter_ID] ||= {})[c.Name] = c.Description;
  const gram = {
    wals: { version: 'WALS Online ' + tag(wdir).replace(/^v/, ''), cite: wmeta['dc:bibliographicCitation'], license: 'CC BY 4.0', count: Object.keys(wals.langs).length,
      f: wf, names: wp.map(p => p.Name), area: wp.map(p => areas[ch[p.Chapter_ID]?.Area_ID] || ''), codes: codes(wc, 1), langs: wals.langs },
    gb: { version: 'Grambank ' + tag(bdir).replace(/^v/, ''), cite: 'Skirgård, Hedvig et al. 2023. Grambank v1.0. https://grambank.clld.org (doi:10.5281/zenodo.7740139)', license: 'CC BY 4.0', count: Object.keys(gb.langs).length,
      f: gf, names: gp.map(p => p.Name), codes: Object.fromEntries(gf.map(f => [f, gcodes[f] || {}])), langs: gb.langs },
  };
  gram.wals.codes = Object.fromEntries(wf.map(f => [f, gram.wals.codes[f] || []]));

  const any = new Set([...Object.keys(wals.langs), ...Object.keys(gb.langs)]);
  const typ = {
    updated: new Date().toISOString().slice(0, 10),
    sounds: { version: snd.version, count: snd.count, inventories: snd.inventories, unmatched: sounds.unmatched },
    wals: { version: gram.wals.version, count: gram.wals.count, unmatched: wals.unmatched },
    gb: { version: gram.gb.version, count: gram.gb.count, unmatched: gb.unmatched },
    grammar: any.size,
    ids: { s: Object.keys(snd.langs).sort(), g: [...any].sort() },
    facts: facts(snd, gram.wals, names),
  };
  const prev = JSON.parse(await readFile('typology.json', 'utf8').catch(() => 'null'));
  if (prev && JSON.stringify({ ...prev, updated: 0 }) === JSON.stringify({ ...typ, updated: 0 })) typ.updated = prev.updated;
  await writeFile('sounds.json', JSON.stringify(snd).replace(/\],"/g, '],\n"'));
  await writeFile('grammar.json', JSON.stringify(gram).replace(/\],"/g, '],\n"'));
  await writeFile('typology.json', JSON.stringify(typ));
  console.log(`sounds: ${snd.count} languages, ${snd.inventories} inventories (${sounds.unmatched} PHOIBLE languages not on the map); WALS ${gram.wals.count} (${wals.unmatched} not on the map); Grambank ${gram.gb.count} (${gb.unmatched} not on the map); grammar for ${any.size}`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main(...process.argv.slice(2, 6));
