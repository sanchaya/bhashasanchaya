// Share pictures and print sheets (sharecard.js): the facts gathered for a language, the canvas drawing and the A4 sheet.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { SIZES, facts, drawCard, sheetHtml, fontFor, fontsNeeded, fontsCss, firstSentence, wrap } from '../sharecard.js';
import { shardOf } from '../words.js';

const json = f => JSON.parse(readFileSync(new URL('../' + f, import.meta.url)));
const data = json('languages.json'), census = json('data/census.json'), dialects = json('dialects.json'), sounds = json('sounds.json'), grammar = json('grammar.json');
const meta = json('words/meta.json');
const byId = new Map(data.langs.map(l => [l.id, l]));
const words = id => ({ m: meta, entry: json(`words/${shardOf(id)}.json`)[id] || {} });
const ctx = id => ({ data, census, dialects, sounds, grammar, words: words(id), countryName: c => c, citation: 'Omshivaprakash. 2026. Test citation.' });

// A stand-in for a canvas 2D context: records the text drawn, measures each character as half the font size.
function mockCanvas(w, h) {
  const drawn = [], g = { canvas: { width: w, height: h }, font: '16px x', drawn };
  const px = () => +(/(\d+)px/.exec(g.font)?.[1] || 16);
  g.measureText = s => ({ width: [...s].length * px() * 0.5 });
  g.createLinearGradient = () => ({ addColorStop() {} });
  g.fillText = (s, x, y) => { drawn.push({ s, x, y, font: g.font }); assert.ok(Number.isFinite(x) && Number.isFinite(y), 'finite position for ' + s); };
  return new Proxy(g, { get: (t, k) => k in t ? t[k] : () => {}, set: (t, k, v) => { t[k] = v; return true; } });
}
const qr = { n: 25, dark: (r, c) => (r * c) % 3 === 0 };

{
  const kn = byId.get('nucl1305'), f = facts(kn, ctx('nucl1305'));
  assert.equal(f.name, 'Kannada');
  assert.equal(f.native, 'ಕನ್ನಡ');
  assert.equal(f.url, 'https://bhasha.sanchaya.net/#nucl1305');
  assert.ok(f.chain.length >= 2, 'line of descent');
  assert.equal(f.speakers.src, 'Census of India');
  assert.ok(f.dialects.count > 10 && f.dialects.names.length);
  assert.ok(f.sounds.consonants > 10 && f.sounds.vowels > 4, 'PHOIBLE inventory');
  assert.ok(f.grammar.rows.some(r => /SOV/.test(r[1])), 'word order from WALS');
  assert.ok(f.words.rows.length >= 40 && f.words.pick.length >= 4, 'basic words');
  assert.ok(f.text?.udhr && f.text.t.length > 20, 'UDHR Article 1');
  assert.ok(f.sources.some(([n]) => /^Glottolog/.test(n)) && f.sources.some(([n]) => n === 'Census of India'));
  assert.equal(fontFor(f.native), 'Noto Sans Kannada');

  for (const fmt of Object.keys(SIZES)) {
    const [w, h] = SIZES[fmt], g = mockCanvas(w, h);
    const blocks = drawCard(g, f, fmt, { t: s => s, qr, logo: null });
    const text = g.drawn.map(d => d.s).join('\n');
    assert.ok(blocks.includes('title') && blocks.includes('family'), fmt + ' has the name and family');
    assert.match(text, /ಕನ್ನಡ/, fmt + ' shows the name in its script');
    assert.match(text, /Kannada/);
    assert.match(text, /Omshivaprakash/, fmt + ' credits the author');
    assert.match(text, /Glottolog/, fmt + ' credits the sources');
    if (blocks.includes('text')) assert.match(text, /OHCHR/, fmt + ' credits UDHR when its text is shown'); else assert.doesNotMatch(text, /OHCHR/);
    for (const d of g.drawn) assert.ok(d.y <= h + 1 && d.x <= w + 1, `${fmt}: "${d.s}" drawn inside the picture`);
  }

  const html = sheetHtml(f, { qr, logo: 'img/sanchaya-logo.png' });
  assert.match(html, /<h1 lang="kan" translate="no" style="font-family:&#39;Noto Sans Kannada&#39;/);
  assert.match(html, /Universal Declaration of Human Rights[^<]*not covered by this sheet’s CC BY-SA licence/);
  assert.match(html, /© Omshivaprakash/);
  assert.match(html, /<svg[^>]*viewBox="0 0 33 33"/, 'QR with a 4-module quiet zone');
  assert.doesNotMatch(html, /undefined|NaN|\[object/);
}

// Other scripts, right-to-left text, and a language with little data.
{
  const ids = data.langs.filter(l => l.nn && /[؀-ۿ]/.test(l.nn)).slice(0, 1).map(l => l.id)
    .concat(['hind1269', 'tami1289', 'beng1280', 'mand1415', 'stan1290'].filter(id => byId.has(id)));
  const sparse = data.langs.find(l => !l.nn && !l.c && !(dialects.langs[l.id]) && l.s === 6);
  for (const id of [...ids, sparse?.id].filter(Boolean)) {
    const l = byId.get(id), f = facts(l, ctx(id));
    for (const fmt of Object.keys(SIZES)) {
      const g = mockCanvas(...SIZES[fmt].slice(0, 2));
      assert.ok(drawCard(g, f, fmt, { t: s => s, qr, logo: null }).includes('title'), `${id} ${fmt}`);
    }
    const html = sheetHtml(f, { qr });
    assert.doesNotMatch(html, /undefined|NaN|\[object/, id);
    if (f.text?.dir === 'rtl') assert.match(html, /dir="rtl"/, id);
  }
}

// Escaping: names come from outside sources.
{
  const l = { ...byId.get('nucl1305'), n: 'A <b>"test"</b> & co', nn: '<img src=x onerror=alert(1)>' };
  const html = sheetHtml(facts(l, ctx('nucl1305')), { qr });
  assert.doesNotMatch(html, /<img src=x|<b>"test"/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
}

// Fonts: only scripts the page doesn't load, and only the letters used.
{
  assert.deepEqual(fontsNeeded(['ಕನ್ನಡ', 'Kannada']), ['Noto Sans']);
  assert.ok(fontsNeeded(['বাংলা']).includes('Noto Sans Bengali'));
  const href = fontsCss(['Noto Sans Bengali'], ['বাংলা']);
  assert.match(href, /^https:\/\/fonts\.googleapis\.com\/css2\?family=Noto\+Sans\+Bengali:wght@400;700&text=/);
  assert.equal(firstSentence('ಎಲ್ಲಾ ಮಾನವರೂ ಸ್ವತಂತ್ರರು. ಮತ್ತೆ.'), 'ಎಲ್ಲಾ ಮಾನವರೂ ಸ್ವತಂತ್ರರು.');
  const g = mockCanvas(100, 100); g.font = '20px x';
  const lines = wrap(g, 'one two three four five six seven eight nine ten', 100, 3);
  assert.equal(lines.length, 3);
  assert.ok(lines.every(s => g.measureText(s).width <= 100 + 10), 'wrapped lines fit');
}

// The QR code library is the vendored one, and it encodes a permalink.
{
  const qrcode = createRequire(import.meta.url)('../vendor/qrcode.js');
  const q = qrcode(0, 'M'); q.addData('https://bhasha.sanchaya.net/#nucl1305'); q.make();
  assert.ok(q.getModuleCount() >= 25);
}
console.log('ok share pictures and print sheets');
