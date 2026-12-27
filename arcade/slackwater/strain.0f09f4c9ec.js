// Seed. Everything you pick leaves a little behind, and in the right cabinet, next to the right neighbour, the next lot is better than the last.
// A plant can learn four things, three times each. Every other plant has exactly one of them to teach.
import { CROSS, FLAV } from 'slackwater/leaf.js';
import { AGED } from 'slackwater/yield.js';
import { count, take } from 'slackwater/bag.js';
export const TRAITS = {
  h: { n: 'Heavy', d: ['More comes off it.', 'A good deal more comes off it.', 'You will want a bigger basket.'], came: 'heavier', col: '#e8a848' },
  q: { n: 'Quick', d: ['Now and then it gains a day.', 'It gains a day as often as not.', 'You can hear it.'], came: 'quicker', col: '#7ac890' },
  f: { n: 'Fine', d: ['A better chance of a good one.', 'Good ones are common.', 'It would be embarrassed to give you a bad one.'], came: 'finer', col: '#e88ab0' },
  t: { n: 'Tough', d: ['Does not much mind what month it is.', 'Any month is its month.', 'Any month, and it can go without water.'], came: 'tougher', col: '#8aa8e0' },
}, TRAITIDS = Object.keys(TRAITS);
// What each of them has to give, if it is asked.
const lend = (k, s) => s.split(' ').map(id => [id, k]);
export const LENDS = Object.fromEntries([...lend('h', 'barley gourd buoygourd seakale beet quayvine cindercorn saltapple cacao breadvine'), ...lend('q', 'mint samphire hops sailcotton ginger teafog tideberry daisy cofheath firelime'), ...lend('f', 'rose pearlonion tealeaf vanilla glarebloom lemon teanight inkwort cofdeep teasilver bluerose'), ...lend('t', 'eelvine teasalt icecabbage stillbell cellarcap gum feverfew krakenroot cofshore ember bottlebean coflight moonmelon')]);
export const NEEDS = [6, 16, 36], BESIDE = 3, READY = 7, TRAYC = [{ coin: 700, glass: 3 }, { coin: 3600, glass: 6, brass: 6 }], MEDAL = 8;
export const newSeeds = () => ({ S: {}, T: [], know: {}, lv: 0, sent: 0 });
export const royalty = (v, pips) => Math.round((20 + v * 1.2) * pips / 12);
const NAMED = ['Old Faithful', 'Low Water', 'Ottoway\'s Regret', 'Sunday Best', 'The Late Arrival', 'Harbour Pride', 'Nobody\'s Fault', 'Second Helping', 'The Vicar\'s Secret', 'Spring Tide', 'Brass Hat', 'Slackwater Giant', 'Fenwick\'s Daughter', 'The Good Lodger', 'Ship\'s Biscuit', 'Quiet Neighbour', 'Paid in Full', 'Early Closing', 'Gull\'s Despair', 'Long Memory', 'The Understudy', 'Half a Crown', 'Fair Weather', 'Drowned Duchess'];
export const CATALOGUE = 'Marrable & Daughter, Seedsmen, Inland';

export function strainItems({ I, P, C, R, PLANS, ITEMS, CROPS }) {
  C('firelime', 'Firelimes', 74, 'food', 5, 'sweet', 70, 'Green outside, cross inside. Glows a bit when you squeeze it.', { again: 2, n: [1, 3], light: [0.7, 0.7, 0.12, 1.6] });
  C('bluerose', 'Blue roses', 132, 'luxury', 5, 'sweet', 120, 'There is no such thing. You have eleven of them.', { light: [0.2, 0.34, 0.9, 1.8] });
  C('moonmelon', 'Moonmelon', 176, 'food luxury', 6, 'brine', 140, 'Pale, cold and heavier than it looks. It is only ever half full of anything.', { light: [0.5, 0.56, 0.72, 2.1] });
  C('breadvine', 'Breadvine', 42, 'food', 4, 'sweet', 48, 'It smells of toast in the afternoons. People stop on the road.', { again: 2, n: [3, 5], tall: 1 });
  CROSS.push(['ember', 'lemon', 'firelime', 'Put the lemons next to something with a temper.'], ['rose', 'inkwort', 'bluerose', 'There is no such thing as a blue rose. There is such a thing as a rose, next to a great deal of ink.'], ['gourd', 'stillbell', 'moonmelon', 'A gourd that has been listening to stillbells is not the same gourd.'], ['barley', 'quayvine', 'breadvine', 'Barley has always wanted to climb something. A vine could show it how.']);
  for (const id of ['firelime', 'bluerose', 'moonmelon', 'breadvine']) { R('seedpress', ['s_' + id, 2], { [id]: 1 }, 60); CROPS[id].cross = 1; if (id !== 'moonmelon') CROPS[id].front = 1; }
  Object.assign(FLAV, { firelime: [0, 1, 0, 4, 0, 3], bluerose: [0, 1, 6, 0, 2, 0], moonmelon: [0, 3, 1, 1, 3, 0], breadvine: [4, 2, 0, 0, 0, 0] });
  I('limemarm', 'Firelime marmalade', 272, 'food', 'For people who would like to be awake now.'); I('dragonade', 'Dragonade', 148, 'drink toy', 'The bubbles go up. So does everybody\'s voice.'); I('blueevening', 'The Blue Evening', 690, 'luxury', 'A scent. It smells of the ten minutes after the sun has gone, and it lasts about that long.'); I('impossible', 'Impossible bouquet', 940, 'luxury curio', 'Six blue roses, tied with string. The card has been left blank, out of respect.');
  I('moonsorbet', 'Moon sorbet', 188, 'food luxury', 'White, and very quiet. People eat it looking out of the window.'); I('moonlamp', 'Moon lamp', 366, 'light curio', 'Hollowed out and lit. It gets a little thinner every night, and then a little fatter.'); I('vineloaf', 'Vine loaf', 262, 'food', 'It came off the plant nearly done. You have only finished its sentence.'); I('barleywine', 'Barley wine', 372, 'drink', 'Neither, and stronger than both.', { age: 1 }); AGED.push('barleywine');
  R('kettle', 'limemarm', { firelime: 2, sugar: 1, bottle: 1 }, 70); R('soda', ['dragonade', 2], { firelime: 1, sugar: 1, bottle: 2 }, 34); R('organ2', 'blueevening', { bluerose: 3, bottle: 1 }, 170); R('packer', 'impossible', { bluerose: 6, paper: 1, rope: 1 }, 80); R('icechurn', ['moonsorbet', 2], { moonmelon: 1, ice: 1, sugar: 1 }, 40); R('lathe', 'moonlamp', { moonmelon: 1, candle: 1 }, 50); R('oven', 'vineloaf', { breadvine: 4, butter: 1 }, 70); R('basketpress', 'barleywine', { breadvine: 6, bottle: 1 }, 150);
  P('seedcab', 'Seed cabinet', 90, 'Forty-eight little drawers. Whatever you pick leaves something in them, and you can teach it things.', { seeds: 1, r: 0.44 }); P('seedmedal', 'A gold medal', 400, 'For Services To Vegetables. It is mostly gold.', { r: 0.34, tags: 'luxury' });
  PLANS.seedcab = 'Seed cabinet'; R('bench', 'seedcab', { plank: 10, brass: 2, paper: 3 }, 0, { plan: 'seedcab' });
}

export function extendStrain(Game, Shop, { ITEMS, OBJ, CROPS, F }) {
  const was = { reap: Game.prototype.reap, grow: Game.prototype.grow, warmAt: Game.prototype.warmAt, demand: Shop.prototype.demand };
  Object.assign(Game.prototype, {
    strain(id) { return this.seeds9.S[id] ||= { h: 0, q: 0, f: 0, t: 0, s: 0 }; },
    pipsOf(id) { const S = this.seeds9.S[id]; return S ? S.h + S.q + S.f + S.t : 0; },
    strainName(id) { return this.seeds9.S[id]?.n || ''; },
    trays() { return 1 + this.seeds9.lv; },
    named() { return Object.values(this.seeds9.S).filter(s => s.c).length; },
    // ---- in the ground ----
    reap(o) {
      const R = was.reap.call(this, o), S = this.strain(o.c); if (S.h) { const x = R.n * 0.2 * S.h; R.n += Math.floor(x) + (Math.random() < x % 1 ? 1 : 0); } if (S.f && R.q < 2 && Math.random() < 0.13 * S.f) R.q++;
      S.s = Math.min(99, S.s + 1 + R.q * 2 + (this.named() >= 3 ? 1 : 0)); return R;
    },
    grow(o, c, f, x, z) {
      const S = this.seeds9.S[o.c]; if (!S) return was.grow.call(this, o, c, f, x, z); const g0 = o.g, dry = f === F.tilled && !o.cl; if (dry && !(S.t > 2 && Math.random() < 0.7)) return; this.tough9 = S.t > 1 || (S.t && Math.random() < 0.5); try { was.grow.call(this, o, c, dry ? F.wet : f, x, z); } finally { this.tough9 = false; }
      if (o.g > g0 && S.q && Math.random() < 0.2 * S.q) o.g = Math.min(c.days, o.g + 1);
    },
    warmAt(x, z) { return this.tough9 || was.warmAt.call(this, x, z); },
    // ---- in the cabinet ----
    // What it would take to put these two side by side. A string is why not.
    pair(id, w) {
      const T = this.seeds9, S = this.strain(id), k = LENDS[w]; if (!CROPS[id] || !CROPS[w] || id === w) return 'It has nothing to learn from itself.'; if (count(this.reach(), w) < BESIDE) return `You would want ${BESIDE} of those.`;
      if (S[k] > 2) { T.know[w] = 1; return `It has nothing left to teach. ${TRAITS[k].n} is as far as that goes.`; } if (T.T.some(t => t.c === id)) return 'It is already in a tray.'; if (T.T.length >= this.trays()) return 'Every tray is taken.'; if (S.s < NEEDS[S[k]]) return T.know[w] ? `That wants ${NEEDS[S[k]]} seeds saved, and you have ${S.s}.` : `You have not saved enough seed. ${NEEDS[0]} would do to begin with.`;
      return { k, n: NEEDS[S[k]], days: S[k] > 1 ? 2 : 1 };
    },
    sow9(id, w) { const T = this.seeds9, p = this.pair(id, w); if (typeof p === 'string') return p; take(this.reach(), w, BESIDE); this.strain(id).s -= p.n; T.T.push({ c: id, w, k: p.k, d: this.day + p.days }); this.count('bred'); this.sound('plant'); this.ui?.dirty(); return true; },
    moreTrays() { const T = this.seeds9, c = TRAYC[T.lv]; if (!c || !this.pay(this.cost(c))) return false; T.lv++; this.sound('build'); this.ui?.dirty(); return true; },
    // Three words of its own, and a page in somebody else's catalogue. They pay every morning.
    suggest9(id) { const used = new Set(Object.values(this.seeds9.S).map(s => s.n)), L = NAMED.filter(n => !used.has(n)); return L[(this.seed + id.length * 7 + id.charCodeAt(0) * 3 + (this.sug9 || 0)) % L.length] || 'Untitled'; },
    send9(id, name) {
      const S = this.strain(id), n = String(name || '').replace(/[<>&"]/g, '').trim().slice(0, 24) || this.suggest9(id); if (S.c || this.pipsOf(id) < READY) return false; S.n = n; S.c = this.day; const sum = Math.round(200 + ITEMS[id].value * 18); this.earn(sum, 'seed'); this.xp('grower', 120); this.count('named9'); this.sound('orderdone');
      if (this.named() === MEDAL) { this.give('seedmedal', 1, 0, 'quiet'); this.seeds9.medal = this.day; } this.ui?.dirty(); return sum;
    },
    pays9(id) { const S = this.seeds9.S[id]; return S?.c ? royalty(ITEMS[id].value, this.pipsOf(id)) : 0; },
    seedDawn(note) {
      const T = this.seeds9; if (!this.did.seednote && this.stage >= 1 && (this.did.harvest || 0) >= 8) { this.did.seednote = 1; note('Sorrel has pushed a note under the door. "You are throwing away the best part. Come and see me about a cabinet."', 'letter'); }
      for (const t of T.T.splice(0)) {
        if (t.d > this.day) { T.T.push(t); continue; } const S = this.strain(t.c), c = CROPS[t.c]; S[t.k] = Math.min(3, S[t.k] + 1); const first = !T.know[t.w]; T.know[t.w] = 1; this.xp('grower', 30 + 15 * S[t.k]); let say = `The ${c.name.toLowerCase()} ${/s$/.test(c.name) ? 'have' : 'has'} come up ${TRAITS[t.k].came}.`;
        if (Math.random() < 0.18) { const L = TRAITIDS.filter(k => k !== t.k && S[k] < 3); if (L.length) { const k = L[Math.floor(Math.random() * L.length)]; S[k]++; say += ` And ${TRAITS[k].came}, which nobody asked for.`; } } else if (first) say += ` So that is what ${CROPS[t.w].name.toLowerCase()} ${/s$/.test(CROPS[t.w].name) ? 'know' : 'knows'}.`; if (this.pipsOf(t.c) >= READY && !S.c && !S.told) { S.told = 1; say += ' It ought to have a name.'; } note(say, t.c); this.count('strains');
      }
      let sum = 0; for (const id in T.S) sum += this.pays9(id); if (sum) { this.earn(sum, 'seed'); T.sent += sum; note(`${CATALOGUE}: ${sum.toLocaleString('en-GB')}, for ${this.named() === 1 ? 'the use of your name' : `your ${this.named()} names`}.`, 'coin'); }
    },
  });
  Object.assign(Shop.prototype, { demand(id) { return was.demand.call(this, id) * (this.g.seeds9?.S[id]?.c ? 1.12 : 1); } });
}
