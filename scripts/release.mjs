// Names the data release that citations point to. Runs after every build that writes data (the nightly
// language, sounds and grammar refresh, and the weekly words and texts refresh), before the commit.
// The release moves when the content of any cited file changed since the last commit; the workflow then
// tags that commit data-<release>, so every cited value can be found again in the files at that tag.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { nextRelease } from '../cite.js';

export const CITED = ['languages.json', 'dialects.json', 'sources.json', 'sounds.json', 'grammar.json'];
// Build dates and version stamps change without the data changing, so they don't count.
const VOLATILE = ['updated', 'release', 'version'];
export function normalise(text) {
  if (text == null) return null;
  const d = JSON.parse(text);
  if (d && typeof d === 'object' && !Array.isArray(d)) for (const k of VOLATILE) delete d[k];
  return JSON.stringify(d);
}
// files: paths; now(f) and before(f) return the file's text, or null where it doesn't exist.
export const changedFiles = (files, now, before) => files.filter(f => normalise(now(f)) !== normalise(before(f)));

const today = () => new Date().toISOString().slice(0, 10);
const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
// Each file's form, as the build that writes it saves it.
const SAVE = { 'languages.json': d => JSON.stringify(d), 'dialects.json': d => JSON.stringify(d).replace(/\],"/g, '],\n"') };

function main() {
  const words = new Set([...(existsSync('words') ? readdirSync('words').filter(f => f.endsWith('.json')).map(f => 'words/' + f) : []),
    ...(git('ls-tree', '--name-only', 'HEAD', 'words/') || '').split('\n').filter(f => f.endsWith('.json'))]);
  const files = [...CITED, ...[...words].sort()];
  const changed = changedFiles(files, f => existsSync(f) ? readFileSync(f, 'utf8') : null, f => git('show', `HEAD:${f}`));
  const prev = JSON.parse(git('show', 'HEAD:languages.json') || '{}').release;
  const release = nextRelease(prev, today(), changed.length > 0);
  for (const f of Object.keys(SAVE)) {
    const d = JSON.parse(readFileSync(f, 'utf8'));
    if (d.release !== release) { d.release = release; writeFileSync(f, SAVE[f](d)); }
  }
  console.log(`data release ${release}${changed.length ? ` (changed: ${changed.slice(0, 8).join(', ')}${changed.length > 8 ? ` and ${changed.length - 8} more` : ''})` : ' (no data changed)'}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
