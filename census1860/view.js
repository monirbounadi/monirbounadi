/* A picture from Riksarkivet in a frame: zoom, drag, and one or more marked rows. Used by the person and by the page browser. */
const ZOOM = [100, 150, 225, 340];
/* box and rows in the picture's own pixels; a row is [x, w, middle on the left, middle on the right, height, mine] */
export function frame(v, tools = '') {
  const id = `v${++n}`; ALL.set(id, { z: 0, ...v }); return `<div class="view" id="${id}"><div class="shot" tabindex="0" aria-label="The page. Drag to move it.">${inner(ALL.get(id))}</div><div class="tools2">${tools}<span class="zoom"><button type="button" data-z="-1" aria-label="Zoom out">−</button><button type="button" data-z="1" aria-label="Zoom in">+</button></span></div></div>`;
}
let n = 0; const ALL = new Map;
const inner = v => {
  const [x, y, w, h] = v.box, px = Math.min(Math.round(w), [1500, 2200, 3000, 3000][v.z]), at = (X, Y) => `${((X - x) / w * 100).toFixed(2)},${((Y - y) / h * 100).toFixed(2)}`;
  const m = (v.rows || []).map(([X, W, a, b, H, me]) => { const s = H * .56; return `<polygon${me ? ' class="me"' : ''} points="${at(X, a - s)} ${at(X + W, b - s)} ${at(X + W, b + s)} ${at(X, a + s)}"/>`; }).join('');
  return `<div style="width:${ZOOM[v.z]}%"><img src="https://lbiiif.riksarkivet.se/arkis!${v.i}/${v.whole ? 'full' : [x, y, w, h].map(Math.round).join(',')}/${px},/0/default.jpg" width="${Math.round(w)}" height="${Math.round(h)}" alt="${v.alt || 'The handwritten page'}" draggable="false">${m && `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${m}</svg>`}</div>`;
};
export function change(el, v) { const o = ALL.get(el.id), s = el.querySelector('.shot'); Object.assign(o, { z: 0 }, v); s.innerHTML = inner(o); s.scrollTo(0, 0); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-z]'); if (!b) return; const el = b.closest('.view'), v = ALL.get(el.id), s = el.querySelector('.shot'), z = Math.max(0, Math.min(ZOOM.length - 1, v.z + +b.dataset.z)); if (z === v.z) return;
  const k = ZOOM[z] / ZOOM[v.z], me = v.z === 0 && (v.rows || []).find(r => r[5]), c = me ? [me[0] + me[1] * .3, (me[2] + me[3]) / 2] : null; let X = (s.scrollLeft + s.clientWidth / 2) * k, Y = (s.scrollTop + s.clientHeight / 2) * k; v.z = z;
  s.style.maxHeight = z ? Math.max(260, Math.min(s.clientHeight, innerHeight * .8)) + 'px' : ''; const old = s.querySelector('img').src; s.innerHTML = inner(v); const d = s.firstChild; d.style.backgroundImage = `url("${old}")`;
  if (c) { X = (c[0] - v.box[0]) / v.box[2] * d.clientWidth; Y = (c[1] - v.box[1]) / v.box[3] * d.clientHeight; } s.scrollTo(X - s.clientWidth / 2, Y - s.clientHeight / 2);
});
let drag = null;
document.addEventListener('pointerdown', e => { const s = e.pointerType === 'mouse' && e.button === 0 && e.target.closest('.shot'); if (s) drag = [s, e.clientX + s.scrollLeft, e.clientY + s.scrollTop]; });
document.addEventListener('pointermove', e => { if (drag) drag[0].scrollTo(drag[1] - e.clientX, drag[2] - e.clientY); });
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => { drag = null; });
