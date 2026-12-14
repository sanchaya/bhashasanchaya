// Keeps every hand-written total in step with the data: the link-preview texts in index.html, the opening line of the
// README, and the link-preview picture img/og.png (world map of the languages, coloured by status, with the totals).
// Run after the data changes: node scripts/stats.mjs. It rewrites only what differs, so a run with no new totals
// leaves the files as they were. The picture needs @resvg/resvg-js (npm install --no-save @resvg/resvg-js@2.6.2);
// without it the texts are still updated and the picture is left as it is.
// node scripts/stats.mjs --check: change nothing, exit 1 if anything is out of step (used by the tests).
// --force redraws the picture even when the totals have not moved.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { STATUS } from '../langs.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const at = p => root + p;
const read = p => readFileSync(at(p), 'utf8');
const require = createRequire(import.meta.url);
const num = n => Number(n).toLocaleString('en-IN');

// The totals, from the files the site loads. Languages counts every language Glottolog lists, on the map or not
// (languages.json `more` holds those with no dot), but not its bookkeeping entries, which are retired names and
// codes; the home page counts the same way.
export function totals() {
  const L = JSON.parse(read('languages.json')), D = JSON.parse(read('dialects.json'));
  const off = (L.more || []).filter(l => l.why !== 'b').length;
  return { languages: L.langs.length + off, onMap: L.langs.length, dialects: D.count ?? Object.values(D.langs).reduce((n, a) => n + a.length, 0), langs: L.langs };
}

// The words, one place. A short code from the totals goes on the picture's address, so sites that keep an old
// preview (WhatsApp, X, LinkedIn) fetch the new one when the totals change.
export function texts({ languages, onMap = languages, dialects }) {
  const L = num(languages), M = num(onMap), D = num(dialects), all = onMap >= languages;
  const v = createHash('sha1').update(`${languages}/${onMap}/${dialects}`).digest('hex').slice(0, 8);
  return {
    v,
    tagline: `${L} languages and ${D} dialects of the world, living and lost`,
    meta: {
      'og:description': all
        ? `${L} languages of the world, living and lost, on one map, with ${D} dialects and varieties: filter by continent, country and state, hear them, and cite every source.`
        : `${L} languages of the world, living and lost, ${M} of them on one map, with ${D} dialects and varieties: filter by continent, country and state, hear them, and cite every source.`,
      'og:image:alt': `World map of ${M} languages coloured by status · ${L} languages and ${D} dialects in all · Bhasha Sanchaya`,
      'twitter:description': `${L} languages of the world and ${D} of their dialects, with a map and citable sources.`,
      'og:image': `https://bhasha.sanchaya.net/img/og.png?v=${v}`,
      'twitter:image': `https://bhasha.sanchaya.net/img/og.png?v=${v}`,
    },
    readme: all ? `${L} languages and ${D} dialects and varieties on one map` : `${L} languages, ${M} of them on one map, and ${D} dialects and varieties`,
  };
}

const escAttr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// index.html with the preview tags set; throws if a tag is missing, so a renamed tag is noticed.
export function setMeta(html, meta) {
  for (const [k, v] of Object.entries(meta)) {
    const re = new RegExp(`(<meta (?:property|name)="${escRe(k)}" content=")[^"]*(")`);
    if (!re.test(html)) throw new Error(`index.html has no <meta> for ${k}`);
    html = html.replace(re, `$1${escAttr(v)}$2`);
  }
  return html;
}
// README with the phrase between <!--stats--> and <!--/stats--> set.
export function setReadme(md, phrase) {
  const re = /<!--stats-->[^<]*<!--\/stats-->/;
  if (!re.test(md)) throw new Error('README.md has no <!--stats--> marker');
  return md.replace(re, `<!--stats-->${phrase}<!--/stats-->`);
}

/* The picture: 1200 × 630, the same look as the first hand-made one. */
const W = 1200, H = 630, FRAME = [[34, 73], [1166, 515]];
export function ogSvg({ langs, tagline, tagSize = 26 }) {
  const d3 = require('../vendor/d3.min.js'), topojson = require('../vendor/topojson-client.min.js');
  const world = JSON.parse(read('world.json'));
  const land = topojson.feature(world, world.objects.land), borders = topojson.mesh(world, world.objects.countries, (a, b) => a !== b);
  // Equal Earth, as on the site, fitted to the inhabited world (Antarctica left out) above the name band.
  const frame = { type: 'Feature', geometry: { type: 'MultiPoint', coordinates: [[-180, 0], [180, 0], [0, 83.6], [0, -56]] } };
  const proj = d3.geoEqualEarth().fitExtent(FRAME, frame);
  const path = d3.geoPath(proj), r1 = x => Math.round(x * 10) / 10;
  const pts = langs.map(l => [l, proj([l.lo, l.la])]).filter(([, p]) => p && isFinite(p[0]));
  const dot = ([l, [x, y]]) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="2.6" fill="${(STATUS[l.s] || STATUS[0]).c}"/>`;
  const ring = ([, [x, y]]) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="3.4"/>`;
  const logo = readFileSync(at('img/sanchaya-logo.png')).toString('base64');
  const title = read('scripts/og/title.svg').match(/ d="([^"]+)"/)[1]; // ಭಾಷಾ ಸಂಚಯ, already shaped (see the file)
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="bar" x1="0" x2="1"><stop offset="0" stop-color="#b0327f"/><stop offset="1" stop-color="#4c3c9e"/></linearGradient>
  <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>
  <clipPath id="round"><circle cx="90" cy="546" r="46"/></clipPath>
</defs>
<rect width="${W}" height="${H}" fill="#e4e8f3"/>
<path d="${path(land)}" fill="#fbfaf7"/>
<path d="${path(borders)}" fill="none" stroke="#dcdbe4" stroke-width="0.8"/>
<g fill-opacity="0.85">${pts.filter(([l]) => l.s !== 6).map(dot).join('')}</g>
<g fill="none" stroke="#1a1a2e" stroke-width="1.6">${pts.filter(([l]) => l.s === 6).map(ring).join('')}</g>
<rect y="458" width="${W}" height="62" fill="url(#fade)"/>
<rect y="520" width="${W}" height="${H - 520}" fill="#fff"/>
<rect width="${W}" height="8" fill="url(#bar)"/>
<image x="44" y="500" width="92" height="92" clip-path="url(#round)" xlink:href="data:image/png;base64,${logo}"/>
<path transform="translate(162.5 530)" fill="#6a3aa0" d="${title}"/>
<text x="160" y="585" font-family="Noto Sans" font-size="${tagSize}" fill="#1a1a2e">${tagline.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>
<text x="1156" y="540" text-anchor="end" font-family="JetBrains Mono" font-size="20" fill="#5a3aa0">bhasha</text>
<text x="1156" y="570" text-anchor="end" font-family="JetBrains Mono" font-size="20" fill="#5a3aa0">.sanchaya.net</text>
</svg>`;
}

const FONTS = ['NotoSans-Regular.ttf', 'JetBrainsMono-Regular.ttf'].map(f => at('scripts/og/' + f));
const OPTS = { font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: 'Noto Sans' }, fitTo: { mode: 'original' } };

// The PNG, with the line shrunk if a long total would run into the address on the right.
export function ogPng(Resvg, langs, tagline) {
  const room = 980 - 160; // from the text's start to just before "bhasha.sanchaya.net"
  const probe = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="100"><text x="0" y="50" font-family="Noto Sans" font-size="26">${tagline}</text></svg>`, OPTS);
  const width = probe.getBBox()?.width || 0;
  const tagSize = width > room ? Math.floor(26 * room / width * 10) / 10 : 26;
  return new Resvg(ogSvg({ langs, tagline, tagSize }), OPTS).render().asPng();
}

async function main() {
  const check = process.argv.includes('--check'), force = process.argv.includes('--force');
  const t = totals(), x = texts(t);
  const html = read('index.html'), md = read('README.md');
  let Resvg = null;
  if (!check) try { ({ Resvg } = await import('@resvg/resvg-js')); } catch { console.warn('@resvg/resvg-js is not installed, so img/og.png and its address are left as they are'); }
  // The picture is redrawn when its code in index.html no longer matches the totals. Without the renderer the old
  // address stays, so the next run that has it still sees the picture as out of date and redraws it.
  const drawn = html.match(/og\.png\?v=([0-9a-f]+)/)?.[1];
  const meta = { ...x.meta };
  if (check || !Resvg) for (const k of ['og:image', 'twitter:image']) delete meta[k];
  const html2 = setMeta(html, meta), md2 = setReadme(md, x.readme);
  const changed = [html !== html2 && 'index.html', md !== md2 && 'README.md'].filter(Boolean);
  if (check) {
    if (drawn !== x.v) changed.push('img/og.png');
    if (changed.length) { console.error(`Out of step with the data (${num(t.languages)} languages, ${num(t.dialects)} dialects): ${changed.join(', ')}. Run node scripts/stats.mjs`); process.exit(1); }
    return console.log(`Totals in step: ${num(t.languages)} languages, ${num(t.dialects)} dialects`);
  }
  if (Resvg && (drawn !== x.v || force)) { writeFileSync(at('img/og.png'), ogPng(Resvg, t.langs, x.tagline)); changed.push('img/og.png'); }
  if (html !== html2) writeFileSync(at('index.html'), html2);
  if (md !== md2) writeFileSync(at('README.md'), md2);
  console.log(`${num(t.languages)} languages, ${num(t.dialects)} dialects: ${changed.length ? 'updated ' + changed.join(', ') : 'nothing to change'}`);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
