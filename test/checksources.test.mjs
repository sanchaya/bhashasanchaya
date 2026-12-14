import assert from 'node:assert/strict';
import { norm, cmp, newest, known, due, upstream, check, report } from '../scripts/checksources.mjs';

assert.equal(norm('v5.4'), '5.4');
assert.equal(norm('release-48-2'), '48.2');
assert.equal(norm('2.0.1'), '2.0.1');
assert.ok(cmp('v2020.10', 'v2020.9') > 0, 'numeric, not text, order');
assert.equal(newest(['v1.0', 'v1.0.3', 'v1.1-rc1', 'latest', 'v1.0.10']), 'v1.0.10');

const cldr = { latest: '49 (22 Oct 2026)', version: '46' };
assert.ok(known(cldr, 'release-49'));
assert.ok(known(cldr, 'release-46'));
assert.ok(!known(cldr, 'release-49-1'), '49.1 is not 49');
assert.ok(!known(cldr, 'release-4'), '4 is not 46 or 49');
assert.ok(known({ latest: 'Not read yet', watch: { seen: 'v2.1' } }, 'v2.1'), 'watch.seen counts');
assert.ok(!known({ latest: 'v21.1 (GitHub release, Sep 2025)' }, 'v21'), '21 is not 21.1');

assert.ok(due({ watch: { type: 'page' }, checked: '2026-01-01' }, '2026-12-14'));
assert.ok(!due({ watch: { type: 'page' }, checked: '2026-12-01' }, '2026-12-14'));
assert.ok(!due({ watch: { type: 'live' }, checked: '2020-01-01' }, '2026-12-14'));

// Fake GitHub and Zenodo answers.
const api = {
  'https://api.github.com/repos/a/rel/releases/latest': { tag_name: 'v5.5', html_url: 'https://github.com/a/rel/releases/tag/v5.5' },
  'https://api.github.com/repos/a/tags/git/matching-refs/tags': [{ ref: 'refs/tags/v2020.4' }, { ref: 'refs/tags/v2020.10' }],
  'https://api.github.com/repos/a/norel/git/matching-refs/tags': [{ ref: 'refs/tags/v1.0' }],
  'https://zenodo.org/api/records/7/versions/latest': { metadata: { version: 'v3' }, links: { html: 'https://zenodo.org/records/8' } },
};
const get = async url => { if (url in api) return api[url]; const e = new Error('404 ' + url); e.status = 404; throw e; };
assert.deepEqual(await upstream({ type: 'github-release', repo: 'a/norel' }, '', get), { tag: 'v1.0', url: 'https://github.com/a/norel/releases/tag/v1.0' }, 'no releases: newest tag');
assert.equal((await upstream({ type: 'github-tag', repo: 'a/tags' }, '', get)).tag, 'v2020.10');
assert.equal((await upstream({ type: 'zenodo', record: 7 }, '', get)).tag, 'v3');

const reg = { sources: [
  { id: 'up', name: 'Up to date', latest: '5.5', watch: { type: 'github-release', repo: 'a/rel' }, checked: '2026-12-14' },
  { id: 'old', name: 'Behind', latest: '2020.4', watch: { type: 'github-tag', repo: 'a/tags' }, checked: '2026-12-14' },
  { id: 'gone', name: 'Missing', latest: '1', watch: { type: 'github-tag', repo: 'a/missing' }, checked: '2026-12-14' },
  { id: 'pg', name: 'A page', latest: '', watch: { type: 'page', url: 'https://example.org' }, checked: '2026-01-01' },
] };
const r = await check(reg, '2026-12-14', '', get);
assert.deepEqual([r.fresh.map(f => f.id), r.failed.map(f => f.id), r.pages.map(f => f.id)], [['old'], ['gone'], ['pg']]);
const md = report(r);
for (const s of ['Behind', 'v2020.10', 'Missing', 'A page', 'watch.seen']) assert.ok(md.includes(s), s);
assert.equal(report({ fresh: [], failed: [], pages: [] }), '', 'nothing to say, no issue');

console.log('source check tests passed');
