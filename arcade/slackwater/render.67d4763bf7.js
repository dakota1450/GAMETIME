// Frame graph: tiles -> occlusion -> light -> geometry -> engraving -> sparks -> print.
import { Program, texture, upload, target, freeTarget } from 'slackwater/gl.js';
import * as S from 'slackwater/shaders.js';
import { RW, RH, LT } from 'slackwater/shaders.js';
import { FLOORS, WALLS, T, K } from 'slackwater/defs.js';
import { Mesh, Cast, Rack } from 'slackwater/mesh.js';
import { RNG, hex, clamp } from 'slackwater/math.js';
import { cut } from 'slackwater/printer.js';

export { RW, RH };
// Hidden behind a wall: 1 a foe, 2 you, 3 a friend. The last number tells the shader which one is you.
const VEIL = [, [1, 0.4, 0.3, 1], [1, 0.9, 0.62, 2], [0.72, 0.66, 0.86, 1]];
const MAX_INST = 4096, MAX_RUN = 2560, SHEET = 1280, MAX_PART = 3000, MAX_LIGHT = 160, MAX_BLOB = 400;

function noiseTexture(gl) {
  const N = 256, r = new RNG(90210), out = new Uint8Array(N * N * 4);
  const lattice = (cells, seed) => {
    const g = new Float32Array(cells * cells), q = new RNG(seed); for (let i = 0; i < g.length; i++) g[i] = q.next();
    return (x, y) => { const fx = x / N * cells, fy = y / N * cells, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const G = (a, b) => g[((b % cells + cells) % cells) * cells + (a % cells + cells) % cells]; return (G(i, j) * (1 - u) + G(i + 1, j) * u) * (1 - v) + (G(i, j + 1) * (1 - u) + G(i + 1, j + 1) * u) * v; };
  };
  const equalise = f => { // rank-flatten so a threshold of 0.6 always means the top 40%
    const v = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) v[y * N + x] = f(x, y);
    const ord = Array.from(v.keys()).sort((a, b) => v[a] - v[b]); const o = new Float32Array(N * N); ord.forEach((k, i) => { o[k] = i / (N * N - 1); }); return o;
  };
  const a1 = lattice(16, 1), a2 = lattice(32, 2), b1 = lattice(8, 3), b2 = lattice(24, 4);
  const sm = equalise((x, y) => a1(x, y) * 0.7 + a2(x, y) * 0.3), bl = equalise((x, y) => b1(x, y) * 0.75 + b2(x, y) * 0.25);
  for (let i = 0; i < N * N; i++) { out[i * 4] = r.next() * 256; out[i * 4 + 1] = sm[i] * 255; out[i * 4 + 2] = bl[i] * 255; out[i * 4 + 3] = r.next() * 256; }
  return [texture(gl, N, N, { data: out, wrap: 'repeat' }), texture(gl, N, N, { data: out, wrap: 'repeat', filter: 'linear' })];
}

// Project the whole box, including the lean of grass and anyone walking through it.
function bounds({ v, e }) {
  let x = 0, z = 0, y0 = Infinity, y1 = -Infinity, sway = 0;
  for (let i = 0, j = 1; i < v.length; i += 3, j += 2) { x = Math.max(x, Math.abs(v[i])); z = Math.max(z, Math.abs(v[i + 2])); y0 = Math.min(y0, v[i + 1]); y1 = Math.max(y1, v[i + 1]); sway = Math.max(sway, e[j]); }
  return { x, z, y: (y0 + y1) / 2, h: (y1 - y0) / 2, sway: Math.min(1.6, sway * 1.01) };
}

export class Renderer {
  constructor(gl, canvas) {
    this.gl = gl; this.canvas = canvas; this.zoom = 1; this.quality = 1;
    this.many = /[?&]one=1/.test(location.search) ? null : gl.getExtension('WEBGL_multi_draw'); const P = (n, v, f, h) => new Program(gl, n, v, f, h), many = this.many ? '#extension GL_ANGLE_multi_draw : require\n#define MANY\n' : '';
    this.p = {
      occ: P('occ', S.FULL_VS, S.OCC_FS), blob: P('blob', S.BLOB_VS, S.BLOB_FS), rays: P('rays', S.RAY_VS, S.RAY_FS), direct: P('direct', S.LIGHT_VS, '#define DIRECT\n' + S.LIGHT_FS), light: P('light', S.LIGHT_VS, S.LIGHT_FS),
      floor: P('floor', S.TILE_VS, S.FLOOR_FS[0]), floor1: P('floor1', S.TILE_VS, S.FLOOR_FS[1]), floor2: P('floor2', S.TILE_VS, S.FLOOR_FS[2]), floor3: P('floor3', S.TILE_VS, S.KEPT_FS), floor4: P('floor4', S.TILE_VS, S.LOOKS_FS), peek: P('peek', S.TILE_VS, S.PEEK_FS), mesh: P('mesh', S.MESH_VS, S.MESH_FS, many), hide: P('hide', S.MESH_VS, S.HIDE_FS, many), compose: P('compose', S.FULL_VS, S.COMPOSE_FS),
      part: P('part', S.PART_VS, S.PART_FS), blur: P('blur', S.FULL_VS, S.BLUR_FS), merge: P('merge', S.FULL_VS, S.MERGE_FS), final: P('final', S.FINAL_VS, S.FINAL_FS[0]), plain: P('plain', S.RIM_VS, S.FINAL_FS[1]), mid: P('mid', S.MID_VS, S.MID_FS), between: P('between', S.FINAL_VS, S.FINAL_FS[2]), copy: P('copy', S.FULL_VS, S.COPY_FS), icon: P('icon', S.ICON_VS, S.ICON_FS),
    };
    [this.noise, this.noiseL] = noiseTexture(gl);
    const pal = new Uint8Array(4 * 64 * 4);
    const row = (r, cols) => cols.forEach((c, i) => { const h = hex(c); for (let k = 0; k < 3; k++) pal[(r * 4 + i) * 4 + k] = h[k] * 255; pal[(r * 4 + i) * 4 + 3] = 255; });
    FLOORS.forEach((f, i) => f && row(i, f.col)); WALLS.forEach((w, i) => w && row(40 + i, w.col));
    this.pal = texture(gl, 4, 64, { data: pal }); this.palD = pal; this.palRow = row;
    // Write on a sheet that the card is still reading and everything stops until it has finished with it. So there are four of each, and they take turns.
    this.turns = { tiles: 0, map: { filter: 'linear' }, amb: { format: 'rgba16f', filter: 'linear' }, inst: { format: 'rgba32f' } }; for (const k in this.turns) { const L = [0, 1, 2, 3].map(() => k === 'inst' ? texture(gl, SHEET, 2 + MAX_INST / 256, this.turns[k]) : texture(gl, RW, RH, this.turns[k] || {})); this.turns[k] = L; this[k] = L[0]; }
    const lw = RW * LT, lh = RH * LT; this.lw = lw; this.lh = lh;
    this.occ = target(gl, lw, lh, [texture(gl, lw, lh, { filter: 'linear' })]);
    this.rays = target(gl, 1024, 1024, [texture(gl, 1024, 1024)]); this.shadows = [];
    this.lit = target(gl, lw, lh, [0, 1, 2].map(() => texture(gl, lw, lh, { format: 'rgba16f', filter: 'linear' })));
    this.empty = gl.createVertexArray();
    this.rack = new Rack(gl); this.sheet = new Float32Array(SHEET * 4 * (2 + MAX_INST / 256)); this.instData = this.sheet.subarray(SHEET * 8); this.lists = { n: new Int32Array(MAX_RUN), at: new Int32Array(MAX_RUN), of: new Int32Array(MAX_RUN), end: 0 };
    const quadVao = (max, n) => { const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, max * n * 16, gl.DYNAMIC_DRAW); for (let i = 0; i < n; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, n * 16, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); return { vao, b, data: new Float32Array(max * n * 4), n: 0, max, k: n }; };
    this.trace = quadVao(MAX_LIGHT * 6, 3); this.parts = quadVao(MAX_PART, 3); this.lights = quadVao(MAX_LIGHT, 2); this.blobs = quadVao(MAX_BLOB, 1); this.grounds = [0, 1, 2, 3].map(() => quadVao(RW * RH, 1)); this.fill = [0, 1, 2, 3].map(() => quadVao(RW * RH, 1)); this.kind = new Uint8Array(RW * RH); this.hash = new Int32Array(RW * RH); this.edition = 1; this.sifted = { t: new Uint32Array(RW * RH), m: new Uint32Array(RW * RH), box: '' };
    this.tag = 0; this.meshes = {}; this.unsent = []; this.batches = new Map(); this.cells = new Map(); this.nInst = 0;
    const look = () => { this.seen = null; }; addEventListener('resize', look); if (window.ResizeObserver) new ResizeObserver(look).observe(this.canvas);
    this.resize();
  }
  resize() {
    const gl = this.gl, c = this.canvas, dpr = Math.min(window.devicePixelRatio || 1, 3), at = this.seen ||= [c.clientWidth, c.clientHeight]; // measuring makes the browser lay the whole page out, so only when something has moved
    const cw = Math.max(320, Math.round(at[0] * dpr)), ch = Math.max(240, Math.round(at[1] * dpr));
    const want = this.fit ? Math.max(cw / this.fit, ch / 700) : Math.max(cw / Math.min(1290, 1160 / this.zoom), ch / Math.min(720, 420 / this.zoom)), whole = Math.round(want), scale = Math.max(1, !this.fit && Math.abs(want - whole) < want * 0.045 ? whole : want); // as much of the town in every window, whatever shape it is; and dead on a whole number of pixels when there is one near enough
    if (cw === this.cw && ch === this.ch && scale === this.scale) return;
    c.width = cw; c.height = ch; this.cw = cw; this.ch = ch; this.scale = scale; this.dpr = dpr;
    const W = Math.min(1300, Math.ceil(cw / scale) + 2) + 1 & ~1, H = Math.min(740, Math.ceil(ch / scale) + 2) + 1 & ~1, same = W === this.W && H === this.H; this.W = W; this.H = H;
    this.off = [Math.floor(W / 2) - cw / scale / 2, Math.floor(H / 2) - ch / scale / 2]; if (same) return; // the window moved by a hair: the pictures inside it still fit
    for (const k of ['g', 'comp', 'compD', 'b1', 'b2', 'b3', 'b4']) if (this[k] && k !== 'compD') freeTarget(gl, this[k]);
    if (this.compD) gl.deleteFramebuffer(this.compD.fbo);
    this.depth = texture(gl, W, H, { format: 'depth' });
    this.g = target(gl, W, H, [texture(gl, W, H), texture(gl, W, H), texture(gl, W, H)], this.depth);
    const ct = [texture(gl, W, H, { format: 'rgba16f' }), texture(gl, W, H, { format: 'rgba16f', filter: 'linear' })];
    this.comp = target(gl, W, H, ct); this.compD = target(gl, W, H, ct, this.depth);
    const kx = Math.ceil(W / T) + 2, kz = Math.ceil(H / T) + 2; if (this.kept) freeTarget(gl, this.kept); this.kept = target(gl, kx * T, kz * T, [0, 1, 2].map(() => texture(gl, kx * T, kz * T))); if (this.looks) freeTarget(gl, this.looks); this.looks = target(gl, kx * T, kz * T, [texture(gl, kx * T, kz * T)]); this.holes = [new Int32Array(kx * kz), new Int32Array(kx * kz)]; this.keep = [kx, kz];
    const hw = W >> 1, hh = H >> 1, qw = W >> 3, qh = H >> 3, L = { format: 'rgba16f', filter: 'linear' };
    this.b1 = target(gl, hw, hh, [texture(gl, hw, hh, L)]); this.b2 = target(gl, hw, hh, [texture(gl, hw, hh, L)]);
    this.b3 = target(gl, qw, qh, [texture(gl, qw, qh, L)]); this.b4 = target(gl, qw, qh, [texture(gl, qw, qh, L)]);
  }
  addMesh(name, builder) { this.meshes[name]?.free(); this.unsent.push(this.meshes[name] = new Cast(this.rack, builder)); }
  // Send a few on while nobody is waiting, so that nothing has to go in a hurry.
  warm(ms) { const L = this.unsent; if (!L.length) return; const t = performance.now(); while (L.length && performance.now() - t < ms) { const m = L.pop(); if (!m.sent && !m.gone) m.at; } this.rack.send(); }
  dropMesh(name) { this.meshes[name]?.free(); delete this.meshes[name]; }
  setCell(k, data) { this.cells.get(k)?.mesh?.free(); this.cells.set(k, { mesh: data.count ? new Mesh(this.gl, data) : null, deco: data.deco, seen: performance.now() }); }
  dropCell(k) { this.cells.get(k)?.mesh?.free(); this.cells.delete(k); }

  // Queue one instance. tint: [r,g,b], flash 0..1, id separates outlines.
  draw(name, m, id = 2, tint, flash = 0, outline = 0, glow = 0, dissolve = 0) {
    const Q = this.tone; if (Q) { tint = tint ? [tint[0] * Q.c[0], tint[1] * Q.c[1], tint[2] * Q.c[2]] : Q.c; if (!glow || Q.g < 0) glow = Q.g; }
    let b = this.batches.get(name); if (!b) this.batches.set(name, b = []);
    b.push(m, id, tint || WHITE, flash, outline, glow, dissolve, this.tag);
  }
  part(x, y, z, size, r, g, b, a, kind = 0, rot = 0, stretch = 0, extra = 0) {
    const p = this.parts; if (p.n >= p.max) return; const d = p.data, o = p.n++ * 12; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = size; d[o + 4] = r; d[o + 5] = g; d[o + 6] = b; d[o + 7] = a; d[o + 8] = kind; d[o + 9] = rot; d[o + 10] = stretch; d[o + 11] = extra;
  }
  light(x, z, r, cr, cg, cb, skip = 0.5) { const l = this.lights; if (l.n >= l.max) return; const d = l.data, o = l.n++ * 8; d[o] = x; d[o + 1] = z; d[o + 2] = r; d[o + 3] = skip; d[o + 4] = cr; d[o + 5] = cg; d[o + 6] = cb; d[o + 7] = 0; }
  blob(x, z, r, a = 1) { const b = this.blobs; if (b.n >= b.max) return; const d = b.data, o = b.n++ * 4; d[o] = x; d[o + 1] = z; d[o + 2] = r; d[o + 3] = a; }
  // Never mind: something is standing in front of all of it.
  drop() { for (const l of this.batches.values()) l.length = 0; this.parts.n = this.lights.n = this.blobs.n = 0; }
  sendQuads(q) { const gl = this.gl; gl.bindVertexArray(q.vao); gl.bindBuffer(gl.ARRAY_BUFFER, q.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, q.data, 0, q.n * q.k * 4); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, q.n); q.n = 0; }
  // Four soils recut for the season. Everything that grows on rock reads the same rows, so the hill turns with the ground.
  repaint(P) { this.edition++; FLOORS.forEach((f, i) => { if (f && P[f.key]) this.palRow(i, P[f.key]); }); const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.pal.tex || this.pal); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, 64, gl.RGBA, gl.UNSIGNED_BYTE, this.palD); }
  // The ground, sorted into what has a ragged edge to look for and what has not, a row at a time. Only when some of it has changed.
  sift(s) {
    const gl = this.gl, L = this.sifted, N = RW * RH; if (L.of !== s.tiles) { L.of = s.tiles; L.T = new Uint32Array(s.tiles.buffer); L.M = new Uint32Array(s.map.buffer); L.box = ''; }
    const { T: A, M: B, t, m } = L, dx = s.sunD[0] * 3.36, dz = s.sunD[1] * 3.36, x0 = Math.floor(Math.min(0, dx) - 0.5), x1 = Math.floor(Math.max(0, dx) + 0.5) + 1, z0 = Math.floor(Math.min(0, dz) - 0.5), z1 = Math.floor(Math.max(0, dz) + 0.8) + 1, box = x0 + ',' + x1 + ',' + z0 + ',' + z1; let ct = !L.box, cm = ct; for (let i = 0; i < N && !ct; i++) ct = A[i] !== t[i]; for (let i = 0; i < N && !cm; i++) cm = B[i] !== m[i];
    if (cm || box !== L.box) { // how tall anything is that could stand between each tile and the sun
      const M = s.map, W = this.tallW ||= new Uint8Array(N); for (let j = 0; j < RH; j++) for (let i = 0; i < RW; i++) { let v = 0; for (let k = Math.max(0, i + x0), e = Math.min(RW - 1, i + x1); k <= e; k++) { const h = M[(j * RW + k) * 4 + 1]; if (h > v) v = h; } W[j * RW + i] = v; }
      for (let j = 0; j < RH; j++) for (let i = 0; i < RW; i++) { let v = 0; for (let k = Math.max(0, j + z0), e = Math.min(RH - 1, j + z1); k <= e; k++) { const h = W[k * RW + i]; if (h > v) v = h; } M[(j * RW + i) * 4 + 3] = v; }
      L.box = box; m.set(B); upload(gl, this.fresh('map'), s.map);
    }
    if (ct) { this.shadows.length = 0; t.set(A); upload(gl, this.fresh('tiles'), s.tiles); this.occ.bind(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); this.p.occ.use({ uTiles: this.tiles }); this.full(); }
    const still = !this.afresh && !(s.wet > 0) && !(s.under > 0), slack = still && s.tide === L.tide, at = s.rx + ',' + s.rz, dial = s.dial[0] + ',' + s.dial[1]; L.tide = s.tide; if (L.dial !== dial) this.edition++; if (!ct && !cm && L.still === still && L.slack === slack && L.at === at && L.edition === this.edition) return; L.still = still; L.slack = slack; L.at = at; L.dial = dial; L.edition = this.edition;
    const F = s.tiles, M = s.map, G = this.grounds, cls = (i, j) => {
      if (!i || !j || i > RW - 2 || j > RH - 2) return 0; const o = j * RW + i, f = F[o * 4], b = BUILT(f); if (b && f !== 7) return 1; let high = f !== 7;
      for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const k = (o + q * RW + p) * 4; if (F[k] !== f) return 0; if (M[k] < 240) high = false; } if (f === 7 || high && !WET(f)) return 1; return SANDY(f) ? 2 : 0;
    };
    // Can it be printed once and kept? Not if the sea comes near it, or it moves by itself, or it is in the ring of the clock that tells the hour. Its number says what it is, where it is, and what lies two tiles all round: another number, another print.
    const K = this.kind, H = this.hash, Q = this.near ||= new Int32Array(N), bad = i => { const f = F[i * 4]; return WET(f) || MOVES(f) || M[i * 4] < (slack ? Math.min(240, (s.tide + 0.06) * 255) : 240) ? 1 : 0; }, B5 = this.bad5 ||= new Uint8Array(N); for (let i = 2; i < N - 2; i++) { let h = 7, b = 0; for (let p = -2; p < 3; p++) { h = Math.imul(h ^ (A[i + p] & 0xff00ffff) ^ (M[(i + p) * 4] << 16), 16777619); b |= bad(i + p); } Q[i] = h ^ h >>> 15; B5[i] = b; }
    for (let j = 0; j < RH; j++) for (let i = 0; i < RW; i++) {
      const o = j * RW + i; let c = cls(i, j); K[o] = c + 1; if (c === 2 && !slack || i < 2 || j < 2 || i > RW - 3 || j > RH - 3) continue;
      let h = this.edition; for (let q = -2; q < 3; q++) h = Math.imul(h ^ Q[o + q * RW], 16777619); h = Math.imul(h ^ A[o], 16777619); h = Math.imul(h ^ i + s.rx, 16777619); h = Math.imul(h ^ j + s.rz, 16777619); H[o] = h ^ h >>> 13 || 1;
      if (!still || WET(F[o * 4]) || MOVES(F[o * 4])) continue; const r = Math.hypot((i + s.rx + 0.5) * T - s.dial[0], (j + s.rz + 0.5) * T - s.dial[1]); if (r > 88 && r < 164) continue; if (c !== 1 && (B5[o] | B5[o - RW] | B5[o + RW] | B5[o - 2 * RW] | B5[o + 2 * RW])) continue; // At slack water even damp sand holds still, provided no wave can get to it.
      if (c !== 1 && slack) { let shore = false; for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) if (M[(o + p * RW + q) * 4] < 240) shore = true;
        if (shore) H[o] = Math.imul(H[o] ^ Math.floor(s.tide * 0x10000000), 16777619) ^ o || 1;
      }
      K[o] = c + 4;
    }
    for (const g of G) g.n = 0; for (let j = 0; j < RH; j++) for (let i = 0; i < RW;) { const of = i => Math.min(3, K[j * RW + i] - 1), k = of(i), a = i; while (++i < RW && of(i) === k); const g = G[k], o = g.n++ * 4; g.data[o] = a; g.data[o + 1] = j; g.data[o + 2] = i; g.data[o + 3] = j + 1; }
    for (const g of G) if (g.n) { gl.bindBuffer(gl.ARRAY_BUFFER, g.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.data, 0, g.n * 4); }
  }
  // Print whatever has come into view, or changed, since the last time. Ground with a ragged edge that cannot be kept has at least what it is made of written down.
  stock(s, U) {
    const gl = this.gl, { kind: K, hash: H, holes, fill } = this, [kx, kz] = this.keep, X = Math.floor(s.x * T + 0.5) - Math.floor(this.W / 2), Y = Math.floor(s.z * T + 0.5) - Math.floor(this.H / 2), up = v => Math.floor(v / T);
    for (let z = up(Y), z1 = up(Y + this.H - 1); z <= z1; z++) for (let x = up(X), x1 = up(X + this.W - 1); x <= x1; x++) { const i = x - s.rx, j = z - s.rz, o = j * RW + i; if (i < 0 || j < 0 || i >= RW || j >= RH || K[o] !== 1 && K[o] < 4) continue; const e = K[o] === 1 ? 1 : 0, a = (x % kx + kx) % kx, b = (z % kz + kz) % kz, q = b * kx + a; if (holes[e][q] === H[o]) continue; holes[e][q] = H[o]; const g = fill[e ? 3 : K[o] - 4], d = g.n++ * 4; g.data[d] = i; g.data[d + 1] = j; g.data[d + 2] = a; g.data[d + 3] = b; }
    this.printed = fill[0].n + fill[1].n + fill[2].n + fill[3].n; fill.forEach((g, i) => { if (!g.n) return; (i === 3 ? this.looks : this.kept).bind(); this.p[['floor', 'floor1', 'floor2', 'peek'][i]].use({ ...U, uKeep: this.keep }); this.sendQuads(g); });
  }
  fresh(k) { const L = this.turns[k]; L.push(L.shift()); return this[k] = L[0]; }
  // Sorted by the shelf they are on: [shelf, where its orders start, how many].
  pack(runs) {
    const L = this.lists, S = this.rack.shelves, out = []; for (const r of runs) r[0].at.shelf.runs.push(r);
    for (const s of S) { if (!s.runs.length) continue; const a = L.end; for (const [m, start, count] of s.runs) { if (L.end >= MAX_RUN) break; const i = L.end++; L.n[i] = m.count; L.at[i] = m.at.i0 * 2; L.of[i] = count; this.sheet[i * 4] = start; } s.runs.length = 0; if (L.end > a) out.push([s, a, L.end - a]); }
    return out;
  }
  // The flame flickers every frame. The shadow only changes when something crosses the light.
  castLights([rx, rz], bx, by, ex, ey) {
    const { lights: l, blobs: b, shadows: old, trace: q } = this, d = l.data, B = b.data; let x = 0, y = 0, row = 0, n = 0;
    if (this.rayX !== rx || this.rayZ !== rz || this.rayQuality !== this.quality) { old.length = 0; this.rayX = rx; this.rayZ = rz; this.rayQuality = this.quality; }
    this.direct = false;
    for (let i = 0; i < l.n * 8; i += 8) {
      const X = d[i], Z = d[i + 1], R = d[i + 2], a = Math.floor((X - R - rx) * LT), c = Math.floor((Z - R - rz) * LT), w = Math.ceil(R * LT * 2) + 2;
      if (a >= ex || c >= ey || a + w <= bx || c + w <= by) continue;
      const o = n++ * 8; if (o !== i) d.copyWithin(o, i, i + 8);
      if (x + w > 1024) { x = 0; y += row; row = 0; }
      if (y + w > 1024 || w > 1024 || a < -1024 || c < -1024 || x - a > 1023 || y - c > 1023) { d[o + 7] = -1; this.direct = true; old[n - 1] = null; continue; }
      d[o + 7] = x - a + 1024 + (y - c + 1024) * 2048;
      const last = old[n - 1] ||= [], base = q.n, send = (l, t, r, b) => { if (l < r && t < b) q.data.set([X, Z, R, d[o + 3], x - a, y - c, x, y, l, t, r, b], q.n++ * 12); };
      let full = last[0] !== x || last[1] !== y || last[2] !== X || last[3] !== Z || last[4] !== R || last[5] !== d[o + 3], k = 6;
      last[0] = x; last[1] = y; last[2] = X; last[3] = Z; last[4] = R; last[5] = d[o + 3];
      // A moving body can only change rays passing through its old or new position.
      for (let j = 0; j < b.n * 4; j += 4) {
        const u = B[j], v = B[j + 1], r = B[j + 2], h = B[j + 3]; if (Math.hypot(u - X, v - Z) > R + r + 0.2) continue;
        if (!full && (last[k] !== u || last[k + 1] !== v || last[k + 2] !== r || last[k + 3] !== h)) {
          const dx = u - X, dz = v - Z, radius = 0.2 + Math.max(r, last[k + 2] + Math.hypot(u - last[k], v - last[k + 1])), near = Math.hypot(dx, dz) - radius;
          if (!(near > 0) || q.n - base >= 6) full = true;
          else {
            const f = Math.max(1, R / near), cx = (X - rx) * LT - a, cz = (Z - rz) * LT - c;
            const lo = (p, d) => Math.max(0, Math.floor(p + LT * Math.min(d - radius, (d - radius) * f))), hi = (p, d) => Math.min(w, Math.ceil(p + LT * Math.max(d + radius, (d + radius) * f)));
            send(lo(cx, dx), lo(cz, dz), hi(cx, dx), hi(cz, dz));
          }
        }
        last[k++] = u; last[k++] = v; last[k++] = r; last[k++] = h;
      }
      if (full || last.length !== k) { q.n = base; send(0, 0, w, w); last.length = k; }
      x += w; row = Math.max(row, w);
    }
    old.length = l.n = n;
  }
  full() { const gl = this.gl; gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  frame(s) {
    const gl = this.gl, P = this.p, region = [s.rx, s.rz], cam = [s.x, s.z], res = [this.W, this.H];
    this.sift(s); gl.bindTexture(gl.TEXTURE_2D, this.fresh('amb')); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, RW, RH, gl.RGBA, gl.FLOAT, s.amb);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    const GU = { uCam: cam, uRes: res, uRegion: region, uTiles: this.tiles, uPal: this.pal, uNoise: this.noise, uNoiseL: this.noiseL, uTime: s.time, uStep: s.ripples, uSplash: s.ripples.some((v, i) => i % 4 === 3 && v > 0) ? 1 : 0, uMap: this.map, uTide: s.tide, uUnder: s.under, uWet: s.wet, uEve: s.eve, uHour: s.hour, uDial: s.dial, uKeep: [0, 0] }; this.stock(s, GU);
    // Only the part of the light map that this picture can look up: what is on the screen, and what stands tall enough to lean into it from below.
    const bx = Math.max(0, Math.floor((s.x - this.W / T / 2 - 2 - s.rx) * LT)), by = Math.max(0, Math.floor((s.z - this.H / T / 2 - 2 - K - s.rz) * LT)), ex = Math.min(this.lw, Math.ceil((s.x + this.W / T / 2 + 2 - s.rx) * LT)), ey = Math.min(this.lh, Math.ceil((s.z + this.H / T / 2 + 2 + 8 * K - s.rz) * LT));
    this.castLights(region, bx, by, ex, ey);
    if (this.trace.n || this.direct) {
      this.occ.bind(); gl.colorMask(false, true, false, false); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.colorMask(true, true, true, true); // the walls stay as they were: only what moves is taken off
      if (this.blobs.n) { gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); P.blob.use({ uRegion: region }); this.sendQuads(this.blobs); gl.blendEquation(gl.FUNC_ADD); }
      gl.disable(gl.BLEND); if (this.trace.n) { this.rays.bind(); P.rays.use({ uRegion: region, uOcc: this.occ.tex[0], uSteps: this.quality ? 30 : 16 }); this.sendQuads(this.trace); }
    }
    this.blobs.n = 0;
    this.lit.bind(); gl.enable(gl.SCISSOR_TEST); gl.scissor(bx, by, Math.max(0, ex - bx), Math.max(0, ey - by)); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    if (this.lights.n) { (this.direct ? P.direct : P.light).use({ uRays: this.rays.tex[0], uRegion: region, uOcc: this.occ.tex[0], uSteps: this.quality ? 30 : 16 }); this.sendQuads(this.lights); }
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);

    // Everything that stands about, written on one sheet and sent in one go.
    const D = this.instData, wx = this.W / T / 2 + 0.04, wz = this.H / T / 2 + 0.04, push = s.pushes; let n = 0; const runs = [], veiled = [];
    for (const [name, list] of this.batches) {
      if (!list.length) continue; const mesh = this.meshes[name] || this.make?.(name); if (!mesh) { if (!this.warned?.has(name)) { (this.warned ||= new Set()).add(name); console.warn('no mesh ' + name); } list.length = 0; continue; }
      const start = n, b = mesh.box ||= bounds(mesh.src); let vs = null;
      for (let i = 0; i < list.length && n < MAX_INST; i += 8) {
        const m = list[i], x = m[3] - s.x + m[1] * b.y, z = m[11] - K * m[7] - s.z + (m[9] - K * m[5]) * b.y;
        let lean = 0; if (b.sway) for (let j = 0; j < 32; j += 4) if (push[j + 3] && Math.abs(m[3] - push[j]) < 0.86 && Math.abs(m[11] - push[j + 1]) < 0.86) lean += Math.abs(push[j + 3]);
        if (Math.abs(x) > wx + Math.abs(m[0]) * b.x + Math.abs(m[1]) * b.h + Math.abs(m[2]) * b.z + (0.1 + lean * 0.42) * b.sway ||
            Math.abs(z) > wz + Math.abs(m[8] - K * m[4]) * b.x + Math.abs(m[9] - K * m[5]) * b.h + Math.abs(m[10] - K * m[6]) * b.z + lean * 0.52 * b.sway) continue;
        if (list[i + 7]) (vs ||= []).push(n, list[i + 7]);
        const o = n++ * 20; for (let k = 0; k < 12; k++) D[o + k] = m[k]; const t = list[i + 2]; D[o + 12] = t[0]; D[o + 13] = t[1]; D[o + 14] = t[2]; D[o + 15] = list[i + 3]; D[o + 16] = list[i + 1]; D[o + 17] = list[i + 5]; D[o + 18] = list[i + 6]; D[o + 19] = list[i + 4];
      }
      if (n > start) runs.push([mesh, start, n - start]); if (vs) veiled.push([mesh, vs]); list.length = 0;
    }
    const hid = []; for (const [mesh, vs] of veiled) { const start = n; for (let i = 0; i < vs.length && n < MAX_INST; i += 2) { const a = vs[i] * 20, o = n++ * 20, c = VEIL[vs[i + 1]]; D.copyWithin(o, a, a + 20); D[o + 12] = c[0]; D[o + 13] = c[1]; D[o + 14] = c[2]; D[o + 15] = c[3]; } hid.push([mesh, start, n - start]); }
    const L = this.lists; L.end = 0; const all = this.pack(runs), veils = this.pack(hid); this.rack.send(); gl.bindTexture(gl.TEXTURE_2D, this.fresh('inst')); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SHEET, 2 + Math.ceil(n / 256), gl.RGBA, gl.FLOAT, this.sheet);
    const batch = (p, S) => { for (const [s, a, k] of S) { gl.bindVertexArray(s.vao); if (this.many) { p.set({ uBase: a }); this.many.multiDrawElementsInstancedWEBGL(gl.TRIANGLES, L.n, a, gl.UNSIGNED_SHORT, L.at, a, L.of, a, k); } else for (let i = a; i < a + k; i++) { p.set({ uBase: this.sheet[i * 4] }); gl.drawElementsInstanced(gl.TRIANGLES, L.n[i], gl.UNSIGNED_SHORT, L.at[i], L.of[i]); } } };

    // Whatever stands on the ground goes down first, so that the ground is only cut where it shows.
    this.g.bind(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthFunc(gl.LEQUAL);
    const size = [this.kept.w, this.kept.h], wrap = [[s.x, this.W, size[0]], [s.z, this.H, size[1]]].map(([c, n, m]) => Math.floor((Math.floor(c * T + 0.5) - Math.floor(n / 2)) / m) * m), ground = () => { gl.depthFunc(gl.LESS); this.grounds.forEach((q, i) => { if (!q.n) return; if (i && i < 3 || this.afresh) P[i ? 'floor' + i : 'floor'].use(GU); else P[i ? 'floor3' : 'floor4'].use({ ...GU, uLooks: this.looks.tex[0], u0: this.kept.tex[0], u1: this.kept.tex[1], u2: this.kept.tex[2], uSize: size, uWrap: wrap }); gl.bindVertexArray(q.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, q.n); }); gl.depthFunc(gl.LEQUAL); };
    P.mesh.use({ uCam: cam, uRes: res, uRegion: region, uTiles: this.tiles, uPal: this.pal, uNoise: this.noise, uNoiseL: this.noiseL, uTime: s.time, uPush: s.pushes, uStatic: 1, uPunch: s.punch || [0, 0, 0, 0], uEve: s.eve, uInst: this.inst, uBase: 0 });
    const now = performance.now(), hx = this.W / T / 2 + 1, hz = this.H / T / 2 + 2;
    for (const [k, c] of this.cells) { const [mx, mz] = c.pos || (c.pos = k.split(',').map(Number)); if ((mx + 1) * 16 < s.x - hx || mx * 16 > s.x + hx || (mz + 1) * 16 < s.z - hz || mz * 16 > s.z + hz) continue; c.seen = now; if (c.mesh) { gl.bindVertexArray(c.mesh.vao); gl.drawElements(gl.TRIANGLES, c.mesh.count, gl.UNSIGNED_INT, 0); } }
    P.mesh.set({ uStatic: 0 });
    batch(P.mesh, all); ground();
    this.stats = { inst: n, parts: this.parts.n };

    gl.disable(gl.DEPTH_TEST); this.comp.bind(); const [gA, gB, gC] = this.g.tex, [lA, lB, lD] = this.lit.tex;
    P.compose.use({ u0: gA, u1: gB, u2: gC, uDepth: this.depth, uLa: lA, uLb: lB, uLd: lD, uAmb: this.amb, uNoise: this.noise, uNoiseL: this.noiseL, uCam: cam, uRes: res, uRegion: region, uInk: s.ink, uHaze: s.haze, uSky: s.sky, uTime: s.time, uTone: s.tone ?? 2.4, uMemory: s.memory ?? 0, uMap: this.map, uUnder: s.under, uTide: s.tide, uSun: s.sun, uSunD: s.sunD, uFog: s.fog, uWin: s.win, uAir: s.air, uSnow: s.snow, uLitA: s.litA, uLitB: s.litB }); this.full();
    if (hid.length) { P.hide.use({ uCam: cam, uRes: res, uRegion: region, uTime: s.time, uPush: s.pushes, uStatic: 0, uPunch: [0, 0, 0, 0], uInst: this.inst, u2: gC, uDepth: this.depth, uLa: lA, uAmb: this.amb }); batch(P.hide, veils); }
    if (this.parts.n) { this.compD.bind(); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); P.part.use({ uCam: cam, uRes: res, uRegion: region, uLa: lA, uAmb: this.amb, uInk: s.ink, uSky: s.partSky }); this.sendQuads(this.parts); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); }

    const blur = (src, a, b, k) => { a.bind(); P.blur.use({ uT: src, uD: [k / a.w, 0] }); this.full(); b.bind(); P.blur.set({ uT: a.tex[0], uD: [0, k / a.h] }); this.full(); };
    blur(this.comp.tex[1], this.b1, this.b2, 1); blur(this.b2.tex[0], this.b3, this.b4, 1); blur(this.b4.tex[0], this.b3, this.b4, 1.6); this.b1.bind(); P.merge.use({ uT: this.b2.tex[0], uB: this.b4.tex[0] }); this.full(); // both glows on one sheet, so that the last pass has one to look at
    const fx = s.x * T - Math.floor(s.x * T + 0.5), fz = s.z * T - Math.floor(s.z * T + 0.5);
    this.off = [Math.floor(this.W / 2) + fx - this.cw / this.scale / 2 + (s.shx || 0), Math.floor(this.H / 2) + fz - this.ch / this.scale / 2 + (s.shy || 0)].map(o => { const k = o * this.scale + 0.5, d = k - Math.round(k); return Math.abs(d) < 0.01 ? o + ((d < 0 ? -0.01 : 0.01) - d) / this.scale : o; }); // never dead on the line between two of ours, where rounding would pick one or the other all the way down: a hair further onto the side it is already on
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cw, this.ch);
    // Nothing the matter with you: the short way.
    const calm = !(s.hurt > 0) && (s.fade ?? 1) === 1 && !(s.under > 0) && !(s.slip && (s.slip[0] || s.slip[1]));
    const way = P[!calm ? 'final' : Math.abs(this.scale - Math.round(this.scale)) >= 0.01 ? 'between' : 'plain'], U = { uImg: this.comp.tex[0], uBloom: this.b1.tex[0], uNoise: this.noise, uNoiseL: this.noiseL, uRes: res, uOff: this.off, uOut: [this.cw, this.ch], uScale: this.scale, uSlip: s.slip || [0, 0], uTime: s.time, uVig: s.vignette ?? 0.8, uHurt: s.hurt || 0, uHurtCol: s.hurtCol || [0.6, 0.06, 0.1], uFade: s.fade ?? 1, uInk: s.ink, uUnder: s.under }; way.use(U); if (way === P.plain) { gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, S.PIES[1]); P.mid.use(U); gl.drawArrays(gl.TRIANGLES, 0, S.PIES[0]); } else {
    if (way === P.between) gl.bindSampler(way.u.uImg.unit, this.soft ||= (() => { const q = gl.createSampler(); for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.samplerParameteri(q, gl['TEXTURE_' + k], gl[v]); return q; })()); this.full(); if (way === P.between) gl.bindSampler(way.u.uImg.unit, null); }
    gl.bindVertexArray(null);
  }
  // World position -> CSS pixels.
  project(s, x, y, z) {
    const sx = (x - Math.floor(s.x * T + 0.5) / T) * T + Math.floor(this.W / 2) - this.off[0], sy = (z - Math.floor(s.z * T + 0.5) / T - y * K) * T + Math.floor(this.H / 2) - this.off[1];
    return [sx * this.scale / this.dpr, sy * this.scale / this.dpr];
  }
  unproject(s, cx, cy) {
    const px = cx * this.dpr / this.scale + this.off[0] - Math.floor(this.W / 2), py = cy * this.dpr / this.scale + this.off[1] - Math.floor(this.H / 2);
    return [px / T + Math.floor(s.x * T + 0.5) / T, py / T + Math.floor(s.z * T + 0.5) / T];
  }

  // Draw a mesh to a small canvas with an ink outline. This one waits for it: prints.js has the way that does not.
  icon(name, size = 40, view = {}) {
    const gl = this.gl, mesh = this.meshes[name] || this.make?.(name); if (!mesh) return null;
    this.stamp(mesh, size, view); const px = new Uint8Array(size * size * 4); gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px); const cv = document.createElement('canvas'); cv.width = cv.height = size; cv.getContext('2d', { willReadFrequently: true }).putImageData(new ImageData(cut(px, size, 0, 0, size), size, size), 0, 0); return cv;
  }
  // How to hold it so that it fills the picture.
  aim(mesh, size, view) {
    const V = mesh.src.v, N = V.length, { ry = 0.6, rx = 0.55, rz = 0 } = view, cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    // rotate Z, then Y, then tilt toward the viewer
    const R = [[cy * cz, -cy * sz, sy], [cx * sz + sx * sy * cz, cx * cz - sx * sy * sz, -sx * cy], [sx * sz - cx * sy * cz, sx * cz + cx * sy * sz, cx * cy]], [[a, b, c], [d, e, f], [g, h, k]] = R;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < N; i += 3) { const X = V[i], Y = V[i + 1], Z = V[i + 2], p = a * X + b * Y + c * Z, q = d * X + e * Y + f * Z, w = g * X + h * Y + k * Z; if (p < x0) x0 = p; if (p > x1) x1 = p; if (q < y0) y0 = q; if (q > y1) y1 = q; if (w < z0) z0 = w; if (w > z1) z1 = w; }
    if (view.fix) { let q = 0, b0 = 1e9, b1 = -1e9; for (let i = 0; i < N; i += 3) { q = Math.max(q, Math.hypot(V[i], V[i + 2])); b0 = Math.min(b0, V[i + 1]); b1 = Math.max(b1, V[i + 1]); } const h = (b1 - b0) / 2 * cx + q * sx, m = (b0 + b1) / 2; x0 = -q; x1 = q; y0 = R[1][1] * m - h; y1 = R[1][1] * m + h; } // turning on the spot must not make it breathe
    const span = Math.max(x1 - x0, y1 - y0, 0.01), sc = 2 * (size - 4) / size / span * (view.fit || 1), zs = 1 / Math.max(z1 - z0, 0.01);
    return new Float32Array([R[0][0] * sc, R[1][0] * sc, R[2][0] * zs, 0, R[0][1] * sc, R[1][1] * sc, R[2][1] * zs, 0, R[0][2] * sc, R[1][2] * sc, R[2][2] * zs, 0, -(x0 + x1) / 2 * sc, -(y0 + y1) / 2 * sc, -(z0 + z1) / 2 * zs, 1]);
  }
  stamp(mesh, size, view) {
    const gl = this.gl, m = this.aim(mesh, size, view), w = size > 160 ? 192 : size > 64 ? 160 : 64; ((this.boards ||= {})[w] ||= target(gl, w, w, [texture(gl, w, w)], texture(gl, w, w, { format: 'depth' }))).bind(); gl.viewport(0, 0, size, size); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.p.icon.use({ uM: m }); const at = mesh.at; this.rack.send(); gl.bindVertexArray(at.shelf.vao); gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, at.i0 * 2); gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST);
  }
}
const WHITE = [1, 1, 1], BUILT = t => t === 7 || t === 8 || t > 13 && t < 21 || t > 22 && t < 28 || t > 28 && t < 35, WET = t => t > 10 && t < 14, MOVES = t => t === 21 || t === 27 || t === 33 || t === 35, SANDY = t => t > 0 && t < 7 || t === 22 || t > 34 && t < 38;
