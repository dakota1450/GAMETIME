// Turns wall tiles into rounded, rocky (or squared-off, if you built them) geometry.
import { F, W, WALLS, WALL_H, SHORE, ISLE_Z } from 'slackwater/defs.js';
import { STRIDE, KIND } from 'slackwater/mesh.js';
import { hash, vnoise, hex } from 'slackwater/math.js';

export const CELL = 16;
const MAXV = 60000, MAXI = 120000;
const buf = new ArrayBuffer(MAXV * STRIDE), F32 = new Float32Array(buf), I8 = new Int8Array(buf), U8 = new Uint8Array(buf), IDX = new Uint32Array(MAXI);
let nv = 0, ni = 0;

function vert(x, y, z, nx, ny, nz, r, g, b, glow, shade, kind, mat) {
  const o = nv * STRIDE, f = o >> 2;
  F32[f] = x; F32[f + 1] = y; F32[f + 2] = z;
  const l = 127 / (Math.hypot(nx, ny, nz) || 1);
  I8[o + 12] = nx * l; I8[o + 13] = ny * l; I8[o + 14] = nz * l;
  U8[o + 16] = r; U8[o + 17] = g; U8[o + 18] = b; U8[o + 19] = glow;
  U8[o + 20] = shade; U8[o + 21] = 0; U8[o + 22] = kind; U8[o + 23] = mat;
  return nv++;
}
const tri = (a, b, c) => { IDX[ni++] = a; IDX[ni++] = b; IDX[ni++] = c; };

const G = (1 + Math.sqrt(5)) / 2;
const ICO = [[-1, G, 0], [1, G, 0], [-1, -G, 0], [1, -G, 0], [0, -1, G], [0, 1, G], [0, -1, -G], [0, 1, -G], [G, 0, -1], [G, 0, 1], [-G, 0, -1], [-G, 0, 1]].map(p => p.map(v => v / 1.902));
const FACES = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 8, 9], [4, 9, 5], [2, 4, 11], [9, 8, 1]];
function lump(x, y, z, r, seed, c, c2, glow) {
  const A = hex(c), B = hex(c2);
  FACES.forEach((f, i) => {
    const P = f.map(k => { const p = ICO[k], q = r * (0.78 + 0.44 * hash(k, seed, 4)); return [p[0] * q, p[1] * q, p[2] * q]; });
    const u = P[1].map((v, k) => v - P[0][k]), w = P[2].map((v, k) => v - P[0][k]);
    const nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0];
    const t = hash(i, seed, 6) * 0.6 + (ny > 0 ? 0.3 : 0), C = A.map((v, k) => (v + (B[k] - v) * t) * 255);
    const a = P.map(p => vert(x + p[0], y + p[1], z + p[2], nx, ny, nz, C[0], C[1], C[2], glow * 255, 255, KIND.wallprop, 0));
    tri(a[0], a[1], a[2]);
  });
}

// Outline of one quarter of a tile, as points [u, v, nu, nv] walking from the
// horizontal axis to the vertical one. e: how far the wall reaches, r: corner radius.
function quarter(h, v, d, e, r) {
  const pts = [];
  if (!h && !v) {
    pts.push([e, 0, 1, 0]); if (e - r > 0.05) pts.push([e, (e - r) * 0.98, 1, 0]);
    for (let k = 1; k < 4; k++) { const a = k / 4 * Math.PI / 2; pts.push([e - r + Math.cos(a) * r, e - r + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); }
    if (e - r > 0.05) pts.push([(e - r) * 0.98, e, 0, 1]); pts.push([0, e, 0, 1]);
  } else if (h && !v) pts.push([0.5, e, 0, 1], [0.25, e, 0, 1], [0, e, 0, 1]);
  else if (!h && v) pts.push([e, 0, 1, 0], [e, 0.25, 1, 0], [e, 0.5, 1, 0]);
  else if (!d) { const m = (0.5 + e) / 2 - 0.02; pts.push([0.5, e, 0, 1], [m, m, 0.7, 0.7], [e, 0.5, 1, 0]); }
  return pts;
}

export function buildCell(world, mx, mz) {
  nv = 0; ni = 0;
  const X0 = mx * CELL, Z0 = mz * CELL, S = CELL + 2, solid = new Uint8Array(S * S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) solid[j * S + i] = world.wall(X0 + i - 1, Z0 + j - 1);
  const sol = (i, j) => solid[(j + 1) * S + i + 1];
  const seed = world.seed;
  // Inside corners get a wedge of rock, so diagonals flow instead of stepping.
  const fillet = (i, j) => {
    for (let q = 0; q < 4; q++) {
      const sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1, wa = sol(i + sx, j), wb = sol(i, j + sz);
      if (!wa || !wb || WALLS[wa].square || WALLS[wb].square || !sol(i + sx, j + sz)) continue;
      const w = wa, f = w === W.vault ? 0.12 : 0.34, amp = w === W.vault ? 0.02 : w === W.blank ? 0.03 : 0.12, cx = X0 + i + 0.5, cz = Z0 + j + 0.5, H = WALL_H + 0.07, bev = 0.1, tv = hash(X0 + i, Z0 + j, 79) * 255;
      const flip = sx * sz < 0, emit = (a, b, c) => flip ? tri(a, b, c) : tri(a, c, b), R = f + 0.05, C = 0.5 - f, rows = [];
      for (let k = 0; k <= 4; k++) { const a = k / 4 * Math.PI / 2; let x = cx + sx * (C + Math.cos(a) * R), z = cz + sz * (C + Math.sin(a) * R); const dx = vnoise(x * 1.9, z * 1.9, seed + 5) * amp, dz = vnoise(x * 1.9 + 40, z * 1.9, seed + 6) * amp; rows.push([x + dx, z + dz, -sx * Math.cos(a), -sz * Math.sin(a)]); }
      const cor = vert(cx + sx * 0.6, H, cz + sz * 0.6, 0, 1, 0, tv, 0, 0, 0, 255, KIND.top, w), rim = rows.map(p => vert(p[0] - p[2] * bev, H, p[1] - p[3] * bev, p[2] * 0.25, 1, p[3] * 0.25, tv, 0, 0, 0, 255, KIND.top, w));
      for (let k = 0; k < 4; k++) {
        const A = rows[k], B = rows[k + 1]; emit(cor, rim[k], rim[k + 1]);
        const l0 = vert(A[0], H - 0.08, A[1], A[2], 0.9, A[3], tv, 255, 0, 0, 255, KIND.top, w), l1 = vert(B[0], H - 0.08, B[1], B[2], 0.9, B[3], tv, 255, 0, 0, 255, KIND.top, w); emit(rim[k], l1, rim[k + 1]); emit(rim[k], l0, l1);
        if (A[3] + B[3] < -0.3) continue;
        const v = (P, y, sh) => vert(P[0], y, P[1], P[2], 0.1, P[3], tv, 0, 0, 0, sh, KIND.side, w), a0 = v(A, H - 0.08, 255), b0 = v(B, H - 0.08, 255), a1 = v(A, 0, 120), b1 = v(B, 0, 120); emit(a0, b1, b0); emit(a0, a1, b1);
      }
    }
  };
  for (let j = 0; j < CELL; j++) for (let i = 0; i < CELL; i++) {
    const w = sol(i, j);
    if (!w) { fillet(i, j); continue; }
    const def = WALLS[w], sq = !!def.square, tx = X0 + i, tz = Z0 + j, cx = tx + 0.5, cz = tz + 0.5;
    const e = sq ? 0.5 : 0.46, r = sq ? 0.06 : w === W.vault ? 0.16 : 0.42, amp = sq ? 0 : w === W.vault ? 0.02 : w === W.blank ? 0.03 : 0.12, bev = sq ? 0.06 : 0.11;
    const tv = hash(tx, tz, 77) * 255, H = WALL_H + (sq ? 0 : (hash(tx, tz, 78) - 0.5) * 0.1);
    const Hc = H + (sq ? 0 : 0.05);
    for (let q = 0; q < 4; q++) {
      const sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1;
      const h = sol(i + sx, j) > 0, v = sol(i, j + sz) > 0, d = sol(i + sx, j + sz) > 0;
      const flip = sx * sz < 0;
      const emit = (a, b, c) => flip ? tri(a, c, b) : tri(a, b, c);
      const pts = quarter(h, v, d, e, r);
      const cen = vert(cx, Hc, cz, 0, 1, 0, tv, 0, 0, 0, 255, KIND.top, w);
      const topV = (u, vv) => vert(cx + sx * u, WALL_H, cz + sz * vv, 0, 1, 0, tv, 0, 0, 0, 255, KIND.top, w);
      if (!pts.length) { const a = topV(0.5, 0), b = topV(0.5, 0.5), c = topV(0, 0.5); emit(cen, b, a); emit(cen, c, b); continue; }
      const rows = pts.map(p => {
        let x = cx + sx * p[0], z = cz + sz * p[1];
        const nx = sx * p[2], nz = sz * p[3];
        if (amp) { const dx = vnoise(x * 1.9, z * 1.9, seed + 5) * amp, dz = vnoise(x * 1.9 + 40, z * 1.9, seed + 6) * amp; x += dx; z += dz; }
        return [x, z, nx, nz];
      });
      // Cap: fan from the tile centre out to the bevelled rim.
      const rim = rows.map(p => vert(p[0] - p[2] * bev, H, p[1] - p[3] * bev, p[2] * 0.25, 1, p[3] * 0.25, tv, 0, 0, 0, 255, KIND.top, w));
      let prev = h ? topV(0.5, 0) : -1;
      if (prev >= 0) emit(cen, rim[0], prev);
      for (let k = 0; k < rim.length - 1; k++) emit(cen, rim[k + 1], rim[k]);
      if (v) { const last = topV(0, 0.5); emit(cen, last, rim[rim.length - 1]); }
      // Lip and faces. Only what the camera can see: nothing pointing north.
      for (let k = 0; k < rows.length - 1; k++) {
        const A = rows[k], B = rows[k + 1];
        const l0 = vert(A[0], H - bev * 0.7, A[1], A[2], 0.9, A[3], tv, 255, 0, 0, 255, KIND.top, w), l1 = vert(B[0], H - bev * 0.7, B[1], B[2], 0.9, B[3], tv, 255, 0, 0, 255, KIND.top, w);
        emit(rim[k], rim[k + 1], l1); emit(rim[k], l1, l0);
        if (A[3] + B[3] < -0.3) continue;
        const ys = sq ? [0, H - bev * 0.7] : [0, 0.42, H - bev * 0.7];
        let pa = -1, pb = -1;
        for (let y = ys.length - 1; y >= 0; y--) {
          const out = sq ? 0 : y === 0 ? 0.05 : 0, tilt = sq ? 0 : (hash(Math.round(A[0] * 9), Math.round(A[1] * 9), y) - 0.5) * 0.7;
          const sh = y === 0 ? 120 : y === ys.length - 1 ? 255 : 215;
          const mk = P => vert(P[0] + P[2] * out, ys[y], P[1] + P[3] * out, P[2] + tilt, 0.1, P[3] + Math.abs(tilt) * 0.3, tv, 0, 0, 0, sh, KIND.side, w);
          const na = mk(A), nb = mk(B);
          if (pa >= 0) { emit(pa, pb, nb); emit(pa, nb, na); }
          pa = na; pb = nb;
        }
      }
    }
  }
  if (nv >= MAXV || ni >= MAXI) throw new Error('wall cell overflow');
  return { vertices: buf.slice(0, nv * STRIDE), indices: IDX.slice(0, ni), count: ni, deco: decorate(world, X0, Z0) };
}

// Ground dressing: never stored, always the same for the same tile.
function decorate(world, X0, Z0) {
  const out = [], s = world.seed;
  for (let j = 0; j < CELL; j++) for (let i = 0; i < CELL; i++) {
    const x = X0 + i, z = Z0 + j, wl = world.wall(x, z), h = hash(x, z, s + 400), land = z < SHORE || (z >= ISLE_Z && world.isle !== 'mine');
    if (wl) {
      if (WALLS[wl].square && wl !== W.old || world.wall(x, z + 1)) continue; const v = Math.floor(hash(x, z, s + 431) * 3), lush = vnoise(x / 4, z / 4, s + 432);
      if (wl === W.old) { if (h < 0.5) out.push({ mesh: 'weed' + v, x: x + 0.5, y: WALL_H, z: z + 1, ry: 0, s: 1, wall: 1 }); continue; }
      if (world.wall(x - 1, z) && world.wall(x + 1, z) && h < 0.22 + Math.max(0, lush)) out.push({ mesh: (land ? 'ivy' : 'weed') + v, x: x + 0.5, y: WALL_H, z: z + 1.02, ry: 0, s: 1, wall: 1 });
      continue;
    }
    if (world.obj(x, z) || world.solidAt(x, z) || world.roofed(x, z)) continue;
    const f = world.floor(x, z), clump = vnoise(x / 4, z / 4, s + 405);
    const put = (mesh, sc = 1, dx = hash(x, z, s + 401), dz = hash(x, z, s + 402)) => out.push({ mesh, x: x + 0.15 + dx * 0.7, z: z + 0.15 + dz * 0.7, ry: hash(x, z, s + 403) * 6.28, s: sc * (0.8 + hash(x, z, s + 404) * 0.45) });
    if (f === F.turf) { if (h < 0.1 + Math.max(0, clump) * 0.8) put('tuftsea'); else if (h > 0.97) put('thrift'); if (hash(x, z, s + 410) < clump * 0.7) put('tuftsea', 0.85, hash(x, z, s + 411), hash(x, z, s + 412)); }
    else if (f === F.heather) { if (h < 0.34 + Math.max(0, clump) * 0.5) put('ling'); else if (h < 0.5) put('tuftdry'); }
    else if (f === F.dirt) { if (h < 0.05 + Math.max(0, clump) * 0.14) put(h < 0.03 ? 'pebbles' : 'tuftdry'); }
    else if (f === F.shingle) { if (h < 0.24) put('pebbles'); }
    else if (f === F.sand) { if (h < 0.022) put('shellbits'); else if (h < 0.04) put('pebbles'); else if (h < 0.05 + Math.max(0, clump) * 0.24) put('wrackbits'); }
    else if (f === F.mud) { if (h < 0.05 + Math.max(0, clump) * 0.4) put('eelgrass'); else if (h > 0.97) put('wormcast'); }
    else if (f === F.tile || f === F.mosaic) { if (h < 0.08) put('rubble'); else if (h > 0.95) put('eelgrass'); }
    else if (f === F.ash) { if (h < 0.03) put('rubble', 0.8); else if (h > 0.985) put('bonebits'); }
    else if (f === F.guano) { if (h < 0.03) put('shellbits'); else if (h < 0.05) put('wrackbits'); else if (h > 0.975) put('thrift'); }
    else if (f === F.needles) { if (h < 0.05 + Math.max(0, clump) * 0.2) put('tuftdry'); else if (h > 0.96) put('pebbles', 0.8); }
    else if (f === F.basalt || f === F.blot) { if (h < 0.05 + Math.max(0, clump) * 0.35) put('tubeworm'); else if (h > 0.985) put('bonebits'); }
  }
  return out;
}
