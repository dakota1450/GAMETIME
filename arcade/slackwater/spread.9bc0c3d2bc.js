// What turns up when. Sixteen pages is a long book, so everything that anybody sells, wants or needs is dealt out along it, a handful at a time.
// The tables in the other files say which chapter a thing belongs to (0 to 5); this says which page of the chapter. Nothing arrives before it can be made.
import { SELLS, BUILD } from 'slackwater/folk.js';
import { ITEMS, OBJ, MACH, RECIPES } from 'slackwater/items.js';
import { ORDERPOOL, PROJECTS } from 'slackwater/story.js';
import { KINDS } from 'slackwater/shop.js';
import { REGS } from 'slackwater/regulars.js';
import { PEOPLE } from 'slackwater/crew.js';
import { PORTS, BERTHC } from 'slackwater/freight.js';
import { JOBS, BRANCH } from 'slackwater/tradedata.js';
import { GREAT } from 'slackwater/greatworks.js';
import { IMPROVE } from 'slackwater/decor.js';
const by = o => { const r = {}; for (const k in o) for (const id of o[k].split(' ')) r[id] = +k; return r; };
export const PLANAT = by({
  0: 'table fittings smoker kiln', 0.25: 'loom compost stove henboat', 0.5: 'loft crucible st_salt press', 0.75: 'skep stormlamp oven candler potwheel',
  1: 'lathe kettle parts1 cloche glasscase sweetpan', 1.3: 'coffee crabmill comforts gadgets1 gardenstove broodlamp', 1.6: 'tube cafe icehouse sprinkler churn st_parlour seedpress blending',
  2: 'glasser dyevat gemwheel mashtun bindery st_glass seedcab', 2.3: 'tailor goatpen basketpress packer finery still rostrum', 2.6: 'clockbench cheesecave parts2 st_cabinet stamper',
  3: 'coaxer caskrack conche printer steam', 3.3: 'gadgets2 squibbench organ2 st_deep copier', 3.6: 'horncut porter tidewheel easel', 4: 'riftengine preparator', 4.3: 'picker', 4.6: 'sunlamp',
});
const SEEDAT = by({ 0: 'samphire barley seakale', 0.25: 'pearlonion mint', 0.5: 'tealeaf tideberry', 0.75: 'icecabbage daisy', 1: 'hops beet sailcotton', 1.3: 'cofshore bottlebean ember', 1.6: 'gourd inkwort teafog', 2: 'cofheath rose buoygourd quayvine', 2.3: 'saltapple cellarcap gum', 2.6: 'glarebloom stillbell eelvine', 3: 'teasalt cacao', 3.3: 'krakenroot' });
const GOODAT = by({ 1: 'grog', 1.3: 'honey oldcam', 1.6: 'pearl armchair', 2: 'chart', 2.3: 'clockwork' });
const FROM = { sailor: 0.5, pilgrim: 1, gentry: 2, collector: 2.6, sexton: 1, vane: 1.3, ash: 1.3, mossop: 1.6, lisle: 2, oke: 2.3, dame: 2.6, long: 3 }, CREWAT = { dorrit: 1, tolliver: 1, gudrun: 1.3, hesper: 1.6, cassius: 2, fells: 2.3, nance: 2.3, eel: 2.6, ines: 2.6, hush: 3, pim: 3.3, mabel: 4 };
const PORTAT = { harrow: 2, osk: 2.3, tarry: 3, vell: 3.3, nohow: 4 }, GREATAT = { organ: 2, round: 2.6, engine: 3.3, whale: 4 }, PROJAT = { pier: 0.5, bell: 1, market: 1.6, light: 2.6 };
const JOBAT = { school: 1, hat: 1, row: 1.3, quay: 1.6, coats: 2, train: 2, wedding: 2.3, lifeboat: 2.3, choir: 2.6, museum: 2.6, orchestra: 3, lens: 3.3, observatory: 3.6, queen: 4, fleet: 4.3 };
// The takings go up a good deal faster than the prices were first written down for, so whatever is sold further along costs more.
const DEAR = [[0.75, 1], [1, 1.3], [1.3, 1.8], [1.6, 2.6], [2, 4.5], [2.6, 7], [3, 8], [4, 10], [5, 12]], nice = n => { const p = 10 ** Math.max(1, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; };
export const dear = st => { if (st <= DEAR[0][0]) return 1; for (let i = 1; i < DEAR.length; i++) if (st <= DEAR[i][0]) { const [a, x] = DEAR[i - 1], [b, y] = DEAR[i]; return x + (y - x) * (st - a) / (b - a); } return 12; };
let done = false;
// How far along you have to be before you could get hold of one, by buying it or by making it. What the sea or the woods leave lying about is free.
const free = new Set(); for (const id in OBJ) { const d = OBJ[id]; if (d.pick) free.add(id.replace(/^p_/, '')); for (const e of d.drops || []) free.add(e[0]); }
export function earliest() {
  const planAt = {}, sold = {}, E = {}; for (const w in SELLS) { for (const [id, , st] of SELLS[w].plans || []) planAt[id] = Math.min(planAt[id] ?? 9, st || 0); for (const [id, , st] of SELLS[w].goods || []) sold[id] = Math.min(sold[id] ?? 9, st || 0); }
  for (const id of free) E[id] = 0; for (const id in sold) E[id] = Math.min(E[id] ?? 9, sold[id]); const kinds = {}; for (const id in ITEMS) for (const t of ITEMS[id].tags || []) (kinds[t] ||= []).push(id);
  for (let pass = 0, moved = true; moved && pass < 30; pass++) { moved = false; for (const r of RECIPES) { let t = r.plan ? planAt[r.plan] ?? 0 : 0; if (MACH[r.at]) t = Math.max(t, E['@' + r.at] ?? E[r.at] ?? 0); for (const k in r.in) t = Math.max(t, E[k] ?? 0); const k = MACH[r.out] ? '@' + r.out : r.out; if (E[k] === undefined || t < E[k] - 1e-9) { if (E[k] !== undefined || !MACH[r.out]) { E[k] = Math.min(E[k] ?? 9, t); } else E[k] = t; moved = true; } } }
  return E;
}
export function spread() {
  if (done) return; done = true; const set = (L, A, i) => { for (const e of L || []) if (A[e[0]] !== undefined) e[i] = A[e[0]]; };
  for (const w in SELLS) { set(SELLS[w].plans, PLANAT, 2); set(SELLS[w].seeds, SEEDAT, 1); set(SELLS[w].goods, GOODAT, 2); }
  for (const k in FROM) { if (KINDS[k]) KINDS[k].from = FROM[k]; if (REGS[k]) REGS[k].from = FROM[k]; } for (const k in CREWAT) if (PEOPLE[k]) PEOPLE[k].st = CREWAT[k]; for (const k in PORTAT) PORTS[k].stage = PORTAT[k]; for (const k in GREATAT) GREAT[k].stage = GREATAT[k]; for (const p of PROJECTS) p.stage = PROJAT[p.id] ?? p.stage;
  for (const w in SELLS) for (const p of SELLS[w].plans || []) p[1] = nice(p[1] * dear(p[2] || 0)); const up = (c, m) => { if (c?.coin) c.coin = nice(c.coin * m); };
  for (const p of PROJECTS) up(p.cost, dear(p.stage)); for (const k in GREAT) up(GREAT[k].cost, dear(GREAT[k].stage) * 0.7); for (const k in BUILD) up(BUILD[k].cost[2], 1.6); BRANCH.cost = nice(BRANCH.cost * 3); for (const k in BRANCH.ups) for (const c of BRANCH.ups[k].cost) up(c, 3); BERTHC.forEach((c, i) => up(c, [2, 3, 4][i] || 4)); for (const k in IMPROVE) IMPROVE[k].cost.forEach((c, i) => up(c, [1, 1.2, 2.5][i] || 2.5));
  const E = earliest(), at = id => E[id] ?? 0; for (const j of JOBS) j.stage = Math.max(JOBAT[j.id] ?? j.stage, ...Object.keys(j.parts || {}).map(at));
  // The board asks for the plain things first. Within a chapter, the dearer a thing is the later in it anybody thinks of it.
  const step = [[0, 0.25, 0.5, 0.75], [1, 1.3, 1.6], [2, 2.3, 2.6], [3, 3.3, 3.6], [4, 4.3, 4.6]]; for (let s = 0; s < 5; s++) { const L = ORDERPOOL.filter(o => (o[2] || 0) === s).sort((a, b) => ITEMS[a[0]].value - ITEMS[b[0]].value); L.forEach((o, i) => { o[3] = step[s][Math.floor(i / L.length * step[s].length)]; }); } for (const o of ORDERPOOL) { o[2] = Math.max(o[3], at(o[0])); o.length = 3; }
}
// What a page brings with it, in words, for when it is turned.
export function brings(was, now, FOLK) {
  const L = [], fresh = st => (st || 0) > was + 1e-9 && (st || 0) <= now + 1e-9, list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0], low = s => s[0].toLowerCase() + s.slice(1);
  for (const w in SELLS) { const P = (SELLS[w].plans || []).filter(p => fresh(p[2])).map(p => { const r = RECIPES.find(r => r.plan === p[0]); return MACH[p[0]] ? low((ITEMS[p[0]] || OBJ[p[0]]).name) : r ? low(ITEMS[r.out].name) : null; }).filter(Boolean); if (P.length) L.push(`New drawings from ${FOLK[w].name}: ${list([...new Set(P)].slice(0, 5))}.`); }
  const S = SELLS.sorrel.seeds.filter(s => fresh(s[1])).map(s => low(ITEMS['s_' + s[0]]?.name || s[0]).replace(/ seeds?$/, '')); if (S.length) L.push(`New seed from Old Sorrel: ${list(S)}.`);
  for (const p of PROJECTS) if (fresh(p.stage)) L.push(`The town would like somebody to ${low(p.name)}.`); for (const k in GREAT) if (fresh(GREAT[k].stage)) L.push(`${GREAT[k].n} is talked about in the Bell.`); return L;
}
