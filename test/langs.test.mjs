import assert from 'node:assert/strict';
import { parseCSV, oldest, build, diff } from '../scripts/refresh.mjs';
import { visible, wikidataUrl, wikipediaUrl, citation, silent, firstYear, audioLabel, archiveUrl } from '../langs.js';
import { readFileSync } from 'node:fs';

assert.deepEqual(parseCSV('a,b\n1,"x, ""y""\nz"\n2,\n'), [{ a: '1', b: 'x, "y"\nz' }, { a: '2', b: '' }]);
assert.deepEqual(parseCSV('a,b\r\n1,2'), [{ a: '1', b: '2' }], 'CRLF and no final newline');

const med = { Source: '314429[1998];547444[1604]', Value: JSON.stringify(['Puttaraju 1998', 'Bhattakalanka 1604']) };
assert.deepEqual(oldest(med), { y: 1604, ref: '547444', r: 'Bhattakalanka 1604' });
assert.equal(oldest({ Source: '', Value: '' }), null);
assert.equal(oldest({ Source: '1[1900]', Value: 'not json' }), null);

const L = [
  { ID: 'drav1251', Name: 'Dravidian', Level: 'family', Latitude: '1' },
  { ID: 'nucl1305', Name: 'Kannada', Level: 'language', Latitude: '13.5878', Longitude: '76.1198', ISO639P3code: 'kan', Macroarea: 'Eurasia', Countries: 'IN' },
  { ID: 'book1242', Name: 'Unclassified', Level: 'language', Latitude: '1', Longitude: '1' },
  { ID: 'nolo1234', Name: 'Nowhere', Level: 'language', Latitude: '' },
  { ID: 'unat1234', Name: 'Mentioned', Level: 'language', Latitude: '2', Longitude: '3', Macroarea: 'South America' },
];
const V = [
  { Language_ID: 'nucl1305', Parameter_ID: 'classification', Value: 'drav1251' },
  { Language_ID: 'nucl1305', Parameter_ID: 'category', Value: 'Spoken_L1_Language' },
  { Language_ID: 'nucl1305', Parameter_ID: 'aes', Value: '1', Code_ID: 'aes-not_endangered', Source: '723916' },
  { Language_ID: 'nucl1305', Parameter_ID: 'medovertime', ...med },
  { Language_ID: 'book1242', Parameter_ID: 'category', Value: 'Bookkeeping' },
  { Language_ID: 'unat1234', Parameter_ID: 'category', Value: 'Unattested' },
  { Language_ID: 'unat1234', Parameter_ID: 'classification', Value: 'unat1236' },
];
const d = build(L, V, '5.4');
assert.equal(d.count, 1, 'bookkeeping, unattested and placeless languages get no dot on the map');
// …but they are kept in `more`, each saying why, so the site can list and search them.
assert.deepEqual(d.more.map(l => [l.id, l.why, l.k, l.la ?? null, l.cl]), [
  ['book1242', 'b', 'Bookkeeping', 1, []], ['nolo1234', 'p', undefined, null, []], ['unat1234', 'u', 'Unattested', 2, []]],
  'Glottolog\'s pseudo families (Unattested, Bookkeeping) are not shown as families');
assert.ok(!d.langs.some(l => l.why), 'mapped languages carry no off-map reason');
const k = d.langs[0];
assert.deepEqual([k.n, k.s, k.sr, k.y, k.cl, d.groups.drav1251], ['Kannada', 1, '723916', 1604, ['drav1251'], 'Dravidian']);

const prev = { langs: [{ ...k, s: 2 }, { id: 'gone1234', n: 'Gone', cl: [], s: 6 }, { id: 'base1234', n: 'Base', cl: [], s: 1, wp: 'Base', au: ['b.wav'] }] };
const ch = diff(prev, { version: '5.5', langs: [{ ...k, wp: 'Kannada' }, prev.langs[2]] }).map(c => c.t + ':' + c.n);
assert.deepEqual(ch, ['status:Kannada', 'wikipedia:Kannada', 'removed:Gone']);
assert.deepEqual(diff({ langs: [k] }, { version: '5.4', langs: [{ ...k, wp: 'Kannada' }] }), [], 'first Wikidata run is not a flood of findings');
assert.deepEqual(diff(null, d), [], 'no log on the first build');

const st = { status: new Set([1]), group: '', year: 9999 };
assert.ok(visible(k, st));
assert.ok(!visible(k, { ...st, year: 1600 }), 'not documented by 1600');
assert.ok(visible(k, { ...st, year: 1604, group: 'drav1251' }));
assert.ok(!visible(k, { ...st, group: 'indo1319' }));
assert.equal(wikidataUrl(k), 'https://www.wikidata.org/w/index.php?search=haswbstatement%3AP1394%3Dnucl1305');
assert.equal(wikipediaUrl({ ...k, kn: 'ಕನ್ನಡ' }, 'kn'), 'https://kn.wikipedia.org/wiki/' + encodeURIComponent('ಕನ್ನಡ'));
assert.match(citation({ ...k, q: 'Q33673' }, { version: '5.4', updated: '2026-12-10' }), /Q33673/);
assert.equal(firstYear({ y: 1604, fy: 450 }), 450);
assert.ok(!visible({ ...k, fy: 1500 }, { ...st, year: 1400 }));
const ex = { s: 6, ly: 1974 };
assert.ok(!silent(ex, 1900) && silent(ex, 1974) && silent(ex, 9999) && silent({ s: 6 }, 1500) && !silent({ s: 1 }, 9999));
assert.equal(audioLabel('LL-Q33673 (kan)-Someone-ನಮಸ್ಕಾರ.wav'), 'ನಮಸ್ಕಾರ');
assert.match(archiveUrl(k, 'audio'), /mediatype%3A%22audio%22/);
assert.deepEqual(diff({ langs: [k, { id: 'z', n: 'Z', cl: [], au: ['z.wav'] }] }, { version: '5.4', langs: [{ ...k, au: ['x.wav'] }, { id: 'z', n: 'Z', cl: [], au: ['z.wav'] }] }).map(c => c.t), ['recording']);

// Every story step points at a language on the map and cites a source.
const data = JSON.parse(readFileSync(new URL('../languages.json', import.meta.url)));
const ids = new Set(data.langs.map(l => l.id));
for (const story of JSON.parse(readFileSync(new URL('../stories.json', import.meta.url))))
  for (const step of story.steps) {
    assert.ok(ids.has(step.at) || (!step.at && step.ll), `${story.id}: ${step.at} is on the map`);
    assert.ok(!step.ll || (Math.abs(step.ll[0]) <= 180 && Math.abs(step.ll[1]) <= 90 && step.ll[2]), `${story.id}: pin is a place`);
    assert.ok(step.kn, `${story.id}: told in Kannada too`);
    assert.ok(!step.g || data.groups[step.g], `${story.id}: group ${step.g} exists`);
    assert.ok(step.src.length && step.src.every(([, u]) => u.startsWith('https://')), `${story.id}: cited`);
  }
console.log('ok');
{
  const { parseQuery, vocabulary, familyTree } = await import('../langs.js');
  const { inPolygon, addStates, rss } = await import('../scripts/refresh.mjs');
  const data = { groups: { drav1251: 'Dravidian', indo1319: 'Indo-European' }, scripts: { Knda: ['Kannada', 'ಕನ್ನಡ'] },
    langs: [{ id: 'a', n: 'A', c: 'IN', st: 'Karnataka', cl: ['drav1251', 'sout1'] }, { id: 'b', n: 'B', c: 'IN', cl: ['drav1251'] }] };
  const v = vocabulary(data, c => ({ IN: 'India' }[c] || c));
  assert.deepEqual(parseQuery('Dravidian languages extinct before 1900', v), { year: 1900, status: [6], group: 'drav1251' });
  assert.deepEqual(parseQuery('endangered languages of Karnataka', v), { status: [2, 3, 4, 5], state: 'Karnataka' });
  assert.deepEqual(parseQuery('nearly extinct languages in Asia', v), { status: [5], macro: 'Eurasia' });
  assert.deepEqual(parseQuery('ಅಳಿದ ಭಾಷೆಗಳು India', v), { status: [6], country: 'IN' });
  assert.deepEqual(parseQuery('Kannada script', v), { script: 'Knda' });
  const t = familyTree(data.langs, 'drav1251', { drav1251: 'Dravidian', sout1: 'South' });
  assert.deepEqual([t.children.length, t.children[0].name, t.children[0].children[0].name, t.children[1].name], [2, 'South', 'A', 'B']);
  const sq = { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]]] };
  assert.ok(inPolygon(2, 2, sq) && !inPolygon(5, 5, sq) && !inPolygon(11, 5, sq), 'holes and outside');
  const ls = [{ lo: 2, la: 2 }, { lo: 10.2, la: 5 }, { lo: 30, la: 30 }];
  addStates(ls, { features: [{ properties: { name: 'Sq', iso_a2: 'XX' }, geometry: sq }] });
  assert.deepEqual(ls.map(l => l.st), ['Sq', 'Sq', undefined], 'inside, just off the coast, far away');
  assert.match(rss([{ d: '2026-12-10', id: 'x', n: 'A & B', t: 'added', v: 'new' }]), /<title>A &amp; B: added<\/title>/);
  console.log('ok search, tree, states, feed');
}
{
  // Curated stages and migration theories: every language exists, every claim cites a source, every point is on Earth.
  const data = JSON.parse(readFileSync(new URL('../languages.json', import.meta.url)));
  const ids = new Set(data.langs.map(l => l.id));
  for (const s of JSON.parse(readFileSync(new URL('../data/stages.json', import.meta.url)))) {
    assert.ok(ids.has(s.from) && ids.has(s.to), `stage ${s.from} -> ${s.to}`);
    assert.ok(s.src[1].startsWith('https://'), 'stage cited');
  }
  for (const m of JSON.parse(readFileSync(new URL('../migrations.json', import.meta.url)))) {
    assert.ok(data.groups[m.group], `${m.id}: group ${m.group}`);
    for (const th of m.theories) {
      assert.ok(th.standing && th.src.length && th.src.every(([, u]) => u.startsWith('https://')), `${m.id}: ${th.name} labelled and cited`);
      for (const r of th.routes) for (const [lon, lat] of r) assert.ok(Math.abs(lon) <= 180 && Math.abs(lat) <= 90, `${m.id}: point`);
    }
  }
  assert.ok(Object.keys(data.gp).length > 1000, 'branch points');
  console.log('ok stages, migrations');
}
{
  const data = JSON.parse(readFileSync(new URL('../languages.json', import.meta.url)));
  const ids = new Set(data.langs.map(l => l.id));
  const india = JSON.parse(readFileSync(new URL('../data/india.json', import.meta.url)));
  for (const [id, recs] of Object.entries(india)) {
    assert.ok(ids.has(id), `india: ${id} is mapped`);
    for (const x of recs) assert.ok(x.t && x.src[1].startsWith('https://'), `india: ${id} cited`);
  }
  assert.equal(Object.values(india).flat().filter(x => x.k === 'constitution').length, 22, 'all 22 Eighth Schedule languages');
  const kn = data.langs.find(l => l.id === 'nucl1305');
  assert.ok(kn.in.some(x => x.k === 'classical') && kn.of.some(([c]) => c === 'IN'));
  console.log('ok official records');
}

// Interface languages: phrases translate, untranslated Kannada halves of pairs drop away.
{
  const { translate, UI, LANGS } = await import('../i18n.js');
  assert.equal(translate('ಕಥೆಗಳು · Stories', 'hi'), 'कहानियाँ · Stories');
  assert.equal(translate('ಕಥೆಗಳು · Stories', 'en'), 'Stories');
  assert.equal(translate('ಕಥೆಗಳು', 'en'), 'Stories');
  assert.equal(translate('ಅಪಾಯದಲ್ಲಿರುವ ಭಾರತ · Endangered India', 'ta'), 'அழிவின் விளிம்பில் இந்திய மொழிகள் · Endangered India');
  assert.equal(translate('ಕನ್ನಡದ ಪಯಣ · The journey of Kannada', 'te'), 'The journey of Kannada');
  assert.equal(translate('ಕಥೆಗಳು · Stories', 'kn'), 'ಕಥೆಗಳು · Stories');
  assert.equal(LANGS.length, 6);
  for (const [k, v] of Object.entries(UI)) assert.equal(v.length, 5, k);
  console.log('ok interface languages');
}

// Speaker counts from Wikidata: years, first/second language, no duplicates, oldest first.
{
  const { speakers } = await import('../scripts/refresh.mjs');
  const b = (gc, n, t, part) => ({ gc: { value: gc }, n: { value: String(n) }, ...(t && { t: { value: t } }), ...(part && { part: { value: 'http://www.wikidata.org/entity/' + part } }) });
  const s = speakers([b('nucl1305', 43706512, '2011-01-01T00:00:00Z', 'Q36870'), b('nucl1305', 37924011, '2001-01-01T00:00:00Z'), b('nucl1305', 43706512, '2011-01-01T00:00:00Z', 'Q36870'), b('nucl1305', 15000000, null, 'Q125421'), b('x', 0)]);
  assert.deepEqual(s.nucl1305, [[2001, 37924011, ''], [2011, 43706512, 'L1'], [null, 15000000, 'L2']]);
  assert.equal(s.x, undefined);
  console.log('ok speakers');
}
{ const { translate } = await import('../i18n.js'); assert.equal(translate('ಭಾಷಾ ಸಂಚಯ', 'hi'), 'भाषा संचय'); assert.equal(translate('ಭಾಷಾ ಸಂಚಯ', 'en'), 'Bhasha Sanchaya'); console.log('ok brand'); }

// Dialects: Glottolog dialects (nested), Wikidata "dialect of", Census mother tongues and the curated list merge into one entry each.
{
  const { buildDialects, wikidataDialectRows } = await import('../scripts/refresh.mjs');
  const L = [
    { ID: 'nucl1305', Name: 'Kannada', Level: 'language', Latitude: '14.0', Longitude: '76.0' }, { ID: 'bada1257', Name: 'Badaga', Level: 'language' },
    { ID: 'sout3362', Name: 'Southern Kannada', Level: 'dialect', Language_ID: 'nucl1305', Latitude: '14.0', Longitude: '76.0' },
    { ID: 'areb1239', Name: 'Arebhashe', Level: 'dialect', Language_ID: 'nucl1305', Latitude: '12.43219', Longitude: '75.7389' },
    { ID: 'havy1234', Name: 'Havyaka Kannada', Level: 'dialect', Language_ID: 'nucl1305' },
    { ID: 'else1234', Name: 'Elsewhere', Level: 'dialect', Language_ID: 'away1234' },
    { ID: 'nomp1234', Name: 'Unmapped', Level: 'dialect', Language_ID: 'gone1234' },
  ];
  const V = [{ Language_ID: 'areb1239', Parameter_ID: 'classification', Value: 'drav1251/nucl1305/sout3362' }, { Language_ID: 'havy1234', Parameter_ID: 'classification', Value: 'drav1251/nucl1305' }];
  const langs = [{ id: 'nucl1305', c: 'IN' }, { id: 'bada1257', c: 'IN' }, { id: 'away1234', c: 'FR' }];
  const census = { groups: [{ n: 'KANNADA', id: 'nucl1305', total: 10, mt: [['Badaga', 3, 'bada1257'], ['Kannada', 5, 'nucl1305'], ['Prakritha', 1], ['Others', 1]] }] };
  const curated = { langs: { nucl1305: [{ n: 'Havyaka Kannada', id: 'havy1234', nn: 'ಹವ್ಯಕ ಕನ್ನಡ', note: 'n', src: [['S', 'https://x']] }, { n: 'Badaga', sep: 'bada1257', src: [['T', 'https://y']] }, { n: 'Hatkar Kannada', src: [['U', 'https://z']] }, { n: 'Are Bhashe', id: 'areb1239', src: [['V', 'https://w']] }] } };
  const wdd = wikidataDialectRows([{ pgc: { value: 'nucl1305' }, d: { value: 'http://www.wikidata.org/entity/Q1' }, gc: { value: 'havy1234' }, en: { value: 'Havigannada' } },
    { pgc: { value: 'nucl1305' }, d: { value: 'http://www.wikidata.org/entity/Q2' }, en: { value: 'Nanjangud Kannada' }, enw: { value: 'https://en.wikipedia.org/wiki/Nanjangud_Kannada' } }]);
  const d = buildDialects(L, V, langs, { census, curated, wd: { havy1234: { q: 'Q1', wp: 'Havyaka' } }, wdd });
  const kn = Object.fromEntries(d.langs.nucl1305.map(e => [e.n, e]));
  assert.deepEqual(Object.keys(kn), ['Arebhashe', 'Badaga', 'Hatkar Kannada', 'Havyaka Kannada', 'Nanjangud Kannada', 'Prakritha', 'Southern Kannada'], 'own row and Others are not varieties');
  assert.equal(kn.Arebhashe.p, 'sout3362', 'dialect of a dialect keeps its parent');
  assert.deepEqual([kn.Arebhashe.aka, kn['Havyaka Kannada'].aka], [['Are Bhashe'], undefined], 'a curated name that differs is kept for search');
  assert.deepEqual([kn['Havyaka Kannada'].via, kn['Havyaka Kannada'].q, kn['Havyaka Kannada'].nn, kn['Havyaka Kannada'].src.length], [['glottolog', 'wikidata'], 'Q1', 'ಹವ್ಯಕ ಕನ್ನಡ', 1]);
  assert.deepEqual([kn.Badaga.sep, kn.Badaga.sp, kn.Badaga.via, kn.Badaga.src.length], ['bada1257', [2011, 3], ['census'], 1], 'Census and curated agree on one entry, marked separate in Glottolog');
  assert.deepEqual(d.under.bada1257, [['nucl1305', 'Badaga', 3], ['nucl1305', 'Badaga', 0, 'T', 'https://y']], 'the separate language knows who counts it under Kannada');
  assert.equal(kn['Nanjangud Kannada'].wp, 'Nanjangud Kannada');
  assert.deepEqual([d.langs.away1234?.[0].n, d.langs.gone1234], ['Elsewhere', undefined], 'every language on the map, not only India');
  assert.deepEqual([kn.Arebhashe.la, kn.Arebhashe.lo, kn['Southern Kannada'].la, kn['Hatkar Kannada'].la], [12.432, 75.739, undefined, undefined], 'a point only where Glottolog places the dialect apart from its language');
  assert.equal(d.count, 8);
  // Wikidata unreachable: yesterday's Wikidata rows and links stay.
  const again = buildDialects(L, V, langs, { census, curated, prev: d });
  assert.deepEqual(again.langs, d.langs);
  console.log('ok dialects build');
}
{
  // The Census transcription adds up, matches Statement 5 for the scheduled languages, and every code looks like a Glottolog code.
  const mt = JSON.parse(readFileSync(new URL('../data/mothertongues.json', import.meta.url)));
  const census = JSON.parse(readFileSync(new URL('../data/census.json', import.meta.url)));
  const gc = /^[a-z0-9]{4}\d{4}$/;
  assert.equal(mt.groups.filter(g => g.part === 'A').length, 22, 'all scheduled languages');
  for (const g of mt.groups) {
    assert.equal(g.mt.reduce((t, r) => t + r[1], 0), g.total, `${g.n}: rows add up`);
    assert.ok(!g.id || gc.test(g.id), `${g.n}: code`);
    for (const r of g.mt) assert.ok(r[0] && r[1] > 0 && (!r[2] || gc.test(r[2])), `${g.n}: ${r[0]}`);
    if (g.part === 'A') assert.equal(census.langs[g.id]?.v.at(-1), g.total, `${g.n}: same total as Statement 5`);
  }
  // Curated dialects: under a mapped language, named and cited.
  const data = JSON.parse(readFileSync(new URL('../languages.json', import.meta.url)));
  const ids = new Set(data.langs.map(l => l.id));
  for (const [id, a] of Object.entries(JSON.parse(readFileSync(new URL('../data/dialects.json', import.meta.url))).langs))
    for (const e of a) {
      assert.ok(ids.has(id), `dialects: ${id} is mapped`);
      assert.ok(e.n && e.src.length && e.src.every(([t, u]) => t && u.startsWith('https://')), `dialects: ${e.n} cited`);
      assert.ok((!e.id || gc.test(e.id)) && (!e.sep || gc.test(e.sep)), `dialects: ${e.n} codes`);
    }
  const built = JSON.parse(readFileSync(new URL('../dialects.json', import.meta.url)));
  const listed = new Set([...ids, ...data.more.map(l => l.id)]); // Glottolog's own dialects may sit under an entry with no dot
  for (const id of Object.keys(built.langs)) assert.ok(listed.has(id), `built dialects: ${id} is listed`);
  console.log('ok census mother tongues, curated dialects');
}

// Stable record ids, permalinks and citations: every language, dialect and fact resolves, and ids survive rebuilds.
{
  const { rid, parseRid, permalink, slug, dialectKey, dialectKeys, record, cite, nextRelease, indiaKeys, speakerRecords } = await import('../cite.js');
  assert.equal(rid('nucl1305', 'dialect', 'kund1259'), 'nucl1305/dialect/kund1259');
  assert.equal(rid('nucl1305', '', ''), 'nucl1305');
  assert.deepEqual(parseRid('#nucl1305/speakers/2011'), { lang: 'nucl1305', kind: 'speakers', key: '2011' });
  assert.deepEqual(parseRid(permalink('nucl1305/dialect/ಹವ್ಯಕ').split('#')[1]), { lang: 'nucl1305', kind: 'dialect', key: 'ಹವ್ಯಕ' }, 'permalinks round-trip any script');
  assert.equal(slug('Are Bhashe (Gowda)'), 'are-bhashe-gowda');
  assert.equal(dialectKey({ n: 'X', q: 'Q1', id: 'abcd1234' }), 'abcd1234');
  assert.equal(dialectKey({ n: 'Are Bhashe', q: 'Q1' }), 'Q1');
  assert.deepEqual(dialectKeys({ n: 'Kundapura Kannada', aka: ['Kundagannada'], id: 'kund1259' }), ['kund1259', 'kundapura-kannada', 'kundagannada']);
  assert.deepEqual(indiaKeys([{ k: 'state' }, { k: 'classical' }, { k: 'state' }]), ['state', 'classical', 'state-2']);
  // Release names change only when the data does; a second build on the same day gets ".2".
  assert.equal(nextRelease('2026-12-12', '2026-12-13', false), '2026-12-12');
  assert.equal(nextRelease('2026-12-12', '2026-12-13', true), '2026-12-13');
  assert.equal(nextRelease('2026-12-13', '2026-12-13', true), '2026-12-13.2');
  assert.equal(nextRelease('2026-12-13.2', '2026-12-13', true), '2026-12-13.3');
  assert.equal(nextRelease(undefined, '2026-12-13', false), '2026-12-13');
  // Any cited file counts, words and grammar included; build dates and version stamps don't.
  const { changedFiles, normalise, CITED } = await import('../scripts/release.mjs');
  assert.ok(['sounds.json', 'grammar.json', 'sources.json'].every(f => CITED.includes(f)));
  assert.equal(normalise('{"updated":"2026-12-12","release":"2026-12-12","version":"x","langs":{"a":1}}'), normalise('{"updated":"2026-12-13","langs":{"a":1}}'));
  const before = { 'words/nu.json': '{"a":1}', 'grammar.json': '{"updated":"1","gb":2}' }, now = { 'words/nu.json': '{"a":2}', 'grammar.json': '{"updated":"2","gb":2}', 'words/zz.json': '{}' };
  assert.deepEqual(changedFiles(['words/nu.json', 'grammar.json', 'words/zz.json', 'gone.json'], f => now[f] ?? null, f => before[f] ?? null), ['words/nu.json', 'words/zz.json']);

  const data = JSON.parse(readFileSync(new URL('../languages.json', import.meta.url)));
  const dialects = JSON.parse(readFileSync(new URL('../dialects.json', import.meta.url)));
  const census = JSON.parse(readFileSync(new URL('../data/census.json', import.meta.url)));
  const src = JSON.parse(readFileSync(new URL('../sources.json', import.meta.url)));
  const byId = new Map(data.langs.map(l => [l.id, l])), ctx = { data, byId, src, census, dialects };
  for (const l of data.langs) {
    const r = record(l.id, ctx);
    assert.ok(r && r.id === l.id && r.source[1].includes(l.id), `${l.id} resolves`);
    for (const k of ['status', 'family']) assert.equal(record(rid(l.id, k), ctx).id, rid(l.id, k));
    for (const s of speakerRecords(l, census)) assert.equal(record(rid(l.id, 'speakers', s.key), ctx).id, rid(l.id, 'speakers', s.key), `${l.id} speakers ${s.key}`);
    indiaKeys(l.in).forEach((k, i) => assert.equal(record(rid(l.id, 'india', k), ctx).value, l.in[i].t));
  }
  // Entries with no dot on the map still resolve, say why they are not drawn, and have no place record of a made-up point.
  for (const l of data.more) {
    const r = record(l.id, ctx);
    assert.ok(r && r.id === l.id && /not on the map/.test(r.value), `${l.id} (not on the map) resolves`);
    if (l.la == null) assert.equal(record(rid(l.id, 'place'), ctx), null, `${l.id}: no place`);
    if (!l.cl.length) assert.match(record(rid(l.id, 'family'), ctx).value, /not classified/, `${l.id}: not called an isolate`);
  }
  assert.ok(!data.more.some(l => byId.has(l.id)), 'no entry is both on and off the map');
  let n = 0;
  for (const [lid, list] of Object.entries(dialects.langs)) {
    const keys = list.map(dialectKey);
    assert.equal(new Set(keys).size, keys.length, `${lid}: dialect ids are unique`);
    const owners = {};
    for (const e of list) for (const k of new Set(dialectKeys(e))) (owners[k] ||= []).push(e);
    for (const e of list) for (const k of dialectKeys(e)) {
      const r = record(rid(lid, 'dialect', k), ctx), mine = owners[k].length === 1 || dialectKey(e) === k;
      if (mine) assert.ok(r && r.id === rid(lid, 'dialect', dialectKey(e)), `${lid}/dialect/${k} resolves to ${e.n}`);
      else if (!keys.includes(k)) assert.equal(r, null, `${lid}/dialect/${k} is shared by ${owners[k].length} dialects, so it resolves to none`);
      n++;
    }
  }
  const kn = data.langs.find(l => l.n === 'Kannada');
  assert.equal(record(rid(kn.id, 'speakers'), ctx).id, rid(kn.id, 'speakers', '2011'), 'Kannada speakers: the Census, as the card shows');
  assert.match(record(rid(kn.id, 'official', 'in'), ctx).value, /IN: official in a region/);
  assert.equal(record(rid(kn.id, 'dialect', 'nope'), ctx), null);
  {
    const two = { ...ctx, dialects: { langs: { [kn.id]: [{ n: 'One', id: 'onex1234', q: 'Q1' }, { n: 'Two', id: 'twox1234', q: 'Q1' }] } } };
    assert.equal(record(rid(kn.id, 'dialect', 'Q1'), two), null, 'a Wikidata item two dialects share resolves to neither');
    assert.equal(record(rid(kn.id, 'dialect', 'twox1234'), two).id, rid(kn.id, 'dialect', 'twox1234'));
    assert.equal(record(rid(kn.id, 'dialect', 'two'), two).id, rid(kn.id, 'dialect', 'twox1234'), 'names still resolve');
  }
  assert.equal(record('zzzz9999', ctx), null);

  const rec = record(rid(kn.id, 'speakers', '2011'), ctx);
  const c = cite(rec, { release: '2026-12-13', version: '5.4', updated: '2026-12-12', accessed: '2026-12-14' });
  assert.match(c.text, /nucl1305\/speakers\/2011/);
  assert.match(c.text, /data release 2026-12-13 \(Glottolog 5\.4\)/);
  assert.match(c.text, /accessed 2026-12-14/);
  assert.match(c.text, /Census of India/);
  assert.match(c.text, /blob\/data-2026-12-13\/data\/census\.json/);
  assert.equal(c.url, 'https://bhasha.sanchaya.net/#nucl1305/speakers/2011');
  assert.equal([...c.bibtex].filter(x => x === '{').length, [...c.bibtex].filter(x => x === '}').length, 'BibTeX braces balance');
  assert.match(c.bibtex, /^@misc\{bhashasanchaya:nucl1305-speakers-2011,/);
  assert.match(c.ris, /^TY  - DATA[\s\S]*\nER  - $/);
  const csl = JSON.parse(c.csl)[0];
  assert.deepEqual([csl.type, csl.id, csl.issued['date-parts'][0], csl.accessed['date-parts'][0]], ['dataset', rec.id, [2026, 12, 13], [2026, 12, 14]]);
  assert.match(cite(rec, { version: '5.4', updated: '2026-12-12', accessed: '2026-12-14' }).text, /data of 2026-12-12/, 'before the first tagged release');
  console.log(`ok record ids (${data.langs.length} languages, ${n} dialect keys)`);
}
// Sounds (PHOIBLE) and grammar (WALS, Grambank): manner and order of segments, dialect roll-up, the generated files.
{
  const { manner, place, vowelKey, buildSounds, buildFeatures, rollUp, MANNERS } = await import('../scripts/typology.mjs');
  const F = o => ({ consonantal: '+', sonorant: '-', continuant: '-', delayedRelease: '-', nasal: '-', lateral: '-', trill: '-', tap: '-', approximant: '-', click: '-', periodicGlottalSource: '-', ...o });
  assert.equal(manner(F({ labial: '+' })), 'plosive');
  assert.equal(manner(F({ nasal: '+', sonorant: '+', periodicGlottalSource: '+' })), 'nasal');
  assert.equal(manner(F({ continuant: '+', coronal: '+' })), 'fricative');
  assert.equal(manner(F({ delayedRelease: '+', coronal: '+' })), 'affricate');
  assert.equal(manner(F({ sonorant: '+', approximant: '+', lateral: '+' })), 'lateral');
  assert.equal(manner(F({ sonorant: '+', approximant: '+', consonantal: '-' })), 'approximant');
  assert.equal(manner(F({ trill: '+', sonorant: '+' })), 'trill');
  assert.equal(manner(F({ click: '+,-', continuant: '-,+' })), 'click', 'a click with a fricated release is a click');
  assert.equal(manner(F({ nasal: '+,-' })), 'plosive', 'prenasalised stops are stops');
  assert.ok(place(F({ labial: '+' })) < place(F({ coronal: '+', anterior: '+' })) && place(F({ coronal: '+', anterior: '+' })) < place(F({ dorsal: '+', high: '+' })), 'front to back');
  assert.ok(place(F({ labial: '+' })) < place(F({ labial: '+', periodicGlottalSource: '+' })), 'voiceless before voiced');
  assert.ok(vowelKey({ high: '+', front: '+' }) < vowelKey({ high: '-', low: '-', back: '+' }) && vowelKey({ low: '-', high: '-' }) < vowelKey({ low: '+' }), 'close to open');
  const find = rollUp([{ ID: 'kund1254', Level: 'dialect', Language_ID: 'nucl1305' }], new Set(['nucl1305']));
  assert.deepEqual([find('nucl1305'), find('kund1254'), find('none1234')], ['nucl1305', 'nucl1305', null]);
  const params = [{ ID: 'p', Name: 'p', SegmentClass: 'consonant', ...F({ labial: '+' }) }, { ID: 'm', Name: 'm', SegmentClass: 'consonant', ...F({ labial: '+', nasal: '+', sonorant: '+', periodicGlottalSource: '+' }) },
    { ID: 'a', Name: 'a', SegmentClass: 'vowel', low: '+' }, { ID: 'i', Name: 'i', SegmentClass: 'vowel', high: '+', front: '+' }, { ID: 'b', Name: 'b', SegmentClass: 'consonant', ...F({ labial: '+', periodicGlottalSource: '+' }) }];
  const values = [['p'], ['a'], ['m'], ['i'], ['b', 'TRUE']].map(([s, mg = '']) => ({ Language_ID: 'kund1254', Parameter_ID: s, Value: s, Marginal: mg, Contribution_ID: '7' }));
  const snd = buildSounds({ values, params, contribs: [{ ID: '7', Name: 'Kundagannada', Contributor_ID: 'XX', count_consonants: '3', count_vowels: '2', count_tones: '0' }], contributors: [{ ID: 'XX', Name: 'A Survey. ' }], langs: [{ ID: 'kund1254', Glottocode: 'kund1254' }] }, find);
  assert.deepEqual(snd.langs.nucl1305, [{ i: 7, d: 'XX', n: 'Kundagannada', c: { plosive: 'p (b)', nasal: 'm' }, v: 'i a', t: '', k: [3, 2, 0] }], 'dialect inventory on its language, marginal in brackets');
  assert.equal(snd.sources.XX, 'A Survey');
  const feats = buildFeatures({ values: [{ Language_ID: 'w1', Parameter_ID: '81A', Value: '1' }, { Language_ID: 'w2', Parameter_ID: '81A', Value: '2' }, { Language_ID: 'w2', Parameter_ID: '13A', Value: '?' }],
    langs: [{ ID: 'w1', Name: 'One', Glottocode: 'kund1254' }, { ID: 'w2', Name: 'Two', Glottocode: 'nucl1305' }], features: ['13A', '81A'] }, find);
  assert.deepEqual(feats.langs.nucl1305, ['w2', 'Two', '?2', ['w1']], 'the fullest entry wins, the others are listed');

  const data = JSON.parse(readFileSync(new URL('../languages.json', import.meta.url)));
  const ids = new Set([...data.langs, ...data.more].map(l => l.id)); // entries with no dot on the map can have sounds and grammar too
  const typ = JSON.parse(readFileSync(new URL('../typology.json', import.meta.url)));
  const sounds = JSON.parse(readFileSync(new URL('../sounds.json', import.meta.url)));
  const gram = JSON.parse(readFileSync(new URL('../grammar.json', import.meta.url)));
  // A language Glottolog drops stays in these files until the next build; the site skips it, so only warn.
  const gone = [...typ.ids.s, ...typ.ids.g].filter(id => !ids.has(id));
  if (gone.length) console.log(`note: ${gone.length} languages with sounds or grammar are no longer in Glottolog's list (${gone.slice(0, 5).join(', ')}); the next build drops them`);
  assert.deepEqual(typ.ids.s, Object.keys(sounds.langs).sort(), 'typology lists every language with sounds');
  assert.equal(typ.grammar, new Set([...Object.keys(gram.wals.langs), ...Object.keys(gram.gb.langs)]).size);
  for (const [id, a] of Object.entries(sounds.langs))
    for (const x of a) assert.ok(x.i > 0 && x.d in sounds.sources && Object.keys(x.c).every(m => MANNERS.includes(m)) && x.k.length === 3, `sounds: ${id} inventory ${x.i}`);
  for (const g of [gram.wals, gram.gb]) {
    assert.ok(g.f.length === g.names.length && g.cite && g.license, `${g.version} described`);
    for (const [id, e] of Object.entries(g.langs)) assert.ok(e[2].length === g.f.length && /^[0-9a-z.?]+$/.test(e[2]), `${g.version}: ${id}`);
  }
  for (const k of ['81A', '13A']) assert.ok(gram.wals.f.includes(k));
  for (const f of typ.facts) assert.ok(f.k && f.big && f.t && f.src[1].startsWith('https://'), `typology fact: ${f.t}`);
  assert.ok(sounds.langs.nucl1305?.length && gram.wals.langs.nucl1305 && gram.gb.langs.nucl1305, 'Kannada has sounds and grammar');
  // Every inventory and every coded feature has a stable id that resolves to the value the card shows.
  {
    const { record, rid, cite, walsValue, gbValue } = await import('../cite.js');
    const byId = new Map(data.langs.map(l => [l.id, l])), ctx = { data, byId, sounds, grammar: gram };
    let n = 0;
    for (const [id, a] of Object.entries(sounds.langs)) if (byId.has(id)) {
      assert.equal(record(rid(id, 'phoible'), ctx).id, rid(id, 'phoible', a[0].i), `${id}: no key, the first inventory`);
      for (const x of a) { const r = record(rid(id, 'phoible', x.i), ctx); assert.ok(r && r.id === rid(id, 'phoible', x.i) && r.source[1].endsWith('/' + x.i) && r.file === 'sounds.json', `${id}/phoible/${x.i}`); n++; }
    }
    for (const [kind, G, val] of [['wals', gram.wals, walsValue], ['grambank', gram.gb, gbValue]])
      for (const [id, e] of Object.entries(G.langs)) if (byId.has(id)) {
        assert.ok(record(rid(id, kind), ctx), `${id}/${kind}`);
        G.f.forEach((f, i) => {
          const r = record(rid(id, kind, f), ctx);
          if (e[2][i] === '.') assert.equal(r, null, `${id}/${kind}/${f} not coded`);
          else { assert.ok(r && r.value === val(G, f, e[2][i]) && r.id === rid(id, kind, f), `${id}/${kind}/${f}`); n++; }
        });
      }
    assert.equal(record('nucl1305/grambank/gb020', ctx).id, 'nucl1305/grambank/GB020', 'feature ids in any case');
    assert.equal(record('nucl1305/phoible/1', ctx), null);
    assert.equal(record('nucl1305/wals/81A', { data, byId }), null, 'nothing until grammar.json has loaded');
    const c = cite(record('nucl1305/wals/81A', ctx), { release: '2026-12-13', version: '5.4', updated: '2026-12-13', accessed: '2026-12-14' });
    assert.match(c.text, /“Kannada: WALS 81A \(Order of Subject, Object and Verb\)\.”[\s\S]*Value: SOV[\s\S]*WALS Online 2020\.6, coded for “Kannada” \(knd\), feature 81A[\s\S]*blob\/data-2026-12-13\/grammar\.json/);
    console.log(`ok sounds and grammar (${n} cite ids)`);
  }
}
await import('./words.test.mjs');
await import('./share.test.mjs');
