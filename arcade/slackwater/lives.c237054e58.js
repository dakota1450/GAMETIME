// The neighbours, going about it: where each of them is at this hour, what is on their mind, and what they say to one another.
import { FOLK, heartOf } from 'slackwater/folk.js';
import { ITEMS } from 'slackwater/items.js';
import { TALES, SUPPER, SMALL, GOSSIP, HOURS, WETDAY, LATER } from 'slackwater/tales.js';
import { count, take } from 'slackwater/bag.js';
import { festDay, seasonOf } from 'slackwater/season.js';
import { hash, rand, pick } from 'slackwater/math.js';
export const WHO = Object.keys(TALES), ALLTALES = WHO.reduce((n, w) => n + TALES[w].length, 0);
const DEEP = [['conger', 2], ['lanternfish', 2], ['moonfish', 1], ['coral', 3], ['amber', 2], ['ambergris', 1], ['nautilus', 2], ['mackerel', 5], ['gurnard', 3], ['coin', 3], ['pearl', 1], ['sunstone', 1], ['scrapbrass', 4], ['oldcod', 1]];
export const talesDone = T => WHO.reduce((n, w) => n + (T[w]?.n || 0), 0);
// What knowing them all this well is worth, on top of everything else.
export function taleStats(T, s) { for (const w of WHO) for (let i = 0; i < (T[w]?.n || 0); i++) { const t = TALES[w][i].st; for (const k in t || {}) s[k] += t[k]; } if (T.supper) for (const k in SUPPER.st) s[k] += SUPPER.st[k]; }
export const taleSlack = T => WHO.reduce((n, w) => { for (let i = 0; i < (T[w]?.n || 0); i++) n += TALES[w][i].slack || 0; return n; }, 0);
export class Lives {
  constructor(g) { this.g = g; this.gos = null; this.cool = 12; this.crabs = []; }
  get T() { return this.g.tales; }
  of(w) { return this.T[w] ||= { n: 0, on: 0 }; }
  chap(w) { return TALES[w][this.of(w).n]; }
  blocked(c) { return !!c && !!c.after && Object.entries(c.after).some(([k, n]) => this.of(k).n < n); }
  // Is there something they have been meaning to say to you?
  open(w) { const g = this.g, c = this.chap(w), s = this.of(w); return c && !s.on && s.day !== g.day && heartOf(g.hearts[w] || 0) >= c.h && !this.blocked(c) && (!c.when || c.when(g)) ? c : null; }
  // Things you were asked to bring, that this is the person to give them to.
  due(w) { return WHO.filter(o => this.of(o).on && (this.chap(o).at || o) === w).map(o => [o, this.chap(o)]); }
  has(c) { const R = this.g.reach(); return Object.entries(c.need || {}).every(([id, n]) => count(R, id) >= n); }
  tasks() { return WHO.filter(o => this.of(o).on).map(o => [o, this.chap(o)]); }
  wants(w) { return this.open(w) ? 1 : this.due(w).some(([, c]) => this.has(c)) ? 2 : 0; }
  accept(w) { const s = this.of(w), c = this.chap(w); if (!c) return; if (c.need) { s.on = 1; s.since = this.g.day; } else this.finish(w); }
  handIn(o) { const c = this.chap(o), R = this.g.reach(); if (!this.of(o).on || !this.has(c)) return false; for (const id in c.need) take(R, id, c.need[id]); this.g.ui?.dirty(); return true; }
  finish(w) {
    const g = this.g, s = this.of(w), c = this.chap(w); if (!c) return; s.n++; s.on = 0; s.day = g.day; g.hearts2(w, 14); if (c.at) g.hearts2(c.at, 14); if (c.coin) g.earn(c.coin, 'tale'); if (c.stand) g.shop.standing += c.stand; g.shop.standing += 2; if (c.keep) g.attic[c.keep] = (g.attic[c.keep] || 0) + 1; for (const id in c.seeds || {}) g.give(id, c.seeds[id], 0, 'quiet');
    g.refresh(); g.xp('keeper', 24 + s.n * 14); g.count('tales'); if (s.n === TALES[w].length) g.count('friends'); g.sound('heart'); g.punch = 0.6; const p = g.player; for (let i = 0; i < 12; i++) g.fx.text(p.x + rand(-0.8, 0.8), 1.3, p.z - 0.4, '♥', { c: '#ff9aa8', size: rand(14, 22), life: 1.3 }); g.ui?.dirty(); if (talesDone(this.T) === ALLTALES) this.T.last = g.day; return c;
  }
  supper() { const g = this.g; if (this.T.supper) return; this.T.supper = g.day; g.earn(SUPPER.coin, 'tale'); g.shop.standing += 20; g.refresh(); g.sound('cheer'); g.punch = 1; }
  // ---- small talk ----
  small(w) {
    const g = this.g, S = SMALL[w], T = this.T.small ||= {}, W = g.weather, se = seasonOf(g.day), L = []; if (festDay(g.day + 1)) L.push('eve'); if (W === 'storm' || W === 'fog' || W === 'snow') L.push(W); else if (W === 'rain') L.push('wet'); if ((this.T.took || 0) > 260 * (1 + g.stage * g.stage)) L.push('rich'); L.push(se); if (this.of(w).n >= 4) L.push('done'); for (const k of L) { const key = w + k, was = T[key]; if (was && g.day - was < (k === 'eve' ? 2 : k === 'done' ? 5 : 9)) continue; T[key] = g.day; return S[k]; } return null;
  }
  line(w) { const c = this.open(w); if (c) return c.hook; const d = this.due(w).find(([, c]) => this.has(c)); if (d) return d[0] === w ? 'Have you got it? You have got it. You are standing like somebody who has got it.' : 'What have you got there? Is that for me?'; return this.fresh ? this.small(w) : null; }
  // ---- where they are ----
  day(w) { const g = this.g, wet = g.weather === 'rain' && WETDAY[w]; return wet || (LATER[w]?.[4] && this.of(w).n >= 4 ? LATER[w][4] : HOURS[w]); }
  block(w) { let b = null; for (const q of this.day(w)) if (this.g.hour >= q[0]) b = q; return b; }
  doing(w) { const g = this.g, f = g.town.list.find(p => p.id === w), b = this.block(w); if (g.fest?.live()) return 'In the square, with everybody else'; if (!b || (b[1] === 'home' && !b[3])) return g.hour < 12 ? 'Not up yet' : 'Gone in for the night'; if (f.inn && typeof b[1] !== 'string') return 'Indoors, just now'; return b[3]; }
  homeOf(w) { return w === 'wren' && this.of('fenwick').n >= 4 ? 'fenwick' : FOLK[w].house; }
  dawn(note) {
    const g = this.g, T = this.T; this.gos = null; this.cool = 10; if (this.of('bettany').n >= 4 && g.day % 3 === 0) { const got = []; for (let i = 0; i < 3; i++) { const [id, n] = DEEP[Math.floor(hash(g.day, i, g.seed) * DEEP.length)]; g.give(id, n, hash(g.day, i, 9) < 0.3 ? 1 : 0, 'quiet'); got.push(ITEMS[id].name.toLowerCase()); } note(`Bettany has been out in The Shed. There is a crate on your step: ${[...new Set(got)].join(', ')}.`, 'coral'); }
    if (T.last && !T.supper && g.day > T.last) { T.ask = 1; note('It is very quiet downstairs. It is the sort of quiet that nine people make.', 'pie'); }
    if (g.day === 5 && !this.T.hint) { this.T.hint = 1; note('People here will tell you things, once they know you. Say good morning. Bring them something they like.', 'paper'); }
  }
  // Two of them within arm's reach will stop, and will have something to say.
  update(dt) {
    const g = this.g, G = this.gos; if (this.T.ask && !g.ui?.isOpen?.() && g.hour > 6.05 && g.player.z < 50) { this.T.ask = 0; g.ui?.open?.('tale', { supper: 1 }); }
    if (G) { G.t -= dt; for (const [p, q] of [[G.a, G.b], [G.b, G.a]]) { p.gos = 0.4; p.face = Math.atan2(q.x - p.x, q.z - p.z); } if (G.t <= 0) { G.i++; G.t = 1.5 + (G.lines[G.i]?.length || 0) * 0.042; if (G.i >= G.lines.length) { this.gos = null; this.cool = rand(9, 20); } else g.sound('mutter', G.i % 2 ? G.b.x : G.a.x, G.a.z, 0.35); } return; }
    if ((this.cool -= dt) > 0) return; this.cool = 0.4; const P = g.player, L = g.town.list.filter(p => !p.inn && !(p.chat > 0) && Math.hypot(p.x - P.x, p.z - P.z) < 13); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (Math.hypot(a.x - b.x, a.z - b.z) > 2.3) continue; const O = GOSSIP.filter(q => (q[0] === a.id && q[1] === b.id) || (q[0] === b.id && q[1] === a.id)), said = (this.T.gos ||= {}), k = [a.id, b.id].sort().join(); if (!O.length || said[k] === g.day) continue; const q = pick(O); if (this.of('fenwick').n >= 4 && /daughters in/.test(q[2])) continue; said[k] = g.day; const first = q[0] === a.id ? a : b; this.gos = { a: first, b: first === a ? b : a, lines: q.slice(2), i: -1, t: 0.3 }; return; }
  }
}
