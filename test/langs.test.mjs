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
];
const V = [
  { Language_ID: 'nucl1305', Parameter_ID: 'classification', Value: 'drav1251' },
  { Language_ID: 'nucl1305', Parameter_ID: 'category', Value: 'Spoken_L1_Language' },
  { Language_ID: 'nucl1305', Parameter_ID: 'aes', Value: '1', Code_ID: 'aes-not_endangered', Source: '723916' },
  { Language_ID: 'nucl1305', Parameter_ID: 'medovertime', ...med },
  { Language_ID: 'book1242', Parameter_ID: 'category', Value: 'Bookkeeping' },
];
const d = build(L, V, '5.4');
assert.equal(d.count, 1, 'bookkeeping and unmapped languages are skipped');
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
