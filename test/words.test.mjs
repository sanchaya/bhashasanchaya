// Basic words and sample texts: the build helpers, the curated files and the generated shards.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { formOf, wordlists, article1, udhrIndex, texts, contributed, OPEN, MAX_LISTS } from '../scripts/words.mjs';
import { wordsHtml, listUrl, shardOf, sourceOf, ADD_URL } from '../words.js';
import { record, rid, cite } from '../cite.js';

const read = f => JSON.parse(readFileSync(new URL('../' + f, import.meta.url)));
const concepts = read('data/concepts.json');
assert.equal(concepts.length, 100, '100 basic meanings');
assert.equal(new Set(concepts.map(c => c[0])).size, 100, 'meanings are unique Concepticon IDs');
for (const [c, en, kn] of concepts) assert.ok(Number.isInteger(c) && en && /[ಀ-೿]/.test(kn), `meaning ${c} has English and Kannada`);

assert.equal(formOf({ Segments: 'n a ː n u' }), 'naːnu');
assert.equal(formOf({ Segments: 'k a + m a' }), 'ka ma', 'word boundary');
assert.equal(formOf({ Segments: '', Form: 'nanu' }), 'nanu');
assert.ok(OPEN.test('https://creativecommons.org/licenses/by/4.0/') && OPEN.test('CC-BY-4.0') && !OPEN.test('https://creativecommons.org/licenses/by-nc/4.0/'), 'only open licences');

const place = g => ({ nucl1305: { lang: 'nucl1305' }, havy1234: { lang: 'nucl1305', dn: 'Havyaka' } })[g] || null;
const ds = {
  languages: [{ ID: 'KANNADA', Name: 'KANNADA', Glottocode: 'nucl1305' }, { ID: 'HAVYAKA_X', Name: 'HAVYAKA_X', Glottocode: 'havy1234' }, { ID: 'NOWHERE', Name: 'N', Glottocode: 'xxxx1234' }],
  parameters: [{ ID: '1', Concepticon_ID: '1209' }, { ID: '75', Concepticon_ID: '948' }, { ID: '999', Concepticon_ID: '1' }],
  forms: [{ Language_ID: 'KANNADA', Parameter_ID: '1', Segments: 'n a n u' }, { Language_ID: 'KANNADA', Parameter_ID: '1', Segments: 'n a n u' }, { Language_ID: 'KANNADA', Parameter_ID: '75', Segments: 'n iː r u' },
    { Language_ID: 'KANNADA', Parameter_ID: '999', Segments: 'x' }, { Language_ID: 'HAVYAKA_X', Parameter_ID: '75', Segments: 'n iː r u' }, { Language_ID: 'NOWHERE', Parameter_ID: '1', Segments: 'a' }],
};
const wl = wordlists('asjp', ds, concepts, place);
assert.deepEqual(Object.keys(wl), ['nucl1305'], 'lists sit under the language on the map; unmapped ones are left out');
assert.deepEqual(wl.nucl1305[0], { id: 'asjp:KANNADA', n: 'KANNADA', g: 'nucl1305', f: { 0: 'nanu', 74: 'niːru' } }, 'duplicates merged, meanings outside the 100 dropped');
assert.equal(wl.nucl1305[1].dn, 'Havyaka', 'a dialect list keeps its dialect');

const xml = `<udhr><article number="1"><title>ನಿಬಂಧನೆ ೧.</title><para>ಎಲ್ಲಾ ಮಾನವರೂ &amp; ಸ್ವತಂತ್ರರು.</para><para>ಎರಡು</para></article><article number="2"><para>x</para></article></udhr>`;
assert.equal(article1(xml), 'ಎಲ್ಲಾ ಮಾನವರೂ & ಸ್ವತಂತ್ರರು. ಎರಡು');
assert.equal(article1('<udhr/>'), '');
const idx = udhrIndex(`<udhrs><udhr f='kan' iso639-3='kan' iso15924='Knda' bcp47='kn' dir='ltr' stage='4' n='Kannada' ohchr='kjv'/><udhr f='x' iso639-3='und' stage='4' n='X'/><udhr f='tcy' iso639-3='tcy' stage='1' n='Tulu'/></udhrs>`);
assert.equal(idx.length, 3);
const tx = texts(idx, f => f === 'kan' ? xml : '', new Map([['kan', 'nucl1305'], ['tcy', 'tulu1258']]));
assert.deepEqual(Object.keys(tx), ['nucl1305'], 'unknown ISO codes and stage 1 entries are left out');
assert.equal(tx.nucl1305[0].id, 'udhr:kan');

const cur = read('data/words.json');
for (const x of [...cur.lists, ...cur.texts]) {
  assert.ok(x.id?.startsWith('sanchaya:') && /^[a-z0-9]{4}\d{4}$/.test(x.g) && x.n && x.by, `contributed ${x.id}: id, code, name, contributor`);
  assert.ok(Array.isArray(x.src) && x.src[0] && /^https:\/\//.test(x.src[1]), `contributed ${x.id}: cited`);
}
for (const x of cur.lists) for (const c of Object.keys(x.f)) assert.ok(concepts.some(k => String(k[0]) === c), `contributed ${x.id}: ${c} is one of the 100 meanings`);
for (const x of cur.texts) assert.ok(x.t && x.ti, `contributed ${x.id}: text and title`);
const cb = contributed({ lists: [{ id: 'sanchaya:t', g: 'havy1234', n: 'T', by: 'A', src: ['Speaker', 'https://sanchaya.org'], f: { 948: 'ನೀರು', 1: 'x' } }], texts: [] }, concepts, place);
assert.deepEqual(cb.lists.nucl1305[0].f, { 74: 'ನೀರು' });

// The generated files, when present.
if (existsSync(new URL('../words/meta.json', import.meta.url))) {
  const meta = read('words/meta.json'), langs = read('languages.json'), ids = new Set(langs.langs.map(l => l.id));
  const byId = new Map(langs.langs.map(l => [l.id, l])), shard = {};
  const ctx = { data: langs, byId, words: id => shard[id] ? { m: meta, entry: shard[id] } : null };
  let cited = 0;
  assert.deepEqual(meta.concepts, concepts, 'meta carries the meanings in order');
  for (const s of Object.values(meta.sources)) assert.ok(s.n && s.cite && /^https:\/\//.test(s.url), `source ${s.n} cited`);
  let gone = 0; // the weekly build can lag the nightly one by a few days
  for (const f of readdirSync(new URL('../words/', import.meta.url)).filter(f => /^[a-z0-9]{2}\.json$/.test(f))) {
    for (const [id, v] of Object.entries(read('words/' + f))) {
      assert.ok(shardOf(id) + '.json' === f, `words: ${id} is in its shard`);
      if (!ids.has(id)) gone++;
      assert.ok((v.w || []).length <= MAX_LISTS, `words: ${id} keeps at most ${MAX_LISTS} lists`);
      for (const r of [...(v.w || []), ...(v.t || [])]) assert.ok(meta.sources[sourceOf(r.id)] && /^https:\/\//.test(listUrl(r, meta)), `words: ${r.id} has a source and a link`);
      for (const r of v.w || []) assert.ok(Object.keys(r.f).length && Object.keys(r.f).every(i => +i < concepts.length), `words: ${r.id} meanings`);
      for (const r of v.t || []) assert.ok(r.t && r.ti, `texts: ${r.id}`);
      if (!ids.has(id)) continue;
      shard[id] = v; // each list and text has a stable id under its language that resolves to it
      for (const [k, list] of [['words', v.w || []], ['text', v.t || []]]) for (const r of list) {
        const rec = record(rid(id, k, r.id), ctx);
        assert.ok(rec && rec.id === rid(id, k, r.id) && rec.source[1] === listUrl(r, meta) && rec.file === `words/${f}`, `${id}/${k}/${r.id} resolves`); cited++;
      }
      delete shard[id];
    }
  }
  assert.ok(gone < 50, `words: ${gone} languages no longer on the map; rerun scripts/words.mjs`);
  const kn = read('words/nu.json').nucl1305;
  assert.ok(kn.w.length && kn.t.some(t => t.id === 'udhr:kan'), 'Kannada has word lists and Article 1');
  shard.nucl1305 = kn;
  assert.equal(record('nucl1305/words', ctx).id, 'nucl1305/words/' + kn.w[0].id, 'no key: the first list, as the card shows');
  const ct = cite(record('nucl1305/text/udhr:kan', ctx), { release: '2026-12-13', version: '5.4', updated: '2026-12-13', accessed: '2026-12-14' });
  assert.match(ct.text, /“Kannada: sample text \(Article 1, Kannada\)\.”[\s\S]*#nucl1305\/text\/udhr%3Akan[\s\S]*blob\/data-2026-12-13\/words\/nu\.json/);
  assert.equal(record('nucl1305/words/asjp:NOPE', ctx), null);
  const html = wordsHtml({ id: 'nucl1305', n: 'Kannada' }, { m: meta, entry: kn });
  assert.ok(html.includes('data-cite="nucl1305/text/udhr:kan"') && html.includes(`data-rid="nucl1305/words/${kn.w[0].id}"`), 'lists and texts carry their id and a Cite button');
  assert.ok(html.includes('ನಾನು · I') && html.includes('ಎಲ್ಲಾ ಮಾನವರೂ'), 'card shows words and the text');
  const none = wordsHtml({ n: 'Nowhere' }, { m: meta, entry: {} });
  assert.ok(none.includes(ADD_URL) && none.includes('sanchaya.org') && none.includes('No basic word list for Nowhere'), 'gaps ask speakers to add with Sanchaya');
  console.log('ok words and texts:', JSON.stringify(meta.counts), `(${cited} cite ids)`);
}
