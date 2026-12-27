// Things that you made, stood about the town, and what the air is like when there are enough of them.
import { M, hex, clamp, TAU, hash, rand, pick } from 'slackwater/math.js';
import { ITEMS } from 'slackwater/items.js';
import { NAT } from 'slackwater/natures.js';
import { SHORE } from 'slackwater/defs.js';
import { DOORS, DKEYS } from 'slackwater/abroad.js';
const sin = Math.sin;
export function abroadgoods(def) {
  const box = (b, x, y, z, w, h, d, c, bv = 0.012, g = 0, ry = 0, rx = 0, rz = 0) => b.color(c, g).at(x, y, z, q => q.box(w, h, d, bv), ry, rx, rz), WD = 0x8a6450, WL = 0xa87a62, DK = 0x4e3a40, CR = 0xf3e6cc, CL = 0x3e6e6a;
  // a box turned over, with a cloth on it and a card propped against it
  def('ab_step', b => { for (const s of [-1, 1]) for (const t of [-1, 1]) box(b, s * 0.17, 0, t * 0.12, 0.05, 0.22, 0.05, DK, 0.008); for (let i = 0; i < 3; i++) box(b, 0, 0.03 + i * 0.068, 0.15, 0.4, 0.052, 0.024, i % 2 ? WL : WD, 0.006); for (const s of [-1, 1]) box(b, s * 0.2, 0.05, 0, 0.02, 0.15, 0.27, WD, 0.006); box(b, 0, 0.22, 0, 0.44, 0.035, 0.34, WL, 0.01); box(b, 0, 0.255, 0, 0.32, 0.012, 0.36, CL, 0.004); box(b, 0, 0.2, 0.182, 0.32, 0.06, 0.012, CL, 0.004); for (let i = 0; i < 5; i++) box(b, -0.128 + i * 0.064, 0.17, 0.182, 0.03, 0.035, 0.01, 0xb8945a, 0.002); box(b, 0.15, 0.02, 0.2, 0.1, 0.09, 0.012, CR, 0.002, 0.15, 0.1, -0.25); box(b, 0.15, 0.06, 0.21, 0.06, 0.012, 0.006, 0x6a5648, 0.001, 0, 0.1, -0.25); });
}
// [how often, colours, rise, wind, pull, sway, life, size]
const AIR = {
  b: [9, [0xfff0b0, 0xffe07a], 0.12, 0.15, 0, 0.3, 2.6, [4, 5, 6], 1], w: [9, [0xffb06a, 0xf0793a], 0.35, 0.08, 0, 0.4, 2.6, [4, 5], 1], s: [7, [0xf6b8c8, 0xfbe4ea], -0.32, 0.3, 0, 0.9, 5, [6, 7]], f: [6, [0xf6ecdc, 0xe6cfae], -0.12, 0.22, 0, 1.1, 6, [6, 7]], q: [9, [0xa6d05a, 0xd8b84a, 0xc87a3a], -0.18, 2.3, 0, 0.7, 2.4, [6, 7]], l: [0, [], 0, 0, 0, 0, 0, [0]],
  d: [7, [0x4a6fd0, 0x7a9af0], 0.06, 0.05, 0, 0.2, 4, [6, 9], 1], c: [10, [0xe8f8ff, 0x9adcf0], -0.35, 0.12, 0, 0.5, 4.5, [4, 5], 1], a: [9, [0xd8f4ee, 0x8ad8c8], -0.05, 1.3, 0.12, 0.2, 2.6, [4, 5]], h: [6, [0xffffff, 0xffc8c0], 0, 0, 0, 0, 0.5, [8, 10], 1], o: [8, [0xe0c898, 0xf0dcb0], 0.05, 0.1, 0, 0.6, 5, [4, 5]], u: [4, [0xc8c0e0, 0x9a92b8], -0.1, 0.03, 0, 0.3, 7, [5, 6]], x: [7, [0xb06ae0, 0x7a4ad0, 0xe0a0ff], 0.45, -0.12, 0, 1.4, 3.6, [6, 8], 1],
};
const tnt = {}, tint = k => tnt[k] ||= hex(parseInt(NAT[k].col.slice(1), 16));
export function drawAbroad(r, v, t, g, see) {
  const O = g.doors9; if (!O || !v.scene) return; const s = g.held(), W = s && ITEMS[s.id].ware, T = g.target?.kind === 'doors9' ? g.target.k : null, eve = v.scene.eve; let i = 0;
  for (const k of DKEYS) {
    const D = DOORS[k], e = O.at[k]; i++; if ((!e && !W) || !see(D.x, D.z) || !g.doorOpen(k)) continue; const hot = T === k ? 3 : 0;
    if (!e) { r.draw('ab_step', M.trs(D.x, 0, D.z, 0, 0, 0, 1.15), 0, [0.75, 0.95, 0.8], 0, hot, 0, 0.45 + 0.12 * sin(t * 4 + i)); continue; }
    const it = ITEMS[e.id], T9 = it.ware.T, J = O.jump?.k === k ? clamp((t - O.jump.t) / 0.5) : 1, up = J < 1 ? sin(J * Math.PI) * 0.35 : 0, sq = J < 1 ? 1 + sin(J * Math.PI * 3) * 0.14 * (1 - J) : 1, spin = { top: t * 7, vane: sin(t * 0.7 + i) * 0.9, sky: t * 0.3 }[it.ware.p] ?? 0.25 * sin(i * 3.1);
    r.blob(D.x, D.z, 0.32, 0.9); r.draw('ab_step', M.trs(D.x, 0, D.z, 0, 0, 0, 1.15), 222 + (i % 8), null, 0, hot); r.draw(it.mesh, M.trs(D.x, 0.3 + up, D.z - 0.01, spin, 0, it.ware.p === 'bell' ? sin(t * 2.2 + i) * 0.05 : 0, 1.3 / sq, 1.3 * sq, 1.3 / sq), 222 + (i % 8), null, 0, hot);
    if (T9.lead && Math.random() < 0.012) g.fx.add({ x: D.x + rand(-0.15, 0.15), y: 0.5, z: D.z + 0.05, vx: rand(-0.05, 0.05), vy: rand(0.15, 0.35), vz: 0, g: 0, life: 1.1, s: 3, c: tint(T9.lead), k: 1, sway: 0.4, a: 0.9 }); if (!e.seen) v.sparkle(D.x, 0.75, D.z, 1, t, i);
    const lit = it.tags?.includes('light') || it.ware.n.b > 3 || it.ware.n.w > 5; if (lit && eve > 0.25) { const c = tint(T9.lead || 'b'), q = (eve - 0.25) * (0.85 + 0.08 * sin(t * 9 + i * 3)); v.lamp(D.x, D.z + 0.2, [0.5 + c[0] * 0.6, 0.35 + c[1] * 0.45, 0.2 + c[2] * 0.4, 3.4], q, 0.25); }
  }
}
// The air. Only in the town, only out of doors, and never much of it.
export function townAir(g, v, dt) {
  const T = g.town9?.(), p = g.player; if (!T?.lv || g.voy.away || p.z > SHORE + 2 || p.z < 20 || g.under > 0.1) return; const A = AIR[T.k], w = g.weather; if (w === 'storm' || w === 'rain') return; const HX = v.r.W / 48 + 1, HZ = v.r.H / 48 + 1;
  if (T.k === 'l') { g.air9 = (g.air9 ?? 3) - dt; if (g.air9 < 0) { g.air9 = rand(2.5, 6) / T.lv; const L = Object.keys(g.doors9.at).map(k => DOORS[k]).filter(D => Math.abs(D.x - p.x) < HX && Math.abs(D.z - p.z) < HZ); if (L.length) { const D = pick(L); g.fx.ring(D.x, D.z, 0xe0a02c, 0.9, 0.5); g.fx.text(D.x, 0.95, D.z, pick(['clang', 'ting', 'dong', 'hoy', 'ding', 'tarara']), { c: NAT.l.col, size: 13 + T.lv, life: 1.1 }); g.sound('count', D.x, D.z, 0.18, { pitch: rand(0.5, 1.3) }); } } return; }
  if (Math.random() > A[0] * T.lv * dt * 0.75) return; const x = p.x + rand(-HX, HX), z = p.z + rand(-HZ, HZ); if (z > SHORE + 1 || g.world.roofed(Math.floor(x), Math.floor(z))) return; const fall = A[2] < 0;
  g.fx.add({ x, y: fall ? rand(1.2, 2.6) : rand(0.1, 0.9), z, vx: A[3] + rand(-0.06, 0.06), vy: A[2] * rand(0.8, 1.2), vz: rand(-0.05, 0.05), g: A[4], life: A[6] * rand(0.8, 1.2), s: pick(A[7]), c: pick(A[1]), k: A[8] ? 1 : 0, sway: A[5], a: 0.9 });
}
// And the light, which takes a little of the colour. In the streets, not on the sand or up on the hill.
export function townTint(g) { const T = g.town9?.(), p = g.player; if (!T?.lv || !p || g.voy.away || p.z > SHORE + 8 || p.z < 22) return null; const c = tint(T.k), m = (c[0] + c[1] + c[2]) / 3, k = 0.075 * T.lv; return c.map(v => 1 + (v / m - 1) * k); }
