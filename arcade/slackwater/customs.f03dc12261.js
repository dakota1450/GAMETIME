// The customs of the house. Hang them on the pegs behind the till; every sale is read out past them from left to right, and each has its say.
import { ITEMS, RECIPES } from 'slackwater/items.js';
import { heartOf } from 'slackwater/folk.js';
// f(s, k): s is the sale, k what this custom has remembered. Give back { mul } or { add }, or nothing.
// s: { g, c, items, tags, n, sum, take, first, streak, mul, sharp, clerk, reg, inn, lamps, hour, wanted }
const L = [], C = (id, rare, ic, name, text, f, o = {}) => L.push({ id, rare, ic, name, text, f, ...o }), x = m => ({ mul: m }), plus = n => ({ add: Math.round(n) }), MADE = new Set(RECIPES.map(r => r.out));
C('handsel', 1, 'coin', 'Handsel', 'The first sale of the day pays three times over, up to 400 more.', s => s.first && plus(Math.min(400, s.take * 2)));
C('set', 1, 'hamper', 'The Whole Set', 'Three different things in one basket: a quarter more.', s => new Set(s.items.map(i => i.id)).size >= 3 && x(1.25));
C('pair', 1, 'spoons', 'Two of a Kind', 'Two or more of the same thing: 18% more.', s => new Set(s.items.map(i => i.id)).size < s.n && x(1.18));
C('odd', 1, 'eye', 'Just the One', 'A single thing, wrapped nicely: 12% more.', s => s.n === 1 && x(1.12));
C('early', 1, 'clock', 'Early Bird', 'Before ten in the morning, a fifth more.', s => s.hour < 10 && x(1.2));
C('oil', 1, 'oil', 'Midnight Oil', 'After six in the evening, a fifth more.', s => s.hour >= 18 && x(1.2));
C('full', 1, 'armchair', 'Full House', 'Five or more people in the shop: a fifth more.', s => s.inn >= 5 && x(1.2));
C('round', 1, 'cork', 'Round Number', 'If the bill comes to a round ten, a third more. Prices can be arranged.', s => s.sum % 10 === 0 && x(1.33));
C('salt', 1, 'salt', 'Salt Trade', '8% more for each thing to eat, drink or burn.', s => { const n = s.items.filter(i => ITEMS[i.id].tags.some(t => t === 'food' || t === 'drink' || t === 'fuel')).length; return n && x(1 + n * 0.08); });
C('sweets', 1, 'doll', 'Penny Sweets', 'Children pay with money they have been told to save: two and a half times.', s => s.c.k === 'child' && x(2.5));
C('prompt', 1, 'compass', 'Prompt Service', 'Serve somebody before they have started to fidget: 15% more.', s => !s.clerk && s.c.pat > 0.82 && x(1.15));
C('quiet', 1, 'candle', 'A Quiet Word', 'Take the price on the ticket and do not push: a tenth more.', s => !s.clerk && s.mul <= 1.001 && x(1.1));
C('dozen', 1, 'biscuit', 'Baker\'s Dozen', 'Every thirteenth thing you sell is paid for five times over.', (s, k) => { let a = 0; for (const i of s.items) if ((k.n = (k.n || 0) + 1) >= 13) { k.n = 0; a += i.price * 4; } return a && plus(a); }, { show: k => `${k.n || 0} of 13` });
C('strange', 2, 'starfish', 'Strange Bedfellows', 'Something strange and something to eat in the same basket: half as much again.', s => s.tags.has('curio') && s.tags.has('food') && x(1.5));
C('tongue', 2, 'grog', 'Silver Tongue', 'Whatever you hold out for, you get half as much of it again.', s => s.mul > 1.02 && x(1 + (s.mul - 1) / s.mul * 0.5));
C('rush', 2, 'gansey', 'And Another Thing', 'One in the hand after another: 3% for each sale in a row, up to ten.', s => s.streak > 1 && x(1 + Math.min(10, s.streak) * 0.03));
C('loss', 2, 'herring', 'Loss Leader', 'If something in the basket was cheaper than it ought to be, a third more for the lot.', s => s.items.some(i => i.price < s.g.shop.base(i.id, i.q) * 0.9) && x(1.33));
C('glass', 2, 'glass', 'Behind Glass', 'Anything from a case, cabinet or plinth in the basket: a fifth more.', s => s.items.some(i => (i.fine || 1) > 1.15) && x(1.2));
C('clean', 2, 'soap', 'Clean Hands', 'A tenth more for each fine or superb thing.', s => { const n = s.items.filter(i => i.q).length; return n && x(1 + Math.min(5, n) * 0.1); });
C('made', 2, 'clockwork', 'Made on the Premises', 'Everything in the basket was made here: a fifth more.', s => s.items.every(i => MADE.has(i.id)) && x(1.2));
C('friends', 2, 'teapot', 'Old Friends', 'Regulars pay half as much again, and look pleased about it.', s => s.reg && x(1.5));
C('front', 2, 'broadside', 'Front Page', 'Something the town wants today in the basket: a quarter more.', s => s.wanted && x(1.25));
C('gull', 2, 'gullwhistle', 'The Gull\'s Share', 'Now and then somebody leaves without their change. It doubles.', () => Math.random() < 0.13 && x(2));
C('mouth', 2, 'nautilus', 'Word of Mouth', 'One coin more on every sale, for every twenty sales it has seen. It never forgets one.', (s, k) => { k.n = (k.n || 0) + 1; return k.n >= 20 && plus(Math.min(90, Math.floor(k.n / 20))); }, { show: k => `+${Math.min(90, Math.floor((k.n || 0) / 20))}` });
C('lights', 3, 'glowlamp', 'House Lights', '6% more for every lamp the shop has earned.', s => s.lamps && x(1 + s.lamps * 0.06));
C('below', 3, 'coin', 'Something from Below', 'Tall Guests pay a half more and leave three drowned coins besides.', s => { if (s.c.k !== 'tall') return; s.g.give('coin', 3, 0, 'tall'); return x(1.5); });
C('town', 3, 'letter', 'Known in the Town', '4% more for each neighbour with two hearts or better.', s => { const n = Object.values(s.g.hearts).filter(h => heartOf(h) >= 2).length; return n && x(1 + n * 0.04); });
C('echo', 3, 'riftglass', 'Echo', 'Says again whatever the custom on its left has just said.', () => null, { echo: 1 });
C('tide', 3, 'pearl', 'The Tide Provides', 'While the sea is out, a third more.', s => s.g.tide < 0.5 && x(1.33));
C('last', 3, 'figurehead', 'Closing Time', 'Grows by 2% with every sale today. Starts again in the morning.', (s, k) => { if (k.d !== s.g.day) { k.d = s.g.day; k.n = 0; } k.n++; return k.n > 1 && x(1 + Math.min(40, k.n - 1) * 0.02); }, { show: (k, g) => k.d === g?.day && k.n > 1 ? `+${Math.min(40, k.n - 1) * 2}%` : '+0%' });
export const CUSTOMS = Object.fromEntries(L.map(c => [c.id, c]));
export const RARE = ['', 'Plain', 'Odd', 'Rare'], RCOL = ['', '#7a5a48', '#2a6a74', '#7a3a8a'];
export const startCustoms = () => ({ box: [], up: [], mem: {}, picks: 0, offer: null });

export class Customs {
  constructor(g) { this.g = g; }
  get d() { return this.g.customs; }
  pegs() { const g = this.g, r = g.rank(); return 2 + (r >= 3 ? 1 : 0) + (r >= 5 ? 1 : 0) + (g.lampsHad >= 4 ? 1 : 0) + (g.imp.peg || 0); }
  // Read the sale out along the pegs. Changes nothing but the memories; gives back the steps and the new total.
  read(c, take, o) {
    const g = this.g, up = this.d.up; if (!up.length) return { take, steps: [] }; const tags = new Set(o.items.flatMap(i => ITEMS[i.id].tags)), s = { g, c, items: o.items, tags, n: o.items.length, sum: o.sum, take, first: g.shop.day.sales === 0, streak: o.streak, mul: o.mul, sharp: o.sharp, clerk: o.clerk, reg: c.reg, inn: g.shop.cust.filter(q => q.in).length, lamps: g.mood().lamps, hour: g.hour, wanted: !!g.shop.news && tags.has(g.shop.news.tag) }, steps = []; let last = null;
    up.forEach((id, i) => { const C = CUSTOMS[id]; if (!C) return; const r = C.echo ? last : C.f(s, this.d.mem[id] ||= {}); if (!C.echo) last = r || null; if (!r) return; const was = s.take; s.take = Math.round(r.mul ? s.take * r.mul : s.take + r.add); if (s.take <= was) return; steps.push({ id, i, txt: r.mul ? (r.mul >= 2 ? `×${+r.mul.toFixed(1)}` : `+${Math.round((r.mul - 1) * 100)}%`) : `+${r.add}`, take: s.take }); });
    return { take: s.take, steps };
  }
  // Three to choose from. Better ones turn up as the shop gets a name.
  offer(rare = 0) {
    const d = this.d; if (d.offer) return d.offer; const rank = this.g.rank(), W = [0, 10, 3 + rank * 1.4, rare ? 40 : rank >= 3 ? 1 + rank * 0.5 : 0], pool = L.filter(c => !d.box.includes(c.id) && !d.up.includes(c.id)), out = [];
    while (out.length < 3 && pool.length) { let r = pool.reduce((a, c) => a + W[c.rare], 0) * Math.random(), k = 0; while (k < pool.length - 1 && (r -= W[pool[k].rare]) > 0) k++; out.push(pool.splice(k, 1)[0].id); } return d.offer = out;
  }
  choose(id) { const d = this.d; if (!d.offer?.includes(id)) return false; d.offer = null; d.picks = Math.max(0, d.picks - 1); this.gain(id); return true; }
  gain(id) { const d = this.d; if (d.box.includes(id) || d.up.includes(id)) return; if (d.up.length < this.pegs()) d.up.push(id); else d.box.push(id); this.g.count('customs'); }
  hang(id) { const d = this.d, i = d.box.indexOf(id); if (i < 0 || d.up.length >= this.pegs()) return false; d.box.splice(i, 1); d.up.push(id); return true; }
  down(id) { const d = this.d, i = d.up.indexOf(id); if (i < 0) return false; d.up.splice(i, 1); d.box.push(id); return true; }
  shift(id, k) { const u = this.d.up, i = u.indexOf(id), j = i + k; if (i < 0 || j < 0 || j >= u.length) return false; [u[i], u[j]] = [u[j], u[i]]; return true; }
}
