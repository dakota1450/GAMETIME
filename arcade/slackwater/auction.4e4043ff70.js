// An auction evening. Three lots, a room full of people who cannot bear for the others to have it, and one hammer.
import { ITEMS } from 'slackwater/items.js';
import { worth } from 'slackwater/bag.js';
import { KINDS, look } from 'slackwater/shop.js';
import { REGS } from 'slackwater/regulars.js';
import { clamp, rand, pick } from 'slackwater/math.js';
export const LOTMIN = 40, PATTER = ['"Feel the weight of it."', '"There is only the one."', '"The last owner was very happy, right up to the end."', '"I shall be sorry to see it go."', '"You, madam, have the face for it."', '"I am told the Harbourmaster is interested."'];
export class Auction {
  // picks: [{id,q}] already taken out of the pack
  constructor(g, lots) {
    this.g = g; this.lots = lots.map(l => ({ ...l, v: worth(l.id, l.q) * g.shop.demand(l.id) })); this.i = 0; this.took = 0; this.patter = 3; this.log = []; this.sold = [];
    const kinds = Object.keys(KINDS).filter(k => k !== 'child' && (KINDS[k].from || 0) <= g.stage), n = clamp(4 + Math.floor(g.rank() / 2) + (g.imp.gas || 0), 4, 8), regs = Object.keys(REGS).filter(r => (REGS[r].from || 0) <= g.stage && REGS[r].k !== 'child' && g.regs[r]?.n >= 3); this.who = [];
    const here = new Set(), some = k => this.who.filter(w => w.k === k).length; for (let k = 0; k < n; k++) { const r = regs.length && Math.random() < 0.35 ? regs.splice(Math.floor(Math.random() * regs.length), 1)[0] : null; let kind = r ? REGS[r].k : pick(kinds), name = r ? REGS[r].name : null; for (let i = 0; !name && i < 40; i++) { if (i) kind = pick(kinds); if (some(kind) >= (kind === 'tall' ? 1 : 2)) continue; const N = KINDS[kind].name.filter(q => !here.has(q)); if (N.length) name = pick(N); } name ||= ['A late arrival', 'Somebody at the back', 'A voice from the stairs'].find(q => !here.has(q)) || 'Another one'; here.add(name); this.who.push({ k: kind, reg: r, name, L: r ? { ...look(kind), hair: null, hat: null, beard: null, ...REGS[r].L, k: kind } : look(kind), up: 0, out: false }); }
    this.start();
  }
  get lot() { return this.lots[this.i]; }
  start() { const L = this.lot, T = ITEMS[L.id].tags, warm = 1 + Math.min(0.35, this.g.mood().charm * 0.005) + this.g.st.haggle * 0.3; for (const w of this.who) { const likes = KINDS[w.k].likes, m = T.filter(t => likes.includes(t)).length, fav = w.reg && REGS[w.reg].fav.includes(L.id); w.limit = L.v * warm * rand(0.65, 1.35) * (m ? 1.18 + m * 0.08 : 0.8) * (fav ? 1.6 : 1); w.out = false; w.up = 0; w.shake = 0; } this.bid = 0; this.ask = this.round(L.v * 0.45); this.top = null; this.t = 1.6; this.quiet = 0; this.st = 'open'; this.n = 0; this.call = 'What am I bid?'; }
  round(v) { const s = v < 50 ? 1 : v < 200 ? 5 : v < 1000 ? 10 : v < 5000 ? 50 : 100; return Math.max(s, Math.round(v / s) * s); }
  next() { return this.bid ? this.round(this.bid * 1.07 + 1) > this.bid ? this.round(this.bid * 1.07 + 1) : this.bid + 1 : this.ask; }
  update(dt) {
    for (const w of this.who) { w.up = Math.max(0, w.up - dt * 1.6); w.shake = Math.max(0, w.shake - dt); } if (this.st !== 'open') return; if ((this.t -= dt) > 0) return; const want = this.next(), L = this.who.filter(w => w !== this.top && !w.out && w.limit >= want);
    if (L.length) { const w = pick(L); this.bid = want; this.top = w; w.up = 1; this.n++; this.quiet = 0; const heat = clamp(want / this.lot.v, 0, 2.5); this.t = rand(0.42, 0.9) * (L.length === 1 ? 1.8 : 1) * (0.75 + heat * 0.35); this.call = `${want.toLocaleString()}, ${w.reg ? w.name : w.name.replace(/^A /, 'the ').replace(/^An /, 'the ').replace(/^Somebody/, 'somebody')}.`; for (const o of this.who) if (o.limit < want && !o.out && o !== w) { o.out = true; o.shake = 0.5; } this.g.sound('bid', undefined, undefined, 0.8, { pitch: 1 + Math.min(1, this.n * 0.045) }); }
    else if (!this.top) { this.st = 'passed'; this.call = 'Nobody. It comes home with you.'; this.g.sound('huff'); }
    else { this.quiet++; this.t = 1.35; this.call = ['', 'Going once.', 'Going twice.', 'Well?', 'They are looking at their shoes.'][Math.min(4, this.quiet)]; if (this.quiet > 3) { this.bid = this.round(this.bid * 0.88); this.top.shake = 0.6; this.g.sound('sour', undefined, undefined, 0.4); } else this.g.sound('tick'); if (this.quiet > 7) { this.st = 'passed'; this.call = 'They have thought better of it.'; } }
  }
  // Talk it up. Some of them will want it more. One of them may remember an appointment.
  talk() { if (this.patter <= 0 || this.st !== 'open') return false; this.patter--; this.say = pick(PATTER); for (const w of this.who) if (Math.random() < 0.6) { w.limit *= rand(1.06, 1.24); if (w.limit > this.bid * 1.08) w.out = false; w.up = Math.max(w.up, 0.4); } const cold = this.who.filter(w => w !== this.top && !w.out); if (cold.length > 1 && Math.random() < 0.3) { const w = pick(cold); w.out = true; w.shake = 0.8; } this.quiet = 0; this.t = Math.max(this.t, 0.5); this.g.sound('patter'); return true; }
  hammer() { if (this.st !== 'open' || !this.top) return 0; this.st = 'sold'; const g = this.g, c = this.bid, L = this.lot; this.took += c; g.earn(c, 'auction'); g.shop.standing += 1.5; g.shop.sales[L.id] = (g.shop.sales[L.id] || 0) + 1; g.count('auctioned'); g.xp('keeper', 6 + Math.sqrt(c)); this.sold.push({ ...L, c, who: this.top.name }); this.top.up = 1; this.call = 'Sold.'; this.ratio = c / L.v; g.sound('gavel'); g.punch = 1; if (this.top.reg) { const r = g.regs[this.top.reg]; if (r) r.n++; } return c; }
  // On to the next. Things nobody wanted come back to you.
  on() { if (this.st === 'open') return false; if (this.st === 'passed') this.g.putAway(this.lot.id, 1, this.lot.q || 0); if (this.i + 1 < this.lots.length) { this.i++; this.start(); return true; } this.st = 'done'; return false; }
}
