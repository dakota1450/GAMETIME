import { M } from 'slackwater/math.js';
import { ITEMS, OBJ } from 'slackwater/items.js';
import { CAST } from 'slackwater/folk.js';
import { DRESSMAKER, COURSE } from 'slackwater/evenings.js';
const street = ['odile', 'ivo', 'quill', 'bettany', 'sorrel', 'wren', 'pell', 'fenwick', 'marl'];
const warm = [1.3, 0.75, 0.28, 5.8], sea = [0.36, 1, 0.88, 5.6];
// Each patch of floor borrows its light from the nearest lamp.
function supperLight(s, v) {
  if (v.supper29?.spots !== s.spots) {
    const lamps = s.spots.filter(q => q.kind === 'oil'), [l, a, h, b] = s.bounds, floor = [];
    for (let z = a; z <= b; z++) for (let x = l; x <= h; x++) {
      let best = Infinity, i;
      for (const q of lamps) { const d = Math.hypot(x + 0.5 - q.x, z + 0.5 - q.z); if (d < best) { best = d; i = q.i; } }
      floor.push({ x, z, i, k: Math.max(0.58, 1 - best * 0.065) });
    }
    v.supper29 = { spots: s.spots, floor };
  }
  for (const q of v.supper29.floor) {
    const k = q.k * Math.min(1, s.oil[q.i] / 22);
    if (k) v.glow(q.x, q.z, k * 1.15, k * 0.76, k * 0.42);
  }
}
export function drawEvening(g, v, r, t, folk) {
  const s = g.night29, p = g.player, { sin, cos } = Math, who = i => CAST[street[i % 9]].L;
  const put = (m, x, y, z, k = 1, a = 0, tint = null, hot = false) => r.draw(m, M.trs(x, y, z, a, 0, 0, k), 188, tint, 0, hot ? 3 : 0);
  const person = (L, x, z, a, o) => folk(r, L, x, z, a, 0, 0, t, { id: 140 + Math.floor(x * 3 + z) % 35, blink: sin(x * z + t * 1.7) > 0.994, look: sin(x + t) * 0.23, ...o });
  const fire = (x, y, z, k) => { v.flame(x, y, z, 0.48 * k, t, x, 192); v.lamp(x, z + 0.28, warm, k * (1 + sin(x + t * 9) * 0.06), 0.75); };
  if (s.id === 4) supperLight(s, v);
  for (const q of s.spots) {
    const { x, z, i } = q, hot = g.target === q;
    switch (q.kind) {
      case 'counter':
        if (!g.shop.till()) put('till', x, 0, z);
        put(ITEMS[COURSE[s.want.find(n => n >= 0)]].mesh, x - 0.26, 0.74, z, 0.68); break;
      case 'guest': {
        const sit = i % 3 === 1, a = Math.atan2(p.x - x, p.z - z) * 0.22;
        if (sit) put('armchair', x, 0, z, 1.2, a);
        person(who(i), x, z, a, { sit, y: sit ? 0.21 : 0, hover: hot, face: s.want[i] < 0 ? 'f_happy' : null }); break;
      }
      case 'oil': {
        const d = OBJ[g.world.obj(x | 0, z | 0)?.id] || OBJ.oillamp, k = Math.min(1, s.oil[i] / 22);
        put(d.mesh, x, 0, z, 1, 0, k ? null : [0.28, 0.3, 0.4], hot); if (k) fire(x, d.flame?.[1] || 1, z, k); break;
      }
      case 'fit':
        put('buttoncounter', x, 0, z, 1.18, 0, null, hot);
        person(CAST.purl.L, x - 0.43, z - 0.85, 0.18); person(DRESSMAKER, x + 0.46, z - 0.8, -0.21);
        for (let j = 0; j < 9; j++) {
          const k = j + Math.max(0, 1 - (s.t - (s.next ?? -1)) * 1.5);
          person(who(j + s.round), 38.36 - Math.max(0, k - 3) * 0.85, 32.6 + Math.min(k, 3) * 0.97, k > 3 ? 1.4 : 2.56);
        }
        v.lamp(x, z, warm, 1.1); break;
      case 'tray':
        put('table', x, 0, z, 1.14, 0, null, hot); put('buttontray', x, 0.48, z, 1, 0, s.pick ? [[1, 0.44, 0.3], [0.36, 1, 0.9], [1, 0.85, 0.34], [0.88, 0.57, 1.2]][i] : null); v.lamp(x, z, warm, 0.63); break;
      case 'dig':
        if (!s.bed[i] || s.dug.includes(i)) { r.blob(x, z, 0.38, 1); break; }
        put('digspot', x, 0.02, z, 2.15, 0, [1.5, 1.26, 1.04], hot); break;
      case 'stall': {
        if (i >= 3) {
          const side = Math.sign(x - s.cam.x); person({ tall: 1 }, x + side * 0.75, z, -side * 1.35);
          put('parishstall', x, 0, z, 1.05, -side * 1.57, null, hot); put('paperlamp', x, 0.86, z - 0.6, 0.8); v.lamp(x, z, sea, 0.56);
          for (const a of [-1, 1]) put(ITEMS[i % 2 ? 'pearl' : 'seaglass'].mesh, x, 0.88, z + a * 0.2, 0.55); break;
        }
        put('parishstall', x, 0, z, 1.1, 0, null, hot); person({ tall: 1 }, x, z - 0.56, 0);
        for (const a of [-1, 1]) { put('paperlamp', x + a * 0.93, 0.83, z, 0.74); put(ITEMS[['pearl', 'starfish', 'seaglass'][i]].mesh, x + a * 0.25, 0.86, z, 0.69); }
        v.lamp(x, z + 0.4, sea, 0.68); v.lamp(x, z - 0.82, [0.6, 0.82, 1, 3.5], 0.9); break;
      }
      case 'bell':
        put('bellbuoy', x, 0, z, 1, 0, null, hot); v.lamp(x, z, sea, 1.4); break;
      case 'wick': {
        const lit = s.wicks[i] > s.t, id = s.lights[i % s.lights.length], it = ITEMS[id], mesh = it?.mesh || OBJ[id].mesh;
        put('barreltop', x, 0, z); put(mesh, x, 0.48, z, it?.obj ? 0.62 : 0.92, 0, lit ? null : [0.55, 0.58, 0.74], hot);
        if (lit) {
          const k = Math.min(1, (s.wicks[i] - s.t) * 1.55);
          fire(x, 1, z, 1.32 * k); v.lamp(x, z + 3.6, [1.6, 0.87, 0.28, 7], k);
          for (let j = 0; j < 24; j++) {
            const a = x + j * 17.3, f = k * (1 - j / 28) * (0.6 + 0.4 * sin(a + t * 5));
            r.part(x + sin(a * 3 + t) * (0.18 + j * 0.025), 0.04, z + 0.9 + j * 0.32 + 0.12 * cos(a + t * 2), 1.6, 1, 0.76, 0.29, f, 1, 0, 2 + 7 * f);
          }
        }
        for (let j = 0; j < 2; j++) person(who(2 * i + j), x - 0.64 + j * 1.2, 55 + sin(i * 8 + j) * 0.23, 0.15 * sin(i));
        break;
      }
    }
  }
  if (s.id === 15) {
    const x = s.cam.x + (s.pick ? 1 : -1) * (7 - s.ship * 9), z = 63.5 - s.ship * 2.15;
    const age = s.t - (s.flash ?? -10), reply = Math.max(0, 1 - Math.abs(age - 0.55) * 2), turn = 0.08 + s.ship * 0.46 + 0.22 * sin(Math.min(Math.PI, age * 1.6));
    const boat = M.trs(x, 0.05 + 0.08 * sin(t), z, s.pick ? Math.PI - turn : turn, 0, sin(t) * 0.03, 1.45);
    r.draw('d9_ship', boat, 191);
    v.lamp(x, z + 0.45, [0.55, 0.72, 1, 6], 0.45);
    if (s.score) for (const end of [-1, 1]) {
      const [a, b, c] = M.point(boat, end * 1.38, end < 0 ? 0.88 : 0.72, s.pick ? -0.29 : 0.29), k = 0.35 + reply * 1.2 + s.ship * 0.35;
      r.part(a, b, c, 5 + k, 1, 0.85, 0.39, 1, 2); r.part(a, b, c, 34 * k, 1, 0.6, 0.19, 0.75, 3);
      v.glow(a, c, k, k * 0.54, k * 0.18);
    }
  }
  if (s.id === 8 && s.hand != null) put('i_coin', p.x + sin(p.a) * 0.4, 0.51, p.z + cos(p.a) * 0.4, 0.72);
  if (typeof s.hand === 'string' && !p.act) for (const a of s.id === 12 ? [-0.16, 0.16] : [0]) put(ITEMS[s.hand].mesh, p.x + sin(p.a) * 0.42 + a, 0.54, p.z + cos(p.a) * 0.42, 0.66);
}
