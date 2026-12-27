// What is drawn over the picture: the pointer, a label, a price going up. It used to be one clear sheet as big as the screen, wiped and
// done again sixty times a second for the sake of a pointer. Now whatever is drawn is written down first, and then done on slips just big
// enough to hold it. If it is the same as last time nothing is done at all. To draw on, it is the same as any other canvas.
const CELL = 128, MOST = 8, P = typeof CanvasRenderingContext2D === 'undefined' ? {} : CanvasRenderingContext2D.prototype, SETS = [], CALLS = [];
for (const k of Object.getOwnPropertyNames(P)) { const d = Object.getOwnPropertyDescriptor(P, k); if (k === 'constructor' || k === 'canvas') continue; if (typeof d.value === 'function') CALLS.push(k); else if (d.set) SETS.push(k); }
const ASK = new Set(['measureText', 'createLinearGradient', 'createRadialGradient', 'createConicGradient', 'createPattern', 'createImageData', 'isPointInPath', 'isPointInStroke', 'getImageData', 'getLineDash', 'getTransform', 'isContextLost', 'getContextAttributes']);

export class Slips {
  constructor(el) {
    this.el = el; this.canvas = { width: 0, height: 0 }; this.x = document.createElement('canvas').getContext('2d'); this.d = 1; this.log = []; this.old = []; this.rects = []; this.shown = ''; this.slips = []; this.words = new Map(); this.st = {}; this.m = [1, 0, 0, 1, 0, 0]; this.stack = []; this.path = null; this.grid = new Uint8Array(0); this.cols = this.rows = 0; this.drew = 0;
  }
  size(w, h, d) { const W = Math.round(w * d), H = Math.round(h * d); if (W === this.canvas.width && H === this.canvas.height && d === this.d) return; this.canvas.width = W; this.canvas.height = H; this.d = d; this.cols = Math.ceil(W / CELL); this.rows = Math.ceil(H / CELL); this.grid = new Uint8Array(this.cols * this.rows); this.shown = ''; }
  // A new frame. A canvas remembers its pens from one frame to the next, so the slips are told what they were.
  begin() { const L = this.log; this.log = this.old; this.old = L; this.log.length = 0; this.grid.fill(0); this.moving = false; this.stack.length = 0; for (const k in this.st) this.log.push('=' + k, this.st[k]); if (this.dash) this.log.push('setLineDash', [this.dash]); }
  end() {
    const { log: A, old: B } = this; let same = !this.moving && A.length === B.length; for (let i = 0; same && i < A.length; i += 2) { const a = A[i + 1], b = B[i + 1]; if (A[i] !== B[i]) same = false; else if (a !== b) { if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) same = false; else for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) { same = false; break; } } }
    if (same && this.shown) return; const R = this.rects = this.islands(), key = R.join(';') || '-'; this.shown = key; this.drew++;
    R.forEach((r, i) => {
      const s = this.slips[i] ||= this.slip(), w = up(r[2]), h = up(r[3]); if (s.w !== w || s.h !== h || s.d !== this.d) { s.cv.width = w * CELL; s.cv.height = h * CELL; s.w = w; s.h = h; s.d = this.d; s.cv.style.width = w * CELL / this.d + 'px'; s.cv.style.height = h * CELL / this.d + 'px'; s.at = ''; } else { s.c.setTransform(1, 0, 0, 1, 0, 0); s.c.clearRect(0, 0, s.cv.width, s.cv.height); }
      const at = `translate(${r[0] * CELL / this.d}px,${r[1] * CELL / this.d}px)`; if (s.at !== at) s.cv.style.transform = s.at = at; if (!s.on) { s.on = 1; s.cv.style.visibility = 'visible'; }
      const c = s.c; c.save(); c.beginPath(); c.rect(0, 0, r[2] * CELL, r[3] * CELL); c.clip(); play(c, A, r[0] * CELL, r[1] * CELL); c.restore();
    });
    for (let i = R.length; i < this.slips.length; i++) { const s = this.slips[i]; if (s.on) { s.on = 0; s.cv.style.visibility = 'hidden'; } }
  }
  slip() { const cv = document.createElement('canvas'); this.el.appendChild(cv); return { cv, c: cv.getContext('2d'), w: 0, h: 0, at: '', on: 0 }; }
  // The squares that were touched, gathered into boxes that do not overlap: [left, top, across, down].
  islands() {
    const { grid: G, cols: W, rows: H } = this, R = [], hit = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3], both = (a, b) => { const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]); return [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y]; };
    for (let i = 0; i < G.length; i++) { if (G[i] !== 1) continue; let x0 = W, x1 = 0, y0 = H, y1 = 0; const Q = [i]; G[i] = 2; while (Q.length) { const k = Q.pop(), x = k % W, y = k / W | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const X = x + p, Y = y + q, j = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && G[j] === 1) { G[j] = 2; Q.push(j); } } } R.push([x0, y0, x1 - x0 + 1, y1 - y0 + 1]); }
    for (let go = true; go;) { go = false; out: for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) if (hit(R[i], R[j])) { R[i] = both(R[i], R[j]); R.splice(j, 1); go = true; break out; } if (!go && R.length > MOST) { let b = 1e9, I = 0, J = 1; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const q = both(R[i], R[j]), v = q[2] * q[3] - R[i][2] * R[i][3] - R[j][2] * R[j][3]; if (v < b) { b = v; I = i; J = j; } } R[I] = both(R[I], R[J]); R.splice(J, 1); go = true; } }
    return R;
  }
  // ---- keeping track of where it all goes ----
  mark(x0, y0, x1, y1) { if (!(x1 >= 0 && y1 >= 0 && x0 <= this.canvas.width && y0 <= this.canvas.height)) return; const a = Math.max(0, Math.floor((x0 - 2) / CELL)), b = Math.max(0, Math.floor((y0 - 2) / CELL)), c = Math.min(this.cols - 1, Math.floor((x1 + 2) / CELL)), d = Math.min(this.rows - 1, Math.floor((y1 + 2) / CELL)); for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) this.grid[j * this.cols + i] = 1; }
  all() { this.grid.fill(1); }
  pt(x, y) { const m = this.m, X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5], p = this.path; if (X !== X || Y !== Y) return; if (!p) this.path = [X, Y, X, Y]; else { if (X < p[0]) p[0] = X; if (Y < p[1]) p[1] = Y; if (X > p[2]) p[2] = X; if (Y > p[3]) p[3] = Y; } }
  box(x0, y0, x1, y1, fat = 0) { const was = this.path; this.path = null; this.pt(x0, y0); this.pt(x1, y0); this.pt(x0, y1); this.pt(x1, y1); const p = this.path; this.path = was; if (p) this.mark(p[0] - fat, p[1] - fat, p[2] + fat, p[3] + fat); }
  pen() { const m = this.m, s = this.st; return (s.lineWidth || 1) / 2 * Math.max(Math.hypot(m[0], m[1]), Math.hypot(m[2], m[3])) * ((s.lineJoin ?? 'miter') === 'miter' ? s.miterLimit ?? 10 : 1.5); }
  text(str, x, y, fat) { const s = this.st, k = `${s.font}|${s.textAlign}|${s.textBaseline}|${str}`; let w = this.words.get(k); if (!w) { const c = this.x; c.font = s.font || '10px sans-serif'; c.textAlign = s.textAlign || 'start'; c.textBaseline = s.textBaseline || 'alphabetic'; const q = c.measureText(str); w = [q.actualBoundingBoxLeft, q.actualBoundingBoxAscent, q.actualBoundingBoxRight, q.actualBoundingBoxDescent]; if (!document.fonts.check(c.font)) { this.box(x - q.width - 40, y - 90, x + q.width + 40, y + 90, fat); return; } if (this.words.size > 600) this.words.clear(); this.words.set(k, w); } this.box(x - w[0] - 2, y - w[1] - 2, x + w[2] + 2, y + w[3] + 2, fat); }
  turn(a, b, c, d, e, f) { const m = this.m; this.m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; }
}
const up = n => { let k = 2; while (k < n) k *= 2; return k; };
// Do it all again on something else, with its corner somewhere else.
export function play(c, L, ox, oy) { c.setTransform(1, 0, 0, 1, -ox, -oy); for (let i = 0; i < L.length; i += 2) { const k = L[i], v = L[i + 1]; if (k[0] === '=') c[k.slice(1)] = v; else if (k === 'setTransform') c.setTransform(v[0], v[1], v[2], v[3], v[4] - ox, v[5] - oy); else c[k](...v); } }

// What each of a canvas's calls touches. Anything not in the list might touch anything.
const curve = function (...a) { for (let i = 0; i < a.length; i += 2) this.pt(a[i], a[i + 1]); }, round = function (x, y, r, r2) { const q = typeof r2 === 'number' && arguments.length > 6 ? Math.max(r, r2) : r; this.pt(x - q, y - q); this.pt(x + q, y - q); this.pt(x - q, y + q); this.pt(x + q, y + q); };
const DOES = {
  save() { this.stack.push([{ ...this.st }, this.m, this.dash]); }, restore() { const s = this.stack.pop(); if (s) [this.st, this.m, this.dash] = s; }, clip() { }, setLineDash(d) { this.dash = d; },
  translate(x, y) { this.turn(1, 0, 0, 1, x, y); }, scale(x, y) { this.turn(x, 0, 0, y, 0, 0); }, rotate(a) { const c = Math.cos(a), s = Math.sin(a); this.turn(c, s, -s, c, 0, 0); }, transform(...a) { this.turn(...a); }, setTransform(...a) { this.m = a; },
  beginPath() { this.path = null; }, closePath() { }, moveTo: curve, lineTo: curve, quadraticCurveTo: curve, bezierCurveTo: curve, arc: round, ellipse: round, rect(x, y, w, h) { this.pt(x, y); this.pt(x + w, y); this.pt(x, y + h); this.pt(x + w, y + h); }, roundRect(x, y, w, h) { DOES.rect.call(this, x, y, w, h); },
  fill(q) { if (q && typeof q === 'object') return this.all(); const p = this.path; if (p) this.mark(...p); }, stroke(q) { if (q) return this.all(); const p = this.path, f = this.pen(); if (p) this.mark(p[0] - f, p[1] - f, p[2] + f, p[3] + f); }, fillRect(x, y, w, h) { this.box(x, y, x + w, y + h); }, strokeRect(x, y, w, h) { this.box(x, y, x + w, y + h, this.pen()); }, clearRect() { },
  fillText(s, x, y) { this.text(s, x, y, 0); }, strokeText(s, x, y) { this.text(s, x, y, this.pen()); },
  drawImage(i, ...a) { this.moving = true; const [x, y, w, h] = a.length > 4 ? a.slice(4) : a.length > 2 ? a : [a[0], a[1], i.width, i.height]; this.box(x, y, x + w, y + h); },
};
for (const k of SETS) Object.defineProperty(Slips.prototype, k, { get() { return this.st[k] ?? this.x[k]; }, set(v) { this.st[k] = v; this.log.push('=' + k, v); } });
for (const k of CALLS) if (ASK.has(k)) Slips.prototype[k] = function (...a) { if (k === 'measureText') this.x.font = this.st.font || '10px sans-serif'; return this.x[k](...a); }; else { const f = DOES[k]; Slips.prototype[k] = function (...a) { this.log.push(k, a); if (f) f.apply(this, a); else this.all(); }; }
