// The Patient Margaret: calls every third day, takes away anything in a crate, and comes back with the money and whatever you asked for.
import { ITEMS, OBJ } from 'slackwater/items.js';
import { add, worth } from 'slackwater/bag.js';
import { vnoise, clamp, RNG, M, rand } from 'slackwater/math.js';
import { MW } from 'slackwater/defs.js';
import { BASE } from 'slackwater/isles.js';
let NAT = {}, natureOf = () => ({}); export const nameNatures = (N, f) => { NAT = N; natureOf = f; }; // natures.js comes after the goods, and the goods come after this
const sin = Math.sin;

export const CASE = 12, BERTHS = [4, 8, 12, 18], BERTHC = [{ coin: 900, plank: 20 }, { coin: 3200, plank: 40, iron: 8 }, { coin: 9000, timber: 30, steel: 4 }], TRUST = [0, 500, 2200, 7000, 20000];
export const TNAME = ['They have never heard of you', 'They have heard of you', 'They ask after you', 'They have put your name on a door', 'They have named a street'];
// What each place is fond of, most and next, and what it cannot be doing with. Nobody will tell you. You find out by sending things.
export const TASTE = { harrow: ['w', 'l', 'c'], osk: ['u', 'o', 'l'], tarry: ['s', 'b', 'o'], vell: ['h', 'q', 'f'], nohow: ['x', 'd', 'b'] }, tasteOf = (p, id) => { const n = natureOf(id), [a, b, c] = TASTE[p]; return clamp((n[a] || 0) * 0.055 + (n[b] || 0) * 0.035 - (n[c] || 0) * 0.06, -0.3, 0.6); };
// k: what each kind of thing fetches there, against what it fetches here. brings: [thing, how many in a lot, price of the lot, how well they have to know you].
export const PORTS = {
  harrow: { n: 'Harrow Staithe', sub: 'coal, and people who have been standing near coal', stage: 2, col: '#5a4a52', k: { food: 1.24, drink: 1.2, light: 1.1, cloth: 1.08, remedy: 1, tool: 0.92, toy: 0.8, fuel: 0.6, luxury: 0.62, curio: 0.66 }, brings: [['seacoal', 24, 150, 0], ['scrapiron', 16, 140, 0], ['iron', 6, 320, 1], ['scrapbrass', 14, 170, 1], ['steel', 3, 380, 2], ['wire', 12, 230, 3]], gift: 'pitwheel' },
  osk: { n: 'Saint Osk', sub: 'nineteen monks, one bell, no conversation', stage: 2, col: '#4a5f58', k: { remedy: 1.3, light: 1.28, curio: 1.02, food: 0.98, drink: 1.14, cloth: 0.94, tool: 0.96, toy: 0.62, fuel: 1.1, luxury: 0.78 }, brings: [['candle', 6, 200, 0], ['milk', 6, 260, 0], ['honey', 6, 230, 1], ['oil', 6, 270, 1], ['feverfew', 10, 210, 2], ['vanilla', 4, 330, 3]], gift: 'oskwindow' },
  tarry: { n: 'Grand Tarry', sub: 'a pier, a band, and somebody being sick off the end of it', stage: 3, col: '#a8483e', k: { toy: 1.34, drink: 1.26, food: 1.12, luxury: 1.04, cloth: 1, light: 0.94, curio: 0.98, remedy: 0.9, tool: 0.58, fuel: 0.5 }, brings: [['sugar', 10, 250, 0], ['flour', 10, 330, 0], ['ice', 10, 160, 0], ['lemon', 10, 290, 1], ['sailcloth', 10, 440, 1], ['cotton', 8, 460, 2]], gift: 'peepshow' },
  vell: { n: 'Vell', sub: 'eleven bridges, and everybody on them is late', stage: 3, col: '#3f4f80', k: { luxury: 1.34, curio: 1.2, cloth: 1.12, tool: 1.06, light: 1, toy: 0.96, drink: 0.88, food: 0.84, remedy: 0.94, fuel: 0.5 }, brings: [['paper', 14, 220, 0], ['glass', 8, 260, 0], ['ink', 6, 270, 0], ['brass', 6, 350, 1], ['clockwork', 3, 520, 2], ['silver', 3, 420, 3]], gift: 'divebust' },
  nohow: { n: 'Nohow', sub: 'not on the chart. The packet goes there anyway', stage: 4, col: '#4a3a66', k: { curio: 1.42, light: 1.2, luxury: 1.12, toy: 1.1, remedy: 1.08, drink: 1, food: 0.7, cloth: 0.9, tool: 0.8, fuel: 1.2 }, brings: [['riftglass', 4, 300, 0], ['eye', 4, 210, 0], ['obsidian', 5, 240, 1], ['gem1', 2, 460, 2], ['bluejohn', 1, 330, 2], ['ambergris', 1, 230, 3]], gift: 'spareddoor' },
};
export const PORTIDS = Object.keys(PORTS), KINDS9 = ['food', 'drink', 'light', 'cloth', 'tool', 'toy', 'curio', 'remedy', 'luxury'];
const WIRES = { food: ['{p} has had a bad harvest', 'Somebody in {p} has dropped the entire lunch'], drink: ['{p} has had nine days of sun, and has run dry', 'There is a wedding in {p}. There are two weddings in {p}'], light: ['The gasworks at {p} has gone out', '{p} has discovered that it is dark'], cloth: ['It has turned cold in {p}, all at once, on a Tuesday', '{p} has been robbed of its trousers'], tool: ['{p} is building something and will not say what', 'Everybody in {p} has broken the same shovel'], toy: ['It is a school holiday in {p}, and nobody was warned', 'The Mayor of {p} is nine this week'], curio: ['A museum has opened in {p}. It is empty', '{p} has a professor now'], remedy: ['Everybody in {p} has the same cough', 'The doctor in {p} has caught it as well'], luxury: ['Somebody in {p} has inherited', '{p} is expecting a duchess'] };
export const newFreight = () => ({ berth: 0, bay: [], ask: {}, out: null, port: {}, orders: [], n: 0, best: 0, last: null });
export const isCall = day => day >= 4 && day % 3 === 1, callOf = day => Math.floor((day - 1) / 3), nextCall = (day, hour = 0) => { let d = day; while (!isCall(d) || (d === day && hour >= 19)) d++; return d; };

export function freightGoods({ I, P, O, R, ITEMS, OBJ }) {
  O('packetoffice', 'The packet office', { solid: 1, r: 0.7, use: 'packet', light: [1.0, 0.66, 0.32, 4] });
  P('dray', 'Packet crate', 70, 'Whatever is in it goes down to the pier on packet mornings. Chalk the name of a port on the side.', { store: 12 }); OBJ.dray.dray = 1; R('bench', 'dray', { plank: 8, iron: 1, rope: 2 });
  P('pitwheel', 'Winding wheel', 900, 'From Harrow Staithe. It used to let people down. It says so on the plate.', { charm: 13, r: 0.44 }); P('oskwindow', 'The Osk window', 900, 'A saint, in coloured glass, up to the knees in the sea. Goes on a wall.', { hang: 1, charm: 13, light: [0.5, 0.5, 0.9, 3] }); P('peepshow', 'Peepshow', 900, 'From Grand Tarry. You turn the handle. She is only looking for her glasses.', { charm: 13, r: 0.36, light: [0.8, 0.5, 0.3, 2.4] }); P('divebust', 'Bust, with helmet', 900, 'From Vell, in marble. They have never met you. It is a very good likeness.', { charm: 13, r: 0.36 }); P('spareddoor', 'A door from Nohow', 900, 'It opens on the other side of itself. Somebody has left a light on in there.', { charm: 15, r: 0.4, light: [0.4, 0.8, 0.8, 3.4] });
  for (const id of ['pitwheel', 'oskwindow', 'peepshow', 'divebust', 'spareddoor']) ITEMS[id].keep = 1;
}

// Things to do with a camera. Here, and not with the camera, because everything else about it needs the whole town.
export function snapGoods({ I, P, R, ITEMS, PLANS }) {
  ITEMS.camera.lens = 2; ITEMS.camera.desc += ' Right-click to hold it up. One sheet of paper for each picture.';
  I('oldcam', 'Second-hand camera', 90, 'tool', 'It leaks. Everybody in the picture looks like a ghost, which in some cases is fair. Right-click to hold it up. One sheet of paper for each picture.', { lens: 1, stack: 1 });
  I('postcard', 'Picture postcard', 30, 'curio toy', 'Your photograph, on a card. The better the photograph, the better the card. Room on the back for a lie.'); I('albumbook', 'Bound album', 330, 'luxury curio', 'Other people\'s holidays, in half calf. It sells to people who did not go on any.');
  P('picturewall', 'Wall of photographs', 260, 'Everybody, in frames. They have been looking at you since you came in. Goes on a wall.', { hang: 1, charm: 9 }); P('tripod', 'Studio camera', 700, 'Brass, bellows and a black cloth. There is nobody under the cloth. Do not check.', { charm: 12, r: 0.34 });
  R('darkroom', ['postcard', 6], { paper: 2, ink: 1 }, 40); R('printer', ['postcard', 4], { paper: 2, ink: 1 }, 50); R('darkroom', 'albumbook', { photo: 2, paper: 2, sailcloth: 1 }, 80); R('bench', 'picturewall', { photo: 3, plank: 3, glass: 2 }); R('bench', 'tripod', { camera: 1, plank: 4, brass: 2 });
}

// Into whichever chest wants it most: one with its name on, then one with some in already, then any. Returns what would not go in.
export function putAway(g, id, n, q = 0) { const L = []; for (const [i, o] of g.world.objs) { if (!Array.isArray(o.s) || OBJ[o.id].dray || o.id === 'outbox' || i >= BASE) continue; const k = g.works.takes(o, id); if (k) L.push([k > 1 ? 2 : o.s.some(s => s?.id === id) ? 1 : 0, o]); } L.sort((a, b) => b[0] - a[0]); for (const [, o] of L) { if (!n) break; n = add(o.s, id, n, q); } return n; }
const X0 = 33.2, Z0 = 77.0, CELLS = []; for (let x = 29; x < 38; x++) for (const z of [76, 77]) CELLS.push(z * MW + x);

export class Packet {
  constructor(g) { this.g = g; this.t = 0; this.in = this.here(); this.y = this.in ? 0 : 1; this.boxes(); }
  get F() { return this.g.freight; }
  open() { return this.g.stage >= 2; }
  here() { const g = this.g; return this.open() && isCall(g.day) && g.hour >= 7 && g.hour < 19; }
  ports() { return PORTIDS.filter(p => PORTS[p].stage <= this.g.stage); }
  rec(p) { return this.F.port[p] ||= { v: 0, lv: 0 }; }
  trust(p) { return this.rec(p).lv; }
  cap() { return BERTHS[this.F.berth]; }
  // The wire: one place, each call, wants one thing very badly.
  wire(call = callOf(this.g.day + 2)) { const g = this.g, r = new RNG(g.seed * 29 + call * 613), P = this.ports(); if (!P.length) return null; const p = r.pick(P), t = r.pick(KINDS9); return { p, t, line: r.pick(WIRES[t]).replace('{p}', PORTS[p].n) }; }
  // What a kind of thing is worth in a place on the next call. It wanders, and you can see where it has been.
  index(p, t, call = callOf(this.g.day + 2)) { const i = PORTIDS.indexOf(p), j = KINDS9.indexOf(t) + 1, w = this.wire(call), n = vnoise(call * 0.42 + i * 17.3, j * 9.7, this.g.seed + 3); return (PORTS[p].k[t] || 0.6) * (1 + n * 0.3) * (w && w.p === p && w.t === t ? 1.4 : 1) * (1 + this.trust(p) * 0.025); }
  best(p, id, call) { let b = 0, k = null; for (const t of ITEMS[id].tags) { const v = this.index(p, t, call); if (v > b) { b = v; k = t; } } return [b * (1 + tasteOf(p, id)), k]; }
  // What you have found out about a place: 0, 1 and 2 for the two likes and the other thing.
  knows(p) { return this.rec(p).nt ||= {}; }
  takes(id) { const it = ITEMS[id]; return !!(it && it.value > 0 && it.tags.length && !it.seed && !it.furniture && !it.gad && !it.tube); }
  suits(o, id) { return o.nk ? (natureOf(id)[o.nk] || 0) >= o.nn : o.id ? o.id === id : ITEMS[id].tags.includes(o.tag); }
  // What the whole bay would bring, case by case. The more of one kind you send to one place, the less they want the next.
  reckon(bay = this.F.bay, call) { const had = {}, due = Object.fromEntries(this.F.orders.map(o => [o.k, o.n - o.got])), L = []; for (const c of bay) { const [k, t] = this.best(c.to, c.id, call), key = c.to + t, w = worth(c.id, c.q); let sum = 0, on = 0; for (let i = 0; i < c.n; i++) { const O = this.F.orders.find(o => o.p === c.to && due[o.k] > 0 && this.suits(o, c.id)); if (O) { due[O.k]--; on++; sum += w * Math.max(O.k9, k * 1.25); } else { had[key] = (had[key] || 0) + 1; sum += w * k * Math.pow(0.985, had[key] - 1); } } L.push({ c, sum: Math.round(sum), on }); } return L; }
  sum() { return this.reckon().reduce((a, l) => a + l.sum, 0); }
  // ---- the bay ----
  load(arr, i, to, all) { const s = arr[i]; if (!s || !this.takes(s.id) || !PORTS[to]) return 0; let n = 0; while (s.n > 0) { const part = this.F.bay.find(c => c.to === to && c.id === s.id && c.q === (s.q || 0) && c.n < CASE); if (!part && this.F.bay.length >= this.cap()) break; const k = Math.min(s.n, part ? CASE - part.n : CASE); if (part) part.n += k; else this.F.bay.push({ id: s.id, q: s.q || 0, n: k, to }); s.n -= k; n += k; if (!all) break; } if (!s.n) arr[i] = null; if (n) { this.g.sound('shelve'); this.g.ui?.dirty(); } return n; }
  unload(k) { const c = this.F.bay[k], g = this.g; if (!c) return false; const left = add(g.inv, c.id, c.n, c.q); g.ui?.dirty(); if (left === c.n) return false; if (left) c.n = left; else this.F.bay.splice(k, 1); return true; }
  dear(p, k) { return this.g.cost({ coin: PORTS[p].brings[k][2] }).coin; }
  asked(p, k) { return this.F.ask[p + k] || 0; }
  ask(p, k, d) { const w = PORTS[p].brings[k], n = this.asked(p, k) + d, g = this.g; if (n < 0 || n > 4 || w[3] > this.trust(p)) return false; if (d > 0 ? g.coin < this.dear(p, k) : false) return false; g.coin -= d * this.dear(p, k); g.shop.day.spent += d * this.dear(p, k); if (n) this.F.ask[p + k] = n; else delete this.F.ask[p + k]; g.ui?.dirty(); return true; }
  build() { const g = this.g, c = BERTHC[this.F.berth]; if (!c || !g.pay(g.cost(c))) return false; this.F.berth++; g.sound('anvil'); g.count('berth'); g.ui?.dirty(); return true; }
  // ---- she goes, and she comes back ----
  sail() { const F = this.F; if (!F.bay.length && !Object.keys(F.ask).length) return; const L = this.reckon(this.F.bay, callOf(this.g.day - 1)), by = {}; for (const { c, sum, on } of L) { const b = by[c.to] ||= { sum: 0, n: 0 }; b.sum += sum; b.n += c.n; let left = on; for (const o of F.orders) if (left && o.p === c.to && this.suits(o, c.id)) { const k = Math.min(left, o.n - o.got); o.got += k; left -= k; } } F.out = { day: this.g.day, by, ask: F.ask, L: L.map(({ c, sum }) => ({ ...c, sum })) }; this.g.count('crates9', F.bay.length); F.bay = []; F.ask = {}; F.n++; }
  dawn(note) {
    const g = this.g, F = this.F; if (!this.open()) return; if (!F.open) { F.open = 1; note('The packet has agreed to stop here. The Patient Margaret, every third day. There is an office for her at the top of the pier.', 'letter'); }
    // She left last night, with whatever was in the bay.
    if (isCall(g.day - 1)) this.sail(); if (!isCall(g.day)) return this.boxes(true);
    const O = F.out; F.out = null; if (O) { let sum = 0; for (const p in O.by) { sum += O.by[p].sum; const R = this.rec(p), was = R.lv; R.v += O.by[p].sum; while (R.lv < 4 && R.v >= TRUST[R.lv + 1]) R.lv++; if (R.lv > was) { note(`${PORTS[p].n}: t${TNAME[R.lv].slice(1)}.`, 'letter'); if (was < 3 && R.lv >= 3) { g.attic[PORTS[p].gift] = (g.attic[PORTS[p].gift] || 0) + 1; note(`They have sent you something. ${ITEMS[PORTS[p].gift].name}. It is in the attic.`, PORTS[p].gift); g.count('gifts9'); } } } for (const c of O.L || []) { const n = natureOf(c.id), K = this.knows(c.to); TASTE[c.to].forEach((k, i) => { if (!K[i] && (n[k] || 0) >= 2) { K[i] = 1; g.count('tastes9'); note(i < 2 ? `${PORTS[c.to].n} writes to say that the ${ITEMS[c.id].name.toLowerCase()} went down very well. It was the ${NAT[k].n.toLowerCase()} in it.` : `${PORTS[c.to].n} writes about the ${ITEMS[c.id].name.toLowerCase()}. They found it ${NAT[k].n.toLowerCase()}. They would rather not be sent anything else like that.`, c.id); } }); } let got = 0; for (const key in O.ask) { const m = key.match(/^(\D+)(\d+)$/), w = PORTS[m[1]].brings[+m[2]], n = w[1] * O.ask[key]; got += n; this.deliver(w[0], n); } if (sum) { g.earn(sum, 'freight'); g.count('freight', sum); g.xp('keeper', 10 + Math.sqrt(sum)); if (sum > F.best) F.best = sum; } F.last = { sum, by: O.by, got }; if (sum || got) note(`The packet is in.${sum ? ` ${sum.toLocaleString('en-GB')} from along the coast.` : ''}${got ? ' Everything you asked for is at home, by the chests.' : ''}`, 'coin'); }
    for (const o of F.orders) if (o.got >= o.n) { const c = Math.round(o.n * 6 + 60); g.earn(c, 'freight'); g.shop.standing += 4; this.rec(o.p).v += c; g.count('shipped'); note(`${PORTS[o.p].n} has had all of its ${o.what}, and sends ${c} more, and its regards.`, o.pic); }
    const call = callOf(g.day); F.orders = F.orders.filter(o => o.got < o.n && o.by >= call); const r = new RNG(g.seed * 43 + g.day * 101); for (const p of this.ports()) if (F.orders.length < 3 && !F.orders.some(o => o.p === p) && r.next() < 0.5) this.order(r, p, call); this.boxes(true); const w = this.wire(); if (w) note(`${w.line}. The packet could use some ${{ food: 'food', drink: 'drink', light: 'lamps', cloth: 'cloth', tool: 'tools', toy: 'toys', curio: 'oddities', remedy: 'medicine', luxury: 'nonsense' }[w.t]} for there.`, 'letter');
  }
  order(r, p, call) { const g = this.g; if (r.next() < 0.4) { const k = TASTE[p][r.next() < 0.62 ? 0 : 1], nn = 3 + (r.next() < 0.3 + g.stage * 0.08 ? 2 : 0), n = nn > 4 ? 6 : 10; this.F.orders.push({ k: g.day + p, p, nk: k, nn, n, got: 0, by: call + 3, k9: 1.5, what: `things that are ${nn > 4 ? 'very ' : ''}${NAT[k].n.toLowerCase()}`, pic: 'jar_' + k }); return; } const L = Object.keys(g.finds).filter(id => this.takes(id) && ITEMS[id].value >= 24 && ITEMS[id].value <= 500 && this.best(p, id)[0] > 0.8); if (!L.length) return; const id = r.pick(L), v = ITEMS[id].value, n = clamp(Math.round((420 + g.stage * 330) / v), 4, 36); this.F.orders.push({ k: g.day + p, p, id, n, got: 0, by: call + 3, k9: 1.5, what: ITEMS[id].name.toLowerCase(), pic: id }); }
  // Imports go in a chest if there is one with room, and on the floor by the bench if there is not.
  deliver(id, n) { const left = putAway(this.g, id, n, 0); if (left) this.g.give(id, left, 0, 'quiet'); }
  // Crates with a name chalked on them go down by themselves.
  boxes(now) { if (!now || !isCall(this.g.day)) return 0; let n = 0; for (const o of this.g.world.objs.values()) if (OBJ[o.id]?.dray && o.s) for (let i = 0; i < o.s.length; i++) if (o.s[i] && this.ports().includes(o.to || 'harrow')) n += this.load(o.s, i, o.to || 'harrow', true); return n; }
  update(dt) {
    const g = this.g, h = this.here(); this.y = clamp(this.y + (h ? -dt : dt) * 0.085); this.dock(this.y < 0.04);
    if (h && !this.in) { this.in = 1; g.sound('packet', X0, Z0, 1.2); if (!g.voy.away) g.ui?.strip?.('<span><i>The packet</i> The Patient Margaret is in. She goes again at seven.</span>', 'new', 5200); }
    if (!h && this.in) { this.in = 0; g.sound('packet', X0, Z0, 0.9); }
    if (h && g.hour > 18.2 && this.warned !== g.day && !this.F.bay.length && !g.voy.away) { this.warned = g.day; g.hint('The packet is getting up steam, and there is nothing of yours on her.', 'packet2'); }
  }
  // While she is alongside you cannot walk through her.
  dock(on) { if (on === !!this.was) return; const W = this.g.world, p = this.g.player; if (on) { this.was = CELLS.map(i => [W.solid[i], W.tall[i]]); for (const i of CELLS) { W.solid[i] = 1; W.tall[i] = 1; } if (p.z > 75.8 && p.z < 78.2 && p.x > 28.6 && p.x < 38.4) p.z = 78.5; } else { CELLS.forEach((i, k) => { W.solid[i] = this.was[k][0]; W.tall[i] = this.was[k][1]; }); this.was = null; } }
  // ---- how she looks ----
  draw(r, v, t, see) {
    const g = this.g; if (!this.open() || this.y >= 1 || !see(X0, Z0, 12)) return; const y = this.y, e = y * y * (3 - 2 * y), out = !this.in, x = X0 + (out ? -1 : 1) * e * 17, z = Z0 + e * 3.4, L = g.life.lift(X0, Z0, 1), fl = L.fl, mv = y > 0.03 ? 1 : 0, B = M.trs(x, L.y * 0.8 + 0.02, z, 0, L.rx * 0.5, L.rz * (fl > 0.5 ? 0.4 : 0.22)), at = (X, Y, Z, ry = 0, rx = 0, rz = 0, s = 1) => M.mul(B, M.trs(X, Y, Z, ry, rx, rz, s)), D = (m, k, q = B, tint = null, gl = 0) => r.draw(m, q, 226 + k, tint, 0, 0, gl);
    D('packet', 0); this.ph = (this.ph || 0) + mv * 0.05 * (out ? -1 : 1); for (const s of [1, -1]) D('packet_wheel', 1, at(0.15, 0.36, s * 0.86, 0, 0, this.ph)); D('packet_flag', 2, at(-3.55, 1.12, 0, 0.3 + sin(t * 2.2) * 0.35, 0, sin(t * 3.1) * 0.1)); D('packet_bunt', 2, at(2.2, 2.42, 0, 0.2 + sin(t * 1.9) * 0.3, 0, sin(t * 2.7) * 0.12));
    for (let i = -3; i <= 3; i++) r.blob(x + i * 1.1, z, 0.95, 0.9); const dusk = clamp((g.hour > 12 ? g.hour - 17.2 : 7.6 - g.hour) / 1.6); if (dusk > 0) for (const q of [-1.9, 0.4, 2.4]) v.lamp(x + q, z + 0.9, [1.0, 0.62, 0.28, 3.4], dusk * 0.8, 0.3); if (Math.random() < (mv ? 0.3 : 0.09)) v.puffs.push([x - 0.52, 3.05, z]); if (mv && fl > 0.4 && Math.random() < 0.5) g.fx.ring(x + rand(-0.6, 0.8), z + 0.9, 0xf4fcff, rand(0.7, 1.4), 0.6);
    if (!mv) { D('packet_plank', 3, M.trs(31.2, 0.08, 75.55)); for (let i = 0; i < Math.min(6, this.F.bay.length); i++) r.draw('cratestack', at(1.2 + (i % 3) * 0.52, 0.78 + (i > 2 ? 0.36 : 0), 0.1, i * 0.3, 0, 0, 0.42), 230, null, 0, 0); }
  }
  targetAt(mx, mz) { return this.y < 0.04 && mx > 29 && mx < 38 && mz > 74.9 && mz < 77.6 ? { kind: 'packet', x: clamp(mx, 29.5, 34), z: 75.4 } : null; }
}
