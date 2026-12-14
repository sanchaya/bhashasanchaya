// The source register: every source behind the site, in use or still to add, with the version used and the
// newest version seen upstream. data/register.json is the record; this script checks it and writes
// docs/SOURCES.md from it.
//   node scripts/register.mjs          rewrite docs/SOURCES.md
//   node scripts/register.mjs --check  fail if the register is incomplete or docs/SOURCES.md is out of date
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const STATUS = ['in-use', 'to-add', 'reference', 'covered'];
export const PICKUP = ['auto', 'by-hand', 'browser', 'none'];
export const WATCH = ['github-release', 'github-tag', 'zenodo', 'page', 'live'];
const REQUIRED = ['id', 'name', 'url', 'scope', 'status', 'gives', 'licence', 'latest', 'releases', 'cadence', 'pickup', 'how', 'watch', 'checked'];

// Returns a list of problems; empty when the register is sound.
export function problems(reg) {
  const out = [], seen = new Set();
  for (const s of reg.sources || []) {
    const at = s.id || JSON.stringify(s).slice(0, 40);
    for (const k of REQUIRED) if (s[k] === undefined || s[k] === '') out.push(`${at}: missing ${k}`);
    if (seen.has(s.id)) out.push(`${at}: duplicate id`);
    seen.add(s.id);
    if (!/^https:\/\//.test(s.url || '')) out.push(`${at}: url must start with https://`);
    if (!['india', 'world'].includes(s.scope)) out.push(`${at}: scope must be india or world`);
    if (!STATUS.includes(s.status)) out.push(`${at}: status must be one of ${STATUS.join(', ')}`);
    if (!PICKUP.includes(s.pickup)) out.push(`${at}: pickup must be one of ${PICKUP.join(', ')}`);
    if (s.status === 'in-use' && !s.version) out.push(`${at}: in use, so give the version used`);
    if (s.status === 'in-use' && s.pickup === 'none') out.push(`${at}: in use, so say how the site picks it up`);
    if (!WATCH.includes(s.watch?.type)) out.push(`${at}: watch.type must be one of ${WATCH.join(', ')}`);
    if (/^github-/.test(s.watch?.type) && !/^[\w.-]+\/[\w.-]+$/.test(s.watch.repo || '')) out.push(`${at}: watch.repo must be owner/name`);
    if (s.watch?.type === 'page' && !/^https:\/\//.test(s.watch.url || '')) out.push(`${at}: watch.url must start with https://`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.checked || '')) out.push(`${at}: checked must be a date, YYYY-MM-DD`);
  }
  return out;
}

const cell = v => String(v ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const HEAD = {
  'in-use': 'In use',
  'to-add': 'Still to add',
  'reference': 'Read and cite only',
  'covered': 'Covered through another source',
};
const PICK = { auto: 'Automatic', 'by-hand': 'By hand', browser: 'Live in the browser', none: 'Not yet' };

export function markdown(reg) {
  const L = [
    '# Source register',
    '',
    'Every source behind Bhasha Sanchaya, for India and the world, with the version the site uses, the newest version seen upstream and when it was last checked. The record is [`data/register.json`](../data/register.json); this page is written from it by `node scripts/register.mjs`, so edit the JSON, not this page. How each source is used is in [DATA.md](DATA.md).',
    '',
    'When you check a source, update `version`, `latest` and `checked` in the JSON, then run the script.',
    '',
    'Every Monday at 09:00 IST, `.github/workflows/sources.yml` asks each source that has releases on GitHub or Zenodo for its newest one. When a release isn\'t in the register yet, or a source that has to be read by hand hasn\'t been checked for 90 days, it opens an issue labelled `source-updates`, or updates the one already open. Set `watch.seen` to a tag once you have looked at it, so the check stops listing it.',
    '',
  ];
  const due = reg.sources.filter(s => s.note);
  if (due.length) {
    L.push('## Needs attention', '');
    for (const s of due) L.push(`- **${s.name}**: ${s.note}`);
    L.push('');
  }
  for (const st of STATUS) {
    for (const scope of ['india', 'world']) {
      const rows = reg.sources.filter(s => s.status === st && s.scope === scope);
      if (!rows.length) continue;
      L.push(`## ${HEAD[st]}: ${scope === 'india' ? 'India' : 'World'}`, '');
      if (st === 'in-use') {
        L.push('| Source | Gives the site | Version used | Newest seen | Licence | Updates | Picked up | Checked |', '|---|---|---|---|---|---|---|---|');
        for (const s of rows) L.push(`| [${cell(s.name)}](${s.url}) | ${cell(s.gives)} | ${cell(s.version)} | ${cell(s.latest)} | ${cell(s.licence)} | ${cell(s.cadence)} | ${PICK[s.pickup]}: ${cell(s.how)} | ${s.checked} |`);
      } else {
        L.push('| Source | Would give the site | Newest seen | Licence | Updates | Checked |', '|---|---|---|---|---|---|');
        for (const s of rows) L.push(`| [${cell(s.name)}](${s.url}) | ${cell(s.gives)} | ${cell(s.latest)} | ${cell(s.licence)} | ${cell(s.cadence)} | ${s.checked} |`);
      }
      L.push('');
    }
  }
  L.push('## Where new releases appear', '');
  for (const s of reg.sources) L.push(`- **${s.name}**: ${s.releases}`);
  L.push('');
  return L.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = new URL('..', import.meta.url);
  const reg = JSON.parse(readFileSync(new URL('data/register.json', root), 'utf8'));
  const bad = problems(reg);
  if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
  const md = markdown(reg), path = new URL('docs/SOURCES.md', root);
  if (process.argv.includes('--check')) {
    let cur = '';
    try { cur = readFileSync(path, 'utf8'); } catch { /* missing */ }
    if (cur !== md) { console.error('docs/SOURCES.md is out of date: run node scripts/register.mjs'); process.exit(1); }
    console.log(`Register sound: ${reg.sources.length} sources`);
  } else {
    writeFileSync(path, md);
    console.log(`Wrote docs/SOURCES.md: ${reg.sources.length} sources`);
  }
}
