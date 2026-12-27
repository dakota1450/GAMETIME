// What stands about outdoors, and the big things the sea leaves: what each is, and where the hand-laid ones go.
// Things that turn up on the sand some mornings. Get one out and it is yours to stand in the shop.
export const ODD = {
  horse: { mesh: 'odd_horse', item: 'o_horse', name: 'Carousel horse', value: 420, charm: 9, find: 'a carousel horse', line: 'It has been going round for years. It has only just stopped.', desc: 'It leans towards the door, as if there were a fairground outside.' },
  bath: { mesh: 'odd_bath', item: 'o_bath', name: 'Occupied bath', value: 380, charm: 8, find: 'a bath, occupied', line: 'The occupant waves. The occupant has seven other hands.', desc: 'You have never seen all of whoever is in it.' },
  clock: { mesh: 'odd_clock', item: 'o_clock', name: 'Drowned clock', value: 360, charm: 8, find: 'a grandfather clock', line: 'It tells the time perfectly well. It tells it to the fish.', desc: 'Always right at low water.' },
  head: { mesh: 'odd_head', item: 'o_head', name: 'Head of a sea god', value: 520, charm: 10, find: 'most of a sea god', line: 'The rest of him is still holding something up, presumably.', desc: 'He looks down on the prices.' },
  ward: { mesh: 'odd_ward', item: 'o_ward', name: 'Wet wardrobe', value: 300, charm: 7, find: 'a wardrobe', line: 'There is a coat in it. The coat is your size.', desc: 'Something blue is shut in the door. It is not always the same thing.' },
  post: { mesh: 'odd_post', item: 'o_post', name: 'Pillar box', value: 340, charm: 8, find: 'a pillar box', line: 'Last collection: Tuesday. It does not say which.', desc: 'People still post things in it. You have stopped wondering where they go.' },
  dbell: { mesh: 'odd_dbell', item: 'o_dbell', name: 'Diving bell', value: 640, charm: 12, find: 'a diving bell', line: 'There is somebody\'s initials inside. They are yours.', desc: 'It has a window, and it is always a little lighter in there than it should be.' },
};
export const HEAVES = 4;

export function curios({ O, P }) {
  const S = (id, name, o) => O(id, name, { solid: 1, ...o });
  S('plane', 'Plane tree', { r: 0.42, tree: 1, use: 'shake' }); S('founder', 'The Founder', { r: 0.44, use: 'founder' }); S('spyglass', 'Harbour telescope', { r: 0.24, use: 'spyglass' }); S('crane', 'Harbour crane', { r: 0.42, use: 'crane' }); S('capstan', 'Capstan', { r: 0.4, use: 'capstan' }); S('stonepile', 'Skimming stones', { solid: 0, r: 0.3, use: 'skim' }); S('wishwell', 'Wishing well', { r: 0.44, use: 'wish' });
  S('mktfish', 'Fish, mostly', { r: 0.34 }); S('mktveg', 'Vegetables', { r: 0.34 }); S('mktbread', 'Bread', { r: 0.34 }); S('flowercart', 'Flower cart', { r: 0.46, use: 'flowers' }); S('waypost', 'Fingerpost', { r: 0.12, use: 'waypost' });
  S('groyne', 'Groyne', { r: 0.36 }); for (let i = 0; i < 4; i++) S('bathhut' + i, 'Bathing machine', { r: 0.5, use: 'hut' }); S('sc_anchor', 'Lost anchor', { r: 0.4 }); S('gorse', 'Gorse', { r: 0.34 }); S('drystone', 'Dry-stone wall', { r: 0.4 }); S('cairn', 'Cairn', { r: 0.36, use: 'cairn' }); S('windpump', 'Wind pump', { r: 0.46, use: 'windpump' }); S('beehive', 'Beehive', { r: 0.26, use: 'bees' }); O('foxglove', 'Foxgloves', { solid: 0, r: 0.16 });
  S('oddthing', 'Something large', { r: 0.5, use: 'odd', mesh: 'odd_horse' }); S('sandcastle', 'Somebody\'s sandcastle', { solid: 0, r: 0.4, use: 'castle' });
  for (const k in ODD) { const D = ODD[k]; P(D.item, D.name, D.value, D.desc, { charm: D.charm, sty: 'cabinet', odd: k, r: 0.42 }); }
  P('o_you', 'You, in bronze', 600, 'They have got the helmet exactly. The hands are generous.', { charm: 14, sty: 'cabinet', odd: 1, r: 0.36 });
}

// ---- where it all goes ----
export const BOATS = [ // moored; they ride the tide and lie over when it goes
  { m: 'sc_smack0', x: 54.4, z: 60.4, ry: 0.06, big: 1 }, { m: 'sc_smack1', x: 68, z: 60.5, ry: Math.PI + 0.05, big: 1 }, { m: 'sc_smack2', x: 107.5, z: 60.6, ry: -0.08, big: 1 }, { m: 'sc_smack1', x: 13, z: 60.4, ry: 0.1, big: 1 },
  { m: 'sc_skiff0', x: 35.4, z: 64.6, ry: 1.2 }, { m: 'sc_skiff1', x: 27.4, z: 67.4, ry: 1.75 }, { m: 'sc_skiff2', x: 78.6, z: 59.9, ry: 0.3 }, { m: 'sc_skiff0', x: 88.5, z: 60.1, ry: -0.2 },
];
export const BUOYS = [[49.5, 74.5], [77.5, 77.5], [58.5, 90.5], [100.5, 84.5], [38.5, 92.5]];
export const HANG = [ // strung overhead. a, b: [x, y, z]; k: what hangs from it; need: how much of the debt has to be paid first
  ['flags', [48.5, 1.95, 53.5], [52.5, 2.2, 46.5]], ['flags', [59.5, 1.95, 53.5], [52.5, 2.2, 46.5]], ['flags', [59.5, 1.95, 39.5], [52.5, 2.2, 46.5], 1], ['flags', [45.5, 1.95, 39.5], [52.5, 2.2, 46.5], 1],
  ['bulbs', [36.5, 1.95, 53.5], [48.5, 1.95, 53.5], 2], ['bulbs', [48.5, 1.95, 53.5], [59.5, 1.95, 53.5], 2], ['bulbs', [45.5, 1.95, 39.5], [59.5, 1.95, 39.5], 3], ['flags', [8.5, 1.95, 53.5], [21.5, 1.95, 53.5], 4], ['bulbs', [92.5, 1.95, 53.5], [103.5, 1.95, 53.5], 4],
  ['wash', [32, 2.0, 45.6], [37, 2.15, 45.2]], ['wash', [19, 1.75, 44.6], [23, 2.0, 44.4]], ['wash', [102, 1.7, 44.8], [105, 1.95, 44.6]], ['wash', [31, 1.55, 33.6], [36, 1.9, 33.2]],
];
export const BIG = [['whalearch', 31.5, 57.5, 1.22, [[-2, 0], [1, 0]]], ['bigbones', 74, 88.5, 1.1, [[-1, -1], [0, -1], [1, 0]]], ['bigbones', 18, 104, 1.3, [[-1, -1], [0, -1], [1, 0]]], ['shepherd', 60.5, 11, 1, [[-2, -1], [-1, -1], [0, -1], [-2, 0], [-1, 0], [0, 0]]]];
export const LAMPS = [[8, 53], [21, 53], [21, 40], [36, 53], [34, 39], [45, 39], [48, 53], [59, 53], [59, 39], [74, 53], [92, 53], [92, 40], [104, 39], [103, 53], [114, 53]]; // the order they are lit in, west to east

export function dressTown(W, F, SHORE, MW, hash) {
  const free = (x, z, r = 0) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const k = (z + j) * MW + x + i; if (W.in(x + i, z + j)) { W.walls[k] = 0; W.tall[k] = 0; if (W.floors[k] === F.water) W.floors[k] = F.sand; } } }, put = (x, z, id, o = {}) => { if (W.in(x, z) && !W.solid[z * MW + x]) W.objs.set(z * MW + x, { id, fixed: 1, ...o }); }, fill = (x, z) => { W.solid[z * MW + x] = 1; W.objs.delete(z * MW + x); };
  // the square and the streets
  for (const [x, z] of [[37, 49], [43, 49], [22, 52], [18, 51], [100, 51], [110, 51], [57, 39]]) put(x, z, 'plane'); put(40, 51, 'founder'); put(38, 53, 'townbench'); put(56, 49, 'mktfish'); put(57, 43, 'mktveg'); put(57, 44, 'mktbread'); put(49, 41, 'flowercart'); put(43, 38, 'waypost', { v: 0 });
  // the quay
  put(47, 57, 'crane'); put(37, 56, 'capstan'); put(66, 57, 'stonepile'); put(100, 57, 'stonepile'); put(28, 73, 'stonepile'); put(33, 74, 'spyglass'); put(29, 74, 'townbench'); put(77, 56, 'townbench'); put(95, 56, 'townbench'); for (const [x, i] of [[114, 0], [116, 1], [118, 2], [120, 3]]) put(x, 56, 'bathhut' + i);
  for (const [m, x, z, , cells] of BIG) { for (const [a, b] of cells) free(Math.floor(x) + a, Math.floor(z) + b, z > SHORE || z < 27 ? 1 : 0); for (const [a, b] of cells) fill(Math.floor(x) + a, Math.floor(z) + b); }
  // the beach
  for (const [x, n] of [[20, 7], [52, 7], [74, 6], [93, 7], [103, 6]]) for (let k = 0; k < n; k++) if (hash(x, k, 71) > 0.12) { free(x, SHORE + 1 + k); put(x, SHORE + 1 + k, 'groyne'); }
  for (const b of BOATS) { const s = b.big ? 1 : 0; free(Math.floor(b.x), Math.floor(b.z), 2); for (let i = -s; i <= s; i++) { const k = Math.floor(b.z) * MW + Math.floor(b.x) + i; W.solid[k] = 1; W.tall[k] = 0.5; W.objs.delete(k); } } for (const [x, z] of BUOYS) { free(Math.floor(x), Math.floor(z), 1); fill(Math.floor(x), Math.floor(z)); }
  for (const [x, z] of [[56, 86], [40, 104], [80, 100], [72, 128]]) { free(x, z, 1); put(x, z, 'sc_anchor'); }
  // the heights
  put(47, 6, 'cairn'); free(47, 6, 1); for (const [x, z, id] of [[79, 10, 'windpump'], [66, 12, 'beehive'], [67, 13, 'beehive'], [69, 12, 'beehive'], [31, 18, 'wishwell'], [43, 21, 'waypost'], [58, 14, 'townbench'], [48, 24, 'townbench']]) { free(x, z, 1); put(x, z, id, id === 'waypost' ? { v: 1 } : {}); }
  for (const [x0, x1] of [[52, 57], [64, 74], [76, 83], [27, 38], [86, 89]]) for (let x = x0; x <= x1; x++) { const z = Math.round(15 + Math.sin(x * 0.14) * 3) - 2, k = z * MW + x; if (!W.walls[k] && !W.solid[k] && W.objs.get(k)?.id !== 'townbench' && hash(x, z, 72) > 0.14) put(x, z, 'drystone'); }
  for (let z = 4; z < 25; z++) for (let x = 5; x < MW - 5; x++) { const k = z * MW + x; if (W.walls[k] || W.solid[k] || W.objs.has(k) || ![F.heather, F.turf].includes(W.floors[k]) || Math.hypot(x - 18, z - 12) < 7) continue; const h = hash(x, z, 73), way = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => W.floor(x + a, z + b) === F.dirt || W.floor(x + a, z + b) === F.cobble); if (h > 0.955 && !way) put(x, z, 'gorse'); else if (h < 0.022) put(x, z, 'foxglove'); }
}
