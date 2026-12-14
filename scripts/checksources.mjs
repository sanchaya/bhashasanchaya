// Weekly source check (.github/workflows/sources.yml): asks each source in data/register.json for its newest
// release and writes a report of what the register doesn't know yet, plus sources only a person can check
// that are due a look. Writes nothing in the repository.
//   node scripts/checksources.mjs [report.md]   exit 0 always; the report is empty when nothing needs a look
// GITHUB_TOKEN, when set, lifts GitHub's limit on unauthenticated calls.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const DUE_DAYS = 90;

// "v5.4", "release-48-2", "2.0.1" -> "5.4", "48.2", "2.0.1"
export const norm = tag => String(tag).trim().replace(/^(release|version|v)[-_ ]?/i, '').replace(/[-_](?=\d)/g, '.');
const parts = v => norm(v).split(/[^\d]+/).filter(Boolean).map(Number);
export function cmp(a, b) {
  const x = parts(a), y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? -1) !== (y[i] ?? -1)) return (x[i] ?? -1) - (y[i] ?? -1);
  return 0;
}
// The newest version-like tag. Tags with no digits, or pre-releases, are left out.
export const newest = tags => tags.filter(t => /\d/.test(t) && !/(alpha|beta|rc|dev|pre)/i.test(t)).sort(cmp).at(-1) ?? null;

// Known when the register already names this version: watch.seen, latest or version.
export function known(src, tag) {
  const v = norm(tag).replace(/\./g, '\\.');
  const re = new RegExp(`(^|[^\\d.])v?${v}(?![\\d]|\\.\\d)`);
  return [src.watch?.seen, src.latest, src.version].some(t => t && re.test(String(t)));
}

export function due(src, today) {
  if (src.watch?.type !== 'page') return false;
  return (Date.parse(today) - Date.parse(src.checked)) / 864e5 >= DUE_DAYS;
}

async function getJSON(url, token) {
  const headers = { 'User-Agent': 'BhashaSanchaya/1.0 (https://github.com/sanchaya; source check)', Accept: 'application/json' };
  if (token && url.startsWith('https://api.github.com/')) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(url, { headers });
  if (!r.ok) { const e = new Error(`${r.status} ${url}`); e.status = r.status; throw e; }
  return r.json();
}

// The newest release upstream, as { tag, url }.
export async function upstream(w, token, get = getJSON) {
  const gh = 'https://api.github.com/repos/' + w.repo;
  if (w.type === 'github-release') {
    try { const r = await get(gh + '/releases/latest', token); return { tag: r.tag_name, url: r.html_url }; }
    catch (e) { if (e.status !== 404) throw e; } // no releases: fall back to tags
  }
  if (w.type === 'github-release' || w.type === 'github-tag') {
    const refs = await get(gh + '/git/matching-refs/tags', token);
    const tag = newest(refs.map(r => r.ref.replace('refs/tags/', '')));
    return tag && { tag, url: `https://github.com/${w.repo}/releases/tag/${encodeURIComponent(tag)}` };
  }
  if (w.type === 'zenodo') {
    const r = await get(`https://zenodo.org/api/records/${w.record}/versions/latest`);
    return { tag: r.metadata?.version, url: r.links?.html };
  }
  return null;
}

export function report({ fresh, failed, pages }) {
  if (!fresh.length && !failed.length && !pages.length) return '';
  const L = [`Weekly source check. The record is \`data/register.json\`; the page is [docs/SOURCES.md](../blob/main/docs/SOURCES.md).`, ''];
  if (fresh.length) {
    L.push('### New releases the register doesn\'t know yet', '', '| Source | Register says | Newest upstream |', '|---|---|---|');
    for (const f of fresh) L.push(`| ${f.name} (\`${f.id}\`) | ${f.has} | [${f.tag}](${f.url}) |`);
    L.push('', 'For each: if the site picks it up by itself, check the next build used it; if by hand, update the file. Then set `latest`, `checked` and `watch.seen` (the tag above) in the register and run `node scripts/register.mjs`.', '');
  }
  if (pages.length) {
    L.push(`### Due a look by hand (not checked for ${DUE_DAYS} days or more)`, '');
    for (const p of pages) L.push(`- ${p.name} (\`${p.id}\`), last checked ${p.checked}: ${p.watch.url}`);
    L.push('');
  }
  if (failed.length) {
    L.push('### Could not be checked this week', '');
    for (const f of failed) L.push(`- ${f.name} (\`${f.id}\`): ${f.error}`);
    L.push('');
  }
  return L.join('\n');
}

export async function check(reg, today, token, get) {
  const fresh = [], failed = [], pages = [];
  for (const s of reg.sources) {
    if (due(s, today)) pages.push(s);
    if (!['github-release', 'github-tag', 'zenodo'].includes(s.watch?.type)) continue;
    try {
      const u = await upstream(s.watch, token, get);
      if (!u?.tag) { failed.push({ ...s, error: 'no release or tag found' }); continue; }
      if (!known(s, u.tag)) fresh.push({ ...s, ...u, has: s.watch.seen || s.latest });
    } catch (e) { failed.push({ ...s, error: e.message }); }
  }
  return { fresh, failed, pages };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const reg = JSON.parse(readFileSync(new URL('../data/register.json', import.meta.url), 'utf8'));
  const today = new Date().toISOString().slice(0, 10);
  const r = await check(reg, today, process.env.GITHUB_TOKEN);
  const md = report(r);
  const out = process.argv[2] || 'source-report.md';
  writeFileSync(out, md);
  console.log(`${r.fresh.length} new releases, ${r.pages.length} pages due a look, ${r.failed.length} not checked${md ? `; report in ${out}` : ''}`);
}
