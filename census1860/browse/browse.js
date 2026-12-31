/* The pages of the census, parish by parish. browse.json says which pictures belong to a parish; the pictures come from Riksarkivet. */
import { frame } from '../view.js?v=7dc88335';
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), nf = n => n.toLocaleString('en-US'), E = encodeURIComponent;
const plain = s => s.toLowerCase().replace(/[åä]/g, 'a').replace(/ö/g, 'o').replace(/é/g, 'e').replace(/[^a-z0-9 ]/g, '').trim();
const D = await fetch('browse.json?v=7dc88335').then(r => r.json()), C = new Map(D.map(([c, n, P]) => [c, { n, P }]));
const pics = s => s.split(';').flatMap(x => { const [v, r] = x.split(':'); return r.split(',').flatMap(y => { const [a, b = a] = y.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, k) => `${v}_${String(a + k).padStart(5, '0')}`); }); });
const link = (c, p, i) => `#c=${E(c)}${p ? `&p=${E(p)}` : ''}${i ? `&i=${i}` : ''}`, title = s => { document.title = s + ' | The Swedish Census of 1860'; };
const list = (L, more) => `<ul class="places">${L.map(([c, p, n]) => `<li><a href="${link(c, p)}">${esc(p || c)}</a>${more && p ? `<small>${esc(c)}</small>` : ''}<span>${nf(n)}</span></li>`).join('')}</ul>`;
const crumbs = (...x) => `<nav class="crumbs" aria-label="Where you are"><a href="#">All counties</a>${x.map(y => ' › ' + y).join('')}</nav>`;
function counties() { title('Browse'); $('view').innerHTML = `<h2>Counties <small class="sub">and people</small></h2>${list(D.map(([c, n]) => [c, '', n]))}`; }
function county(c) { const { n, P } = C.get(c); title(c); $('view').innerHTML = `${crumbs()}<h2>${esc(c)}</h2><p class="sub">${nf(P.length)} parishes, ${nf(n)} people. Parishes whose pages are not online are <a href="../#unread">listed here</a>.</p>${list(P.map(p => [c, p[0], p[1]]))}`; }
function parish(c, p, i) {
  const [, n, s] = C.get(c).P.find(x => x[0] === p), L = pics(s), k = Math.max(0, L.indexOf(i)), at = L[k]; title(p);
  const go = (j, t) => L[j] ? `<a class="btn" href="${link(c, p, L[j])}">${t}</a>` : `<span class="btn off">${t}</span>`;
  $('view').innerHTML = `${crumbs(`<a href="${link(c)}">${esc(c)}</a>`)}<div class="head"><div><h2>${esc(p)}</h2><p class="sub">${nf(n)} people on ${nf(L.length)} ${L.length === 1 ? 'picture' : 'pictures'}</p></div><div class="links"><a class="btn main" href="../#parish=${E(p)}&county=${E(c)}">Search this parish</a><a class="btn" href="https://sok.riksarkivet.se/bildvisning/${at}" target="_blank" rel="noopener">Open at Riksarkivet</a></div></div>
<div class="turn">${go(k - 1, 'Previous')}<label><span>Picture </span><input id="no" type="number" min="1" max="${L.length}" value="${k + 1}"> of ${nf(L.length)}</label>${go(k + 1, 'Next')}</div><div id="pic"><p class="note">Opening…</p></div>`;
  $('no').onchange = e => { location.hash = link(c, p, L[Math.max(1, Math.min(L.length, +e.target.value || 1)) - 1]); };
  const im = new Image, src = `https://lbiiif.riksarkivet.se/arkis!${at}/full/1500,/0/default.jpg`; let first = true;
  im.onload = () => { if (!first || !location.hash.includes(at) && i) return; first = false; const w = 6000, h = w * im.naturalHeight / im.naturalWidth; $('pic').innerHTML = frame({ i: at, box: [0, 0, w, h], whole: true, alt: `The census of 1860, ${esc(p)}, picture ${k + 1}` }); if (L[k + 1]) (new Image).src = `https://lbiiif.riksarkivet.se/arkis!${L[k + 1]}/full/1500,/0/default.jpg`; };
  im.onerror = () => { $('pic').innerHTML = '<p class="note">Riksarkivet did not send this picture. Try again, or open it at Riksarkivet.</p>'; }; im.src = src;
}
function route() { const h = new URLSearchParams(location.hash.slice(1)), c = h.get('c'), p = h.get('p'); $('find').value = ''; if (!C.has(c)) return counties(); if (p && C.get(c).P.some(x => x[0] === p)) parish(c, p, h.get('i')); else county(c); }
$('find').addEventListener('input', () => { const k = plain($('find').value); if (k.length < 2) return route(); const L = D.flatMap(([c, , P]) => P.filter(p => plain(p[0]).split(' ').some((_, i, W) => W.slice(i).join(' ').startsWith(k))).map(p => [c, p[0], p[1]])).slice(0, 60); $('view').innerHTML = L.length ? list(L, true) : '<p class="note">No parish has that name here. The spelling of 1860 may differ from today’s.</p>'; });
$('finder').addEventListener('submit', e => { e.preventDefault(); const a = $('view').querySelector('.places a'); if (a && plain($('find').value).length > 1) location.hash = a.getAttribute('href'); });
document.addEventListener('keydown', e => { if (/INPUT|SELECT/.test(e.target.tagName) || e.target.closest?.('.shot') || e.metaKey || e.ctrlKey || e.altKey) return; const B = document.querySelectorAll('.turn > .btn'), b = e.key === 'ArrowLeft' ? B[0] : e.key === 'ArrowRight' ? B[1] : null; if (b?.href) location.hash = b.getAttribute('href'); });
document.querySelector('.theme').onclick = () => { const d = document.documentElement, n = d.dataset.theme === 'dark' ? 'light' : 'dark'; d.dataset.theme = n; try { localStorage.setItem('monir-theme-preference', n); } catch { /* storage unavailable */ } };
addEventListener('hashchange', route); route();
