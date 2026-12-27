// The people of the town going about their day.
import { FOLK } from 'slackwater/folk.js';
import { HOUSES } from 'slackwater/world.js';
import { path } from 'slackwater/path.js';
import { rand, pick, angleDelta } from 'slackwater/math.js';
export const doorOf = id => { const H = HOUSES.find(h => h.id === id); return [H.x + H.door + 0.5, H.z + H.d + 0.5]; };
export class Townsfolk {
  constructor(g) { this.g = g; this.list = Object.entries(FOLK).map(([id, f]) => { const d = f.house ? doorOf(f.house) : [f.home[0] + 0.5, f.home[1] + 0.5]; return { id, L: { ...f.L }, door: d, x: d[0], z: d[1], a: 0, ph: rand(6), inn: true, t: rand(2, 40), sp: id === 'wren' ? 2.6 : id === 'sorrel' ? 1.1 : 1.55, v: 0, blink: rand(1, 4) }; }); }
  dawn() { for (const p of this.list) { p.door = this.doorFor(p, 'home'); p.x = p.door[0]; p.z = p.door[1]; p.inn = true; p.path = null; p.t = rand(4, 40); p.home = false; p.at = null; p.pose = null; } }
  out(p) { if (this.g.fest?.live()) return true; const h = this.g.hour, w = this.g.weather; return h > 6.9 && h < 23 && (w !== 'storm' || p.id === 'quill') && (w !== 'rain' || ['quill', 'wren', 'bettany'].includes(p.id)); }
  doorFor(p, at) { const g = this.g, h = at === 'home' ? g.lives ? g.lives.homeOf(p.id) : FOLK[p.id].house : at; return h ? doorOf(h) : [FOLK[p.id].home[0] + 0.5, FOLK[p.id].home[1] + 0.5]; }
  go(p, x, z) { const W = this.g.world, q = path((a, b) => W.blockedFor(a, b), p.x, p.z, x, z, 6000); if (!q) return false; p.path = q; p.pi = 0; p.pose = null; return true; }
  // Goes in at a door and shuts it.
  enter(p, at) { const d = this.doorFor(p, at); if (Math.hypot(p.x - d[0], p.z - d[1]) < 0.9 || !this.go(p, Math.floor(d[0]), Math.floor(d[1]))) { p.inn = true; p.x = d[0]; p.z = d[1]; p.at = at; p.t = rand(6, 14); } else { p.home = true; p.goal = at; } }
  update(dt) {
    const g = this.g, fete = g.fest?.live();
    for (const p of this.list) {
      p.blink -= dt; if (p.blink < 0) p.blink = rand(1.8, 5.5); p.v = 0; if (p.chat > 0) { p.chat -= dt; const m = g.player; p.a += angleDelta(p.a, Math.atan2(m.x - p.x, m.z - p.z)) * Math.min(1, dt * 8); continue; }
      if (p.gos > 0) { p.gos -= dt; p.a += angleDelta(p.a, p.face) * Math.min(1, dt * 7); continue; }
      const b = g.lives?.block(p.id); if (b !== p.b && !fete) { p.b = b; if (!p.path) p.t = Math.min(p.t, rand(0, 5)); }
      if (p.path) { if (p.pi >= p.path.length) { p.path = null; if (p.home) { p.inn = true; p.home = false; p.at = p.goal; p.t = rand(8, 16); } else { p.t = rand(9, 24); p.turn = p.pose0 ? p.face0 : null; p.pose = p.pose0; } continue; } const [tx, tz] = p.path[p.pi], dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz); if (d < Math.max(0.12, p.sp * dt)) { p.pi++; continue; } p.x += dx / d * p.sp * dt; p.z += dz / d * p.sp * dt; p.v = p.sp; p.ph += dt * p.sp * 5.2; p.a += angleDelta(p.a, Math.atan2(dx, dz)) * Math.min(1, dt * 9); continue; }
      if (p.pose && p.turn != null) p.a += angleDelta(p.a, p.turn) * Math.min(1, dt * 5); if ((p.t -= dt) > 0) continue;
      const out = this.out(p), at = b?.[1] ?? 'home', wasIn = p.inn; if (!out || (!fete && typeof at === 'string')) { const to = out ? at : 'home'; if (p.inn && p.at === to) { p.t = rand(5, 12); continue; } p.inn = false; this.enter(p, to); continue; }
      p.inn = false; p.at = null; if (fete) { const [x, z] = pick(g.fest.free()); p.pose0 = null; if (!this.go(p, x, z)) p.t = 6; continue; }
      const L = at.filter(([x, z]) => g.depthAt(x + 0.5, z + 0.5) < 0.12 && (at.length < 2 || Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) > 0.8)), q = L.length ? pick(L) : [pick([40, 44, 49, 57]), 56]; p.pose0 = b[4]; p.face0 = b[2]; if (at.length < 2 && !wasIn && Math.hypot(at[0][0] + 0.5 - p.x, at[0][1] + 0.5 - p.z) < 0.8) { p.pose = b[4]; p.turn = b[2]; p.t = rand(9, 20); } else if (!this.go(p, q[0], q[1])) p.t = 6;
    }
  }
}
