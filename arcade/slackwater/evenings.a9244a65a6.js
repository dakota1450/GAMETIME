// The paper goes to bed before any of this happens.
import { ITEMS, OBJ, MACH } from 'slackwater/items.js';
import { newPlayer, updatePlayer, walkTo } from 'slackwater/player.js';
import { F, W, MW, SHORE } from 'slackwater/defs.js';
import { FX } from 'slackwater/fx.js';
import { HOUSES } from 'slackwater/world.js';
import { RNG } from 'slackwater/math.js';
export const DRESSMAKER = { skin: 0xb07a58, hair: 'h_curls', hc: 0xc8582c, coat: 0x8a4a3a, dress: 1, over: 'w_apron', oc: 0xe8dcc8, size: 1.1 };
export const DURATION = 135;
export const EVENINGS = {
  4: { title: 'Room for the street', hour: 19, icon: 'pie', unit: 'suppers', good: 29,
    note: 'High water at seven. Higher than that. Odile is bringing the street to your shop.',
    start: 'The sea has never been high enough to use the knocker before. Bettany takes the door off again. Odile has brought supper for everybody. There is a plate over.',
    ask: 'What shall Bettany make of the boards?',
    choices: ['A long table. More time to serve.', 'A lamp stand. The oil lasts longer.'],
    how: 'Take supper from the till. Match the plate to a neighbour. Top up dim lamps.',
    beats: ['Water at the keyhole. Bettany holds the door up to check.', 'The street signs go by. In the right order.', 'The dog has brought the step in.'],
    end: ['The table stays outside your shop. It has a place at each end for somebody late.', 'The lamp stand stays outside your shop. There is a notch for the height of the sea.'],
    result: ['They finish by touch. Odile finds a spoon in her pocket every day for a week.', 'Nobody goes upstairs hungry. There is a little round dry patch where the spare plate stood.'],
    missed: 'They spent the night on the stairs. The sea took its boots off.' },
  8: { title: 'The last drawer', hour: 20, icon: 'brass', unit: 'coats', good: 10,
    note: 'Mr Purl is winding up his old button shop. Last fittings at eight outside the net loft.',
    start: '“They bought my shop for the site. They have sent the business back. It fits in one drawer.” Lucian puts it on the step of the net loft. A dressmaker is first in the queue. The other end is at the pub.',
    ask: 'Who shall keep the counter after hours?',
    choices: ['Lucian. He knows them by the holes.', 'The dressmaker. She sorts by colour.'],
    how: 'Fetch the button above the counter. Bring it back for the fitting.',
    beats: ['“It need only do up.”', '“Something for a very smart funeral.”', '“All the way to the chin, please.”'],
    end: ['After hours Lucian has a counter outside the loft. One drawer. His own name on it.', 'The dressmaker keeps the evening counter outside the loft. Lucian gets the first button off every card.'],
    result: ['They go home holding their coats together. They come back tomorrow for the pleasure of being fitted.', 'For the first time in living memory everybody goes home done up. Lucian has forgotten to smile. He is smiling.'],
    missed: 'The drawer went back on the train. Lucian kept the handle.' },
  12: { title: 'The bottom price', hour: 24, icon: 'pearl', unit: 'pairs', good: 15,
    note: 'A market at midnight, on the floor of the Drowned Parish. The Tall Guests have sent up a diving bell.',
    start: 'Eleven stalls and a space. They lower you into the space. On every stall there are two of everything. On yours there is a small heap of sand.',
    ask: 'They pay in things that run out. Which will you take?',
    choices: ['Breath. More air on every dive.', 'Daylight. A glimpse under the sand. A brighter helmet.'],
    how: 'Dig two alike. Take them to a stall. The bell has air.',
    beats: ['Somebody has laid the sand very neatly.', 'They take off their hats to let a fish through.', 'A wet hand writes “OPEN” in the sand. On your side.'],
    end: ['The Guests leave a bell in the Parish. Your tank holds more air.', 'The Guests keep a lamp in the Parish. Your helmet shines further.'],
    result: ['They put the odd ones together. These are married, apparently.', 'The last pair is two sets of footprints. One is yours. You put a foot in the other. It fits.'],
    missed: 'The Guests left a space for you. In the morning it was full of flatfish.' },
  15: { title: 'One light short', hour: 21, icon: 'stormlamp', unit: 'flashes', good: 30,
    note: 'All lights out at nine for a test. A ship has missed the notice. Meet at the wall.',
    start: 'Nothing along the coast. One little whistle out at sea. Then people at the wall with the things you sold them. “We thought you might want these back.”',
    ask: 'Where shall they keep the lights for the next ship?',
    choices: ['The west steps. Start at the left.', 'The east steps. Start at the right.'],
    how: 'Light the wicks along the wall. The wind has other ideas.',
    beats: ['One short whistle. Nobody breathes.', 'Two short. A little nearer. Leave the spent wicks dark.', 'Three. You can hear somebody washing up.'],
    end: ['The west steps keep the lights. The glass faces out to sea.', 'The east steps keep the lights. You can see them from the sand.'],
    result: ['She drops anchor and waits for daylight. At breakfast she sends ashore for a box of matches.', 'She comes in on the last flash. The captain calls out the depth. Somebody calls back the price.'],
    missed: 'She stood off till morning. The test was pronounced a success by the man who ordered it.' },
};
export const COURSE = ['bread', 'pie', 'coldtea'];
export const DIG = ['pearl', 'seaglass', 'starfish', 'rope', 'brass', 'hourglass'];
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function deal(s) {
  const r = new RNG(s.seed + s.round * 7919);
  if (s.id === 4) {
    s.age = 0; s.want = row(s.seats, () => -1);
    for (let j = 0; j < 3; j++) s.want[(s.round * 3 + j) % s.seats] = r.int(0, 2);
  }
  if (s.id === 8) s.ticket = row(3 + Math.floor(s.t / 60), () => r.int(0, 3));
  if (s.id === 12) { const bag = DIG.concat(DIG); s.bed = row(12, () => bag.splice(r.int(0, bag.length - 1), 1)[0]); s.dug = []; s.peek = s.pick ? s.t + 4 : 0; }
}
function supper(g, s, w, add) {
  const R = w.rooms.shop, lamps = [], till = g.shop.till(), [x, z] = till || [69, 46], steps = [[0, 1], [-1, 0], [1, 0], [0, -1]];
  const isLamp = o => OBJ[o?.id]?.light && ITEMS[o.id]?.furniture && !MACH[o.id] && !OBJ[o.id].slots;
  const room = (a, b) => {
    const tiles = [], seen = new Set([z * MW + x]);
    const visit = (i, j) => {
      const k = j * MW + i; if (seen.has(k) || !g.shop.inside(i, j) || w.blockedFor(i, j) || isLamp(w.obj(i, j))) return;
      seen.add(k); tiles.push([i, j]);
    };
    visit(a, b); for (const [i, j] of tiles) for (const [dx, dz] of steps) visit(i + dx, j + dz);
    return tiles;
  };
  let floor = steps.map(([a, b]) => room(x + a, z + b)).sort((a, b) => b.length - a.length)[0];
  if (!till) w.objs.delete(z * MW + x);
  // A keeper can wall the till in. Clear a corner for supper.
  if (floor.length < 5) {
    const a = Math.min(x, R.x1 - 2), b = Math.min(z, R.z1 - 2);
    for (let j = b; j <= b + 2; j++) for (let i = a; i <= a + 2; i++) if (i !== x || j !== z) w.objs.delete(j * MW + i);
    floor = room(x === a ? a + 1 : x - 1, z);
  }
  for (let j = R.z0; j <= R.z1; j++) for (let i = R.x0; i <= R.x1; i++) if (isLamp(w.obj(i, j))) lamps.push([i, j]);
  const near = (a, b) => {
    floor.sort(([i, j], [k, l]) => Math.hypot(i - a, j - b) - Math.hypot(k - a, l - b));
    return floor.shift();
  };
  const borrowed = !lamps.some(([a, b]) => floor.some(([i, j]) => Math.abs(a - i) + Math.abs(b - j) === 1));
  const [px, pz] = floor.shift(); add('counter', x, z);
  if (borrowed) lamps.push(near(x, 44));
  for (const [a, b] of [[x - 3, 44], [x - 4, 48], [x + 3, 48], [x - 1, 44], [x + 2, 44], [x - 2, 49], [x + 1, 49], [x - 4, 46], [x + 3, 46]]) {
    if (!floor.length) break;
    add('guest', ...near(Math.max(66, Math.min(R.x1, a)), b));
  }
  const seats = s.spots.length - 1; if (s.seats !== seats) { s.seats = seats; s.hand = null; deal(s); }
  lamps.forEach(([a, b], i) => { add('oil', a, b); s.oil[i] ??= 70 - i * 13 % 50; });
  s.oil.length = lamps.length;
  if (s.p && (!g.shop.inside(s.p.x | 0, s.p.z | 0) || w.blockedFor(s.p.x | 0, s.p.z | 0))) s.p = null;
  for (let b = 40; b <= SHORE; b++) for (let a = 52; a < 100; a++) if (b > 50 || a < 65 || a > R.x1 + 1 || b === 50 && a === 69) {
    const i = b * MW + a; w.bed[i] = 0.45; w.floors[i] = F.sand;
  }
  return [px, pz, (R.x0 + R.x1 + 1) / 2, 46.9, Math.min(1.6, 26 / (R.x1 - R.x0 + 3))];
}
// Only the evening sees the open loft, the sand and the high water.
function setOut(g, s) {
  const w = Object.create(g.world); for (const k of ['bed', 'floors', 'solid', 'tall', 'walls', 'roof']) w[k] = w[k].slice();
  w.objs = new Map(w.objs); w.dirtyMesh = new Set(); g.world = w; s.spots = [];
  const add = (kind, x, z) => s.spots.push({ kind, x: x + 0.5, z: z + 0.5, i: s.spots.filter(q => q.kind === kind).length });
  let at;
  if (s.id === 4) {
    at = supper(g, s, w, add); const R = w.rooms.shop; s.bounds = [R.x0, R.z0, R.x1, R.z1];
  } else if (s.id === 8) {
    const h = HOUSES.find(h => h.id === 'h2');
    for (let z = h.z; z < h.z + h.d; z++) for (let x = h.x; x < h.x + h.w; x++) {
      const i = z * MW + x; w.solid[i] = w.tall[i] = 0; w.roof[i] = 1; w.floors[i] = F.parquet;
      if (z === h.z) { w.walls[i] = W.wains; w.tall[i] = 1.2; }
    }
    add('fit', 39, 32); for (const [x, z] of [[36, 31], [41, 31], [36, 34], [41, 34]]) add('tray', x, z);
    at = [39, 33, 39, 32.7, 2.28]; s.bounds = [36, 31, 41, 34];
  } else if (s.id === 12) {
    for (let z = 136; z <= 145; z++) for (let x = 54; x <= 66; x++) {
      const i = z * MW + x; w.objs.delete(i); w.walls[i] = w.tall[i] = w.solid[i] = 0;
      if (x >= 56 && x <= 64 && z >= 139) w.floors[i] = F.sand;
    }
    for (let z = 139; z <= 143; z += 2) for (let x = 57; x <= 63; x += 2) add('dig', x, z);
    for (const x of [57, 60, 63]) add('stall', x, 137);
    for (const a of [53, 67]) for (let i = 0; i < 4; i++) add('stall', a, 137.5 + i * 2.3);
    add('bell', 65, 141); at = [60, 141, 60.5, 140, 1.15]; s.bounds = [54, 138, 66, 145];
  } else {
    const x = s.pick ? 81 : 44;
    for (let i = -3; i <= 3; i++) add('wick', x + i * 3, 57);
    for (let b = 55; b <= 65; b++) for (let a = x - 12; a <= x + 12; a++) w.objs.delete(b * MW + a);
    at = [x + (s.pick ? 9 : -9), 56, x + 0.5, 58.6, 1.2]; s.bounds = [x - 10, 55, x + 10, 57];
  }
  const [x, z, cx, cz, zoom] = at; s.cam = { x: cx, z: cz, zoom }; g.player = s.p ||= newPlayer(x + 0.5, z + 0.5);
  g.fx = new FX(); g.tide = 0.88; g.under = +(s.id === 12); g.depth = g.depthAt(g.player.x, g.player.z); g.boost = 0; g.air = s.air ?? g.airMax();
  g.target = g.ghost = g.hover = null; g.view?.setWorld(w); g.ui?.stage?.snap?.();
}
function available(s, q) {
  switch (q.kind) {
    case 'guest': return s.want[q.i] >= 0;
    case 'oil': return s.oil[q.i] < 92;
    case 'tray': return s.hand == null || s.hand !== q.i;
    case 'dig': return s.dug.length < 2 && s.bed[q.i] && !s.dug.includes(q.i);
    case 'wick': return s.wicks[q.i] <= s.t;
    default: return true;
  }
}
const away = g => ({ player: g.player, world: g.world, fx: g.fx, air: g.air, depth: g.depth, tide: g.tide, under: g.under, boost: g.boost, time: g.time, sel: g.sel });
export function extendEvenings(Game) {
  const { update, start, save, sleep, airMax } = Game.prototype;
  Object.assign(Game.prototype, {
    eveningDawn(notes) {
      const E = this.evenings, s = E.live;
      if (s) { if (s.pick != null) this.eveningEnd(); else E.past[s.id] = { day: s.day }; E.live = null; notes.unshift({ text: this.eveningStory(s.id), icon: EVENINGS[s.id].icon }); }
      const id = E.queue.shift(); if (!id) return; E.live = { id, day: this.day }; const d = EVENINGS[id]; notes.unshift({ text: d.note + ' See Days in the notebook.', icon: d.icon });
    },
    eveningReady() { const s = this.evenings.live; return !!s && !this.asleep && !this.last9 && !this.ride9 && !this.voy.aboard && !this.voy.away && !this.shop.hag && !this.shop.pr && !this.play.busy() && !this.evenings.past[s.id] && this.hour >= EVENINGS[s.id].hour; },
    eveningStory(id) {
      const r = this.evenings.past[id], d = EVENINGS[id]; return r.pick == null ? d.missed : d.result[+r.good] + ' ' + d.end[r.pick];
    },
    start(seed, data, ...a) {
      this.night29 = this.home29 = null; const g = start.call(this, seed, data, ...a);
      if (data?.at29) { const { player, under, depth } = data.at29; Object.assign(this, { player, under, depth }); this.eveningReturn(); } return g;
    },
    save() {
      const s = this.night29; if (!s) return save.call(this);
      const back = away(this); Object.assign(this, this.home29);
      try {
        const o = save.call(this); o.at29 = { player: this.player, under: this.under, depth: this.depth }; o.carried = []; o.shop.cust = this.shop.cust; return o;
      } finally { Object.assign(this, back); }
    },
    sleep(...a) { this.eveningLeave(); return sleep.apply(this, a); },
    airMax() { const s = this.night29; return airMax.call(this) * (s?.id === 12 && !s.pick ? 1.5 : 1); },
    eveningStart(pick) {
      const s = this.evenings.live; if (!this.eveningReady() || s.pick != null || ![0, 1].includes(pick)) return false;
      Object.assign(s, { pick, wait: 6, t: 0, round: 0, score: 0, seed: this.seed + this.day * 131, oil: [], hand: null });
      if (s.id === 15) {
        s.lights = Object.keys(this.shop.sales).filter(k => ITEMS[k]?.tags.includes('light') || OBJ[k]?.light);
        if (!s.lights.length) s.lights = ['candle', 'stormlamp']; s.wicks = row(7, () => 0); s.ship = 0;
      }
      if (s.id !== 4) deal(s); return this.eveningReturn();
    },
    eveningReturn() {
      const s = this.evenings.live; if (!this.eveningReady() || this.night29 || s.pick == null) return false;
      this.home29 = away(this); this.night29 = s; setOut(this, s); this.sound('doorbell'); this.ui?.saveSoon?.(); return true;
    },
    eveningLeave() {
      if (!this.night29) return; Object.assign(this, this.home29); this.home29 = this.night29 = this.target = this.hover = this.ghost = null;
      this.view?.setWorld(this.world); this.ui?.stage?.snap?.(); this.ui?.saveSoon?.();
    },
    eveningEnd() {
      const E = this.evenings, s = E.live; if (s?.pick == null || E.past[s.id]) return;
      const { day, score, pick } = s; E.past[s.id] = { day, score, pick, ...(s.lights && { lights: s.lights }), good: score >= EVENINGS[s.id].good };
      const here = this.night29; this.eveningLeave(); this.refresh(); this.sound('stamp'); if (here) this.ui?.open?.('evening'); this.ui?.saveSoon?.();
    },
    eveningTarget(I) {
      const s = this.night29, p = this.player; let best = I.keys ? 1.3 : 0.84, hit = null;
      for (const q of s.spots) {
        if (!available(s, q)) continue;
        const h = q.kind === 'guest' ? 1.6 : q.kind === 'dig' ? 0 : 1.18;
        const d = I.keys ? dist(p, q) : Math.hypot(I.gx - q.x, Math.max(0, I.gz - q.z, q.z - h - I.gz));
        if (d < best) { hit = q; best = d; }
      }
      return hit;
    },
    eveningHands(dt, I) {
      const p = this.player, s = this.night29, q = this.target;
      if (p.act && (p.act.q += dt / p.act.dur) >= 1) { const a = p.act; p.act = null; this.eveningUse(a.t); }
      if (!q || !(I.lp || I.usep) || p.act) return;
      if (dist(p, q) > 1.3) walkTo(this, q, false); else { p.goto = null; this.eveningTouch(q); }
    },
    eveningTouch(q) {
      if (!available(this.night29, q)) return;
      const p = this.player; p.a = Math.atan2(q.x - p.x, q.z - p.z); p.sqv = 2;
      if (q.kind !== 'dig') return this.eveningUse(q);
      p.act = { t: q, q: 0, dur: 0.36, tool: 'spade' }; this.sound('swing');
    },
    eveningUse(q) {
      const s = this.night29, i = q.i, say = (text, sound = 'take') => { s.say = text; s.until = s.t + 1.6; this.sound(sound); };
      if (s.lock > s.t || !available(s, q)) return;
      let line;
      switch (q.kind) {
        case 'counter': s.hand = COURSE[s.want.find(n => n >= 0)]; return say(ITEMS[s.hand].name + '. Mind the plate.');
        case 'oil': s.oil[i] = 100; return say('A full lamp.', 'shelve');
        case 'guest':
          if (!s.oil.some(Boolean)) return say('Oil first. The spoon cannot find the mouth.', 'deny');
          if (!s.hand) return say('Odile has supper at the till.');
          if (s.hand !== COURSE[s.want[i]]) return say('Try the next table.', 'deny');
          s.want[i] = -1; s.hand = null; line = '“Much obliged.”';
          if (s.want.every(n => n < 0)) { s.round++; deal(s); } break;
        case 'tray': s.hand = i; return say('Over the counter, please.');
        case 'fit':
          if (s.hand == null) return say('One like this, please.');
          if (s.hand !== s.ticket[0]) { s.hand = null; return say('To the back of the tray.', 'deny'); }
          s.hand = null; s.ticket.shift(); if (s.ticket.length) return say('A fit.', 'shelve');
          s.round++; s.next = s.t; deal(s); line = 'Next coat, please.'; break;
        case 'bell': this.air = this.airMax(); return say('A mouthful of sky.', 'vent');
        case 'dig':
          this.fx.dust(q.x, q.z, 0xe0cc90, 8); s.dug.push(i);
          if (s.dug.length === 1) return say(ITEMS[s.bed[i]].name + '. Find its fellow.');
          if (s.bed[s.dug[0]] !== s.bed[i]) { s.lock = s.t + 0.9; return say('No relation.', 'deny'); }
          s.hand = s.bed[i]; return say('Two alike. Take them to a stall.');
        case 'stall':
          if (!s.hand) return say('Two alike, if you please.');
          for (const j of s.dug) s.bed[j] = null; s.dug = []; s.hand = null; line = 'Sold. A bubble goes up.';
          if (!s.bed.some(Boolean)) { s.round++; deal(s); line = 'Six pairs. Fresh sand.'; } break;
        case 'wick':
          s.flash = s.t; s.wicks[i] = s.t + 14 - s.t / 22 + 2 * Math.sin(i + s.score); this.fx.sparks(q.x, 0.9, q.z, 0xffbc50, 12, 0.6); line = 'She sees it.'; break;
      }
      s.score++; say(line, 'sale');
    },
    eveningRescue() {
      const s = this.night29; s.round++; deal(s); s.peek = 0; s.hand = null; s.lock = s.t + 2; s.say = 'The bell hauls you up. It is quite cross.'; s.until = s.lock;
      this.air = this.airMax(); Object.assign(this.player, newPlayer(65.5, 141.5)); this.sound('rescue');
    },
    update(dt, I) {
      const s = this.night29; if (!s) return update.call(this, dt, I);
      this.time += dt; this.fx.update(dt);
      if (s.wait > 0) {
        this.target = this.eveningTarget(I);
        if (I.mx || I.mz || this.target && (I.lp || I.usep)) s.wait = 0;
        else { const pause = Math.min(dt, s.wait); s.wait -= pause; dt -= pause; if (s.wait < 1e-8) s.wait = 0; if (dt < 1e-8) return; }
      }
      s.t += dt;
      if (s.t >= DURATION - 1e-8) { s.t = DURATION; return this.eveningEnd(); }
      if (s.id === 4 && Math.random() < dt * 3) this.fx.ring(69.5 + Math.sin(s.t * 4) * 0.45, 50.98, 0x9ce0ef, 2, 1);
      if (s.lock && s.lock <= s.t) { s.lock = 0; s.dug = []; }
      if (s.id === 4) {
        s.oil = s.oil.map(n => Math.max(0, n - dt * (s.pick ? 3 : 5) * (1 + Math.floor(s.t / 45) * 0.2)));
        s.age = (s.age || 0) + dt; if (s.age > (s.pick ? 18 : 24)) { s.hand = null; s.round++; deal(s); }
      }
      if (s.id === 15) {
        const gust = s.pick ? -1 : 1;
        if (Math.random() < dt * 16) this.fx.add({ x: s.cam.x + Math.random() * 26 - 13, y: 0.8, z: 55 + Math.random() * 5, vx: gust * 8, vy: 0.24, vz: 0.12, g: 0, life: 0.75, s: 2.2, c: 0xbfe1ff, k: 0, a: 0.55 });
        s.ship += (Math.min(1, s.score / EVENINGS[15].good) - s.ship) * dt;
        for (const q of s.spots) if (s.wicks[q.i] > s.t - dt && s.wicks[q.i] <= s.t) {
          this.sound('splash', q.x, q.z, 0.25); this.fx.sparks(q.x, 1, q.z, 0xffb466, 9, 0.45, s.pick ? -1 : 1);
        }
      }
      updatePlayer(this, dt, I); if (s.id === 12) s.air = this.air;
    },
  });
}
