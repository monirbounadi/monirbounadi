/* The one box: which word is the last name, which the parish, which the occupation? A = about.json */
import { norm, low } from './rules.js?v=7dc88335';
import { plain, place } from './engine.js?v=7dc88335';
const PART = /^(von|van|de|af|du|la)$/i;
export function understand(q, A) {
  const v = {}; let t = ' ' + q.replace(/[;,]/g, ' ').replace(/\s+/g, ' ').trim() + ' ', m;
  if (m = t.match(/\s(?:born |född |f\. ?|b\. ?)?((?:(?:ca|c:a|circa|about|around|omkring)\.? )?[12]\d\d\d(?:\s?(?:[-–—]\s?(?:[12]\d\d\d|\d\d)|±\s?\d{1,2}))?)\s/i)) { v.born = m[1]; t = t.replace(m[0], ' '); }
  if (m = t.match(/\s([\p{L}]+(?: och [\p{L}]+)?)s? (?:län|county)\s/iu)) { const k = plain(m[1]).replace(/s$/, ''), c = A.counties.find(c => plain(c[0]).startsWith(k)); if (c) { v.county = c[0]; t = t.replace(m[0], ' '); } }
  if (m = t.match(/\s(?:born in|född i|from|från)\s+([\p{L}-]+)\s/iu)) { v.from = m[1]; t = t.replace(m[0], ' '); }
  let W = t.trim().split(' ').filter(Boolean), after = -1; W = W.filter((w, i) => { if (/^(in|i|at)$/i.test(w) && i) { after = i; return false; } return !/^(the|of|and|och)$/i.test(w); }).reduce((L, w) => { const p = L.at(-1); if (p && PART.test(p.split(' ').at(-1))) L[L.length - 1] = p + ' ' + w; else L.push(w); return L; }, []).map(w => ({ w }));      /* von Essen, De Geer and af Klint are one name */
  for (let n = Math.min(4, W.length - 1); n > 1 && !v.parish; n--) for (let i = 0; i + n <= W.length; i++) { const s = W.slice(i, i + n).map(x => x.w).join(' '); if (A.key.includes(plain(s))) { v.parish = s; W.splice(i, n); break; } }
  const fr = (k, w) => A.freq[k].get(norm(w)) || 0, OCC = A.occ_ ??= new Set(A.occ.flatMap(o => [low(o[0]), low(o[2] || '')]));
  W.forEach((x, i) => { const w = x.w.split(' ').at(-1); x.f = fr('first', w); x.l = fr('last', w); x.son = /..(s[oå]n|dotter|dt?r|dot)\.?$/i.test(w) && !OCC.has(low(w)); if (w !== x.w) x.l += 1000; x.ini = /^\p{L}\.?$/u.test(w); x.o = OCC.has(low(w)); x.p = !v.parish && w.length > 1 && place(A, w); x.i = i; });
  const take = (k, x) => { if (k === 'parish' && x.p?.county) { v.county = x.p.county; x.done = true; return; } v[k] = v[k] ? v[k] + ' ' + x.w : x.w; x.done = true; };
  if (after > 0 && W[after] && !v.parish) take('parish', W[after]);
  const L = W.filter(x => x.son && !x.done); if (L.length) take('last', L.at(-1));
  for (const x of W) if (!x.done && x.o && !(x.l > 3000) && !(x.i === 0 && x.f > 300) && (W.length > 1 || v.last)) take('occ', x);
  const own = L.at(-1), before = own && W.some(y => !y.done && y.i < own.i);      /* Maria Svensson Klara: she has a first name already, so Klara is the parish */
  for (const x of [...W].reverse()) if (!x.done && x.p && !v.parish && !(v.county && x.p.county) && x.i > 0 && (x.f < 3000 || before && x.i > own.i) && (v.last || W.some(y => !y.done && y !== x && !y.ini && y.l > y.f / 4) || x.l < 25)) take('parish', x);
  if (!v.last) { const C = W.filter(x => !x.done && !x.ini), best = C.sort((a, b) => (Math.log(b.l + 1) - Math.log(b.f + 1)) - (Math.log(a.l + 1) - Math.log(a.f + 1)) || b.i - a.i)[0]; if (best && (C.length > 1 || best.l >= best.f / 4 || !v.parish)) take('last', best); }
  if (before && !v.parish && !v.county) { const x = W.find(x => !x.done && x.i > own.i && x.w.length > 3 && !x.f && !x.l); if (x) { v.parish = x.w; x.done = true; } }      /* Per Persson Västervik: no name, so a place, though its lists are missing */
  W.sort((a, b) => a.i - b.i); for (const x of W) if (!x.done) take('first', x); return v;
}
