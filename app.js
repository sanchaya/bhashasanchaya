// ಭಾಷಾ ಸಂಚಯ: draws every language in languages.json on a canvas world map; a click opens its card with sources.
import { STATUS, FAMILY_COLOURS, visible, firstYear, silent, commonsFile, commonsPage, audioLabel, wikidataUrl, wikipediaUrl, archiveUrl, glottologRef, citation } from './langs.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const get = f => fetch(f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });
const country = (() => { try { const d = new Intl.DisplayNames(['en'], { type: 'region' }); return c => { try { return d.of(c); } catch { return c; } }; } catch { return c => c; } })();

const canvas = $('map'), ctx = canvas.getContext('2d');
const state = { status: new Set([0, 1, 2, 3, 4, 5, 6]), group: '', year: 9999, colour: 'status', sel: null };
let data, langs = [], world, tree, src, t = d3.zoomIdentity, W = 0, H = 0;
const projection = d3.geoEqualEarth();
const path = d3.geoPath(projection, ctx);
let famColour = () => '#999';

function resize() {
  const dpr = window.devicePixelRatio || 1;
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  projection.fitExtent([[8, 8], [W - 8, H - 8]], { type: 'Sphere' });
  for (const l of langs) [l.x, l.y0] = projection([l.lo, l.la]);
  tree = d3.quadtree(langs, l => l.x, l => l.y0);
  draw();
}

function colourOf(l) { return state.colour === 'family' ? famColour(l) : STATUS[l.s].c; }

function draw() {
  if (!W) return;
  const dpr = window.devicePixelRatio || 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(t.x, t.y); ctx.scale(t.k, t.k);
  ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = '#e4e8f3'; ctx.fill();
  if (world) {
    ctx.beginPath(); path(world.land); ctx.fillStyle = '#fbfaf7'; ctx.fill();
    ctx.beginPath(); path(world.borders); ctx.strokeStyle = '#d9d4e4'; ctx.lineWidth = 0.6 / t.k; ctx.stroke();
  }
  ctx.restore();
  const r = Math.max(1.6, Math.min(5, 1.8 * Math.sqrt(t.k)));
  let n = 0;
  // Silent (extinct) languages are drawn last as dark rings so living ones never hide them.
  for (const pass of [false, true]) for (const l of langs) {
    if (silent(l, state.year) !== pass || !l.on) continue;
    const x = t.applyX(l.x), y = t.applyY(l.y0);
    if (x < -5 || y < -5 || x > W + 5 || y > H + 5) continue;
    n++;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
    if (pass && state.colour === 'status') { ctx.strokeStyle = STATUS[6].c; ctx.lineWidth = 1.4; ctx.stroke(); }
    else { ctx.fillStyle = colourOf(l); ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1; }
  }
  if (state.sel) {
    const x = t.applyX(state.sel.x), y = t.applyY(state.sel.y0);
    ctx.beginPath(); ctx.arc(x, y, r + 6, 0, 7); ctx.strokeStyle = '#b0327e'; ctx.lineWidth = 3; ctx.stroke();
  }
  return n;
}

function applyFilters() {
  let n = 0, gone = 0;
  for (const l of langs) if ((l.on = visible(l, state))) { n++; if (silent(l, state.year)) gone++; }
  const big = $('bigyear');
  big.hidden = state.year >= 9999;
  if (!big.hidden) big.innerHTML = `${state.year}<small>${n.toLocaleString()} on record · ${gone.toLocaleString()} fallen silent</small>`;
  const yr = state.year < 9999 ? ` documented by ${state.year}` : '';
  const grp = state.group ? ` in ${data.groups[state.group]}` : '';
  $('status').textContent = `${n.toLocaleString()} of ${langs.length.toLocaleString()} languages${grp}${yr} · Glottolog ${data.version} · refreshed ${data.updated}`;
  legend();
  draw();
}

function legend() {
  const count = s => langs.filter(l => l.s === s && visible(l, { ...state, status: new Set([s]) })).length;
  $('legend').innerHTML = (state.colour === 'status' ? [1, 2, 3, 4, 5, 6, 0] : []).map(s =>
    `<button class="chip" data-s="${s}" aria-pressed="${state.status.has(s)}"><i style="background:${STATUS[s].c}"></i>${STATUS[s].kn} · ${STATUS[s].en} <small>${count(s).toLocaleString()}</small></button>`).join('')
    + (state.colour === 'family' ? data.top.slice(0, FAMILY_COLOURS.length).map((f, i) =>
      `<button class="chip" data-f="${f}"><i style="background:${FAMILY_COLOURS[i]}"></i>${esc(data.groups[f])}</button>`).join('')
      + `<span class="chip" aria-hidden="true"><i style="background:#b9b4c4"></i>other families</span>` : '');
}

$('legend').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.f) { setGroup(b.dataset.f); return; }
  const s = +b.dataset.s;
  state.status.has(s) ? state.status.delete(s) : state.status.add(s);
  applyFilters();
});

function setGroup(id) {
  const sel = $('family');
  if (id && ![...sel.options].some(o => o.value === id)) sel.add(new Option(data.groups[id], id), 1);
  sel.value = id; state.group = id; applyFilters();
}
$('family').onchange = e => setGroup(e.target.value);
$('colour').onchange = e => { state.colour = e.target.value; applyFilters(); };
function setYear(y) {
  $('year').value = y; state.year = y >= +$('year').max ? 9999 : y;
  $('yearOut').textContent = state.year === 9999 ? 'today' : y; applyFilters();
}
$('year').oninput = e => { stop(); setYear(+e.target.value); };

// Time travel: the timeline plays from 1500 to today, about 14 seconds.
let timer = null;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function stop() { clearInterval(timer); timer = null; $('play').textContent = '▶ ಕಾಲಯಾನ · Time travel'; }
$('play').onclick = () => {
  if (timer) return stop();
  let y = state.year >= 9999 ? +$('year').min : state.year;
  $('play').textContent = '❚❚ ನಿಲ್ಲಿಸಿ · Pause';
  timer = setInterval(() => {
    y = Math.min(y + (reduced ? 25 : 4), +$('year').max);
    setYear(y);
    if (y >= +$('year').max) stop();
  }, reduced ? 600 : 100);
};

// Zoom and pan
const zoom = d3.zoom().scaleExtent([1, 40]).on('zoom', e => { t = e.transform; $('tip').hidden = true; draw(); });
d3.select(canvas).call(zoom).on('dblclick.zoom', null);
$('zin').onclick = () => d3.select(canvas).transition().call(zoom.scaleBy, 2);
$('zout').onclick = () => d3.select(canvas).transition().call(zoom.scaleBy, 0.5);
$('zreset').onclick = () => d3.select(canvas).transition().call(zoom.transform, d3.zoomIdentity);

function near(e) {
  const [mx, my] = d3.pointer(e, canvas);
  let best = null, bd = (10 / t.k) ** 2;
  tree.visit((node, x0, y0, x1, y1) => {
    const ix = t.invertX(mx), iy = t.invertY(my), rad = 10 / t.k;
    if (!node.length) for (let d = node; d; d = d.next) {
      const l = d.data, dd = (l.x - ix) ** 2 + (l.y0 - iy) ** 2;
      if (l.on && dd < bd) { bd = dd; best = l; }
    }
    return x0 > ix + rad || x1 < ix - rad || y0 > iy + rad || y1 < iy - rad;
  });
  return { l: best, mx, my };
}
canvas.addEventListener('pointermove', e => {
  if (!tree || e.buttons) return;
  const { l, mx, my } = near(e), tip = $('tip');
  tip.hidden = !l; canvas.style.cursor = l ? 'pointer' : '';
  if (l) { tip.textContent = `${l.n} · ${STATUS[l.s].en}`; tip.style.left = mx + 'px'; tip.style.top = my + 'px'; }
});
canvas.addEventListener('pointerleave', () => { $('tip').hidden = true; });
canvas.addEventListener('click', e => { const { l } = near(e); if (l) select(l, false); });

// Search
const byName = new Map();
$('filter').addEventListener('change', e => {
  const q = e.target.value.trim().toLowerCase(); if (!q) return;
  const l = byName.get(q) || langs.find(l => l.iso === q || l.id === q) || langs.find(l => l.n.toLowerCase().startsWith(q));
  if (l) select(l, true); else $('status').textContent = `No language called “${e.target.value}”.`;
});

function select(l, fly) {
  state.sel = l;
  if (location.hash.slice(1) !== l.id) history.replaceState(null, '', '#' + l.id);
  if (!l.on) { stop(); state.status.add(l.s); if (!l.cl.includes(state.group)) { state.group = ''; $('family').value = ''; } setYear(+$('year').max); }
  if (fly) { const k = Math.max(t.k, 6); d3.select(canvas).transition().duration(700).call(zoom.transform, d3.zoomIdentity.translate(W / 2 - l.x * k, H / 2 - l.y0 * k).scale(k)); }
  draw(); card(l);
}

async function card(l) {
  const box = $('detail'); box.hidden = false;
  const s = STATUS[l.s];
  const lineage = l.cl.length ? l.cl : [];
  const where = [l.iso && `ISO 639-3 <b>${esc(l.iso)}</b>`, esc(l.m), l.c && esc(l.c.split(';').map(country).join(', ')), `${l.la}, ${l.lo}`].filter(Boolean).join(' · ');
  const x = src?.[l.id] || {};
  box.innerHTML = `
    <h2>${esc(l.n)}<span class="badge" style="background:${s.c}">${s.kn} · ${s.en}</span></h2>
    <p class="sub">${where}${l.k ? ' · ' + esc(l.k) : ''}</p>
    <h3 class="muted">ವಂಶಾವಳಿ · Line of descent</h3>
    ${lineage.length ? `<ol class="lineage">${lineage.map(id => `<li><button data-g="${esc(id)}" title="Show every language in ${esc(data.groups[id])}">${esc(data.groups[id])}</button></li>`).join('')}<li><button disabled>${esc(l.n)}</button></li></ol>`
      : `<p class="muted">An isolate: Glottolog relates it to no other language.</p>`}
    <div class="facts">
      <section><h3>ಸ್ಥಿತಿ · Living or lost</h3><p>${esc(s.desc)}</p>
        ${x.sc ? `<p class="muted">“${esc(x.sc)}”</p>` : ''}
        ${x.sr ? `<p><a href="${glottologRef(x.sr)}" target="_blank" rel="noopener">Source for this status ↗</a></p>` : ''}</section>
      <section><h3>ಹಳೆಯ ದಾಖಲೆ · Oldest description</h3>
        ${l.y ? `<p><b>${l.y}</b>${x.r ? ' · ' + esc(x.r) : ''}</p>${x.rr ? `<p><a href="${glottologRef(x.rr)}" target="_blank" rel="noopener">Reference in Glottolog ↗</a></p>` : ''}`
          : '<p class="muted">Glottolog lists no grammar, dictionary or text for this language yet.</p>'}</section>
    </div>
    <section class="facts-one"><h3 class="muted">ಕೇಳಿ · Hear it</h3>
      ${l.au?.length ? `<div class="hear">${l.au.map(f => `<figure><audio controls preload="none" src="${esc(commonsFile(f))}"></audio><figcaption>${esc(audioLabel(f))} · <a href="${esc(commonsPage(f))}" target="_blank" rel="noopener">Commons ↗</a></figcaption></figure>`).join('')}</div>`
        : `<p class="muted">No recording linked yet. Record one on <a href="https://lingualibre.org" target="_blank" rel="noopener">Lingua Libre</a>; it will show up here after the nightly refresh.</p>`}
      <p><a href="${esc(archiveUrl(l, 'audio'))}" target="_blank" rel="noopener">Recordings on Archive.org ↗</a></p></section>
    <p class="wiki" id="wiki"></p>
    <div class="links">
      <a href="https://glottolog.org/resource/languoid/id/${esc(l.id)}" target="_blank" rel="noopener">Glottolog ↗</a>
      <a href="${esc(wikidataUrl(l))}" target="_blank" rel="noopener">Wikidata ↗</a>
      <a href="${esc(wikipediaUrl(l, 'en'))}" target="_blank" rel="noopener">Wikipedia ↗</a>
      ${l.kn ? `<a href="${esc(wikipediaUrl(l, 'kn'))}" target="_blank" rel="noopener">ಕನ್ನಡ ವಿಕಿಪೀಡಿಯ ↗</a>` : ''}
      <a href="${esc(archiveUrl(l))}" target="_blank" rel="noopener">Archive.org texts ↗</a>
      <button id="cite">Copy citation</button>
    </div>`;
  box.querySelector('.lineage')?.addEventListener('click', e => { const g = e.target.closest('[data-g]'); if (g) setGroup(g.dataset.g); });
  $('cite').onclick = async e => {
    try { await navigator.clipboard.writeText(citation(l, data, x)); e.target.textContent = 'Copied'; }
    catch { e.target.textContent = 'Copy blocked: select the text in Sources'; }
  };
  if (!src) { try { src = await get('sources.json'); if (state.sel === l) card(l); } catch { /* sources are optional */ } return; }
  // Live Wikipedia summary where the browser allows it; the link above always works.
  if (l.wp) fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(l.wp)}`).then(r => r.ok ? r.json() : null)
    .then(w => { if (w?.extract && state.sel === l) $('wiki').textContent = w.extract + ' (Wikipedia, CC BY-SA)'; }).catch(() => {});
}

// Tabs, with the picked language in the address so it can be shared
document.querySelector('nav.tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  document.querySelectorAll('nav.tabs button').forEach(x => x.classList.toggle('active', x === b));
  for (const id of ['map', 'news', 'about']) $('tab-' + id).hidden = id !== b.dataset.tab;
  if (b.dataset.tab === 'map') resize();
});

function news(log) {
  $('news').innerHTML = log.length ? log.slice(0, 300).map(c =>
    `<li><time>${esc(c.d)}</time><span><button data-id="${esc(c.id)}">${esc(c.n)}</button> · ${esc(c.t)}: ${esc(c.v)}</span></li>`).join('')
    : `<li><time>${esc(data.updated)}</time><span>First build from Glottolog ${esc(data.version)}. Changes from the next nightly refresh will be listed here.</span></li>`;
}
$('news').addEventListener('click', e => {
  const b = e.target.closest('[data-id]'); const l = b && langs.find(x => x.id === b.dataset.id);
  if (l) { document.querySelector('[data-tab=map]').click(); select(l, true); }
});

// Story mode: guided, cited tours from stories.json
let stories = [], tour = null;
function showStep() {
  const st = stories.find(s => s.id === tour.id), step = st.steps[tour.i], box = $('story');
  document.querySelectorAll('#stories button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === tour.id));
  box.hidden = false;
  box.innerHTML = `<h3>${esc(st.title)}</h3><p>${esc(step.text)}</p>
    <p class="src">Source: ${step.src.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)} ↗</a>`).join(' · ')}</p>
    <nav><button class="btn" id="sPrev" ${tour.i ? '' : 'disabled'}>‹ ಹಿಂದೆ</button><span>${tour.i + 1} / ${st.steps.length}</span>
    ${tour.i < st.steps.length - 1 ? '<button class="btn" id="sNext">ಮುಂದೆ ›</button>' : '<button class="btn" id="sEnd">ಮುಗಿಸಿ · Done</button>'}</nav>`;
  $('sPrev').onclick = () => { tour.i--; showStep(); };
  if ($('sNext')) $('sNext').onclick = () => { tour.i++; showStep(); };
  if ($('sEnd')) $('sEnd').onclick = endTour;
  stop(); setGroup(step.g || ''); setYear(+$('year').max);
  const l = langs.find(x => x.id === step.at);
  if (l) { state.sel = l; card(l); const k = step.k || 6;
    d3.select(canvas).transition().duration(reduced ? 0 : 1200).call(zoom.transform, d3.zoomIdentity.translate(W / 2 - l.x * k, H / 2 - l.y0 * k).scale(k)); }
}
function endTour() { tour = null; $('story').hidden = true; document.querySelectorAll('#stories button').forEach(b => b.setAttribute('aria-pressed', false)); setGroup(''); }
$('stories').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { tour = { id: b.dataset.id, i: 0 }; showStep(); } });

async function main() {
  try {
    const [w, d] = await Promise.all([get('world.json'), get('languages.json')]);
    world = { land: topojson.merge(w, w.objects.countries.geometries), borders: topojson.mesh(w, w.objects.countries, (a, b) => a !== b) };
    data = d; langs = d.langs;
  } catch (e) { $('status').textContent = 'Could not load the map data: ' + e.message; return; }
  const fam = d3.rollup(langs, v => v.length, l => l.cl[0] || '');
  data.top = [...fam].filter(([k]) => k).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const idx = new Map(data.top.slice(0, FAMILY_COLOURS.length).map((f, i) => [f, FAMILY_COLOURS[i]]));
  famColour = l => idx.get(l.cl[0]) || (l.cl.length ? '#b9b4c4' : '#3d3550');
  $('family').insertAdjacentHTML('beforeend', data.top.map(f => `<option value="${esc(f)}">${esc(data.groups[f])} (${fam.get(f)})</option>`).join(''));
  $('names').innerHTML = langs.map(l => (byName.set(l.n.toLowerCase(), l), `<option value="${esc(l.n)}">`)).join('');
  $('gver').textContent = data.version;
  if (data.cite) $('gcite').textContent = data.cite;
  for (const l of langs) l.on = true;
  new ResizeObserver(resize).observe(canvas);
  resize(); applyFilters();
  const pick = langs.find(l => l.id === location.hash.slice(1));
  if (pick) select(pick, true);
  get('changes.json').then(news, () => news([]));
  get('stories.json').then(s => { stories = s; $('stories').insertAdjacentHTML('beforeend', s.map(x => `<button data-id="${esc(x.id)}" aria-pressed="false">${esc(x.title)}</button>`).join('')); }, () => { $('stories').hidden = true; });
  get('sources.json').then(s => { src = s; if (state.sel) card(state.sel); }, () => {});
}
addEventListener('hashchange', () => { const l = langs.find(x => x.id === location.hash.slice(1)); if (l && l !== state.sel) select(l, true); });
main();
try { if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname.endsWith('sanchaya.net')) navigator.serviceWorker.register('sw.js'); } catch { /* sandboxed frames refuse it */ }
