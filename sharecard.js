// Share cards and print sheets: a picture of one language, sized for social media, and an A4 sheet with the fuller
// details. Both are made in the browser (a canvas and an HTML page), so they work offline and need no server, and both
// credit their sources and link back with a QR code. Pure: the page passes in the data, fonts and QR encoder, so the
// tests can run every function in Node.
import { STATUS, KEY_WALS, KEY_GB, OFF_MAP, CATEGORY } from './langs.js';
import { permalink, OFFICIAL, walsValue, gbValue, LICENSE, AUTHOR } from './cite.js';

export const SIZES = {
  wide: [1200, 630, 'ಅಗಲ ಚಿತ್ರ · Wide', 'link previews, X, Facebook, WhatsApp'],
  square: [1080, 1080, 'ಚೌಕ ಚಿತ್ರ · Square', 'Instagram and WhatsApp posts'],
  story: [1080, 1920, 'ಉದ್ದ ಚಿತ್ರ · Story', 'status and stories'],
};
const INK = '#1a1a2e', SOFT = '#4a4a68', PRIMARY = '#6a3aa0', BG = '#fbfaf7', LINE = '#e3dfea', TINT = '#f1ebf8';

// Fonts by script, for text in a language's own script. The page already loads the first six; the rest come from
// Google Fonts on demand (only the letters needed), and the system font stands in when offline.
const SCRIPT_FONTS = [
  [/[ಀ-೿]/, 'Noto Sans Kannada'], [/[ऀ-ॿ꣠-ꣿ]/, 'Noto Sans Devanagari'], [/[஀-௿]/, 'Noto Sans Tamil'],
  [/[ఀ-౿]/, 'Noto Sans Telugu'], [/[ഀ-ൿ]/, 'Noto Sans Malayalam'], [/[ঀ-৿]/, 'Noto Sans Bengali'],
  [/[਀-੿]/, 'Noto Sans Gurmukhi'], [/[઀-૿]/, 'Noto Sans Gujarati'], [/[଀-୿]/, 'Noto Sans Oriya'],
  [/[඀-෿]/, 'Noto Sans Sinhala'], [/[᱐-᱿]/, 'Noto Sans Ol Chiki'], [/[ꯀ-꯿ꫠ-꫿]/, 'Noto Sans Meetei Mayek'],
  [/[ༀ-࿿]/, 'Noto Serif Tibetan'], [/[က-႟]/, 'Noto Sans Myanmar'], [/[ក-៿]/, 'Noto Sans Khmer'],
  [/[฀-๿]/, 'Noto Sans Thai'], [/[຀-໿]/, 'Noto Sans Lao'], [/[֐-׿]/, 'Noto Sans Hebrew'],
  [/[܀-ݏ]/, 'Noto Sans Syriac'], [/[ހ-޿]/, 'Noto Sans Thaana'], [/[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/, 'Noto Naskh Arabic'],
  [/[ሀ-᎟ⶀ-⷟]/, 'Noto Sans Ethiopic'], [/[Ⴀ-ჿ]/, 'Noto Sans Georgian'], [/[԰-֏]/, 'Noto Sans Armenian'],
  [/[Ꭰ-᏿ꭰ-ꮿ]/, 'Noto Sans Cherokee'], [/[᐀-ᙿ]/, 'Noto Sans Canadian Aboriginal'], [/[ⴰ-⵿]/, 'Noto Sans Tifinagh'],
  [/[ꔀ-꘿]/, 'Noto Sans Vai'], [/[߀-߿]/, 'Noto Sans NKo'], [/[ᢀ-᢯᠀-᡿]/, 'Noto Sans Mongolian'],
  [/[぀-ヿ]/, 'Noto Sans JP'], [/[가-힯ᄀ-ᇿ㄰-㆏]/, 'Noto Sans KR'], [/[㐀-鿿]/, 'Noto Sans SC'],
];
const PRELOADED = new Set(['Noto Sans Kannada', 'Noto Sans Devanagari', 'Noto Sans Tamil', 'Noto Sans Telugu', 'Noto Sans Malayalam']);
const RTL = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
// The font a text needs, by its first letter outside Latin; '' when Latin (Inter, then Noto Sans for IPA and accents).
export const fontFor = text => SCRIPT_FONTS.find(([re]) => re.test(text || ''))?.[1] || '';
export const isRtl = text => RTL.test(text || '');
// Families to fetch for these texts, and the Google Fonts stylesheet that brings just their letters.
export function fontsNeeded(texts) {
  return [...new Set([...texts.filter(Boolean).map(fontFor), 'Noto Sans'])].filter(f => f && !PRELOADED.has(f));
}
export function fontsCss(families, texts) {
  if (!families.length) return '';
  const chars = [...new Set([...texts.filter(Boolean).join('')].filter(c => c.trim()))].join('');
  return 'https://fonts.googleapis.com/css2?' + families.map(f => `family=${f.replace(/ /g, '+')}:wght@400;700`).join('&')
    + `&text=${encodeURIComponent(chars)}&display=swap`;
}
const LABEL_STACK = "'Noto Sans Kannada', 'Inter', 'Noto Sans', 'Noto Sans Devanagari', 'Noto Sans Tamil', 'Noto Sans Telugu', 'Noto Sans Malayalam', system-ui, sans-serif";
// A font stack that puts the text's own script first.
export const stackFor = text => { const f = fontFor(text); return (f ? `'${f}', ` : '') + LABEL_STACK; };

const compact = n => n.toLocaleString('en', { notation: 'compact', maximumFractionDigits: 1 });
const num = n => Number(n).toLocaleString('en-IN');
// Concepts that read well on a card, in order of preference (English glosses from words/meta.json).
const CARD_WORDS = ['water', 'fire', 'sun', 'moon', 'stone', 'eye', 'hand', 'name', 'tree', 'fish', 'one', 'two'];

// Everything a card or sheet shows about one language, gathered from the files the page has loaded.
// c: { data, census, dialects, sounds, grammar, words: { m, entry } | null, countryName, citation }
export function facts(l, c) {
  const st = STATUS[l.s] || STATUS[0], groups = c.data.groups || {};
  const chain = (l.cl || []).map(g => groups[g]).filter(Boolean);
  const where = [...new Set([l.st, ...(l.c || '').split(';').filter(Boolean).map(c.countryName || (x => x))].filter(Boolean))];
  const f = {
    id: l.id, url: permalink(l.id), name: l.n, native: l.nn && l.nn !== l.n ? l.nn : '', iso: l.iso || '',
    status: { kn: st.kn, en: st.en, c: st.c, desc: st.desc }, chain, where, region: l.m || '',
    scripts: (l.w || []).map(k => c.data.scripts?.[k]?.[0] || k), oldest: l.y || null, lastUsed: l.ly || null,
    official: (l.of || []).map(([cc, s]) => `${(c.countryName || (x => x))(cc)}: ${OFFICIAL[s] || s}`),
    india: (l.in || []).map(x => x.t),
    off: l.why ? CATEGORY[l.k]?.[1] || OFF_MAP[l.why]?.[1] || '' : '', // a Glottolog entry the map leaves out: its category
    version: c.data.version, release: c.data.release || '', updated: c.data.updated, citation: c.citation || '',
  };
  // Speakers as the card shows them: the Census of India for scheduled languages, otherwise Wikidata's latest first-language count.
  const cen = c.census?.langs?.[l.id];
  if (cen) { const i = cen.v.findLastIndex(Boolean); if (i >= 0) f.speakers = { n: cen.v[i], year: c.census.years[i], kind: 'mother tongue', src: 'Census of India' }; }
  if (!f.speakers) {
    const all = (l.sp || []).filter(p => p[2] !== 'L2'), dated = all.filter(p => p[0]), p = (dated.length ? dated : all).at(-1);
    if (p) f.speakers = { n: p[1], year: p[0] || null, kind: p[2] === 'L1' ? 'first language' : '', src: 'Wikidata' };
  }
  const d = c.dialects?.langs?.[l.id] || [];
  if (d.length) { const ids = new Set(d.map(e => e.id).filter(Boolean)); f.dialects = { count: d.length, names: d.filter(e => !ids.has(e.p)).map(e => e.n) }; }
  const inv = c.sounds?.langs?.[l.id]?.[0];
  if (inv) f.sounds = { consonants: inv.k[0], vowels: inv.k[1], tones: inv.k[2], c: inv.c, v: inv.v, t: inv.t, inv: inv.i, n: inv.n, src: c.sounds.version, lic: c.sounds.license, more: c.sounds.langs[l.id].length - 1 };
  const G = c.grammar;
  if (G) {
    const w = G.wals?.langs?.[l.id], g = G.gb?.langs?.[l.id];
    const rows = [...(w ? KEY_WALS.map(([k, t]) => [t, walsValue(G.wals, k, w[2][G.wals.f.indexOf(k)] ?? '.'), 'WALS ' + k]) : []),
      ...(g ? KEY_GB.map(([k, t]) => [t, gbValue(G.gb, k, g[2][G.gb.f.indexOf(k)] ?? '.'), k]) : [])].filter(r => r[1]);
    if (rows.length) f.grammar = { rows, src: [w && G.wals.version, g && G.gb.version].filter(Boolean) };
  }
  const W = c.words;
  if (W?.entry) {
    const rec = W.entry.w?.[0], m = W.m;
    if (rec) {
      const rows = m.concepts.map(([, en, kn], i) => rec.f[i] ? [kn, en, rec.f[i]] : null).filter(Boolean);
      const pick = CARD_WORDS.map(w => rows.find(r => r[1] === w)).filter(Boolean);
      const s = m.sources[rec.id.slice(0, rec.id.indexOf(':'))] || {};
      f.words = { rows, pick: pick.length >= 4 ? pick : rows.slice(0, 8), ipa: !rec.w, list: rec.n, src: s.n || '', lic: /by-sa/i.test(s.lic) ? 'CC BY-SA 4.0' : /by\//i.test(s.lic) ? 'CC BY 4.0' : '' };
    }
    const t = W.entry.t?.find(x => x.id.startsWith('udhr:')) || W.entry.t?.[0];
    if (t) {
      const s = m.sources[t.id.slice(0, t.id.indexOf(':'))] || {};
      f.text = { t: t.t, lang: t.l || '', dir: t.dir || (isRtl(t.t) ? 'rtl' : ''), title: t.ti, udhr: t.id.startsWith('udhr:'), by: t.by || '', src: s.n || '', en: t.id.startsWith('udhr:') ? m.sources.udhr?.en || '' : '' };
    }
  }
  f.sources = [[`Glottolog ${f.version}`, 'CC BY 4.0'], l.q && ['Wikidata', 'CC0'], f.speakers?.src === 'Census of India' && ['Census of India', ''],
    l.of?.length && ['Unicode CLDR', ''], f.sounds && [f.sounds.src, f.sounds.lic], ...(f.grammar?.src || []).map(s => [s, 'CC BY 4.0']),
    f.words && [f.words.src, f.words.lic]].filter(Boolean);
  return f;
}

// One sentence of the text, for a small card: up to the first full stop of any script.
export const firstSentence = t => (String(t).match(/^.+?[.।॥።۔。！？!?](?=\s|$)/u) || [t])[0].trim();
const famLine = (f, short) => !f.chain.length ? (f.off ? `${f.off}: not classified in a family` : 'Isolate: related to no other known language')
  : (f.off ? f.off + ': ' : '') + (short && f.chain.length > 3 ? `${f.chain[0]} › ${f.chain[1]} › … › ${f.chain.at(-1)}` : f.chain.join(' › '));
const speakersLine = s => s && `${compact(s.n)}${s.year ? ' · ' + s.year : ''}`;

/* drawing on a canvas 2D context (a browser canvas or a test double) */
const font = (w, px, stack = LABEL_STACK) => `${w} ${px}px ${stack}`;
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null;
const graph = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const pieces = (s, sg) => sg ? [...sg.segment(s)].map(x => x.segment) : s.split(/(\s+)/);
// Wraps text into at most maxLines lines of maxW pixels, breaking between words (or letters, where a word is too long),
// and ends a cut text with an ellipsis.
export function wrap(g, text, maxW, maxLines = 99) {
  const out = []; let line = '';
  const push = () => { out.push(line.trimEnd()); line = ''; };
  for (const p of pieces(String(text || ''), seg)) {
    if (g.measureText(line + p).width <= maxW || !line.trim()) {
      if (g.measureText(line + p).width <= maxW) { line += p; continue; }
      for (const ch of pieces(p, graph)) { if (g.measureText(line + ch).width > maxW && line) push(); line += ch; } // a word wider than the line
      continue;
    }
    push(); line = p.trimStart();
  }
  if (line.trim()) push();
  if (out.length > maxLines) {
    const cut = out.slice(0, maxLines); let last = cut.at(-1);
    while (last && g.measureText(last + '…').width > maxW) last = pieces(last, graph).slice(0, -1).join('');
    cut[maxLines - 1] = last.trimEnd() + '…';
    return cut;
  }
  return out;
}
// Largest font size (down to min) at which text fits on one line.
function fit(g, text, w, size, min, weight, stack) {
  for (let s = size; s > min; s -= 2) { g.font = font(weight, s, stack); if (g.measureText(text).width <= w) return s; }
  g.font = font(weight, min, stack); return min;
}
function rrect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function text(g, s, x, y, { w = 0, rtl = false } = {}) {
  if (rtl) { g.direction = 'rtl'; g.textAlign = 'right'; g.fillText(s, x + w, y); g.direction = 'ltr'; g.textAlign = 'left'; } else g.fillText(s, x, y);
}
function pill(g, s, x, y, size, bg, fg, outline) {
  g.font = font(600, size); const w = g.measureText(s).width + size * 1.3, h = size * 1.75;
  rrect(g, x, y, w, h, h / 2);
  if (outline) { g.strokeStyle = bg; g.lineWidth = 2; g.stroke(); } else { g.fillStyle = bg; g.fill(); }
  g.fillStyle = fg; g.textBaseline = 'middle'; g.fillText(s, x + size * 0.65, y + h / 2 + 1); g.textBaseline = 'alphabetic';
  return w;
}
// Draws a QR code (a {n, dark(r, c)} matrix) with its quiet zone, in a white square of side s.
export function drawQr(g, m, x, y, s) {
  g.fillStyle = '#fff'; rrect(g, x, y, s, s, s * 0.06); g.fill();
  const cell = s / (m.n + 8), o = cell * 4; g.fillStyle = INK;
  for (let r = 0; r < m.n; r++) for (let c = 0; c < m.n; c++) if (m.dark(r, c)) g.fillRect(x + o + c * cell, y + o + r * cell, cell + 0.4, cell + 0.4);
}

// Draws the card for format `fmt` onto g (a canvas of SIZES[fmt]). o: { t: translate, qr: matrix, logo: image }.
// Returns the list of blocks drawn, which the tests check.
export function drawCard(g, f, fmt = 'wide', o = {}) {
  const [W, H] = SIZES[fmt], t = o.t || (s => s), wide = fmt === 'wide', story = fmt === 'story';
  const P = wide ? 56 : 72, k = wide ? 1 : story ? 1.2 : 1.1; // padding and type scale
  g.save(); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.fillStyle = BG; g.fillRect(0, 0, W, H);
  const grad = g.createLinearGradient(0, 0, W, 0); grad.addColorStop(0, '#b0327e'); grad.addColorStop(1, '#4b3c9e');
  g.fillStyle = grad; g.fillRect(0, 0, W, 12);
  // brand
  const lh = Math.round(48 * k);
  if (o.logo) g.drawImage(o.logo, P, 34, lh, lh);
  const bx = P + (o.logo ? lh + 14 : 0);
  g.fillStyle = PRIMARY; g.font = font(700, Math.round(26 * k), "'Noto Serif Kannada', " + LABEL_STACK); g.fillText(t('ಭಾಷಾ ಸಂಚಯ'), bx, 34 + lh * 0.52);
  g.fillStyle = SOFT; g.font = font(500, Math.round(16 * k), "'Inter', " + LABEL_STACK); g.fillText('Bhasha Sanchaya · languages of the world', bx, 34 + lh * 0.95);

  // QR and footer (the credit is drawn last, once it is known whether the sample text fitted)
  const drawn = [];
  const qs = wide ? 228 : story ? 260 : 220, foot = wide ? 0 : qs + 56;
  const colR = wide ? W - P - qs : W - P; // right edge of the text column
  const credit = () => `${t('ಆಧಾರ · Sources')}: ${f.sources.map(s => s[0]).join(', ')}${f.text?.udhr && drawn.includes('text') ? ', UDHR Article 1 from OHCHR, quoted' : ''}. © ${AUTHOR}, Bhasha Sanchaya · Sanchaya, ${LICENSE}`;
  let drawCredit;
  if (wide) {
    const qx = W - P - qs, qy = 120;
    if (o.qr) drawQr(g, o.qr, qx, qy, qs);
    g.fillStyle = SOFT; g.font = font(600, 17); g.textAlign = 'center';
    g.fillText(t('ಸ್ಕ್ಯಾನ್ ಮಾಡಿ · Scan to explore'), qx + qs / 2, qy + qs + 32);
    g.fillStyle = PRIMARY; g.font = font(700, 18, "'Inter', " + LABEL_STACK); g.fillText(f.url.replace(/^https:\/\//, ''), qx + qs / 2, qy + qs + 58);
    g.textAlign = 'left';
    drawCredit = () => { g.fillStyle = SOFT; g.font = font(400, 14.5); wrap(g, credit(), W - 2 * P, 2).forEach((s, i) => g.fillText(s, P, H - 46 + i * 20)); };
  } else {
    const fy = H - P - qs;
    g.strokeStyle = LINE; g.lineWidth = 2; g.beginPath(); g.moveTo(P, fy - 36); g.lineTo(W - P, fy - 36); g.stroke();
    if (o.qr) drawQr(g, o.qr, P, fy, qs);
    const tx = P + qs + 36, tw = W - P - tx;
    g.fillStyle = INK; g.font = font(700, Math.round(26 * k)); g.fillText(t('ಸ್ಕ್ಯಾನ್ ಮಾಡಿ · Scan to explore'), tx, fy + 34 * k);
    g.fillStyle = PRIMARY; g.font = font(700, Math.round(24 * k), "'Inter', " + LABEL_STACK); g.fillText(f.url.replace(/^https:\/\//, ''), tx, fy + 74 * k);
    drawCredit = () => { g.fillStyle = SOFT; g.font = font(400, Math.round(16 * k)); wrap(g, credit(), tw, story ? 6 : 5).forEach((s, i) => g.fillText(s, tx, fy + 112 * k + i * 22 * k)); };
  }

  // text column, filled top down with whatever fits
  const X = P, CW = colR - P - (wide ? 40 : 0), bottom = wide ? H - 78 : H - P - foot;
  let y = 34 + lh + (wide ? 44 : 64);
  const gap = Math.round((wide ? 20 : 26) * k);
  const block = (name, h, draw) => { if (y + h > bottom) return false; draw(y); y += h + gap; drawn.push(name); return true; };
  const label = (s, yy) => { g.fillStyle = SOFT; g.font = font(600, Math.round(17 * k)); g.fillText(t(s), X, yy); };

  // 1. names and status
  {
    const big = f.native || f.name, stack = stackFor(big), rtl = isRtl(big);
    const size = fit(g, big, CW, Math.round((wide ? 86 : 110) * k), Math.round(44 * k), 700, stack);
    const lines = wrap(g, big, CW, 2);
    const sub = f.native ? Math.round(36 * k) : 0, chip = Math.round(20 * k);
    // first baseline, further lines, room below the last line for letters that hang (Kannada's ottaksharas), the English name, the chips
    const h = size * 0.95 + (lines.length - 1) * size * 1.18 + size * 0.32 + (sub ? sub * 1.35 : 0) + 14 + chip * 1.75;
    block('title', h, y0 => {
      let yy = y0 + size * 0.95; g.fillStyle = PRIMARY; g.font = font(700, size, stack);
      lines.forEach((s, i) => { text(g, s, X, yy, { w: CW, rtl }); if (i < lines.length - 1) yy += size * 1.18; });
      yy += size * 0.32;
      if (sub) { g.fillStyle = INK; g.font = font(600, sub, "'Inter', " + LABEL_STACK); g.fillText(f.name, X, yy + sub * 0.95); yy += sub * 1.35; }
      let cx = X; const cy = yy + 14;
      cx += pill(g, t(`${f.status.kn} · ${f.status.en}`), cx, cy, chip, f.status.c, '#fff') + 10;
      if (f.iso) pill(g, `ISO 639-3 ${f.iso}`, cx, cy, chip, PRIMARY, PRIMARY, true);
    });
  }
  // 2. family
  {
    g.font = font(600, Math.round(26 * k)); const lines = wrap(g, famLine(f, wide), CW, 2), lsz = Math.round(26 * k);
    block('family', Math.round(17 * k) + 10 + lines.length * lsz * 1.3, y0 => {
      label('ವಂಶಾವಳಿ · Family', y0 + 17 * k);
      g.fillStyle = INK; g.font = font(600, lsz); lines.forEach((s, i) => g.fillText(s, X, y0 + 17 * k + 10 + lsz * (1 + i * 1.3)));
    });
  }
  // 3. where, speakers, script, oldest record: a grid of two columns
  {
    const cells = [['ಎಲ್ಲಿ ಮಾತನಾಡುತ್ತಾರೆ · Spoken in', f.where.slice(0, 3).join(', ')], ['ಮಾತನಾಡುವವರು · Speakers', speakersLine(f.speakers)],
      ['ಲಿಪಿ · Script', f.scripts.slice(0, 3).join(', ')], ['ಹಳೆಯ ದಾಖಲೆ · Oldest description', f.oldest && String(f.oldest)]].filter(c => c[1]);
    const colW = (CW - 28) / 2, vs = Math.round(25 * k), ls = Math.round(17 * k);
    g.font = font(600, vs);
    if (wide) cells.splice(2); // one row on the wide picture: where and how many
    const rows = []; for (let i = 0; i < cells.length; i += 2) rows.push(cells.slice(i, i + 2).map(([a, b]) => [a, wrap(g, b, colW, 2)]));
    const rh = r => ls + 10 + Math.max(...r.map(c => c[1].length)) * vs * 1.3 + 14;
    if (rows.length) block('facts', rows.reduce((s, r) => s + rh(r), 0) - 14, y0 => {
      let yy = y0;
      for (const r of rows) {
        r.forEach(([a, ls2], j) => { const x = X + j * (colW + 28); g.fillStyle = SOFT; g.font = font(600, ls); g.fillText(t(a), x, yy + ls);
          g.fillStyle = INK; g.font = font(600, vs); ls2.forEach((s, i) => g.fillText(s, x, yy + ls + 10 + vs * (1 + i * 1.3))); });
        yy += rh(r);
      }
    });
  }
  // 4. a line of text in the language
  if (f.text) {
    const s = story ? f.text.t : firstSentence(f.text.t), stack = stackFor(s), ts = Math.round(26 * k), rtl = f.text.dir === 'rtl';
    g.font = font(400, ts, stack); const lines = wrap(g, s, CW - 32, wide ? 2 : story ? 7 : 4);
    const cap = `${f.text.title}${f.text.udhr ? ', Universal Declaration of Human Rights' : ''}`;
    block('text', lines.length * ts * 1.55 + 22 + Math.round(16 * k) * 1.6, y0 => {
      g.fillStyle = TINT; rrect(g, X, y0, CW, lines.length * ts * 1.55 + 14, 12); g.fill();
      g.fillStyle = PRIMARY; g.fillRect(rtl ? X + CW - 5 : X, y0, 5, lines.length * ts * 1.55 + 14);
      g.fillStyle = INK; g.font = font(400, ts, stack); lines.forEach((l, i) => text(g, l, X + 20, y0 + 6 + ts * 1.2 + i * ts * 1.55, { w: CW - 36, rtl }));
      g.fillStyle = SOFT; g.font = font(400, Math.round(16 * k)); g.fillText(cap, X, y0 + lines.length * ts * 1.55 + 14 + Math.round(16 * k) * 1.4);
    });
  }
  // 5. basic words as chips: meaning · word
  if (f.words && !wide) {
    const ws = Math.round(22 * k), n = story ? 8 : 6, items = f.words.pick.slice(0, n).map(([kn, en, w]) => [t(`${kn} · ${en}`), w.split(', ')[0]]);
    g.font = font(500, ws); const pw = items.map(([m, w]) => g.measureText(m + '  ' + w).width + ws * 1.6);
    const rowsN = []; let cur = 0, line = 0; for (const w of pw) { if (cur + w > CW && cur) { line++; cur = 0; } rowsN.push(line); cur += w + 10; }
    const lines = line + 1, ch = ws * 1.9;
    block('words', Math.round(17 * k) + 14 + lines * (ch + 10) + Math.round(15 * k) * 1.4, y0 => {
      label('ಮೂಲ ಪದಗಳು · Basic words', y0 + 17 * k);
      let cx = X, ln = 0;
      items.forEach(([m, w], i) => {
        if (rowsN[i] !== ln) { ln = rowsN[i]; cx = X; }
        const yy = y0 + 17 * k + 14 + ln * (ch + 10);
        g.fillStyle = '#fff'; rrect(g, cx, yy, pw[i], ch, ch / 2); g.fill(); g.strokeStyle = LINE; g.lineWidth = 1.5; g.stroke();
        g.textBaseline = 'middle'; g.fillStyle = SOFT; g.font = font(500, ws); g.fillText(m, cx + ws * 0.8, yy + ch / 2 + 1);
        g.fillStyle = INK; g.font = font(700, ws, stackFor(w)); g.fillText(w, cx + ws * 0.8 + g.measureText(m + '  ').width * 1, yy + ch / 2 + 1);
        g.textBaseline = 'alphabetic'; cx += pw[i] + 10;
      });
      g.fillStyle = SOFT; g.font = font(400, Math.round(15 * k));
      g.fillText(`${f.words.ipa ? 'In the source’s phonetic spelling (IPA). ' : ''}${f.words.src}${f.words.lic ? ', ' + f.words.lic : ''}`, X, y0 + 17 * k + 14 + lines * (ch + 10) + 15 * k * 1.1);
    });
  }
  // 6. sounds, dialects and grammar, as one-line facts
  const lineFact = (name, lab, val, lines = 2) => {
    if (!val) return; const vs = Math.round(24 * k); g.font = font(600, vs); const ls = wrap(g, val, CW, lines);
    block(name, Math.round(17 * k) + 10 + ls.length * vs * 1.3, y0 => { label(lab, y0 + 17 * k); g.fillStyle = INK; g.font = font(600, vs); ls.forEach((s, i) => g.fillText(s, X, y0 + 17 * k + 10 + vs * (1 + i * 1.3))); });
  };
  if (!wide) {
    lineFact('dialects', 'ಉಪಭಾಷೆಗಳು · Dialects', f.dialects && `${num(f.dialects.count)}, among them ${f.dialects.names.slice(0, 8).join(', ')}`);
    if (story) {
      lineFact('sounds', 'ಧ್ವನಿಮಾಗಳು · Sounds', f.sounds && `${f.sounds.consonants} consonants, ${f.sounds.vowels} vowels${f.sounds.tones ? `, ${f.sounds.tones} tones` : ''} (${f.sounds.src})`);
      lineFact('grammar', 'ವ್ಯಾಕರಣ · Grammar', f.grammar && f.grammar.rows.slice(0, 3).map(([a, b]) => `${a.replace(/^.*· /, '')}: ${b}`).join(' · '), 3);
    }
  }
  drawCredit();
  g.restore();
  return drawn;
}

/* the print sheet: plain HTML, so text stays sharp and selectable, and Print or Save as PDF works in any browser */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function qrSvg(m) {
  if (!m) return '';
  let d = ''; for (let r = 0; r < m.n; r++) for (let c = 0; c < m.n; c++) if (m.dark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
  return `<svg viewBox="0 0 ${m.n + 8} ${m.n + 8}" role="img" aria-label="QR code: ${esc('link')}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#1a1a2e"/></svg>`;
}
const ff = s => fontFor(s) ? ` style="font-family:${esc(stackFor(s))}"` : '';
export function sheetHtml(f, o = {}) {
  const row = (k, v) => v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '';
  const S = f.sounds, G = f.grammar, D = f.dialects, Wd = f.words, T = f.text;
  const MAX_D = 24, MAX_W = 40;
  return `<article class="sheet">
  <header class="sh-head">
    ${o.logo ? `<img src="${esc(o.logo)}" alt="" class="sh-logo">` : ''}
    <div class="sh-brand"><b>ಭಾಷಾ ಸಂಚಯ</b><span>Bhasha Sanchaya · languages of the world, living and lost</span></div>
    <figure class="sh-qr">${qrSvg(o.qr)}<figcaption>${esc(f.url.replace(/^https:\/\//, ''))}</figcaption></figure>
  </header>
  <section class="sh-title">
    ${f.native ? `<h1 lang="${esc(f.iso)}" translate="no"${ff(f.native)}${isRtl(f.native) ? ' dir="rtl"' : ''}>${esc(f.native)}</h1><h2>${esc(f.name)}</h2>` : `<h1>${esc(f.name)}</h1>`}
    <p><span class="sh-badge" style="background:${f.status.c}">${esc(f.status.kn)} · ${esc(f.status.en)}</span>${f.iso ? ` <span class="sh-chip">ISO 639-3 ${esc(f.iso)}</span>` : ''} <span class="sh-chip">Glottolog ${esc(f.id)}</span></p>
    <p class="sh-lead">${esc(f.status.desc)}</p>
  </section>
  <dl class="sh-facts">
    ${row('ವಂಶಾವಳಿ · Line of descent', esc(famLine(f, false)))}
    ${row('ಎಲ್ಲಿ ಮಾತನಾಡುತ್ತಾರೆ · Spoken in', esc([...f.where, f.region].filter(Boolean).join(' · ')))}
    ${row('ಮಾತನಾಡುವವರು · Speakers', f.speakers && `${num(f.speakers.n)} ${esc(f.speakers.kind)} speakers${f.speakers.year ? ` in ${f.speakers.year}` : ''} <small>(${esc(f.speakers.src)})</small>`)}
    ${row('ಲಿಪಿ · Script', esc(f.scripts.join(', ')) || '<span class="muted">No script recorded: many languages are mainly spoken.</span>')}
    ${row('ಹಳೆಯ ದಾಖಲೆ · Oldest description', f.oldest && `${f.oldest} <small>(Glottolog)</small>`)}
    ${row('ಕೊನೆಯ ಬಳಕೆ · Last recorded in use', f.lastUsed && (f.lastUsed < 0 ? -f.lastUsed + ' BCE' : f.lastUsed))}
    ${row('ದಾಖಲೆಗಳು · Official status', [...f.official.map(esc), ...f.india.map(esc)].join('<br>'))}
  </dl>
  <div class="sh-cols">
    ${S ? `<section><h3>ಧ್ವನಿಮಾಗಳು · Sounds</h3><p><b>${S.consonants}</b> consonants · <b>${S.vowels}</b> vowels${S.tones ? ` · <b>${S.tones}</b> tones` : ''}</p>
      <table class="sh-ipa"><tbody>${Object.entries(S.c).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}${S.v ? `<tr><th>vowels</th><td>${esc(S.v)}</td></tr>` : ''}${S.t ? `<tr><th>tones</th><td>${esc(S.t)}</td></tr>` : ''}</tbody></table>
      <p class="sh-src">${esc(S.n)}, PHOIBLE inventory ${S.inv}${S.more ? ` (one of ${S.more + 1})` : ''}. ${esc(S.src)}, ${esc(S.lic)}.</p></section>` : ''}
    ${G ? `<section><h3>ವ್ಯಾಕರಣ · Grammar</h3><table class="sh-gram"><tbody>${G.rows.slice(0, 12).map(([a, b, s]) => `<tr><th>${esc(a)}</th><td>${esc(b)} <small>${esc(s)}</small></td></tr>`).join('')}</tbody></table>
      <p class="sh-src">${G.rows.length > 12 ? `12 of ${G.rows.length} features; the rest are on the site. ` : ''}${esc(G.src.join(' and '))}, CC BY 4.0.</p></section>` : ''}
    ${D ? `<section><h3>ಉಪಭಾಷೆಗಳು · Dialects and varieties</h3><p><b>${num(D.count)}</b> listed. Sources do not always agree on what is a dialect and what is a language.</p>
      <p class="sh-list" translate="no">${D.names.slice(0, MAX_D).map(esc).join(' · ')}${D.names.length > MAX_D ? ` · and ${num(D.count - MAX_D)} more on the site` : ''}</p></section>` : ''}
    ${Wd ? `<section class="sh-wide"><h3>ಮೂಲ ಪದಗಳು · Basic words</h3><ul class="sh-wl">${Wd.rows.slice(0, MAX_W).map(([kn, en, w]) => `<li><span>${esc(kn)} · ${esc(en)}</span> <b translate="no"${ff(w)}>${esc(w.split(', ')[0])}</b></li>`).join('')}</ul>
      <p class="sh-src">${Wd.rows.length > MAX_W ? `${MAX_W} of ${Wd.rows.length} meanings; the rest are on the site. ` : ''}${Wd.ipa ? 'Written in the source’s phonetic spelling (IPA). ' : ''}${esc(Wd.list)}, ${esc(Wd.src)}${Wd.lic ? ', ' + esc(Wd.lic) : ''}.</p></section>` : ''}
    ${T ? `<section class="sh-wide"><h3>ಮಾದರಿ ಪಠ್ಯ · Sample text</h3><blockquote translate="no" lang="${esc(T.lang)}"${T.dir ? ` dir="${esc(T.dir)}"` : ''}${ff(T.t)}>${esc(T.t)}</blockquote>
      ${T.en ? `<p class="sh-en">${esc(T.en)}</p>` : ''}
      <p class="sh-src">${esc(T.title)}${T.udhr ? ' of the Universal Declaration of Human Rights, translation collected by OHCHR, from UDHR in Unicode. Quoted with credit; not covered by this sheet’s CC BY-SA licence' : T.by ? `, contributed by ${esc(T.by)}` : ''}.</p></section>` : ''}
  </div>
  <footer class="sh-foot">
    ${f.citation ? `<p><b>ಉಲ್ಲೇಖಿಸಿ · Cite:</b> ${esc(f.citation)}</p>` : ''}
    <p><b>ಆಧಾರ · Sources:</b> ${f.sources.map(([n, l]) => esc(n) + (l ? ` (${esc(l)})` : '')).join(', ')}. Every fact is cited on the site, with its stable id and a Cite button.</p>
    <p>© ${AUTHOR}, Bhasha Sanchaya (ಭಾಷಾ ಸಂಚಯ), Sanchaya · ${f.release ? `data release ${esc(f.release)}` : `data of ${esc(f.updated)}`} · ${LICENSE} · ${esc(f.url)}</p>
  </footer>
</article>`;
}
