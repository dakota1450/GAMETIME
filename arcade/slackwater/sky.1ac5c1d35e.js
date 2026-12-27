// Things that go up. Squibs, rockets, lanterns, and one very expensive flower.
import { M, TAU, rand, pick, hex, clamp } from 'slackwater/math.js';
import { ITEMS } from 'slackwater/items.js';
const COLS = [[0xff6a5a, 0xffd0a0], [0x7ae0e8, 0xe8ffff], [0xffd24a, 0xfff4c0], [0xc88aff, 0xf0e0ff], [0x8af08a, 0xf0ffd0]];
export class Sky {
  constructor(g) { this.g = g; this.up = []; this.lan = []; this.fl = []; }
  clear() { this.up.length = this.lan.length = this.fl.length = 0; }
  // kind: 1 squib, 2 rocket, 3 lantern, 4 the flower.
  launch(kind, x, z, o = {}) {
    const g = this.g; if (kind === 1) { for (let i = 0; i < 5; i++) this.up.push({ k: 1, x: x + rand(-0.5, 0.5), z: z + 0.5 + rand(-0.3, 0.3), t: -i * rand(0.09, 0.16) }); g.sound('fizz', x, z, 0.6); return; }
    if (kind === 3) { this.lan.push({ x, z, y: 0.6, t: 0, vx: rand(0.1, 0.35), vz: rand(-0.25, -0.05), p: rand(6), life: o.life || 26, s: rand(0.9, 1.15) }); g.sound('ignite', x, z, 0.5); return; }
    this.up.push({ k: kind, x, z, x0: x, z0: z, t: -0.25, life: kind === 4 ? 1.5 : rand(0.8, 1.05), top: kind === 4 ? 5 : rand(3.4, 4.6), dx: o.dx ?? rand(-0.8, 0.8), dz: o.dz ?? rand(-1.6, -0.6), c: o.c ?? Math.floor(rand(COLS.length)) }); g.sound('fizz', x, z, 0.7);
  }
  burst(q) {
    const g = this.g, fx = g.fx, big = q.k === 4, [a, b] = COLS[q.c], y = q.top, n = big ? 190 : 110, sp = big ? 6.2 : 4.8, shape = Math.random(); g.sound(big ? 'bigboom' : 'boom', q.x, q.z, 1); g.punch = Math.max(g.punch || 0, big ? 0.9 : 0.35); this.fl.push({ x: q.x, z: q.z, t: 0, c: hex(a), r: big ? 16 : 10, life: big ? 1.6 : 0.9 }); fx.glow(q.x, y, q.z, b, big ? 220 : 130, 0.35);
    for (let i = 0; i < n; i++) { const u = i / n * TAU, v = Math.acos(1 - 2 * ((i * 0.618) % 1)), s = sp * (shape < 0.3 ? (i % 2 ? 1 : 0.55) : rand(0.85, 1.05)); fx.add({ x: q.x, y, z: q.z, vx: Math.cos(u) * Math.sin(v) * s, vy: Math.cos(v) * s * 0.9, vz: Math.sin(u) * Math.sin(v) * s * 0.6, g: 1.1, drag: 2.4, life: rand(0.8, big ? 2.6 : 1.7), s: pick([1, 1.4, 2]), c: i % 3 ? a : b, k: 1, streak: 1 }); } fx.ring(q.x, q.z, a, big ? 3.4 : 2.2, 0.5, 0.1, y);
    if (big) { for (let j = 0; j < 6; j++) this.up.push({ k: 5, x: q.x + Math.cos(j / 6 * TAU) * 2.6, z: q.z + Math.sin(j / 6 * TAU) * 1.4, y: y - 0.4 + rand(-0.5, 0.5), t: -0.45 - j * 0.09, c: (q.c + 1 + j) % COLS.length }); } g.life?.scare(q.x, q.z, 14);
  }
  update(dt) {
    const g = this.g, fx = g.fx; if (this.up.length) this.up = this.up.filter(q => { q.t += dt; if (q.t < 0) return true; if (q.k === 1) { fx.sparks(q.x, 0.15, q.z, pick([0xffe27a, 0xff8a5a, 0xf0f0ff]), 9, 0.8); fx.dust(q.x, q.z, 0x9a90a4, 2); g.sound('snapper', q.x, q.z, 0.7); return false; } if (q.k === 5) { q.top = q.y; q.k = 2; this.burst(q); return false; } const u = q.t / q.life; if (u >= 1) { this.burst(q); return false; } const e = 1 - (1 - u) ** 2; q.y = q.top * e; q.x = q.x0 + q.dx * e; q.z = q.z0 + q.dz * e; fx.add({ x: q.x, y: q.y, z: q.z, vx: rand(-0.3, 0.3), vy: -1, vz: 0, g: 1, life: rand(0.25, 0.6), s: 2, c: pick([0xffd090, 0xff9a50]), k: 1 }); return true; });
    if (this.lan.length) this.lan = this.lan.filter(q => { q.t += dt; q.y += dt * Math.min(0.6, 0.15 + q.t * 0.1); q.x += (q.vx + Math.sin(q.t * 0.7 + q.p) * 0.12) * dt; q.z += q.vz * dt; return q.t < q.life && q.y < 15; }); if (this.fl.length) this.fl = this.fl.filter(q => (q.t += dt) < q.life);
  }
  draw(r, v, time, see) {
    for (const q of this.lan) { const f = clamp((q.life - q.t) / 4) * clamp(q.t * 3); if (!see(q.x, q.z - q.y * 0.6)) continue; r.draw('skylan', M.trs(q.x, q.y, q.z, q.t * 0.4 + q.p, 0, Math.sin(q.t * 1.2 + q.p) * 0.1, q.s * (0.55 + 0.45 * f)), 204, [1, 0.95, 0.9], 0, 0, 0.9, 1 - f); if (q.y < 6) v.lamp(q.x, q.z, [1, 0.62, 0.26, 3.2 + q.y * 0.5], f * 0.55 * clamp(1.3 - q.y / 6), 0.2); r.part(q.x, q.y + 0.15, q.z, 26 * q.s, 1, 0.66, 0.3, 0.32 * f, 3); }
    for (const q of this.fl) { const k = (1 - q.t / q.life) ** 1.5; v.lamp(q.x, q.z + 1, [...q.c, q.r], k * 1.1, 0.1); }
  }
  // Holding one and pressing: it needs a sky.
  light(s) {
    const g = this.g, p = g.player, k = ITEMS[s.id].boom; if (!k) return false; if (g.under > 0.4) { g.hint('It has gone soggy just thinking about it.', 'boomwet'); return true; } if (g.world.roofed(Math.floor(p.x), Math.floor(p.z))) { g.hint('Not under a roof. It says so on the side, in red.', 'boomroof'); g.sound('deny'); return true; } if (g.time - (this.last ?? -9) < 0.45) return true; this.last = g.time;
    const a = p.a, x = p.x + Math.sin(a) * 0.8, z = p.z + Math.cos(a) * 0.8; this.launch(k, x, z); if (--s.n <= 0) g.inv[g.sel] = null; p.sqv += 2; g.count('boom' + k); g.ui?.dirty(); const dark = g.hour > 19 || g.hour < 5;
    if (k > 1 && dark && g.did.showDay !== g.day && p.z < 62) { g.did.showDay = g.day; const n = g.town.list.filter(f => !f.inn && Math.hypot(f.x - p.x, f.z - p.z) < 16); for (const f of n) g.hearts2?.(f.id, k === 4 ? 6 : 3); g.shop.standing += k === 4 ? 12 : 4; g.xp('keeper', k === 4 ? 60 : 18); g.hint(k === 3 ? 'Windows open along the street, one after another, to watch it go.' : 'Every window on the hill has a face in it.', 'show' + g.day); } return true;
  }
}
