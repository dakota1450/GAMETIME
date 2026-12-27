// The second ticket, the sea's shopping, and going through the door the other way.
import { ITEMS, CROPS, MACH, SECRETS } from 'slackwater/items.js';
import { count, take, worth } from 'slackwater/bag.js';
import { NODES } from 'slackwater/skills.js';
import { PETS } from 'slackwater/pets.js';
import { OUTINGS } from 'slackwater/play.js';
import { ODD } from 'slackwater/curios.js';
import { PLACES, tideOf } from 'slackwater/world.js';
import { LETTERS, DEBT, HANDLED } from 'slackwater/story.js';
import { rankOf, STANDING } from 'slackwater/shop.js';
import { bondOf, REGS } from 'slackwater/regulars.js';
import { masteryOf } from 'slackwater/works.js';
import { talesDone, ALLTALES } from 'slackwater/lives.js';
import { JOBS } from 'slackwater/tradedata.js';
import { TEAS, TEAV, COFV, ROASTS } from 'slackwater/leaf.js';
import { WANTS, RELICS, FINISH, TOWN, TOWNS, HEIRN } from 'slackwater/everdata.js';
import { S as season } from 'slackwater/season.js';
import { RNG } from 'slackwater/math.js';
export const SEAT = [81.5, 57.45];
export const newEver = () => ({ done: {}, sea: { n: 0, next: 0, o: null }, finish: 'brass', town: null, towns: [] });
export const everStats = (E, s) => { const T = E?.town && TOWN[E.town]; for (const k in T?.st || {}) if (k in s) s[k] += T.st[k]; if (E?.sea.n) s.price += Math.min(0.15, E.sea.n * 0.01); };
export const everSlack = E => TOWN[E?.town]?.slack || 0;
const TEALIST = [...Object.keys(TEAV).flatMap(v => Object.keys(ITEMS).filter(id => id.startsWith(`t_${v}_`))), ...Object.keys(COFV).flatMap(v => Object.keys(ITEMS).filter(id => id.startsWith(`c_${v}_`)))];
const FAR = { names: g => [g.named(), 8], // how far along, out of what
  day: g => [g.trade.best || 0, 10000], half: g => [g.shop.total + (g.ever.took || 0), 500000], rank: g => [rankOf(g.shop.standing), 8], sea1: g => [g.ever.sea.n, 1], sea8: g => [g.ever.sea.n, 8], tales: g => [talesDone(g.tales), ALLTALES], regs: g => [Object.keys(REGS).filter(r => bondOf(g.regs[r]?.n || 0) >= 3).length, Object.keys(REGS).length], jobs: g => [Object.keys(g.trade.jobs).length, JOBS.length], also: g => [g.trade.br ? Object.values(g.trade.br.lv).reduce((a, b) => a + b, 0) : 0, 9], cups: g => [Object.keys(g.fests.won).length, 4],
  things: g => [HANDLED.filter(id => g.finds[id]).length, HANDLED.length], crops: g => { const L = Object.keys(CROPS); return [L.filter(c => g.finds[c] || g.did['h_' + c] || g.did['m_' + c]).length, L.length]; }, teas: g => [TEALIST.filter(id => g.did['m_' + id] || g.finds[id]).length, TEALIST.length], machines: g => { const L = Object.keys(MACH); return [L.filter(m => g.did['b_' + m]).length, L.length]; }, signed: g => [Object.keys(g.did).filter(k => k.startsWith('m_') && ITEMS[k.slice(2)] && masteryOf(g, k.slice(2)) >= 3).length, 20], secrets: g => [SECRETS.filter(s => g.plans.has('x_' + s.out)).length, SECRETS.length], chart: g => [Object.keys(g.skills).length, Object.keys(NODES).length],
  pets: g => [Object.keys(PETS).filter(k => g.pets.some(p => p.k === k)).length, Object.keys(PETS).length], odds: g => [Object.keys(g.toys?.odds || {}).length, Object.keys(ODD).length], outs: g => [Object.keys(g.toys?.outs || {}).length, OUTINGS.length], places: g => [PLACES.filter(p => g.places[p.id]).length, PLACES.length], letters: g => [g.letters.length, LETTERS.length], years: g => [g.day, 57], town: g => [g.ever.towns.length, 1],
};
export class Ever {
  constructor(g) { this.g = g; const f = newEver(); for (const k in f) if (this.E[k] === undefined) this.E[k] = f[k]; this.t = 0; }
  get E() { return this.g.ever; }
  on() { return !!this.g.did.ended || this.E.towns.length > 0; }
  far(id) { const [a, n] = FAR[id](this.g); return [Math.min(a, n), n]; }
  whole() { let s = 0; for (const w of WANTS) { if (this.E.done[w.id]) { s++; continue; } const [a, n] = this.far(w.id); s += a / n; } return Math.floor(s / WANTS.length * 100); }
  got() { return Object.keys(this.E.done).length; }
  finishes() { const n = this.got(); return Object.keys(FINISH).filter(k => FINISH[k].at <= n); }
  tint() { return FINISH[this.E.finish]?.tint || null; }
  check() { // one at a time, so that each has its moment
    const g = this.g; if (!this.on()) return; for (const w of WANTS) { if (this.E.done[w.id]) continue; const [a, n] = this.far(w.id); if (a < n) continue; const was = this.finishes().length; this.E.done[w.id] = g.day; g.earn(w.coin, 'goal'); g.count('wants'); g.punch = 1; g.sound('orderdone'); g.ui?.wanted?.(w, this.finishes().length > was ? Object.keys(FINISH)[this.finishes().length - 1] : null); if (this.got() === WANTS.length) { g.attic.r_letter = 1; } return w; }
  }
  // ---- the sea, as a customer ----
  get sea() { return this.E.sea; }
  size(n = this.sea.n) { return Math.round(2600 * 1.24 ** Math.min(n, 14) * (1 + n * 0.02)); }
  write() { // things you have made or handled before, so that it never asks for what you could not know about
    const g = this.g, rng = new RNG(g.seed * 7 + g.day * 131 + this.sea.n), want = season(g.day).want, L = Object.keys(ITEMS).filter(id => { const it = ITEMS[id]; return it.tags.length && !it.furniture && !it.seed && !it.blend && it.value >= 26 && it.value < this.size() * 0.5 && (g.did['m_' + id] || (g.shop.sales[id] || 0) >= 1); }); const pool = L.length >= 6 ? L : ['jam', 'rope', 'candle', 'glass', 'plank', 'brass', 'pie', 'net', 'oil'].filter(id => ITEMS[id]), k = this.sea.n >= 5 ? 4 : 3, parts = {}, fine = {}; let left = this.size();
    for (let i = 0; i < k; i++) { const P = pool.filter(id => !parts[id]).sort((a, b) => (ITEMS[b].tags.includes(want[0]) ? 1 : 0) - (ITEMS[a].tags.includes(want[0]) ? 1 : 0)); if (!P.length) break; const id = i === 0 ? P[Math.floor(rng.next() * Math.min(P.length, 6))] : rng.pick(P), share = left / (k - i); parts[id] = Math.max(1, Math.min(60, Math.round(share / ITEMS[id].value))); left = Math.max(200, left - parts[id] * ITEMS[id].value); }
    if (this.sea.n >= 3) { const id = Object.keys(parts).find(id => g.did['m_' + id] > 6); if (id) fine[id] = 1; } this.sea.o = { parts, fine, got: {}, day: g.day, by: g.day + 7, say: (this.sea.n * 3 + g.day) % 8 }; return this.sea.o;
  }
  pay(o = this.sea.o) { let s = 0; for (const id in o.parts) s += worth(id, o.fine[id] ? 1 : 0) * o.parts[id]; return Math.round(s * 1.75 / 10) * 10; }
  relic() { return RELICS.find(r => !this.E.gave?.includes(r)) || null; }
  have(id) { const q = this.sea.o.fine[id] ? 1 : 0; return this.g.reach().reduce((n, b) => n + b.reduce((m, s) => m + (s && s.id === id && (s.q || 0) >= q ? s.n : 0), 0), 0); }
  left(id) { const o = this.sea.o; return o ? o.parts[id] - (o.got[id] || 0) : 0; }
  lay(id) { const g = this.g, o = this.sea.o, w = this.left(id); if (!o || w <= 0) return 0; let n = Math.min(w, this.have(id)); if (!n) return 0; const all = n; if (!o.fine[id]) take(g.reach(), id, n); else for (const b of g.reach()) for (let i = 0; i < b.length && n; i++) { const s = b[i]; if (!s || s.id !== id || !(s.q > 0)) continue; const k = Math.min(n, s.n); n -= k; s.n -= k; if (!s.n) b[i] = null; } o.got[id] = (o.got[id] || 0) + all; g.sound('plop'); g.fx.ring(SEAT[0], SEAT[1] + 0.6, 0x8af0e0, 1.6, 0.6); g.ui?.dirty(); if (Object.keys(o.parts).every(k => this.left(k) <= 0)) this.settle(); return all; }
  settle() { const g = this.g, o = this.sea.o, c = this.pay(o), r = this.relic(); this.sea.o = null; this.sea.n++; this.sea.next = g.day + 2; g.earn(c, 'order'); g.sp += 2; g.shop.standing += 12; if (r) { (this.E.gave ||= []).push(r); g.attic[r] = 1; } else g.give('riftglass', 3, 0, 'quiet'); g.refresh(); g.punch = 1; g.fx.ring(SEAT[0], SEAT[1] + 0.8, 0x8af0e0, 6, 1.6); g.fx.sparks(SEAT[0], 0.6, SEAT[1] + 0.8, 0x8af0e0, 40, 1.4); g.sound('organ'); g.count('sealists'); this.just = { c, r }; g.ui?.seaPaid?.(c, r); }
  dawn(note) { const g = this.g, S = this.sea; if (!this.on() || g.stage < 5 && !this.E.towns.length) return; if (S.o && g.day > S.o.by) { S.o = null; S.next = g.day + 1; note('The sea has taken its list back. It did not mind. It has left another shell.', 'nautilus'); } if (!S.o && g.day >= S.next && g.stage >= 3) { this.write(); note('There is a list on the steps, under a stone. It is wet, and it has your name on it.', 'nautilus'); } }
  update(dt) { if ((this.t -= dt) > 0) return; this.t = 2.4; if (!this.g.ui?.isOpen?.()) this.check(); }
  // ---- the next town along ----
  along() { const g = this.g, rng = new RNG(g.seed + 77 + this.E.towns.length * 13), L = TOWNS.filter(t => t.id !== this.E.town && !this.E.towns.includes(t.id)), P = L.length >= 3 ? L : TOWNS.filter(t => t.id !== this.E.town); const out = []; while (out.length < 3) { const t = P[Math.floor(rng.next() * P.length)]; if (!out.includes(t)) out.push(t); } return out; }
  owed(d) { return Math.round(d.sum * (1 + 0.7 * this.E.towns.length) / 100) * 100; }
  // Everything that goes through with you, as plain data.
  pack(town, picks) {
    const g = this.g, E = JSON.parse(JSON.stringify(this.E)), keep = {}; const own = id => /^(r_|k_|cup\d|icehelm)/.test(id) || ITEMS[id]?.odd; for (const id in g.attic) if (own(id) && g.attic[id] > 0) keep[id] = 1; for (const o of g.world.objs.values()) if (own(o.id)) keep[o.id] = 1; for (const b of g.reach()) for (const s of b) if (s && own(s.id)) keep[s.id] = 1;
    E.towns = [...E.towns, E.town || 'home']; E.town = town; E.took = (E.took || 0) + g.shop.total; E.sea = { ...E.sea, o: null, next: 0 }; const H = {}; for (const k of picks.slice(0, HEIRN)) H[k] = 1; const best = g.pets.slice().sort((a, b) => b.love - a.love)[0];
    return { ever: E, attic: keep, heirs: { plans: H.books ? [...g.plans] : null, tools: H.tools ? Object.fromEntries(Object.entries(g.tools).map(([k, v]) => [k, Math.max(0, v - 1)])) : null, sp: H.chart ? 16 : 0, pet: H.friend && best ? { k: best.k, name: best.name, love: best.love } : null, tins: H.tins ? { blends: g.blends, knack: g.knack } : null, coin: H.purse ? 2500 : 0, seeds: { S: Object.fromEntries(Object.entries(g.seeds9.S).filter(([, s]) => s.c).map(([k, s]) => [k, { ...s, c: 1, s: 0 }])), know: g.seeds9.know }, standing: H.name ? STANDING[3] : 0, gad: H.belt ? { ...g.gad } : null, bag: H.bag ? g.bag : 0, customs: H.house ? g.customs.up.slice(0, 3) : null } };
  }
}
// The other end of the walk.
export function arrive(g, L) {
  const H = L.heirs; g.ever = L.ever; Object.assign(g.attic, L.attic); if (H.plans) for (const p of H.plans) g.plans.add(p); if (H.tools) Object.assign(g.tools, H.tools); g.sp += H.sp || 0; g.coin += H.coin || 0; g.shop.standing += H.standing || 0; g.rankHad = rankOf(g.shop.standing); if (H.tins) { g.blends = H.tins.blends; g.knack = H.tins.knack; g.setBlends(); } if (H.seeds) { Object.assign(g.seeds9.S, H.seeds.S); g.seeds9.know = H.seeds.know; } if (H.gad) g.gad = H.gad; g.bag = H.bag || 0; if (H.customs) g.customs.up = H.customs; if (H.pet) { const p = g.zoo.add(H.pet.k, 71, 53); if (p) { p.name = H.pet.name; p.love = H.pet.love; } }
}
