// ಭಾಷಾ ಸಂಚಯ: every language in languages.json on a full-screen map (flat or globe). Filters, search, the list,
// a language's card, its family tree, stories and findings all live in one panel beside or below the map.
import { LANGS, translate } from './i18n.js';
import { fillWords, loadedWords, loadWords } from './words.js';
import { STATUS, FAMILY_COLOURS, MACRO, visible, firstYear, silent, commonsFile, commonsPage, audioLabel,
  wikidataUrl, wikipediaUrl, archiveUrl, glottologRef, vocabulary, parseQuery, familyTree, KEY_WALS, KEY_GB, OFF_MAP, CATEGORY, offLabel } from './langs.js';
import { OFFICIAL, record, cite, rid, parseRid, dialectKey, indiaKeys, citeBtn, permalink, slug, LICENSE, walsValue as wv, gbValue as gv } from './cite.js';
import { SIZES, facts as cardFacts, drawCard, sheetHtml, fontsNeeded, fontsCss } from './sharecard.js';

// If a CDN optimiser (e.g. Cloudflare Rocket Loader) deferred the map libraries, wait for them instead of failing.
if (!window.d3 || !window.topojson) await new Promise(res => {
  const t0 = Date.now(), iv = setInterval(() => { if ((window.d3 && window.topojson) || Date.now() - t0 > 15000) { clearInterval(iv); res(); } }, 50);
});
if (!window.d3) document.getElementById('ptitle').textContent = 'The map library did not load. Please reload the page.';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const get = f => fetch(f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });
const countryName = (() => { try { const d = new Intl.DisplayNames(['en'], { type: 'region' }); return c => { try { return d.of(c); } catch { return c; } }; } catch { return c => c; } })();
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = () => matchMedia('(max-width:760px)').matches;
const num = n => n.toLocaleString('en-IN');

const canvas = $('map'), ctx = canvas.getContext('2d');
const F0 = () => ({ status: new Set([0, 1, 2, 3, 4, 5, 6]), group: '', macro: '', country: '', state: '', script: '', year: 9999 });
let state = F0();
// more: Glottolog's language-level entries with no dot on the map (no known place, unattested, bookkeeping), searchable and listed.
let colourBy = 'status', sel = null, data, langs = [], more = [], world, src, stories = [], vocab = [];
let pins = [], bubbles = [], census = null;
// Interface language. Kannada is the source text; other languages are swapped in as the page renders.
let lang = 'kn';
try { lang = localStorage.getItem('bs-lang') || 'kn'; } catch { /* private mode */ }
if (!LANGS.some(([c]) => c === lang)) lang = 'kn';
document.documentElement.lang = lang;
function localise(root) {
  if (root.nodeType === 3) { const v = translate(root.data, lang); if (v !== root.data) root.data = v; return; }
  if (root.nodeType !== 1 || (lang === 'en' && root.closest('[translate=no]'))) return;
  for (const a of ['placeholder', 'aria-label', 'title']) { const v = root.getAttribute(a); if (v) { const t2 = translate(v, lang); if (t2 !== v) root.setAttribute(a, t2); } }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === 3) { if (!(lang === 'en' && n.parentElement.closest('[translate=no]'))) { const v = translate(n.data, lang); if (v !== n.data) n.data = v; } }
    else if (n.hasAttribute('placeholder') || n.hasAttribute('aria-label')) for (const a of ['placeholder', 'aria-label']) { const v = n.getAttribute(a); if (v) { const t2 = translate(v, lang); if (t2 !== v) n.setAttribute(a, t2); } }
  }
}
if (lang !== 'kn') {
  localise(document.body);
  new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') localise(m.target); else m.addedNodes.forEach(localise); } })
    .observe(document.body, { subtree: true, childList: true, characterData: true });
}
// Loading: "hello" in many scripts and a fact from the stories while the files arrive, so a slow connection never looks empty.
// Each: hello, the language's name in its own script, its English name, language code, direction.
const HELLO = [['ನಮಸ್ಕಾರ', 'ಕನ್ನಡ', 'Kannada', 'kn'], ['नमस्ते', 'हिन्दी', 'Hindi', 'hi'], ['வணக்கம்', 'தமிழ்', 'Tamil', 'ta'], ['నమస్కారం', 'తెలుగు', 'Telugu', 'te'],
  ['നമസ്കാരം', 'മലയാളം', 'Malayalam', 'ml'], ['নমস্কার', 'বাংলা', 'Bengali', 'bn'], ['નમસ્તે', 'ગુજરાતી', 'Gujarati', 'gu'], ['ਸਤ ਸ੍ਰੀ ਅਕਾਲ', 'ਪੰਜਾਬੀ', 'Punjabi', 'pa'],
  ['ନମସ୍କାର', 'ଓଡ଼ିଆ', 'Odia', 'or'], ['Bonjour', 'Français', 'French', 'fr'], ['Hola', 'Español', 'Spanish', 'es'], ['Jambo', 'Kiswahili', 'Swahili', 'sw'],
  ['Kia ora', 'Te reo Māori', 'Māori', 'mi'], ['Sawubona', 'isiZulu', 'Zulu', 'zu'], ['こんにちは', '日本語', 'Japanese', 'ja'], ['你好', '中文', 'Chinese', 'zh'],
  ['안녕하세요', '한국어', 'Korean', 'ko'], ['مرحبا', 'العربية', 'Arabic', 'ar', 'rtl'], ['שלום', 'עברית', 'Hebrew', 'he', 'rtl'], ['Привет', 'Русский', 'Russian', 'ru'],
  ['Γεια σου', 'Ελληνικά', 'Greek', 'el'], ['Olá', 'Português', 'Portuguese', 'pt']];
const FUN = [
  'The Halmidi inscription, usually dated to about 450 CE, is often cited as the oldest known inscription in Kannada.',
  'Kavirajamarga, written around 850 CE at the court of Amoghavarsha I, is the oldest surviving literary work in Kannada.',
  'Four big language families share India: Indo-Aryan, Dravidian, Austroasiatic and Tibeto-Burman.',
  'Around 250 BCE Emperor Ashoka had edicts carved across his empire, most in Prakrit in the Brahmi script.',
  'Sumerian, a language isolate with no known relatives, is among the earliest languages ever written.',
  'Hittite, deciphered in 1915, is among the oldest recorded Indo-European languages, a distant relative of Sanskrit and English.',
  'Hebrew became an everyday spoken language again from the late nineteenth century, after centuries mainly of prayer and scholarship.',
  'Cornish stopped being a community language around the end of the eighteenth century and was revived in the twentieth from old texts.',
];
let helloAt = 0, funAt = Math.floor(Math.random() * FUN.length), helloTimer = null;
const sayHello = ([w, n, en, code, dir = 'ltr']) => `data-w="${w}" data-n="${n} · ${en}" lang="${code}" dir="${dir}"`;
const loading = (msg, small = false) => `<div class="loader${small ? ' small' : ''}" role="status"><p class="hello" aria-hidden="true" ${sayHello(HELLO[helloAt])}></p><p class="muted">${msg}</p>${small ? '' : `<p class="fun"><b>ಸ್ವಾರಸ್ಯ · Did you know?</b> <span>${FUN[funAt]}</span></p>`}</div>`;
function spin() {
  if (helloTimer) return;
  let n = 0;
  helloTimer = setInterval(() => {
    const els = document.querySelectorAll('.loader .hello');
    if (!els.length) { clearInterval(helloTimer); helloTimer = null; return; }
    helloAt = (helloAt + 1) % HELLO.length; const [w, name, en, code, dir = 'ltr'] = HELLO[helloAt];
    for (const e of els) { Object.assign(e.dataset, { w, n: `${name} · ${en}` }); e.lang = code; e.dir = dir; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); }
    if (++n % 5 === 0) { funAt = (funAt + 1) % FUN.length; document.querySelectorAll('.loader .fun span').forEach(e => { e.textContent = FUN[funAt]; }); }
  }, 1200);
}
$('pbody').innerHTML = loading('ಲೋಡ್ ಆಗುತ್ತಿದೆ · Loading the languages of the world, from Kannada to Zulu…'); spin();
function renderLangs(push = true) {
  show('langs', 'ಭಾಷೆ · Language', `<div class="themes">${LANGS.map(([c, n]) => `<button data-lang="${c}" aria-pressed="${c === lang}" lang="${c}"><b>${n}</b></button>`).join('')}</div>
    <p class="muted">The interface is written in Kannada and English. Hindi, Tamil, Telugu and Malayalam are first drafts and still need review by native speakers. Stories are told in Kannada and English. More scheduled languages will follow.</p>
    <p><a href="https://github.com/sanchaya/bhashasanchaya/issues/new?template=finding.yml" target="_blank" rel="noopener">＋ Suggest a better translation</a></p>`, { push });
  $('pbody').querySelectorAll('[data-lang]').forEach(b => b.onclick = () => {
    try { localStorage.setItem('bs-lang', b.dataset.lang); } catch { /* private mode */ }
    location.reload(); // the page renders in Kannada first, so a reload is the clean way back from another language
  });
}
let t = d3.zoomIdentity, W = 0, H = 0, globe = false, rot = [-78, -15], shown = [];
// Dialect points: only dialects with a location of their own in Glottolog (or a cited one), drawn as small diamonds.
let dpts = [], showD = true;
try { showD = localStorage.getItem('bs-dialects') !== 'off'; } catch { /* private mode */ }
const placeDialects = () => { for (const d of dpts) [d.x, d.y0] = flat([d.lo, d.la]); };
const flat = d3.geoEqualEarth(), ortho = d3.geoOrthographic().clipAngle(90);
let famColour = () => '#999', scriptColour = () => '#999', famTop = [], scriptTop = [];
// Colours go to the biggest families and scripts among the languages shown, so India's own families get colours of their own.
function paint(list) {
  const top = key => [...d3.rollup(list, v => v.length, key)].filter(([k]) => k).sort((a, b) => b[1] - a[1]).slice(0, FAMILY_COLOURS.length).map(([k]) => k);
  famTop = top(l => l.cl[0]); scriptTop = top(l => l.w?.[0]);
  const fi = new Map(famTop.map((f, i) => [f, FAMILY_COLOURS[i]])), si = new Map(scriptTop.map((x, i) => [x, FAMILY_COLOURS[i]]));
  famColour = l => fi.get(l.cl[0]) || (l.cl.length ? '#b9b4c4' : '#3d3550');
  scriptColour = l => si.get(l.w?.[0]) || '#b9b4c4';
}

/* ---------- filtering ---------- */
const matches = (l, f = state) => visible(l, f) && (!f.macro || l.m === f.macro) && (!f.country || (l.c || '').split(';').includes(f.country))
  && (!f.state || l.st === f.state) && (!f.script || (l.w || []).includes(f.script));
// Canvas can't read light-dark(), so resolve each colour variable through a hidden element.
const probe = document.body.appendChild(Object.assign(document.createElement('i'), { hidden: true }));
const css = v => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; };
const colourOf = l => colourBy === 'family' ? famColour(l) : colourBy === 'script' ? scriptColour(l) : STATUS[l.s].c;

function apply({ fit = false } = {}) {
  let n = 0, gone = 0;
  for (const l of langs) if ((l.on = matches(l))) { n++; if (silent(l, state.year)) gone++; }
  paint(langs.filter(l => l.on));
  const big = $('bigyear');
  big.hidden = state.year >= 9999;
  if (!big.hidden) big.innerHTML = `${state.year}<small>${num(n)} on record · ${num(gone)} fallen silent</small>`;
  chipsBar();
  if (fit) fitTo(langs.filter(l => l.on));
  draw();
  if (view.name === 'list') renderList();
  if (view.name === 'filters') renderFilters();
  if (view.name === 'unmapped') renderUnmapped();
}

const LABEL = {
  group: v => data.groups[v], macro: v => v, country: countryName, state: v => v, script: v => data.scripts[v]?.[0] + ' script',
  year: v => v < 9999 && 'by ' + v,
  status: v => {
    const k = [...v].sort().join('');
    return v.size < 7 && ({ 6: 'extinct', 2345: 'endangered', '012345': 'living', 1: 'not endangered' }[k] || [...v].sort().map(s => STATUS[s].en).join(', '));
  },
};
function chipsBar() {
  const items = Object.entries(LABEL).map(([k, f]) => state[k] && [k, f(state[k])]).filter(x => x && x[1]);
  $('active').innerHTML = items.map(([k, v]) => `<button data-k="${k}" aria-label="Remove filter ${esc(v)}">${esc(v)}</button>`).join('');
  $('fcount').hidden = !items.length; $('fcount').textContent = items.length;
}
$('active').addEventListener('click', e => {
  const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return;
  state[k] = F0()[k]; if (k === 'year') setYear(9999, false); if (k === 'country') state.state = '';
  apply({ fit: true });
});

/* ---------- map drawing ---------- */
function project(l) {
  if (l.la == null) return null; // a listed language with no place: never drawn at a made-up point
  if (!globe) return [t.applyX(l.x), t.applyY(l.y0)];
  if (d3.geoDistance([l.lo, l.la], [-rot[0], -rot[1]]) > Math.PI / 2) return null;
  return ortho([l.lo, l.la]);
}
function resize() {
  const dpr = devicePixelRatio || 1;
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  flat.fitExtent([[8, 70], [W - 8, H - 60]], { type: 'Sphere' });
  for (const l of langs) [l.x, l.y0] = flat([l.lo, l.la]);
  for (const l of more) if (l.la != null) [l.x, l.y0] = flat([l.lo, l.la]);
  placeDialects();
  draw();
}
function draw() {
  if (!W || !langs.length) return;
  const dpr = devicePixelRatio || 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  let path;
  ctx.save();
  if (globe) {
    ortho.rotate(rot).translate([W / 2, H / 2 + 10]).scale(Math.min(W, H - 120) / 2.05 * t.k);
    path = d3.geoPath(ortho, ctx);
  } else { ctx.translate(t.x, t.y); ctx.scale(t.k, t.k); path = d3.geoPath(flat, ctx); }
  const lw = globe ? 1 : 1 / t.k;
  ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = css('--sea'); ctx.fill();
  if (globe) { ctx.strokeStyle = css('--border'); ctx.lineWidth = 1.5; ctx.stroke(); }
  if (world) {
    ctx.beginPath(); path(world.land); ctx.fillStyle = css('--land'); ctx.fill();
    ctx.beginPath(); path(world.borders); ctx.strokeStyle = css('--border'); ctx.lineWidth = 0.7 * lw; ctx.stroke();
  }
  const labels = [...(overlay ? drawOverlay(path, lw) : []), ...pins];
  ctx.restore();
  const r = Math.max(1.8, Math.min(5.5, 2 * Math.sqrt(t.k)));
  const ink = css('--ink');
  shown = [];
  for (const pass of [false, true]) for (const l of langs) {
    if (!l.on || silent(l, state.year) !== pass) continue;
    const p = project(l);
    if (!p || p[0] < -6 || p[1] < -6 || p[0] > W + 6 || p[1] > H + 6) continue;
    shown.push([p[0], p[1], l]);
    ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7);
    if (pass && colourBy === 'status') { ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.stroke(); }
    else { ctx.fillStyle = colourOf(l); ctx.globalAlpha = 0.88; ctx.fill(); ctx.globalAlpha = 1; }
  }
  // Dialect points over the language dots: a diamond outlined in its language's colour; the selected language's are larger and joined to it.
  if (showD && dpts.length) {
    const sp = sel && project(sel), card = css('--card');
    for (const d of dpts) {
      if (!d.l.on) continue;
      const p = project(d);
      if (!p || p[0] < -6 || p[1] < -6 || p[0] > W + 6 || p[1] > H + 6) continue;
      const mine = d.l === sel, s = mine ? r + 3 : r + 0.6;
      if (mine && sp) { ctx.beginPath(); ctx.moveTo(sp[0], sp[1]); ctx.lineTo(p[0], p[1]); ctx.strokeStyle = colourOf(d.l); ctx.globalAlpha = 0.5; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1; }
      shown.push([p[0], p[1], d.l, d.d]);
      ctx.beginPath(); ctx.moveTo(p[0], p[1] - s); ctx.lineTo(p[0] + s, p[1]); ctx.lineTo(p[0], p[1] + s); ctx.lineTo(p[0] - s, p[1]); ctx.closePath();
      ctx.fillStyle = card; ctx.fill(); ctx.strokeStyle = colourOf(d.l); ctx.lineWidth = mine ? 2 : 1.4; ctx.stroke();
    }
  }
  // Census bubbles: area proportional to speakers.
  ctx.font = '600 11px Inter, sans-serif'; ctx.textAlign = 'center';
  for (const [l, rad, name] of bubbles) {
    const p = project(l); if (!p) continue;
    ctx.beginPath(); ctx.arc(p[0], p[1], rad, 0, 7); ctx.fillStyle = '#b0327e'; ctx.globalAlpha = 0.22; ctx.fill(); ctx.globalAlpha = 0.9; ctx.strokeStyle = '#b0327e'; ctx.lineWidth = 1.2; ctx.stroke();
    if (rad > 14) { ctx.fillStyle = ink; ctx.fillText(name, p[0], p[1] + rad + 11); }
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'start';
  if (sel) { const p = project(sel); if (p) {
    ctx.beginPath(); ctx.arc(p[0], p[1], r + 7, 0, 7); ctx.strokeStyle = '#b0327e'; ctx.lineWidth = 3; ctx.stroke();
    // A left-out entry with a Glottolog point: a dashed hollow mark at that point, never a filled dot like a mapped language.
    if (sel.off) { ctx.beginPath(); ctx.arc(p[0], p[1], r + 1, 0, 7); ctx.setLineDash([2, 2]); ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.stroke(); ctx.setLineDash([]); }
  } }
  // Route labels last, on top of the dots, each on its own light plate.
  ctx.font = '600 12px Inter, sans-serif'; ctx.textBaseline = 'middle';
  for (const [lon, lat, text, colour] of labels) {
    const p = globe ? (d3.geoDistance([lon, lat], [-rot[0], -rot[1]]) < Math.PI / 2 && ortho([lon, lat])) : [t.applyX(flat([lon, lat])[0]), t.applyY(flat([lon, lat])[1])];
    if (!p) continue;
    const w = ctx.measureText(text).width;
    ctx.fillStyle = css('--card'); ctx.globalAlpha = 0.9; ctx.fillRect(p[0] + 7, p[1] - 9, w + 8, 18); ctx.globalAlpha = 1;
    ctx.fillStyle = colour; ctx.fillText(text, p[0] + 11, p[1]);
    ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, 7); ctx.fill();
  }
}

/* ---------- descent and migration overlays ---------- */
// overlay = { lines: [{ a, b, d, colour }], labels: [[lon, lat, text, colour]], depth, p } ; p animates 0 → depth
let overlay = null, anim = null;
function drawOverlay(path, lw) {
  const out = [];
  for (const e of overlay.lines) {
    if (e.d > overlay.p) continue;
    const f = Math.min(1, overlay.p - e.d);
    const b = f < 1 ? d3.geoInterpolate(e.a, e.b)(f) : e.b;
    ctx.beginPath(); path({ type: 'LineString', coordinates: [e.a, b] });
    ctx.strokeStyle = e.colour; ctx.lineWidth = (e.w || 2.2) * lw; ctx.globalAlpha = 0.85; ctx.setLineDash(e.dash ? [6 * lw, 4 * lw] : []); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    if (f === 1 && e.arrow) { // arrowhead at the end of a route leg
      const pr = globe ? ortho : flat, A = pr(d3.geoInterpolate(e.a, e.b)(0.92)), B = pr(e.b);
      if (A && B) { const ang = Math.atan2(B[1] - A[1], B[0] - A[0]), s = 9 * lw;
        ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(B[0] - s * Math.cos(ang - 0.45), B[1] - s * Math.sin(ang - 0.45)); ctx.lineTo(B[0] - s * Math.cos(ang + 0.45), B[1] - s * Math.sin(ang + 0.45)); ctx.closePath(); ctx.fillStyle = e.colour; ctx.fill(); }
    }
  }
  for (const l of overlay.labels) if (l[4] <= overlay.p) out.push(l);
  return out;
}
function play(o) {
  cancelAnimationFrame(anim); overlay = { ...o, p: reduced ? o.depth : 0 };
  const t0 = performance.now(), dur = 900 * o.depth;
  const tick = now => { overlay.p = Math.min(o.depth, (now - t0) / dur * o.depth); draw(); if (overlay.p < o.depth) anim = requestAnimationFrame(tick); };
  if (reduced) draw(); else anim = requestAnimationFrame(tick);
}
function clearOverlay() { cancelAnimationFrame(anim); overlay = null; draw(); }
const DEPTH_COLOURS = ['#b0327e', '#8a3a9e', '#6a3aa0', '#4b3c9e', '#3355cc', '#0f7c8c'];
// A family drawn as it branches: from the family's point to each branch's point, down to today's languages.
function descent(rootId, only, colours) {
  const lines = [], seen = new Set();
  let depth = 0;
  for (const l of langs) {
    if (only ? l !== only : !l.cl.includes(rootId)) continue;
    const chain = [...l.cl.slice(l.cl.indexOf(rootId)), l.id].filter(id => id === l.id || data.gp[id]);
    chain.forEach((id, i) => {
      if (!i) return;
      const key = chain[i - 1] + '>' + id; if (seen.has(key)) return; seen.add(key);
      const a = data.gp[chain[i - 1]], b = id === l.id ? [l.lo, l.la] : data.gp[id];
      if (a && b) { lines.push({ a, b, d: i - 1, colour: colours?.get(chain[1]) || DEPTH_COLOURS[Math.min(i - 1, 5)], w: Math.max(0.8, 3 - i * 0.4) }); depth = Math.max(depth, i); }
    });
  }
  const labels = [[...data.gp[rootId], data.groups[rootId], '#b0327e', 0]];
  if (colours) for (const [g, c] of colours) if (data.gp[g]) labels.push([...data.gp[g], data.groups[g] || byId.get(g)?.n, c, 1]);
  if (only) only.cl.slice(only.cl.indexOf(rootId) + 1).forEach((g, i) => data.gp[g] && labels.push([...data.gp[g], data.groups[g], DEPTH_COLOURS[Math.min(i + 1, 5)], i + 1]));
  return { lines, labels, depth: Math.max(1, depth) };
}
function routes(theories) {
  const lines = [], labels = [];
  let depth = 1;
  for (const th of theories) for (const r of th.routes) r.forEach((p, i) => {
    if (p[2]) labels.push([p[0], p[1], p[2], th.colour, Math.max(0, i - 0.05)]);
    if (i) { lines.push({ a: r[i - 1].slice(0, 2), b: p.slice(0, 2), d: i - 1, colour: th.colour, arrow: true, dash: /Minority|Debated|debated/.test(th.standing), w: 3 }); depth = Math.max(depth, i); }
  });
  return { lines, labels, depth };
}

/* ---------- zoom, pan, globe ---------- */
let last = d3.zoomIdentity;
const zoom = d3.zoom().scaleExtent([1, 60]).on('zoom', e => {
  if (globe && e.sourceEvent && e.sourceEvent.type !== 'wheel') {
    rot = [rot[0] + (e.transform.x - last.x) * 0.25 / e.transform.k, Math.max(-85, Math.min(85, rot[1] - (e.transform.y - last.y) * 0.25 / e.transform.k))];
  }
  last = t = e.transform; $('tip').hidden = true; draw();
});
d3.select(canvas).call(zoom).on('dblclick.zoom', null);
const sel3 = () => d3.select(canvas).transition().duration(reduced ? 0 : 700);
$('zin').onclick = () => sel3().call(zoom.scaleBy, 2);
$('zout').onclick = () => sel3().call(zoom.scaleBy, 0.5);
$('zreset').onclick = () => sel3().call(zoom.transform, d3.zoomIdentity);
$('dpts').setAttribute('aria-pressed', showD);
$('dpts').onclick = () => {
  showD = !showD; $('dpts').setAttribute('aria-pressed', showD); draw();
  try { localStorage.setItem('bs-dialects', showD ? 'on' : 'off'); } catch { /* private mode */ }
};
$('globe').onclick = () => {
  globe = !globe; $('globe').setAttribute('aria-pressed', globe);
  d3.select(canvas).call(zoom.transform, d3.zoomIdentity);
  if (sel?.la != null) flyTo(sel); else if (state.group || state.macro || state.country || state.state) fitTo(langs.filter(l => l.on));
};
function flyTo(l, k = 6) {
  if (globe) { rot = [-l.lo, -l.la]; d3.select(canvas).call(zoom.transform, d3.zoomIdentity.scale(Math.min(k / 4, 2.5))); return; }
  sel3().call(zoom.transform, d3.zoomIdentity.translate(W / 2 - l.x * k, (narrow() ? H * 0.38 : H / 2) - l.y0 * k).scale(k));
}
function fitTo(list) {
  if (!list.length) return;
  if (globe) { const c = d3.geoCentroid({ type: 'MultiPoint', coordinates: list.map(l => [l.lo, l.la]) }); rot = [-c[0], -c[1]]; draw(); return; }
  const xs = d3.extent(list, l => l.x), ys = d3.extent(list, l => l.y0);
  const bh = narrow() ? H * 0.5 : H - 140;
  const k = Math.max(1, Math.min(30, 0.85 / Math.max((xs[1] - xs[0] + 1) / W, (ys[1] - ys[0] + 1) / bh)));
  const cx = (xs[0] + xs[1]) / 2, cy = (ys[0] + ys[1]) / 2;
  sel3().call(zoom.transform, d3.zoomIdentity.translate(W / 2 - cx * k, (narrow() ? H * 0.36 : H / 2 + 10) - cy * k).scale(k));
}
function near(e) {
  const [mx, my] = d3.pointer(e, canvas);
  let best = [], bd = 14 ** 2;
  for (const [x, y, l, dn] of shown) { const d = (x - mx) ** 2 + (y - my) ** 2; if (d < bd) { bd = d; best = [l, dn]; } }
  return { l: best[0], d: best[1], mx, my };
}
canvas.addEventListener('pointermove', e => {
  if (e.buttons || e.pointerType === 'touch') return;
  const { l, d, mx, my } = near(e), tip = $('tip');
  tip.hidden = !l; canvas.style.cursor = l ? 'pointer' : '';
  if (l) { tip.textContent = d ? `${d} · ಉಪಭಾಷೆ · dialect of ${l.n}` : `${l.n}${l.nn ? ' · ' + l.nn : ''} · ${STATUS[l.s].en}`; tip.style.left = mx + 'px'; tip.style.top = my + 'px'; }
});
canvas.addEventListener('pointerleave', () => { $('tip').hidden = true; });
canvas.addEventListener('click', e => { const { l, d } = near(e); if (l) select(l, false, d || ''); });

/* ---------- time travel ---------- */
let timer = null;
function setYear(y, redraw = true) {
  $('year').value = Math.min(y, +$('year').max); state.year = y >= +$('year').max ? 9999 : y;
  $('yearOut').textContent = state.year === 9999 ? 'ಇಂದು' : y;
  if (redraw) apply();
}
function stop() { clearInterval(timer); timer = null; $('play').innerHTML = '▶<span> ಕಾಲಯಾನ</span>'; }
$('year').oninput = e => { stop(); setYear(+e.target.value); };
$('play').onclick = () => {
  if (timer) return stop();
  let y = state.year >= 9999 ? +$('year').min : state.year;
  $('play').innerHTML = '❚❚<span> ನಿಲ್ಲಿಸಿ</span>';
  timer = setInterval(() => { y = Math.min(y + (reduced ? 25 : 4), +$('year').max); setYear(y); if (y >= +$('year').max) stop(); }, reduced ? 600 : 100);
};

/* ---------- panel ---------- */
const view = { name: 'list', stack: [] };
const panel = $('panel');
function size(s) { panel.dataset.size = s; }
$('handle').onclick = () => size({ peek: 'half', half: 'full', full: 'peek' }[panel.dataset.size]);
function show(name, title, html, { push = true, open = 'half' } = {}) {
  if (push && view.name !== name) view.stack.push(view.name);
  if (name === 'list') view.stack = [];
  view.name = name;
  if ((name !== 'story' && pins.length) || (name !== 'india' && bubbles.length)) { if (name !== 'story') pins = []; if (name !== 'india') bubbles = []; requestAnimationFrame(draw); }
  $('pback').hidden = !view.stack.length;
  $('ptitle').textContent = title;
  $('pbody').innerHTML = html; $('pbody').scrollTop = 0;
  document.querySelectorAll('.views [data-view]').forEach(b => b.setAttribute('aria-current', b.dataset.view === name || (name === 'story' && b.dataset.view === 'stories')));
  if (narrow() && open && panel.dataset.size === 'peek') size(open);
}
$('pback').onclick = () => { open(view.stack.pop() || 'list', false); };
function open(name, push = true) {
  if (name === 'list') renderList(push);
  else if (name === 'filters') renderFilters(push);
  else if (name === 'stories') renderStories(push);
  else if (name === 'news') renderNews(push);
  else if (name === 'about') renderAbout(push);
  else if (name === 'tree') renderTree(push);
  else if (name === 'themes') renderThemes(push);
  else if (name === 'origins') renderOrigins(push);
  else if (name === 'india') renderIndia(push);
  else if (name === 'facts') renderFacts(push);
  else if (name === 'langs') renderLangs(push);
  else if (name === 'unmapped') renderUnmapped(push);
  else if (name === 'lang' && sel) card(sel, push);
  else if (name === 'search' && lastQ) searchResults(lastQ, push);
  else renderList(push);
}
document.querySelector('.views').addEventListener('click', e => { const v = e.target.closest('[data-view]')?.dataset.view; if (v) open(v); });
$('filtersBtn').onclick = () => { open('filters'); if (narrow()) size('full'); };

/* list: the answer to "which languages are here?" */
let listLimit = 150;
// Totals at the top of the list: the languages shown, and the dialects and varieties listed for them (dialects.json).
const dialectsOf = ls => { let n = 0, m = 0; for (const l of ls) { const a = dialects?.langs[l.id]; if (a) { n += a.length; m++; } } return [n, m]; };
// The same counts as the link previews (scripts/stats.mjs): languages are every matching language, on the map or not,
// leaving out Glottolog's bookkeeping entries (retired names and codes); dialects are every dialect listed for a
// matching entry, bookkeeping entries included, as in dialects.json.
const offMap = () => { const off = more.filter(l => matches(l)); return [off.filter(l => l.why !== 'b'), off.filter(l => l.why === 'b')]; };
const langTotal = on => on.length + offMap()[0].length;
const totalsHtml = on => {
  const [offL, offB] = offMap(), all = on.length + offL.length;
  const [dn, dm] = dialectsOf([...on, ...offL, ...offB]), k = on.includes(byId.get('nucl1305')) && dialects?.langs.nucl1305?.length;
  return `<div class="totals"><p><b>${num(all)}</b><span>ಭಾಷೆಗಳು · ${all === 1 ? 'language' : 'languages'}${all > on.length ? `, ${num(on.length)} on the map` : ''}</span></p>
    ${dialects ? `<p><b>${num(dn)}</b><span>ಉಪಭಾಷೆಗಳು · dialects and varieties</span></p>` : ''}</div>
    ${dialects && dn ? `<p class="muted dline">Dialects are listed for ${num(dm)} of these${k ? `, ${num(k)} for <button data-id="nucl1305">Kannada</button>` : ''}. Search for any dialect by name.${(n => n ? ` ${num(n)} of them have a place of their own, shown on the map as ◇.` : '')(dpts.filter(d => d.l.on).length)}</p>` : ''}
    ${offL.length || offB.length ? `<p class="muted dline">${offL.length ? `<b>${num(offL.length)}</b> of these ${offL.length === 1 ? 'language has' : 'languages have'} no dot on the map: no known place, or unattested.` : ''}${offB.length ? ` Glottolog also keeps <b>${num(offB.length)}</b> bookkeeping ${offB.length === 1 ? 'entry' : 'entries'} (retired names and codes), not counted as languages.` : ''} <button data-act="unmapped">ನಕ್ಷೆಯಲ್ಲಿ ಇಲ್ಲದವು · See them</button></p>` : ''}
    ${typology ? (([a, b]) => `<p class="muted dline">Sound inventories for ${num(a)} of these and grammar features for ${num(b)}, from PHOIBLE, WALS and Grambank. Open a language to see them.</p>`)([on.filter(l => hasTyp.s.has(l.id)).length, on.filter(l => hasTyp.g.has(l.id)).length]) : ''}`;
};
const row = l => `<li><button data-id="${l.id}"><i style="background:${colourOf(l)}"></i><b>${esc(l.n)}</b><em>${esc(l.nn || '')}</em>
      <small>${esc([STATUS[l.s].en, data.groups[l.cl[0]] || 'isolate', l.st || (l.c && countryName(l.c.split(';')[0]))].filter(Boolean).join(' · '))}</small></button></li>`;
// Endless list: the next 150 languages are added as the end of the list scrolls into view.
const moreObs = new IntersectionObserver(es => {
  if (!es.some(e => e.isIntersecting) || view.name !== 'list') return;
  const on = langs.filter(l => l.on).sort((a, b) => a.n.localeCompare(b.n)), next = on.slice(listLimit, listLimit + 150);
  listLimit += next.length;
  $('list').insertAdjacentHTML('beforeend', next.map(row).join(''));
  if (listLimit >= on.length) { moreObs.disconnect(); $('more')?.remove(); } else $('more').textContent = `${num(on.length - listLimit)} more…`;
}, { root: $('pbody'), rootMargin: '400px' });
function renderList(push = false) {
  const on = langs.filter(l => l.on).sort((a, b) => a.n.localeCompare(b.n));
  const where = [state.state, state.country && countryName(state.country), state.macro, state.group && data.groups[state.group]].filter(Boolean)[0];
  const by = d3.rollup(on, v => v.length, l => l.s);
  const total = on.length || 1;
  const html = `
    ${totalsHtml(on)}
    <div class="summary" aria-hidden="true">${[1, 2, 3, 4, 5, 6, 0].map(s => `<i style="width:${(by.get(s) || 0) / total * 100}%;background:${STATUS[s].c}"></i>`).join('')}</div>
    <div class="counts">${[1, 2, 3, 4, 5, 6, 0].filter(s => by.get(s)).map(s => `<span style="--c:${STATUS[s].c}">${num(by.get(s))} ${STATUS[s].en}</span>`).join('')}</div>
    <div class="row">
      <button class="pill solid" data-act="filters">ಶೋಧಕ · Filters</button>
      ${state.group ? `<button class="pill" data-act="tree">ವಂಶವೃಕ್ಷ · Family tree</button>` : ''}
      <select class="pill" id="colourBy" aria-label="Colour the map by">
        ${[['status', 'ಸ್ಥಿತಿ · status'], ['family', 'ಕುಟುಂಬ · family'], ['script', 'ಲಿಪಿ · script']].map(([v, s]) => `<option value="${v}" ${v === colourBy ? 'selected' : ''}>Colour by ${s}</option>`).join('')}
      </select>
    </div>
    ${colourBy !== 'status' ? `<div class="counts">${legendFor(colourBy)}</div>` : ''}
    <ul class="list" id="list">${on.slice(0, listLimit).map(row).join('')}</ul>
    ${on.length > listLimit ? `<p class="more muted" id="more">${num(on.length - listLimit)} more…</p>` : ''}
    ${!on.length ? '<p class="muted">No language matches. Remove a filter above the map.</p>' : ''}`;
  show('list', `${num(langTotal(on))} ${langTotal(on) === 1 ? 'language' : 'languages'}${where ? ' · ' + where : ''}`, html, { push, open: false });
  $('colourBy').onchange = e => { colourBy = e.target.value; apply(); };
  moreObs.disconnect(); if ($('more')) moreObs.observe($('more'));
}
function legendFor(kind) {
  if (kind === 'family') return famTop.map((f, i) => `<span style="--c:${FAMILY_COLOURS[i]}">${esc(data.groups[f])}</span>`).join('') + '<span style="--c:#b9b4c4">other</span>';
  return scriptTop.map((s, i) => `<span style="--c:${FAMILY_COLOURS[i]}">${esc(data.scripts[s][0])}</span>`).join('') + '<span style="--c:#b9b4c4">other or unknown</span>';
}
$('pbody').addEventListener('click', e => {
  const b = e.target.closest('button,[data-id]'); if (!b) return;
  if (b.dataset.cite) citeBox(b.dataset.cite);
  else if (b.dataset.id) { const l = byId.get(b.dataset.id); if (l) select(l, true); }
  else if (b.dataset.act) open(b.dataset.act);
  else if (b.dataset.g) { setFilter('group', b.dataset.g); }
  else if (b.dataset.fly) {
    const [lo, la] = b.dataset.fly.split(',').map(Number), [x, y0] = flat([lo, la]);
    if (!showD) $('dpts').click();
    flyTo({ lo, la, x, y0 }, 10);
  }
});

/* filters */
function setFilter(k, v) {
  state[k] = v;
  if (k === 'macro') { state.country = ''; state.state = ''; }
  if (k === 'country') state.state = '';
  listLimit = 150; apply({ fit: true });
}
function renderFilters(push = false) {
  const base = { ...state };
  const opts = (key, list, label) => list.map(([v, n]) => `<option value="${esc(v)}" ${state[key] === v ? 'selected' : ''}>${esc(label(v))} (${num(n)})</option>`).join('');
  const count = (f, key) => [...d3.rollup(langs.filter(l => matches(l, { ...base, ...f })), v => v.length, key)].filter(([k]) => k);
  const countries = d3.sort([...d3.rollup(langs.filter(l => matches(l, { ...base, country: '', state: '' })).flatMap(l => (l.c || '').split(';').filter(Boolean)), v => v.length, c => c)], ([c]) => countryName(c));
  const states = state.country ? d3.sort(count({ state: '' }, l => l.st), ([s]) => s) : [];
  const fams = count({ group: '' }, l => l.cl[0]).sort((a, b) => b[1] - a[1]);
  const scripts = [...d3.rollup(langs.filter(l => matches(l, { ...base, script: '' })).flatMap(l => l.w || []), v => v.length, s => s)].sort((a, b) => b[1] - a[1]);
  const html = `
    <div class="field"><span>ಖಂಡ · Continent or region</span><div class="chips" id="fMacro">
      <button data-v="" aria-pressed="${!state.macro}">All</button>
      ${Object.keys(MACRO).map(m => `<button data-v="${m}" aria-pressed="${state.macro === m}">${m}</button>`).join('')}</div></div>
    <div class="field"><label for="fCountry">ದೇಶ · Country</label><select id="fCountry"><option value="">All countries</option>${opts('country', countries, countryName)}</select></div>
    ${state.country ? `<div class="field"><label for="fState">ರಾಜ್ಯ · State or province</label><select id="fState"><option value="">All of ${esc(countryName(state.country))}</option>${opts('state', states, s => s)}</select></div>` : ''}
    <div class="field"><label for="fFamily">ಕುಟುಂಬ · Language family</label><select id="fFamily"><option value="">All families</option>
      ${state.group && !fams.some(([f]) => f === state.group) ? `<option value="${esc(state.group)}" selected>${esc(data.groups[state.group])}</option>` : ''}${opts('group', fams, f => data.groups[f])}</select></div>
    <div class="field"><span>ಸ್ಥಿತಿ · Living or lost</span><div class="chips" id="fStatus">
      ${[1, 2, 3, 4, 5, 6, 0].map(s => `<button data-s="${s}" aria-pressed="${state.status.has(s)}"><i style="background:${STATUS[s].c}"></i>${STATUS[s].kn} · ${STATUS[s].en}</button>`).join('')}</div></div>
    <div class="field"><label for="fScript">ಲಿಪಿ · Script</label><select id="fScript"><option value="">All scripts</option>${opts('script', scripts, s => `${data.scripts[s]?.[0] || s}${data.scripts[s]?.[1] ? ' · ' + data.scripts[s][1] : ''}`)}</select></div>
    <div class="row"><button class="pill solid" data-act="list">Show ${num(langs.filter(l => l.on).length)} languages</button><button class="pill" id="fReset">Clear all</button></div>`;
  show('filters', 'ಶೋಧಕ · Filters', html, { push });
  $('fMacro').onclick = e => { const b = e.target.closest('button'); if (b) setFilter('macro', b.dataset.v); };
  $('fCountry').onchange = e => setFilter('country', e.target.value);
  if ($('fState')) $('fState').onchange = e => setFilter('state', e.target.value);
  $('fFamily').onchange = e => setFilter('group', e.target.value);
  $('fScript').onchange = e => setFilter('script', e.target.value);
  $('fStatus').onclick = e => { const b = e.target.closest('button'); if (!b) return; const s = +b.dataset.s; state.status.has(s) ? state.status.delete(s) : state.status.add(s); apply(); };
  $('fReset').onclick = () => { state = F0(); setYear(9999, false); apply({ fit: true }); };
}

/* not on the map: Glottolog's language-level entries with no dot (languages.json `more`) */
let offPick = '';
const offRow = l => `<li><button data-id="${l.id}"><i class="off"></i><b>${esc(l.n)}</b><em>${esc(l.nn || '')}</em>
      <small>${esc([offLabel(l), l.c ? countryName(l.c.split(';')[0]) : l.m].filter(Boolean).join(' · '))}</small></button></li>`;
function renderUnmapped(push = false) {
  const on = more.filter(l => matches(l)).sort((a, b) => a.n.localeCompare(b.n)), by = d3.rollup(on, v => v.length, l => l.why);
  const pick = on.filter(l => !offPick || l.why === offPick), filtered = Object.entries(LABEL).some(([k, f]) => state[k] && f(state[k]));
  const html = `<p class="lead">Glottolog ${esc(data.version)} lists these at the level of a language, but the map draws no dot for them. Each card says why.</p>
    <div class="chips" id="offPick"><button data-v="" aria-pressed="${!offPick}">All (${num(on.length)})</button>
      ${['p', 'u', 'b'].map(w => `<button data-v="${w}" aria-pressed="${offPick === w}">${OFF_MAP[w][0]} · ${OFF_MAP[w][1]} (${num(by.get(w) || 0)})</button>`).join('')}</div>
    <p class="muted">${offPick ? esc(OFF_MAP[offPick][2]) : 'No known place: Glottolog gives no location. Unattested: known only from mentions, with no words or texts recorded. Bookkeeping: retired names and codes Glottolog keeps for its records.'}${filtered ? ' Only the ones that match your filters are shown.' : ''}</p>
    <ul class="list">${pick.map(offRow).join('')}</ul>
    ${!pick.length ? '<p class="muted">None match. Remove a filter above the map.</p>' : ''}`;
  show('unmapped', `ನಕ್ಷೆಯಲ್ಲಿ ಇಲ್ಲದವು · ${num(on.length)} not on the map`, html, { push });
  $('offPick').onclick = e => { const b = e.target.closest('button'); if (b) { offPick = b.dataset.v; renderUnmapped(false); } };
}
// The notice at the top of a left-out entry's card: what kind of entry it is and why it has no dot.
function offHtml(l) {
  const [kn, en, why] = OFF_MAP[l.why] || OFF_MAP.p, cat = l.why === 'p' && CATEGORY[l.k];
  return `<div class="sec" data-i="warn" data-rid="${esc(rid(l.id))}"><h3>${kn} · ${en}</h3><p class="lead">${esc(why)}</p>
    ${cat ? `<p>Glottolog category: <b>${cat[0]} · ${esc(cat[1])}</b></p>` : ''}
    <p class="muted">${l.la != null ? 'The dashed ring on the map marks the rough point Glottolog gives it.' : 'There is no point for it on the map.'} </p><div class="row"><button class="pill" data-act="unmapped">ನಕ್ಷೆಯಲ್ಲಿ ಇಲ್ಲದವು · All entries not on the map</button></div></div>`;
}

/* language card */
// d: a dialect of l to point out on the card; it stays while the card re-renders as files arrive.
function select(l, fly, d = '') {
  sel = l; dialectFocus = d;
  if (parseRid(focusRid).lang !== l.id) focusRid = '';
  if (parseRid(location.hash).lang !== l.id) history.replaceState(null, '', '#' + l.id); // keeps #<id>/<fact> permalinks
  if (!l.on && !l.off) { stop(); state = F0(); setYear(9999, false); apply(); }
  if (fly && l.la != null) flyTo(l); else draw();
  card(l);
}
// Speakers today and over time: the Census of India for scheduled languages, Wikidata (P1098) for the rest.
const compact = n => n.toLocaleString('en', { notation: 'compact', maximumFractionDigits: 1 });
function speakerSeries(l) {
  const c = census?.langs[l.id];
  if (c) return { pts: census.years.map((y, i) => [y, c.v[i]]).filter(p => p[1]), src: ['Census of India', census.url], kind: 'mother tongue' };
  const all = (l.sp || []).filter(p => p[2] !== 'L2'), dated = all.filter(p => p[0]), pts = dated.length ? dated : all; // undated counts only when nothing is dated
  return pts.length ? { pts, src: ['Wikidata ' + l.q, wikidataUrl(l)], kind: pts.at(-1)[2] === 'L1' ? 'first language' : '' } : null;
}
function speakersHtml(l) {
  const sr = speakerSeries(l), l2 = (l.sp || []).filter(p => p[2] === 'L2').at(-1);
  if (!sr && !l2) return '';
  const dated = sr?.pts.filter(p => p[0]) || [], max = d3.max(dated, p => p[1]) || 1, last = sr?.pts.at(-1);
  const sid = record(rid(l.id, 'speakers'), citeCtx())?.id;
  return `<div class="sec" data-i="people"${sid ? ` data-rid="${esc(sid)}"` : ''}><h3>ಮಾತನಾಡುವವರು · Speakers${sid ? citeBtn(sid) : ''}</h3>
    ${last ? `<p><b class="big">${num(last[1])}</b> ${sr.kind ? esc(sr.kind) + ' ' : ''}speakers${last[0] ? ` in ${last[0]}` : ''}</p>` : ''}
    ${l2 ? `<p class="muted">Plus ${num(l2[1])} second-language speakers${l2[0] ? ` (${l2[0]})` : ''}.</p>` : ''}
    ${dated.length > 1 ? `<div class="spark" role="img" aria-label="Speakers over time">${dated.map(([y, n]) => `<span title="${y}: ${num(n)}"><i style="height:${Math.max(3, n / max * 100)}%"></i><small>${y}</small><em>${compact(n)}</em></span>`).join('')}</div>` : ''}
    <p class="muted">Source: <a href="${esc(sr ? sr.src[1] : wikidataUrl(l))}" target="_blank" rel="noopener">${esc(sr ? sr.src[0] : 'Wikidata')} ↗</a>. Counts depend on how each census or survey asked, so compare with care.</p></div>`;
}
function card(l, push = true) {
  const s = STATUS[l.s], x = src?.[l.id] || {}, focus = dialectFocus;
  const where = [l.st, ...(l.c || '').split(';').filter(Boolean).map(countryName), l.m].filter(Boolean);
  const html = `
    ${l.nn ? `<p class="native" lang="${esc(l.iso || '')}">${esc(l.nn)}</p>` : ''}
    <p class="glance"><span class="badge" style="background:${s.c}">${s.kn} · ${s.en}</span>${l.iso ? `<span>ISO 639-3 <b>${esc(l.iso)}</b></span>` : ''}</p>
    ${(() => { const sr = speakerSeries(l), last = sr?.pts.at(-1), w = (l.w || []).map(c => data.scripts[c]?.[0] || c);
      return last || w.length ? `<p class="glance" style="margin-top:-4px">${last ? `<span><b>${compact(last[1])}</b> speakers${last[0] ? ' · ' + last[0] : ''}</span>` : ''}${w.length ? `<span>${esc(w.slice(0, 3).join(', '))} script${w.length > 1 ? 's' : ''}</span>` : ''}</p>` : ''; })()}
    <p class="sub">${esc([...new Set(where)].join(' · '))}${l.k ? ' · ' + esc(l.k) : ''}</p>
    ${l.off ? offHtml(l) : ''}
    <div class="sec" data-i="tree" data-rid="${esc(rid(l.id, 'family'))}"><h3>ವಂಶಾವಳಿ · Line of descent${citeBtn(rid(l.id, 'family'))}</h3>
      ${l.cl.length ? `<ol class="lineage">${l.cl.map(id => l.off ? `<li><button disabled>${esc(data.groups[id])}</button></li>` : `<li><button data-g="${esc(id)}" title="Map every language in ${esc(data.groups[id])}">${esc(data.groups[id])}</button></li>`).join('')}<li><button disabled>${esc(l.n)}</button></li></ol>
        ${l.off ? '' : `<div class="row"><button class="pill" data-tree="${esc(l.cl[0])}">ವಂಶವೃಕ್ಷ · Family tree</button><button class="pill solid" id="descent">▶ Show descent on the map</button></div>`}`
        : l.off ? '<p class="muted">Glottolog places it in no family.</p>' : '<p class="muted">An isolate: Glottolog relates it to no other language.</p>'}
      ${stageHtml(l)}</div>
    ${dialectHtml(l)}
    <div class="sec" data-i="${l.s === 6 ? 'silent' : l.s >= 2 ? 'warn' : 'leaf'}" style="--c:${s.c}" data-rid="${esc(rid(l.id, 'status'))}"><h3>ಸ್ಥಿತಿ · Living or lost${citeBtn(rid(l.id, 'status'))}</h3><p class="lead">${esc(s.desc)}</p>
      ${l.ly ? `<p>Last recorded in use: <b>${l.ly < 0 ? -l.ly + ' BCE' : l.ly}</b> (Glottolog)</p>` : ''}
      ${x.sc ? `<p class="quote">“${esc(x.sc)}”</p>` : ''}
      ${x.sr ? `<a class="chip" href="${glottologRef(x.sr)}" target="_blank" rel="noopener">Source for this status ↗</a>` : ''}</div>
    <div class="sec" data-i="scroll" data-rid="${esc(rid(l.id, 'oldest'))}"><h3>ಹಳೆಯ ದಾಖಲೆ · Oldest description${l.y ? citeBtn(rid(l.id, 'oldest')) : ''}</h3>
      ${l.y ? `<p><b class="big">${l.y}</b></p>${x.r ? `<p class="ref">${esc(x.r)}</p>` : ''}${x.rr ? `<a class="chip" href="${glottologRef(x.rr)}" target="_blank" rel="noopener">Reference in Glottolog ↗</a>` : ''}` : '<p class="muted">Glottolog lists no grammar, dictionary or text yet.</p>'}</div>
    ${speakersHtml(l)}
    ${recordsHtml(l)}
    <div class="sec" data-i="pen" data-rid="${esc(rid(l.id, 'script'))}"><h3>ಲಿಪಿ · Script${l.w?.length ? citeBtn(rid(l.id, 'script')) : ''}</h3><p class="lead">${l.w?.length ? l.w.map(c => esc(data.scripts[c]?.[0] || c) + (data.scripts[c]?.[1] ? ' · ' + esc(data.scripts[c][1]) : '')).join(', ') : '<span class="muted">No script recorded: many languages are mainly spoken.</span>'}</p></div>
    ${soundsHtml(l)}
    <div class="sec" data-i="sound"><h3>ಕೇಳಿ · Hear it</h3>
      ${l.au?.length ? `<div class="hear">${l.au.map(f => `<figure><audio controls preload="none" src="${esc(commonsFile(f))}"></audio><figcaption>${esc(audioLabel(f))} · <a href="${esc(commonsPage(f))}" target="_blank" rel="noopener">Commons ↗</a></figcaption></figure>`).join('')}</div>`
        : `<p class="muted">No recording linked yet. Record one on <a href="https://lingualibre.org" target="_blank" rel="noopener">Lingua Libre</a> and it appears here after the nightly refresh.</p>`}
      <a class="chip" href="${esc(archiveUrl(l, 'audio'))}" target="_blank" rel="noopener">Recordings on Archive.org ↗</a></div>
    <div id="wordsbox">${loading('ಲೋಡ್ ಆಗುತ್ತಿದೆ · Loading basic words…', true)}</div>
    ${grammarHtml(l)}
    <div class="sec" data-i="book" id="wikibox" hidden><h3>Wikipedia</h3><p id="wiki"></p></div>
    <div class="row links">
      <a class="pill" href="https://glottolog.org/resource/languoid/id/${esc(l.id)}" target="_blank" rel="noopener">Glottolog ↗</a>
      <a class="pill" href="${esc(wikidataUrl(l))}" target="_blank" rel="noopener">Wikidata ↗</a>
      <a class="pill" href="${esc(wikipediaUrl(l, 'en'))}" target="_blank" rel="noopener">Wikipedia ↗</a>
      ${l.kn ? `<a class="pill" href="${esc(wikipediaUrl(l, 'kn'))}" target="_blank" rel="noopener">ಕನ್ನಡ ವಿಕಿಪೀಡಿಯ ↗</a>` : ''}
      <a class="pill" href="${esc(archiveUrl(l))}" target="_blank" rel="noopener">Archive.org texts ↗</a>
      <button class="pill solid" id="share">ಹಂಚಿ · Share</button>
      <button class="pill solid" data-cite="${esc(l.id)}">❝ ಉಲ್ಲೇಖಿಸಿ · Cite</button>
    </div>`;
  show('lang', l.n, html, { push: push && view.name !== 'lang' });
  $('pbody').querySelector('[data-tree]')?.addEventListener('click', e => { treeRoot = e.currentTarget.dataset.tree; open('tree'); });
  $('pbody').querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
    $('pbody').querySelectorAll('[data-pick]').forEach(x => { const on = x === b; x.classList.toggle('solid', on); x.setAttribute('aria-pressed', on); });
    $('pbody').querySelectorAll('[data-inv]').forEach(x => { x.hidden = x.dataset.inv !== b.dataset.pick; });
  });
  ensureTyp(l); spin();
  $('pbody').querySelector('.ref')?.addEventListener('click', e => e.currentTarget.classList.toggle('open'));
  if ($('descent')) $('descent').onclick = () => {
    if (narrow()) size('peek');
    const d = descent(l.cl[0], l);
    for (const x of stages.filter(x => x.to === l.id || x.from === l.id)) { // older and newer stages as dashed links
      const a = byId.get(x.from), b = byId.get(x.to);
      d.lines.push({ a: [a.lo, a.la], b: [b.lo, b.la], d: d.depth, colour: '#c2410c', dash: true, arrow: true, w: 2.5 });
      d.labels.push([a.lo, a.la, a.n, '#c2410c', d.depth]);
    }
    d.depth += stages.some(x => x.to === l.id || x.from === l.id) ? 1 : 0;
    fitTo([l, ...l.cl.filter(g => data.gp[g]).map(g => { const [x, y0] = flat(data.gp[g]); return { x, y0 }; })]);
    setTimeout(() => play(d), reduced ? 0 : 750);
  };
  $('share').onclick = () => openShare(l);
  if (dialectFocus) {
    const li = [...$('pbody').querySelectorAll('[data-d]')].find(x => x.dataset.d === dialectFocus);
    if (li) { li.closest('details')?.setAttribute('open', ''); li.classList.add('hit'); li.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }); }
  }
  showFocus();
  const fw = parseRid(focusRid);
  fillWords(l, $('wordsbox'), () => sel === l && view.name === 'lang', focus || (fw.kind === 'words' ? fw.key : ''), () => (fw.kind === 'words' || fw.kind === 'text') && showFocus());
  if (l.wp) fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(l.wp)}`).then(r => r.ok ? r.json() : null)
    .then(w => { if (w?.extract && sel === l && $('wiki')) { $('wiki').textContent = w.extract + ' (Wikipedia, CC BY-SA)'; $('wikibox').hidden = false; } }).catch(() => {});
}

/* citations: every record has a stable id (cite.js), a permalink #<id> and a citation in four formats */
let focusRid = '';
const citeCtx = () => ({ data, byId, src, census, dialects, countryName, words: loadedWords, sounds, grammar });
// A permalink to one fact: highlight it once the file it lives in has loaded (the card re-renders as files arrive).
function showFocus() {
  if (!focusRid) return;
  const rec = record(focusRid, citeCtx()), all = [...$('pbody').querySelectorAll('[data-rid]')], { lang: fl, kind: fk } = parseRid(focusRid);
  const el = rec && fk && (all.find(x => x.dataset.rid === rec.id) || all.find(x => x.dataset.rid.startsWith(rid(fl, fk) + '/'))); // e.g. an older speaker count: its section
  if (el?.hidden && el.dataset.inv) $('pbody').querySelector(`[data-pick="${el.dataset.inv}"]`)?.click(); // another inventory of the same language
  if (el) { el.closest('details')?.setAttribute('open', ''); el.classList.add('hit'); el.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }); }
}
const FORMATS = [['text', 'Text'], ['bibtex', 'BibTeX'], ['ris', 'RIS'], ['csl', 'CSL-JSON']];
let citeFormat = 'text';
function citeBox(id) {
  const rec = record(id, citeCtx());
  if (!rec) return;
  const c = cite(rec, { release: data.release, version: data.version, updated: data.updated, accessed: new Date().toLocaleDateString('en-CA') });
  let d = $('citebox');
  if (!d) { d = document.createElement('dialog'); d.id = 'citebox'; document.body.append(d); d.addEventListener('click', e => { if (e.target === d) d.close(); }); }
  d.innerHTML = `<h3>ಉಲ್ಲೇಖಿಸಿ · Cite this</h3>
    <p class="lead">${esc(rec.title)}</p>
    <p class="muted">ಸ್ಥಿರ ಗುರುತು · Stable id: <code translate="no">${esc(rec.id)}</code><br>ಶಾಶ್ವತ ಕೊಂಡಿ · Permalink: <a href="${esc(c.url)}" translate="no">${esc(c.url)}</a></p>
    <div class="chips" id="cFmt">${FORMATS.map(([k, t]) => `<button data-f="${k}" aria-pressed="${k === citeFormat}">${t}</button>`).join('')}</div>
    <textarea id="cOut" readonly rows="8" translate="no" aria-label="ಉಲ್ಲೇಖದ ಪಠ್ಯ · Citation text"></textarea>
    <p class="muted">${data.release ? 'ದತ್ತಾಂಶ ಆವೃತ್ತಿ · Data release ' + esc(data.release) + ': the tagged snapshot in the citation keeps this exact value findable.' : 'ದತ್ತಾಂಶ ಆವೃತ್ತಿ · Data of ' + esc(data.updated) + ' (Glottolog ' + esc(data.version) + ').'} Please also cite the original source.</p>
    <div class="row"><button class="pill solid" id="cCopy">ನಕಲಿಸಿ · Copy</button><button class="pill" id="cLink">ಕೊಂಡಿ ನಕಲಿಸಿ · Copy link</button><button class="pill" id="cClose">ಮುಚ್ಚಿ · Close</button></div>`;
  const out = $('cOut'), fill = () => { out.value = c[citeFormat]; d.querySelectorAll('#cFmt button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === citeFormat)); };
  fill();
  $('cFmt').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { citeFormat = b.dataset.f; fill(); } };
  const copy = async (text, b) => { try { await navigator.clipboard.writeText(text); b.textContent = 'ನಕಲಾಯಿತು · Copied'; } catch { out.select(); b.textContent = 'Copy blocked by the browser: select and copy'; } };
  $('cCopy').onclick = e => copy(out.value, e.currentTarget);
  $('cLink').onclick = e => copy(c.url, e.currentTarget);
  $('cClose').onclick = () => d.close();
  if (!d.open) d.showModal();
}

/* share and print: a picture of the card in three sizes and an A4 sheet, both made here in the browser (sharecard.js) */
let qrLib = null, logoImg = null, shareSize = 'wide';
const loadScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.dataset.cfasync = 'false'; s.onload = ok; s.onerror = no; document.head.append(s); });
async function qrOf(url) {
  qrLib ||= loadScript('vendor/qrcode.js').then(() => window.qrcode);
  const q = (await qrLib)(0, 'M'); q.addData(url); q.make();
  return { n: q.getModuleCount(), dark: (r, c) => q.isDark(r, c) };
}
const logo = () => logoImg ||= new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'img/sanchaya-logo.png'; });
// Fonts for scripts the page doesn't load: just the letters needed, from Google Fonts. The canvas draws only with
// fonts already loaded, so wait for them (at most a few seconds; offline, the system font stands in).
const fontCss = new Map();
async function shareFonts(f) {
  const texts = [f.native, f.name, f.text?.t, ...(f.words?.rows || []).map(r => r[2]), ...(f.dialects?.names || []).slice(0, 24)];
  const fams = fontsNeeded(texts), href = fontsCss(fams, texts), sample = texts.filter(Boolean).join(' ');
  if (href && !fontCss.has(href)) fontCss.set(href, new Promise(ok => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href, onload: ok, onerror: ok }))));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await Promise.race([fontCss.get(href), wait(3000)]);
  const want = [...fams, 'Noto Sans Kannada', 'Noto Serif Kannada', 'Inter'].flatMap(x => [`400 24px "${x}"`, `700 24px "${x}"`]);
  await Promise.race([Promise.all(want.map(w => document.fonts.load(w, sample).catch(() => {}))), wait(4000)]);
}
async function shareFacts(l) {
  ensureTyp(l);
  const [w] = await Promise.all([loadWords(l.id).catch(() => null), ...['s', 'g'].map(k => loadingTyp[k]).filter(p => p?.then).map(p => p.catch(() => {}))]);
  const rec = record(l.id, citeCtx());
  const citation = rec ? cite(rec, { release: data.release, version: data.version, updated: data.updated, accessed: new Date().toLocaleDateString('en-CA') }).text : '';
  return cardFacts(l, { data, census, dialects, sounds, grammar, words: w, countryName, citation });
}
async function openShare(l) {
  let d = $('sharebox');
  if (!d) { d = document.createElement('dialog'); d.id = 'sharebox'; document.body.append(d); d.addEventListener('click', e => { if (e.target === d) d.close(); }); }
  const url = permalink(l.id);
  d.innerHTML = `<h3>ಹಂಚಿ ಅಥವಾ ಮುದ್ರಿಸಿ · Share or print</h3>
    <p class="lead">${esc(l.n)}${l.nn && l.nn !== l.n ? ` · <span lang="${esc(l.iso || '')}">${esc(l.nn)}</span>` : ''}</p>
    <div class="chips" id="sSize" role="group" aria-label="Picture size">${Object.entries(SIZES).map(([k, [w, h, t]]) => `<button data-s="${k}" aria-pressed="${k === shareSize}">${t} <small>${w}×${h}</small></button>`).join('')}</div>
    <div class="shareprev" id="sPrev"><p class="muted">ಲೋಡ್ ಆಗುತ್ತಿದೆ · Making the picture…</p></div>
    <p class="muted" id="sFor"></p>
    <div class="row"><button class="pill solid" id="sShare" disabled>ಚಿತ್ರ ಹಂಚಿ · Share image</button><button class="pill" id="sSave" disabled>ಇಳಿಸಿಕೊಳ್ಳಿ · Download</button><button class="pill" id="sLink">ಕೊಂಡಿ ನಕಲಿಸಿ · Copy link</button><button class="pill" id="sPrint" disabled>ಮುದ್ರಣ ಹಾಳೆ · Print sheet</button><button class="pill" id="sClose">ಮುಚ್ಚಿ · Close</button></div>
    <p class="muted">The picture and the sheet name their sources and link back here with a QR code. Data ${LICENSE}: please keep the credit when you share.</p>`;
  if (!d.open) d.showModal();
  $('sClose').onclick = () => d.close();
  $('sLink').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(url); b.textContent = 'ನಕಲಾಯಿತು · Copied'; } catch { b.textContent = url; } };
  let f, qr, img;
  try { [f, qr, img] = await Promise.all([shareFacts(l), qrOf(url), logo()]); await shareFonts(f); }
  catch { if ($('sPrev')) $('sPrev').innerHTML = '<p class="muted">Could not make the picture. Check the connection and try again.</p>'; return; }
  if (!d.open || !$('sPrev')) return;
  let cv, ready;
  const name = () => `bhasha-sanchaya-${slug(l.n)}-${shareSize}.png`;
  const paint = () => {
    const [w, h, , use] = SIZES[shareSize];
    cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `${l.n}: share picture, ${w} by ${h}`);
    drawCard(cv.getContext('2d'), f, shareSize, { t: s => translate(s, lang), qr, logo: img });
    $('sPrev').replaceChildren(cv); $('sPrev').dataset.size = shareSize;
    $('sFor').textContent = `${w} × ${h} px, for ${use}.`;
    d.querySelectorAll('#sSize button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === shareSize));
    ready = new Promise(ok => cv.toBlob(b => ok(new File([b], name(), { type: 'image/png' })), 'image/png')); // ready before a tap, so sharing keeps the tap's permission
  };
  paint();
  for (const id of ['sShare', 'sSave', 'sPrint']) $(id).disabled = false;
  $('sSize').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { shareSize = b.dataset.s; paint(); } };
  const save = fl => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(fl), download: fl.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); };
  $('sSave').onclick = async () => save(await ready);
  $('sShare').onclick = async () => {
    const fl = await ready, title = `${l.n}${l.nn && l.nn !== l.n ? ' (' + l.nn + ')' : ''} · ಭಾಷಾ ಸಂಚಯ`;
    if (navigator.canShare?.({ files: [fl] })) { try { await navigator.share({ files: [fl], title, text: `${title} ${url}` }); } catch (err) { if (err.name !== 'AbortError') save(fl); } }
    else save(fl); // no file sharing here (most desktops): download instead
  };
  $('sPrint').onclick = () => { d.close(); printSheet(f, qr); };
}
function printSheet(f, qr) {
  $('sheetview')?.remove();
  const v = document.createElement('div');
  v.id = 'sheetview'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', `${f.name}: print sheet`);
  v.innerHTML = `<div class="sh-bar"><button class="pill solid" id="shPrint">ಮುದ್ರಿಸಿ · Print or save as PDF</button><button class="pill" id="shClose">ಮುಚ್ಚಿ · Close</button>
    <span class="muted">A4. To keep a copy, choose Save as PDF in the print window.</span></div>${sheetHtml(f, { qr, logo: 'img/sanchaya-logo.png' })}`;
  document.body.append(v); document.body.classList.add('printing');
  const onKey = e => { if (e.key === 'Escape') close(); };
  const close = () => { v.remove(); document.body.classList.remove('printing'); removeEventListener('keydown', onKey); };
  addEventListener('keydown', onKey);
  $('shClose').onclick = close; $('shPrint').onclick = () => print(); $('shPrint').focus();
}

// Official status (CLDR by country; curated and cited for India) and finders for official records and books.
const IN_KIND = { constitution: 'ಸಂವಿಧಾನ · Constitution', classical: 'ಅಭಿಜಾತ · Classical', union: 'ಒಕ್ಕೂಟ · Union', state: 'ರಾಜ್ಯ · State', debate: 'ಸಂವಿಧಾನ ಸಭೆ · Constituent Assembly' };
const ia = q => `https://archive.org/search?query=${encodeURIComponent(q)}&and%5B%5D=${encodeURIComponent('mediatype:"texts"')}`;
function recordsHtml(l) {
  const n = l.n.replace(/ \(.*\)$/, '');
  const inIndia = (l.c || '').split(';').includes('IN');
  const finders = [
    ['Gazette notifications', ia(`"gazette" AND "${n}"`)],
    ...(inIndia ? [['Constituent Assembly Debates', ia(`"Constituent Assembly" debates "${n}"`)], ['Census of India', ia(`"Census of India" "${n}"`)], ['Linguistic Survey of India', ia(`"Linguistic Survey of India" "${n}"`)]] : []),
    ['Census and official reports', ia(`(census OR report OR commission) "${n} language"`)],
    ['Books about it (Open Library)', `https://openlibrary.org/search?q=${encodeURIComponent(`subject:"${n} language"`)}`],
    ['Grammars and dictionaries (Glottolog)', `https://glottolog.org/resource/languoid/id/${l.id}#refs`],
  ];
  const ik = indiaKeys(l.in);
  return `<div class="sec" data-i="gov"><h3>ದಾಖಲೆಗಳು · Official status and records</h3>
    ${l.of?.length ? `<p data-rid="${esc(rid(l.id, 'official'))}">${l.of.map(([c, st]) => `${esc(countryName(c))}: ${OFFICIAL[st] || esc(st)}`).join(' · ')} <span class="muted">(Unicode CLDR)</span>${citeBtn(rid(l.id, 'official'))}</p>` : '<p class="muted">Not an official language of any country in Unicode CLDR.</p>'}
    ${l.in?.length ? `<div class="tiles">${l.in.map((x, i) => `<div class="tile" data-rid="${esc(rid(l.id, 'india', ik[i]))}"><b>${IN_KIND[x.k] || ''}${citeBtn(rid(l.id, 'india', ik[i]))}</b><span>${esc(x.t)}</span><a href="${esc(x.src[1])}" target="_blank" rel="noopener">${esc(x.src[0])} ↗</a></div>`).join('')}</div>` : ''}
    <p class="muted">Find official records and books (searches of public archives):</p>
    <div class="chips-links">${finders.map(([t, u]) => `<a class="chip" href="${esc(u)}" target="_blank" rel="noopener">${esc(t)} ↗</a>`).join('')}</div></div>`;
}

// Dialects and varieties (dialects.json): Glottolog, Wikidata, the 2011 Census and cited studies, each entry with its sources.
// Where a source groups under a language what Glottolog counts as a separate language, both views are shown.
const DIALECT_VIA = { glottolog: e => e.id && ['Glottolog', `https://glottolog.org/resource/languoid/id/${e.id}`], wikidata: e => e.q && ['Wikidata', `https://www.wikidata.org/wiki/${e.q}`], census: () => dialects.census && ['Census 2011', dialects.census[1]] };
function dialectHtml(l) {
  const a = dialects?.langs[l.id] || [], u = dialects?.under[l.id] || [];
  if (!a.length && !u.length) return '';
  const ids = new Set(a.map(e => e.id).filter(Boolean)), kids = d3.group(a.filter(e => ids.has(e.p)), e => e.p);
  const link = ([t, h], title) => `<a href="${esc(h)}" target="_blank" rel="noopener"${title ? ` title="${esc(title)}"` : ''}>${esc(t)} ↗</a>`;
  const item = e => {
    const src = [...e.via.map(v => DIALECT_VIA[v]?.(e)).filter(Boolean).map(x => link(x)), ...(e.wp ? [link(['Wikipedia', 'https://en.wikipedia.org/wiki/' + encodeURIComponent(e.wp)])] : []),
      ...(e.src || []).map(([t, h]) => link([t.replace(/,.*$/, ''), h], t))];
    const did = rid(l.id, 'dialect', dialectKey(e));
    return `<li data-d="${esc(e.n)}" data-rid="${esc(did)}"><b>${esc(e.n)}</b>${e.nn && e.nn !== e.n ? ` · <span lang="${esc(l.iso || '')}">${esc(e.nn)}</span>` : ''}${e.aka ? ` · <span class="muted">also ${esc(e.aka.join(', '))}</span>` : ''}${e.sp ? ` · ${num(e.sp[1])} speakers (Census ${e.sp[0]})` : ''}${e.la != null ? ` · <button class="onmap" data-fly="${e.lo},${e.la}" title="Its own location in Glottolog">◇ on the map</button>` : ''}
      ${e.sep ? `<br><span class="muted">Glottolog counts it as a separate language: ${byId.has(e.sep) ? `<button data-id="${esc(e.sep)}">${esc(e.sepn || byId.get(e.sep).n)}</button>` : esc(e.sepn || e.sep)}</span>` : ''}
      ${e.note ? `<br><span class="muted">${esc(e.note)}</span>` : ''}
      <br><small class="muted">${src.join(' · ')}${citeBtn(did)}</small>${kids.has(e.id) ? `<ul class="news">${kids.get(e.id).map(item).join('')}</ul>` : ''}</li>`;
  };
  const top = a.filter(e => !ids.has(e.p)), many = a.length > 8;
  const list = `<ul class="news dialects">${top.map(item).join('')}</ul>`;
  return `<div class="sec" data-i="tree"><h3>ಉಪಭಾಷೆಗಳು · Dialects and varieties</h3>
    ${u.map(([p, n, c, t, h]) => { const lang = byId.has(p) ? `<button class="pill" data-id="${esc(p)}">${esc(byId.get(p).n)}</button>` : esc(p);
      return c ? `<p>The 2011 Census of India counts “${esc(n)}” (${num(c)} speakers) as a mother tongue under ${lang}.</p>` : `<p>Listed as a variety of ${lang} by ${link([t, h])}.</p>`; }).join('')}
    ${a.length ? `<p class="muted">${num(a.length)} listed from Glottolog and Wikidata, and for India the 2011 Census and cited studies. Sources do not always agree on what is a dialect and what is a separate language; where they differ, both are shown.</p>
      ${many ? `<details><summary>ಎಲ್ಲವನ್ನೂ ತೋರಿಸಿ · Show all ${num(a.length)}</summary>${list}</details>` : list}` : ''}</div>`;
}

// Sounds (PHOIBLE) and grammar (WALS, Grambank), joined by Glottolog code. typology.json says who has data and is small;
// sounds.json and grammar.json load the first time a card that has some opens.
let typology = null, sounds = null, grammar = null;
const hasTyp = { s: new Set(), g: new Set() }, loadingTyp = {};
function ensureTyp(l) {
  const want = [['s', 'sounds.json', d => { sounds = d; }], ['g', 'grammar.json', d => { grammar = d; }]];
  for (const [k, f, set] of want) if (hasTyp[k].has(l.id) && !(k === 's' ? sounds : grammar) && !loadingTyp[k])
    loadingTyp[k] = get(f).then(d => { set(d); if (sel && view.name === 'lang' && hasTyp[k].has(sel.id)) card(sel, false); }, () => { loadingTyp[k] = 'failed'; });
}
const MANNER = { plosive: 'ಸ್ಪರ್ಶ · Plosives', nasal: 'ಅನುನಾಸಿಕ · Nasals', affricate: 'ಸ್ಪರ್ಶ-ಘರ್ಷ · Affricates', fricative: 'ಊಷ್ಮ · Fricatives', trill: 'ಕಂಪಿತ, ತಾಡಿತ · Trills and taps', lateral: 'ಪಾರ್ಶ್ವಿಕ · Laterals', approximant: 'ಅಂತಸ್ಥ · Approximants', click: 'ಕ್ಲಿಕ್ · Clicks', other: 'ಇತರ · Other' };
const segs = t => t.split(' ').filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('');
const outLink = (t, h) => `<a href="${esc(h)}" target="_blank" rel="noopener">${esc(t)} ↗</a>`;
function soundsHtml(l) {
  if (!typology) return '';
  const head = '<div class="sec" data-i="ipa"><h3>ಧ್ವನಿಮಾಗಳು · Sounds</h3>';
  if (!hasTyp.s.has(l.id)) return `${head}<p class="muted">PHOIBLE has no phoneme inventory for this language yet. It lists ${num(typology.sounds.count)} languages so far.</p></div>`;
  const a = sounds?.langs[l.id];
  if (!a) return `${head}${loadingTyp.s === 'failed' ? '<p class="muted">Could not load the sound inventories.</p>' : loading('ಲೋಡ್ ಆಗುತ್ತಿದೆ · Loading the sound inventory…', true)}</div>`;
  const inv = (x, i) => `<div class="inv" data-inv="${i}" data-rid="${esc(rid(l.id, 'phoible', x.i))}"${i ? ' hidden' : ''}>
    <p><b class="big">${x.k[0]}</b> consonants · <b class="big">${x.k[1]}</b> vowels${x.k[2] ? ` · <b class="big">${x.k[2]}</b> tones` : ''}</p>
    <table class="ipa"><tbody>${Object.entries(x.c).map(([m, t]) => `<tr><th>${MANNER[m] || esc(m)}</th><td>${segs(t)}</td></tr>`).join('')}
      ${x.v ? `<tr><th>ಸ್ವರಗಳು · Vowels</th><td>${segs(x.v)}</td></tr>` : ''}${x.t ? `<tr><th>ಟೋನ್‌ಗಳು · Tones</th><td>${segs(x.t)}</td></tr>` : ''}</tbody></table>
    <p class="muted">${esc(x.n)}, from PHOIBLE's ${esc(x.d)} collection (${esc(sounds.sources[x.d] || x.d)}). Marginal sounds are in brackets. ${outLink(`PHOIBLE inventory ${x.i}`, `https://phoible.org/inventories/view/${x.i}`)} has the allophones and references.${citeBtn(rid(l.id, 'phoible', x.i))}</p></div>`;
  return `${head}
    ${a.length > 1 ? `<p class="muted">Sources describe the same language differently, so PHOIBLE keeps ${a.length} inventories for it.</p>
      <div class="row inv-pick" role="group" aria-label="Choose an inventory">${a.map((x, i) => `<button class="pill${i ? '' : ' solid'}" data-pick="${i}" aria-pressed="${!i}">${esc(x.d)}: ${esc(x.n)} · ${x.k[0] + x.k[1] + x.k[2]}</button>`).join('')}</div>` : ''}
    ${a.map(inv).join('')}
    <p class="muted">Source: ${outLink(sounds.version, 'https://phoible.org')}, ${esc(sounds.license)}. Sounds are grouped by how they are made and ordered front to back, as in an IPA chart.</p></div>`;
}
const walsValue = (f, c) => wv(grammar.wals, f, c), gbValue = (f, c) => gv(grammar.gb, f, c);
function grammarHtml(l) {
  if (!typology) return '';
  const head = '<div class="sec" data-i="gram"><h3>ವ್ಯಾಕರಣ · Grammar</h3>';
  if (!hasTyp.g.has(l.id)) return `${head}<p class="muted">Neither WALS nor Grambank has coded this language yet. Together they cover ${num(typology.grammar)} languages.</p></div>`;
  if (!grammar) return `${head}${loadingTyp.g === 'failed' ? '<p class="muted">Could not load the grammar features.</p>' : loading('ಲೋಡ್ ಆಗುತ್ತಿದೆ · Loading the grammar features…', true)}</div>`;
  const w = grammar.wals.langs[l.id], g = grammar.gb.langs[l.id], W = grammar.wals, G = grammar.gb;
  const wl = f => outLink(`WALS ${f}`, `https://wals.info/feature/${f}`), gl = f => outLink(f, `https://grambank.clld.org/parameters/${f}`);
  const rows = [
    ...(w ? KEY_WALS.map(([f, t]) => [t, walsValue(f, w[2][W.f.indexOf(f)]), wl(f), rid(l.id, 'wals', f)]) : []),
    ...(g ? KEY_GB.map(([f, t]) => [t, gbValue(f, g[2][G.f.indexOf(f)]), gl(f), rid(l.id, 'grambank', f)]) : []),
  ].filter(r => r[1]);
  const count = s => [...s].filter(c => c !== '.').length;
  const walsAll = w && (() => {
    const by = d3.group(W.f.map((f, i) => [f, i]).filter(([, i]) => w[2][i] !== '.'), ([, i]) => W.area[i]);
    return `<details><summary>ಎಲ್ಲವನ್ನೂ ತೋರಿಸಿ · All ${num(count(w[2]))} WALS features</summary>${[...by].map(([area, fs]) => `<h4>${esc(area)}</h4>
      <table class="gram"><tbody>${fs.map(([f, i]) => `<tr data-rid="${esc(rid(l.id, 'wals', f))}"><th>${outLink(`${f} ${W.names[i]}`, `https://wals.info/feature/${f}`)}</th><td>${esc(walsValue(f, w[2][i]))}${citeBtn(rid(l.id, 'wals', f))}</td></tr>`).join('')}</tbody></table>`).join('')}</details>`;
  })();
  const gbAll = g && `<details><summary>ಎಲ್ಲವನ್ನೂ ತೋರಿಸಿ · All ${num(count(g[2]))} Grambank features</summary>
    <table class="gram"><tbody>${G.f.map((f, i) => g[2][i] === '.' ? '' : `<tr data-rid="${esc(rid(l.id, 'grambank', f))}"><th>${outLink(`${f} ${G.names[i]}`, `https://grambank.clld.org/parameters/${f}`)}</th><td>${esc(gbValue(f, g[2][i]))}${citeBtn(rid(l.id, 'grambank', f))}</td></tr>`).join('')}</tbody></table></details>`;
  const as = (e, name, url) => `${outLink(`${name} as “${e[1]}”`, url)}${e[3]?.length ? ` <span class="muted">(also coded: ${esc(e[3].join(', '))})</span>` : ''}`;
  return `${head}
    ${rows.length ? `<table class="gram key"><tbody>${rows.map(([t, v, s, id]) => `<tr data-rid="${esc(id)}"><th>${t}</th><td>${esc(v)}</td><td>${s}${citeBtn(id)}</td></tr>`).join('')}</tbody></table>` : ''}
    <p class="muted">${w ? `WALS codes ${num(count(w[2]))} of its ${num(W.f.length)} features for this language` : 'WALS has not coded this language'}; ${g ? `Grambank codes ${num(count(g[2]))} of ${num(G.f.length)}` : 'Grambank has not coded it'}. The two ask different questions, so read each answer with its source.</p>
    ${walsAll || ''}${gbAll || ''}
    <p class="muted">Sources: ${[w && as(w, W.version, `https://wals.info/languoid/lect/wals_code_${w[0]}`) + citeBtn(rid(l.id, 'wals')), g && as(g, G.version, `https://grambank.clld.org/languages/${g[0]}`) + citeBtn(rid(l.id, 'grambank'))].filter(Boolean).join(' · ')}, each CC BY 4.0.</p></div>`;
}

function stageHtml(l) {
  const from = stages.filter(x => x.to === l.id), to = stages.filter(x => x.from === l.id);
  if (!from.length && !to.length) return '';
  const item = (x, id) => `<li><button data-id="${esc(id)}">${esc(byId.get(id)?.n)}</button>${x.note ? ' · ' + esc(x.note) : ''} <span class="muted">(${x.src ? `<a href="${esc(x.src[1])}" target="_blank" rel="noopener">${esc(x.src[0])} ↗</a>` : 'Wikidata'})</span></li>`;
  return `${from.length ? `<h3 style="margin-top:10px">ಇದರಿಂದ ಹುಟ್ಟಿತು · Grew out of</h3><ul class="news">${from.map(x => item(x, x.from)).join('')}</ul>` : ''}
    ${to.length ? `<h3 style="margin-top:10px">ಇದರಿಂದ ಹುಟ್ಟಿದವು · Gave rise to</h3><ul class="news">${to.map(x => item(x, x.to)).join('')}</ul>` : ''}`;
}

/* radial family tree, collapsible, linked to the map */
let treeRoot = '', treeLayer = false;
// The tree as nested, collapsible rows: one colour per main branch, the same colours as the branch layer on the map.
const leafCount = n => n.lang ? 1 : (n.n ??= n.children.reduce((t, c) => t + leafCount(c), 0));
function branchRows(n, depth, colour) {
  const kids = [...n.children].sort((a, b) => !a.lang - !b.lang || leafCount(b) - leafCount(a) || a.name.localeCompare(b.name));
  return kids.map(c => {
    const col = colour || c.colour;
    if (c.lang) return `<li><button data-id="${esc(c.id)}"><i style="background:${STATUS[c.lang.s].c}"></i>${esc(c.name)}</button></li>`;
    return `<li><details ${depth < 1 ? 'open' : ''} style="--c:${col}"><summary><b>${esc(c.name)}</b><small>${num(leafCount(c))}</small><button class="pill" data-map="${esc(c.id)}">ನಕ್ಷೆ · Map</button></summary>
      <ul>${branchRows(c, depth + 1, col)}</ul></details></li>`;
  }).join('');
}
function renderTree(push = false) {
  const rootId = treeRoot || state.group || sel?.cl[0];
  if (!rootId) return renderList();
  const root = familyTree(langs, rootId, data.groups);
  root.children.filter(c => !c.lang).sort((a, b) => leafCount(b) - leafCount(a)).forEach((c, i) => { c.colour = FAMILY_COLOURS[i % FAMILY_COLOURS.length]; });
  const colours = new Map(root.children.filter(c => c.colour).map(c => [c.id, c.colour]));
  const layer = () => { if (treeLayer) { if (narrow()) size('peek'); play(descent(state.group || rootId, null, state.group === rootId || !state.group ? colours : null)); } else clearOverlay(); };
  show('tree', `ವಂಶವೃಕ್ಷ · ${data.groups[rootId]}`, `<p class="muted">${num(leafCount(root))} languages in ${num(root.children.filter(c => !c.lang).length)} main branches. Open a branch to see what grew from it; tap ನಕ್ಷೆ to show it on the map.</p>
    <div class="row"><button class="pill ${treeLayer ? 'solid' : ''}" id="tLayer" aria-pressed="${treeLayer}">ಶಾಖೆಗಳು ನಕ್ಷೆಯಲ್ಲಿ · Branches on the map</button></div>
    <ul class="btree">${branchRows(root, 0, '')}</ul>`, { push });
  $('tLayer').onclick = () => { treeLayer = !treeLayer; $('tLayer').classList.toggle('solid', treeLayer); $('tLayer').setAttribute('aria-pressed', treeLayer); layer(); };
  $('pbody').querySelectorAll('[data-map]').forEach(b => b.onclick = e => { e.preventDefault(); state.group = b.dataset.map; apply({ fit: true }); layer(); });
  if (!state.group) { state.group = rootId; apply({ fit: true }); }
  if (treeLayer) setTimeout(layer, reduced ? 0 : 750);
}

/* stories */
let tour = null;
function renderStories(push = true) {
  show('stories', 'ಕಥೆಗಳು · Stories', `<p class="muted">Guided tours across the map. Every stop cites its source.</p>
    <div class="row" style="flex-direction:column">${stories.map(s => `<button class="pill" data-story="${esc(s.id)}">${esc(s.title)} · ${s.steps.length} stops</button>`).join('')}</div>`, { push });
  $('pbody').querySelectorAll('[data-story]').forEach(b => b.onclick = () => startTour(b.dataset.story));
}
const place = (lo, la) => { const [x, y0] = flat([lo, la]); return { lo, la, x, y0 }; };
function endTour() { tour = null; pins = []; colourBy = 'status'; state = F0(); apply({ fit: true }); }
function step() {
  const st = stories.find(s => s.id === tour.id), s = st.steps[tour.i];
  stop(); state = { ...F0(), group: s.g || '', country: s.c || '' }; colourBy = s.col || 'status'; setYear(9999, false);
  pins = s.ll ? [[s.ll[0], s.ll[1], s.ll[2], '#b0327e']] : [];
  apply();
  const l = byId.get(s.at);
  const local = lang === 'en' ? '' : s[lang] || '';
  show('story', st.title, `<div class="story"><p class="steps">${tour.i + 1} / ${st.steps.length}${s.ll ? ' · ' + esc(s.ll[2]) : l ? ' · ' + esc(l.n) : ''}</p>
    ${local ? `<p lang="${lang}">${esc(local)}</p><p class="muted" lang="en">${esc(s.text)}</p>` : `<p>${esc(s.text)}</p>`}
    ${colourBy !== 'status' ? `<div class="counts">${legendFor(colourBy)}</div>` : ''}
    <p class="muted">Source: ${s.src.map(([tt, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(tt)} ↗</a>`).join(' · ')}</p>
    <div class="row"><button class="pill" id="sPrev" ${tour.i ? '' : 'disabled'}>‹ ಹಿಂದೆ</button>
    ${tour.i < st.steps.length - 1 ? '<button class="pill solid" id="sNext">ಮುಂದೆ · Next ›</button>' : '<button class="pill solid" id="sEnd">ಮುಗಿಸಿ · Done</button>'}
    ${l ? `<button class="pill" data-id="${esc(l.id)}">Open ${esc(l.n)}</button>` : ''}</div></div>`, { push: view.name !== 'story' });
  $('sPrev').onclick = () => { tour.i--; step(); };
  if ($('sNext')) $('sNext').onclick = () => { tour.i++; step(); };
  if ($('sEnd')) $('sEnd').onclick = () => { endTour(); open(st.india ? 'india' : 'stories', false); };
  if (s.ll) { sel = null; flyTo(place(s.ll[0], s.ll[1]), s.k || 6); }
  else if (l) { sel = l; flyTo(l, s.k || 6); }
}
function startTour(id) { tour = { id, i: 0 }; step(); }

/* origins: how families branched, and where they may have come from */
let migrations = [], stages = [], dialects = null;
function renderOrigins(push = true) {
  const fams = data.top.slice(0, 40);
  show('origins', 'ಮೂಲ ಮತ್ತು ವಲಸೆ · Origins and migrations', `
    <div class="sec" style="border:0;margin:0;padding:0"><h3>ಕುಟುಂಬದ ಹರಡುವಿಕೆ · How a family branched</h3>
      <p class="muted">Watch a family grow from its root into branches and today's languages. Points are Glottolog's centres for each branch, not homelands.</p>
      <div class="field"><select id="oFam" aria-label="Family to animate">${fams.map(f => `<option value="${esc(f)}" ${f === (state.group || 'drav1251') ? 'selected' : ''}>${esc(data.groups[f])}</option>`).join('')}</select></div>
      <div class="row"><button class="pill solid" id="oPlay">▶ Show it branching</button><button class="pill" id="oClear">Clear map</button></div></div>
    <div class="sec"><h3>ವಲಸೆಯ ಸಿದ್ಧಾಂತಗಳು · Where did they come from?</h3>
      <p class="muted">These are scholarly hypotheses, not facts. Where scholars disagree, the competing theories are shown side by side; solid lines are the most widely accepted, dashed lines are debated or minority views.</p>
      ${migrations.map(m => `<button class="pill" data-mig="${esc(m.id)}" style="margin:4px 0;width:100%;justify-content:flex-start">${esc(m.title)} · ${m.theories.length} ${m.theories.length > 1 ? 'theories' : 'theory'}</button>`).join('')}</div>
    <div class="sec"><h3>ಹಂತಗಳು · Old to modern</h3><p class="muted">Languages that grew out of an older recorded stage.</p>
      <ul class="news">${stages.filter(x => x.via === 'curated').map(x => `<li><button data-id="${esc(x.from)}">${esc(byId.get(x.from)?.n)}</button> → <button data-id="${esc(x.to)}">${esc(byId.get(x.to)?.n)}</button></li>`).join('')}</ul></div>`, { push });
  $('oPlay').onclick = () => { if (narrow()) size('peek'); const f = $('oFam').value; state = { ...F0(), group: f }; sel = null; apply({ fit: true }); setTimeout(() => play(descent(f)), reduced ? 0 : 750); };
  $('oClear').onclick = clearOverlay;
  $('pbody').querySelectorAll('[data-mig]').forEach(b => b.onclick = () => renderMigration(b.dataset.mig));
}
function renderMigration(id, pick = -1) {
  const m = migrations.find(x => x.id === id);
  const ths = pick < 0 ? m.theories : [m.theories[pick]];
  show('migration', m.title, `<p>${esc(m.intro)}</p>
    ${m.theories.map((th, i) => `<div class="sec theory" style="--c:${th.colour}"><h3><i></i>${esc(th.name)} <em>${esc(th.standing)}</em></h3><p>${esc(th.text)}</p>
      <p class="muted">Source: ${th.src.map(([tt, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(tt)} ↗</a>`).join(' · ')}</p>
      ${m.theories.length > 1 ? `<button class="pill" data-th="${i}">Show only this</button>` : ''}</div>`).join('')}
    <div class="row">${m.theories.length > 1 ? '<button class="pill solid" id="mAll">▶ Compare all on the map</button>' : '<button class="pill solid" id="mAll">▶ Play on the map</button>'}<button class="pill" id="mClear">Clear map</button></div>`, { push: view.name !== 'migration' });
  $('mAll').onclick = () => { renderMigration(id, -1); if (narrow()) size('peek'); };
  $('mClear').onclick = clearOverlay;
  $('pbody').querySelectorAll('[data-th]').forEach(b => b.onclick = () => { renderMigration(id, +b.dataset.th); if (narrow()) size('peek'); });
  stop(); state = { ...F0(), group: m.group }; sel = null; apply();
  const pts = ths.flatMap(th => th.routes.flat());
  if (globe) { const c = d3.geoCentroid({ type: 'MultiPoint', coordinates: pts.map(p => p.slice(0, 2)) }); rot = [-c[0], -c[1]]; }
  else fitTo(pts.map(p => { const [x, y0] = flat(p.slice(0, 2)); return { x, y0 }; }));
  setTimeout(() => play(routes(ths)), reduced ? 0 : 750);
}

/* fun facts: a few cited records, and some worked out from the map itself */
const WP = t => ['Wikipedia: ' + t, 'https://en.wikipedia.org/wiki/' + t.replace(/ /g, '_')];
const FACTS = [
  { k: 'ಮೊದಲ ಬರಹ', big: 'c. 3200 BCE', id: 'sume1241', t: 'Sumerian and Egyptian are the oldest languages we can read, written from around 3200 BCE. No one can know the first language ever spoken: speech leaves no trace, and it is far older than writing.', src: WP('History of writing') },
  { k: 'ಹೆಚ್ಚು ಮಾತೃಭಾಷಿಕರು', big: '≈ 940 million', id: 'mand1415', t: 'Mandarin Chinese has the most native speakers of any language.', src: WP('List of languages by number of native speakers') },
  { k: 'ಹೆಚ್ಚು ಕಲಿತ ಭಾಷೆ', big: '≈ 1.5 billion', id: 'stan1293', t: 'English has the most speakers in total, because most of them learned it as a second language.', src: WP('List of languages by total number of speakers') },
  { k: 'ರೂಪಿಸಿದ ಲಿಪಿ', big: '1443', id: 'kore1280', t: 'Hangul, the Korean alphabet, was designed on purpose by King Sejong and his scholars, and announced in 1446. Few scripts have a known inventor and date.', src: WP('Hangul') },
  { k: 'ಬಂಧುಗಳಿಲ್ಲದ ಭಾಷೆ', big: 'Basque', id: 'basq1248', t: 'Basque, spoken in the Pyrenees, is related to no other living language. It was there before the Indo-European languages spread across Europe.', src: WP('Basque language') },
  { k: 'ಸಂಸ್ಕೃತ ಇಂದು', big: '24,821', id: 'sans1269', t: 'In the 2011 Census, 24,821 people in India gave Sanskrit as their mother tongue.', src: ['Census of India 2011, Statement 5', 'https://cdn.downtoearth.org.in/library/0.58521300_1530794876_census-of-india-2011.pdf'] },
  { k: 'ಹೊಸ ಲಿಪಿ', big: '1925', id: 'sant1410', t: 'Ol Chiki, the script of Santali, was created by Raghunath Murmu in 1925. It is one of the youngest scripts used for a language in India\'s Constitution.', src: WP('Ol Chiki script') },
];
function computedFacts() {
  const out = [], G = 'Glottolog ' + data.version, GL = [G, 'https://glottolog.org'];
  const byCountry = d3.rollup(langs.flatMap(l => (l.c || '').split(';').filter(Boolean)), v => v.length, c => c);
  const [tc, tn] = d3.greatest(byCountry, ([, n]) => n);
  out.push({ k: 'ಹೆಚ್ಚು ಭಾಷೆಗಳ ದೇಶ', big: num(tn), act: () => indiaLike({ country: tc }), t: `${countryName(tc)} has more languages than any other country: ${num(tn)} on this map.`, src: GL });
  const fam = d3.rollup(langs.filter(l => l.cl[0]), v => v.length, l => l.cl[0]), [tf, tfn] = d3.greatest(fam, ([, n]) => n);
  out.push({ k: 'ಅತಿ ದೊಡ್ಡ ಕುಟುಂಬ', big: num(tfn), act: () => indiaLike({ group: tf }), t: `${data.groups[tf]} is the largest language family by number of languages: ${num(tfn)}.`, src: GL });
  const iso = langs.filter(l => !l.cl.length).length;
  out.push({ k: 'ಏಕಾಂಗಿ ಭಾಷೆಗಳು', big: num(iso), t: `${num(iso)} languages are isolates: Glottolog relates them to no other language.`, src: GL });
  const gone = langs.filter(l => l.s === 6).length;
  out.push({ k: 'ಅಳಿದ ಭಾಷೆಗಳು', big: num(gone), act: () => indiaLike({ status: new Set([6]) }), t: `${num(gone)} languages on the map have no speakers left. Some are dormant and being revived.`, src: GL });
  const inSt = d3.rollup(langs.filter(l => (l.c || '').split(';').includes('IN') && l.st), v => v.length, l => l.st), [ts, tsn] = d3.greatest(inSt, ([, n]) => n);
  out.push({ k: 'ಭಾರತದ ಬಹುಭಾಷಾ ರಾಜ್ಯ', big: num(tsn), act: () => indiaLike({ country: 'IN', state: ts }), t: `${ts} has the most languages of any Indian state on this map: ${num(tsn)}.`, src: GL });
  if (dialects) { const [di, dv] = d3.greatest(Object.entries(dialects.langs), ([, v]) => v.length), dl = byId.get(di);
    const some = dv.slice(0, 3).map(e => e.n).join(', ');
    out.push({ k: 'ಉಪಭಾಷೆಗಳು', big: num(dialects.count), id: di, t: `${num(dialects.count)} dialects and varieties of ${num(Object.keys(dialects.langs).length)} languages are listed, ${num(dialects.langs.nucl1305?.length || 0)} of them for Kannada.${dl ? ` ${dl.n} has the most, ${num(dv.length)}, among them ${some}.` : ''}`, src: ['Glottolog and Wikidata; Census of India 2011', 'https://glottolog.org'] }); }
  if (typology) out.push(...typology.facts.filter(f => !f.id || byId.has(f.id)));
  const ms = d3.greatest(langs.filter(l => l.w), l => l.w.length);
  if (ms) out.push({ k: 'ಹೆಚ್ಚು ಲಿಪಿಗಳು', big: num(ms.w.length), id: ms.id, t: `${ms.n} is written in ${ms.w.length} scripts: ${ms.w.map(c => data.scripts[c]?.[0] || c).join(', ')}.`, src: ['Wikidata and Unicode CLDR', 'https://cldr.unicode.org'] });
  return out;
}
function indiaLike(f) { tour = null; pins = []; stop(); state = { ...F0(), ...f }; setYear(9999, false); apply({ fit: true }); open('list'); }
let facts = [];
function renderFacts(push = true) {
  facts = [...FACTS.slice(0, 1), ...computedFacts(), ...FACTS.slice(1)];
  show('facts', 'ಸ್ವಾರಸ್ಯ · Did you know?', `<div class="facts-grid">${facts.map((f, i) => `<button class="fact" data-fact="${i}">
    <small>${esc(f.k)}</small><b>${esc(f.big)}</b><span>${esc(f.t)}</span><em>${esc(f.src[0])}</em></button>`).join('')}</div>
    <p class="muted">Tap a fact to see it on the map. Every number links back to its source on the language's card or in the sources page.</p>`, { push });
  $('pbody').querySelectorAll('[data-fact]').forEach(b => b.onclick = () => {
    const f = facts[+b.dataset.fact];
    if (f.act) return f.act();
    const l = byId.get(f.id); if (l) select(l, true);
  });
}

/* India: one tap to the subcontinent, its Constitution, Census, scripts and endangered languages */
// Brahmi's descendants among India's scheduled-language scripts. Source: Brahmic scripts, Wikipedia.
const BRAHMI = ['Brahmi · ಬ್ರಾಹ್ಮಿ (c. 3rd century BCE)', [
  ['Tamil-Brahmi', [['Vatteluttu']]],
  ['Gupta', [['Siddham', [['Nagari', [['Devanagari: Hindi, Marathi, Sanskrit, Nepali, Konkani, Bodo, Dogri, Maithili'], ['Gujarati']]],
    ['Eastern Nagari', [['Bengali–Assamese: Bengali, Assamese, Manipuri']]], ['Odia']]],
    ['Sharada', [['Landa', [['Gurmukhi: Punjabi']]]]]]],
  ['Kadamba', [['Kannada'], ['Telugu']]],
  ['Pallava', [['Grantha', [['Malayalam']]], ['Tamil']]]]];
const tree = ([n, kids = []]) => `<li>${esc(n)}${kids.length ? `<ul>${kids.map(tree).join('')}</ul>` : ''}</li>`;
const joined = l => +((l.in || []).find(x => x.k === 'constitution')?.t.match(/\d{4}/)?.[0] || 0);
const inIndia = l => (l.c || '').split(';').includes('IN');
let cYear = 4, cTimer = null;
function censusBars() {
  const i = cYear, rows = Object.entries(census.langs).map(([id, x]) => ({ id, n: x.n, v: x.v[i], l: byId.get(id) })).sort((a, b) => (b.v || 0) - (a.v || 0));
  const max = d3.max(rows, r => r.v) || 1, top = rows[0].v;
  bubbles = rows.filter(r => r.v && r.l).map(r => [r.l, Math.max(3, Math.sqrt(r.v / top) * 46), r.n]);
  draw();
  const yr = census.years[i];
  return `<div class="chips" id="cYears">${census.years.map((y, j) => `<button data-y="${j}" aria-pressed="${j === i}">${y}</button>`).join('')}<button id="cPlay">${cTimer ? '❚❚' : '▶'}</button></div>
    ${census.notes[yr] ? `<p class="muted">${esc(census.notes[yr])}</p>` : ''}
    <ul class="bars">${rows.map(r => `<li><button data-id="${r.id}"><b>${esc(r.n)}</b><i style="width:${(r.v || 0) / max * 100}%"></i><span>${r.v ? num(r.v) : 'not counted'}</span><small>${r.l && joined(r.l) ? 'Schedule since ' + joined(r.l) : ''}</small></button></li>`).join('')}</ul>
    <p class="muted">Source: <a href="${esc(census.url)}" target="_blank" rel="noopener">${esc(census.title)} ↗</a></p>`;
}
function wireCensus() {
  $('cYears').onclick = e => { const b = e.target.closest('[data-y]'); if (b) { stopCensus(); cYear = +b.dataset.y; $('census').innerHTML = censusBars(); wireCensus(); } };
  $('cPlay').onclick = () => {
    if (cTimer) return stopCensus();
    cYear = 0; cTimer = setInterval(() => { if (view.name !== 'india' || cYear >= census.years.length - 1) return stopCensus(); cYear++; $('census').innerHTML = censusBars(); wireCensus(); }, reduced ? 2000 : 1300);
    $('census').innerHTML = censusBars(); wireCensus();
  };
}
function stopCensus() { clearInterval(cTimer); cTimer = null; if ($('cPlay')) $('cPlay').textContent = '▶'; }
function indiaMap(extra = {}) { tour = null; pins = []; stop(); state = { ...F0(), country: 'IN', ...extra }; setYear(9999, false); apply({ fit: true }); }
async function renderIndia(push = true) {
  census ||= await get('data/census.json').catch(() => null);
  const ind = langs.filter(inIndia), by = d3.rollup(ind, v => v.length, l => l.s);
  const endangered = ind.filter(l => l.s >= 2 && l.s <= 5);
  const states = d3.sort(d3.rollup(endangered.filter(l => l.st), v => v.length, l => l.st), ([, n]) => -n).slice(0, 8);
  const tours = stories.filter(x => x.india || x.id === 'kannada' || x.id === 'andaman');
  show('india', 'ಭಾರತ · India', `
    <p>${esc(num(ind.length))} languages on this map are spoken in India, in four big families and a few isolates.${dialects ? (([n, m]) => ` For ${num(m)} of them the map also lists dialects and varieties: ${num(n)} in all, from Glottolog, Wikidata, the 2011 Census and cited studies.`)(dialectsOf(ind)) : ''}</p>
    ${census ? `<ul class="facts">${census.facts.map(f => `<li>${esc(f.t)} <a href="${esc(f.src[1])}" target="_blank" rel="noopener" title="${esc(f.src[0])}">↗</a></li>`).join('')}</ul>` : ''}
    <div class="row"><button class="pill solid" id="iMap">ಭಾರತದ ನಕ್ಷೆ · Show India</button><button class="pill" id="iFam">ಕುಟುಂಬವಾರು · By family</button><button class="pill" id="iScript">ಲಿಪಿವಾರು · By script</button></div>
    <div class="sec"><h3>ಕಥೆಗಳು · Stories of India</h3>
      ${tours.map(x => `<button class="pill" data-story="${esc(x.id)}" style="margin:4px 0;width:100%;justify-content:flex-start">${esc(x.title)} · ${x.steps.length}</button>`).join('')}</div>
    <div class="sec"><h3>ಜನಗಣತಿ · Census through time</h3>
      <p class="muted">Mother-tongue speakers of the 22 scheduled languages at each Census. The circles on the map grow and shrink with them.</p>
      <div id="census">${census ? censusBars() : '<p class="muted">Census data could not be loaded.</p>'}</div></div>
    <div class="sec"><h3>ಅಪಾಯದಲ್ಲಿರುವ ಭಾರತ · Endangered India</h3>
      <div class="counts">${[1, 2, 3, 4, 5, 6, 0].filter(s => by.get(s)).map(s => `<span style="--c:${STATUS[s].c}">${num(by.get(s))} ${STATUS[s].en}</span>`).join('')}</div>
      <p>${num(endangered.length)} languages of India are threatened or worse, and ${num(by.get(6) || 0)} have fallen silent. Most are tribal languages of the Northeast, the central hills and the Andaman Islands.</p>
      <ul class="bars">${states.map(([st, n]) => `<li><button data-st="${esc(st)}"><b>${esc(st)}</b><i style="width:${n / states[0][1] * 100}%"></i><span>${n}</span></button></li>`).join('')}</ul>
      <div class="row"><button class="pill solid" id="iEnd">ಅಪಾಯದಲ್ಲಿರುವ ಭಾಷೆಗಳು · Show them</button><button class="pill" id="iGone">ಅಳಿದ ಭಾಷೆಗಳು · Fallen silent</button></div>
      <p class="muted">Status: Glottolog's endangerment status, combining UNESCO, Ethnologue and ElCat.</p></div>
    <div class="sec"><h3>ಲಿಪಿಗಳು · Scripts from Brahmi</h3>
      <ul class="stree">${tree(BRAHMI)}</ul>
      <p class="muted">Not from Brahmi: Perso-Arabic (Urdu, Kashmiri, Sindhi), Ol Chiki (Santali, 1925), Latin (English). Source: <a href="https://en.wikipedia.org/wiki/Brahmic_scripts" target="_blank" rel="noopener">Brahmic scripts, Wikipedia ↗</a></p>
      <button class="pill solid" data-story="brahmi">▶ ಶಾಸನಗಳ ಪಯಣ · Tour the inscriptions</button></div>`, { push });
  if (census) wireCensus();
  $('iMap').onclick = () => { colourBy = 'status'; indiaMap(); };
  $('iFam').onclick = () => { colourBy = 'family'; indiaMap(); };
  $('iScript').onclick = () => { colourBy = 'script'; indiaMap(); };
  $('iEnd').onclick = () => { indiaMap({ status: new Set([2, 3, 4, 5]) }); open('list'); };
  $('iGone').onclick = () => { indiaMap({ status: new Set([6]) }); open('list'); };
  $('pbody').querySelectorAll('[data-st]').forEach(b => b.onclick = () => { indiaMap({ status: new Set([2, 3, 4, 5]), state: b.dataset.st }); open('list'); });
  $('pbody').querySelectorAll('[data-story]').forEach(b => b.onclick = () => startTour(b.dataset.story));
  if (push) { colourBy = 'status'; indiaMap(); }
}

/* findings, by week, with RSS */
let log = [];
function renderNews(push = true) {
  const weeks = d3.groups(log.slice(0, 400), c => { const d = new Date(c.d); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); });
  show('news', 'ಈ ವಾರ · This week in world languages', `<p class="muted">Every night the map is rebuilt from Glottolog, Wikidata, Wikipedia and Wikimedia Commons. What changed shows up here: new languages, status changes, older sources, new articles and recordings.</p>
    <div class="row"><a class="pill" href="feed.xml" target="_blank" rel="noopener">RSS feed</a></div>
    ${weeks.length ? weeks.map(([wk, cs]) => `<h3 class="news-week">Week of ${esc(wk)} · ${cs.length} findings</h3><ul class="news">${cs.map(c => `<li><button data-id="${esc(c.id)}">${esc(c.n)}</button> · ${esc(c.t)}: ${esc(c.v)}</li>`).join('')}</ul>`).join('')
      : `<p>First build from Glottolog ${esc(data.version)} on ${esc(data.updated)}. Findings from the nightly refresh will be listed here.</p>`}`, { push });
}
function renderAbout(push = true) {
  const n = $('about').content.cloneNode(true);
  n.querySelector('[data-k=version]').textContent = data.version;
  n.querySelector('[data-k=cite]').textContent = data.cite || '';
  show('about', 'ಮೂಲಗಳು · Where this comes from', '', { push });
  $('pbody').append(n);
}

/* search: languages and dialects as you type; a name opens it; anything else is read as a question */
const byName = new Map(), byId = new Map();
let dialectFocus = '';
const nk = s => s.toLowerCase().normalize('NFC').replace(/[\s\-–'’.,()]/g, ''); // "Are Bhashe" finds Arebhashe
// One search index: every language (name, own-script name, ISO code) and, once dialects.json loads, every dialect name.
let index = [];
const indexLangs = () => { const all = [...langs, ...more]; index = all.flatMap(l => [l.n, l.nn].filter(Boolean).map(t => ({ k: nk(t), t, l }))).concat(all.filter(l => l.iso).map(l => ({ k: nk(l.iso), t: l.n, l, iso: 1 }))); };
function indexDialects() {
  for (const [id, list] of Object.entries(dialects.langs)) {
    const l = byId.get(id); if (!l) continue;
    for (const e of list) for (const t of [e.n, e.nn, ...(e.aka || [])]) {
      const k = t && nk(t); if (!k) continue;
      index.push({ k, t, l, d: e.n });
    }
  }
}
// ISO codes count only when typed whole. Matches ranked: exact, then starts with, then contains; languages before dialects at the same rank; one row per thing.
function findNames(q, max = 40) {
  const nq = nk(q); if (!nq) return [];
  const hits = [];
  for (const x of index) { const at = x.k.indexOf(nq); if (at < 0 || (x.iso && x.k !== nq)) continue; hits.push([x.k === nq ? 0 : at === 0 ? 1 : 2, x.d ? 2 : x.l.off ? 1 : 0, x]); }
  hits.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2].t.length - b[2].t.length);
  const seen = new Set(), out = [];
  for (const [, , x] of hits) { const id = x.l.id + '|' + (x.d || ''); if (seen.has(id)) continue; seen.add(id); out.push(x); if (out.length >= max) break; }
  return out;
}
const hitLabel = x => x.d ? `ಉಪಭಾಷೆ · dialect of ${x.l.n}` : x.l.off ? [offLabel(x.l), x.l.c ? countryName(x.l.c.split(';')[0]) : x.l.m].filter(Boolean).join(' · ') : [STATUS[x.l.s].en, data.groups[x.l.cl[0]] || 'isolate', x.l.st || (x.l.c && countryName(x.l.c.split(';')[0]))].filter(Boolean).join(' · ');
const hitName = x => x.d ? (x.t === x.d ? x.d : `${x.t} (${x.d})`) : (x.t === x.l.n ? x.l.n : `${x.t} · ${x.l.n}`);
function openHit(x) { hideSugg(); if (x.d) openDialect([x.l, x.d]); else { select(x.l, true); $('q').blur(); } }
function openDialect([l, name]) { select(l, true, name); $('q').blur(); }

// Suggestions under the search box (a datalist cannot show which language a dialect belongs to, and some browsers hide it).
let sugg = [], suggAt = -1, suggTimer = 0;
const hideSugg = () => { $('sugg').hidden = true; $('q').setAttribute('aria-expanded', 'false'); suggAt = -1; };
function showSugg() {
  const q = $('q').value.trim();
  sugg = q.length >= 2 ? findNames(q, 10) : [];
  if (!sugg.length) return hideSugg();
  suggAt = -1;
  $('sugg').innerHTML = sugg.map((x, i) => `<li role="option" id="sg${i}" data-i="${i}"><b>${esc(hitName(x))}</b><small>${esc(hitLabel(x))}</small></li>`).join('');
  $('sugg').hidden = false; $('q').setAttribute('aria-expanded', 'true');
}
function moveSugg(d) {
  if ($('sugg').hidden) return;
  const n = sugg.length + 1; // the extra slot is "nothing picked", back in the search box
  suggAt = ((suggAt + 1 + d) % n + n) % n - 1;
  $('sugg').querySelectorAll('li').forEach((li, i) => li.setAttribute('aria-selected', i === suggAt));
  if (suggAt >= 0) $('q').setAttribute('aria-activedescendant', 'sg' + suggAt); else $('q').removeAttribute('aria-activedescendant');
}
$('q').addEventListener('input', () => { clearTimeout(suggTimer); suggTimer = setTimeout(showSugg, 80); });
$('q').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); moveSugg(1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); moveSugg(-1); }
  else if (e.key === 'Escape') hideSugg();
  else if (e.key === 'Enter' && suggAt >= 0 && !$('sugg').hidden) { e.preventDefault(); openHit(sugg[suggAt]); }
});
$('q').addEventListener('blur', () => setTimeout(hideSugg, 150));
$('sugg').addEventListener('pointerdown', e => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); openHit(sugg[+li.dataset.i]); } });
$('searchForm').addEventListener('submit', e => { e.preventDefault(); hideSugg(); search($('q').value); });

function search(q) {
  q = q.trim(); if (!q) return;
  const lq = q.toLowerCase();
  const l = byName.get(lq) || [...langs, ...more].find(l => l.iso === lq || l.id === lq || (l.nn && l.nn.toLowerCase() === lq));
  if (l) { select(l, true); $('q').blur(); return; }
  // A dialect name opens its card only when nothing else has that name (Marwari is also two languages, so it lists all three).
  const exact = findNames(q, 200).filter(x => x.k === nk(q));
  if (exact.length === 1 && exact[0].d && !langs.some(l => nk(l.n).startsWith(nk(q)))) return openHit(exact[0]);
  if (exact.length) return searchResults(q);
  const f = parseQuery(q, vocab);
  if (!Object.keys(f).length) return searchResults(q);
  stop(); state = F0();
  if (f.status) state.status = new Set(f.status);
  for (const k of ['group', 'macro', 'country', 'state', 'script']) if (f[k]) state[k] = f[k];
  if (f.year) setYear(f.year, false); else setYear(9999, false);
  listLimit = 150; sel = null; apply({ fit: true }); renderList(true); $('q').blur();
}
// Every language and dialect whose name holds the words, languages first.
let lastQ = '';
function searchResults(q, push = true) {
  lastQ = q;
  const hits = findNames(q, 200), ls = hits.filter(x => !x.d), ds = hits.filter(x => x.d);
  if (hits.length === 1) return openHit(hits[0]);
  const tip = '<p class="muted">Try a language or dialect name, a place (Karnataka, Peru, Africa), a family (Dravidian), a script (Kannada script), a status (extinct, endangered) or a year (before 1900).</p>';
  if (!hits.length) return show('search', `Nothing found for “${q}”`, (dialects ? '' : '<p class="muted">Dialects are still loading; try again in a moment.</p>') + tip, { push });
  const li = x => `<li><button data-hit="${hits.indexOf(x)}">${x.l.off && !x.d ? '<i class="off"></i>' : `<i style="background:${colourOf(x.l)}"></i>`}<b>${esc(hitName(x))}</b><small>${esc(hitLabel(x))}</small></button></li>`;
  show('search', `“${q}” · ${num(ls.length)} ${ls.length === 1 ? 'language' : 'languages'}, ${num(ds.length)} ${ds.length === 1 ? 'dialect' : 'dialects'}`, `
    ${ls.length ? `<h3>ಭಾಷೆಗಳು · Languages</h3><ul class="list">${ls.map(li).join('')}</ul>` : ''}
    ${ds.length ? `<h3>ಉಪಭಾಷೆಗಳು · Dialects and varieties</h3><ul class="list">${ds.map(li).join('')}</ul>` : ''}
    ${hits.length >= 200 ? '<p class="muted">Showing the first 200. Type more of the name to narrow it.</p>' : ''}`, { push });
  $('pbody').querySelectorAll('[data-hit]').forEach(b => b.onclick = () => openHit(hits[+b.dataset.hit]));
  $('q').blur();
}

/* theme and install */
const THEMES = [
  ['', 'ಸ್ವಯಂ · Automatic', 'Follows your device, light by day, dark at night', ['#f8f9fa', '#6a3aa0', '#14121c', '#b996ee']],
  ['light', 'ಸಂಚಯ · Sanchaya', 'The Sanchaya purple on white', ['#f8f9fa', '#e4e8f3', '#6a3aa0', '#b0327e']],
  ['dark', 'ರಾತ್ರಿ · Night', 'Sanchaya colours after dark', ['#14121c', '#2a2638', '#b996ee', '#b0327e']],
  ['palm', 'ತಾಳೆಗರಿ · Palm leaf', 'Warm manuscript tones', ['#f3e6c4', '#fdf6e3', '#8a4b12', '#b5651d']],
  ['midnight', 'ನೀಲ · Midnight blue', 'Deep blue, easy on the eyes', ['#0b1630', '#1c2d55', '#7cc4ff', '#2b6cb0']],
  ['contrast', 'ಸ್ಪಷ್ಟ · High contrast', 'Black, white and yellow for low vision', ['#000000', '#2a2a2a', '#ffd60a', '#ffffff']],
];
function setTheme(id) {
  if (id) document.documentElement.dataset.theme = id; else delete document.documentElement.dataset.theme;
  try { id ? localStorage.setItem('bs-theme', id) : localStorage.removeItem('bs-theme'); } catch { /* private mode */ }
}
function renderThemes(push = true) {
  const cur = document.documentElement.dataset.theme || '';
  show('themes', 'ಬಣ್ಣ · Themes', `<div class="themes">${THEMES.map(([id, name, note, sw]) => `<button data-theme-id="${id}" aria-pressed="${id === cur}">
    <span class="sw">${sw.map(c => `<i style="background:${c}"></i>`).join('')}</span><b>${name}</b><small>${note}</small></button>`).join('')}</div>`, { push });
  $('pbody').querySelectorAll('[data-theme-id]').forEach(b => b.onclick = () => { setTheme(b.dataset.themeId); renderThemes(false); });
}
$('theme').onclick = () => open('themes');
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', draw);
new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('install').hidden = false; });
$('pfoot').addEventListener('click', e => { if (e.target.closest('[data-act=about]')) open('about'); });
// Phones can close the footer; the choice is kept, and the © button in the panel head shows it again.
function setFoot(on, keep = true) {
  if (on) delete panel.dataset.foot; else panel.dataset.foot = 'off';
  $('fopen').hidden = on;
  if (keep) try { on ? localStorage.removeItem('bs-foot') : localStorage.setItem('bs-foot', 'off'); } catch { /* private mode */ }
}
try { if (localStorage.getItem('bs-foot') === 'off') setFoot(false, false); } catch { /* private mode */ }
$('fclose').onclick = () => { setFoot(false); $('fopen').focus(); };
$('fopen').onclick = () => { setFoot(true); if (panel.dataset.size === 'peek') size('half'); $('fclose').focus(); };
$('install').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('install').hidden = true; };

/* start */
async function main() {
  try {
    const [w, d] = await Promise.all([get('world.json'), get('languages.json')]);
    world = { land: topojson.merge(w, w.objects.countries.geometries), borders: topojson.mesh(w, w.objects.countries, (a, b) => a !== b) };
    data = d; langs = d.langs;
  } catch (e) { $('ptitle').textContent = 'Could not load the map data'; $('pbody').textContent = e.message; return; }
  const fam = d3.rollup(langs, v => v.length, l => l.cl[0] || '');
  data.top = [...fam].filter(([k]) => k).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  data.scripts ||= {};
  for (const l of langs) { l.on = true; byName.set(l.n.toLowerCase(), l); byId.set(l.id, l); }
  // Glottolog entries with no dot: findable by name, code and permalink, never drawn as a mapped language. A mapped language keeps its name.
  more = data.more || [];
  for (const l of more) { l.off = true; l.on = false; if (!byName.has(l.n.toLowerCase())) byName.set(l.n.toLowerCase(), l); byId.set(l.id, l); }
  indexLangs();
  vocab = vocabulary(data, countryName);
  new ResizeObserver(resize).observe(canvas);
  resize(); apply(); renderList();
  const h = parseRid(location.hash), pick = byId.get(h.lang);
  if (pick) { if (h.kind) focusRid = rid(h.lang, h.kind, h.key); select(pick, true); }
  get('sources.json').then(s => { src = s; if (sel && view.name === 'lang') card(sel, false); }, () => {});
  get('changes.json').then(c => { log = c; }, () => {});
  get('stories.json').then(s => { stories = s; }, () => {});
  get('data/census.json').then(c => { census ||= c; if (sel && view.name === 'lang') card(sel, false); }, () => {});
  get('migrations.json').then(m => { migrations = m; }, () => {});
  get('dialects.json').then(d => { dialects = d; indexDialects(); dpts = Object.entries(d.langs).flatMap(([id, a]) => (l => l ? a.filter(e => e.la != null).map(e => ({ l, d: e.n, la: e.la, lo: e.lo })) : [])(byId.get(id))); placeDialects(); draw(); if (sel && view.name === 'lang') card(sel, false); else if (['list', 'search', 'india', 'facts'].includes(view.name)) open(view.name, false); }, () => {});
  get('typology.json').then(t => { typology = t; hasTyp.s = new Set(t.ids.s); hasTyp.g = new Set(t.ids.g);
    if (sel && view.name === 'lang') card(sel, false); else if (['list', 'facts'].includes(view.name)) open(view.name, false); }, () => {});
  get('stages.json').then(s => { stages = s.filter(x => byId.has(x.from) && byId.has(x.to)); if (sel && view.name === 'lang') card(sel, false); }, () => {});
}
addEventListener('hashchange', () => {
  const h = parseRid(location.hash), l = byId.get(h.lang);
  if (!l) return;
  focusRid = h.kind ? rid(h.lang, h.kind, h.key) : '';
  if (l !== sel) select(l, true); else if (focusRid) card(l, false);
});
main();
try { if ('serviceWorker' in navigator && /(^|\.)sanchaya\.net$|github\.io$/.test(location.hostname)) navigator.serviceWorker.register('sw.js'); } catch { /* sandboxed frames refuse it */ }
