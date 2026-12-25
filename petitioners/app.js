/* Search page for the petition of 1913-14. All data are in one file (built by 50_search_data.py) and the search runs in the browser. */
(() => {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const nf = new Intl.NumberFormat('en-US'), N = n => nf.format(n), women = n => `${N(n)} ${n === 1 ? 'woman' : 'women'}`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const C = {}, D = {}; let ROWS = 0, PREC = [], K = null;
const PAGE = 50, FIELDS = ['first', 'last', 'occ', 'addr', 'place', 'county', 'marst', 'read'];
const FLAG = { 0: 'read by volunteers', 1: 'volunteers were in doubt; AI read the same', 2: 'uncertain: volunteers were in doubt, and AI read something else', 3: 'volunteers read a part, AI completed it', 4: 'read by AI, high certainty', 5: 'read by AI, medium certainty', 6: 'read by AI, low certainty', 7: 'nothing written on the list', 8: 'cannot be read', 9: '', 10: 'uncertain: volunteers were in doubt', 11: 'read by volunteers' };
const PTEXT = { none: 'not located', house: 'the house number', street: 'the street; the exact house is not known', place: 'the village, farm or town', town: 'the town; the street or block was not found', parish: 'the parish; the farm or house was not found', list: 'the place of the list, since no address was written' };
const MARST = { 1: 'Single', 2: 'Married', 3: 'Separated or divorced', 4: 'Widowed' };

/* ---------- loading ---------- */
async function load() {
  const res = await fetch('data.v1.bin'); if (!res.ok) throw new Error('data');
  const total = +res.headers.get('content-length') || 2970000, reader = res.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; $('#load').value = Math.min(99, 100 * got / total); }
  const blob = new Blob(parts), head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  const buf = head[0] === 31 && head[1] === 139 ? await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : await blob.arrayBuffer();
  const n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n, bytes = new Uint8Array(buf);
  for (const [name, w, off, len] of H.cols) {
    const a = w === 1 ? new Uint8Array(len) : w === 2 ? new Uint16Array(len) : new Uint32Array(len);
    for (let b = 0; b < w; b++) { const p = base + off + b * len; if (b === 0) for (let i = 0; i < len; i++) a[i] = bytes[p + i]; else { const f = 256 ** b; for (let i = 0; i < len; i++) a[i] += bytes[p + i] * f; } }
    C[name] = a;
  }
  Object.assign(D, H.dict); ROWS = H.rows; PREC = H.prec;
}

/* ---------- spelling ---------- */
const join = s => s.toLowerCase().replace(/([a-zåäö]):([a-zåäö])/g, '$1$2');      /* S:t, N:o */
const fold = s => join(s).replace(/æ/g, 'ä').replace(/ø/g, 'ö').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const sound = s => join(s).replace(/[äæé]/g, 'e').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(w => w
  .replace(/^(.{3,}?)(gatan|gata|gat|g)$/, '$1G').replace(/^(.{3,}?)(vegen|vagen|veg|vag)$/, '$1V')      /* Kungsgatan = Kungsg. */
  .replace(/sch/g, 'sk').replace(/ch|ck/g, 'k').replace(/qu|qv|kw/g, 'kv').replace(/c(?=[eiy])/g, 's').replace(/[cq]/g, 'k').replace(/ph/g, 'f').replace(/th|dt/g, 't').replace(/fv|hv|w/g, 'v').replace(/f(?=s|$)/g, 'v').replace(/x/g, 'ks').replace(/z/g, 's').replace(/^[hlgd]j/, 'j').replace(/([a-z])\1+/g, '$1')).join(' ');
function keys() {      /* every distinct text once: folded, and as it sounds */
  const mk = a => ({ f: a.map(s => ` ${fold(s)} `), s: a.map(s => ` ${sound(s)} `) });
  K = { first: mk(D.first_name), last: mk(D.last_name), title: mk(D.title), occ: mk(D.occupation), hisco: mk(D.hisco), addr: mk(D.address), place: mk(D.l_place), county: mk(D.l_county), parish: mk(D.p_parish), country: mk(D.p_country) };
}
const tokens = q => { const t = []; q.replace(/"([^"]+)"|(\S+)/g, (_, a, b) => { const f = fold(a || b); if (f) t.push({ raw: a || b, f, s: sound(a || b) }); }); return t; };
/* 4 the whole field, 3 a whole word, 2 the start of a word, 1 another spelling, 0 no */
function hits(dic, t, exact) {
  const { f, s } = K[dic], n = f.length, out = new Uint8Array(n), num = /^\d+$/.test(t.f), a = ` ${t.f} `, b = ` ${t.f}`, c = t.s.length > 2 ? ` ${t.s}` : '';
  for (let i = 0; i < n; i++) out[i] = f[i] === a ? 4 : f[i].includes(a) ? 3 : num || exact ? 0 : f[i].includes(b) ? 2 : c && s[i].includes(c) ? 1 : 0;
  return out;
}

/* ---------- search ---------- */
/* the page opens with the map alone; the list comes with a search, a circle on the map or a list */
const asked = () => FIELDS.concat('q').some(f => state[f]) || !!only || listOnly >= 0;
function opening(on) {
  const m = $('main'); if (m.classList.contains('start') === on) return; m.classList.toggle('start', on);
  if (!on) view(asked() ? 'list' : 'map'); if (map) { quiet = true; map.invalidateSize({ animate: false }); quiet = false; }
}
let state = {}, found = new Uint32Array(0), score = null, shown = 0, only = null, listOnly = -1, openRow = -1;
function run() {
  opening(!asked() && !$('#inmap').checked);
  const ex = !!state.exact, q = tokens(state.q || ''), F = { first: ['first'], last: ['last'], occ: ['title', 'occ', 'hisco'], addr: ['addr'], place: ['place', 'parish', 'country'] }, tests = [];
  const cols = { first: C.first_name, last: C.last_name, title: C.title, occ: C.occupation, hisco: C.hisco, addr: C.address };
  const add = (t, dics) => { const row = [], li = [], pt = []; for (const d of dics) { const h = hits(d, t, ex); if (d === 'place') li.push([C.l_place, h]); else if (d === 'county') li.push([C.l_county, h]); else if (d === 'parish') pt.push([C.p_parish, h]); else if (d === 'country') pt.push([C.p_country, h]); else row.push([cols[d], h, d === 'first' || d === 'last' ? 2 : 0]); }
    const L = new Uint8Array(C.l_place.length), P = new Uint8Array(C.p_lat.length); for (const [c, h] of li) for (let i = 0; i < L.length; i++) if (h[c[i]] > L[i]) L[i] = h[c[i]]; for (const [c, h] of pt) for (let i = 0; i < P.length; i++) if (h[c[i]] > P[i]) P[i] = h[c[i]]; tests.push({ row, L: li.length ? L : null, P: pt.length ? P : null }); };
  for (const t of q) add(t, ['first', 'last', 'title', 'occ', 'hisco', 'addr', 'place', 'county', 'parish', 'country']);
  for (const f in F) for (const t of tokens(state[f] || '')) add(t, F[f]);
  const co = state.county ? D.l_county.indexOf(state.county) : -1, ms = +state.marst || 0, rd = state.read || '', out = new Uint32Array(ROWS), sc = new Uint8Array(ROWS); let n = 0;
  for (let i = 0; i < ROWS; i++) {
    const l = C.list[i]; if (listOnly >= 0 && l !== listOnly) continue; if (co >= 0 && C.l_county[l] !== co) continue; if (ms && C.marst[i] !== ms) continue;
    if (rd) { const a = C.first_name_flag[i], b = C.last_name_flag[i], ai = (a > 2 && a < 7) || (b > 2 && b < 7); if (ai !== (rd === 'ai')) continue; }
    const p = C.point[i]; if (only && !only.has(p)) continue;
    let s = 0, ok = true;
    for (const t of tests) { let m = 0; for (const [c, h, w] of t.row) { const v = h[c[i]]; if (v && v + w > m) m = v + w; } if (t.L && t.L[l] > m) m = t.L[l]; if (t.P && t.P[p] > m) m = t.P[p]; if (!m) { ok = false; break; } s += m; }
    if (ok) { out[n] = i; sc[i] = s; n++; }
  }
  found = out.subarray(0, n); score = sc; if ($('#inmap').checked && map) clip();
  order(); draw(); render();
}
let RANK = {};
const rank = (name) => RANK[name] || (RANK[name] = (() => { const a = D[name].map((s, i) => [s, i]), co = new Intl.Collator('sv'); const odd = x => (/^\p{L}/u.test(x) ? 0 : 1); a.sort((x, y) => odd(x[0]) - odd(y[0]) || co.compare(x[0], y[0])); const r = new Uint32Array(a.length); a.forEach(([, i], k) => { r[i] = k; }); return r; })());
function order() {
  const s = $('#sort').value; if (s === 'list' || (s === 'best' && !score.some(v => v))) { found = found.slice().sort(); return; }
  const l = rank('last_name'), f = rank('first_name'), key = new Float64Array(ROWS);
  if (s === 'place') { const p = rank('l_place'); for (const i of found) key[i] = p[C.l_place[C.list[i]]] * 2 ** 32 + i; }
  else if (s === 'first') for (const i of found) key[i] = f[C.first_name[i]] * 2 ** 32 + l[C.last_name[i]] * 2 ** 12;
  else for (const i of found) key[i] = (s === 'best' ? (255 - score[i]) * 2 ** 40 : 0) + l[C.last_name[i]] * 2 ** 20 + f[C.first_name[i]];
  found = found.slice().sort((a, b) => key[a] - key[b] || a - b);
}

/* ---------- list of results ---------- */
const imageId = l => `${30002880 + C.l_vol[l]}_${String(C.l_img[l]).padStart(5, '0')}`, entryId = i => `${imageId(C.list[i])}-${String(C.num[i]).padStart(3, '0')}`;
const archive = l => `https://sok.riksarkivet.se/bildvisning/${imageId(l)}`, ftp = l => `https://fromthepage.com/riksarkivet/i-demokratins-namn/${D.l_work[C.l_work[l]]}/display/${C.l_page[l]}`;
const lat = p => C.p_lat[p] / 1e5, lon = p => (C.p_lon[p] - 18000000) / 1e5, prec = p => PREC[C.p_prec[p]], place = l => D.l_place[C.l_place[l]] || 'Place not stated', county = l => D.l_county[C.l_county[l]];
function name(i) {
  const f = D.first_name[C.first_name[i]], l = D.last_name[C.last_name[i]], a = C.first_name_flag[i], b = C.last_name_flag[i];
  if (!f && !l) return C.crossed[i] ? 'Crossed out' : 'Name cannot be read';
  return [f || (a === 8 ? '[…]' : ''), l || (b === 8 ? '[…]' : '')].filter(Boolean).join(' ');
}
const isAI = i => { const a = C.first_name_flag[i], b = C.last_name_flag[i]; return (a > 2 && a < 7) || (b > 2 && b < 7); }, unsure = i => [2, 10].includes(C.first_name_flag[i]) || [2, 10].includes(C.last_name_flag[i]);
function hl(text, words) {      /* underline what was searched for */
  if (!words.length) return esc(text);
  return text.split(/([^\p{L}\p{N}]+)/u).map((w, k) => { if (k % 2 || !w) return esc(w); const f = fold(w), s = sound(w); return words.some(t => t.f.split(' ').some((x, j) => f === x || (!state.exact && !/^\d+$/.test(x) && (f.startsWith(x) || (t.s.split(' ')[j] || '').length > 2 && s.startsWith(t.s.split(' ')[j]))))) ? `<mark>${esc(w)}</mark>` : esc(w); }).join('');
}
function item(i, W) {
  const l = C.list[i], t = D.title[C.title[i]], o = D.occupation[C.occupation[i]], a = D.address[C.address[i]], q = W.q;
  const li = document.createElement('li'); li.dataset.i = i;
  li.innerHTML = `<button class="row" type="button" aria-expanded="false"><span class="nm">${hl(name(i), [...q, ...W.first, ...W.last])}${isAI(i) ? '<span class="tag">read by AI</span>' : unsure(i) ? '<span class="tag">uncertain</span>' : ''}${t ? `<br><small>${hl(t, [...q, ...W.occ])}</small>` : ''}</span><span>${o ? `${hl(o, [...q, ...W.occ])}<br>` : ''}<span class="sub">${a ? hl(a, [...q, ...W.addr]) : 'No address'}</span></span><span class="pl">${hl(place(l), [...q, ...W.place])}<br><span class="sub">${hl(county(l), q)}</span></span></button>`;
  return li;
}
const words = () => Object.fromEntries(['q', 'first', 'last', 'occ', 'addr', 'place'].map(f => [f, tokens(state[f] || '')]));
function more() { const W = words(), fr = document.createDocumentFragment(), end = Math.min(found.length, shown + PAGE); for (; shown < end; shown++) fr.append(item(found[shown], W)); $('#rows').append(fr); $('#next').hidden = shown >= found.length; $('#next').textContent = `Show more (${N(found.length - shown)} left)`; }
function render() {
  $('#rows').textContent = ''; shown = 0; openRow = -1; more(); const any = asked(), box = $('#chips'); box.textContent = '';
  $('#count').textContent = found.length ? (any || $('#inmap').checked ? women(found.length) : 'Where the women lived. Select a circle to see who they were.') : 'No one found';
  if (listOnly >= 0) chip(`List from ${place(listOnly)}, ${women(C.l_count[listOnly])}`, () => { listOnly = -1; $('#sort').value = 'best'; }); if (only) chip('Chosen on the map', () => { only = null; }); box.hidden = !box.children.length;
  if (!found.length) $('#rows').innerHTML = `<li class="none"><p>Nobody matches this search.</p><p>Try only a last name, or the first letters of it. Many women wrote an initial or their husband’s name, and the spelling varies. Clear “Exact spelling only” if it is ticked.</p></li>`;
  $('#csv').disabled = !found.length;
}
function chip(text, off) { const b = document.createElement('button'); b.type = 'button'; b.textContent = `${text}  ×`; b.setAttribute('aria-label', `Remove: ${text}`); b.onclick = () => { off(); save(); run(); fit(); }; $('#chips').append(b); }
function card(i) {
  const l = C.list[i], p = C.point[i], pr = prec(p), par = D.p_parish[C.p_parish[p]], R = [], add = (k, v) => v && R.push(`<dt>${k}</dt><dd>${v}</dd>`), fl = (col, label) => { const f = C[col][i]; return f && f !== 9 && f !== 11 ? `${label}: ${FLAG[f]}` : ''; };
  add('Title', esc(D.title[C.title[i]])); add('Occupation', [esc(D.occupation[C.occupation[i]]), D.hisco[C.hisco[i]] ? `<span class="sub">${esc(D.hisco[C.hisco[i]])} (HISCO)</span>` : ''].filter(Boolean).join(' · ')); add('Marital status', MARST[C.marst[i]] ? `${MARST[C.marst[i]]} <span class="sub">(from the title)</span>` : '');
  add('Address', esc(D.address[C.address[i]])); add('List', `${esc(place(l))}, ${esc(county(l))}, line ${C.line[i]} of the list`); if (par) add('Parish in 1914', esc(par)); add('Country', esc(D.p_country[C.p_country[p]]));
  add('Coordinates', pr === 'none' ? 'The address could not be located' : `${lat(p).toFixed(5)}, ${lon(p).toFixed(5)} <span class="sub">(${PTEXT[pr]}; source: ${esc(D.p_source[C.p_source[p]])})</span>`);
  const ct = D.contribution[C.contribution[i]]; if (+ct > 0) add('Contribution', `${esc(ct)} kronor`);
  const fs = [fl('first_name_flag', 'First name'), fl('last_name_flag', 'Last name'), fl('title_flag', 'Title'), fl('occupation_flag', 'Occupation'), fl('address_flag', 'Address')].filter(Boolean); add('Reading', C.added[i] ? `The whole line was read by AI${fs.length ? `. ${fs.join('. ')}` : ''}` : fs.length ? fs.join('. ') : 'Read by volunteers'); add('Identifier', entryId(i));
  const d = document.createElement('div'); d.className = 'card';
  d.innerHTML = `<div class="links"><a class="btn main" href="${archive(l)}" target="_blank" rel="noopener">See the list at the National Archives</a><a class="btn" href="${ftp(l)}" target="_blank" rel="noopener">Transcription on FromThePage</a></div><dl>${R.join('')}</dl><div class="links" style="margin:12px 0 0"><button class="plain" data-do="list" type="button">All ${women(C.l_count[l])} on this list</button>${pr === 'none' ? '' : '<button class="plain" data-do="map" type="button">Show on the map</button>'}<button class="plain" data-do="copy" type="button">Copy link</button></div>`;
  return d;
}
function toggle(li, on) {
  const b = li.querySelector('.row'), open = on ?? b.getAttribute('aria-expanded') !== 'true', i = +li.dataset.i; b.setAttribute('aria-expanded', open); li.querySelector('.card')?.remove();
  if (open) { li.append(card(i)); openRow = i; if (map && prec(C.point[i]) !== 'none') spot(C.point[i]); } else if (openRow === i) { openRow = -1; spot(-1); }
}

/* ---------- map ---------- */
let map, layer, sel = -1, cells = [];
const dark = () => document.documentElement.dataset.theme === 'dark';
function initMap() {
  map = L.map('map', { minZoom: 4, maxZoom: 18, zoomSnap: .5, worldCopyJump: false }).fitBounds([[55.3, 11], [68.6, 24]]);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map); map.attributionControl.setPrefix('');
  const Dots = L.Layer.extend({
    onAdd(m) { this.c = L.DomUtil.create('canvas', 'leaflet-zoom-hide'); m.getPanes().overlayPane.append(this.c); m.on('moveend resize zoomend', this.redraw, this); this.redraw(); },
    redraw() {
      const s = map.getSize(), r = devicePixelRatio || 1, c = this.c, z = map.getZoom(), tl = map.containerPointToLayerPoint([0, 0]); L.DomUtil.setPosition(c, tl); c.width = s.x * r; c.height = s.y * r; c.style.width = `${s.x}px`; c.style.height = `${s.y}px`;
      const g = c.getContext('2d'); g.scale(r, r); const n = this.n || new Uint32Array(0), org = map.getPixelOrigin().add(tl), size = 256 * 2 ** z, step = z >= 14 ? 1 : 9, bins = new Map();
      for (let p = 0; p < n.length; p++) { if (!n[p] || !C.p_prec[p]) continue; const la = lat(p) * Math.PI / 180, x = (lon(p) + 180) / 360 * size - org.x, y = (1 - Math.asinh(Math.tan(la)) / Math.PI) / 2 * size - org.y; if (x < -40 || y < -40 || x > s.x + 40 || y > s.y + 40) continue; const k = Math.round(x / step) * 1e5 + Math.round(y / step), b = bins.get(k); if (b) { b.x += x * n[p]; b.y += y * n[p]; b.n += n[p]; b.p.push(p); } else bins.set(k, { x: x * n[p], y: y * n[p], n: n[p], p: [p] }); }
      cells = [...bins.values()]; let mx = 1; for (const b of cells) { b.x /= b.n; b.y /= b.n; if (b.n > mx) mx = b.n; } const top = Math.min(26, 5 + 2.2 * Math.log2(mx)); for (const b of cells) b.r = Math.max(2.4, top * Math.sqrt(b.n / mx)); cells.sort((a, b) => b.r - a.r);
      const col = dark() ? '224,161,173' : '161,24,51'; g.lineWidth = .8; for (const b of cells) { g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fillStyle = `rgba(${col},${b.r > 6 ? .38 : .62})`; g.fill(); g.strokeStyle = `rgba(${col},.95)`; g.stroke(); }
      if (sel >= 0) { const q = map.latLngToContainerPoint([lat(sel), lon(sel)]); g.beginPath(); g.arc(q.x, q.y, 11, 0, 7); g.lineWidth = 3; g.strokeStyle = dark() ? '#fff' : '#171716'; g.stroke(); }
    }
  });
  layer = new Dots().addTo(map); const tip = document.createElement('div'); tip.className = 'maptip'; tip.hidden = true; map.getContainer().append(tip);
  const at = q => { let best = null, bd = 1e9; for (const b of cells) { const d = Math.hypot(b.x - q.x, b.y - q.y) - b.r; if (d < 5 && (d < bd && !(best && best.r < b.r && bd < 0))) { best = b; bd = d; } } return best; };
  map.on('mousemove', e => { const b = at(e.containerPoint); tip.hidden = !b; map.getContainer().style.cursor = b ? 'pointer' : ''; if (b) { tip.textContent = women(b.n); tip.style.left = `${b.x}px`; tip.style.top = `${b.y - b.r}px`; } }); map.on('mouseout movestart', () => { tip.hidden = true; });
  map.on('click', e => { const b = at(e.containerPoint); if (b) popup(b); });
  map.on('moveend', () => { if ($('#inmap').checked && !quiet) run(); });
}
function popup(b) {
  const set = new Set(b.p), rows = []; for (const i of found) if (set.has(C.point[i])) { rows.push(i); if (rows.length > 5) break; }
  const el = document.createElement('div'); el.innerHTML = `<p><strong>${women(b.n)}</strong></p><p>${rows.slice(0, 5).map(i => esc(name(i))).join('<br>')}${b.n > 5 ? '<br>…' : ''}</p><p><button class="plain" type="button">${b.n === 1 ? 'Show her' : 'List them'}</button>${map.getZoom() < 16 && b.p.length > 1 ? ' · <button class="plain" type="button">Zoom in</button>' : ''}</p>`;
  const [a, z] = el.querySelectorAll('button'); a.onclick = () => { const here = map.containerPointToLatLng([b.x, b.y]), wide = $('main').classList.contains('start'); only = set; map.closePopup(); view('list'); run(); if (wide && map.getSize().x) { quiet = true; map.setView(here, map.getZoom(), { animate: false }); quiet = false; } $('#results').focus({ preventScroll: true }); if (found.length === 1) toggle($('#rows li'), true); };
  if (z) z.onclick = () => { map.closePopup(); map.fitBounds(L.latLngBounds(b.p.map(p => [lat(p), lon(p)])).pad(.2), { maxZoom: 17 }); };
  L.popup({ maxWidth: 260 }).setLatLng(map.containerPointToLatLng([b.x, b.y])).setContent(el).openOn(map);
}
let quiet = false;
function draw() { if (!layer) return; const n = new Uint32Array(C.p_lat.length); for (const i of found) n[C.point[i]]++; layer.n = n; layer.redraw(); }
function clip() { const b = map.getBounds(), ok = new Uint8Array(C.p_lat.length); for (let p = 0; p < ok.length; p++) ok[p] = C.p_prec[p] && b.contains([lat(p), lon(p)]) ? 1 : 0; found = found.filter(i => ok[C.point[i]]); }
function fit() {
  if (!map || $('#inmap').checked || !found.length) return;
  if ($('main').classList.contains('start')) { quiet = true; map.fitBounds([[55.25, 11], [68.6, 24.2]], { animate: false }); quiet = false; return; }      /* all of Sweden */
  let s = 90, w = 180, n = -90, e = -180, any = false; const la = [], lo = [];
  for (const i of found) { const p = C.point[i]; if (!C.p_prec[p]) continue; const a = lat(p), o = lon(p); if (C.p_country[p]) continue; la.push(a); lo.push(o); any = true; } if (!any) { for (const i of found) { const p = C.point[i]; if (C.p_prec[p]) { la.push(lat(p)); lo.push(lon(p)); } } if (!la.length) return; }
  const cut = a => { a.sort((x, y) => x - y); const k = a.length > 5000 ? Math.floor(a.length * .004) : Math.floor(a.length * .03); return [a[k], a[a.length - 1 - k]]; }; [s, n] = cut(la); [w, e] = cut(lo);
  quiet = true; map.fitBounds([[s, w], [n, e]], { padding: [26, 26], maxZoom: 13, animate: false }); quiet = false;
}
function spot(p) { sel = p; if (!layer) return; if (p >= 0 && !map.getBounds().pad(-.05).contains([lat(p), lon(p)])) { quiet = true; map.panTo([lat(p), lon(p)], { animate: false }); quiet = false; } layer.redraw(); }
function view(v) { $('.panes').dataset.view = v; $$('.tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v)); if (v === 'map' && map) { map.invalidateSize(); if (openRow < 0) fit(); layer.redraw(); } }

/* ---------- form, address of the page, download ---------- */
const form = $('#form');
function read() { state = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]).filter(([, v]) => v)); }
function save(id) { const u = new URLSearchParams(state); if (listOnly >= 0) u.set('list', imageId(listOnly)); if (id) u.set('id', id); history.replaceState(null, '', u.toString() ? `?${u}` : location.pathname); }
function restore() {
  const u = new URLSearchParams(location.search); for (const [k, v] of u) { const el = form.elements[k]; if (!el) continue; if (el.type === 'checkbox') el.checked = v === '1'; else el.value = v; }
  const id = u.get('id') || '', ls = u.get('list') || id.slice(0, 14); listOnly = -1; if (ls) for (let l = 0; l < C.l_img.length; l++) if (imageId(l) === ls) { listOnly = l; break; } if (FIELDS.some(f => u.get(f)) || u.get('exact')) $('#more').open = true; return id;
}
function submit() { only = null; if (listOnly >= 0) $('#sort').value = 'best'; listOnly = -1; read(); const id = /^\d{8}_\d{5}(-\d{3})?$/.exec(state.q || ''); if (id) { location.search = `?${id[1] ? 'id' : 'list'}=${id[0]}`; return; } save(); run(); fit(); }
form.addEventListener('submit', e => { e.preventDefault(); submit(); document.activeElement.blur?.(); });
form.addEventListener('change', e => { if (e.target.matches('select,[type=checkbox]')) submit(); });
let timer; form.addEventListener('input', e => { if (!e.target.matches('[type=text],[type=search]')) return; clearTimeout(timer); timer = setTimeout(() => { if (K) submit(); }, 280); });
$$('.examples button').forEach(b => { b.onclick = () => { form.reset(); $('#q').value = b.dataset.q; submit(); }; });
$('#clear').onclick = () => { form.reset(); $('#inmap').checked = false; submit(); }; $('#next').onclick = more; $('#sort').onchange = () => { order(); render(); };
$('#inmap').onchange = () => run(); $$('.tabs button').forEach(b => { b.onclick = () => view(b.dataset.view); });
$('#rows').addEventListener('click', async e => {
  const li = e.target.closest('#rows>li'); if (!li || li.className === 'none') return; if (e.target.closest('.row')) { toggle(li); return; } const act = e.target.closest('[data-do]'); if (!act) return; const i = +li.dataset.i;
  if (act.dataset.do === 'list') { form.reset(); read(); only = null; listOnly = C.list[i]; $('#sort').value = 'list'; save(); run(); fit(); const again = $(`#rows>li[data-i="${i}"]`); $('.status').scrollIntoView({ block: 'start' }); if (again) again.querySelector('.row').focus({ preventScroll: true }); }
  if (act.dataset.do === 'map') { view('map'); map.setView([lat(C.point[i]), lon(C.point[i])], { house: 16, street: 15 }[prec(C.point[i])] || 12, { animate: false }); spot(C.point[i]); }
  if (act.dataset.do === 'copy') { const url = `${location.origin}${location.pathname}?id=${entryId(i)}`; try { await navigator.clipboard.writeText(url); act.textContent = 'Copied'; } catch (err) { prompt('Link', url); } setTimeout(() => { act.textContent = 'Copy link'; }, 1800); }
});
$('#csv').onclick = () => {
  const q = v => /[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v, out = ['entry_id,first_name,last_name,title,occupation,address,place_of_list,county,parish_1914,country,latitude,longitude,precision,first_name_flag,last_name_flag,riksarkivet_url,fromthepage_url'];
  for (const i of found) { const l = C.list[i], p = C.point[i], no = !C.p_prec[p]; out.push([entryId(i), D.first_name[C.first_name[i]], D.last_name[C.last_name[i]], D.title[C.title[i]], D.occupation[C.occupation[i]], D.address[C.address[i]], D.l_place[C.l_place[l]], county(l), D.p_parish[C.p_parish[p]], D.p_country[C.p_country[p]] || (no ? '' : 'Sweden'), no ? '' : lat(p), no ? '' : lon(p), prec(p), C.first_name_flag[i], C.last_name_flag[i], archive(l), ftp(l)].map(q).join(',')); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff', out.join('\n')], { type: 'text/csv' })); a.download = 'suffrage-petition-1913.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('.theme').onclick = () => { const t = dark() ? 'light' : 'dark'; document.documentElement.dataset.theme = t; try { localStorage.setItem('monir-theme-preference', t); } catch (e) { /* storage unavailable */ } layer?.redraw(); };

(async () => {
  try {
    await load(); keys(); D.l_county.map((c, i) => c).filter(Boolean).sort(new Intl.Collator('sv').compare).forEach(c => form.elements.county.add(new Option(c, c)));
    $('#load').hidden = true; if (window.L) initMap(); const typed = $('#q').value, id = restore(); if (typed) $('#q').value = typed; if (listOnly >= 0) $('#sort').value = 'list'; read(); run(); fit();
    if (id) { const li = [...$$('#rows>li')].find(x => x.dataset.i && entryId(+x.dataset.i) === id); if (li) { toggle(li, true); li.scrollIntoView({ block: 'center' }); } }
  } catch (e) { console.error(e); $('#load').hidden = true; $('#count').textContent = 'The petition could not be loaded. Reload the page, or update your browser.'; }
})();
})();
