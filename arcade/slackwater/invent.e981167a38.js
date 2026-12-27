// The drawing office. Take a thing apart and you know how it went together, and that is worth something, once.
// What you learn buys you inventions: pressure in the pipes, machines too heavy to turn by hand, and ways of not being there.
// items.js calls inventions() last of all, so every older recipe keeps its number.
import { clamp } from 'slackwater/math.js';
import { add, room, count, take, can } from 'slackwater/bag.js';

export const NOTION = [
  { id: 'brass', n: 'How it turns', c: '#ffc860', w: 'Tools, toys and anything that burns or moves' },
  { id: 'salt', n: 'What the sea did to it', c: '#7ad8e8', w: 'Fish, finds and curiosities' },
  { id: 'leaf', n: 'How it grew', c: '#a4d870', w: 'Food, drink, remedies and crops' },
  { id: 'lamp', n: 'Why anyone wants it', c: '#ff9a9a', w: 'Lights, clothes, finery and furniture' },
];
// x is how far along, y is which bench it was drawn at. need: all of them first.
export const INV = {
  steam: { n: 'The Kettle Principle', x: 0, y: 1, c: [12, 0, 0, 0], need: [], plans: ['boiler'], pic: 'boiler', d: 'A boiler. It burns whatever is in a chest on its line, and every machine on the same tubes works up to twice as fast.' },
  holes: { n: 'Pigeonholes', x: 0, y: 2.6, c: [6, 0, 12, 0], need: [], plans: ['pigeonhole'], pic: 'pigeonhole', d: 'A chest that takes only what it is labelled for. The tubes look there first.' },
  sow: { n: 'A Hand That Plants', x: 0, y: 4.1, c: [6, 0, 26, 0], need: [], plans: ['sower'], pic: 'sower', d: 'A sowing arm. It remembers what each bed had in it, and puts it back.' },
  gun: { n: 'A Long Way to Point', x: 0, y: 5.4, c: [8, 10, 0, 0], need: [], plans: ['harpoon'], pic: 'i_harpoon', d: 'A harpoon gun, on a line, for under the water. There are bigger things down there than anything that comes to a rod.' },
  wind: { n: 'Something for Nothing', x: 1, y: 0, c: [16, 12, 0, 0], need: ['steam'], plans: ['windeng'], pic: 'windeng', d: 'A wind engine. Out of doors only. Pressure for no fuel at all, and a great deal of it in a storm.' },
  roll: { n: 'Flat Is a Shape', x: 1, y: 1.1, c: [28, 0, 0, 8], need: ['steam'], plans: ['rollmill'], pic: 'rollmill', d: 'A rolling mill. Sheet, wire and springs. It will not turn without pressure, and neither will anything else this heavy.' },
  quota: { n: 'Enough Is Enough', x: 1, y: 2.4, c: [18, 0, 0, 12], need: ['holes'], st: { quota: 1 }, pic: 'clockbench', d: 'Give a machine up to four standing orders, and tell it when to stop. It makes whatever you are shortest of.' },
  rubber: { n: 'Things That Give', x: 1, y: 3.6, c: [14, 0, 44, 0], need: ['sow'], plans: ['vulcan'], pic: 'vulcan', d: 'A vulcaniser, and the gum trees to feed it. Boots, bottles and a duck.' },
  tank: { n: 'A Small Sea, Indoors', x: 1, y: 4.6, c: [0, 12, 48, 0], need: ['sow'], plans: ['kelptank'], pic: 'kelptank', d: 'A growing tank. Put one of anything in it and it grows more, under a roof, whatever month it is.' },
  barb: { n: 'Barbs', x: 1, y: 5.7, c: [12, 20, 0, 0], need: ['gun'], st: { harpoon: 1 }, pic: 'i_harpoon', d: 'The harpoon hits half as hard again, and the line will take twice the argument.' },
  holder: { n: 'Saving It for Later', x: 2, y: 0, c: [30, 0, 0, 34], need: ['wind'], plans: ['gasholder'], pic: 'gasholder', d: 'A gasholder. It goes up as it fills. Enough for a night\'s work, if the wind drops.' },
  steel: { n: 'The Hot Argument', x: 2, y: 1.1, c: [44, 10, 0, 0], need: ['roll'], plans: ['blast'], pic: 'blast', d: 'A blast furnace. Steel, and brass and iron three at a time.' },
  clerk: { n: 'An Account in Town', x: 2, y: 2.2, c: [28, 0, 0, 54], need: ['quota'], plans: ['clerkdesk'], pic: 'clerkdesk', d: 'An ordering desk. Every morning it reads the standing orders on its line and buys whatever they are short of.' },
  pipe: { n: 'The Long Pipe', x: 2, y: 3.2, c: [36, 0, 40, 0], need: ['quota'], st: { pipe: 1 }, pic: 'tubeend', d: 'Tubes carry twice as often and stretch half as far again. Things arrive slightly startled.' },
  plate: { n: 'Only Skin Deep', x: 2, y: 4.2, c: [0, 18, 0, 84], need: ['rubber'], plans: ['plater'], pic: 'plater', d: 'A plating bath. Drowned coins go in, and gold comes out on whatever else you put in. Wear the boots.' },
  boat: { n: 'A Motor for a Boat', x: 2, y: 5.7, c: [40, 24, 0, 0], need: ['barb'], st: { motor: 1 }, pic: 'cutter', d: 'For when there is somewhere to go. Half the time at sea, and twice the hold.' },
  spark: { n: 'Lightning, by Appointment', x: 3, y: 0.3, c: [28, 20, 0, 50], need: ['holder'], st: { eve: 0.3 }, plans: ['bulbs'], pic: 'i_bulb', d: 'Electric light. A third more people after dark, and the bulbs themselves to sell.' },
  assemble: { n: 'The Assembly Engine', x: 3, y: 1.6, c: [84, 0, 0, 84], need: ['steel', 'clerk'], plans: ['assembler'], pic: 'assembler', d: 'Six arms and no conversation. Bicycles, typewriters, gramophones: things with more parts than a person has patience.' },
  shock: { n: 'The Loud Harpoon', x: 3, y: 5, c: [30, 36, 0, 40], need: ['barb', 'plate'], st: { harpoon: 1, shock: 1 }, pic: 'i_harpoon', d: 'There is a storm in the tip. What it hits stops arguing for a moment, and so does whatever is next to it.' },
  rift: { n: 'The Rift Main', x: 4, y: 0.3, c: [40, 44, 0, 100], need: ['spark'], plans: ['riftmain'], pic: 'riftmain', d: 'It does not run on anything. Full pressure for every machine on your land, with or without a tube.' },
  great: { n: 'The Great Engine', x: 4, y: 1.8, c: [100, 20, 100, 150], need: ['assemble', 'spark'], st: { rung: 1 }, pic: 'riftengine', d: 'Every machine you own can be improved once more. After this there is nothing left to improve but you.' },
  town: { n: 'A Small Town, Complete', x: 4, y: 3.4, c: [40, 0, 100, 140], need: ['assemble', 'plate'], plans: ['smalltown'], pic: 'i_smalltown', d: 'Slackwater, on a board, with the lights on. If you look in the window of the shop there is somebody looking out.' },
};
export const INVORDER = Object.keys(INV);
// Which invention a plan comes from, if it is one you have to have the idea for yourself.
export const drawnBy = plan => { const N = Object.values(INV).find(n => n.plans?.includes(plan)); return N ? `Nobody has drawn this. You could, at a drawing board: "${N.n}".` : null; };
const KIND = { tool: 0, toy: 0, fuel: 0, curio: 1, food: 2, drink: 2, remedy: 2, light: 3, luxury: 3, cloth: 3 }, ODD = { scrapbrass: 0, scrapiron: 0, stone: 0, clay: 0, lime: 0, cotton: 3, sailcotton: 3, sheet: 0, wire: 0, steel: 0, spring: 0, rubber: 0 };
// What one of these has to teach you: four numbers, or nothing at all.
export function lesson(it, q, CROPS, MACH) {
  if (!it || it.seed || it.floor || it.part || it.gad || it.tube || it.gun || it.id === 'bedframe' || /^blend|^letter$/.test(it.id)) return null; const p = Math.max(1, Math.round(0.9 * Math.pow(Math.max(3, it.value || 40), 0.42) * (1 + (q || 0) * 0.5))), o = [0, 0, 0, 0];
  const ks = it.furniture ? [MACH[it.obj] ? 0 : 3] : it.fish || it.big ? [1] : it.tags.length ? it.tags.slice(0, 2).map(t => KIND[t]) : [ODD[it.id] ?? (CROPS[it.id] || /^(b_|tea|cof)/.test(it.id) ? 2 : 1)]; ks.forEach((k, i) => { o[k] += ks.length > 1 ? (i ? Math.floor(p / 2) : Math.ceil(p / 2)) : p; }); return o;
}
export const newInv = () => ({ pts: [0, 0, 0, 0], seen: {}, got: {} });
export const inventStats = (V, s) => { for (const id in V?.got || {}) for (const k in INV[id]?.st || {}) s[k] = (s[k] || 0) + INV[id].st[k]; };

// ---- pressure ----
export const BURN = { driftwood: 30, timber: 45, resin: 50, seacoal: 90, oil: 240 }, BOIL = [6, 10, 16, 24], WINDY = { clear: 2.2, grey: 3, rain: 4.5, fog: 0.6, snow: 2.4, storm: 12 }, HOLD = { boil: 120, wind: 60, hold: 900 }, HEAVY = 3;
export const capOf = (d, o) => (HOLD[d.passive] || 0) * (1 + (o.lv || 0) * 0.5);
export const AMOUNT = [10, 20, 40, 80], STOPS = [0, 5, 10, 20, 40, 80];

export function inventions({ I, P, M, R, C, PLANS, ITEMS, CROPS }) {
  // ---- things on the way to being things ----
  C('gum', 'Gum trees', 22, '', 5, 'sweet', 90, 'Cut it and it bleeds white, and then it bounces.', { bush: 1, again: 2, n: [2, 4], tall: 1 }); R('seedpress', ['s_gum', 2], { gum: 6 }, 60);
  I('sheet', 'Brass sheet', 30, '', 'It wobbles, and makes a noise like weather.'); I('wire', 'Copper wire', 20, '', 'As long as you like. It has opinions about corners.'); I('steel', 'Steel', 130, '', 'Iron that has been through something.'); I('spring', 'Coiled spring', 55, '', 'Do not put it in your pocket.'); I('rubber', 'Rubber', 48, '', 'It gives. It also takes back.');
  // ---- what comes of them ----
  I('duck', 'Rubber duck', 92, 'toy', 'The only one in the harbour that has never been cold.'); I('wellies', 'Wellingtons', 174, 'cloth tool', 'Keep the sea in, as well as out.'); I('hotbottle', 'Hot-water bottle', 118, 'remedy', 'Like a small friend with no bones.'); I('mackintosh', 'Mackintosh', 430, 'cloth luxury', 'It creaks when you lie.'); I('umbrella', 'Umbrella', 262, 'cloth tool', 'Opens indoors. Everybody has stopped worrying about it.');
  I('bulb', 'Glow bulb', 112, 'light', 'There is a very small argument going on in there.'); I('festoon', 'Festoon lights', 640, 'light luxury', 'Somebody will want to dance, and it may be you.'); I('jackbox', 'Jack-in-the-box', 198, 'toy', 'He knows when.');
  I('camera', 'Box camera', 580, 'tool curio', 'The pictures are of what was there a moment before.'); I('typewriter', 'Typewriter', 900, 'tool', 'There is a key for the tide.'); I('gramophone', 'Horn gramophone', 940, 'luxury toy', 'Put your head in the horn and somebody at the other end says "Hello?"'); I('bicycle', 'Bicycle', 1010, 'tool toy', 'Stands up only as long as you do not think about it.'); I('songbird', 'Brass songbird', 860, 'toy luxury', 'It sings what it heard yesterday.'); I('safe', 'A safe', 1280, 'tool', 'There is something in it already. Nobody has the number.'); I('tinbath', 'Hip bath', 620, 'remedy luxury', 'One hip at a time.'); I('wireless', 'Wireless set', 1540, 'curio luxury', 'It picks up the Perdita. They are still discussing forks.');
  I('smalltown', 'A small town', 3800, 'toy luxury', 'Slackwater, on a board. The lights are on. One of them is yours.');
  I('locket', 'Gilt locket', 300, 'luxury cloth', 'It opens, but not for you.'); I('giltframe', 'Portrait, gilt', 370, 'luxury curio', 'It has not improved the expression.'); I('trophy', 'Cup, for Attendance', 430, 'curio luxury', 'Everybody who comes to look at it has won it.'); I('giltduck', 'Golden duck', 460, 'toy luxury', 'It will not float. It feels it should not have to.'); I('service', 'Silver service', 660, 'luxury tool', 'Forty pieces. You will only ever use the small spoon.'); I('crown', 'A crown', 1380, 'luxury', 'It fits. That is the worrying part.');
  // ---- the board ----
  P('draft', 'Drawing board', 60, 'Take a thing apart on it, and learn how it went together. You do not get the thing back.', { draft: 1, r: 0.42 }); R('bench', 'draft', { plank: 5, cork: 2 }, 0);
  P('pigeonhole', 'Pigeonhole chest', 90, 'Holds 24 kinds of thing, but only the ones on its four labels. Tubes look here first.', { store: 24, labels: 4 });
  // ---- the machines ----
  M('boiler', 'Boiler', 420, 'It burns, it hisses, and everything on its tubes hurries up.', { passive: 'boil', light: [1.1, 0.46, 0.14, 3], smoke: [0.2, 1.5, -0.1] }); M('windeng', 'Wind engine', 380, 'Stands in the garden and does all the work, and tells everyone.', { passive: 'wind' }); M('gasholder', 'Gasholder', 520, 'A bell in a tank. The higher it is, the longer your night shift.', { passive: 'hold' }); M('riftmain', 'Rift main', 2600, 'It is plugged into something. You did not plug it in.', { passive: 'rift', light: [0.3, 0.9, 1.0, 4.5] });
  M('sower', 'Sowing arm', 260, 'Puts back whatever was there before, from any chest close by.', { passive: 'sow' }); M('kelptank', 'Growing tank', 480, 'Glass, brine and patience.', { passive: 'tank', light: [0.2, 0.7, 0.5, 2.6] }); M('clerkdesk', 'Ordering desk', 560, 'It has beautiful handwriting and your purse.', { passive: 'clerk' });
  M('rollmill', 'Rolling mill', 640, 'Two rollers, very close together. Mind your cuffs.', { heavy: 1 }); M('blast', 'Blast furnace', 900, 'You can hear it thinking from the square.', { heavy: 1, light: [1.4, 0.55, 0.16, 5], smoke: [0, 1.9, -0.1] }); M('vulcan', 'Vulcaniser', 620, 'Smells of a wet dog in a hot church.', { heavy: 1, smoke: [-0.2, 1.1, 0] }); M('plater', 'Plating bath', 860, 'It makes no difference to what is underneath. It makes every difference to the price.', { heavy: 1, light: [0.9, 0.7, 0.2, 2.6] }); M('assembler', 'Assembly engine', 2200, 'Six arms. It has never once dropped anything, and it would like you to know that.', { heavy: 1, light: [0.4, 0.7, 0.9, 2.4] });
  Object.assign(PLANS, { boiler: 'Boiler', windeng: 'Wind engine', gasholder: 'Gasholder', riftmain: 'Rift main', pigeonhole: 'Pigeonhole chest', sower: 'Sowing arm', kelptank: 'Growing tank', clerkdesk: 'Ordering desk', rollmill: 'Rolling mill', blast: 'Blast furnace', vulcan: 'Vulcaniser', plater: 'Plating bath', assembler: 'Assembly engine', bulbs: 'Glow bulbs', smalltown: 'A small town', harpoon: 'Harpoon gun' });
  for (const id of ['boiler', 'windeng', 'gasholder', 'riftmain', 'rollmill', 'vulcan', 'plater', 'sower', 'kelptank', 'clerkdesk', 'assembler']) ITEMS[id].mesh = 'k_' + id;
  const build = (id, ins) => R('bench', id, ins, 0, { plan: id });
  build('pigeonhole', { plank: 10, paper: 1 }); build('boiler', { iron: 6, brass: 5, stone: 10 }); build('windeng', { plank: 14, iron: 4, sailcloth: 2 }); build('gasholder', { iron: 12, brass: 6, oil: 2 }); build('riftmain', { steel: 4, sheet: 6, riftglass: 8 }); build('sower', { iron: 5, plank: 4, clockwork: 1 }); build('kelptank', { glass: 8, iron: 3, sand: 6 }); build('clerkdesk', { plank: 10, clockwork: 3, paper: 6, ink: 2 }); build('rollmill', { iron: 10, stone: 6, clockwork: 1 }); build('blast', { stone: 30, iron: 8, clay: 10 }); build('vulcan', { iron: 8, brass: 4 }); build('plater', { glass: 6, brass: 6, salt: 6 }); build('assembler', { steel: 6, sheet: 6, clockwork: 6 });
  R('rollmill', ['sheet', 2], { brass: 1 }, 30); R('rollmill', ['wire', 3], { brass: 1 }, 26); R('rollmill', ['spring', 3], { steel: 1 }, 40);
  R('blast', 'steel', { iron: 2, seacoal: 3 }, 80); R('blast', ['brass', 3], { scrapbrass: 8, seacoal: 2 }, 60); R('blast', ['iron', 3], { scrapiron: 8, seacoal: 2 }, 56);
  R('vulcan', ['rubber', 2], { gum: 3, resin: 1 }, 50); R('vulcan', 'duck', { rubber: 1 }, 34); R('vulcan', 'hotbottle', { rubber: 1, cork: 1 }, 40); R('vulcan', 'wellies', { rubber: 2 }, 56);
  R('tailor', 'mackintosh', { rubber: 2, cotton: 2 }, 120); R('lathe', 'jackbox', { spring: 1, plank: 1, buttons: 1 }, 50); R('glasser', 'bulb', { glass: 1, wire: 2 }, 40, { plan: 'bulbs' }); R('glasser', 'festoon', { bulb: 4, wire: 3 }, 80, { plan: 'bulbs' });
  R('assembler', 'umbrella', { wire: 3, sailcloth: 2 }, 70); R('assembler', 'camera', { sheet: 2, glass: 2, clockwork: 1 }, 120); R('assembler', 'tinbath', { sheet: 6, rubber: 1 }, 120); R('assembler', 'songbird', { sheet: 1, clockwork: 2, spring: 1, eye: 1 }, 150); R('assembler', 'typewriter', { steel: 1, spring: 3, clockwork: 1, ink: 1 }, 160); R('assembler', 'gramophone', { sheet: 3, clockwork: 2, plank: 3 }, 170); R('assembler', 'bicycle', { steel: 2, rubber: 2, wire: 2 }, 180); R('assembler', 'safe', { steel: 4, clockwork: 1 }, 200); R('assembler', 'wireless', { wire: 4, glass: 2, stormjar: 1, plank: 2 }, 220); R('assembler', 'smalltown', { clock: 1, toyboat: 3, bulb: 6, sheet: 2, plank: 6 }, 420, { plan: 'smalltown' });
  R('plater', 'locket', { coin: 3, glass: 1, wire: 1 }, 70); R('plater', 'giltframe', { portrait: 1, coin: 4 }, 80); R('plater', 'trophy', { coin: 6, sheet: 1 }, 80); R('plater', 'giltduck', { duck: 1, coin: 6 }, 80); R('plater', 'service', { cutlery: 1, spoons: 3 }, 90); R('plater', 'crown', { coin: 10, gem1: 1, sheet: 2 }, 200);
}
// What the ordering desk can get in town, and what the town wants for it. It pays a tenth over, for the boy.
export const accounts = (SELLS, stage) => { const o = {}; for (const w in SELLS) for (const [id, p, s] of SELLS[w].goods || []) if ((s || 0) <= stage) o[id] = Math.min(o[id] ?? 1e9, Math.ceil(p * 1.1)); return o; };

// ---- the rules: notions, pressure, labels, orders ----
export function extendInvent(Game, Works, D) {
  const { ITEMS, OBJ, MACH, RECIPES, CROPS, SELLS, xz, MW, SPEED, has } = D, was = { tick: Works.prototype.tick, passive: Works.prototype.passive, cropDone: Game.prototype.cropDone, made: Game.prototype.made };
  Object.assign(Game.prototype, {
    lesson(id, q = 0) { return lesson(ITEMS[id], q, CROPS, MACH); },
    // Take one apart. The first of anything is the only one that teaches you.
    apart(id, q = 0) { const V = this.inv9, L = this.lesson(id, q); if (!L || V.seen[id]) return null; let b = null; for (const s of this.reachable()) { const i = s.findIndex(e => e && e.id === id && (e.q || 0) === q); if (i >= 0) { b = [s, i]; break; } } if (!b) return null; if (--b[0][b[1]].n <= 0) b[0][b[1]] = null; V.seen[id] = this.day; L.forEach((n, i) => V.pts[i] += n); this.count('apart'); this.xp('maker', 2 + L.reduce((a, c) => a + c, 0) * 0.5); this.ui?.dirty(); return L; },
    reachable() { const p = this.player; return this.works.bags(Math.floor(p.x), Math.floor(p.z)); },
    canInvent(id) { const N = INV[id], V = this.inv9; return !V.got[id] && N.need.every(k => V.got[k]) && N.c.every((c, i) => V.pts[i] >= c); },
    invent(id) { const N = INV[id], V = this.inv9; if (!this.canInvent(id)) return false; N.c.forEach((c, i) => V.pts[i] -= c); V.got[id] = this.day; for (const p of N.plans || []) this.plans.add(p); this.count('invented'); this.refresh(); this.works.nets = null; this.xp('maker', 20 + N.x * 30); this.ui?.dirty(); return true; },
    // A fortnight of what the machines have done, for the ledger.
    made(r, o, x, z, live) { if (o) { const F = this.figs ||= { t: {}, h: [] }; F.t[r.out] = (F.t[r.out] || 0) + r.n; } return was.made.call(this, r, o, x, z, live); },
    figure() { const F = this.figs ||= { t: {}, h: [] }; let v = 0, n = 0; for (const id in F.t) { v += (ITEMS[id].value || 0) * F.t[id]; n += F.t[id]; } F.h.push({ d: this.day, v, n, t: F.t }); if (F.h.length > 14) F.h.shift(); F.t = {}; },
    cropDone(x, z, o) { (this.beds9 ||= {})[z * MW + x] = o.c; return was.cropDone.call(this, x, z, o); },
    // The desk opens before you do.
    ordering(note) {
      const W = this.works, P = accounts(SELLS, this.stage); let spent = 0, kinds = 0, short = 0; for (const [i, o] of this.world.objs) { if (o.id !== 'clerkdesk' || o.off) continue; const net = W.netOf(i); if (!net) continue; const at = net.map(k => this.world.objs.get(k)).filter(Boolean), chests = at.filter(e => e.s), want = {}, to = AMOUNT[o.amt || 0] * (1 + (o.lv || 0) * 0.5);
        for (const m of at) if (MACH[m.id]) for (const e of W.orders(m)) for (const k in RECIPES[e.i]?.in || {}) if (P[k]) want[k] = Math.max(want[k] || 0, to); if (at.some(m => m.id === 'boiler') && P.seacoal) want.seacoal = Math.max(want.seacoal || 0, to);
        for (const k in want) { let n = Math.ceil(want[k] - count(chests.map(c => c.s), k)); if (n <= 0) continue; const purse = Math.max(0, this.coin - 200), m = Math.min(n, Math.floor(purse / P[k])); if (m < n) short = 1; if (m <= 0) continue; let left = m; for (const c of [...chests].sort((a, b) => (W.takes(b, k) > 1) - (W.takes(a, k) > 1))) if (left && W.takes(c, k)) left = add(c.s, k, left, 0); const got = m - left; if (!got) continue; this.coin -= got * P[k]; spent += got * P[k]; kinds++; } }
      if (spent) { this.shop.day.spent += spent; note(`The ordering desk has been to town. ${kinds === 1 ? 'One thing' : `${kinds} things`}, ${spent.toLocaleString('en-GB')}.${short ? ' It would have bought more, but it has seen your purse.' : ''}`, 'paper'); this.count('ordered9'); }
    },
  });
  Object.assign(Works.prototype, {
    // Standing orders. One, the old way; or up to four, each with a number to stop at.
    orders(o) { return o.ord?.length ? o.ord : o.auto !== undefined ? [{ i: o.auto, cap: 0 }] : []; },
    setOrder(o, i, cap = 0) { const g = this.g; if (!g.st.quota) { o.auto = i; o.ord = null; return; } o.ord ||= o.auto !== undefined ? [{ i: o.auto, cap: 0 }] : []; const k = o.ord.findIndex(e => e.i === i); if (k >= 0) o.ord.splice(k, 1); else if (o.ord.length < 4) o.ord.push({ i, cap }); else return false; o.auto = o.ord[0]?.i; return true; },
    stop(o, k) { const e = o.ord?.[k]; if (e) e.cap = STOPS[(STOPS.indexOf(e.cap) + 1) % STOPS.length]; },
    // Of everything it has been told to make, the one you are shortest of that it can make now.
    next(o, bags) { let best = null, bs = 9; for (const e of this.orders(o)) { const r = RECIPES[e.i]; if (!r || !can(bags, r.in)) continue; const n = e.cap ? count(bags, r.out) + (o.q || []).filter(q => RECIPES[q].out === r.out).length * r.n + (o.out || []).reduce((s, t) => s + (t.id === r.out ? t.n : 0), 0) : 0, k = e.cap ? n / e.cap : 0.999; if (k < 1 && k < bs) { bs = k; best = r; } } return best; },
    // Whether a chest will have a thing: 0 no, 1 yes, 2 it was made for it.
    takes(o, id) { if (!OBJ[o.id]?.labels) return 1; return o.lab?.includes(id) ? 2 : 0; },
    // ---- pressure. Every line of tubes is one boiler room: what is made is shared, and what is spare is kept ----
    press(min) {
      const g = this.g, W = g.world.objs, M = this.mains = []; let rift = 0; for (const [i, o] of W) { if (o.id === 'riftmain') rift = Math.max(rift, 1 + (o.lv || 0) * 0.15); else if (MACH[o.id]) o._st = o._on = 0; } this.rift = rift;
      if (rift) { for (const o of W.values()) if (MACH[o.id]) { o._st = 0.95 * rift; o._pr = o._on = 1; } return; }
      for (const net of this.graph()) {
        const at = net.map(i => [i, W.get(i)]).filter(e => e[1] && MACH[e[1].id]), src = at.filter(([, o]) => HOLD[MACH[o.id].passive]); if (!src.length) continue; let cap = 0, have = 0, gen = 0, need = 0; for (const [, o] of src) { cap += capOf(MACH[o.id], o); have += o.st || 0; }
        for (const [, o] of at) if (!MACH[o.id].passive && o.q?.length && this.outRoom(o)) need += MACH[o.id].heavy ? HEAVY : 1;
        for (const [i, o] of src) { const k = MACH[o.id].passive; if (k === 'wind') { const [x, z] = xz(i); o._go = g.world.roofed(x, z) ? 0 : WINDY[g.weather] ?? 2; gen += o._go * (1 + (o.lv || 0) * 0.6) * (1 + has(o, 'speed')) * min; } }
        // the fires make up whatever the wind did not, and are banked when there is nothing to do
        let want = clamp(cap - have + need * min - gen, 0, 1e9); for (const [, o] of src) if (MACH[o.id].passive === 'boil') { const out = BOIL[o.lv || 0] * (1 + has(o, 'speed')) * min, k = Math.min(1, want / out); o._go = 0; if (k < 0.02) continue; const m = min * k * (has(o, 'save') ? 0.8 : 1), made = out * k * this.burn(o, m, at, net) / m; o._go = made / min; gen += made; want -= made; }
        const pool = have + gen - need * min, p = cap ? clamp(pool / cap) : 0, k = need ? Math.min(1, (have + gen) / (need * min)) : have + gen > 0.5 ? 1 : 0; for (const [, o] of src) { o.st = p * capOf(MACH[o.id], o); o._pr = p; }
        // not enough to go round: everything slows down together, and the heavy ones slow down most
        for (const [, o] of at) { o._pr = p; o._on = k > 0.05 ? 1 : 0; o._st = k >= 1 ? 0.4 + 0.5 * p : MACH[o.id].heavy ? Math.max(-0.9, k - 1) : 0.4 * k; } M.push({ net, p, cap, need, k, gen: gen / min, src: src.length });
      }
    },
    // Minutes of fire. Takes fuel from chests on the line, cheapest first. Oil only if you put it in yourself.
    burn(o, min, at, net) { let did = 0, guard = 0; while (did < min - 1e-6 && guard++ < 60) { if (!(o.fu > 0)) { let got = null; for (const id of ['driftwood', 'timber', 'resin', 'seacoal']) { for (const i of net) { const c = this.g.world.objs.get(i); if (Array.isArray(c?.s) && take([c.s], id, 1)) { got = id; break; } } if (got) break; } if (!got) break; o.fu = BURN[got]; o.fl = got; } const k = Math.min(o.fu, min - did); o.fu -= k; did += k; } return did; },
    stoke(o, s) { const m = BURN[s.id]; if (!m || (o.fu || 0) > 900) return 0; const n = Math.min(s.n, Math.max(1, Math.ceil((960 - (o.fu || 0)) / m))); s.n -= n; o.fu = (o.fu || 0) + n * m; o.fl = s.id; return n; },
    tick(min, live) { this.press(min); return was.tick.call(this, min, live); },
    // Why a machine is standing still, in as few words as will do.
    why(o, x, z) {
      const d = MACH[o.id]; if (d.passive || o.id === 'broodlamp') return null; if (o.out?.length && !this.outRoom(o)) return 'Full up'; if (o.q?.length) return d.heavy && !o._on ? 'No pressure' : null; const L = this.orders(o); if (!L.length) return 'Nothing to do'; const net = this.netOf(z * MW + x), bags = (net || []).map(i => this.g.world.objs.get(i)).filter(c => c?.s).map(c => c.s); if (!bags.length) return 'No chest on its line'; let miss = null, done = 0; for (const e of L) { const r = RECIPES[e.i]; if (e.cap && count(bags, r.out) >= e.cap) { done++; continue; } for (const k in r.in) if (count(bags, k) < r.in[k]) { miss ||= k; } } return miss ? 'Waiting for ' + (ITEMS[miss]?.name || { fish: 'fish', crop: 'any crop', anytea: 'tea', anycof: 'coffee' }[miss] || miss).toLowerCase() : done === L.length ? 'It has made enough' : null;
    },
    passive(o, kind, min, x, z) {
      const g = this.g, W = g.world, sp = SPEED[o.lv || 0] * (1 + has(o, 'speed'));
      if (['boil', 'wind', 'hold', 'rift', 'clerk'].includes(kind)) return;
      if (kind === 'sow') { o.p = Math.min(1, (o.p || 0) + min / 10 * sp); if (o.p < 1) return; const R = 3 + (o.lv || 0), bags = this.bags(x, z, false); for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const X = x + dx, Z = z + dz; if (!g.bed(X, Z) || W.obj(X, Z)) continue; const mem = g.beds9?.[Z * MW + X]; let sd = mem && count(bags, 's_' + mem) ? 's_' + mem : null; if (!sd && !mem) for (const b of bags) { const s = b.find(e => e && ITEMS[e.id].seed); if (s) { sd = s.id; break; } } if (!sd || !take(bags, sd, 1)) continue; const c = ITEMS[sd].seed; W.setObj(X, Z, { id: 'crop', c, g: 0, lk: 0, nt: 0, dry: 1 }); g.count('planted'); g.count('sown9'); o.p = 0; o.at = [dx, dz, g.time]; g.view?.shake(X, Z, g.time); g.fx.dust(X + 0.5, Z + 0.5, 0x8f5a52, 3); return; } return; }
      if (kind === 'tank') { this.chute(o, x, z, true); if (!o.tk || !this.outRoom(o)) return; const c = CROPS[o.tk]; o.p = (o.p || 0) + min / 1440 / (c.days * 0.7) * sp; while (o.p >= 1) { o.p--; this.put(o, o.tk, Math.max(1, Math.round((c.n[0] + c.n[1]))), this.quality(o)); } return; }
      return was.passive.call(this, o, kind, min, x, z);
    },
  });
}
