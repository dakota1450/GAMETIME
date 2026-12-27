// Geometry built in code. Every creature, prop and item in the game is a few
// primitives with painted vertices, so nothing has to be drawn twice for icons,
// drops, held tools and eight facing directions.
import { M, TAU, hex, hash, lerp } from './math.905a58cfce.js';

export const STRIDE = 24;          // pos 3f | normal 4i8 | colour+glow 4u8 | shade,sway,kind,pad 4u8
export const KIND = { floor: 0, side: 1, top: 2, prop: 3, wallprop: 4, house: 5, pane: 6 };

export class Builder {
  constructor(kind = KIND.prop) {
    this.v = []; this.n = []; this.c = []; this.e = []; this.i = []; this.kd = [];
    this.stack = []; this.m = M.ident();
    this.col = [1, 1, 1]; this.glow = 0; this.swayBase = null; this.swayAmt = 0; this.kind = kind;
    this.jitter = 0; this.shadeBase = 1;
  }
  color(c, glow = 0) { this.col = typeof c === 'number' ? hex(c) : c; this.glow = glow; return this; }
  sway(base, amount = 1) { this.swayBase = base; this.swayAmt = amount; return this; }
  as(kind, fn) { const k = this.kind; this.kind = kind; fn(this); this.kind = k; return this; }
  noSway() { this.swayBase = null; return this; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    this.stack.push(this.m); this.m = M.mul(this.m, M.trs(x, y, z, ry, rx, rz, sx, sy, sz)); return this;
  }
  pop() { this.m = this.stack.pop(); return this; }
  at(x, y, z, fn, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    this.push(x, y, z, ry, rx, rz, sx, sy, sz); fn(this); return this.pop();
  }
  vert(x, y, z, nx, ny, nz, shade = this.shadeBase) {
    const m = this.m, X = m[0] * x + m[1] * y + m[2] * z + m[3], Y = m[4] * x + m[5] * y + m[6] * z + m[7], Z = m[8] * x + m[9] * y + m[10] * z + m[11];
    const nX = m[0] * nx + m[1] * ny + m[2] * nz, nY = m[4] * nx + m[5] * ny + m[6] * nz, nZ = m[8] * nx + m[9] * ny + m[10] * nz, l = Math.hypot(nX, nY, nZ) || 1;
    this.v.push(X, Y, Z); this.n.push(nX / l, nY / l, nZ / l);
    const col = this.col; let r = col[0], g = col[1], b = col[2];
    if (this.jitter) {
      const j = 1 + (hash(Math.round(X * 40), Math.round(Z * 40 + Y * 77), 5) - 0.5) * this.jitter;
      r *= j; g *= j; b *= j;
    }
    this.c.push(r, g, b, this.glow);
    this.e.push(shade, this.swayBase === null ? 0 : Math.max(0, Y - this.swayBase) * this.swayAmt); this.kd.push(this.kind);
    return this.v.length / 3 - 1;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  quadIdx(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // Flat face from points, normal computed. Corners wound counter-clockwise seen from outside.
  face(pts, shade) {
    const [a, b, c] = pts;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const ids = pts.map(p => this.vert(p[0], p[1], p[2], n[0], n[1], n[2], shade));
    for (let k = 1; k < ids.length - 1; k++) this.tri(ids[0], ids[k], ids[k + 1]);
    return this;
  }
  // Box centred on x,z with its base at y=0, edges cut by `b`.
  box(w, h, d, b = 0, taper = 1) {
    const X = w / 2, Z = d / 2, T = taper;
    if (!b) {
      const p = (x, y, z) => { const t = y ? T : 1; return [x * X * t, y * h, z * Z * t]; };
      this.face([p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)]);
      this.face([p(-1, 0, 1), p(1, 0, 1), p(1, 1, 1), p(-1, 1, 1)]);
      this.face([p(1, 0, -1), p(-1, 0, -1), p(-1, 1, -1), p(1, 1, -1)]);
      this.face([p(1, 0, 1), p(1, 0, -1), p(1, 1, -1), p(1, 1, 1)]);
      this.face([p(-1, 0, -1), p(-1, 0, 1), p(-1, 1, 1), p(-1, 1, -1)]);
      return this;
    }
    // Rounded block: stacked inset rings with smooth-ish normals.
    const ring = (y, s, ny) => {
      const xs = X * lerp(1, T, y / h) - s, zs = Z * lerp(1, T, y / h) - s, c = Math.min(b, xs * 0.9, zs * 0.9), k = 0.7071;
      const pts = [[xs - c, zs, 0, 1], [xs, zs - c, 1, 0], [xs, -zs + c, 1, 0], [xs - c, -zs, 0, -1], [-xs + c, -zs, 0, -1], [-xs, -zs + c, -1, 0], [-xs, zs - c, -1, 0], [-xs + c, zs, 0, 1]];
      const f = Math.sqrt(1 - ny * ny);
      return pts.map(q => this.vert(q[0], y, q[1], (q[2] * 0.85 + Math.sign(q[0]) * 0.15) * f, ny, (q[3] * 0.85 + Math.sign(q[1]) * 0.15) * f));
    };
    const rings = [ring(0, b * 0.6, -0.5), ring(b, 0, 0), ring(h - b, 0, 0), ring(h - b * 0.3, b * 0.3, 0.7), ring(h, b, 1)];
    for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < 8; k++) {
      const n = (k + 1) % 8; this.quadIdx(rings[r][k], rings[r][n], rings[r + 1][n], rings[r + 1][k]);
    }
    const t = rings[rings.length - 1]; for (let k = 1; k < 7; k++) this.tri(t[0], t[k], t[k + 1]);
    return this;
  }
  // Surface of revolution. profile: [[radius, y], ...] from bottom to top.
  lathe(profile, seg = 10, { flat = false, sx = 1, sz = 1, wobble = 0 } = {}) {
    const P = profile.length;
    const nrm = profile.map((_, i) => {
      const a = profile[Math.max(0, i - 1)], b = profile[Math.min(P - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      return [dy / l, -dx / l];
    });
    const w = (a, y) => wobble ? 1 + Math.sin(a * 3 + y * 9) * wobble : 1;
    if (flat) {
      for (let s = 0; s < seg; s++) for (let i = 0; i < P - 1; i++) {
        const a0 = s / seg * TAU, a1 = (s + 1) / seg * TAU;
        const q = (a, i) => [Math.cos(a) * profile[i][0] * sx * w(a, i), profile[i][1], Math.sin(a) * profile[i][0] * sz * w(a, i)];
        const pts = [q(a1, i), q(a0, i), q(a0, i + 1), q(a1, i + 1)];
        if (profile[i][0] < 1e-4) pts.splice(1, 1); else if (profile[i + 1][0] < 1e-4) pts.splice(2, 1);
        this.face(pts);
      }
      return this;
    }
    const base = this.v.length / 3;
    for (let i = 0; i < P; i++) for (let s = 0; s <= seg; s++) {
      const a = s / seg * TAU, c = Math.cos(a), z = Math.sin(a), k = w(a, i);
      this.vert(c * profile[i][0] * sx * k, profile[i][1], z * profile[i][0] * sz * k, c * nrm[i][0] / sx, nrm[i][1], z * nrm[i][0] / sz);
    }
    for (let i = 0; i < P - 1; i++) for (let s = 0; s < seg; s++) {
      const a = base + i * (seg + 1) + s, b = a + seg + 1;
      this.quadIdx(a + 1, a, b, b + 1);
    }
    return this;
  }
  sphere(r, { sx = 1, sy = 1, sz = 1, seg = 10, rings = 6, from = 0, to = 1 } = {}) {
    const prof = [];
    for (let i = 0; i <= rings; i++) { const a = -Math.PI / 2 + lerp(from, to, i / rings) * Math.PI; prof.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r * sy]); }
    return this.lathe(prof, seg, { sx, sz });
  }
  cyl(r0, r1, h, seg = 8, cap = true, flat = false) {
    const prof = [[r0, 0], [r1, h]];
    this.lathe(prof, seg, { flat });
    if (cap) { const pts = []; for (let s = 0; s < seg; s++) { const a = -s / seg * TAU; pts.push([Math.cos(a) * r1, h, Math.sin(a) * r1]); } this.face(pts); }
    return this;
  }
  // Tapered limb between two points.
  limb(ax, ay, az, bx, by, bz, r0, r1, seg = 6) {
    const d = [bx - ax, by - ay, bz - az], L = Math.hypot(...d) || 1e-4;
    const t = d.map(v => v / L);
    const up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
    const u = norm(cross(up, t)), w = cross(t, u);
    const base = this.v.length / 3;
    for (let e = 0; e < 2; e++) for (let s = 0; s <= seg; s++) {
      const a = s / seg * TAU, c = Math.cos(a), q = Math.sin(a), r = e ? r1 : r0;
      const n = [u[0] * c + w[0] * q, u[1] * c + w[1] * q, u[2] * c + w[2] * q];
      this.vert((e ? bx : ax) + n[0] * r, (e ? by : ay) + n[1] * r, (e ? bz : az) + n[2] * r, n[0], n[1], n[2]);
    }
    for (let s = 0; s < seg; s++) this.quadIdx(base + s, base + s + 1, base + seg + 2 + s, base + seg + 1 + s);
    return this;
  }
  tube(points, radii, seg = 6) {
    for (let i = 0; i < points.length - 1; i++) {
      const r = typeof radii === 'function' ? radii : k => Array.isArray(radii) ? radii[k] : radii;
      this.limb(...points[i], ...points[i + 1], r(i, points.length), r(i + 1, points.length), seg);
      if (i) { this.push(...points[i]); this.sphere(r(i, points.length), { seg, rings: 4 }); this.pop(); }
    }
    return this;
  }
  // Flat shape in x,y pushed out along z. pts counter-clockwise from the front.
  extrude(pts, depth, bevel = 0) {
    const h = depth / 2, cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const inset = p => { const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1; return [p[0] - dx / l * bevel, p[1] - dy / l * bevel]; };
    const inn = bevel ? pts.map(inset) : pts;
    const cen = [cx, cy];
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      this.face([[cen[0], cen[1], h], [inn[i][0], inn[i][1], h], [inn[j][0], inn[j][1], h]]);
      this.face([[cen[0], cen[1], -h], [inn[j][0], inn[j][1], -h], [inn[i][0], inn[i][1], -h]]);
      const f = bevel ? h - bevel : h;
      if (bevel) {
        this.face([[pts[i][0], pts[i][1], f], [pts[j][0], pts[j][1], f], [inn[j][0], inn[j][1], h], [inn[i][0], inn[i][1], h]]);
        this.face([[pts[j][0], pts[j][1], -f], [pts[i][0], pts[i][1], -f], [inn[i][0], inn[i][1], -h], [inn[j][0], inn[j][1], -h]]);
      }
      this.face([[pts[i][0], pts[i][1], -f], [pts[j][0], pts[j][1], -f], [pts[j][0], pts[j][1], f], [pts[i][0], pts[i][1], f]]);
    }
    return this;
  }
  // Faceted lump: a jittered icosahedron. Ore, rubble, crystal chips.
  rock(r, seed = 1, rough = 0.25, sy = 1) {
    const g = (1 + Math.sqrt(5)) / 2;
    const P = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]]
      .map((p, i) => { const k = r / Math.hypot(...p) * (1 + (hash(i, seed, 9) - 0.5) * 2 * rough); return [p[0] * k, p[1] * k * sy, p[2] * k]; });
    const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (const f of F) this.face(f.map(i => P[i]));
    return this;
  }
  // Six-sided crystal spike standing on y=0.
  crystal(r, h, seg = 5, lean = 0) {
    return this.lathe([[r * 0.75, 0], [r, h * 0.3], [r * 0.85, h * 0.72], [0, h]], seg, { flat: true });
  }
  append(other) {
    const base = this.v.length / 3;
    for (let k = 0; k < other.v.length; k += 3) {
      const p = M.point(this.m, other.v[k], other.v[k + 1], other.v[k + 2]), n = M.dir(this.m, other.n[k], other.n[k + 1], other.n[k + 2]);
      this.v.push(...p); this.n.push(...n);
    }
    for (const x of other.c) this.c.push(x);
    for (const x of other.e) this.e.push(x); for (const x of other.kd) this.kd.push(x);
    for (const x of other.i) this.i.push(x + base);
    return this;
  }
  data() {
    const { v: V, n: N, c: C, e: E, kd: kinds } = this, n = V.length / 3, buf = new ArrayBuffer(n * STRIDE), f = new Float32Array(buf), s8 = new Int8Array(buf), u8 = new Uint8Array(buf);
    for (let i = 0; i < n; i++) {
      const o = i * STRIDE, k = i * 3;
      f[o >> 2] = V[k]; f[(o >> 2) + 1] = V[k + 1]; f[(o >> 2) + 2] = V[k + 2];
      s8[o + 12] = Math.max(-127, Math.min(127, N[k] * 127)); s8[o + 13] = Math.max(-127, Math.min(127, N[k + 1] * 127)); s8[o + 14] = Math.max(-127, Math.min(127, N[k + 2] * 127));
      for (let j = 0; j < 4; j++) u8[o + 16 + j] = Math.max(0, Math.min(255, C[i * 4 + j] * 255));
      u8[o + 20] = Math.min(255, E[i * 2] * 255); u8[o + 21] = Math.min(255, E[i * 2 + 1] * 160);
      u8[o + 22] = kinds[i]; u8[o + 23] = 0;
    }
    return { vertices: buf, indices: new Uint32Array(this.i), count: this.i.length };
  }
}

// Telling the card to change models is dear, and there are a hundred on the screen at once. So they do not have a buffer each: they
// stand side by side on long shelves, and one order takes everything wanted from a shelf.
const ROOM_V = 65535, ROOM_I = 240000;
function layout(gl) { const at = (i, n, t, norm, o) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, STRIDE, o); }; at(0, 3, gl.FLOAT, false, 0); at(1, 3, gl.BYTE, true, 12); at(2, 4, gl.UNSIGNED_BYTE, true, 16); at(3, 4, gl.UNSIGNED_BYTE, true, 20); }
export class Rack {
  constructor(gl) { this.gl = gl; this.shelves = []; this.end = null; this.gaps = []; this.V = new Uint8Array(ROOM_V * STRIDE); this.I = new Uint16Array(ROOM_I); }
  put(data) {
    const nv = data.vertices.byteLength / STRIDE, ni = data.count; if (nv > ROOM_V || ni > ROOM_I) throw new Error('a model too big for the shelf'); const g = this.gaps.findIndex(q => q.nv >= nv && q.ni >= ni && q.nv <= nv * 2 + 64); let s, v0, i0, n = nv, m = ni;
    if (g >= 0) { const q = this.gaps.splice(g, 1)[0]; s = q.shelf; v0 = q.v0; i0 = q.i0; n = q.nv; m = q.ni; } else { s = this.end; if (!s || s.nv + nv > ROOM_V || s.ni + ni > ROOM_I) { this.send(); s = this.end = this.shelf(); } v0 = s.nv; i0 = s.ni; s.nv += nv; s.ni += ni; }
    const I = data.indices, V = new Uint8Array(data.vertices), at = { shelf: s, v0, i0, nv: n, ni: m }; if (s !== this.end) { const J = new Uint16Array(ni); for (let i = 0; i < ni; i++) J[i] = I[i] + v0; this.write(s, V, 0, v0 * STRIDE, V.length, J, 0, i0, ni); return at; }
    this.V.set(V, v0 * STRIDE); for (let i = 0; i < ni; i++) this.I[i0 + i] = I[i] + v0; s.v0 = Math.min(s.v0, v0); s.v1 = Math.max(s.v1, v0 + nv); s.i0 = Math.min(s.i0, i0); s.i1 = Math.max(s.i1, i0 + ni); return at;
  }
  take(at) { this.gaps.push(at); }
  shelf() {
    const gl = this.gl, s = { vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer(), nv: 0, ni: 0, v0: 1e9, v1: 0, i0: 1e9, i1: 0, runs: [] }; gl.bindVertexArray(s.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, s.vb); gl.bufferData(gl.ARRAY_BUFFER, ROOM_V * STRIDE, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, s.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ROOM_I * 2, gl.STATIC_DRAW); layout(gl); gl.bindVertexArray(null); this.shelves.push(s); return s;
  }
  write(s, V, a, to, n, I, b, at, m) { const gl = this.gl; gl.bindVertexArray(s.vao); gl.bindBuffer(gl.ARRAY_BUFFER, s.vb); gl.bufferSubData(gl.ARRAY_BUFFER, to, V, a, n); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, at * 2, I, b, m); gl.bindVertexArray(null); }
  // Whatever has been put on the last shelf since anybody looked.
  send() { const s = this.end; if (!s || s.v1 <= s.v0) return; this.write(s, this.V, s.v0 * STRIDE, s.v0 * STRIDE, (s.v1 - s.v0) * STRIDE, this.I, s.i0, s.i0, s.i1 - s.i0); s.v0 = s.i0 = 1e9; s.v1 = s.i1 = 0; }
}

// A model that has been made and not yet put on a shelf. It goes the first time it is drawn, or when there is a quiet moment.
export class Cast {
  constructor(rack, src) { this.rack = rack; this.src = src; this.count = src.i.length; this.sent = null; }
  get at() { return this.sent ||= this.rack.put(this.src.data()); }
  free() { if (this.sent) this.rack.take(this.sent); this.sent = null; this.gone = true; }
}
// A piece of the town, which is all its own shape and has a buffer to itself.
export class Mesh {
  constructor(gl, data) {
    this.gl = gl; this.vao = gl.createVertexArray(); this.count = data.count; this.vb = gl.createBuffer(); this.ib = gl.createBuffer(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, data.vertices, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW); layout(gl); gl.bindVertexArray(null);
  }
  free() { const gl = this.gl; gl.deleteVertexArray(this.vao); gl.deleteBuffer(this.vb); gl.deleteBuffer(this.ib); }
}
