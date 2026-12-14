// The page shell: the service worker caches the same style and script versions that index.html loads,
// and phones can close the footer and bring it back.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const html = read('index.html'), sw = read('sw.js'), css = read('style.css'), app = read('app.js');

for (const f of ['style.css', 'app.js']) {
  const v = new RegExp(`${f.replace('.', '\\.')}\\?v=(\\d+)`);
  assert.equal(v.exec(sw)?.[1], v.exec(html)?.[1], `sw.js caches the ${f} version that index.html loads`);
}

assert.match(html, /<footer class="pfoot" id="pfoot"[^>]*>\s*<button id="fclose"/, 'the footer opens with its close button');
assert.match(html, /<button id="fopen"[^>]*hidden>/, 'the show-footer button starts hidden');
assert.match(css, /\.panel\[data-foot=off\] \.pfoot\{display:none\}/, 'a closed footer is hidden');
const phones = css.slice(css.indexOf('.fclose,.fopen{display:none}'));
assert.ok(phones.indexOf('@media (max-width:760px)') < phones.indexOf('[data-foot=off] .pfoot'), 'only phones hide the footer');
assert.match(app, /localStorage\.setItem\('bs-foot', 'off'\)/, 'the choice is kept in the browser');
console.log('shell ok');
