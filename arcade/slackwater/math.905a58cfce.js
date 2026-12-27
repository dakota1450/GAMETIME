// Numbers, noise and small matrices shared by everything.

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export const sign = v => v < 0 ? -1 : 1;
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = list => list[Math.floor(Math.random() * list.length)];
export function angleDelta(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
  return d;
}
export const turn = (a, b, rate, dt) => a + angleDelta(a, b) * (1 - Math.exp(-rate * dt));

// Integer hash -> [0,1). Same answer on every machine, so a seed is a world.
export function hash(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647 - 95);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

export function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let u = x - xi, v = y - yi;
  u = u * u * u * (u * (u * 6 - 15) + 10);
  v = v * v * v * (v * (v * 6 - 15) + 10);
  const fx = x - xi, fy = y - yi, a = lean(xi, yi, s, fx, fy), b = lean(xi + 1, yi, s, fx - 1, fy), c = lean(xi, yi + 1, s, fx, fy - 1), d = lean(xi + 1, yi + 1, s, fx - 1, fy - 1), p = lerp(a, b, u), q = lerp(c, d, u);
  return 1.5 * lerp(p, q, v);
}
const lean = (ix, iy, s, dx, dy) => { const a = hash(ix, iy, s) * TAU; return Math.cos(a) * dx + Math.sin(a) * dy; };

export function fbm(x, y, s = 0, oct = 4) {
  let a = 0.5, f = 1, t = 0;
  for (let i = 0; i < oct; i++) { t += a * vnoise(x * f, y * f, s + i * 17); a *= 0.5; f *= 2.03; }
  return t;
}

export class RNG {
  constructor(seed) { this.s = seed >>> 0 || 1; }
  next() {
    this.s = (this.s + 0x6D2B79F5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + this.next() * (b - a); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  pick(l) { return l[Math.floor(this.next() * l.length)]; }
  chance(p) { return this.next() < p; }
}

// Drawing a frame takes a couple of thousand matrices, none of which outlives it. Between lend() and back() they come off this
// pile and go back on it, and nobody has to sweep up. Anything made at any other time is its own.
const pile = Array.from({ length: 8192 }, () => [1.5, 0, 0, 0, 0, 1.5, 0, 0, 0, 0, 1.5, 0]); let lent = pile.length;
const fresh = () => lent < pile.length ? pile[lent++] : new Array(12);

// 3x4 affine matrices stored as 12 floats, row-major. Small enough to go
// straight into instance attributes.
export const M = {
  lend() { lent = 0; }, back() { lent = pile.length; },
  ident: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
  mul(a, b) {
    const o = fresh();
    for (let i = 0; i < 12; i += 4) {
      const p = a[i], q = a[i + 1], r = a[i + 2];
      o[i] = p * b[0] + q * b[4] + r * b[8]; o[i + 1] = p * b[1] + q * b[5] + r * b[9]; o[i + 2] = p * b[2] + q * b[6] + r * b[10]; o[i + 3] = p * b[3] + q * b[7] + r * b[11] + a[i + 3];
    }
    return o;
  },
  // translate * rotateY * rotateX * rotateZ * scale: the order every limb uses.
  trs(x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const cy = Math.cos(ry), Sy = Math.sin(ry), cx = Math.cos(rx), Sx = Math.sin(rx), cz = Math.cos(rz), Sz = Math.sin(rz);
    const o = fresh();
    o[0] = (cy * cz + Sy * Sx * Sz) * sx; o[1] = (-cy * Sz + Sy * Sx * cz) * sy; o[2] = Sy * cx * sz; o[3] = x;
    o[4] = cx * Sz * sx; o[5] = cx * cz * sy; o[6] = -Sx * sz; o[7] = y;
    o[8] = (-Sy * cz + cy * Sx * Sz) * sx; o[9] = (Sy * Sz + cy * Sx * cz) * sy; o[10] = cy * cx * sz; o[11] = z;
    return o;
  },
  point(m, x, y, z) {
    return [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
  },
  dir(m, x, y, z) {
    const r = [m[0] * x + m[1] * y + m[2] * z, m[4] * x + m[5] * y + m[6] * z, m[8] * x + m[9] * y + m[10] * z];
    const l = Math.hypot(r[0], r[1], r[2]) || 1;
    return [r[0] / l, r[1] / l, r[2] / l];
  },
};

export const hex = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
export const mixHex = (a, b, t) => {
  const A = hex(a), B = hex(b);
  return A.map((v, i) => Math.round(lerp(v, B[i], t) * 255)).reduce((n, v) => n << 8 | v, 0);
};
