// The shop: who comes in, what they want, what they will stand, and the moment at the till.
import { purseOf } from 'slackwater/everdata.js';
import { ITEMS, OBJ } from 'slackwater/items.js';
import { worth } from 'slackwater/bag.js';
import { path } from 'slackwater/path.js';
import { SPOTS, DOOR } from 'slackwater/world.js';
import { STYLES, styleBoost } from 'slackwater/decor.js';
import { REGS, someone, bought, favOf } from 'slackwater/regulars.js';
import { masteryOf } from 'slackwater/works.js';
import { S as season } from 'slackwater/season.js';
import { clamp, rand, pick } from 'slackwater/math.js';

const SK = [0xf0c8a8, 0xd8a07c, 0xb07a58, 0x7a4e3c, 0xe8b898, 0x5a3a30], HAIR = [0x3a2a30, 0x6a3a2a, 0xa8683a, 0xd8a860, 0x9a96a4, 0xe8e0dc, 0x2a2030], CLOTH = [0x3e5a7a, 0x7a3e4a, 0x4a6a5a, 0x8a6a4a, 0x5a4a6a, 0x9a5a3a, 0x3a4a5a, 0x6a6a7a, 0xa88a4a];
// likes: tags they came in for. purse: what they can spend. from: how far the town has recovered before they come.
export const KINDS = {
  fisher: { name: ['A herring man', 'A netmaker', 'A skipper'], likes: ['food', 'fuel', 'tool', 'cloth'], purse: [30, 130], w: 10, hats: ['c_souwester', 'c_cap', null], hair: ['h_short'], beard: 0.6, coat: [0xd8a02c, 0x3e5a7a, 0x4a5a5a] },
  neighbour: { name: ['A neighbour', 'Somebody\'s aunt', 'The baker', 'The sexton'], likes: ['food', 'light', 'cloth', 'remedy'], purse: [30, 180], w: 12, hats: ['c_bonnet', 'c_cap', null, null], hair: ['h_bun', 'h_long', 'h_short'], dress: 0.55, basket: 0.6 },
  child: { name: ['A small person', 'Somebody\'s child'], likes: ['toy', 'curio', 'food'], purse: [12, 90], w: 5, size: 0.72, hats: ['c_cap', null, null], hair: ['h_curls', 'h_short', 'h_long'], until: 18 },
  sailor: { name: ['A sailor', 'A bosun', 'A stoker'], likes: ['drink', 'tool', 'light', 'curio'], purse: [60, 320], w: 6, from: 1, hats: ['c_sailor'], hair: ['h_short'], beard: 0.35, coat: [0x2e4070, 0x3a4a7a, 0xe8e4dc] },
  pilgrim: { name: ['A pilgrim', 'A walker to the Light'], likes: ['light', 'curio', 'food', 'remedy'], purse: [50, 260], w: 5, from: 1, hats: ['c_hood'], hair: [null], coat: [0x7a6a5a, 0x6a5a6a, 0x5a6a5a], hood: 1 },
  gentry: { name: ['A lady from up the line', 'A gentleman with a watch', 'An heiress'], likes: ['luxury', 'cloth', 'food'], purse: [300, 1400], w: 4, from: 2, hats: ['c_top', 'c_sunhat'], hair: ['h_bun', 'h_short'], coat: [0x5a2c44, 0x2c3a5a, 0x3a3a44, 0x7a5a7a], dress: 0.5, sour: 1.15 },
  collector: { name: ['A collector', 'A man from a museum', 'A dealer in oddities'], likes: ['curio', 'luxury'], purse: [260, 2600], w: 3, from: 2, hats: ['c_top', 'c_cap'], hair: ['h_short'], specs: 1, beard: 0.4, coat: [0x4a4438, 0x5a3a2c, 0x34443a] },
  tall: { name: ['A Tall Guest'], likes: ['curio', 'luxury', 'light', 'remedy'], purse: [300, 5200], w: 1, night: 1, tall: 1, sour: 0.9 },
};
// People with money come to have a look first, and bring more of it once they have heard that it is worth it.
export const means = (K, stage) => K.from >= 2 || K.tall ? Math.min(1, 0.45 + 0.55 * Math.max(0, stage - 2) / 2.3) : 1;
export function look(k) { const K = KINDS[k], hat = pick(K.hats || [null]), c = K.coat ? pick(K.coat) : pick(CLOTH); return { k, size: K.size || rand(0.95, 1.06), skin: pick(SK), hair: K.hair && pick(K.hair), hc: pick(HAIR), hat, tc: hat === 'c_souwester' ? 0xd8a02c : hat === 'c_sailor' ? 0xf0ece4 : hat === 'c_top' ? 0x34303c : hat === 'c_sunhat' ? 0xe8d8a8 : hat === 'c_hood' ? c : pick(CLOTH), coat: c, dress: Math.random() < (K.dress || 0), beard: Math.random() < (K.beard || 0) ? (Math.random() < 0.5 ? 'h_beard' : 'h_tache') : null, basket: Math.random() < (K.basket || 0), scarf: Math.random() < 0.3 ? pick([0xc2453b, 0xe8c060, 0x5a9a9a, 0xe0e0e0]) : 0, specs: K.specs, tall: K.tall }; }
const TAGN = { food: 'Something to eat', drink: 'Something to drink', light: 'Lamps and candles', cloth: 'Something to wear', tool: 'Useful things', toy: 'Toys', curio: 'Strange things', remedy: 'Remedies', luxury: 'Fine things', fuel: 'Something to burn' };
const NEWS = { food: ['The herring boats are late. Everybody is hungry.', 'There is a christening. There is always a christening.'], drink: ['The tavern has run dry before noon.', 'It is somebody\'s birthday. It may be everybody\'s.'], light: ['Fog coming. Lamps wanted.', 'The oil boat has sunk again.'], cloth: ['A cold wind from the north, and no coats.', 'The moths have had a good year.'], tool: ['Half the fleet needs mending.', 'Everybody is building something and will not say what.'], toy: ['School is shut. The children are not.', 'It is nearly the Feast of Small Boats.'], curio: ['A museum is in town with a large suitcase.', 'Somebody has written a book about us.'], remedy: ['Everybody has the cough.', 'Dr Pell has the cough.'], luxury: ['A yacht has put in, against advice.', 'A wedding, and not a cheap one.'], fuel: ['Hard frost. Chimneys going all day.', 'The coal cart went into the harbour.'] };
export const STANDING = [0, 12, 34, 75, 140, 240, 380, 560, 800], RANK = ['Nobody yet', 'The salvage shop', 'That shop on the front', 'Our shop', 'A name on the coast', 'Worth the train', 'An institution', 'Older than the pier', 'The Slackwater'];
export const rankOf = s => { let i = 0; while (i < STANDING.length - 1 && s >= STANDING[i + 1]) i++; return i; };

export class Shop {
  constructor(g) { this.g = g; this.open = false; this.cust = []; this.price = {}; this.sat = {}; this.news = null; this.next = null; this.glut = null; this.t = 2; this.streak = 0; this.streakT = 0; this.standing = 0; this.hag = null; this.day = fresh(); this.total = 0; this.sold = 0; this.sales = {}; }
  // ---- what the town wants today ----
  roll(rng) { const from = this.g.stage, tags = ['food', 'fuel', 'light', 'tool', 'curio', 'cloth', ...(from > 0 ? ['drink', 'remedy', 'toy'] : []), ...(from > 1 ? ['luxury'] : [])], make = not => { const tag = rng.pick(tags.filter(t => t !== not)); return { tag, name: TAGN[tag], text: rng.pick(NEWS[tag]), mul: 1.35 + rng.next() * 0.2 }; }; this.news = this.next || make(); this.next = make(this.news.tag); this.glut = rng.next() < 0.5 ? rng.pick(tags.filter(t => t !== this.news.tag && t !== this.next.tag)) : null; for (const k in this.sat) { this.sat[k] = Math.min(1, this.sat[k] + 0.17); if (this.sat[k] >= 1) delete this.sat[k]; } this.day = fresh(); this.streak = 0; }
  demand(id) { const t = ITEMS[id].tags, sw = season(this.g.day).want; return (t.includes(sw[0]) || t.includes(sw[1]) ? 1.1 : 1) * (this.news && t.includes(this.news.tag) ? this.news.mul : 1) * (this.glut && t.includes(this.glut) ? 0.82 : 1) * (this.sat[id] ?? 1); }
  tag(id) { return this.price[id] ?? 1; }
  base(id, q = 0) { const st = this.g.st; return worth(id, q) * (1 + (masteryOf(this.g, id) > 2 ? 0.15 : 0) + (id === 'coin' ? st.coin : 0) + (ITEMS[id].crop ? st.cropPrice : 0)); }
  priceOf(id, q = 0) { return Math.max(1, Math.round(this.base(id, q) * this.tag(id))); }
  finish(page) { const score = page + rankOf(this.standing); return score >= 20 ? 5 : score >= 15 ? 4 : score >= 10 ? 3 : score >= 6 ? 2 : score >= 3 ? 1 : 0; }
  charm() { return this.g.mood().charm; }
  // ---- the window: what is in it is not for sale, but it is why they came in ----
  windows() { return [0, 1, 3, 5][this.g.imp.window || 0]; }
  shown() { return this.g.win.slice(0, this.windows()).filter(Boolean); }
  featured(id) { return (this.g.imp.window || 0) > 1 && this.shown().some(s => s.id === id); }
  pull(c) { let best = null, v = 0; for (const s of this.shown()) { const w = this.wish(c, { s }); if (w > v) { v = w; best = s; } } return { s: best, v: this.g.deals?.blind() ? v * 0.45 : v }; }
  room() { return 4 + this.g.world.lv.shop * 3 + rankOf(this.standing) + [0, 2, 5][this.g.imp.doors || 0]; }
  wares() { const out = [], g = this.g, R = g.world.rooms.shop; for (let z = R.z0 - 1; z <= R.z1; z++) for (let x = R.x0; x <= R.x1; x++) { const o = g.world.obj(x, z), d = o && OBJ[o.id]; if (d?.slots && o.w) o.w.forEach((s, k) => { if (s) out.push({ x, z, o, k, s, fine: fitOf(d, s.id) }); }); } return out; }
  till() { const g = this.g, R = g.world.rooms.shop; if (g.last9?.borrowed) return g.last9.till; for (let z = R.z0; z <= R.z1; z++) for (let x = R.x0; x <= R.x1; x++) if (g.world.obj(x, z)?.id === 'till') return [x, z]; return null; }
  clerk() { const g = this.g, t = this.till(), H = g.hands?.clerk(); if (H) return H; if (!t) return null; for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) { const o = g.world.obj(t[0] + x, t[1] + z); if (o?.id === 'penny') return o; } return null; }
  shelfMax() { return 10 + this.g.st.shelf; }
  // ---- walking ----
  blocked = (x, z) => { const w = this.g.world; if (x === DOOR.x && z === DOOR.z) return false; return w.blockedFor(x, z); };
  go(c, x, z) { const p = path(this.blocked, c.x, c.z, x, z); if (!p) return false; c.path = p; c.pi = 0; return true; }
  beside(x, z) { let best = null, bd = 99; for (const [dx, dz] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const X = x + dx, Z = z + dz; if (this.blocked(X, Z) || !this.inside(X, Z)) continue; const d = (dz === 1 ? 0 : 0.5) + this.cust.filter(c => Math.abs(c.x - X - 0.5) < 0.6 && Math.abs(c.z - Z - 0.5) < 0.6).length; if (d < bd) { bd = d; best = [X, Z]; } } return best; }
  inside(x, z) { const R = this.g.world.rooms.shop; return x >= R.x0 && x <= R.x1 && z >= R.z0 && z <= R.z1; }
  spotInLine(i) { const t = this.till(); if (!t) return null; if (this.lineKey !== t[0] + ',' + t[1] + ',' + this.g.world.objs.size) { // the line runs from the till toward the door
      this.lineKey = t[0] + ',' + t[1] + ',' + this.g.world.objs.size; const L = [], used = new Set(); let [x, z] = t; for (const [dx, dz] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (!this.blocked(t[0] + dx, t[1] + dz) && this.inside(t[0] + dx, t[1] + dz)) { x = t[0] + dx; z = t[1] + dz; break; } if (x === t[0] && z === t[1]) { this.line = []; return null; } L.push([x, z]); used.add(x + ',' + z); const p = path(this.blocked, x, z, DOOR.x, DOOR.z) || []; for (const [px, pz] of p) { const X = Math.floor(px), Z = Math.floor(pz); if (this.inside(X, Z) && Z < DOOR.z - 1 && !used.has(X + ',' + Z)) { L.push([X, Z]); used.add(X + ',' + Z); } } this.bendLine(L, used); this.line = L; } const L = this.line; return L.length ? L[Math.min(i, L.length - 1)] : null; }

  spawn(kind, reg) {
    const g = this.g, west = Math.random() < 0.5, from = west ? SPOTS.westEnd : SPOTS.eastEnd, to = west ? SPOTS.eastEnd : SPOTS.westEnd, K = KINDS[kind], boost = 1 + 0.1 * rankOf(this.standing);
    const c = { k: kind, L: look(kind), name: pick(K.name), x: from[0] + rand(-1, 1), z: from[1] + rand(-1.4, 1.4), a: west ? Math.PI / 2 : -Math.PI / 2, ph: rand(6), sp: rand(1.55, 2.1) * (K.size ? 1.15 : 1) * (K.tall ? 0.75 : 1), st: 'pass', to, stops: 0, purse: Math.round(rand(...K.purse) * boost * means(K, g.stage) * (g.ever ? purseOf(g.ever) : 1)), tries: 0, saw: new Set(), pat: 1, mood: 0.6, bag: [], blink: rand(1, 4), lane: rand(-0.35, 0.35), em: null, limit: 0.3 + Math.random() * 0.5 };
    if (reg) { const R = REGS[reg]; c.reg = reg; c.name = R.name; c.L = { ...look(kind), hair: null, hat: null, beard: null, basket: false, scarf: 0, dress: false, specs: 0, ...R.L, k: kind }; c.sp = 1.7 * (R.L.tall ? 0.75 : 1); c.purse = Math.round(c.purse * 1.8); c.mood = 0.75; c.tea = g.regs[reg]?.tea; }
    const nx = DOOR.x + (west ? -25 : 25); if (!K.tall && Math.hypot(nx - g.player.x, 53 - g.player.z) > 23 && !g.world.blockedFor(nx, 53)) { c.x = nx + rand(-1, 1); c.z = 53.5 + rand(-1, 1); }
    if (K.tall) { c.x = SPOTS.stepsE[0] + rand(-1, 1); c.z = SPOTS.stepsE[1] + 3; c.to = [SPOTS.stepsE[0], SPOTS.stepsE[1] + 3]; } if (!this.go(c, DOOR.x, 53)) return null; this.cust.push(c); return c;
  }
  say(c, icon, t = 1.6, text) { c.em = { icon, t, t0: this.g.time, text }; }

  update(dt) {
    const g = this.g, h = g.hour, st = g.st; this.t -= dt; if (this.streakT > 0 && (this.streakT -= dt) <= 0) this.streak = 0;
    // the street
    if (this.t <= 0) {
      const night = h >= 20.8, rank = rankOf(this.standing), busy = h < 8 ? 0.35 : h < 11 ? 0.9 : h < 14 ? 1.15 : h < 18 ? 1 : h < 20.8 ? 0.75 : 0.35, wx = { clear: 1, grey: 0.95, rain: 0.7, fog: 0.75, storm: 0.35, snow: 0.9 }[g.weather];
      const eve = h >= 18 && this.open ? [1, 1.5, 2][g.imp.gas || 0] + (st.eve || 0) : 1, foot = busy * wx * eve * (1 + (g.imp.till > 2 ? 0.1 : 0) + st.foot + rank * 0.13 + g.stage * 0.16 + (g.paper || 0) * 0.35 + (g.market ? 0.7 : 0) + (g.built?.market ? 0.2 : 0) + (g.deals?.foot() || 0)); this.t = rand(2.3, 4.7) / Math.max(0.15, foot);
      const inn = this.cust.filter(c => c.in).length, cap = this.room(), M = g.mood().tier, who = k => { let m = 1; for (const s in M) if (M[s] && STYLES[s].who.includes(k)) m += M[s] * 0.35; return m; }; const pool = Object.entries(KINDS).filter(([, K]) => (K.from || 0) <= g.stage && (night ? K.night || Math.random() < 0.25 : !K.night || (K.tall && g.kept('tallmask') && this.standing > 2)) && (!K.until || h < K.until) && !(K.night && (g.stage < 2 || !this.open)));
      if (this.cust.length < 14 + g.stage * 3 && inn < cap + 3 && pool.length && !g.asleep) { const reg = this.open && Math.random() < 0.2 ? someone(g, night) : null; let s = pool.reduce((a, [k, K]) => a + K.w * who(k) * (this.news && K.likes.includes(this.news.tag) ? 1.3 : 1) * (K.night ? night ? 9 : 2.2 : 1), 0) * Math.random(), k = pool[0][0]; for (const [id, K] of pool) { s -= K.w * who(id) * (this.news && K.likes.includes(this.news.tag) ? 1.3 : 1) * (K.night ? night ? 9 : 2.2 : 1); if (s <= 0) { k = id; break; } } if (reg) this.spawn(REGS[reg].k, reg); else this.spawn(k); }
    }
    const line = this.cust.filter(c => c.st === 'queue' || c.st === 'pay').sort((a, b) => a.qn - b.qn); line.forEach((c, i) => { c.qi = i; });
    for (let i = this.cust.length - 1; i >= 0; i--) { const c = this.cust[i]; this.one(c, dt, line); if (c.gone) this.cust.splice(i, 1); }
    this.chatter();
    const p = this.clerk(); if (p && line[0]?.st === 'pay' && !this.hag) { p._w = (p._w || 0) + dt; if (p._w > (p.wait || 2.6)) { p._w = 0; p._s = g.time; this.sell(line[0], p.mul || 1, true); } }
  }
  walk(c, dt) { // true when there
    if (!c.path || c.pi >= c.path.length) { c.v = 0; return true; } let [tx, tz] = c.path[c.pi]; if (!c.in) tz += c.lane; const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), sp = c.sp * (c.in ? 0.85 : 1) * (c.st === 'leave' && c.mood < 0.2 ? 1.35 : 1); if (d < Math.max(0.14, sp * dt)) { c.pi++; return this.walk(c, 0); }
    let vx = dx / d, vz = dz / d; for (const o of this.cust) if (o !== c && o.in === c.in) { const ex = c.x - o.x, ez = c.z - o.z, e = Math.hypot(ex, ez); if (e < 0.5 && e > 0.001) { vx += ex / e * 0.5 * (0.5 - e) * 2; vz += ez / e * 0.5 * (0.5 - e) * 2; } }
    c.x += vx * sp * dt; c.z += vz * sp * dt; c.v = sp; const step = Math.floor(c.ph / Math.PI); c.ph += dt * sp * 5.2; if (c.in && step !== Math.floor(c.ph / Math.PI)) this.g.snd?.at('stepwood', c.x, c.z, 0.13, { gap: 0.14, pitch: c.k === 'child' ? 1.4 : 0.85 + (c.lane || 0) * 0.4 }); const a = Math.atan2(vx, vz); c.a += Math.atan2(Math.sin(a - c.a), Math.cos(a - c.a)) * Math.min(1, dt * 9); return false;
  }
  face(c, x, z, dt) { const a = Math.atan2(x - c.x, z - c.z); c.a += Math.atan2(Math.sin(a - c.a), Math.cos(a - c.a)) * Math.min(1, dt * 8); }
  leave(c, icon, mood) { if (mood !== undefined) c.mood = mood; for (const b of c.bag.splice(0)) this.putBack(b); if (icon) this.say(c, icon, 2); c.st = 'leave'; if (!this.go(c, DOOR.x, DOOR.z + 1)) { c.gone = 1; } }
  putBack(b) { const s = b.o.w?.[b.k]; if (s && s.id === b.id && (s.q || 0) === b.q) s.n++; else if (b.o.w && !s) b.o.w[b.k] = { id: b.id, n: 1, q: b.q }; else this.g.give(b.id, 1, b.q, 'shop'); }
  one(c, dt, line) {
    const g = this.g, K = KINDS[c.k]; c.blink -= dt; if (c.blink < 0) c.blink = rand(1.6, 5); if (c.em && (c.em.t -= dt) <= 0) c.em = null; if (c.sipT > 0) c.sipT -= dt; c.in = c.z < DOOR.z + 1 && c.z > 43 && c.x > 65 && c.x < 88;
    switch (c.st) {
      case 'pass': if (this.walk(c, dt)) { const see = !c.gazed && this.shown().length ? this.pull(c) : null; if (see?.s && (see.v > 0.5 || c.k === 'child') && !this.blocked(DOOR.x + 3, 52) && this.cust.filter(o => o.st === 'gaze').length < 3) { c.gazed = 1; c.pullv = see.v; if (this.go(c, DOOR.x + 3 + (c.k === 'child' ? 0 : Math.floor(Math.random() * 3) - 1), 52)) { if (c.k === 'child') { const end = c.path.at(-1); end[1] = 51.74 - c.lane; end[0] = 72.4 + c.lane; } c.st = 'gaze'; c.gz = see.s.id; c.lt = rand(1.4, 2.8); break; } } const W = this.open && this.till() ? this.wares() : [], want = W.length ? Math.max(...W.map(w => this.wish(c, w))) : 0, inn = this.cust.filter(o => o.in || o.st === 'enter').length, p = !W.length ? 0 : clamp(0.4 + Math.min(0.22, new Set(W.map(w => w.s.id)).size * 0.03) + g.st.enter + this.charm() * 0.012 + rankOf(this.standing) * 0.035 + (want > 1.1 ? 0.22 : 0) + (c.pullv ? 0.12 + Math.min(0.25, c.pullv * 0.12) : 0) + (g.imp.doors > 1 ? 0.1 : 0) + (K.tall || c.reg || c.trip || c.thief ? 1 : 0)); if ((c.thief || inn < this.room()) && Math.random() < p && this.go(c, DOOR.x, DOOR.z - 1)) { c.st = 'enter'; } else if (c.trip && W.length && inn >= this.room()) { c.st = 'gaze'; c.gz = pick(W).s.id; c.lt = rand(2, 4); this.go(c, DOOR.x + pick([-3, -2, 2, 3, 4]), 52); } else { c.st = 'by'; if (K.tall && !this.open) this.say(c, 'dots', 2); if (!this.go(c, c.to[0], c.to[1])) c.gone = 1; } } break;
      case 'gaze': if (this.walk(c, dt)) { this.face(c, c.x, c.z - 2, dt); if (!c.em && c.lt > 0.6) this.say(c, c.gz, c.lt); if ((c.lt -= dt) <= 0) { c.st = 'pass'; if (!this.go(c, DOOR.x, 53)) c.gone = 1; } } break;
      case 'ask': { const there = this.walk(c, dt); if (there) this.face(c, g.player.x, g.player.z, dt); c.pat -= dt / 60 / (1 + g.st.patience); if (!c.em) this.say(c, c.ask.id, 3); if (c.pat <= 0) { this.leave(c, 'dots', 0.3); } break; }
      case 'cup': this.cupTick(c, dt); break;
      case 'by': if (this.walk(c, dt)) c.gone = 1; break;
      case 'enter': if (this.walk(c, dt)) { g.snd?.at('doorbell', c.x, c.z, 0.5); g.doorT = 0.5; if (this.wantsAsk(c) || this.wantsCup(c)) break; this.choose(c); } else if (Math.hypot(c.x - DOOR.x - 0.5, c.z - DOOR.z - 0.5) < 1.2) g.doorT = 0.6; break;
      case 'browse': if (this.walk(c, dt)) { c.st = 'look'; c.lt = rand(1.0, 2.2); this.inspect(c); } break;
      case 'look': { const w = c.want; this.face(c, c.sight?.x ?? w.x + 0.5, c.sight?.z ?? w.z + 0.5, dt); if ((c.lt -= dt) <= 0) this.judge(c); break; }
      case 'queue': case 'pay': { const at = this.spotInLine(c.qi), t = this.till(); if (!at || !t) { this.leave(c, 'huff', 0.1); break; } if (c.sx !== at[0] || c.sz !== at[1]) { c.sx = at[0]; c.sz = at[1]; if (!this.go(c, at[0], at[1])) { this.leave(c, 'dots', 0.4); break; } const end = c.path.at(-1); end[0] += (c.lane || 0) * 0.42; end[1] -= (c.lane || 0) * 0.24; } const there = this.walk(c, dt); if (there) { const ahead = line[c.qi - 1]; this.face(c, ahead?.x ?? t[0] + 0.5, ahead?.z ?? t[1] + 0.5, dt); if (c.qi === 0 && c.st !== 'pay') { c.st = 'pay'; c.counter = g.counterAt(...t); } } if (this.hag?.c !== c) { c.pat -= dt / (c.qi === 0 ? 34 : 48) / (1 + g.st.patience + (g.imp.till ? 0.25 : 0)); if (c.pat < 0.35 && !c.em && Math.random() < dt * 0.4) this.say(c, 'clock', 1.4); if (c.pat <= 0) { this.leave(c, 'huff', 0.05); g.snd?.at('huff', c.x, c.z, 0.5); this.streak = 0; g.missed?.(c); } } break; }
      case 'leave': if (this.walk(c, dt)) { c.st = 'by'; if (!this.go(c, c.to[0], c.to[1])) c.gone = 1; } else if (Math.hypot(c.x - DOOR.x - 0.5, c.z - DOOR.z - 0.5) < 1.2) g.doorT = 0.5; break;
    }
  }
  souvenir(c, it) { return c?.trip && it.tags.some(t => t === 'curio' || t === 'toy'); }
  demandFor(c, id) { const k = this.demand(id); return this.souvenir(c, ITEMS[id]) ? k / (this.sat[id] ?? 1) : k; }
  likes(c, it) { return this.souvenir(c, it) ? 2 : it.tags.filter(t => KINDS[c.k].likes.includes(t)).length; }
  wish(c, w) { const it = ITEMS[w.s.id], m = this.likes(c, it); return (favOf(c, w.s.id) ? 2.2 : 1) * (it.fl ? 0.7 + this.taste(c.k, w.s.id) * 0.75 : 1) * (this.featured(w.s.id) ? 1.4 : 1) * (m ? 1 + (m - 1) * 0.2 : 0.34) * this.demandFor(c, w.s.id) * (0.9 + (w.s.q || 0) * 0.25); }
  // Now and then somebody comes in for one particular thing, and will pay well over the odds not to have to go home without it.
  wantsAsk(c) {
    const g = this.g; if (c.k === 'tall' || this.standing < 6 || this.cust.some(o => o.st === 'ask') || g.time - (this.askT ?? -40) < 55 || Math.random() > (c.reg ? 0.5 : 0.22)) return false; const t = this.till(); if (!t) return false;
    const have = new Set(); for (const b of g.works.bags(t[0], t[1])) for (const s of b) if (s && ITEMS[s.id].tags.length) have.add(s.id); const likes = KINDS[c.k].likes, L = Object.keys(ITEMS).filter(id => { const it = ITEMS[id]; return it.tags.some(t => likes.includes(t)) && it.value >= 8 && it.value * 1.7 < c.purse * 1.5 && (have.has(id) || g.did['m_' + id] || this.sales[id]); }), best = L.filter(id => have.has(id)); if (!L.length) return false;
    const favs = c.reg ? REGS[c.reg].fav.filter(id => L.includes(id)) : [], id = favs.length ? pick(favs) : Math.random() < 0.72 && best.length ? pick(best) : pick(L), at = this.beside(t[0], t[1]) || [DOOR.x, DOOR.z - 1]; let to = null; for (let k = 0; k < 14 && !to; k++) { const x = DOOR.x - 2 + Math.floor(Math.random() * 6), z = DOOR.z - 1 - Math.floor(Math.random() * 3); if (this.inside(x, z) && !this.blocked(x, z) && (x !== at[0] || z !== at[1]) && x !== DOOR.x) to = [x, z]; } if (!to || !this.go(c, ...to)) return false;
    this.askT = g.time; c.st = 'ask'; c.ask = { id, pay: Math.round(this.base(id) * this.demand(id) * (1.55 + Math.random() * 0.5)) }; this.say(c, id, 4); g.sound?.('ask'); return true;
  }
  // Found one. Straight to the till with it.
  fulfil(c) { const g = this.g, t = this.till(); if (!c.ask || !t) return false; for (const b of g.works.bags(t[0], t[1])) { const s = b.reduce((a, e) => e && e.id === c.ask.id && (!a || (e.q || 0) < (a.q || 0)) ? e : a, null); if (!s) continue; const q = s.q || 0; if (!--s.n) b[b.indexOf(s)] = null; c.bag.push({ id: s.id, q, price: Math.round(c.ask.pay * (1 + q * 0.35)), o: {}, k: 0, fine: 1, good: 1, asked: 1 }); this.standing += 1; g.count('asked'); c.ask = null; this.sell(c); return true; } return false; }
  choose(c) { const W = this.wares().filter(w => !c.saw.has(w.o.id + w.x + ',' + w.z + w.k)); if (!W.length || c.tries >= 3) return c.bag.length ? this.toTill(c) : this.leave(c, c.tries ? 'dear' : 'dots', 0.4); let sum = 0; const S = W.map(w => { const afford = this.priceOf(w.s.id, w.s.q) <= c.purse ? 1 : 0.12, v = Math.pow(this.wish(c, w), 2.2) * afford; sum += v; return v; }); let r = Math.random() * sum, i = 0; while (i < W.length - 1 && (r -= S[i]) > 0) i++; const w = W[i], at = this.beside(w.x, w.z); c.saw.add(w.o.id + w.x + ',' + w.z + w.k); if (!at || !this.go(c, ...at)) { c.tries++; return c.tries > 2 ? this.leave(c, 'dots', 0.4) : this.choose(c); } c.want = w; c.st = 'browse'; }
  will(c, id, q, fine = 1) { const it = ITEMS[id], m = this.likes(c, it); return this.base(id, q) * this.demandFor(c, id) * fine * (this.g.deals?.press(id, q) ?? 1) * (favOf(c, id) ? 1.35 : 1) * (it.fl ? 0.88 + this.taste(c.k, id) * 0.3 : 1) * (0.98 + (m ? 0.2 + (m - 1) * 0.08 : -0.06) + (c.r ??= Math.random()) * 0.3 + Math.min(0.3, this.charm() * 0.012) + this.g.st.price + (c.k === 'tall' ? 0.6 : 0)); }
  judge(c) {
    const w = c.want, s = w.o.w?.[w.k]; if (!s) { this.say(c, 'dots', 1.2); return this.choose(c); } const price = this.priceOf(s.id, s.q), will = this.will(c, s.id, s.q || 0, w.fine);
    if (price <= will && price <= c.purse) { const b = { id: s.id, q: s.q || 0, price, o: w.o, k: w.k, fine: w.fine, good: price < will * 0.76 }; (w.o.was ||= [])[w.k] = s.id; if (!--s.n) w.o.w[w.k] = null; c.purse -= price; c.lift = { from: c.sight, t: this.g.time, good: b.good }; c.bag.push(b); this.say(c, b.good ? 'heart' : 'yes', 1.3); if (b.good) c.mood = Math.min(1, c.mood + 0.25); while (!c.trip && w.o.w[w.k] && c.bag.length < 6 && price < c.purse * 0.14 && Math.random() < 0.42 + this.g.st.more + (this.g.deals?.more() || 0)) { c.bag.push({ ...b }); c.purse -= price; if (!--w.o.w[w.k].n) w.o.w[w.k] = null; } this.g.snd?.at('take', c.x, c.z, 0.4); (w.o._j ||= [])[w.k] = this.g.time; if (!c.trip && c.bag.length < 6 && c.stops++ < 3 && Math.random() < 0.4 + this.g.st.more + (this.g.deals?.more() || 0) + (b.good ? 0.2 : 0)) return this.choose(c); return this.toTill(c); }
    c.recoil = this.g.time; c.tries++; c.mood -= 0.18; this.say(c, 'dear', 1.4); if (price > will) this.g.dear = { id: s.id, t: this.g.time }; this.choose(c);
  }
  toTill(c) { c.st = 'queue'; c.qn = this.qn = (this.qn || 0) + 1; c.sx = undefined; }
  // ---- at the till ----
  waiting() { const c = this.cust.find(c => c.st === 'pay'); return c || null; }
  sum(c) { return c.bag.reduce((s, b) => s + b.price, 0); }
  // What the room itself puts on the bill: its style, its window and the noise the till makes.
  extras(c, all) { const g = this.g, m = g.mood(), out = []; let s = 0, w = 0, by = {}; for (const b of c.bag) { const k = styleBoost(m, b.id); if (k) s += b.price * k; if (this.featured(b.id)) w += b.price * 0.125; } if (s) { let top = null; for (const k in m.tier) if (m.tier[k] && (!top || m.sty[k] > m.sty[top])) top = k; out.push({ name: STYLES[top].name, n: Math.max(1, Math.round(s)), ic: 'room' }); } if (w) out.push({ name: 'As seen in the window', n: Math.max(1, Math.round(w)), ic: 'window' }); const t = [0, 0, 0.04, 0.09][g.imp.till || 0]; if (t) out.push({ name: g.imp.till > 2 ? 'The Cathedral' : 'The till', n: Math.max(1, Math.round(all * t)), ic: 'till' }); return out; }
  startHaggle(c) { if (this.pr) return; this.hag = { c, v: 0, limit: clamp(c.limit * (KINDS[c.k].sour || 1) + this.g.st.haggle + (c.mood - 0.6) * 0.15, 0.2, 1.05), t: 0 }; }
  haggle(dt) { const H = this.hag; if (!H) return; H.t += dt; H.v += dt * (0.34 + H.v * 0.3); const r = H.v / H.limit; H.r = r; H.c.face = r < 0.5 ? 'f_happy' : r < 0.8 ? 'f_head' : 'f_cross'; H.c.shiver = clamp((r - 0.45) * 1.8); if (r >= 1) { this.hag = null; H.c.shiver = 0; H.c.face = null; this.g.snd?.play('sour', { vol: 0.7 }); if (this.g.last9) return this.sell(H.c, 1, false, true); this.g.sour?.(H.c); if (this.g.st.soft) { this.say(H.c, 'huff', 1.6); this.sell(H.c, 1, false, true); } else { this.standing = Math.max(0, this.standing - 1); this.streak = 0; this.leave(H.c, 'storm', 0); } } }
  atTill(dt, I) { if (I.l || I.use2) this.haggle(dt); else { if (this.hag.t < 0.22) this.hag.v = 0; this.endHaggle(); } }
  endHaggle() { const H = this.hag; if (!H) return; this.hag = null; H.c.shiver = 0; H.c.face = null; const sharp = H.v / H.limit > 0.82; this.sell(H.c, 1 + H.v * 0.62, false, false, sharp, H.v); }
  sell(c, mul = 1, clerk, soured, sharp, hv = 0) {
    const g = this.g; if (!c.bag.length) return this.leave(c); if (!clerk && !soured) { this.streak = this.streakT > 0 ? this.streak + 1 : 1; this.streakT = 11 + g.st.rushT; } const run = clerk ? 0 : Math.min(12, Math.max(0, this.streak - 1)) * (0.015 + g.st.rush), all = this.sum(c), rung = Math.round(all * mul * (1 + run)), ex = this.extras(c, all), read = clerk || soured ? { take: rung + ex.reduce((s, e) => s + e.n, 0), steps: [] } : g.house.read(c, rung + ex.reduce((s, e) => s + e.n, 0), { items: c.bag, sum: all, streak: this.streak, mul, sharp, clerk }), take = read.take; g.earn(take, 'shop'); this.day.sales = (this.day.sales || 0) + 1; for (const e of read.steps) this.day.house = (this.day.house || 0) + 1; const bond = c.reg && !soured ? bought(g, c, c.bag) : null;
    for (const b of c.bag) { this.sat[b.id] = Math.max(0.45, (this.sat[b.id] ?? 1) - 0.022); this.day.items[b.id] = (this.day.items[b.id] || 0) + 1; this.sales[b.id] = (this.sales[b.id] || 0) + 1; this.day.n++; this.sold++; this.standing += (b.good ? 0.5 : 0.22) + (b.q || 0) * 0.25 * (1 + g.st.stand); } this.day.coin += take; this.total += take; if (take > this.day.best) this.day.best = take; g.xp('keeper', 2 + Math.sqrt(take) * 0.55 + (sharp ? 4 : 0));
    const tall = c.k === 'tall'; if (tall) { const n = 1 + (Math.random() < 0.5 ? 1 : 0); g.give('coin', n, 0, 'tall'); }
    c.purchase = c.bag.map(b => ({ id: b.id })); c.paid = g.time; c.run = clerk || soured ? 0 : this.streak;
    g.onSale?.(c, { take, all, mul, run, clerk, soured, sharp, streak: this.streak, items: c.bag.slice(), hv, rung, ex, steps: read.steps, bond }); c.bag.length = 0; c.mood = soured ? 0.2 : 0.9; this.say(c, soured ? 'huff' : sharp ? 'yes' : 'heart', 1.8); c.st = 'leave'; if (!this.go(c, DOOR.x, DOOR.z + 1)) c.gone = 1;
  }
  shut() { this.open = false; if (this.hag) this.endHaggle(); for (const c of this.cust) if (['enter', 'browse', 'look', 'ask', 'gaze'].includes(c.st) || (c.st === 'pass')) { if (c.in) this.leave(c, 'dots', 0.4); else { c.st = 'by'; if (!this.go(c, c.to[0], c.to[1])) c.gone = 1; } } }
  clear() { for (const c of this.cust) for (const b of c.bag) this.putBack(b); this.cust.length = 0; this.reply = null; this.hag = null; this.open = false; }
}
const fresh = () => ({ n: 0, coin: 0, best: 0, items: {}, other: 0, spent: 0, sales: 0 });
// Food in a crate, coats on a rail: a tenth more for a thing kept where it belongs.
export const fitOf = (d, id) => (d.fine || 1) * (d.fit && d.fit.some(t => ITEMS[id].tags.includes(t)) ? 1.1 : 1);
