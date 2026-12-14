// Rebuilds data/cldr.json from a Unicode CLDR JSON release.
// Usage: node scripts/cldr.mjs <dir>
// <dir> holds the unpacked npm packages cldr-core and cldr-localenames-full of the same version, e.g.
//   for p in cldr-core cldr-localenames-full; do mkdir -p $DIR/$p
//     curl -sL https://registry.npmjs.org/$p/-/$p-49.0.0.tgz | tar xz -C $DIR/$p --strip-components=1; done
// Per language (keyed by ISO 639-3): w = scripts (likely script first), nn = name in the language itself,
// of = official status by country. Per script: [English name, Kannada name].
// Anything the new release no longer gives (a native name for a locale its JSON stopped shipping, or a
// retired language code) is kept from the current data/cldr.json, so the site loses nothing on an update.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.argv[2];
if (!root) { console.error('usage: node scripts/cldr.mjs <dir with cldr-core and cldr-localenames-full>'); process.exit(1); }
const read = p => JSON.parse(readFileSync(join(root, p), 'utf8'));
const sup = n => read(`cldr-core/supplemental/${n}.json`).supplemental;
const version = read('cldr-core/package.json').version.replace(/\.0\.0$/, '');
if (read('cldr-localenames-full/package.json').version !== read('cldr-core/package.json').version) throw new Error('cldr-core and cldr-localenames-full versions differ');

const likely = sup('likelySubtags').likelySubtags;
const data = sup('languageData').languageData;
const territories = sup('territoryInfo').territoryInfo;
const to3 = {};
for (const [k, v] of Object.entries(sup('aliases').metadata.alias.languageAlias))
  if (v._reason === 'overlong' && /^[a-z]{3}$/.test(k) && /^[a-z]{2}$/.test(v._replacement)) to3[v._replacement] = k;
const langs = {};
const entry = code => { const k = code.length === 2 ? to3[code] : code; return k && k !== 'und' ? (langs[k] ||= {}) : null; };

// Scripts: the likely script first, then the rest in CLDR's order.
const codes = new Set(Object.keys(likely).filter(k => /^[a-z]{2,3}$/.test(k)));
for (const k of Object.keys(data)) codes.add(k.replace('-alt-secondary', ''));
for (const c of [...codes].sort()) {
  const w = [];
  for (const s of [...(data[c]?._scripts || []), ...(data[`${c}-alt-secondary`]?._scripts || [])]) if (!w.includes(s)) w.push(s);
  const first = likely[c]?.split('-')[1];
  if (first) { if (w.includes(first)) w.splice(w.indexOf(first), 1); w.unshift(first); }
  const e = entry(c);
  if (e && w.length) e.w = w;
}
// Kept by hand from earlier extracts: CLDR's likely script for these is a rare historical one.
const SCRIPTS = { grc: ['Grek'], kaw: ['Bali', 'Java', 'Kawi'] };
for (const [k, w] of Object.entries(SCRIPTS)) if (langs[k]) langs[k].w = w;

// Name in the language itself.
const main = 'cldr-localenames-full/main';
for (const loc of readdirSync(join(root, main))) {
  if (!/^[a-z]{2,3}$/.test(loc)) continue;
  let nn;
  try { nn = read(`${main}/${loc}/languages.json`).main[loc].localeDisplayNames.languages[loc]; } catch {}
  const e = entry(loc);
  if (e && nn) e.nn = nn;
}

// Official status by country; a script-specific row (az_Arab) counts for the language.
const rank = ['official', 'de_facto_official', 'official_regional'];
for (const [t, v] of Object.entries(territories)) for (const [l, p] of Object.entries(v.languagePopulation || {})) {
  if (!p._officialStatus) continue;
  const e = entry(l.split('_')[0]);
  if (!e) continue;
  e.of ||= new Map();
  if (!e.of.has(t) || rank.indexOf(p._officialStatus) < rank.indexOf(e.of.get(t))) e.of.set(t, p._officialStatus);
}
for (const e of Object.values(langs)) if (e.of) e.of = [...e.of].sort((a, b) => a[0] < b[0] ? -1 : 1);

// Keep what the new release dropped.
const out = new URL('../data/cldr.json', import.meta.url);
let prev = { langs: {} };
try { prev = JSON.parse(readFileSync(out, 'utf8')); } catch {}
let keptNames = 0, keptCodes = 0;
for (const [k, p] of Object.entries(prev.langs)) {
  if (k === 'und') continue;
  if (!langs[k]) { langs[k] = p; keptCodes++; }
  else if (p.nn && !langs[k].nn) { langs[k].nn = p.nn; keptNames++; }
}

const names = l => read(`${main}/${l}/scripts.json`).main[l].localeDisplayNames.scripts;
const en = names('en'), kn = names('kn');
const used = [...new Set(Object.values(langs).flatMap(e => e.w || []))].sort();
const result = {
  source: `Unicode CLDR ${version} (likelySubtags, languageData, localeDisplayNames, territoryInfo official status), Unicode License v3`
    + (keptNames || keptCodes ? `; kept from the earlier extract where ${version} has none: ${keptNames} native names, ${keptCodes} retired codes` : ''),
  langs: Object.fromEntries(Object.keys(langs).sort().map(k => {
    const e = langs[k], o = {};
    for (const f of ['w', 'nn', 'of']) if (e[f]) o[f] = e[f];
    return [k, o];
  })),
  scripts: Object.fromEntries(used.map(s => [s, [en[s] || s, kn[s] || '']])),
};
writeFileSync(out, JSON.stringify(result));
console.log(result.source);
console.log(Object.keys(result.langs).length, 'languages,', used.length, 'scripts');
