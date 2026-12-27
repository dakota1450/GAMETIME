// Chips, sparks, ink, numbers. Everything that says "that landed".
import { M, TAU, rand, pick, hex, clamp, lerp } from 'slackwater/math.js';
import { K } from 'slackwater/defs.js';

export class FX {
  constructor() { this.p = []; this.decals = []; this.texts = []; this.arcs = []; this.max = 1300; }
  clear() { this.p.length = this.decals.length = this.texts.length = this.arcs.length = 0; }
  add(o) { if (this.p.length >= this.max) this.p.shift(); o.t = 0; o.col = typeof o.c === 'number' ? hex(o.c) : o.c; this.p.push(o); return o; }
  chips(x, y, z, c, n = 8, dx = 0, dz = 0, force = 1) {
    for (let i = 0; i < n; i++) { const a = rand(TAU), s = rand(0.6, 2.6) * force; this.add({ x: x + rand(-0.15, 0.15), y: y + rand(-0.1, 0.2), z: z + rand(-0.15, 0.15), vx: Math.cos(a) * s + dx * 2.2, vy: rand(1.6, 4.4) * Math.sqrt(force), vz: Math.sin(a) * s + dz * 2.2, g: 13, life: rand(0.5, 1.1), s: pick([1, 2, 2, 3, 3, 4]), c, k: 0, bounce: 0.35, rot: rand(TAU), vr: rand(-9, 9) }); }
  }
  dust(x, z, c, n = 4, y = 0.05, up = 0.6) { for (let i = 0; i < n; i++) this.add({ x: x + rand(-0.2, 0.2), y, z: z + rand(-0.15, 0.15), vx: rand(-0.8, 0.8), vy: rand(0.2, up), vz: rand(-0.6, 0.6), g: -0.3, drag: 3, life: rand(0.35, 0.7), s: rand(4, 8), grow: 6, c, k: 5, a: 0.4 }); }
  sparks(x, y, z, c, n = 10, force = 1, dx = 0, dz = 0) { for (let i = 0; i < n; i++) { const a = rand(TAU), s = rand(1.5, 6) * force; this.add({ x, y, z, vx: Math.cos(a) * s + dx * 4, vy: rand(0.5, 4.5) * force, vz: Math.sin(a) * s + dz * 4, g: 9, drag: 2, life: rand(0.18, 0.5), s: 2, c, k: 1, streak: 1 }); } }
  embers(x, y, z, c, n = 3, spread = 0.2) { for (let i = 0; i < n; i++) this.add({ x: x + rand(-spread, spread), y, z: z + rand(-spread, spread), vx: rand(-0.3, 0.3), vy: rand(0.5, 1.4), vz: rand(-0.2, 0.2), g: -0.4, life: rand(0.5, 1.2), s: pick([1, 2, 2]), c, k: 1, sway: 1 }); }
  ring(x, z, c, r = 1.4, life = 0.32, w = 0.22, y = 0.06) { this.add({ x, y, z, vx: 0, vy: 0, vz: 0, g: 0, life, s: 4, s1: r * 48, c, k: 4, w: w * 0.55, a: 0.8 }); }
  glow(x, y, z, c, s = 60, life = 0.25) { this.add({ x, y, z, vx: 0, vy: 0, vz: 0, g: 0, life, s, c, k: 3, a: 1 }); }
  splat(x, z, c, s = 1, life = 26) { if (this.decals.length > 90) this.decals.shift(); this.decals.push({ x, z, c: hex(c), s: s * rand(0.8, 1.2), a: rand(TAU), t: 0, life, m: 'splat' + Math.floor(rand(3)) }); }
  arc(o) { this.arcs.push({ t: 0, ...o }); }
  text(x, y, z, str, o = {}) { if (this.texts.length > 60) this.texts.shift(); const T = { x: x + rand(-0.18, 0.18), y, z, str: String(str), t: 0, life: o.life || 0.85, size: o.size || 15, c: o.c || '#fff6e0', vy: o.vy ?? 1.7, vx: o.vx ?? rand(-0.5, 0.5), pop: o.pop ?? 1 }; this.texts.push(T); return T; }
  update(dt, world) {
    const P = this.p; let w = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i]; p.t += dt; if (p.t >= p.life) continue;
      p.vy -= p.g * dt; if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k; p.vy *= k; } if (p.sway) p.vx += Math.sin(p.t * 9 + p.z * 7) * dt * 2.4;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.vr) p.rot += p.vr * dt;
      if (p.y < 0.03 && p.vy < 0) { if (p.bounce) { p.y = 0.03; p.vy *= -p.bounce; p.vx *= 0.55; p.vz *= 0.55; p.vr = 0; } else if (p.g > 0) p.y = 0.03; }
      if (p.grow) p.s += p.grow * dt; P[w++] = p;
    }
    P.length = w;
    this.decals = this.decals.filter(d => (d.t += dt) < d.life); this.arcs = this.arcs.filter(d => (d.t += dt) < d.life);
    for (const t of this.texts) { t.t += dt; t.y += t.vy * dt; t.vy *= Math.exp(-3.2 * dt); t.x += t.vx * dt; t.vx *= Math.exp(-3 * dt); } this.texts = this.texts.filter(t => t.t < t.life);
  }
  draw(r) {
    for (const p of this.p) { const q = p.t / p.life, a = (p.a ?? 1) * (p.k === 0 ? (q > 0.8 ? (1 - q) * 5 : 1) : p.k === 1 ? 1 - q * q : 1 - q), c = p.col; let s = p.s; if (p.s1) s = lerp(p.s, p.s1, 1 - (1 - q) ** 3); if (p.streak) { const vx = p.vx, vz = p.vz - p.vy * K, l = Math.hypot(vx, vz); r.part(p.x, p.y, p.z, s, c[0], c[1], c[2], a, 1, Math.atan2(vz, vx), 1 + l * 0.9, 0); } else r.part(p.x, p.y, p.z, s, c[0], c[1], c[2], a, p.k, p.rot || 0, 0, p.w ? p.w * (1 - q) + 0.02 : 0); }
    for (const d of this.decals) { const k = Math.min(1, d.t * 14), f = d.t > d.life - 4 ? 1 - (d.life - d.t) / 4 : 0; r.draw(d.m, M.trs(d.x, 0, d.z, d.a, 0, 0, d.s * (0.4 + 0.6 * k)), 0, d.c, 0, 0, 0, f); }
    for (const d of this.arcs) { const q = d.t / d.life, fr = d.m.startsWith('slash') ? d.m + Math.min(3, Math.floor(q * 4.4)) : d.m, k = 0.9 + 0.16 * q; r.draw(fr, M.trs(d.x, d.y, d.z, d.a + (d.sweep || 0) * (q - 0.35), d.tilt || 0, 0, d.s * k, d.s, d.s * k), 0, d.c, 0, 0, 0, Math.max(d.thin || 0, fr !== d.m || q < 0.5 ? 0 : (q - 0.5) * 1.8)); }
  }
}
