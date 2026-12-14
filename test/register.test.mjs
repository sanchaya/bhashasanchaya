import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { problems, markdown } from '../scripts/register.mjs';

const reg = JSON.parse(readFileSync(new URL('../data/register.json', import.meta.url), 'utf8'));
assert.deepEqual(problems(reg), [], 'every source in data/register.json is complete');
assert.equal(readFileSync(new URL('../docs/SOURCES.md', import.meta.url), 'utf8'), markdown(reg), 'docs/SOURCES.md matches the register: run node scripts/register.mjs');

// Every source the workflows fetch automatically is in the register.
const ids = new Set(reg.sources.map(s => s.id));
for (const id of ['glottolog', 'wikidata', 'lingualibre', 'natural-earth', 'asjp', 'udhr', 'phoible', 'wals', 'grambank']) assert.ok(ids.has(id), `${id} is in the register`);
const { DATASETS } = await import('../scripts/words.mjs');
for (const d of DATASETS) assert.ok(ids.has(d.key), `Lexibank dataset ${d.key} is in the register`);

// The checks catch an incomplete entry.
const bad = problems({ sources: [{ id: 'x', status: 'in-use', pickup: 'none', url: 'http://x', watch: { type: 'github-tag', repo: 'nope' } }] });
for (const m of ['missing name', 'url must start', 'give the version used', 'say how the site picks it up', 'watch.repo']) assert.ok(bad.some(b => b.includes(m)), m);

console.log('register tests passed');
