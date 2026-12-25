/* Search page for the petition of 1913-14. All data are in one file (built by 50_search_data.py) and the search runs in the browser. */
(() => {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const nf = new Intl.NumberFormat('en-US'), N = n => nf.format(n), women = n => `${N(n)} ${n === 1 ? 'woman' : 'women'}`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const C = {}, D = {}; let VERSION = '', ROWS = 0, PREC = [], TOWNS = new Set(), K = null;
const PAGE = 50, FIELDS = ['first', 'last', 'occ', 'addr', 'place', 'county', 'marst', 'read'];
const FLAG = { 0: 'read by volunteers', 1: 'volunteers were in doubt; AI read the same', 2: 'uncertain: volunteers were in doubt, and AI read something else', 3: 'volunteers read a part, AI completed it', 4: 'read by AI, high certainty', 5: 'read by AI, medium certainty', 6: 'read by AI, low certainty', 7: 'nothing written on the list', 8: 'cannot be read', 9: '', 10: 'uncertain: volunteers were in doubt', 11: 'read by volunteers' };
const PTEXT = { none: 'not located', house: 'the house number', street: 'the street; the exact house is not known', place: 'the village, farm or town', town: 'the town; the street or block was not found', parish: 'the parish; the farm or house was not found', list: 'the place of the list, since no address was written' };
const PGROUP = { house: 'at the house number', street: 'on the street', place: 'at the farm, village or town', town: 'at the farm, village or town', parish: 'known only to the parish or town', list: 'at the place of the list', none: 'not located' }, LABEL = { first: 'First name', last: 'Last name', occ: 'Title or occupation', addr: 'Address', place: 'Place', county: 'County', marst: 'Marital status', read: 'Name read by' };
const MARST = { 1: 'Single', 2: 'Married', 3: 'Separated or divorced', 4: 'Widowed' };
const STATUS = { single: 1, unmarried: 1, miss: 1, married: 2, mrs: 2, wife: 2, divorced: 3, separated: 3, widow: 4, widows: 4, widowed: 4 };      /* English words for what the titles say */
/* English words for occupations that HISCO calls something else */
const ALSO = { seamstress: 'sewer|sommerska', dressmaker: 'sewer|sommerska', sewing: 'sewer', maid: 'servant|jungfru|piga', waitress: 'waiter|uppasserska|servitris', housewife: 'husmor|husmoder|hemmafru', shopkeeper: 'working proprietor|handlande', merchant: 'working proprietor|kopman', shop: 'retail|butiksbitrade|handelsbitrade', saleswoman: 'salesperson', student: 'stud|studerande|elev|kand', laundress: 'launderer', washerwoman: 'launderer', laundry: 'launderer', ironer: 'presser', ironing: 'presser', actress: 'actor', musician: 'instrumentalist|musiker', writer: 'author', principal: 'head teacher', headmistress: 'head teacher', doctor: 'physician|lakare', deaconess: 'diakonissa', bookkeeper: 'bokhallare|bokforerska', secretary: 'sekreterare', gymnast: 'gymnastik|sjukgymnast' };
/* the old provinces, as the counties that cover them */
const PROV = { smaland: 'Jönköping|Kronoberg|Kalmar', skane: 'Malmöhus|Kristianstad', scania: 'Malmöhus|Kristianstad', dalarna: 'Kopparberg', dalecarlia: 'Kopparberg', vastergotland: 'Skaraborg|Älvsborg', dalsland: 'Älvsborg', bohuslan: 'Göteborgs och Bohus', halsingland: 'Gävleborg', gastrikland: 'Gävleborg', narke: 'Örebro', uppland: 'Uppsala|Stockholms län', oland: 'Kalmar', medelpad: 'Västernorrland', angermanland: 'Västernorrland', harjedalen: 'Jämtland', lappland: 'Norrbotten|Västerbotten', lapland: 'Norrbotten|Västerbotten' };
const ABROAD = { England: 'England', Tyskland: 'Germany' };
const STOP = new Set(['in', 'near', 'from', 'of', 'the', 'county', 'lan', 'parish', 'sweden', 'sverige']);
/* counties named after their town: the bare name means the town, and "Uppsala län" or "Uppsala county" the county */
const TOWN = { 'Uppsala län': 'Uppsala', 'Stockholms län': 'Stockholm', 'Malmöhus län': 'Malmö', 'Göteborgs och Bohus län': 'Göteborg', 'Kalmar län': 'Kalmar', 'Jönköpings län': 'Jönköping', 'Örebro län': 'Örebro' };

/* ---------- loading ---------- */
async function load() {
  const res = await fetch('data.v4.bin'); if (!res.ok) throw new Error('data');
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
  Object.assign(D, H.dict); ROWS = H.rows; PREC = H.prec; TOWNS = new Set(H.towns); VERSION = H.version; $$('.version').forEach(e => { e.textContent = VERSION; });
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
const tokens = q => { const t = []; q.replace(/"([^"]+)"|(\S+)/g, (_, a, b) => { let w = a || b; if (fold(w) === 'gothenburg') w = 'Göteborg'; const f = fold(w); if (f) t.push({ raw: a || b, f, s: sound(w) }); }); const u = t.filter(x => !STOP.has(x.f)), lan = t.some(x => x.f === 'lan' || x.f === 'county'); for (const x of u) x.lan = lan; return u.length ? u : t; };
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
let state = {}, found = new Uint32Array(0), matched = found, loose = false, score = null, shown = 0, only = null, onlyName = '', listOnly = -1, openRow = -1, miss = [];
function run() {
  opening(!asked() && !$('#inmap').checked);
  loose = false; const ex = !!state.exact, q = tokens(state.q || ''), F = { first: ['first'], last: ['last'], occ: ['title', 'occ', 'hisco'], addr: ['addr'], place: ['place', 'county', 'parish', 'country'] }, tests = [];
  const cols = { first: C.first_name, last: C.last_name, title: C.title, occ: C.occupation, hisco: C.hisco, addr: C.address };
  const add = (t, dics) => {
    const row = [], li = [], pt = [], whole = ex || !!STATUS[t.f] || ['abroad', 'foreign'].includes(t.f) || (t.f.length < 4 && Object.values(K).some(k => k.f.some(x => x.includes(` ${t.f} `)))), cty = t.lan && dics.includes('county') ? hits('county', t, false).map((v, i) => (/^\S+( och Bohus)? län$/.test(D.l_county[i]) ? v : 0)) : null; if (cty && cty.some(v => v)) dics = ['county']; else if (!whole && !/^\d+$/.test(t.f)) loose = true;
    for (const d of dics) { let h = d === 'county' && cty ? cty : hits(d, t, whole); if (ALSO[t.f] && ['title', 'occ', 'hisco'].includes(d)) for (const x of ALSO[t.f].split('|')) { const g = hits(d, { f: x, s: x }, true); h = h.map((v, i) => Math.max(v, g[i])); } if (PROV[t.f] && d === 'county') { const g = PROV[t.f].split('|').map(fold); h = h.map((v, i) => (g.some(x => K.county.f[i].startsWith(` ${x}`)) ? 3 : v)); } if (d === 'county' && !t.lan) D.l_county.forEach((c, i) => { if (TOWN[c] && sound(TOWN[c]).startsWith(t.s)) h[i] = 0; }); if (d === 'place') li.push([C.l_place, h]); else if (d === 'county') li.push([C.l_county, h]); else if (d === 'parish') pt.push([C.p_parish, h]); else if (d === 'country') pt.push([C.p_country, h]); else row.push([cols[d], h, d === 'first' || d === 'last' ? 2 : 0]); }
    const L = new Uint8Array(C.l_place.length), P = new Uint8Array(C.p_lat.length); for (const [c, h] of li) for (let i = 0; i < L.length; i++) if (h[c[i]] > L[i]) L[i] = h[c[i]]; for (const [c, h] of pt) for (let i = 0; i < P.length; i++) if (h[c[i]] > P[i]) P[i] = h[c[i]]; tests.push({ row, L: li.length ? L : null, P: pt.length ? P : null, m: dics.includes('title') ? STATUS[t.f] || 0 : 0, ab: dics.includes('country') && ['abroad', 'foreign'].includes(t.f), y: dics.includes('first') && dics.includes('addr') && /^1[89]\d\d$/.test(t.f) ? +t.f : 0 }); };
  for (const t of q) add(t, ['first', 'last', 'title', 'occ', 'hisco', 'addr', 'place', 'county', 'parish', 'country']);
  for (const f in F) for (const t of tokens(state[f] || '')) add(t, F[f]);
  const co = state.county ? D.l_county.indexOf(state.county) : -1, ms = +state.marst || 0, rd = state.read || '', out = new Uint32Array(ROWS), all = new Uint32Array(ROWS), sc = new Uint8Array(ROWS); let n = 0, na = 0; miss = tests.length > 1 && tests.length < 8 ? q.map(t => ({ raw: t.raw, n: 0 })) : [];
  for (let i = 0; i < ROWS; i++) {
    const l = C.list[i]; if (listOnly >= 0 && l !== listOnly) continue; if (co >= 0 && C.l_county[l] !== co) continue; if (ms && C.marst[i] !== ms) continue;
    if (rd) { const a = C.first_name_flag[i], b = C.last_name_flag[i], ai = (a > 2 && a < 7) || (b > 2 && b < 7); if (ai !== (rd === 'ai')) continue; }
    const p = C.point[i];
    let s = 0, no = 0, at = -1;
    for (let k = 0; k < tests.length; k++) { const t = tests[k]; let m = (t.m && C.marst[i] === t.m) || (t.y && C.born[i] === t.y) || (t.ab && C.p_country[C.point[i]]) ? 3 : 0; for (const [c, h, w] of t.row) { const v = h[c[i]]; if (v && v + w > m) m = v + w; } if (t.L && t.L[l] > m) m = t.L[l]; if (t.P && t.P[p] > m) m = t.P[p]; if (!m) { at = k; if (++no > 1) break; } s += m; }
    if (no === 1 && miss[at]) miss[at].n++;
    if (!no) { all[na++] = i; if (!only || only.has(p)) { out[n] = i; sc[i] = s; n++; } }
  }
  sel = -1; matched = all.subarray(0, na); found = out.subarray(0, n); score = sc; if ($('#inmap').checked && map) clip();
  order(); draw(); render();
}
let RANK = {};
const rank = (name) => RANK[name] || (RANK[name] = (() => { const a = D[name].map((s, i) => [s, i]), co = new Intl.Collator('sv'); const odd = x => (/^\p{L}/u.test(x) ? 0 : 1); a.sort((x, y) => odd(x[0]) - odd(y[0]) || co.compare(x[0], y[0])); const r = new Uint32Array(a.length); a.forEach(([, i], k) => { r[i] = k; }); return r; })());
function order() {
  const s = $('#sort').value; if (s === 'list' || (s === 'best' && !asked())) { found = found.slice().sort(); return; }
  const l = rank('last_name'), f = rank('first_name'), key = new Float64Array(ROWS);
  if (s === 'place') { const p = rank('l_place'); for (const i of found) key[i] = p[C.l_place[C.list[i]]] * 2 ** 32 + i; }
  else if (s === 'first') for (const i of found) key[i] = f[C.first_name[i]] * 2 ** 32 + l[C.last_name[i]] * 2 ** 12;
  else for (const i of found) key[i] = (s === 'best' ? (255 - score[i]) * 2 ** 40 : 0) + l[C.last_name[i]] * 2 ** 20 + f[C.first_name[i]];
  found = found.slice().sort((a, b) => key[a] - key[b] || a - b);
}

/* ---------- list of results ---------- */
const imageId = l => `${30002880 + C.l_vol[l]}_${String(C.l_img[l]).padStart(5, '0')}`, entryId = i => `${imageId(C.list[i])}-${String(C.num[i]).padStart(3, '0')}`;
const archive = l => `https://sok.riksarkivet.se/bildvisning/${imageId(l)}`, ftp = l => `https://fromthepage.com/riksarkivet/i-demokratins-namn/${D.l_work[C.l_work[l]]}/display/${C.l_page[l]}`;
const lat = p => C.p_lat[p] / 1e5, lon = p => (C.p_lon[p] - 18000000) / 1e5, prec = p => PREC[C.p_prec[p]], place = l => D.l_place[C.l_place[l]] || 'Place not stated', county = l => { const c = D.l_county[C.l_county[l]]; return ABROAD[c] || c; };
/* where only the parish or the town is known: its borders, fetched the first time they are needed */
const areaOf = p => D.p_area[C.p_area[p]], inTown = p => TOWNS.has(areaOf(p)); let AREAS = null, shape = null, sheet = null;
const areas = () => AREAS || (AREAS = fetch('areas.v1.json').then(r => { if (!r.ok) throw new Error('areas'); return r.json(); }).catch(() => { AREAS = null; return {}; }));
const areaText = p => { const k = prec(p), w = inTown(p) ? 'town' : 'parish'; return k === 'list' ? `Probably in the ${w} outlined on the map, where she signed. She wrote no address` : `Somewhere in the ${w} outlined on the map. ${k === 'place' ? 'She wrote only its name' : 'We could not find the rest of the address'}`; };
async function outline(p) {
  if (shape) { shape.remove(); shape = null; } sheet = p; if (p < 0 || !areaOf(p)) return; const a = (await areas())[areaOf(p)]; if (!a || sheet !== p) return;
  shape = L.polygon(a[3].map(r => [r]), { color: dark() ? '#fff' : '#171716', weight: 2, dashArray: '6 5', fillColor: dark() ? '#e0a1ad' : '#a11833', fillOpacity: .1, interactive: false }).addTo(map); return a;
}
function name(i) {
  const f = D.first_name[C.first_name[i]], l = D.last_name[C.last_name[i]], a = C.first_name_flag[i], b = C.last_name_flag[i];
  if (!f && !l) return C.crossed[i] ? 'Crossed out' : 'Name cannot be read';
  return [f || (a === 8 ? '[…]' : ''), l || (b === 8 ? '[…]' : '')].filter(Boolean).join(' ');
}
const byAI = f => f > 2 && f < 7, isAI = i => byAI(C.first_name_flag[i]) || byAI(C.last_name_flag[i]), unsure = i => [2, 10].includes(C.first_name_flag[i]) || [2, 10].includes(C.last_name_flag[i]);
function hl(text, words) {      /* underline what was searched for */
  if (!words.length) return esc(text);
  return text.split(/([^\p{L}\p{N}]+)/u).map((w, k) => { if (k % 2 || !w) return esc(w); const f = fold(w), s = sound(w); return words.some(t => t.f.split(' ').some((x, j) => f === x || (!state.exact && !/^\d+$/.test(x) && (f.startsWith(x) || (t.s.split(' ')[j] || '').length > 2 && s.startsWith(t.s.split(' ')[j]))))) ? `<mark>${esc(w)}</mark>` : esc(w); }).join('');
}
/* the parish where she lived, when her own address was found and the name of the list does not already say it */
function parishOf(i) { const p = C.point[i], a = D.p_parish[C.p_parish[p]], k = prec(p); return a && !inTown(p) && k !== 'list' && k !== 'none' && !fold(a).includes(fold(place(C.list[i])).split(' ')[0].slice(0, 6)) && !fold(a).includes(fold(D.address[C.address[i]]).slice(0, 6)) ? `, <br>in ${esc(a)} (parish)` : ''; }
function item(i, W) {
  const l = C.list[i], t = D.title[C.title[i]], o = D.occupation[C.occupation[i]], a = D.address[C.address[i]], q = W.q;
  const li = document.createElement('li'); li.dataset.i = i;
  li.innerHTML = `<button class="row" type="button" aria-expanded="false"><span class="nm">${hl(name(i), [...q, ...W.first, ...W.last])}${isAI(i) ? `<span class="tag">${byAI(C.first_name_flag[i]) ? byAI(C.last_name_flag[i]) ? '' : 'first name ' : 'last name '}read by AI</span>` : unsure(i) ? '<span class="tag">uncertain</span>' : ''}${t || MARST[C.marst[i]] ? `<br><small>${[t && hl(t, [...q, ...W.occ]) + (gloss(t) ? ` (${gloss(t)})` : ''), MARST[C.marst[i]]?.toLowerCase(), C.born[i] && `born ${C.born[i]}`].filter(Boolean).join(' · ')}</small>` : ''}</span><span>${o || inEnglish(i) ? `${[o && hl(o, [...q, ...W.occ]), inEnglish(i) && `<small>${o ? `(${hl(inEnglish(i), [...q, ...W.occ])})` : hl(inEnglish(i), [...q, ...W.occ])}</small>`].filter(Boolean).join(' ')}, <br>` : ''}<span class="sub">${a ? hl(a, [...q, ...W.addr]) : 'No address'}${parishOf(i)}</span></span><span class="pl">${hl(place(l), [...q, ...W.place])}<br><span class="sub">${hl(county(l), q)}</span></span></button>`;
  return li;
}
/* the HISCO title, shortened */
const EVERYDAY = { 'Hand and Machine Sewer': 'seamstress', 'Presser (Hand or Machine)': 'ironer', 'Charworker': 'cleaner', 'Working Proprietor (Retail Trade)': 'shopkeeper', 'Personal Maid, Valet': 'maid', 'House Servant': 'housemaid', 'Retail Trade Salesperson': 'shop assistant', 'General Farmer': 'farmer', 'Professional Midwife': 'midwife', 'Professional Nurse': 'nurse', 'Launderer': 'laundress', 'Small Subsistence Farmer (Husbandman)': 'crofter', 'Dairy Product Processor': 'dairy worker', 'First-Level Education Teacher': 'elementary school teacher', 'Telephone Switchboard Operator': 'telephone operator' };
const english = i => { const h = (D.hisco[C.hisco[i]] || '').replace(/, (General|Level and Subject Unknown|Specialisation Unknown|Subject Unknown|No Further Information)$/i, ''); return EVERYDAY[h] || (/^(Not an occupation|Unclear)/i.test(h) ? '' : h.replace(/ \([^)]*\)$/, '').toLowerCase()); }, inEnglish = i => PLAIN[fold(D.occupation[C.occupation[i]])] || english(i) || gloss(D.occupation[C.occupation[i]]);
const KIN = { dotter: 'daughter', dotern: 'daughter', doter: 'daughter', hustru: 'wife', enka: 'widow', anka: 'widow', fru: 'wife' }, BASE = { hemmansag: 'farm owner', hemmanseg: 'farm owner', hemansag: 'farm owner', agar: 'farm owner', bond: 'farmer', lantbruk: 'farmer', landtbruk: 'farmer', jordbruk: 'farmer', torpar: 'crofter', arb: 'worker', stat: 'farm labourer', abo: 'tenant farmer', arrend: 'tenant farmer', jordag: 'landowner', smed: 'blacksmith', fiskar: 'fisherman', skomakar: 'shoemaker', snickar: 'carpenter', banvakt: 'railway guard', soldat: 'soldier', larar: 'teacher', skollarar: 'teacher', folkskollarar: 'teacher', prast: 'clergyman', murar: 'bricklayer', skraddar: 'tailor', sjoman: 'sailor' };
const PLAIN = { husmoder: 'housewife', husmor: 'housewife', lanthusmor: 'farm housewife', landthusmor: 'farm housewife', hemmadotter: 'daughter living at home', jungfru: 'maid or unmarried woman', piga: 'maid', tjanarinna: 'maid', friherrinna: 'baroness', grevinna: 'countess', grefvinna: 'countess', doktorinna: 'doctor’s wife', professorska: 'professor’s wife', prostinna: 'dean’s wife', majorska: 'major’s wife', kaptenska: 'captain’s wife', borgmastarinna: 'mayor’s wife' };
function gloss(text) { const f = fold(text), m = /^(.+?) ?(dotter|dotern|doter|hustru|enka|anka|fru)(?:n|en)?$/.exec(f); if (PLAIN[f]) return PLAIN[f]; if (!m || /^(ank|enk|jung|hus$)/.test(m[1])) return ''; const b = Object.keys(BASE).filter(k => m[1].startsWith(k)).sort((x, y) => y.length - x.length)[0]; return b ? `${BASE[b]}’s ${KIN[m[2]]}` : ''; }
const words = () => Object.fromEntries(['q', 'first', 'last', 'occ', 'addr', 'place'].map(f => [f, tokens(state[f] || '')]));
function more() { const W = words(), fr = document.createDocumentFragment(), end = Math.min(found.length, shown + PAGE); for (; shown < end; shown++) fr.append(item(found[shown], W)); $('#rows').append(fr); $('#next').hidden = shown >= found.length; $('#next').textContent = `Show more (${N(found.length - shown)} left)`; }
function render() {
  $('#rows').textContent = ''; shown = 0; openRow = -1; more(); const any = asked(), box = $('#chips'); box.textContent = '';
  const W = words();
  $('#count').textContent = found.length ? (any || $('#inmap').checked ? women(found.length) : 'Where the women lived. Select a circle to see who they were.') : 'No one found';
  if (listOnly >= 0) chip(`List from ${place(listOnly)}, ${women(C.l_count[listOnly])}`, () => { listOnly = -1; $('#sort').value = 'best'; }); if (only) chip(`On the map: ${onlyName}`, () => { only = null; }); for (const f of FIELDS) if (state[f]) { const el = form.elements[f]; chip(`${LABEL[f]}: ${el.tagName === 'SELECT' ? el.selectedOptions[0].text : state[f]}`, () => { el.value = ''; read(); }); }
  if (state.exact) chip('Exact spelling only', () => { form.elements.exact.checked = false; read(); }); box.hidden = !box.children.length;
  const pv = Object.values(W).flat().filter(t => PROV[t.f]).map(t => `${t.raw} is searched as ${PROV[t.f].split('|').map(x => x.replace(/ län$/, '')).join(', ').replace(/, ([^,]*)$/, ' and $1')} ${PROV[t.f].includes('|') ? 'counties' : 'county'}`), pn = {}; for (const i of found) { const k = PGROUP[areaOf(C.point[i]) && prec(C.point[i]) !== 'list' ? 'parish' : prec(C.point[i])]; pn[k] = (pn[k] || 0) + 1; }
  $('#exactly').hidden = !loose || !found.length; $('#csv').hidden = $('#sort').parentNode.hidden = !found.length;
  $('#note').textContent = !any || !found.length ? '' : [loose ? 'Similar spellings and longer words with the same beginning are included' : '', ...pv, `On the map: ${[...new Set(Object.values(PGROUP))].filter(k => pn[k]).map(k => `${N(pn[k])} ${k}`).join(', ')}`, state.marst ? '' : `By title: ${(m => [[2, 'married'], [1, 'single'], [4, 'widowed'], [3, 'separated'], [9, 'not stated']].filter(([k]) => m[k]).map(([k, w]) => `${N(m[k])} ${w}`).join(', '))(found.reduce((m, i) => { m[C.marst[i]] = (m[C.marst[i]] || 0) + 1; return m; }, {}))}`].filter(Boolean).map(x => `${x}.`).join(' '); $('#note').hidden = !$('#note').textContent;
  if (!found.length && $('.panes').dataset.view === 'map') view('list');
  if (!found.length) $('#rows').innerHTML = `<li class="none"><p>Nobody matches this search.</p><p>Try only a last name, or the first letters of it. Many women wrote an initial or their husband’s name, and the spelling varies.${state.exact ? ' Clear “Exact spelling only” too.' : ''}</p></li>`;
  if (!found.length) for (const [k, t] of miss.entries()) if (t.n) { const b = document.createElement('button'); b.type = 'button'; b.className = 'plain'; b.textContent = `Leave out “${t.raw}”: ${women(t.n)}`; b.onclick = () => { $('#q').value = tokens(state.q).filter((_, j) => j !== k).map(x => (/\s/.test(x.raw) ? `"${x.raw}"` : x.raw)).join(' '); submit(); }; const p = document.createElement('p'); p.append(b); $('#rows .none p').after(p); }
  $('#heads').hidden = !found.length;
  $('#csv').disabled = !found.length;
}
function chip(text, off) { const b = document.createElement('button'); b.type = 'button'; b.textContent = `${text}  ×`; b.setAttribute('aria-label', `Remove: ${text}`); b.onclick = () => { off(); save(); run(); fit(); }; $('#chips').append(b); }
function card(i) {
  const l = C.list[i], p = C.point[i], pr = prec(p), par = D.p_parish[C.p_parish[p]], R = [], add = (k, v) => v && R.push(`<dt>${k}</dt><dd>${v}</dd>`), fl = (col, label) => { const f = C[col][i]; return f && f !== 9 && f !== 11 ? `${label}: ${FLAG[f]}` : ''; };
  add('Title', [esc(D.title[C.title[i]]), gloss(D.title[C.title[i]]) && `<span class="sub">(${gloss(D.title[C.title[i]])})</span>`].filter(Boolean).join(' ')); add('Occupation', [esc(D.occupation[C.occupation[i]]), D.hisco[C.hisco[i]] ? `<span class="sub">${esc(D.hisco[C.hisco[i]])} (HISCO)</span>` : ''].filter(Boolean).join(' · ')); add('Marital status', MARST[C.marst[i]] ? `${MARST[C.marst[i]]} <span class="sub">(from what she wrote)</span>` : ''); add('Born', C.born[i] || ''); add('Age', C.age[i] || '');
  add('Address', esc(D.address[C.address[i]])); add('List', `${esc(place(l))}, ${esc(county(l))}, line ${C.line[i]} of the list`); if (par) add('Parish in 1914', inTown(p) ? 'not known, since the town had several' : esc(par)); add('Country', esc(D.p_country[C.p_country[p]]));
  if (areaOf(p)) add('Where she lived', `${areaText(p)}.`); add('Coordinates', pr === 'none' ? 'The address could not be located' : areaOf(p) ? `${lat(p).toFixed(5)}, ${lon(p).toFixed(5)} <span class="sub">(a best guess within the area; source: ${esc(D.p_source[C.p_source[p]])})</span>` : `${lat(p).toFixed(5)}, ${lon(p).toFixed(5)} <span class="sub">(${PTEXT[pr]}; source: ${esc(D.p_source[C.p_source[p]])})</span>`);
  const ct = D.contribution[C.contribution[i]]; if (+ct > 0) add('Gave to the campaign', +ct < 1 ? `${Math.round(ct * 100)} öre` : `${esc(ct)} ${+ct === 1 ? 'krona' : 'kronor'}`);
  const fs = [fl('first_name_flag', 'First name'), fl('last_name_flag', 'Last name'), fl('title_flag', 'Title'), fl('occupation_flag', 'Occupation'), fl('address_flag', 'Address')].filter(Boolean); add('Text read by', C.added[i] ? `AI, the whole line${fs.length ? `. ${fs.join('. ')}` : ''}` : fs.length ? fs.join('. ') : 'volunteers'); add('Identifier', entryId(i));
  const d = document.createElement('div'); d.className = 'card';
  d.innerHTML = `<div class="links"><a class="btn main" href="${archive(l)}" target="_blank" rel="noopener">See the list at the National Archives</a><a class="btn" href="${ftp(l)}" target="_blank" rel="noopener">Transcription on FromThePage</a></div><dl>${R.join('')}</dl><div class="links" style="margin:12px 0 0"><button class="plain" data-do="list" type="button">All ${women(C.l_count[l])} on this list</button>${SAME[pr] && same(p).n > 1 ? `<button class="plain" data-do="same" type="button">All ${women(same(p).n)} ${SAME[pr]}</button>` : ''}${pr === 'none' ? '' : '<button class="plain" data-do="map" type="button">Show on the map</button>'}<button class="plain" data-do="copy" type="button">Copy link</button><button class="plain" data-do="cite" type="button">Copy reference</button></div>`;
  return d;
}
function toggle(li, on) {
  const b = li.querySelector('.row'), open = on ?? b.getAttribute('aria-expanded') !== 'true', i = +li.dataset.i; b.setAttribute('aria-expanded', open); li.querySelector('.card')?.remove();
  if (open) { li.append(card(i)); openRow = i; save(entryId(i)); if (map && prec(C.point[i]) !== 'none') spot(C.point[i]); } else if (openRow === i) { openRow = -1; save(); spot(-1); }
}

/* ---------- map ---------- */
let map, layer, sel = -1, cells = [];
const dark = () => document.documentElement.dataset.theme === 'dark';
function initMap() {
  map = L.map('map', { minZoom: 4, maxZoom: 18, zoomSnap: .5, worldCopyJump: false, scrollWheelZoom: false, wheelPxPerZoomLevel: 45 }).fitBounds([[55.3, 11], [68.6, 24]]);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map); map.attributionControl.setPrefix(''); map.on('mousedown', () => map.scrollWheelZoom.enable()); map.getContainer().addEventListener('mouseleave', () => map.scrollWheelZoom.disable());
  const Dots = L.Layer.extend({
    onAdd(m) { this.c = L.DomUtil.create('canvas', 'leaflet-zoom-hide'); m.getPanes().overlayPane.append(this.c); m.on('moveend resize zoomend', this.redraw, this); this.redraw(); },
    redraw() {
      const s = map.getSize(), r = devicePixelRatio || 1, c = this.c, z = map.getZoom(), tl = map.containerPointToLayerPoint([0, 0]); L.DomUtil.setPosition(c, tl); c.width = s.x * r; c.height = s.y * r; c.style.width = `${s.x}px`; c.style.height = `${s.y}px`;
      const g = c.getContext('2d'); g.scale(r, r); const n = this.n || new Uint32Array(0), org = map.getPixelOrigin().add(tl), size = 256 * 2 ** z, step = z >= 14 ? 1 : 9, bins = new Map();
      for (let p = 0; p < n.length; p++) { if (!n[p] || !C.p_prec[p]) continue; const la = lat(p) * Math.PI / 180, x = (lon(p) + 180) / 360 * size - org.x, y = (1 - Math.asinh(Math.tan(la)) / Math.PI) / 2 * size - org.y; if (x < -40 || y < -40 || x > s.x + 40 || y > s.y + 40) continue; const k = Math.round(x / step) * 1e5 + Math.round(y / step), b = bins.get(k); if (b) { if (n[p] > b.m) { b.x = x; b.y = y; b.m = n[p]; } b.n += n[p]; b.p.push(p); } else bins.set(k, { x, y, m: n[p], n: n[p], p: [p] }); }
      cells = [...bins.values()]; let mx = 1; for (const b of cells) if (b.n > mx) mx = b.n; /* a circle that stands for several points is drawn at the one with the most women */ const top = Math.min(26, 5 + 2.2 * Math.log2(mx)); for (const b of cells) b.r = Math.max(2.4, top * Math.sqrt(b.n / mx)); cells.sort((a, b) => b.r - a.r);
      const col = dark() ? '224,161,173' : '161,24,51'; g.lineWidth = .8; for (const b of cells) { g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fillStyle = `rgba(${col},${b.r > 6 ? .38 : .62})`; g.fill(); g.strokeStyle = `rgba(${col},.95)`; g.stroke(); }
      if (only && sel < 0) for (const b of cells) if (b.p.some(p => only.has(p))) { g.beginPath(); g.arc(b.x, b.y, b.r + 4, 0, 7); g.lineWidth = 3; g.strokeStyle = dark() ? '#fff' : '#171716'; g.stroke(); }
      if (sel >= 0 && !areaOf(sel)) { const q = map.latLngToContainerPoint([lat(sel), lon(sel)]); g.beginPath(); g.arc(q.x, q.y, 11, 0, 7); g.lineWidth = 3; g.strokeStyle = dark() ? '#fff' : '#171716'; g.stroke(); }
    }
  });
  layer = new Dots().addTo(map); const tip = document.createElement('div'); tip.className = 'maptip'; tip.hidden = true; map.getContainer().append(tip);
  const reach = matchMedia('(pointer: coarse)').matches ? 16 : 5, at = q => { let best = null, bd = 1e9; for (const b of cells) { const d = Math.hypot(b.x - q.x, b.y - q.y) - b.r; if (d < reach && (d < bd && !(best && best.r < b.r && bd < 0))) { best = b; bd = d; } } return best; };
  map.on('mousemove', e => { const b = at(e.containerPoint); tip.hidden = !b; map.getContainer().style.cursor = b ? 'pointer' : ''; if (b) { tip.textContent = women(b.n); tip.style.left = `${b.x}px`; tip.style.top = `${b.y - b.r}px`; } }); map.on('mouseout movestart', () => { tip.hidden = true; });
  map.on('click', e => { const b = at(e.containerPoint); if (b) popup(b); });
  map.on('moveend', () => { if ($('#inmap').checked && !quiet) run(); });
}
/* the women whose point is the very same, for a house, a farm, a village or a town */
const SAME = { house: 'at this house', place: 'at this farm, village or town', town: 'placed in this town' };
let SAMEP = -1, SAMEV = null;
function same(p) { if (SAMEP === p) return SAMEV; const set = new Set(); for (let k = 0; k < C.p_lat.length; k++) if (C.p_lat[k] === C.p_lat[p] && C.p_lon[k] === C.p_lon[p] && SAME[prec(k)]) set.add(k); let n = 0; for (let i = 0; i < ROWS; i++) if (set.has(C.point[i])) n++; SAMEP = p; SAMEV = { set, n }; return SAMEV; }
/* what to call a circle: the address or street, if it is one point, and else the place that most of its lists come from */
function around(set, one) {
  const top = m => [...m].sort((a, b) => b[1] - a[1])[0], up = (m, k) => m.set(k, (m.get(k) || 0) + 1), pl = new Map(), ad = new Map(), st = new Map(), pr = new Map(), pts = [...set], same = one || pts.every(p => C.p_lat[p] === C.p_lat[pts[0]] && C.p_lon[p] === C.p_lon[pts[0]]); let all = 0;
  for (const i of one ? C.point.keys() : matched) { const p = C.point[i]; if (!set.has(p)) continue; const a = D.address[C.address[i]]; all++; up(pl, C.l_place[C.list[i]]); up(pr, prec(p)); if (a) { up(ad, a.replace(/[\s.,]+$/, '')); const s = a.replace(/[^\p{L} ]+/gu, ' ').trim().split(' ')[0]; if (s.length > 4) up(st, s); } }
  const [k, m] = top(pl), town = D.l_place[k] || 'an unnamed place', kind = top(pr)[0], [a] = top(ad) || [''], [s, sn] = top(st) || ['', 0], add = x => (x && !fold(town).includes(fold(x)) && !fold(x).includes(fold(town)) ? `${x}, ${town}` : fold(x).includes(fold(town)) ? x : town);
  if (same) return [kind === 'list' ? town : kind === 'street' ? add(s) : add(a), { house: 'The point stands at the house number.', street: 'The street is known, but not the house.', place: areaOf(pts[0]) ? 'The point shows the farm, village or town. Those who wrote only the name of the parish or town may have lived anywhere in it.' : 'The point shows the farm, village or town.', town: 'Only the town or parish is known. They may have lived anywhere in it.', parish: 'Only the parish is known. They may have lived anywhere in it.', list: 'No address was written, so the point shows the place of the list.' }[kind]];
  const near = map.getZoom() >= 14 && ['house', 'street'].includes(kind) && sn > all * .3; return [`${near || m < all * .6 ? 'Around ' : ''}${near ? add(s) : town}`, ''];
}
const apart = b => b.p.some(p => C.p_lat[p] !== C.p_lat[b.p[0]] || C.p_lon[p] !== C.p_lon[b.p[0]]);
function popup(b) {
  const set = new Set(b.p), rows = []; for (const i of matched) if (set.has(C.point[i])) { rows.push(i); if (rows.length > 5) break; }
  const el = document.createElement('div'), [where, sure] = around(set); el.innerHTML = `<p><strong>${esc(where)}</strong><br>${women(b.n)}${sure ? `<br><span class="sub">${sure}</span>` : apart(b) ? '<br><span class="sub">Several addresses close together. Zoom in to see each one.</span>' : ''}</p><p>${rows.slice(0, 5).map(i => `<button class="plain" type="button" data-i="${i}">${esc(name(i))}</button>`).join('<br>')}${b.n > 5 ? '<br>…' : ''}</p><p><button class="plain" type="button">${b.n === 1 ? 'Show her' : 'List them'}</button>${map.getZoom() < 16 && b.p.length > 1 ? ' · <button class="plain" type="button">Zoom in</button>' : ''}</p>`;
  const [a, z] = el.querySelectorAll('button:not([data-i])'); el.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => { a.onclick(); if (found.length > 1) open(+b.dataset.i); }; }); a.onclick = () => { const here = map.containerPointToLatLng([b.x, b.y]), wide = $('main').classList.contains('start'); only = set; onlyName = where; map.closePopup(); view('list'); run(); save(); if (wide && map.getSize().x) { quiet = true; map.setView(here, map.getZoom(), { animate: false }); quiet = false; } $('#results').focus({ preventScroll: true }); $('.status').scrollIntoView({ block: innerWidth <= 820 ? 'start' : 'nearest' }); if (found.length === 1) toggle($('#rows li'), true); };
  if (z) z.onclick = () => { map.closePopup(); map.fitBounds(L.latLngBounds(b.p.map(p => [lat(p), lon(p)])).pad(.2), { maxZoom: 17 }); };
  L.popup({ maxWidth: 260 }).setLatLng(map.containerPointToLatLng([b.x, b.y])).setContent(el).openOn(map);
}
function label(i) { const p = C.point[i], a = D.address[C.address[i]], el = document.createElement('div'); el.innerHTML = `<p><strong>${esc(name(i))}</strong></p><p>${a ? `${esc(a)}<br>` : ''}<span class="sub">${areaOf(p) ? `${areaText(p)}. The circle is a best guess.` : `The point shows ${esc(PTEXT[prec(p)])}, on a map of today.`}</span></p>`; L.popup({ maxWidth: 250, offset: [0, -8], autoPan: false }).setLatLng([lat(p), lon(p)]).setContent(el).openOn(map); }
function open(i) { const at = found.indexOf(i); while (at >= shown) more(); const li = $(`#rows>li[data-i="${i}"]`); if (li) { toggle(li, true); li.scrollIntoView({ block: 'center' }); } }
let quiet = false;
function draw() { if (!layer) return; const n = new Uint32Array(C.p_lat.length); for (const i of matched) n[C.point[i]]++; layer.n = n; layer.redraw(); }
function clip() { const b = map.getBounds(), ok = new Uint8Array(C.p_lat.length); for (let p = 0; p < ok.length; p++) ok[p] = C.p_prec[p] && b.contains([lat(p), lon(p)]) ? 1 : 0; found = found.filter(i => ok[C.point[i]]); }
function fit() {
  if (!map || $('#inmap').checked) return;
  if (!found.length || $('main').classList.contains('start')) { quiet = true; map.fitBounds([[55.25, 11], [68.6, 24.2]], { animate: false }); quiet = false; return; }      /* all of Sweden */
  let s = 90, w = 180, n = -90, e = -180, any = false; const la = [], lo = [];
  for (const i of found) { const p = C.point[i]; if (!C.p_prec[p]) continue; const a = lat(p), o = lon(p); if (C.p_country[p]) continue; la.push(a); lo.push(o); any = true; } if (!any) { for (const i of found) { const p = C.point[i]; if (C.p_prec[p]) { la.push(lat(p)); lo.push(lon(p)); } } if (!la.length) return; }
  const cut = a => { a.sort((x, y) => x - y); const k = a.length > 5000 ? Math.floor(a.length * .004) : Math.floor(a.length * .03); return [a[k], a[a.length - 1 - k]]; }; [s, n] = cut(la); [w, e] = cut(lo);
  quiet = true; map.fitBounds([[s, w], [n, e]], { padding: [26, 26], maxZoom: 13, animate: false }); quiet = false;
}
function spot(p) { sel = p; if (!layer) return; outline(p); if (p >= 0 && !map.getBounds().pad(-.05).contains([lat(p), lon(p)])) { quiet = true; map.panTo([lat(p), lon(p)], { animate: false }); quiet = false; } layer.redraw(); }
function view(v) { $('.panes').dataset.view = v; $$('.tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v)); if (v === 'map' && map) { map.invalidateSize(); if (openRow < 0) fit(); layer.redraw(); } }

$('#back').onclick = () => { view('list'); const li = openRow >= 0 && $(`#rows>li[data-i="${openRow}"]`); (li || $('.status')).scrollIntoView({ block: 'start' }); };

/* ---------- form, address of the page, download ---------- */
const form = $('#form');
function read() { state = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]).filter(([, v]) => v)); }
let still = true, last = '';
const stateKey = () => `${location.search}|${history.state?.name || ''}`;
function save(id) {
  const u = new URLSearchParams(state); if (listOnly >= 0) u.set('list', imageId(listOnly)); if (id) u.set('id', id); const q = u.toString() ? `?${u}` : '', st = only ? { v: VERSION, name: onlyName, only: [...only] } : null;
  if (still) history.replaceState(st, '', q || location.pathname); else if (`${q}|${only ? onlyName : ''}` !== stateKey()) history.pushState(st, '', q || location.pathname); last = stateKey();
}
/* the page as its address says: when it is opened, and after Back or Forward */
function enter(first) {
  still = true; const typed = first ? $('#q').value : ''; if (!first) { form.reset(); map?.closePopup(); $('#inmap').checked = false; $('#sort').value = 'best'; view('list'); }
  const id = restore(), h = history.state; if (typed) $('#q').value = typed; only = h?.only && h.v === VERSION ? new Set(h.only) : null; onlyName = only ? h.name : ''; if (listOnly >= 0) $('#sort').value = 'list'; read(); run(); fit(); last = stateKey();
  if (id) { const at = found.findIndex(i => entryId(i) === id); while (at >= shown) more(); const li = [...$$('#rows>li')].find(x => x.dataset.i && entryId(+x.dataset.i) === id); if (li) { toggle(li, true); li.scrollIntoView({ block: 'center' }); } }
  still = false;
}
addEventListener('popstate', () => { if (still || (location.hash && location.search === last.split('|')[0])) return; if (stateKey() !== last) enter(); else if (innerWidth <= 820 && $('.panes').dataset.view === 'map') $('#back').onclick(); });
function restore() {
  const u = new URLSearchParams(location.search); for (const [k, v] of u) { const el = form.elements[k]; if (!el) continue; if (el.type === 'checkbox') el.checked = v === '1'; else el.value = v; }
  const id = u.get('id') || '', ls = u.get('list') || id.slice(0, 14); listOnly = -1; if (ls && !(id && (u.get('q') || FIELDS.some(f => u.get(f))))) for (let l = 0; l < C.l_img.length; l++) if (imageId(l) === ls) { listOnly = l; break; } if (FIELDS.some(f => u.get(f)) || u.get('exact')) $('#more').open = true; return id;
}
function submit() { only = null; map?.closePopup(); if (listOnly >= 0) $('#sort').value = 'best'; listOnly = -1; read(); const id = /^\d{8}_\d{5}(-\d{3})?$/.exec(state.q || ''); if (id) { location.search = `?${id[1] ? 'id' : 'list'}=${id[0]}`; return; } save(); run(); fit(); }
form.addEventListener('submit', e => { e.preventDefault(); submit(); document.activeElement.blur?.(); });
form.addEventListener('change', e => { if (e.target.matches('select,[type=checkbox]')) submit(); });
let timer; form.addEventListener('input', e => { if (!e.target.matches('[type=text],[type=search]')) return; clearTimeout(timer); timer = setTimeout(() => { if (K) submit(); }, 280); });
$$('.examples button').forEach(b => { b.onclick = () => { form.reset(); $('#q').value = b.dataset.q; submit(); }; });
$('#clear').onclick = () => { form.reset(); $('#inmap').checked = false; submit(); }; $('#again').onclick = $('h1 a').onclick = e => { e.preventDefault(); form.reset(); $('#more').open = false; $('#inmap').checked = false; $('#sort').value = 'best'; submit(); scrollTo(0, 0); }; $('#next').onclick = more; $('#exactly').onclick = () => { form.elements.exact.checked = true; submit(); }; $('#sort').onchange = () => { order(); render(); };
$('#inmap').onchange = () => { only = null; save(); run(); }; $$('.tabs button').forEach(b => { b.onclick = () => view(b.dataset.view); });
$('#rows').addEventListener('click', async e => {
  const li = e.target.closest('#rows>li'); if (!li || li.className === 'none') return; if (e.target.closest('.row')) { toggle(li); return; } const act = e.target.closest('[data-do]'); if (!act) return; const i = +li.dataset.i;
  if (act.dataset.do === 'list') { form.reset(); read(); only = null; listOnly = C.list[i]; $('#sort').value = 'list'; save(); run(); fit(); const again = $(`#rows>li[data-i="${i}"]`); $('.status').scrollIntoView({ block: 'start' }); if (again) again.querySelector('.row').focus({ preventScroll: true }); }
  if (act.dataset.do === 'same') { const p = C.point[i]; form.reset(); read(); listOnly = -1; only = same(p).set; onlyName = around(only, true)[0]; view('list'); save(); run(); map.setView([lat(p), lon(p)], prec(p) === 'house' ? 16 : 13, { animate: false }); $('.status').scrollIntoView({ block: 'start' }); }
  if (act.dataset.do === 'map') { view('map'); if (innerWidth <= 820) history.pushState(history.state, '', location.href); if (innerWidth <= 820) $('.mapwrap').scrollIntoView({ block: 'start' }); map.setView([lat(C.point[i]), lon(C.point[i])], { house: 16, street: 15 }[prec(C.point[i])] || 12, { animate: false }); spot(C.point[i]); label(i); if (areaOf(C.point[i])) { const p = C.point[i]; await areas(); await new Promise(r => setTimeout(r)); if (sel === p && shape) { quiet = true; map.fitBounds(shape.getBounds(), { padding: [20, 20], maxZoom: 14, animate: false }); quiet = false; } } }
  if (act.dataset.do === 'copy' || act.dataset.do === 'cite') {
    const link = `${location.origin}${location.pathname}?id=${entryId(i)}`, l = C.list[i], was = act.dataset.do === 'copy' ? 'Link' : 'Reference', text = act.dataset.do === 'copy' ? link : `${name(i)}, ${place(l)}, ${county(l)}, line ${C.line[i]}, list ${imageId(l)} of the women’s suffrage petition 1913–14, National Archives of Sweden (${archive(l)}). In M. Bounadi and M. Folkestad (2026), Swedish Women’s Suffrage Petitioners, 1913–14, version ${VERSION}, ${link}`;
    let done = true; try { await navigator.clipboard.writeText(text); } catch (err) { done = false; }
    li.querySelector('.copied')?.remove(); const box = document.createElement('div'); box.className = 'copied'; box.innerHTML = `<p role="status">${done ? 'Copied:' : 'Select and copy:'}</p><textarea class="copy" readonly></textarea>`; const t = box.querySelector('textarea'); t.value = text; t.setAttribute('aria-label', was); act.closest('.links').after(box); t.style.height = `${t.scrollHeight + 2}px`; if (!done) t.select();
  }
});
$('#csv').onclick = () => {
  const q = v => /[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v, out = ['entry_id,first_name,last_name,title,marital_status,birth_year,occupation,occupation_hisco,address,place_of_list,county,parish_1914,country,latitude,longitude,precision,area_code,first_name_flag,last_name_flag,riksarkivet_url,fromthepage_url'];
  for (const i of found) { const l = C.list[i], p = C.point[i], no = !C.p_prec[p]; out.push([entryId(i), D.first_name[C.first_name[i]], D.last_name[C.last_name[i]], D.title[C.title[i]], MARST[C.marst[i]] || '', C.born[i] || '', D.occupation[C.occupation[i]], D.hisco[C.hisco[i]], D.address[C.address[i]], D.l_place[C.l_place[l]], county(l), D.p_parish[C.p_parish[p]], D.p_country[C.p_country[p]] || (no ? '' : 'Sweden'), no ? '' : lat(p), no ? '' : lon(p), prec(p), areaOf(p), C.first_name_flag[i], C.last_name_flag[i], archive(l), ftp(l)].map(q).join(',')); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff', out.join('\n')], { type: 'text/csv' })); a.download = 'suffrage-petition-1913.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('.theme').onclick = () => { const t = dark() ? 'light' : 'dark'; document.documentElement.dataset.theme = t; try { localStorage.setItem('monir-theme-preference', t); } catch (e) { /* storage unavailable */ } layer?.redraw(); };

(async () => {
  try {
    await load(); keys(); D.l_county.filter(c => c && !ABROAD[c]).sort(new Intl.Collator('sv').compare).forEach(c => form.elements.county.add(new Option(c, c))); Object.keys(ABROAD).filter(c => D.l_county.includes(c)).forEach(c => form.elements.county.add(new Option(`${ABROAD[c]} (lists from abroad)`, c)));
    $('#load').hidden = true; if (window.L) initMap(); enter(true);
  } catch (e) { console.error(e); $('#load').hidden = true; $('#count').textContent = 'The petition could not be loaded. Reload the page, or update your browser.'; }
})();
})();
