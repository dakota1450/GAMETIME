// Hired hands. Twelve people who will do a day's work for you, four jobs that want doing, and what a cup of tea is worth at eleven.
import { ITEMS, OBJ, MACH, RECIPES, CROPS, WRACK, LOOT } from 'slackwater/items.js';
import { DOOR } from 'slackwater/world.js';
import { MW, SHORE, F } from 'slackwater/defs.js';
import { path } from 'slackwater/path.js';
import { count, take, spend } from 'slackwater/bag.js';
import { xz, queueMax } from 'slackwater/works.js';
import { putAway } from 'slackwater/freight.js';
import { hash, clamp, rand, pick, RNG } from 'slackwater/math.js';

export const ROLES = {
  till: { n: 'Behind the till', d: 'Opens up, takes the money, and asks for a little more than you put on the ticket.', idle: 'Behind the till, and enjoying it' },
  beds: { n: 'In the garden', d: 'Waters what is dry, picks what is ripe, and puts back whatever was there before.', idle: 'Looking at the beds, with folded arms' },
  works: { n: 'On the machines', d: 'Empties what has finished, and sets it off again on whatever it did last.', idle: 'Listening to the machines' },
  sand: { n: 'On the sand', d: 'Goes out when the sea does, and comes home at five with a sack.', idle: 'On the quay, waiting for the sea to go out' },
}, ROLEIDS = Object.keys(ROLES);
// sk: how good they are at each to begin with. t: the one thing you ought to know about them.
export const PEOPLE = {
  dorrit: { n: 'Dorrit Sprake', wage: 26, st: 1, sk: { till: 3, beds: 1, works: 1, sand: 1 }, t: 'chatty', L: { skin: 0xe8b898, hair: 'h_bun', hc: 0x8a5a3a, coat: 0x8a4a5a, dress: 1, over: 'w_apron', oc: 0xe8dcc8, specs: 1 }, hook: 'Talks. People like it. The queue gets longer, and nobody in it minds.', say: ['And I said to her, I said, that is never a herring.', 'You are not late. I am early. I have been here since the nineteenth.', 'He only came in for a candle. He has bought a boat.'] },
  tolliver: { n: 'Tolliver Reck', wage: 11, st: 1, sk: { till: 1, beds: 2, works: 1, sand: 2 }, t: 'cheap', L: { skin: 0xf0c8a8, hair: 'h_short', hc: 0xb0a0a0, beard: 'h_beard', hat: 'c_cap', tc: 0x6a5a50, coat: 0x6a6048, size: 0.92 }, hook: 'Has done everything once. Asks for very little, and is worth slightly more.', say: ['I was a lighthouse for a bit. Not in one.', 'If it needs lifting, I have a cousin.', 'I will have it done by Thursday. I do not say which.'] },
  gudrun: { n: 'Gudrun Haake', wage: 38, st: 1, sk: { till: 1, beds: 2, works: 2, sand: 4 }, t: 'strong', L: { skin: 0xf4d0b0, hair: 'h_long', hc: 0xe8c878, coat: 0x3a5a6a, over: 'w_belt', size: 1.18 }, hook: 'Carries twice what anybody else can. Once carried somebody else.', say: ['It is not heavy. It is only a wardrobe.', 'The sea and I have an arrangement.', 'Put that down. No. Give it to me. Now it is down.'] },
  hesper: { n: 'Hesper Loy', wage: 42, st: 1, sk: { till: 1, beds: 4, works: 1, sand: 1 }, t: 'green', L: { skin: 0x7a4e3c, hair: 'h_curls', hc: 0x2a2030, hat: 'c_sunhat', tc: 0xc8b070, coat: 0x5a7a4a, dress: 1 }, hook: 'Things come up finer for her than they do for the rest of us. She says she asks them.', say: ['They do not like being looked at while they are at it.', 'That one is sulking. Leave it.', 'I have told the gourds about you. They are reserving judgement.'] },
  cassius: { n: 'Cassius Weir', wage: 64, st: 2, sk: { till: 5, beds: 0, works: 1, sand: 0 }, t: 'sharp', L: { skin: 0xd8a88c, hair: 'h_short', hc: 0x2a2030, beard: 'h_tache', hat: 'c_top', tc: 0x2c2a3a, coat: 0x5a2c44, scarf: 0xe8c878, size: 1.1 }, hook: 'Used to run the auctions at Vell, until the furniture complained. Gets a better price than you do.', say: ['There is no such thing as a price. There is only a face, and what it does.', 'I sold her the box it came in.', 'Never say "only". Say "still".'] },
  fells: { n: 'The Miss Fells', wage: 70, st: 2, sk: { till: 2, beds: 3, works: 3, sand: 2 }, t: 'pair', L: { skin: 0xf0c8a8, hair: 'h_bun', hc: 0xc8582c, coat: 0x4a5a7a, dress: 1, over: 'w_apron', oc: 0xf0e6d4, size: 0.94 }, hook: 'There are two of them and it is one wage. They get twice as much done, less the time they spend discussing it.', say: ['"We said we would." "I said we would."', '"She has the left hand." "And she has the right."', '"It is not a quarrel." "It is. I am winning."'] },
  nance: { n: 'Nance Quillon', wage: 34, st: 2, sk: { till: 3, beds: 2, works: 0, sand: 1 }, t: 'sings', L: { skin: 0x5a3a30, hair: 'h_curls', hc: 0x1a1620, coat: 0xb85a3a, dress: 1, scarf: 0xf0d070 }, hook: 'Sings while she works. The street stops to listen, and then remembers it wanted something.', say: ['Third verse is the rude one. Mind the vicar.', 'It is about a sailor. They are all about a sailor.', 'I only know the one hymn, and I know it wrong.'] },
  eel: { n: 'Bartholomew Eel', wage: 30, st: 2, sk: { till: 1, beds: 1, works: 1, sand: 3 }, t: 'magpie', L: { skin: 0xe8c8b0, hair: 'h_long', hc: 0x3a3a4a, hat: 'c_souwester', tc: 0xd8b040, coat: 0x4a4a5a, scarf: 0x8a3a3a, size: 1.06 }, hook: 'Finds things that other people are still looking for. Do not ask him about the spoons.', say: ['It was just lying there. In a drawer. In a house.', 'Nobody said it was anybody\'s.', 'You have a kind face. What is it worth?'] },
  ines: { n: 'Ines Carrow', wage: 58, st: 2, sk: { till: 1, beds: 0, works: 5, sand: 1 }, t: 'deft', L: { skin: 0xc88a64, hair: 'h_short', hc: 0x4a2a3a, over2: 'c_goggles', coat: 0x5a4a3a, over: 'w_belt', scarf: 0x3a8a80 }, hook: 'Machines behave for her. Now and then one gives her a bit extra, out of nerves.', say: ['It is not broken. It is making a point.', 'Hear that? No? Good.', 'I put a spare one in. It will know what it is for.'] },
  hush: { n: 'Mr Hush', wage: 0, st: 3, sk: { till: 2, beds: 3, works: 4, sand: 1 }, t: 'nights', L: { skin: 0xc8dce0, hair: 'h_short', hc: 0xe8f0f4, hat: 'c_top', tc: 0x5a6a7a, coat: 0x7a8a9a, size: 1.12 }, hook: 'Comes at eight in the evening and goes at five. Does not want paying. Does not leave footprints. It has not come up.', say: ['I find I do not tire.', 'Is it still the year it was?', 'You have kept the place very nicely. I always thought it wanted a counter there.'] },
  pim: { n: 'Pim Oakum', wage: 48, st: 3, sk: { till: 2, beds: 2, works: 2, sand: 3 }, t: 'quick', L: { skin: 0xf0c8a8, hair: 'h_short', hc: 0xd89a48, hat: 'c_sailor', tc: 0x3a4a7a, coat: 0x3a4a7a, scarf: 0xe23b33, size: 0.98 }, hook: 'Has never been seen to walk anywhere.', say: ['Done. What next? Done.', 'I have been to the end of the pier and back. I had a minute.', 'If I stop, I think about things.'] },
  mabel: { n: 'Captain Mabel Threap', wage: 90, st: 4, sk: { till: 4, beds: 3, works: 4, sand: 5 }, t: 'steady', L: { skin: 0xb07a58, hair: 'h_curls', hc: 0xc8c4cc, hat: 'c_tricorne', tc: 0x6a2a34, coat: 0x6a2a34, scarf: 0xf0e6d4, size: 1.12 }, hook: 'Forty years at sea and never lost a hand. Whoever else works for you works better for having her about.', say: ['At ease. That was a joke. As you were.', 'I ran a tighter ship than this. It sank. But it was tight.', 'You will do. I do not say it often. I have said it twice.'] },
}, HANDIDS = Object.keys(PEOPLE);
export const TRAIT = { chatty: ['Good company', 'People in the queue wait half as long again.'], cheap: ['Cheap', 'You get what you pay for, and then a bit.'], strong: ['Strong', 'Brings home twice as much from the sand.'], green: ['Green fingers', 'One crop in three comes up a grade finer.'], sharp: ['Sharp', 'Another five in the hundred on everything sold.'], pair: ['Two of them', 'Does everything twice as often.'], sings: ['Sings', 'The shop is a pleasanter place to be, by five.'], magpie: ['Light fingers', 'Always brings back one thing that shines.'], deft: ['Deft', 'One job in six gives you another for nothing.'], nights: ['Works nights', 'Eight in the evening until five, and does not want paying.'], quick: ['Quick', 'Half as long over everything.'], steady: ['Steadying', 'Everybody else is one better at their job while she is on the books.'] };
export const LVNEED = [0, 3, 8, 15, 24], LVN = ['New', 'Settling in', 'Knows where things are', 'Knows better than you', 'Could run the place'];
export const LODGE = [{ n: 'A hook by the door', hold: 1 }, { n: 'A bench, and a second hook', hold: 2, c: { coin: 1100, plank: 16 } }, { n: 'A stove, and three chairs that match', hold: 3, c: { coin: 4200, plank: 24, brick: 0, iron: 6, sailcloth: 4 } }, { n: 'Rooms over the works', hold: 4, c: { coin: 14000, plank: 50, glass: 10, sailcloth: 8 } }];
for (const l of LODGE) if (l.c) for (const k in l.c) if (!l.c[k]) delete l.c[k];
export const newCrew = () => ({ lodge: 0, on: [], owed: 0, keep: 10, tea: 1, log: {} });
const KIT = [['strand', 0], ['kelp', 0], ['wrecks', 1], ['parish', 3], ['rift', 4]], START = [DOOR.x - 17, 54.4], OUT = [57, 57.6];

export class Crew {
  constructor(g) { this.g = g; this.men = {}; }
  get C() { return this.g.crew; }
  open() { return this.g.stage >= 1; }
  hold() { return LODGE[this.C.lodge].hold; }
  // Three people with their hats in their hands. They come and go every third day.
  asking() { const g = this.g, on = this.C.on.map(h => h.id), w = Math.floor(g.day / 3), L = HANDIDS.filter(id => PEOPLE[id].st <= g.stage && !on.includes(id)); return L.sort((a, b) => hash(HANDIDS.indexOf(a), w, g.seed + 5) - hash(HANDIDS.indexOf(b), w, g.seed + 5)).slice(0, 3); }
  lvOf(h) { let i = 0; while (i < 4 && h.xp >= LVNEED[i + 1]) i++; return i; }
  wage(h) { return Math.round(PEOPLE[h.id].wage * (1 + this.lvOf(h) * 0.18)); }
  bill() { return this.C.on.reduce((s, h) => s + (h.role ? this.wage(h) : 0), 0); }
  skill(h, role = h.role) { const T = PEOPLE[h.id]; return clamp(T.sk[role] + this.lvOf(h) * 0.7 + (h.id !== 'mabel' && this.C.on.some(o => o.id === 'mabel') ? 1 : 0) + (h.cup === this.g.day ? 1.5 : 0), 0, 9); }
  trait(h) { return PEOPLE[h.id].t; }
  fee(id) { return this.g.cost({ coin: Math.max(40, PEOPLE[id].wage * 4) }).coin; }
  hire(id, role) { const g = this.g, C = this.C; if (C.on.length >= this.hold() || !this.asking().includes(id) || !g.pay({ coin: this.fee(id) })) return false; if (!role) role = ROLEIDS.filter(r => !C.on.some(h => h.role === r && r === 'till')).sort((a, b) => PEOPLE[id].sk[b] - PEOPLE[id].sk[a])[0]; C.on.push({ id, role, xp: 0, since: g.day }); g.count('hired'); g.sound('doorbell'); g.xp('keeper', 20); g.refresh(); g.ui?.dirty(); return true; }
  sack(id) { const C = this.C; C.on = C.on.filter(h => h.id !== id); delete this.men[id]; this.g.refresh(); this.g.ui?.dirty(); }
  put(id, role) { const C = this.C, h = C.on.find(h => h.id === id); if (!h || h.role === role) return false; if (role === 'till') { const o = C.on.find(q => q.role === 'till'); if (o) o.role = h.role; } h.role = role; for (const k in this.men) this.men[k].job = this.men[k].path = null; this.g.refresh(); this.g.ui?.dirty(); return true; }
  fitOut() { const g = this.g, n = LODGE[this.C.lodge + 1]; if (!n || !g.pay(g.cost(n.c))) return false; this.C.lodge++; g.sound('anvil'); g.count('lodged'); g.ui?.dirty(); return true; }
  // ---- when they work ----
  hours(h) { return this.trait(h) === 'nights' ? [20, 29] : [8, 18.5]; }
  due(h) { const [a, b] = this.hours(h), t = this.g.hour; return !!h.role && this.C.owed < 2 && t >= a && t < b && !this.g.fest?.live?.(); }
  pace(h) { return (2.5 - this.skill(h) * 0.22) * (this.trait(h) === 'quick' ? 0.5 : this.trait(h) === 'pair' ? 0.55 : 1); } // seconds over one thing
  // ---- the till ----
  clerk() { const h = this.C.on.find(h => h.role === 'till'), m = h && this.men[h.id]; if (!m || m.st !== 'post') return null; const s = this.skill(h), t = this.trait(h); m.wait = Math.max(0.8, (3 - s * 0.24) * (t === 'quick' || t === 'pair' ? 0.6 : 1)); m.mul = 1 + s * 0.012 + (t === 'sharp' ? 0.05 : 0); return m; }
  stats(s) { for (const h of this.C.on) { if (h.role === 'till' && this.trait(h) === 'chatty') s.patience += 0.5; } }
  // They would like it to be known that they were here first.
  charm() { return this.C.on.some(h => h.role && this.trait(h) === 'sings') ? 5 : 0; }
  tills(m, h) { const g = this.g, S = g.shop; if (!S.open && g.hour > 8.2 && g.hour < 18 && this.shutBy !== g.day && S.till() && S.wares().length) { S.open = true; S.t = Math.min(S.t, 1); g.count('opened'); g.sound('opensign', DOOR.x, DOOR.z); m.opened = g.day; } }
  // ---- a chest somewhere ----
  store(id, n, q, x, z) { const left = putAway(this.g, id, n, q); if (left) this.g.spill(id, left, q, Math.floor(x), Math.floor(z)); this.g.finds[id] ||= this.g.day; }
  chests() { const L = []; for (const [i, o] of this.g.world.objs) if (Array.isArray(o.s) && !OBJ[o.id].dray && o.id !== 'outbox' && this.g.world.lot(...xz(i))) L.push(o.s); return L; }
  // ---- finding something to do ----
  jobs(h) {
    const g = this.g, W = g.world, L = [], busy = Object.values(this.men).map(m => m.job?.i); if (h.role === 'beds') {
      const bags = this.chests(); for (const [x, z] of this.plots()) { const i = z * MW + x, o = W.obj(x, z); if (busy.includes(i)) continue; if (o?.id === 'crop') { if (g.ripe(o)) L.push({ k: 'reap', i, x, z, o, p: 0 }); else if (o.dry || W.floor(x, z) === F.tilled) L.push({ k: 'water', i, x, z, o, p: 2 }); } else if (!o && g.beds9?.[i] && count(bags, 's_' + g.beds9[i])) L.push({ k: 'sow', i, x, z, p: 1 }); }
    } else if (h.role === 'works') for (const [i, o] of W.objs) {
      if (!MACH[o.id] || busy.includes(i)) continue; const [x, z] = xz(i); if (!W.lot(x, z)) continue; if (o.out?.length) { L.push({ k: 'empty', i, x, z, o, p: 0 }); continue; } const r = !MACH[o.id].passive && !o.q?.length && !o.ord?.length && o.last !== undefined && !o.nohand && RECIPES[o.last]; if (r && this.spare(r, x, z)) L.push({ k: 'feed', i, x, z, o, r, p: 1 });
    } return L;
  }
  *plots() { for (let z = 30; z <= 51; z++) for (let x = 62; x <= 90; x++) if (this.g.bed(x, z)) yield [x, z]; }
  // They will not use the last of anything. You say how much is the last.
  spare(r, x, z) { const bags = this.g.works.bags(x, z, false); return Object.entries(r.in).every(([id, n]) => count(bags, id) >= n + (ITEMS[id]?.value > 60 ? Math.ceil(this.C.keep / 5) : this.C.keep)); }
  do(h, m, j) {
    const g = this.g, W = g.world, o = W.obj(j.x, j.z), L = this.C.log, t = this.trait(h), tell = (k, n = 1) => { h.did = (h.did || 0) + n; L[k] = (L[k] || 0) + n; }; if (j.k !== 'sow' && o !== j.o) return false;
    if (j.k === 'reap') { if (!g.ripe(o)) return false; let { n, q } = g.reap(o); if (t === 'green' && q < 2 && Math.random() < 0.34) q++; const id = o.c; g.cropDone(j.x, j.z, o); this.store(id, n, q, j.x, j.z); g.count('harvest'); g.count('h_' + id); g.sound('harvest', j.x, j.z, 0.6); g.fx.chips(j.x + 0.5, 0.4, j.z + 0.5, 0x8fb06a, 6); m.hold = id; m.holdT = 1; tell('reap', n); return true; }
    if (j.k === 'water') { if (!g.wet(j.x, j.z, CROPS[o.c].likes === 'brine' ? 'brine' : 'sweet')) return false; g.sound('pour', j.x, j.z, 0.35); for (let i = 0; i < 5; i++) g.fx.add({ x: j.x + rand(0.2, 0.8), y: 0.5, z: j.z + rand(0.2, 0.8), vx: 0, vy: -0.6, vz: 0, g: 9, life: 0.3, s: 2, c: 0x8ad0f0, k: 1 }); tell('water'); return true; }
    if (j.k === 'sow') { const c = g.beds9[j.i]; if (o || !g.bed(j.x, j.z) || !take(this.chests(), 's_' + c, 1)) return false; W.setObj(j.x, j.z, { id: 'crop', c, g: 0, lk: 0, nt: 0, dry: 1 }); g.count('planted'); g.sound('place', j.x, j.z, 0.4); g.fx.dust(j.x + 0.5, j.z + 0.5, 0x8f5a52, 3); tell('sow'); return true; }
    if (j.k === 'empty') { if (!o.out?.length) return false; let n = 0; for (const s of o.out.splice(0)) { this.store(s.id, s.n, s.q || 0, j.x, j.z + 1); n += s.n; m.hold = s.id; } m.holdT = 1; o.fresh = 0; o.stuck = 0; if (t === 'deft' && o.last !== undefined && RECIPES[o.last] && !MACH[o.id].passive && ITEMS[RECIPES[o.last].out].value < 400 && Math.random() < 0.17) { this.store(RECIPES[o.last].out, 1, 0, j.x, j.z + 1); n++; g.fx.sparks(j.x + 0.5, 1, j.z + 0.5, 0xffe27a, 10, 0.6); } g.sound('take', j.x, j.z, 0.5); g.view?.shake(j.x, j.z, g.time); tell('made', n); return true; }
    if (j.k === 'feed') { let n = 0; const max = Math.min(3, queueMax(g, o)); while (n < max && this.spare(j.r, j.x, j.z) && spend(g.works.bags(j.x, j.z, false), j.r.in)) { (o.q ||= []).push(j.r.i); n++; } if (!n) return false; g.sound('clank', j.x, j.z, 0.35); g.view?.shake(j.x, j.z, g.time); tell('fed', n); return true; }
  }
  // ---- walking about ----
  go(m, x, z) { const W = this.g.world, p = path((a, b) => W.blockedFor(a, b), m.x, m.z, x, z, 5200); if (!p) return false; m.path = p; m.pi = 0; return true; }
  beside(x, z, m) { const W = this.g.world; let b = null, bd = 1e9; for (const [a, c] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const X = x + a, Z = z + c; if (W.blockedFor(X, Z)) continue; const d = Math.hypot(X + 0.5 - m.x, Z + 0.5 - m.z); if (d < bd) { bd = d; b = [X, Z]; } } return b; }
  walk(m, dt, sp) { const w = m.path?.[m.pi]; if (!w) { m.v = 0; return true; } const dx = w[0] - m.x, dz = w[1] - m.z, l = Math.hypot(dx, dz); if (l < Math.max(0.12, sp * dt)) { m.pi++; return this.walk(m, 0, sp); } m.x += dx / l * sp * dt; m.z += dz / l * sp * dt; m.v = sp; m.ph += dt * sp * 4.6; const a = Math.atan2(dx, dz); m.a += Math.atan2(Math.sin(a - m.a), Math.cos(a - m.a)) * Math.min(1, dt * 9); return false; }
  face(m, x, z, dt) { const a = Math.atan2(x - m.x, z - m.z); m.a += Math.atan2(Math.sin(a - m.a), Math.cos(a - m.a)) * Math.min(1, dt * 8); }
  post(h, m) { // where they stand when there is nothing to do
    const g = this.g, W = g.world, R = W.rooms; if (h.role === 'till') { const t = g.shop.till(); if (!t) return [DOOR.x, DOOR.z + 2]; const q = g.shop.spotInLine(0); return [[0, -1], [-1, 0], [1, 0], [-1, -1], [1, -1], [0, 1]].map(([a, b]) => [t[0] + a, t[1] + b]).find(([x, z]) => !W.blockedFor(x, z) && !(q && Math.floor(q[0]) === x && Math.floor(q[1]) === z)) || [DOOR.x, DOOR.z + 2]; }
    if (h.role === 'sand') return OUT; const r = h.role === 'works' ? R.work : { x0: 72, x1: 86, z0: 32, z1: 40 }; for (let k = 0; k < 40; k++) { const x = Math.floor(rand(r.x0, r.x1 + 1)), z = Math.floor(rand(r.z0, r.z1 + 1)); if (!W.blockedFor(x, z)) return [x, z]; } return [68, 52];
  }
  low() { return this.g.depthAt(57, 64) < 0.02; }
  update(dt) {
    const g = this.g; this.tt = (this.tt || 0) - dt; for (const [k, h] of this.C.on.entries()) {
      const on = this.due(h); let m = this.men[h.id]; if (!m) { if (!on) continue; m = this.men[h.id] = { x: START[0] - k * 1.3, z: START[1] + (k % 2) * 0.7, a: 1.5, ph: k, v: 0, st: 'in', t: 0, blink: 3, k }; if (this.arrived !== g.day + h.id) this.arrived = g.day + h.id; this.go(m, ...this.post(h, m)); if (g.time < 1 || g.hour > this.hours(h)[0] + 0.6) this.settle(m); }
      m.blink = m.blink < 0 ? rand(2, 5) : m.blink - dt; if (m.holdT > 0 && (m.holdT -= dt) <= 0) m.hold = null; if (m.say && (m.say.t -= dt) <= 0) m.say = null; const you = g.player, near = Math.hypot(you.x - m.x, you.z - m.z) < 4.5, eye = near && g.target?.kind === 'hand' && g.target.h === h; m.eye = eye ? (m.eye || 0) + dt : Math.max(0, (m.eye || 0) - dt * 2); if ((eye && m.eye < 5) || (near && m.say?.t > 2.2)) { m.v = 0; m.bent = 0; this.face(m, you.x, you.z, dt); continue; } const sp = (this.trait(h) === 'quick' ? 3.6 : 2.3) * (m.st === 'in' || m.st === 'home' ? 1.15 : 1);
      if (!on && m.st !== 'home') { m.st = 'home'; m.job = null; m.bent = 0; if (h.role === 'sand') this.empty(h, m); if (!this.go(m, ...START)) { delete this.men[h.id]; continue; } }
      if (m.st === 'home') { if (this.walk(m, dt, sp)) delete this.men[h.id]; continue; }
      if (on && h.cup !== g.day && this.C.tea && g.hour >= (this.trait(h) === 'nights' ? 23 : 11) && h.sip !== g.day) this.cuppa(h, m);
      if (m.st === 'in') { if (this.walk(m, dt, sp)) { m.st = 'post'; m.t = rand(0.2, 1); } continue; }
      if (h.role === 'till') { const t = g.shop.till(), w = this.post(h, m); if (Math.hypot(w[0] + 0.5 - m.x, w[1] + 0.5 - m.z) > 0.5) { if (!m.path || m.pi >= m.path.length) this.go(m, ...w); m.st = 'move'; } if (this.walk(m, dt, sp)) { m.st = 'post'; const c = g.shop.waiting(); if (c) this.face(m, c.x, c.z, dt); else if (t) this.face(m, t[0] + 0.5, t[1] + 1.5, dt); this.tills(m, h); } continue; }
      if (h.role === 'sand') { this.comb(h, m, dt, sp); continue; }
      if (m.job) { if (!this.walk(m, dt, sp)) continue; this.face(m, m.job.x + 0.5, m.job.z + 0.5, dt); m.bent = 1; if ((m.t -= dt) > 0) continue; m.bent = 0; this.do(h, m, m.job); m.job = null; m.t = 0.15; continue; }
      if (!this.walk(m, dt, sp)) continue; if ((m.t -= dt) > 0) continue; m.t = 1.2; const J = this.jobs(h).map(j => [j, Math.hypot(j.x + 0.5 - m.x, j.z + 0.5 - m.z) + j.p * 5]).sort((a, b) => a[1] - b[1]); let ok = false; for (const [j] of J.slice(0, 4)) { const at = j.k === 'sow' || j.o?.id === 'crop' ? this.beside(j.x, j.z, m) || [j.x, j.z] : this.beside(j.x, j.z, m); if (!at || !this.go(m, ...at)) continue; m.job = j; m.t = this.pace(h); ok = true; break; } if (!ok) { m.st = 'post'; if (Math.random() < 0.3) this.go(m, ...this.post(h, m)); m.t = rand(1.5, 3); } else m.st = 'work';
    }
  }
  settle(m) { const e = m.path?.[m.path.length - 1]; if (e) { m.x = e[0]; m.z = e[1]; m.path = null; m.st = 'post'; m.v = 0; } }
  // Up and down the beach while there is one.
  comb(h, m, dt, sp) {
    const g = this.g, W = g.world, out = this.low(); m.bent = 0; if (!this.walk(m, dt, sp)) return; if ((m.t -= dt) > 0) { m.bent = out && m.z > SHORE + 1 ? 1 : 0; return; } if (!out) { m.t = 2.5; if (Math.hypot(m.x - OUT[0], m.z - OUT[1]) > 2.5) { if (!this.go(m, ...OUT)) { m.x = OUT[0]; m.z = OUT[1]; } } else this.face(m, m.x, m.z + 4, dt * 9); return; }
    m.t = rand(1.2, 2.4); for (let k = 0; k < 8; k++) { const x = Math.floor(clamp(m.x + rand(-7, 7), 40, 88)), z = Math.floor(clamp(m.z + rand(-5, 6), SHORE + 3, 79)); if (W.blockedFor(x, z) || g.depthAt(x + 0.5, z + 0.5) > 0.02) continue; if (this.go(m, x, z)) { if (Math.random() < 0.5) g.sound('dig', m.x, m.z, 0.25); return; } }
  }
  // Five o'clock, or whenever they knock off: what is in the sack.
  sack9(h) {
    const g = this.g, s = this.skill(h, 'sand'), t = this.trait(h), n = Math.round((5 + s * 2.4) * (t === 'strong' ? 2 : t === 'pair' ? 1.7 : t === 'quick' ? 1.4 : 1)), got = {}, Z = KIT.filter(([, st]) => st <= g.stage && s >= st).map(([k]) => k), T = []; for (const k of Z) for (const [id, w, how] of WRACK[k]) if (id.startsWith('p_') && how === 'dry' && ITEMS[id.slice(2)] && id !== 'p_letter' && id !== 'p_egg' && id !== 'p_figurehead') T.push([id.slice(2), w * (k === 'strand' ? 0.6 : 1)]); T.push(['crab', 8], ['clam', 8], ['starfish', 5]); const tot = T.reduce((a, e) => a + e[1], 0); for (let i = 0; i < n; i++) { let r = Math.random() * tot; for (const [id, w] of T) if ((r -= w) <= 0) { got[id] = (got[id] || 0) + 1; break; } } if (t === 'magpie') { const id = pick(['coin', 'spoons', 'pearl', 'amber', 'seaglass', 'sextant', 'buttons', 'compass']); got[id] = (got[id] || 0) + 1; } return got;
  }
  reportSack(h, name, got, n) {
    const g = this.g; if (!n || g.voy.away || !g.ui?.strip || g.day < (h.nextSack || 0) || g.day < (g.crew.nextSack || 0)) return;
    g.crew.nextSack = g.day + 2; h.nextSack = g.day + 5;
    const best = Object.keys(got).sort((a, b) => ITEMS[b].value - ITEMS[a].value)[0], find = ITEMS[best].name.toLowerCase(), who = `<i>${name.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</i>`, turn = h.sackTurn || 0;
    const line = [`${who} brought back ${n} things. Best of the lot, ${find}.`, `${who} found ${find}. The other ${n - 1} things came home too.`, `${who} counted ${n} finds, including ${find}. Sack extra.`, `${who} put away ${n} things. Among them, ${find}.`];
    h.sackTurn = (turn + 1) % line.length; g.ui?.strip?.(`<span>${line[turn]}</span>`, 'nt', 2900);
  }
  empty(h, m) { const g = this.g; if (h.bagged === g.day) return; h.bagged = g.day; const got = this.sack9(h); let n = 0; for (const id in got) { this.store(id, got[id], g.finish?.(id) || 0, 68, 52); n += got[id]; } h.did = (h.did || 0) + n; this.C.log.sand = (this.C.log.sand || 0) + n; this.reportSack(h, PEOPLE[h.id].n, got, n); }
  cuppa(h, m) { const g = this.g, bags = this.chests(); h.sip = g.day; let best = null; for (const b of bags) for (const s of b) if (s && ITEMS[s.id].tags.includes('drink') && ITEMS[s.id].value <= 70 && !ITEMS[s.id].furniture && (!best || ITEMS[s.id].value < ITEMS[best].value)) best = s.id; if (!best || !take(bags, best, 1)) return; h.cup = g.day; h.tea = best; h.xp += 0.25; g.fx.text(m.x, 1.5, m.z, '♥', { c: '#ffb0b8', size: 18 }); g.sound('sip', m.x, m.z, 0.4); this.C.log.tea = (this.C.log.tea || 0) + 1; }
  // ---- night, and the morning after ----
  dawn(note) {
    const g = this.g, C = this.C; if (this.open() && !C.told) { C.told = 1; note('There is a card in the tobacconist\'s window: HANDS WANTED. You did not write it. Three people have answered it. They are in the till, under The hands.', 'letter'); } if (!C.on.length) { this.men = {}; return; }

    const b = this.bill(); if (g.coin >= b) { g.coin -= b; g.shop.day.spent += b; C.owed = 0; g.count('wages', b); } else { C.owed++; note(C.owed > 2 ? 'Nobody has come in. You owe three days, and they have families, or say they have.' : `You could not make up the wages. ${C.owed === 1 ? 'They said it was quite all right, in a voice.' : 'They have sat down.'}`, 'coin'); if (C.owed > 3) { const h = C.on.filter(h => PEOPLE[h.id].wage).sort((a, b) => PEOPLE[b.id].wage - PEOPLE[a.id].wage)[0]; if (h) { this.sack(h.id); note(`${PEOPLE[h.id].n} has gone. There is a note. It is a sum.`, 'letter'); } } }
    for (const h of C.on) if (h.role && !C.owed) { const was = this.lvOf(h); h.xp += 1; if (this.lvOf(h) > was) { note(`${PEOPLE[h.id].n} is getting better at this. ${LVN[this.lvOf(h)]}.`, 'coin'); g.count('trained'); } } this.men = {}; C.log = {}; g.refresh();
  }
  // You have gone to bed. Whatever there was left of their day still happens, only without anybody to watch it.
  evening() { const g = this.g, C = this.C; if (C.owed > 1) return; for (const h of C.on) { if (!h.role) continue; const [a, b] = this.hours(h), left = clamp(b - Math.max(a, g.hour), 0, 12); if (h.role === 'sand') { if (h.bagged === g.day) continue; h.bagged = g.day; const got = this.sack9(h); for (const id in got) { this.store(id, got[id], g.finish?.(id) || 0, 68, 52); this.C.log.sand = (this.C.log.sand || 0) + got[id]; } } else if (h.role !== 'till' && left > 0) this.rush(h, Math.round(left * (4 + this.skill(h) * 1.6) * (this.trait(h) === 'quick' || this.trait(h) === 'pair' ? 1.8 : 1))); } }
  rush(h, max) { const m = { x: 70, z: 46, a: 0 }; for (let n = 0; n < max; n++) { const J = this.jobs(h).sort((a, b) => a.p - b.p); if (!J.length) return n; let any = 0; for (const j of J.slice(0, 1)) any |= this.do(h, m, j) ? 1 : 0; if (!any) return n; } return max; }
  // ---- being looked at ----
  targetAt(mx, mz) { let b = null, bd = 0.55; for (const h of this.C.on) { const m = this.men[h.id]; if (!m) continue; const d = Math.hypot(m.x - mx, (m.z - 0.3 - mz) * 0.75); if (d < bd) { bd = d; b = { kind: 'hand', h, x: m.x, z: m.z }; } } return b; }
  poke(t) { const g = this.g, m = this.men[t.h.id], P = PEOPLE[t.h.id]; m.n = ((m.n ?? Math.floor(hash(g.day, 3) * 3)) + 1) % P.say.length; m.say = { text: P.say[m.n], t: 4.5 }; g.sound('mutter', m.x, m.z, 0.5); if (t.h.hi !== g.day) { t.h.hi = g.day; t.h.xp += 0.15; } }
  draw(r, v, t, see, drawFolk) {
    const g = this.g, T = g.target; this.C.on.forEach((h, k) => { const m = this.men[h.id]; if (!m || !see(m.x, m.z)) return; const P = PEOPLE[h.id], hot = T?.kind === 'hand' && T.h === h, ghost = P.t === 'nights', o = { id: 184 + k * 3, blink: m.blink < 0.12, hover: hot, face: m.say || h.cup === g.day ? 'f_happy' : null, y: ghost ? 0.09 + Math.sin(t * 1.4) * 0.03 : 0 }; if (m.bent) Object.assign(o, h.role === 'works' ? { work: 1, nod: 0.2 } : { nod: 0.5, y: -0.04 + 0.02 * Math.sin(t * 6), work: h.role === 'sand' ? 1 : 0 }); else if (m.hold) o.carry = [{ id: m.hold }]; else if (h.role === 'sand' && m.z > SHORE && g.hour > 11) o.carry = [{ id: 'net' }]; else if (!m.v) { o.look = 0.4 * Math.sin(t * 0.5 + k * 2); if (h.cup === g.day && Math.sin(t * 0.3 + k) > 0.6) o.eat = 1; }
      drawFolk(r, P.L, m.x, m.z, m.a, m.ph, m.v || 0, t, o); if (P.t === 'pair') drawFolk(r, { ...P.L, coat: 0x7a4a5a, scarf: 0xe8c878 }, m.x + 0.52, m.z + 0.22, m.a + 0.2, m.ph + 1.4, m.v || 0, t + 1.3, { ...o, id: o.id + 1, carry: null, blink: m.blink > 2 && m.blink < 2.12 }); if (ghost) v.lamp(m.x, m.z, [0.45, 0.75, 0.85, 2.6], 0.45, 0.1); });
  }
}
