// Days that are not like the other days. What they are is in daydata.js; this is how one is chosen, how it runs, and how it is tidied away again.
import { DAYS, ORDER } from 'slackwater/daydata.js';
import { weatherOf } from 'slackwater/game.js';
import { ITEMS, OBJ } from 'slackwater/items.js';
import { DOOR, tideOf } from 'slackwater/world.js';
import { MW, SHORE, F } from 'slackwater/defs.js';
import { path } from 'slackwater/path.js';
import { seasonOf, festDay } from 'slackwater/season.js';
import { RNG, hash, rand, clamp, angleDelta } from 'slackwater/math.js';
export const newDays = () => ({ on: null, d: 0, s: null, last: 0, next: null, nd: 0, seen: {}, kept: {}, marks: {}, later: [], iou: 0, foot: null, sky: null, low: 0 });
const GAP = 3, AGAIN = 44, MISSED = 12, FLOOR = 90;
export const ofDay = id => DAYS[id];

export class Days {
  constructor(g) { this.g = g; this.men = []; this.crumbs = []; this.show = 0; this.wake(); }
  get C() { return this.g.cal9; }
  get D() { const C = this.C; return C.on && C.d === this.g.day ? DAYS[C.on] : null; }
  get S() { return this.C.s; }
  is(id) { return this.C.on === id && this.C.d === this.g.day; }
  // Puts everybody back where they ought to be, first thing or after a save.
  wake() { this.men = []; this.crumbs = []; const D = this.D; if (D) D.men?.(this, this.S, this.g); }

  // ---- which day it is going to be ----
  fits(id, d) {
    const g = this.g, D = DAYS[id], C = this.C, S = C.seen[id]; if (!D || festDay(d) || g.stage < D.from || (D.to && g.stage > D.to) || (D.se && !D.se.includes(seasonOf(d))) || !(D.wx || ['clear', 'grey', 'fog', 'snow']).includes(weatherOf(g.seed, d)) || (D.tide && !D.tide(tideOf(d))) || (D.when && !D.when(this, g))) return false;
    return !S || (D.once && S.r !== '' ? false : d - S.d >= (S.r === '' ? MISSED : AGAIN));
  }
  plan(note) {
    const g = this.g, C = this.C, d = g.day + 1; if (g.first?.on || g.stage < 0.3 || d < 7 || d - C.last < GAP + (hash(g.seed, d, 41) < 0.5 ? 1 : 0)) return; const L = ORDER.filter(id => this.fits(id, d)); if (!L.length) return; const fresh = L.filter(id => !C.seen[id]), r = new RNG(g.seed * 31 + d * 977), pool = fresh.length ? fresh.slice(0, 5) : L.sort((a, b) => C.seen[a].d - C.seen[b].d).slice(0, 4), id = r.pick(pool), D = DAYS[id];
    C.next = id; C.nd = d; if (D.news) g.shop.next = { ...D.news }; if (D.eve) note?.(D.eve, D.ic);
  }
  dawn(note) {
    const g = this.g, C = this.C; this.over(note); if (C.foot && C.foot.d < g.day) C.foot = null; for (const e of C.later.filter(e => e.d <= g.day)) this.due(e, note); C.later = C.later.filter(e => e.d > g.day);
    const id = C.next; C.next = null; if (id && C.nd === g.day && DAYS[id] && !festDay(g.day) && !g.first?.on) this.start(id, note); g.tide = g.tideNow(); this.plan(note);
  }
  start(id, note) {
    const g = this.g, C = this.C, D = DAYS[id], again = C.seen[id]; Object.assign(C, { on: id, d: g.day, s: { n: 0 }, last: g.day }); if (D.sky) g.weather = D.sky; if (D.news) { g.shop.news = { ...D.news }; if (g.shop.glut === D.news.tag) g.shop.glut = null; } C.seen[id] = { d: g.day, r: '', k: (again?.k || 0) + 1 }; D.begin?.(this, this.S, g); if (note) { note((again && D.again) || D.note, D.ic); const N = g.notes[g.notes.length - 1]; if (N) N.day = D.n; } this.wake(); this.show = 1; g.count('odddays'); return D;
  }
  // The end of it. Whatever was stood about the place for the day goes back wherever it came from.
  over() {
    const g = this.g, C = this.C, W = g.world; for (const [i, o] of [...W.objs]) if (OBJ[o.id]?.day9) W.setObj(i % MW, Math.floor(i / MW), null); if (!C.on) return; const D = DAYS[C.on]; D?.end?.(this, C.s, g); for (const q of g.town.list) if (q.led9) { q.led9 = 0; q.led = 0; q.gos = 0; } this.men = []; C.on = null; C.s = null;
  }
  // Something that was put off until later, and it is later.
  due(e, note) { const g = this.g; if (e.coin) g.earn(e.coin, 'day'); if (e.k) g.earn(this.worth(e.k), 'day'); for (const id in e.give || {}) g.give(id, e.give[id], e.q || 0, 'quiet'); if (e.who) g.hearts2(e.who, e.h || 15); if (e.mark) this.C.marks[e.mark] = g.day; if (e.t) note?.(e.t, e.ic); }
  later(n, e) { this.C.later.push({ d: this.g.day + n, ...e }); }

  // ---- what things are worth: a share of what the shop takes on an ordinary day ----
  get avg() { const H = this.g.trade.hist, L = H.slice(-6).filter(n => n > 0); return Math.max(FLOOR * (1 + this.g.stage), L.length ? L.reduce((a, b) => a + b, 0) / L.length : 0); }
  worth(k) { const n = this.avg * k, p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.max(5, Math.round(n / p) * p); }
  // It went well, or at any rate it went.
  win(r, o = {}) {
    const g = this.g, C = this.C, D = this.D, S = this.S; if (!D || S.done) return; S.done = 1; S.r = r; C.seen[C.on].r = r; const got = []; if (o.coin) { const n = this.worth(o.coin); g.earn(n, 'day'); got.push(['coin', n]); } for (const id in o.items || {}) { g.give(id, o.items[id], o.q || 0, 'quiet'); got.push([id, o.items[id]]); } for (const w in o.hearts || {}) g.hearts2(w, o.hearts[w]); if (o.stand) g.shop.standing += o.stand;
    if (o.keep) { if (!C.kept[o.keep]) { C.kept[o.keep] = g.day; g.give(o.keep, 1, 0, 'quiet'); got.push([o.keep, 1]); } else { const n = this.worth(0.12); g.earn(n, 'day'); got.push(['coin', n]); } } if (o.mark) C.marks[o.mark] = g.day; if (o.foot) C.foot = { k: o.foot, d: g.day + (o.days || 3) }; g.xp('keeper', 12 + g.stage * 6); g.count('odddone'); g.sound('discover'); g.punch = 0.6; g.refresh(); g.ui?.day28?.(D, r, got); g.ui?.dirty(); g.ui?.saveSoon?.();
  }

  // ---- people, birds and hats ----
  add(o) { const m = { kind: 'folk', a: 0, ph: rand(6), v: 0, y: 0, sp: 1.7, blink: rand(1, 4), t: 0, ...o }; [m.x, m.z] = m.fly ? [m.x, m.z] : this.near(m.x, m.z); this.men.push(m); return m; }
  man(id) { return this.men.find(m => m.id === id); }
  drop(m) { const i = this.men.indexOf(m); if (i >= 0) this.men.splice(i, 1); }
  blocked = (x, z) => x === DOOR.x && z === DOOR.z ? false : this.g.world.blockedFor(x, z);
  near(x, z) { if (!this.blocked(Math.floor(x), Math.floor(z))) return [x, z]; for (let R = 1; R < 7; R++) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (Math.max(Math.abs(i), Math.abs(j)) === R && !this.blocked(Math.floor(x) + i, Math.floor(z) + j)) return [Math.floor(x) + i + 0.5, Math.floor(z) + j + 0.5]; return [x, z]; }
  go(m, x, z, then) { const p = path(this.blocked, m.x, m.z, Math.floor(x), Math.floor(z), 9000); m.then = then || null; if (!p) { m.x = x; m.z = z; m.path = null; m.then = null; then?.(m); return false; } m.path = p; m.pi = 0; if (p.length) p[p.length - 1] = [x, z]; return true; }
  lead(id, x, z, from) { const q = this.g.town.list.find(f => f.id === id); if (q) q.led9 = 1; return this.g.first.put(id, x, z, from); }
  let(id) { const q = this.g.town.list.find(f => f.id === id); if (q?.led9) { q.led9 = 0; q.led = 0; q.gos = 0; q.path = null; q.t = 0.5; } }
  bark(m, text, t = 2.4) { m.say = text; m.sayT = t; this.g.fx.text(m.x, (m.y || 0) + (m.kind === 'box' ? 1.0 : 1.75), m.z, text, { c: '#fff4dc', size: 16, life: t, vy: 0.12, vx: 0 }); }
  dist(x, z) { return Math.hypot(this.g.player.x - x, this.g.player.z - z); }
  walkers(dt) {
    const p = this.g.player, F = this.men.filter(m => m.fol); if (F.length) { const L = this.crumbs, q = L[L.length - 1]; if (!q || Math.hypot(q[0] - p.x, q[1] - p.z) > 0.3) L.push([p.x, p.z]); if (L.length > 90) L.shift(); } else this.crumbs.length = 0;
    for (const m of [...this.men]) {
      m.t += dt; m.blink -= dt; if (m.blink < 0) m.blink = rand(1.8, 5.5); if (m.sayT > 0) m.sayT -= dt; m.v = 0; if (m.kind !== 'folk') continue; let to = null, sp = m.sp;
      if (m.path) { if (m.pi >= m.path.length) { m.path = null; const f = m.then; m.then = null; f?.(m); continue; } to = m.path[m.pi]; if (Math.hypot(to[0] - m.x, to[1] - m.z) < Math.max(0.12, sp * dt)) { m.pi++; continue; } }
      else if (m.fol) { const k = (F.indexOf(m) + 1) * 3, L = this.crumbs, q = L[L.length - 1 - k]; if (q && Math.hypot(q[0] - m.x, q[1] - m.z) > 0.16) { to = q; sp = Math.min(6, 1.6 + Math.hypot(q[0] - m.x, q[1] - m.z) * 2.6); } else if (!q && this.dist(m.x, m.z) > 1.1 && L.length) { to = [p.x, p.z]; sp = 2; } }
      if (to) { const dx = to[0] - m.x, dz = to[1] - m.z, l = Math.hypot(dx, dz) || 1, s = Math.min(l, sp * dt); m.x += dx / l * s; m.z += dz / l * s; m.v = sp; m.ph += dt * sp * 5.2; m.a += angleDelta(m.a, Math.atan2(dx, dz)) * Math.min(1, dt * 9); } else if (m.eyes !== 0 && this.dist(m.x, m.z) < 4.5) m.a += angleDelta(m.a, Math.atan2(p.x - m.x, p.z - m.z)) * Math.min(1, dt * 5); else if (m.rest != null) m.a += angleDelta(m.a, m.rest) * Math.min(1, dt * 4);
    }
  }
  // Is there room to stop and listen to somebody?
  free() { const g = this.g; return !g.ui?.isOpen?.() && !g.shop.hag && !g.shop.pr && !g.player.fish && !g.asleep && !g.voy.away && g.under < 0.3; }
  // True once, at the hour or the first moment after it.
  hit(k, h) { const S = this.S; if (S['h' + k] || this.g.hour < h) return false; S['h' + k] = 1; return true; }
  scene(k, cb) { const g = this.g, D = this.D, X = D?.sc[k]; if (!X) return; const beats = typeof X.b === 'function' ? X.b(this, this.S, g) : X.b, id = this.C.on, end = got => { if (this.C.on !== id) return; cb?.(got ?? X.def); g.ui?.dirty(); g.ui?.saveSoon?.(); }; if (!g.ui?.scene) return end(); const at = { w: X.who || 'quill', who: X.who || null, pic: X.pic, c: { t: X.t }, beats, small: X.s || D.n, done: () => end(at.got) }; g.ui.scene(at); }
  // Something held out to somebody who may or may not want it. Which of the wants it was, or -1.
  offer(W, no) { const g = this.g, S = this.S, B = S.b ||= {}, s = g.held(), left = W.map((w, i) => i).filter(i => !B[i]); if (!left.length) return -1; const i = s ? left.find(i => W[i].ok(s.id, s.q || 0, g)) : undefined; if (i === undefined || s.n < (W[i].n || 1)) { g.hint(i !== undefined ? `${W[i].n} of them, all at once.` : (s && ITEMS[s.id] ? no || 'That is very kind, but no. ' : 'Hold out something. ') + W[left[0]].t + '.', 'offer' + left[0] + (s?.id || '')); g.sound('deny', undefined, undefined, 0.5); return -1; } B[i] = s.id; s.n -= W[i].n || 1; if (s.n <= 0) g.inv[g.sel] = null; g.sound('place'); g.fx.sparks(g.player.x, 1, g.player.z, 0xffe27a, 10, 0.5); g.ui?.dirty(); return i; }
  put(x, z, id, o = {}) { const W = this.g.world; if (W.obj(x, z) || W.wall(x, z) || W.solidAt(x, z)) return false; W.setObj(x, z, { id, ...o }); return true; }
  take(t) { this.g.world.setObj(t.tx, t.tz, null); }
  left(id) { let n = 0; for (const o of this.g.world.objs.values()) if (o.id === id) n++; return n; }
  // Dry places on the sand.
  dry(n, z0, z1, x0 = 16, x1 = 110, gap = 5) { const g = this.g, W = g.world, r = new RNG(g.seed * 5 + g.day * 811), low = tideOf(g.day).low, L = []; for (let k = 0; k < 900 && L.length < n; k++) { const x = r.int(x0, x1), z = r.int(z0, z1); if (W.blockedFor(x, z) || W.obj(x, z) || W.floor(x, z) === F.water || W.bedSmooth(x + 0.5, z + 0.5) < low + 0.03 || L.some(q => Math.hypot(q[0] - x, q[1] - z) < gap)) continue; L.push([x, z]); } return L; }
  // Takes somebody off the street and sends them into the shop.
  into(m, k = 1.5) { const g = this.g, c = g.shop.spawn(m.k || 'neighbour'); if (!c) return null; c.x = m.x; c.z = m.z; c.L = m.L; c.name = m.name; c.mood = 1; c.purse = Math.round(c.purse * k); g.shop.go(c, DOOR.x, 53); return c; }
  roads(L) { return this.men.filter(m => m.id?.startsWith?.(L)); }

  // ---- all day long ----
  update(dt) { const D = this.D, g = this.g; if (!D || g.voy.away || g.wake.on) return; this.walkers(dt); D.up?.(this, dt, this.S, g); }
  targetAt(mx, mz, limit = Infinity) { const D = this.D; if (!D || this.g.voy.away) return null; let b = null, bd = 1; for (const m of this.men) { if (!m.verb || m.hid) continue; const R = m.R || 0.62, d = Math.hypot(m.x - mx, (m.z - (m.up ?? 0.3) - mz) * 0.78) / R; if (d < bd && d * R < limit) { bd = d; b = m; } } return b ? { kind: 'day9', m: b, x: b.x, z: b.z } : D.at?.(this, mx, mz, this.S, this.g) || null; }
  touch(t) { const D = this.D; if (D) D.touch?.(this, t.m, this.S, this.g); }
  poke(t) { const D = this.D; if (D?.poke) { D.poke(this, t, this.S, this.g); return true; } this.g.hint('It is somebody else\'s, and they are coming back for it.', 'day9'); return true; }
  // A door knocked on. True if today it was about something else.
  knock(H) { return !!this.D?.knock?.(this, H, this.S, this.g); }
  talk(id) { return !!this.D?.talk?.(this, id, this.S, this.g); }
  hud() { const D = this.D, S = this.S; return D && !S.done ? D.hud?.(S, this, this.g) || null : null; }

  // ---- what it does to the light, the water and the street ----
  jar() { const K = this.C.sky, d = this.g.day; return K && d >= K.from && d <= K.to ? K.w : null; }
  env(e) { const D = this.D; if (D?.env && !this.g.voy.away) D.env(e, this, this.S, this.g); return e; }
  tide(l, h) { const C = this.C, D = this.D; if (D?.sea) l = D.sea(l, h, this, this.S); if (C.low === this.g.day) l -= 0.1 * clamp((0.7 - l) * 3); return l; }
  foot() { const D = this.D, C = this.C, k = D?.foot, a = typeof k === 'function' ? k(this, this.S, this.g) : k ?? 1; return a * (C.foot && C.foot.d >= this.g.day ? C.foot.k : 1); }
  slip() { return this.D?.slip && this.g.player.z > SHORE ? this.D.slip : 0; }
}

// ---- what it changes about the rules ----
export function extendDays(Game, Shop, Play) {
  const G = Game.prototype, S = Shop.prototype, was = { earn: G.earn, onSale: G.onSale, tideNow: G.tideNow, update: S.update, spawn: S.spawn, demand: S.demand, toTill: S.toTill, use: Play.prototype.use, canLight: Play.prototype.canLight };
  G.earn = function (n, from) { const E = this.days9; if (from === 'shop' && E?.D?.iou) { E.C.iou += Math.round(n); return; } return was.earn.call(this, n, from); };
  G.onSale = function (c, s) { const r = was.onSale.call(this, c, s), E = this.days9; E?.D?.sold?.(E, c, s, E.S, this); return r; };
  G.tideNow = function (h = this.hour) { const l = was.tideNow.call(this, h); return this.days9 ? this.days9.tide(l, h) : l; };
  S.update = function (dt) { const k = this.g.days9?.foot() ?? 1; if (k !== 1) this.t -= dt * (k - 1); return was.update.call(this, dt); };
  S.spawn = function (kind, reg) {
    const E = this.g.days9, D = E?.D; if (!D || !(D.kinds || D.guest || D.purse)) return was.spawn.call(this, kind, reg); const K = typeof D.kinds === 'function' ? D.kinds(E, E.S, this.g) : D.kinds; if (K && !reg) { let s = 0; for (const k in K) s += K[k]; s *= Math.random(); for (const k in K) if ((s -= K[k]) <= 0) { if (k !== 'any') kind = k; break; } }
    const c = was.spawn.call(this, kind, reg); if (c) { if (D.purse) c.purse = Math.round(typeof D.purse === 'function' ? D.purse(E, c, E.S) : c.purse * D.purse); D.guest?.(E, c, E.S, this.g); } return c;
  };
  S.demand = function (id) { const E = this.g.days9, D = E?.D, k = was.demand.call(this, id); return D?.want ? k * D.want(E, id, E.S) : k; };
  S.toTill = function (c) { const E = this.g.days9; if (E?.D?.till?.(E, c, E.S, this.g)) return; return was.toTill.call(this, c); };
  Play.prototype.use = function (t, d) { return d.use === 'day9' ? this.g.days9.poke(t) : was.use.call(this, t, d); };
  Play.prototype.canLight = function (x, z) { const E = this.g.days9; return (E?.D?.lamp && E.D.lamp(E, x, z, E.S, this.g)) || was.canLight.call(this, x, z); };
}
