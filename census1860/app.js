/* The page: what is typed, the list and the opened person. The search itself is in engine.js. */
import { search, person, about, plain, PAGE } from './engine.js?v=7dc88335';
import { understand } from './box.js?v=7dc88335';
import { frame, change } from './view.js?v=7dc88335';
const VERSION = '0.1.0', MAIL = 'monir.bounadi@iies.su.se', SIDE = { L: 'left page, ', R: 'right page, ', W: '' };
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), nf = n => n.toLocaleString('en-US');
const form = $('form'), F = ['first', 'last', 'born', 'sex', 'parish', 'county', 'occ', 'from'], LABEL = { first: 'First name', last: 'Last name', born: 'Born', sex: 'Sex', parish: 'Parish', county: 'County', occ: 'Occupation', from: 'Birthplace', exact: 'Exact names' };
const old = s => plain(s).replace(/w|hv/g, 'v').replace(/th/g, 't').replace(/c(?=[ahklorsu])/g, 'k').replace(/kk/g, 'k').replace(/^ve(?=s|x)/, 'va').replace(/ ve(?=s|x)/g, ' va').replace(/f(?=v)/g, '');      /* the print writes Westervik, Calmar and Oscarshamn */
let A = null, last = null, shown = 0, turn = 0, typed = '';

const fields = () => { const v = {}; for (const k of F) { const x = form.elements[k].value.trim(); if (x) v[k] = x; } if (form.elements.exact.checked) v.exact = '1'; return v; };
const fill = v => { for (const k of F) form.elements[k].value = v[k] || ''; form.elements.exact.checked = !!v.exact; };
const text = v => [v.first, v.last, v.born, v.occ, v.parish || v.county].filter(Boolean).join(' ');
const url = v => '#' + new URLSearchParams([...F, 'exact'].filter(k => v[k]).map(k => [k, v[k]])).toString();

/* the list */
const unsure = (r, y) => r.u ? `<small>${r.u === 2 ? 'does not fit' : 'uncertain'}</small>` : '';
const row = (r, i) => `<li><button class="row" type="button" data-i="${i}" aria-expanded="false"><span class="nm">${esc(r.n)}${r.t ? `<small>${esc(r.t)}</small>` : ''}${r.e ? `<small>${esc(r.e)}</small>` : ''}${r.w ? '<small>hard to read</small>' : ''}</span><span class="yr">${r.y || '–'}${unsure(r)}</span><span class="oc${r.o ? '' : ' no'}">${esc(r.o)}${r.m ? ` <small>${esc(r.m)}</small>` : ''}</span><span class="bp${r.b ? '' : ' no'}"><i class="em">Born in </i>${esc(r.b)}</span><span class="hm"><i class="em">Home </i>${r.h ? esc(r.h) + ', ' : ''}${esc(r.s)} <small>${esc(r.c)}</small></span></button></li>`;
function more() { const R = last.rows.slice(shown, shown + PAGE); $('rows').insertAdjacentHTML('beforeend', R.map((r, i) => row(r, shown + i)).join('')); shown += R.length; $('next').hidden = shown >= last.rows.length; }
const chips = v => { $('chips').innerHTML = [...F, 'exact'].filter(k => v[k]).map(k => `<button type="button" data-k="${k}" aria-label="Remove ${LABEL[k]}">${LABEL[k]}${k === 'exact' ? '' : ': ' + esc(k === 'sex' ? { k: 'female', m: 'male' }[v[k]] : v[k])} ×</button>`).join(''); $('chips').hidden = !$('chips').innerHTML; };
async function run(v, push = true) {
  const my = ++turn; document.querySelector('main').classList.remove('start'); fill(v); chips(v); typed = $('q').value = $('q').value || text(v); if (push && location.hash !== url(v)) history.pushState(null, '', url(v)); document.title = (text(v) || 'Search') + ' | The Swedish Census of 1860';
  single(null); $('results').hidden = true; $('note').hidden = true; $('count').textContent = 'Searching…'; let r;
  try { r = await search({ ...v, sim: !v.exact }); } catch (e) { console.error(e); if (my === turn) { $('count').textContent = 'The search did not work.'; note(navigator.onLine === false ? 'You seem to be offline.' : 'Reload the page and try again. An old browser may lack what the search needs.'); } return; }
  if (my !== turn) return; last = r; shown = 0; $('rows').textContent = ''; $('count').textContent = r.rows.length ? `${nf(r.n)} ${r.n === 1 ? 'person' : 'people'}` : r.need ? 'A little more is needed' : 'Nobody found';
  if (v.parish && !r.rows.length) { const k = old(v.parish), g = [...document.querySelectorAll('.gaps li')].filter(x => old(x.firstChild.textContent).split(' ').some((_, i, W) => W.slice(i).join(' ').startsWith(k))).slice(0, 3).map(x => x.innerHTML); if (g.length && r.field) r.say = ''; r.gap = g.length ? 'These lists are missing here:<br>' + g.join('<br>') : ''; }
  const like = (r.like || []).map(([k, s]) => `<button type="button" class="plain" data-k="${k}" data-v="${esc(s)}">${esc(s)}</button>`).join(', '), tip = !r.rows.length && !r.say ? 'Try fewer words, or only the first letters of the parish. The AI may have misread the name.' : ''; note([r.gap, esc(r.say || (r.gap ? '' : tip)), like && 'Similar names: ' + like].filter(Boolean).join('<br>'));
  if (r.rows.length) { $('results').hidden = false; more(); if (r.rows.length === 1) open($('rows').querySelector('.row')); }
}
const note = h => { $('note').innerHTML = h; $('note').hidden = !h; };

/* the person */
function card(p) {
  const [x, y, w, h, , , hh, PW, PH] = p.pic || [], line = (c, me) => [c[0], c[2], c[4] / 1e4 * PH, c[5] / 1e4 * PH, c[6] / 1e4 * PH, me], mine = hh ? [line(p.pic, true)] : [], all = hh ? p.H.filter(q => q.pic?.[6]).map(q => line(q.pic, q.me)) : [];
  const VIEW = w ? { row: { box: [x, y, w, h], rows: mine, whole: false }, page: { box: [0, 0, PW, PH], rows: mine, whole: true } } : {}, top = Math.max(0, Math.min(...all.map(r => Math.min(r[2], r[3]) - 1.4 * r[4]))), end = Math.min(PH, Math.max(...all.map(r => Math.max(r[2], r[3]) + 1.4 * r[4])));
  if (all.length > 1) VIEW.house = { box: [x, top, w, end - top], rows: all, whole: false };
  const tab = (k, s) => VIEW[k] ? `<button type="button" data-view="${k}" aria-pressed="${k === 'row'}">${s}</button>` : '', no = +p.i.split('_')[1], url = location.origin + location.pathname + '#p=' + p.link;
  const cite = `Census of Sweden 1860, ${p.s}, ${p.c}, picture ${p.i}, ${SIDE[p.l]}row ${p.k}. National Archives of Sweden. Read by AI in Bounadi (2026), The Swedish Census of 1860, version ${VERSION}, ${p.id}.`;
  const mail = `mailto:${MAIL}?subject=${encodeURIComponent('Error in the census of 1860: ' + p.id)}&body=${encodeURIComponent(`${url}\n\nThe page says now: ${p.row}\nIt should say: `)}`;
  VIEWS.set(p.link, VIEW); const page = 'https://sok.riksarkivet.se/bildvisning/' + p.i, K = p.K.map(([a, b, c]) => `<dt>${a}</dt><dd>${b}${c ? ` <small>${c}</small>` : ''}</dd>`).join(''), X = p.X.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  return `<div class="card"><div class="where"><nav aria-label="Where this row stands"><a href="browse/#c=${encodeURIComponent(p.c)}">${esc(p.c)}</a> › <a href="browse/#c=${encodeURIComponent(p.c)}&p=${encodeURIComponent(p.s)}">${esc(p.s)}</a> › <a href="browse/#c=${encodeURIComponent(p.c)}&p=${encodeURIComponent(p.s)}&i=${p.i}">Picture ${no}</a> › ${p.l === 'W' ? '' : p.l === 'L' ? 'Left page, ' : 'Right page, '}row ${p.k}</nav><span class="step"><button type="button" class="btn" data-p="${esc(p.prev)}"${p.prev ? '' : ' disabled'}>Row above</button><button type="button" class="btn" data-p="${esc(p.next)}"${p.next ? '' : ' disabled'}>Row below</button></span></div>
${w ? `<div data-of="${esc(p.link)}">${frame({ i: p.i, alt: 'The rows around the person in the list, with the person’s row marked', ...VIEW.row }, `<span class="tabs">${tab('row', 'Row')}${tab('house', 'Household')}${tab('page', 'Whole page')}</span>`)}</div>` : ''}
<p class="raw"><small>The AI read:</small> ${esc(p.row)}</p>${p.safe ? '<p class="note">The AI was unsure of this row. Compare it with the picture.</p>' : ''}
<div class="two"><div><h3>In the source <small class="sub">and what it means</small></h3><dl>${K}</dl><dl class="also">${X}<dt>ID</dt><dd>${esc(p.id)}</dd></dl></div><div><h3>Household${p.size > p.H.length ? `, ${p.H.length} of ${p.size} people` : ''}</h3><ol class="house">${p.H.map(q => `<li><button type="button" data-p="${esc(q.link)}"${q.me ? ' class="me" aria-current="true"' : ''}><b>${esc(q.n)}</b><span>${q.y || '–'}</span><span>${esc(q.o)}${q.m ? ` <small>${esc(q.m)}</small>` : ''}</span></button></li>`).join('')}</ol></div></div>
<div class="foot"><div class="links"><a class="btn main" href="${mail}">Report an error</a><a class="btn" href="${page}" target="_blank" rel="noopener">Open at Riksarkivet</a><button class="btn" type="button" data-copy="${esc(url)}">Copy link</button><button class="btn" type="button" data-copy="${esc(cite)}">Copy citation</button></div><p class="cite">${esc(cite)}</p></div></div>`;
}
const VIEWS = new Map;
async function open(b) {
  const li = b.closest('li'), on = b.getAttribute('aria-expanded') === 'true'; for (const x of $('rows').querySelectorAll('.row[aria-expanded=true]')) { x.setAttribute('aria-expanded', 'false'); x.nextElementSibling?.remove(); } if (on) return;
  b.setAttribute('aria-expanded', 'true'); const box = document.createElement('div'); box.innerHTML = '<div class="card"><p class="note">Opening…</p></div>'; li.append(box); await show(box, last.rows[+b.dataset.i].link);
}
async function show(box, link) { let p = null; try { p = await person(link); } catch (e) { console.error(e); } box.innerHTML = p ? card(p) : '<div class="card"><p class="note">This person could not be opened. The link may be old.</p></div>'; return p; }
/* a person opened by a link, or from a household */
async function single(link, push = true) {
  let s = document.querySelector('.single'); if (!link) return s?.remove(); if (!s) { s = document.createElement('section'); s.className = 'single'; $('results').before(s); } const n = !!last; document.querySelector('main').classList.remove('start'); $('results').hidden = true; note(''); $('chips').hidden = true; $('count').textContent = ''; if (push) history.pushState(null, '', '#p=' + link);
  const box = document.createElement('div'), p = await show(box, link); s.innerHTML = `${n && last.rows.length ? '<p><button class="plain" type="button" id="backto">Back to the list</button></p>' : ''}${p ? `<h2>${esc(p.n)}${p.y ? ', born ' + p.y : ''}</h2><p class="sub">${p.t ? esc(p.t) + '. ' : ''}${p.e ? esc(p.e[0].toUpperCase() + p.e.slice(1)).replace(/$/, '<br>') : ''}${[p.h, p.s, p.c].filter(Boolean).map(esc).join(', ')}</p>` : ''}`; s.append(box); if (p) document.title = `${p.n} | The Swedish Census of 1860`; s.scrollIntoView({ block: 'start' });
}

/* wiring */
form.addEventListener('submit', async e => { e.preventDefault(); A ??= await about(); const q = $('q').value.trim(), v = q !== typed ? understand(q, A) : fields(); if (q === typed) $('q').value = ''; if (!Object.keys(v).length) return; if (q !== typed && form.elements.exact.checked) v.exact = '1'; run(v); });
document.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.closest('#chips')) { const v = fields(); delete v[t.dataset.k]; $('q').value = ''; Object.keys(v).length ? run(v) : start(); } else if (t.dataset.v) { const v = { ...fields(), [t.dataset.k]: t.dataset.v }; $('q').value = ''; run(v); }
  else if (t.matches('.row')) open(t); else if (t.dataset.p) single(t.dataset.p); else if (t.id === 'next') more(); else if (t.id === 'again') start(); else if (t.id === 'clear') { fill({}); $('q').value = typed = ''; } else if (t.id === 'backto') history.back();
  else if (t.dataset.view) { const b = t.closest('[data-of]'); change(b.querySelector('.view'), VIEWS.get(b.dataset.of)[t.dataset.view]); for (const x of b.querySelectorAll('[data-view]')) x.setAttribute('aria-pressed', x === t); }
  else if (t.dataset.copy) { const u = t.dataset.copy, s = t.textContent; try { await navigator.clipboard.writeText(u); t.textContent = 'Copied'; setTimeout(() => { t.textContent = s; }, 1600); } catch { prompt('Copy', u); } }
  else if (t.matches('.theme')) { const d = document.documentElement, n = d.dataset.theme === 'dark' ? 'light' : 'dark'; d.dataset.theme = n; try { localStorage.setItem('monir-theme-preference', n); } catch { /* storage unavailable */ } }
});
function start() { turn++; last = null; single(null); fill({}); $('q').value = typed = ''; $('chips').hidden = $('results').hidden = true; note(''); $('count').textContent = ''; document.querySelector('main').classList.add('start'); if (location.hash) history.pushState(null, '', location.pathname); document.title = 'Search the Swedish Census of 1860 | Monir Bounadi'; $('q').focus(); }
const route = () => { const h = new URLSearchParams(location.hash.slice(1)), p = h.get('p'), q = h.get('q'); if (p) return single(p, false); if (q && A) { const v = understand(q.slice(0, 120), A); $('q').value = q.slice(0, 120); history.replaceState(null, '', url(v)); return run(v, false); } const v = {}; for (const k of [...F, 'exact']) if (h.get(k)) v[k] = h.get(k).slice(0, 60); if (Object.keys(v).length) { $('q').value = text(v); if (v.parish && !v.last && !v.first) $('more').open = true; run(v, false); } else if (!location.hash) { document.querySelector('main').classList.contains('start') || start(); } };
addEventListener('popstate', route);
about().then(a => { A = a; form.elements.county.insertAdjacentHTML('beforeend', a.counties.map(c => c[0]).sort((x, y) => x.localeCompare(y, 'sv')).map(c => `<option>${esc(c)}</option>`).join('')); $('parishes').innerHTML = [...new Set(a.parishes.map(p => p[0]))].sort((x, y) => x.localeCompare(y, 'sv')).map(p => `<option>${esc(p)}</option>`).join(''); route(); }).catch(e => { console.error(e); note('The search could not be loaded. Reload the page.'); });
