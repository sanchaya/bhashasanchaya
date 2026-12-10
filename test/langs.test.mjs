import assert from 'node:assert/strict';
import { parseCSV, oldest, build, diff } from '../scripts/refresh.mjs';
import { visible, wikidataUrl, wikipediaUrl, citation } from '../langs.js';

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

const prev = { langs: [{ ...k, s: 2 }, { id: 'gone1234', n: 'Gone', cl: [], s: 6 }] };
const ch = diff(prev, { version: '5.5', langs: [{ ...k, wp: 'Kannada' }] }).map(c => c.t + ':' + c.n);
assert.deepEqual(ch, ['status:Kannada', 'wikipedia:Kannada', 'removed:Gone']);
assert.deepEqual(diff(null, d), [], 'no log on the first build');

const st = { status: new Set([1]), group: '', year: 9999 };
assert.ok(visible(k, st));
assert.ok(!visible(k, { ...st, year: 1600 }), 'not documented by 1600');
assert.ok(visible(k, { ...st, year: 1604, group: 'drav1251' }));
assert.ok(!visible(k, { ...st, group: 'indo1319' }));
assert.equal(wikidataUrl(k), 'https://www.wikidata.org/w/index.php?search=haswbstatement%3AP1394%3Dnucl1305');
assert.equal(wikipediaUrl({ ...k, kn: 'ಕನ್ನಡ' }, 'kn'), 'https://kn.wikipedia.org/wiki/' + encodeURIComponent('ಕನ್ನಡ'));
assert.match(citation({ ...k, q: 'Q33673' }, { version: '5.4', updated: '2026-12-10' }), /Q33673/);
console.log('ok');
