// What the shop looks like, and what that is worth. Lamps, styles, papers, the front, and the improvements you buy from the till.
import { ITEMS, OBJ } from 'slackwater/items.js';
import { F, W, MW } from 'slackwater/defs.js';

// ---- five ways for a shop to be ----
export const STYLES = {
  salt: { name: 'Harbour Stores', tags: ['food', 'fuel', 'tool'], who: ['fisher', 'sailor'], col: '#3a6a90', plan: 'st_salt', text: 'Rope, tar, and prices chalked on a board.' },
  parlour: { name: 'The Front Parlour', tags: ['cloth', 'light', 'remedy'], who: ['neighbour', 'gentry'], col: '#a8443c', plan: 'st_parlour', text: 'They wipe their feet without being asked.' },
  cabinet: { name: 'Cabinet of Curiosities', tags: ['curio', 'toy'], who: ['collector', 'child'], col: '#8a5a30', plan: 'st_cabinet', text: 'Nobody leaves without having touched something.' },
  glass: { name: 'The Glasshouse', tags: ['drink', 'remedy', 'food'], who: ['pilgrim', 'neighbour'], col: '#3f7a4a', plan: 'st_glass', text: 'Warm, green, and a little too quiet.' },
  deep: { name: 'The Deep', tags: ['luxury', 'curio', 'light'], who: ['tall', 'collector'], col: '#5a4aa0', plan: 'st_deep', text: 'Feels like holding your breath.' },
};
export const TIER = [8, 18, 34], BOOST = [0, 0.06, 0.12, 0.2], TIERN = ['', 'a touch of', 'very much', 'entirely'];
export const LAMPS = [4, 11, 22, 38, 60], LAMPGIFT = ['Choose a custom of the house.', 'A purse of 250.', 'The Brass Gull, for the shop.', 'One more peg for a custom.', 'The Drowned Chandelier, and a rare custom.'];
export const lampsOf = c => { let n = 0; while (n < 5 && c >= LAMPS[n]) n++; return n; };

// Everything in the shop that makes it nicer, added up. A second one of anything counts for less.
export function mood(g) {
  const w = g.world, R = w.rooms.shop, n = {}, sty = { salt: 0, parlour: 0, cabinet: 0, glass: 0, deep: 0 }; let charm = 0;
  for (let z = R.z0 - 1; z <= R.z1; z++) for (let x = R.x0; x <= R.x1; x++) { const o = w.obj(x, z), d = o && OBJ[o.id]; if (d?.charm && (z >= R.z0 || d.hang)) { n[o.id] = (n[o.id] || 0) + 1; const c = d.charm / n[o.id]; charm += c; if (d.sty) sty[d.sty] += c; } if (z < R.z0) continue; const f = w.floors[z * MW + x]; charm += f === F.rug || f === F.rugblue || f === F.ruggreen ? 0.08 : f === F.parquet || f === F.terra || f === F.porc ? 0.05 : 0; }
  const p = PAPERS[w.paper?.shop]; if (p) { charm += p.charm; if (p.sty) sty[p.sty] += p.pts; } const q = FRONTS[w.paper?.front]; if (q) charm += q.charm; const f = g.front; charm += (BOARDS[f.board]?.charm || 0) + (AWN[f.awn]?.charm || 0); charm += g.hands?.charm() || 0; charm += (g.imp.till || 0) * 1.5 + (g.imp.gas || 0) * 1.5;
  const tier = {}; for (const k in sty) { let t = 0; while (t < 3 && sty[k] >= TIER[t]) t++; tier[k] = t; } return { charm, sty, tier, lamps: lampsOf(charm) };
}
// How much more people will pay for a thing because of the room it is in.
export const styleBoost = (m, id) => { let b = 0; const T = ITEMS[id].tags; for (const k in m.tier) if (m.tier[k] && STYLES[k].tags.some(t => T.includes(t))) b = Math.max(b, BOOST[m.tier[k]]); return b; };

// ---- walls and fronts: pay once, change your mind as often as you like ----
export const PAPERS = {
  0: { name: 'Plain plaster', cost: 0, charm: 0 }, [W.wains]: { name: 'Ship\'s panelling', cost: 220, charm: 2, sty: 'salt', pts: 4 }, [W.stripe]: { name: 'Regency stripe', cost: 320, charm: 2, sty: 'parlour', pts: 4 }, [W.waves]: { name: 'Block-printed waves', cost: 480, charm: 3, sty: 'salt', pts: 5 }, [W.dairy]: { name: 'Dairy tile', cost: 560, charm: 3, sty: 'glass', pts: 4 }, [W.damask]: { name: 'Madder damask', cost: 900, charm: 4, sty: 'parlour', pts: 6 }, [W.weedpaper]: { name: 'Weed paper', cost: 900, charm: 4, sty: 'glass', pts: 6 }, [W.books]: { name: 'Shelves of books', cost: 1300, charm: 5, sty: 'cabinet', pts: 7 }, [W.night]: { name: 'Night tile', cost: 2600, charm: 6, sty: 'deep', pts: 8 },
};
export const FRONTS = { 0: { name: 'Timber frame', cost: 0, charm: 0 }, [W.wood]: { name: 'Tarred boards', cost: 160, charm: 1 }, [W.redbrick]: { name: 'Red brick', cost: 420, charm: 2 }, [W.glazed]: { name: 'Bottle-green tile', cost: 1500, charm: 4 }, [W.night]: { name: 'Night tile', cost: 3400, charm: 6 } };
export const BOARDS = [{ name: 'Painted deal', cost: 0, charm: 0, back: 0x2e4a52, edge: 0xd8b070, ink: 0xffe2a0 }, { name: 'Oak and brass', cost: 260, charm: 1, back: 0x5a3a34, edge: 0xd89a48, ink: 0xffd890 }, { name: 'Oxblood', cost: 420, charm: 1.5, back: 0x7a2430, edge: 0xf0e0c0, ink: 0xfff0d0 }, { name: 'Black and gold leaf', cost: 1800, charm: 3, back: 0x1c1626, edge: 0xffc85a, ink: 0xffd76a }, { name: 'Coral, still growing', cost: 3600, charm: 4, back: 0x8a3a54, edge: 0xff9a8a, ink: 0xfff2e0 }];
export const AWN = [{ name: 'Red', cost: 0, charm: 0, c: 0xa83a3a }, { name: 'Bottle green', cost: 90, charm: 0.5, c: 0x2e6a52 }, { name: 'Navy', cost: 90, charm: 0.5, c: 0x2e4a7a }, { name: 'Ochre', cost: 90, charm: 0.5, c: 0xd8922c }, { name: 'Plum', cost: 240, charm: 1, c: 0x6a3460 }, { name: 'Black', cost: 240, charm: 1, c: 0x2c2436 }];
export const DOORS = [{ name: 'Teal', cost: 0, c: 0x2e5a5e }, { name: 'Pillar red', cost: 60, c: 0xa8342e }, { name: 'Mustard', cost: 60, c: 0xc8892c }, { name: 'Bone', cost: 60, c: 0xd8ccb4 }, { name: 'Aubergine', cost: 60, c: 0x54305a }, { name: 'Midnight', cost: 60, c: 0x24305a }];
export const KINDF = { paper: PAPERS, front: FRONTS, board: BOARDS, awn: AWN, door: DOORS };
export const owns = (g, kind, id) => !KINDF[kind][id].cost || !!g.papers[kind + id];

// ---- improvements: each of these can be seen from the street or from behind the till ----
export const IMPROVE = {
  window: { name: 'Shop window', cost: [{ coin: 180, plank: 6, glass: 2 }, { coin: 1300, plank: 10, glass: 8 }, { coin: 5200, glass: 16, brass: 6 }], what: ['One place in the window. What you put there is not for sale, but everyone who passes stops to look, and more of them come in.', 'Three places. People want what they saw in the window, and pay an eighth more for it.', 'Five places, lit all night.'] },
  till: { name: 'The till', cost: [{ coin: 260, brass: 2 }, { coin: 1900, brass: 6, clockwork: 2 }, { coin: 8200, brass: 12, riftglass: 2, clockwork: 4 }], what: ['A drawer that shuts. People wait a quarter longer.', 'A proper register, with flags. People pay 4% more to hear it ring.', 'The Cathedral. Nickel, organ stops, a small angel. People pay 5% more again and tell their friends.'] },
  gas: { name: 'Gaslight', cost: [{ coin: 950, iron: 4, glass: 4 }, { coin: 5600, iron: 10, glass: 8, brass: 4 }], what: ['Lamps over the front. After six, half as many people again.', 'The whole street is lit, and it is lit from your shop. Twice as many after six.'] },
  doors: { name: 'The door', cost: [{ coin: 700, plank: 10, brass: 2 }, { coin: 4600, glass: 12, brass: 8 }], what: ['Two leaves. Two more people fit, and nobody has to say sorry.', 'Plate glass, held open by a boy who will not take wages. Three more people, and a tenth more come in.'] },
  post: { name: 'Goods by post', cost: [{ coin: 1100, paper: 10 }, { coin: 4200, paper: 24, ink: 4 }, { coin: 12000, paper: 40, ink: 8 }], what: ['A catalogue. Overnight, up to 6 things on your shelves are sold to people a long way off, at the price on the ticket.', 'Up to 14 things a night.', 'Up to 26 things a night. Some of the addresses are under water.'] },
  bell: { name: 'Bell wires', cost: [{ coin: 1400, brass: 4, rope: 10 }, { coin: 6000, brass: 8, clockwork: 4 }], what: ['One pull empties every machine you own into your chests. Look in the works ledger.', 'It pulls itself, every quarter of an hour.'] },
  peg: { name: 'Another peg', cost: [{ coin: 2400, brass: 2 }, { coin: 14000, brass: 6, gem1: 1 }], what: ['Room on the wall for one more custom of the house.', 'And one more. The wall is starting to look like an argument.'] },
};
