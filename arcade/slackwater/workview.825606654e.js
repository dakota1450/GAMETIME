// A machine is asleep, or at work, or holding something out to you, and you ought to be able to tell which from across the room.
import { M, clamp, lerp, hash } from 'slackwater/math.js';
import { ITEMS, RECIPES, MACH, OBJ } from 'slackwater/items.js';
const sin = Math.sin, PI = Math.PI;
const COLD = { c: [0.66, 0.67, 0.8], g: -1 }, WARM = { c: [1.14, 1.07, 0.97], g: 0.35 }, REST = { c: [0.92, 0.92, 0.97], g: -0.75 };
const HAND = new Set(['bench', 'stove']); // these are only ever as busy as you are
export const TAKES = 1.5; // how long a thing made by hand stays on the bench before it is in your pack

export function workmesh(def) {
  const plate = (b, c, w, h, r, z) => { b.color(c, c === 0x160e1e ? 0 : 0.25); b.at(0, 0, z, q => q.box(w - r * 2, h, 0.03)); b.at(0, r, z, q => q.box(w, h - r * 2, 0.03)); };
  def('readytag', b => { plate(b, 0x160e1e, 0.74, 0.82, 0.09, 0); b.color(0x160e1e).at(0, -0.13, 0, q => q.box(0.2, 0.15, 0.03)).at(0, -0.21, 0, q => q.box(0.1, 0.1, 0.03)); b.at(0, 0.055, 0, q => { plate(q, 0xf4e8cc, 0.65, 0.71, 0.06, 0.03); }); b.color(0xf4e8cc, 0.25).at(0, -0.06, 0.03, q => q.box(0.11, 0.13, 0.03)); });
  def('readypip', b => { b.color(0x160e1e).at(0, 0, 0, q => q.box(0.2, 0.26, 0.03)); b.color(0xffb52e, 1).at(0, 0.055, 0.03, q => q.box(0.115, 0.15, 0.03)); });
  def('gauge', b => { b.color(0x160e1e).box(0.7, 0.13, 0.03); b.color(0x4a3a48).at(0, 0.035, 0.03, q => q.box(0.62, 0.06, 0.02)); });
  def('gauge_x', b => { b.color(0xffb52e, 1).at(0.5, 0, 0, q => q.box(1, 0.06, 0.02)); });
}
// asleep 0, at work 1, stopped with its hands full 2, resting with something to give you 3, never sleeps 4
export const stateOf = (o, d = OBJ[o.id]) => HAND.has(o.id) ? 4 : !MACH[o.id] ? -1 : d.passive || o.id === 'broodlamp' ? 4 : o.q?.length ? o.stuck ? 2 : 1 : o.tray ? 1 : o.out?.length ? 3 : 0;
export const doneness = o => { const R = o.q?.length && RECIPES[o.q[0]]; return R ? clamp(1 - (o.t ?? R.t) / R.t) : 0; };
const tall = new Map(), topOf = (r, mesh) => { let y = tall.get(mesh); if (y === undefined) { const v = r.meshes[mesh]?.src?.v; y = 0.9; if (v) { y = 0; for (let i = 1; i < v.length; i += 3) if (v[i] > y) y = v[i]; } tall.set(mesh, y); } return y; };

// Called before the body is drawn. Sets the light it stands in, and says how it is breathing.
export function wake(v, r, x, z, o, d, time) {
  const s = stateOf(o, d), key = x + ',' + z, L = v.moods ||= new Map(); let m = L.get(key); if (s < 0) return null; if (!m || m.o !== o) L.set(key, m = { o, s, t: time - 9, k: s === 1 || s === 4 ? 1 : 0, out: o.out?.length || 0, rt: time - 9 });
  if (m.s !== s) { m.s = s; m.t = time; } const n = o.out?.reduce((a, e) => a + e.n, 0) || 0; if (n > m.out) m.rt = time; m.out = n; m.k += ((s === 1 ? 1 : 0) - m.k) * 0.12; m.top = topOf(r, d.mesh);
  const hand = HAND.has(o.id), busy = hand && o._c && time - o._c[0] < TAKES, T = time * (1 + (o.lv || 0) * 0.4) + hash(x, z, 9) * 10; m.busy = busy;
  r.tone = hand ? busy ? WARM : null : s === 0 ? COLD : s === 1 ? WARM : s === 4 ? null : REST;
  const kick = time - m.t < 0.45 && s === 1 ? sin((time - m.t) * 22) * Math.exp(-(time - m.t) * 7) * 0.16 : 0, chug = s === 1 ? sin(T * 8.5) * 0.017 + Math.max(0, sin(T * 4.25)) ** 6 * 0.035 : busy ? sin(time * 24) * 0.02 : 0; m.sq = kick + chug; m.lean = s === 1 ? sin(T * 17) * 0.006 : 0; return m;
}
// And after: the light it gives off, what is waiting to go in, and what has come out.
export function tell(v, r, cx, cz, x, z, o, d, time, id, m, hover) {
  r.tone = null; const g = v.g, fx = g?.fx, h = hash(x, z, 9), p = v.eye, far = p ? Math.hypot(p.x - cx, p.z - cz) : 9, R = o.q?.length && RECIPES[o.q[0]];
  if (m.s === 1) {
    const W = v.world.rooms.work, back = W && x >= W.x0 && x <= W.x1 && z >= W.z0 && z <= W.z1, beat = back ? sin(time * 4.25 + h * 40) : 0;
    v.lamp(cx, cz + 0.45, [1.0, 0.68, 0.32, d.light ? 3.4 : 2.5], (0.5 + 0.09 * sin(time * 11 + h * 40) + 0.05 * sin(time * 27) + (back ? 0.13 + 0.12 * beat : 0)) * m.k, 0.35);
    if (back) {
      const u = (time * 0.91 + h) % 1;
      r.blob(cx + beat * 0.12, cz - 0.28, 0.48 + beat * 0.05, 0.55);
      if (m.vent !== undefined && u < m.vent) for (let i = 0; i < 3; i++) fx?.add({ x: cx + 0.14 * beat, y: m.top, z: cz, vx: 0.12 * (i - 1), vy: 0.52 + i * 0.18, vz: -0.14, g: 0, life: 0.83 + i * 0.17, s: 3 + i, c: i ? 0xffecd4 : 0xbcd4dc, k: 1 });
      m.vent = u;
    } else if (Math.random() < 0.045) v.puffs.push([cx + (Math.random() - 0.5) * 0.24, m.top * 0.92, cz - 0.05]);
    // the next few lots of whatever it eats, by its feet, and one on its way in
    if (R) { let n = 0; for (let i = 1; i < o.q.length && n < 3; i++, n++) { const id1 = Object.keys(RECIPES[o.q[i]].in).find(k => ITEMS[k]); if (id1) r.draw(ITEMS[id1].mesh, M.trs(cx - 0.42 + n * 0.17, 0.02 + (n === 1 ? 0.03 : 0), cz + 0.5, n * 2.1 + h * 6, 0, 0, 0.4), id + 11 + n); } }
    const at = doneness(o), I = R && Object.keys(R.in).filter(k => ITEMS[k]); if (R && I.length && at < 0.24) { const u = clamp(at / 0.24), e = u * u * (3 - 2 * u); r.draw(ITEMS[I[0]].mesh, M.trs(lerp(cx - 0.36, cx, e), lerp(0.2, m.top * 0.72, e) + sin(u * PI) * 0.4, lerp(cz + 0.52, cz + 0.12, e), u * 5, 0, 0, 0.46 * (1 - u * 0.55)), id + 10); }
    if (far < 5.5 && R) { r.draw('gauge', M.trs(cx, 0.02, cz + 0.72), id + 14); r.draw('gauge_x', M.trs(cx - 0.31, 0.055, cz + 0.755, 0, 0, 0, Math.max(0.02, 0.62 * at), 1, 1), id + 14); }
  } else if (m.s === 4 && m.busy) { // by hand: it is knocked together in front of you, and then it is yours
    const u = (time - o._c[0]) / TAKES, it = ITEMS[o._c[1]], k = clamp(u * 1.7), up = clamp((u - 0.72) / 0.28); if (it) r.draw(it.mesh, M.trs(cx, m.top * 0.86 + up * 0.75 + Math.abs(sin(time * 15)) * 0.05 * (1 - k), cz + 0.12, time * 2.4 * (1 - up * 0.5), 0, 0, (it.obj ? 0.34 : 0.6) * (0.35 + 0.65 * k) * (1 - up * 0.5)), id + 9, null, k < 1 ? 0.35 * (1 - k) : 0, 1);
    if (k < 1 && Math.random() < 0.4) fx?.chips(cx + (Math.random() - 0.5) * 0.4, m.top * 0.9, cz + 0.15, [0xf0d0a0, 0xffe27a, 0xd8c0b0][Math.floor(Math.random() * 3)], 1, 0, 0.3, 0.6); v.lamp(cx, cz + 0.4, [1.0, 0.76, 0.42, 2.4], 0.5 * (1 - up), 0.35);
  }
  const E = o.out?.[0]; if (!E || !ITEMS[E.id]) return; const it = ITEMS[E.id], a = time - m.rt, pop = a < 0.5 ? 1 + sin(a * 20) * Math.exp(-a * 7) * 0.5 : 1, k = Math.min(1, a * 9) * pop, y = m.top + 0.18 + sin(time * 2.6 + h * 9) * 0.035, tilt = a < 0.6 ? sin(a * 26) * 0.18 * Math.exp(-a * 6) : 0, B = M.trs(cx, y, cz + 0.05, 0, 0, tilt, k * (hover ? 0.91 : 0.58));
  r.draw('readytag', B, id + 12, m.s === 2 ? [1, 0.62, 0.5] : null); r.draw(it.mesh, M.mul(B, M.trs(0, 0.55, 0.2, 0.5 + sin(time * 1.1 + h * 5) * 0.35, 0.12, 0, it.obj ? 0.3 : it.furniture ? 0.32 : 0.6)), id + 13);
  if (o.fresh || m.s === 2) r.draw('readypip', M.mul(B, M.trs(0.33, 0.54, 0.05, 0, 0, 0, 0.9 + 0.12 * sin(time * 5))), id + 14, m.s === 2 ? [1, 0.45, 0.35] : null);
}
