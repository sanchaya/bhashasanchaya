// Basic words and a sample text on each language card (words/meta.json and words/<first two letters of the code>.json,
// built by scripts/words.mjs). Both load only when a card opens. Where nothing is recorded, the card asks speakers
// to add it with Sanchaya.
import { citeBtn, rid } from './cite.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const get = f => fetch(f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });
export const ADD_URL = 'https://github.com/sanchaya/bhashasanchaya/issues/new?template=words.yml';
export const CONTACT_URL = 'https://sanchaya.org';
const SHOWN = 12;
let meta = null;
const shards = new Map(), loaded = new Map();

export const sourceOf = id => id.slice(0, id.indexOf(':'));
export const shardOf = id => id.slice(0, 2);
// A list's own page upstream, when the source has one per variety (ASJP does).
export function listUrl(rec, m) {
  const s = m.sources[sourceOf(rec.id)];
  if (rec.src?.[1]) return rec.src[1];
  return s?.page ? s.page.replace('{id}', encodeURIComponent(rec.id.slice(rec.id.indexOf(':') + 1))) : s?.url;
}

export async function loadWords(id) {
  meta ||= get('words/meta.json');
  const k = shardOf(id);
  if (!shards.has(k)) shards.set(k, get(`words/${k}.json`).catch(e => { shards.delete(k); throw e; }));
  const [m, s] = await Promise.all([meta, shards.get(k)]);
  loaded.set(k, [m, s]);
  return { m, entry: s[id] || {} };
}
// The same, without waiting: null until the card's shard has loaded. Used to cite a list or text.
export const loadedWords = id => { const x = loaded.get(shardOf(id)); return x ? { m: x[0], entry: x[1][id] || {} } : null; };

const invite = (what, name) => `<p class="muted">No ${what} for ${esc(name)} yet. If you speak it, add it with Sanchaya:</p>
  <div class="chips-links"><a class="chip" href="${ADD_URL}" target="_blank" rel="noopener">＋ ಪದಗಳನ್ನು ಸೇರಿಸಿ · Add words or a text ↗</a><a class="chip" href="${CONTACT_URL}" target="_blank" rel="noopener">ಸಂಚಯವನ್ನು ಸಂಪರ್ಕಿಸಿ · Contact Sanchaya ↗</a></div>`;
const credit = (rec, m, lid) => {
  const s = m.sources[sourceOf(rec.id)] || {};
  const lic = /by-sa/i.test(s.lic) ? 'CC BY-SA 4.0' : /by\//i.test(s.lic) ? 'CC BY 4.0' : '';
  return `<p class="muted">Source: <a href="${esc(s.url)}" target="_blank" rel="noopener" title="${esc(s.cite)}">${esc(s.n)} ↗</a>${lic ? ` (${lic})` : ''}${rec.by ? `, contributed by ${esc(rec.by)}` : ''} · <a href="${esc(listUrl(rec, m))}" target="_blank" rel="noopener">${esc(rec.n)} ↗</a>${lid ? citeBtn(rid(lid, 'words', rec.id)) : ''}</p>`;
};

export function listLabel(rec, m) {
  const n = Object.keys(rec.f).length;
  return `${rec.dn ? `Dialect: ${rec.dn} · ` : ''}${rec.n} · ${m.sources[sourceOf(rec.id)]?.n || ''} · ${n} of ${m.concepts.length}`;
}

export function tableHtml(rec, m) {
  const rows = m.concepts.map(([, en, kn], i) => rec.f[i] ? `<tr><td>${esc(kn)} · ${esc(en)}</td><td class="form" translate="no">${esc(rec.f[i])}</td></tr>` : '').filter(Boolean);
  const head = '<thead><tr><th>ಅರ್ಥ · Meaning</th><th>ಪದ · Word</th></tr></thead>';
  return `<table class="words">${head}<tbody>${rows.slice(0, SHOWN).join('')}</tbody></table>
    ${rows.length > SHOWN ? `<details><summary>ಎಲ್ಲವನ್ನೂ ತೋರಿಸಿ · Show all ${rows.length}</summary><table class="words"><tbody>${rows.slice(SHOWN).join('')}</tbody></table></details>` : ''}`;
}

export function wordsHtml(l, { m, entry }, focus = '') {
  const w = entry.w || [], t = entry.t || [];
  const pick = Math.max(0, w.findIndex(x => focus && (x.dn === focus || x.id === focus)));
  const words = w.length ? `
    ${w.length > 1 ? `<label class="wpick">ಪಟ್ಟಿ · List <select id="wlist">${w.map((x, i) => `<option value="${i}"${i === pick ? ' selected' : ''}>${esc(listLabel(x, m))}</option>`).join('')}</select></label>` : ''}
    <div id="wtable" data-rid="${esc(rid(l.id, 'words', w[pick].id))}">${tableHtml(w[pick], m)}${credit(w[pick], m, l.id)}</div>
    <p class="muted">${w[pick].w ? '' : 'Written in the source\'s phonetic spelling (IPA), not in the language\'s own script. '}Meanings: the 100-word ASJP list (Holman et al. 2008), a version of the Swadesh list.${entry.more ? ` ${entry.more} more lists are in the sources.` : ''}</p>
    <div class="chips-links"><a class="chip" href="${ADD_URL}" target="_blank" rel="noopener">＋ ಪದಗಳನ್ನು ಸೇರಿಸಿ · Add or correct words ↗</a></div>`
    : invite('basic word list', l.n);
  const text = x => {
    const s = m.sources[sourceOf(x.id)] || {};
    return `<figure class="sample" data-rid="${esc(rid(l.id, 'text', x.id))}"><blockquote lang="${esc(x.l || '')}"${x.dir ? ` dir="${esc(x.dir)}"` : ''} translate="no">${esc(x.t)}</blockquote>
      <figcaption class="muted">${esc(x.ti)}${x.id.startsWith('udhr:') ? ' of the Universal Declaration of Human Rights' : ''}, ${esc(x.n)}${x.part ? ' (marked as not yet complete by the project)' : ''}.
      ${x.tr ? `<br>${esc(x.tr)}` : ''}
      <br>Source: <a href="${esc(listUrl(x, m))}" target="_blank" rel="noopener" title="${esc(s.cite)}">${esc(x.by ? 'contributed by ' + x.by : s.n)} ↗</a>${x.id.startsWith('udhr:') ? ' · translation collected by OHCHR' : ''}${citeBtn(rid(l.id, 'text', x.id))}</figcaption></figure>`;
  };
  const u = m.sources.udhr;
  const texts = t.length ? `${t.slice(0, 3).map(text).join('')}${t.length > 3 ? `<details><summary>ಎಲ್ಲವನ್ನೂ ತೋರಿಸಿ · Show all ${t.length}</summary>${t.slice(3).map(text).join('')}</details>` : ''}
    ${u?.en && t.some(x => x.id.startsWith('udhr:')) ? `<details><summary>ಹೋಲಿಸಿ · Compare</summary><p lang="kn" translate="no">${esc(u.kn)}</p><p lang="en">${esc(u.en)}</p></details>` : ''}`
    : invite('sample text', l.n);
  return `<div class="sec" data-i="book" id="words"><h3>ಮೂಲ ಪದಗಳು · Basic words</h3>${words}</div>
    <div class="sec" data-i="scroll" id="texts"><h3>ಮಾದರಿ ಪಠ್ಯ · Sample text</h3>${texts}</div>`;
}

// Fills the placeholder on a card. `still()` says whether that card is still open when the data arrives.
export function fillWords(l, box, still, focus = '', after = () => {}) {
  if (!box) return;
  loadWords(l.id).then(d => {
    if (!still() || !box.isConnected) return;
    box.innerHTML = wordsHtml(l, d, focus);
    const sel = box.querySelector('#wlist');
    if (sel) sel.onchange = () => { const r = d.entry.w[+sel.value], t = box.querySelector('#wtable'); t.dataset.rid = rid(l.id, 'words', r.id); t.innerHTML = tableHtml(r, d.m) + credit(r, d.m, l.id); };
    after();
  }, () => { if (still() && box.isConnected) box.innerHTML = ''; });
}
