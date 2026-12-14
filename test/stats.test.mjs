import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { totals, texts, setMeta, setReadme } from '../scripts/stats.mjs';

// The totals come from the data files.
const t = totals();
const L = JSON.parse(readFileSync(new URL('../languages.json', import.meta.url), 'utf8'));
assert.equal(t.onMap, L.langs.length);
assert.equal(t.languages, L.langs.length + (L.more || []).filter(l => l.why !== 'b').length, 'bookkeeping entries are not counted as languages');
assert.ok(t.dialects > 0);

// The words carry the totals, and the picture's address changes when, and only when, a total changes.
const x = texts({ languages: 8623, onMap: 8030, dialects: 14843 });
assert.match(x.meta['og:description'], /^8,623 languages .* 14,843 dialects/);
assert.match(x.meta['twitter:description'], /^8,623 languages .* 14,843 of their dialects/);
assert.match(x.tagline, /^8,623 languages and 14,843 dialects/);
assert.equal(x.meta['og:image'], x.meta['twitter:image']);
assert.equal(texts({ languages: 8623, onMap: 8030, dialects: 14843 }).v, x.v);
assert.match(x.meta["og:description"], /8,030 of them on one map/);
assert.match(texts({ languages: 8030, dialects: 1 }).meta["og:description"], /lost, on one map/);
assert.notEqual(texts({ languages: 8624, onMap: 8030, dialects: 14843 }).v, x.v);
assert.notEqual(texts({ languages: 8623, onMap: 8031, dialects: 14843 }).v, x.v);
assert.equal(texts({ languages: 123456, dialects: 1 }).readme.slice(0, 8), '1,23,456', 'numbers in the Indian style, as on the site');

// The tags and the README marker are found and replaced, and nothing else moves.
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const html2 = setMeta(html, x.meta);
for (const v of Object.values(x.meta)) assert.ok(html2.includes(v.replace(/&/g, '&amp;')), v);
assert.equal(html2.split('\n').length, html.split('\n').length);
assert.equal(setMeta(html2, x.meta), html2, 'a second run changes nothing');
assert.throws(() => setMeta('<html></html>', x.meta), /no <meta>/);
const md = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
assert.ok(setReadme(md, x.readme).includes(`<!--stats-->${x.readme}<!--/stats-->`));
assert.throws(() => setReadme('no marker', x.readme), /marker/);

// What is published now matches the data (node scripts/stats.mjs puts it right).
const now = texts(t);
for (const [k, v] of Object.entries(now.meta)) assert.ok(html.includes(`content="${v.replace(/&/g, '&amp;')}"`), `index.html ${k} matches the data: run node scripts/stats.mjs`);
assert.ok(md.includes(now.readme), 'README.md matches the data: run node scripts/stats.mjs');

console.log('stats tests passed');
