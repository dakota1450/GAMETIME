// Animals. They follow you or keep the shop, they do one useful thing each, and they do it better the more they like you.
import { ITEMS, OBJ } from 'slackwater/items.js';
import { path } from 'slackwater/path.js';
import { MW, SHORE } from 'slackwater/defs.js';
import { rand, pick, clamp, angleDelta } from 'slackwater/math.js';
export const PETS = {
  cat: { name: 'Ship\'s cat', names: ['Spoons', 'Perdita', 'Bilge'], home: 1, sp: 1.7, what: 'Keeps the shop. People wait longer, and some mornings there is a fish on the mat.' },
  dog: { name: 'Strand hound', names: ['Biscuit', 'Groyne', 'Mister'], sp: 4.6, what: 'Comes with you. Digs wherever the sand is breathing.' },
  gull: { name: 'Honest gull', names: ['Admiral', 'Chips', 'Mrs Pike'], fly: 1, sp: 5.4, what: 'Comes with you. Fetches loose things off the sand.' },
  hermit: { name: 'Teapot hermit', names: ['Brew', 'Lady Grey', 'Spout'], home: 1, sp: 0.8, what: 'Keeps the garden. Waters some of your beds before you wake.' },
  otter: { name: 'Quay otter', names: ['Slip', 'Tansy', 'Oilskin'], swim: 1, sp: 4.2, what: 'Comes with you. Fish tire faster and it brings you one now and then.' },
  octo: { name: 'Clever octopus', names: ['Professor', 'Eight', 'Knots'], home: 1, sp: 1.1, what: 'Keeps the back room. Eight hands make every machine quicker.' },
  jelly: { name: 'Lantern jelly', names: ['Wick', 'Moonrise', 'Blot'], fly: 1, sp: 3.4, what: 'Comes with you. A light in the dark, and your air lasts longer.' },
};
export const fond = p => clamp(0.55 + p.love * 0.09); // how well it does its one thing
export class Pets {
  constructor(g) { this.g = g; }
  add(k, x, z) { const g = this.g; if (g.pets.some(p => p.k === k)) return null; const out = !PETS[k].home && g.pets.filter(p => !p.home).length < 1 + g.st.pets, p = { k, name: pick(PETS[k].names), love: 0, home: !out, x, z, a: 0, ph: 0, fed: 0, t: 0 }; g.pets.push(p); g.refresh(); return p; }
  // Taking one along leaves another at home if your hands are full.
  toggle(p) { const g = this.g; if (PETS[p.k].home) return false; if (p.home) { const out = g.pets.filter(q => !q.home); if (out.length >= 1 + g.st.pets) out[0].home = 1; p.home = 0; p.x = g.player.x - 0.6; p.z = g.player.z; } else { p.home = 1; this.park(p); } g.refresh(); return true; }
  park(p) { const g = this.g, R = g.world.rooms[p.k === 'octo' ? 'work' : p.k === 'cat' ? 'shop' : 'home']; for (let k = 0; k < 60; k++) { const x = Math.floor(rand(R.x0, R.x1 + 1)), z = Math.floor(rand(R.z0, R.z1 + 1)); if (!g.world.blockedFor(x, z)) { p.x = x + 0.5; p.z = z + 0.5; return; } } p.x = 68.5; p.z = 36.5; }
  pat(p) { const g = this.g, first = p.fed !== g.day; if (first) { p.fed = g.day; p.love = Math.min(5, p.love + 0.34 * (1 + g.st.pet) * (g.world.lv.home ? 1.35 : 1)); g.refresh(); } p.joy = g.time; g.fx.text(p.x, 0.9, p.z, first ? '♥' : '~', { c: '#ffb0b8', size: 20, life: 1 }); g.sound('pet_' + p.k, p.x, p.z, 0.6); return first; }
  update(dt) {
    const g = this.g, me = g.player, B = g.voy?.aboard && g.voy.boat; let seat = 0; for (const p of g.pets) {
      if (B && !p.home) { const f = 0.95 - seat * 0.42, s = (seat++ % 2 ? 0.2 : -0.12), sn = Math.sin(B.a), c = Math.cos(B.a); p.x = B.x + sn * f + c * s; p.z = B.z + c * f - sn * s; p.y = 0.36 + (B.y || 0); p.a = B.a + Math.sin(g.time * 0.5 + seat) * 0.5; p.v = 0; p.job = null; p.ph += dt * 0.4; continue; } p.y = 0;
      const D = PETS[p.k]; let tx = p.x, tz = p.z, go = false, near = 0.16; p.t -= dt; p.wt = (p.wt || 0) - dt;
      if (p.home) { // potter about indoors, or round the garden for the hermit
        if (p.t <= 0) { p.t = rand(4, 13); const R = p.k === 'hermit' ? { x0: 63, x1: 89, z0: 31, z1: 50 } : g.world.rooms[p.k === 'octo' ? 'work' : p.k === 'cat' ? 'shop' : 'home']; const x = Math.floor(rand(R.x0, R.x1 + 1)), z = Math.floor(rand(R.z0, R.z1 + 1)); p.path = !g.world.blockedFor(x, z) ? path((a, b) => g.world.blockedFor(a, b), p.x, p.z, x, z, 700) : null; p.pi = 0; }
        if (p.path && p.pi < p.path.length) { [tx, tz] = p.path[p.pi]; if (Math.hypot(tx - p.x, tz - p.z) < 0.15) p.pi++; go = true; near = 0.05; }
      } else {
        if (p.job) { const j = p.job; tx = j.x + 0.5; tz = j.z + 0.5; go = true; if (Math.hypot(tx - p.x, tz - p.z) < 0.45) { p.job = null; this.finish(p, j); } else if ((j.t = (j.t || 0) + dt) > 7) p.job = null; }
        else { tx = me.x - Math.sin(me.a) * 0.9 + (p.k === 'jelly' ? 0.5 : -0.3); tz = me.z - Math.cos(me.a) * 0.9; near = 0.75; go = Math.hypot(me.x - p.x, me.z - p.z) > 1.1; if (p.wt <= 0) { p.wt = 3.2 - fond(p) * 1.4; p.job = this.seek(p); } }
        if (Math.hypot(me.x - p.x, me.z - p.z) > 13) { p.x = me.x - 0.5; p.z = me.z - 0.5; p.job = null; }
      }
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz); let v = 0; if (go && d > near) { v = p.home ? D.sp * 0.6 : Math.min(D.sp * (d > 4 ? 1.5 : 1), d * 4 + 0.6); p.x += dx / d * v * dt; p.z += dz / d * v * dt; p.a += angleDelta(p.a, Math.atan2(dx, dz)) * Math.min(1, dt * 9); } p.v = v; p.ph += dt * (v * 5 + 0.4);
    }
  }
  seek(p) {
    const g = this.g, me = g.player, W = g.world, R = p.k === 'gull' ? 7 : 6; if (p.k === 'otter') { if (g.depth > 0.03 && Math.random() < 0.05 * fond(p)) { g.give(pick(['herring', 'herring', 'mackerel', 'flounder']), 1, 0, 'pet'); g.fx.text(p.x, 0.8, p.z, '!', { c: '#a8e8ff' }); } return null; } if (p.k !== 'gull' && p.k !== 'dog') return null;
    let best = null, bd = 99; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const x = Math.floor(me.x) + i, z = Math.floor(me.z) + j, o = W.obj(x, z); if (!o || z < SHORE) continue; if (p.k === 'gull' ? !OBJ[o.id]?.pick : o.id !== 'digspot') continue; if (p.k === 'gull' && g.tide - W.bedAt(x, z) > 0.05) continue; const d = Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z); if (d < bd) { bd = d; best = { x, z, id: o.id }; } } return best;
  }
  finish(p, j) { const g = this.g, o = g.world.obj(j.x, j.z); if (!o || o.id !== j.id) return; if (p.k === 'gull') { g.world.setObj(j.x, j.z, null); const id = OBJ[o.id].pick; g.sound('pet_gull', p.x, p.z, 0.3); g.give(id, 1, 0, 'pet'); } else { g.fx.chips(j.x + 0.5, 0.1, j.z + 0.5, 0xe8d0a8, 12); g.breakNode(j.x, j.z, o); g.sound('pet_dog', p.x, p.z, 0.4); } }
  // What the ones at home did while you slept.
  dawn(note) { const g = this.g; for (const p of g.pets) { if (p.k === 'cat' && Math.random() < 0.25 + fond(p) * 0.35) { const id = pick(['herring', 'herring', 'mackerel', 'coin', 'buttons', 'lanternfish']); g.give(id, 1, 0, 'quiet'); note(`${p.name} has left ${ITEMS[id].name.toLowerCase()} on the mat.`, id); } if (p.k === 'hermit') { let n = Math.round(6 * fond(p) + 2); const did = n; for (const [i, o] of g.world.objs) if (n && o.id === 'crop' && !o.wet) { const x = i % MW, z = Math.floor(i / MW); g.wet(x, z, 'sweet'); n--; } if (did !== n) note(`${p.name} has been round with the pot.`, 'teapot'); } if (p.home && !PETS[p.k].home) this.park(p); } }
}
