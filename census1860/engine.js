/* The search. It runs in the reader's own browser: the site only hands out locked files (web/lock.mjs), and each is opened with the name that is searched for. */
import { low, norm as norm_, lev, KIN, US } from './rules.js?v=7dc88335';
const norm = s => norm_(s) || low(s).replace(/[^a-zåäö]/g, '');      /* a lone H is an initial, though the spelling rules drop a silent h */
export const CAP = 100, PAGE = 25, HOUSE = 60;
const TE = new TextEncoder, SALT = TE.encode('folkrakningen 1860'), ROUNDS = 300000;
let BASE = 'https://monirbounadi.github.io/census1860-search/', get = f => fetch(BASE + f);
export const use = o => { if (o.base) BASE = o.base; if (o.get) get = o.get; };
export const count = { files: 0, bytes: 0 };

/* files and locked pieces */
const FILES = new Map;
const bytes = f => {
  let p = FILES.get(f); if (p) return p;
  p = get(f).then(async r => { if (r.status === 404) return null; if (!r.ok) throw new Error('The site did not answer.'); const b = new Uint8Array(await r.arrayBuffer()); count.files++; count.bytes += b.length; return b; });
  p.catch(() => FILES.delete(f)); FILES.set(f, p); if (FILES.size > 60) FILES.delete(FILES.keys().next().value); return p;
};
async function piece(file, key, tag) {      /* one locked piece out of a file, or null when it is not there */
  const b = await bytes(file); if (!b) return null;
  const v = new DataView(b.buffer, b.byteOffset), n = v.getUint32(0, true), t = new DataView(tag.buffer, tag.byteOffset), a = t.getUint32(0), c = t.getUint32(4); let lo = 0, hi = n - 1;
  while (lo <= hi) {
    const m = lo + hi >> 1, p = 4 + 16 * m, x = v.getUint32(p), y = v.getUint32(p + 4);
    if (x === a && y === c) {
      const o = v.getUint32(p + 8, true), l = v.getUint32(p + 12, true), k = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['decrypt']), z = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(o, o + 12) }, k, b.subarray(o + 12, o + l));
      return JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    }
    if (x < a || x === a && y < c) lo = m + 1; else hi = m - 1;
  }
  return null;
}
const NAMES = new Map;
function named(s) {      /* the piece of the register that is locked with this name */
  let p = NAMES.get(s); if (p) return p;
  p = (async () => {
    const k = await crypto.subtle.importKey('raw', TE.encode(s), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: SALT, iterations: ROUNDS }, k, 192)), tag = b.slice(16, 24);
    const f = (tag[0] << 4 | tag[1] >> 4).toString(16).padStart(3, '0'), o = await piece(`n/${f[0]}/${f.slice(1)}`, b.slice(0, 16), tag); if (o?.t) o.v = reader(o); return o;
  })();
  p.catch(() => NAMES.delete(s)); NAMES.set(s, p); if (NAMES.size > 80) NAMES.delete(NAMES.keys().next().value); return p;
}
/* a column is [values] when all rows have the same, [0, rows], or [values, numbers] */
const reader = o => (k, i) => { const c = o.t[k]; return !c ? '' : c.length === 1 ? c[0][0] : c[0] === 0 ? c[1][i] : c[0][c[1][i]]; };
const lut = (o, k, g) => { const c = o.t[k]; if (!c || c.length === 1) { const r = g(c ? c[0][0] : ''); return () => r; } if (c[0] === 0) return i => g(c[1][i]); const m = c[0].map(g); return i => m[c[1][i]]; };

/* words and names */
const words = s => String(s || '').split(/[\s.,:]+/).filter(Boolean);
export const plain = s => low(s).replace(/å|ä/g, 'a').replace(/ö/g, 'o').replace(/[^a-z0-9 ]/g, '').trim();
const cls = z => KIN[z] ? [z, ...KIN[z]].concat(...KIN[z].map(k => KIN[k] || [])).sort()[0] : z;
export function years(s) {
  let m; s = s.trim();
  if (m = s.match(/^([12]\d\d\d)\s*[-–—]\s*(\d{2}|[12]\d\d\d)$/)) return [+m[1], m[2].length < 3 ? +(m[1].slice(0, 2) + m[2]) : +m[2]];
  if (m = s.match(/^([12]\d\d\d)\s*(?:±|\+-|\+\/-)\s*(\d{1,2})$/)) return [+m[1] - +m[2], +m[1] + +m[2]];
  if (m = s.match(/^(?:ca|c:a|circa|about|abt|around|omkring)\.?\s*([12]\d\d\d)$/i)) return [+m[1] - 3, +m[1] + 3];
  return /^[12]\d\d\d$/.test(s) ? [+s, +s] : null;
}
/* how near a name is: 0 the same, 1 another form of it (Kajsa, Karin), 2 only the initial */
const forms = (w, sim, ini) => { const n = norm(w), F = new Map([[n, 0]]); if (sim) { for (const k of US[low(w)] || []) F.has(k) || F.set(k, 1); for (const k of KIN[n] || []) F.has(k) || F.set(k, 1); if (ini) { const c = norm(w[0]); F.has(c) || F.set(c, 2); } } return F; };
const near = (q, sim, ini) => { const F = q.map(w => forms(w, sim, ini)); return x => { if (!x) return 9; const N = words(x).map(norm); let m = 0; for (const f of F) { let b = 9; for (const n of N) { const z = f.get(n); if (z !== undefined && z < b) b = z; } if (b > m) m = b; } return m; }; };
const begins = q => { const Q = words(low(q)).filter(w => w.length > 1); return v => { if (!v) return false; const T = low(String(v)).split(/[^a-zåäö]+/); return Q.length > 0 && Q.every(w => T.some(t => t.startsWith(w))); }; };
const inPlace = q => { const Q = words(q).filter(w => !/^(län|county|socken|parish|förs|församling|stad)$/i.test(w)).map(w => norm(w.replace(/s$/, ''))); return v => { if (!v) return false; const T = v.split(/[^\p{L}]+/u).map(w => norm(w.replace(/s$/, ''))); return Q.length > 0 && Q.every(w => T.includes(w)); }; };
const main = W => [...W].filter(w => !/^(von|van|de|af|v|d)$/i.test(w)).sort((a, b) => b.length - a.length)[0] || W[0];
const no = (say, o = {}) => ({ say, rows: [], ...o });
let ABOUT;
export const about = () => ABOUT ??= get('about.json').then(r => r.json()).then(a => { a.key = a.parishes.map(p => plain(p[0])); a.freq = { last: new Map, first: new Map }; for (const k of ['last', 'first']) for (const [w, n] of a[k]) { const z = norm(w); a.freq[k].set(z, (a.freq[k].get(z) || 0) + n); } return a; });
/* a parish as it is typed: Kalmar is Kalmar landsförsamling and Kalmar stadsförsamling, Nyköping is Nyköpings östra and västra */
export function parishes(A, name, county) {
  const k = plain(name), I = A.parishes.map((_, i) => i).filter(i => !county || A.counties[A.parishes[i][1]][0] === county), P = I.filter(i => A.key[i] === k || A.key[i].startsWith(k + ' ') || A.key[i].startsWith(k + 's '));
  return P.length || k.length < 3 ? P : I.filter(i => A.key[i].startsWith(k));
}
/* a place as it is typed: a parish, or a county by its short or its English name */
const ALIAS = { gothenburg: 'Göteborg', falun: 'Falu Kristine', fahlun: 'Falu Kristine', upsala: 'Uppsala', stockholm: 'Stockholms stad', dalarna: 'Kopparbergs län', dalecarlia: 'Kopparbergs län', bohuslän: 'Göteborgs och Bohus län', närke: 'Örebro län', nerike: 'Örebro län', gothland: 'Gotlands län' };
export function place(A, s) {
  const w = ALIAS[low(s.trim())] || s.trim(), k = plain(w), short = c => plain(c).replace(/s? (lan|stad)$/, '').replace(/ och bohus$/, ''), c = A.counties.find(c => plain(c[0]) === k); if (c) return { county: c[0] };
  if (parishes(A, w).some(i => A.key[i] === k || /^s? /.test(A.key[i].slice(k.length)))) return { parish: w }; const d = A.counties.find(c => short(c[0]) === k && !/stad$/.test(c[0])); return d ? { county: d[0] } : null;
}
export const pid = r => `SE1860-${r.i.replace('_', '-')}-${r.l}-${String(r.k).padStart(2, '0')}`;

export async function search(v) {
  const A = await about(), W = words(v.last), F = words(v.first), sim = v.sim !== false, y = v.born ? years(v.born) : null;
  if (v.born && !y) return no('The birth year could not be understood. Type for example 1830, 1825-35 or 1830 ± 2.');
  if (y && (y[1] < 1755 || y[0] > 1860)) return no('Nobody in the census was born then. It counted those alive on 31 December 1860.');
  if (y && y[1] - y[0] > 40) return no('That is a long span of years. Take at most 40 years.');
  let P = null; if (v.parish) { const q = place(A, v.parish); if (q?.county && !v.county) { v = { ...v, county: q.county }; delete v.parish; } else if (q?.parish) v = { ...v, parish: q.parish }; }
  if (v.parish) { P = parishes(A, v.parish, v.county); if (!P.length) return no(`There is no parish called ${v.parish}${v.county ? ' in ' + v.county : ''}. The spelling of 1860 may differ from today’s.`, { field: 'parish' }); if (P.length > 12) return no('Many parishes begin with that. Write the whole name.', { field: 'parish' }); }
  if (!W.length && !(F.length && y && P)) return no(F.length ? 'Add a last name. Without one, write first name, birth year and parish.' : 'Add a last name.', { need: true });
  /* the pieces to open: the last name, cut by first name and by birth where many people bear it */
  const l = W.length && main(W), f = F.length && F[0], LK = l ? [...new Set([...forms(l, sim, false).keys()].map(cls))] : [], FK = f ? [...new Set([...forms(f, sim, true).keys()].map(cls))] : [], O = [];
  const decades = () => { if (!y) return ['x', ...Array.from({ length: 11 }, (_, i) => String(176 + i))]; const D = []; for (let d = y[0] / 10 | 0; d <= Math.min(186, y[1] / 10 | 0); d++) if (d > 174) D.push(String(d)); return D; };
  const cut = async (z, fk) => {
    const b = await named(`${z}|${fk}`); if (!b) return 0; if (b.t) { O.push(b); return 0; }
    const D = decades(); if (D.length > 6 && !P) return b.n;
    await Promise.all(D.map(async d => {
      const c = await named(`${z}|${fk}|${d}`); if (!c) return; if (c.t) return void O.push(c);
      const Y = []; for (let x = Math.max(+d * 10, y ? y[0] : 0); x <= Math.min(+d * 10 + 9, y ? y[1] : 1860); x++) Y.push(x);
      await Promise.all(Y.map(async x => { const e = await named(`${z}|${fk}|${x}`); if (e) O.push(e); }));
    })); return 0;
  };
  let many = 0;
  await Promise.all(LK.map(async z => { const b = await named(z); if (!b) return; if (b.t) return void O.push(b); if (!f) { many += b.n; return; } for (const n of await Promise.all(FK.map(k => cut(z, k)))) many += n; }));
  if (many) return no(`${many.toLocaleString('en-US')} people ${f ? 'may have' : 'have'} this name. Add ${f ? 'a birth year or a parish' : 'a first name'}.`, { need: true });
  const bare = f && y && P && sim; if (bare) await Promise.all(FK.map(k => cut('*', k)));      /* those written without a last name, only within a parish and a year */
  const C = v.county && A.counties.findIndex(c => c[0] === v.county), PS = P && new Set(P), R = [], seen = new Set;
  for (const b of O) {
    const g = b.v, T = [];
    if (PS) T.push(lut(b, 'par', x => PS.has(x))); else if (v.county) T.push(lut(b, 'par', x => A.parishes[x][1] === C));
    if (y) T.push(lut(b, 'born', x => x >= y[0] && x <= y[1])); if (v.sex) T.push(lut(b, 'sex', x => x === v.sex));
    if (v.occ) { const h = begins(v.occ), a = lut(b, 'occ', h), c = lut(b, 'oc', h), e = lut(b, 'om', h); T.push(i => a(i) || c(i) || e(i)); }
    if (v.from) { const h = inPlace(v.from), a = lut(b, 'bp', h), c = lut(b, 'bpa', h); T.push(i => a(i) || c(i)); }
    let LN = () => [bare ? 9 : 0, 0]; if (l) { const h = near(W, sim, false), Q = ['last', 'maiden', 'patr', 'fath', 'hl'].map((k, n) => [lut(b, k, h), n]), nb = lut(b, 'near', h); LN = i => { let q = 9, k = 5; for (const [x, n] of Q) { const z = x(i); if (z < q) { q = z; k = n; } } return q > 2 && nb(i) < 9 ? [2, 6] : [q, k]; }; }
    const FN = f ? lut(b, 'first', near(F, sim, true)) : () => 0;
    for (let i = 0; i < b.n; i++) {
      let k = 0; for (; k < T.length; k++) if (!T[k](i)) break; if (k < T.length) continue;
      const a = FN(i); if (a > 2) continue; let [q, kind] = LN(i);
      if (q > 2) { if (!bare || g('last', i) || g('maiden', i) || g('patr', i) || g('fath', i)) continue; q = l ? 2 : 0; kind = 5; }
      const r = { i: g('img', i), l: g('half', i), k: g('no', i) }, id = pid(r); if (seen.has(id)) continue; seen.add(id);
      const kl = g('kl', i), kf = g('kf', i), L = kl === 1 ? g('last', i) : kl, N = kf === 1 ? g('first', i) : kf, m = g('maiden', i), pa = g('patr', i), fa = g('fath', i), hh = g('hn', i), par = A.parishes[g('par', i)];
      R.push({ ...r, id, q: Math.max(a, q), kind, n: L && N ? L + ', ' + N : L || N || g('raw', i), t: g('tk', i), e: [m && m !== g('last', i) && 'born ' + m, pa && 'probably ' + pa, fa && 'child of ' + fa, hh && 'in the household of ' + hh].filter(Boolean).join(', '), y: g('born', i) || '', u: g('yf', i), o: g('oc', i), m: g('om', i), b: g('bp', i), h: g('home', i), s: par[0], c: A.counties[par[1]][0], w: g('odd', i), link: `${id}.${g('s', i)}${g('back', i) ? '.' + g('back', i) : ''}` });
    }
  }
  R.sort((a, b) => a.q - b.q || a.kind - b.kind || a.y - b.y || (a.n < b.n ? -1 : a.n > b.n ? 1 : 0));
  const r = { n: R.length, rows: R.slice(0, CAP) };
  if (R.length > CAP) r.say = `The first ${CAP} are listed. Add a birth year, a parish or an occupation.`; else if (!W.length) r.say = 'These are written without a last name. Add a last name to find the others.';
  if (R.length < 4) r.like = alike(A, v); return r;
}
/* names spelt nearly the same, for a search that found few */
function alike(A, v) {
  const O = [];
  for (const k of ['last', 'first']) {
    const w = v[k] && main(words(v[k])), z = w && norm(w); if (!z || z.length < 3) continue; const m = z.length > 5 ? 2 : 1, L = [];
    for (const [s, n] of A[k]) { const x = norm(s); if (x === z || Math.abs(x.length - z.length) > m) continue; const e = lev(z, x, m); if (e <= m) L.push([e - Math.log10(n) * .5, s, n]); }
    L.sort((a, b) => a[0] - b[0]); const S = new Set; for (const [, s, n] of L) if (!S.has(norm(s)) && S.size < 4) { S.add(norm(s)); O.push([k, s, n]); }
  }
  return O;
}

/* one person with the household, by the link that a hit carries */
const digest = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', TE.encode(s))), hex = async s => [...await digest(s)].map(x => x.toString(16).padStart(2, '0')).join('');
export async function person(link) {
  const m = link.match(/^SE1860-([A-Z]\d{7})-(\d{5})-([WLR])-(\d\d+)\.([\w-]{11})(?:\.(\d+))?$/); if (!m) return null;
  const q = (+m[2] >> 1) - (+m[6] || 0), id = `${m[1]}_${q}`, k = await digest(m[5] + '|' + id), x = await hex(`h|${m[1]}_${q >> 3}`), o = await piece(`h/${x.slice(0, 2)}/${x.slice(2, 12)}`, k.slice(0, 16), k.slice(16, 24)); if (!o) return null;
  const g = reader(o), img = `${m[1]}_${m[2]}`; let i = 0; while (i < o.n && !(g('i', i) === img && g('l', i) === m[3] && g('k', i) === +m[4])) i++; if (i === o.n) return null;
  const h = g('h', i); let a = i, z = i; while (a > 0 && g('h', a - 1) === h) a--; while (z < o.n - 1 && g('h', z + 1) === h) z++;
  const lnk = j => { const v = g('i', j), b = (+v.slice(9) >> 1) - q; return `${pid({ i: v, l: g('l', j), k: g('k', j) })}.${m[5]}${b ? '.' + b : ''}`; }, s = Math.max(a, Math.min(i - (HOUSE >> 1), z - HOUSE + 1)), e = Math.min(z, s + HOUSE - 1), H = [];
  for (let j = s; j <= e; j++) H.push({ link: lnk(j), n: g('n', j), t: g('t', j), y: g('y', j) || '', u: g('u', j), o: g('o', j), m: g('m', j), me: j === i, pic: g('i', j) === img && g('l', j) === m[3] ? g('g', j) : null });
  return { id: link.split('.')[0], link, i: img, l: m[3], k: +m[4], n: g('n', i), t: g('t', i), e: g('e', i), y: g('y', i) || '', u: g('u', i), o: g('o', i), m: g('m', i), b: g('b', i), h: g('a', i), s: g('p', i), c: o.c, w: g('w', i), row: g('R', i), safe: g('f', i), K: g('K', i) || [], X: g('X', i) || [], pic: g('g', i), H, size: z - a + 1, prev: i > 0 ? lnk(i - 1) : '', next: i < o.n - 1 ? lnk(i + 1) : '' };
}
