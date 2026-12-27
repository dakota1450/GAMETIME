// Tables for the ground, the walls and the hours of the day.
// col: [dark, base, light, accent].

export const T = 24;            // pixels per tile at print resolution
export const K = 0.75;          // screen rise per unit of height (oblique view)
export const WALL_H = 1.2;
export const MW = 128, END = 186, ISLE_Z = 200, MH = 296; // the whole map, in tiles; where the town's sea ends; and the spare rows after it, which are whichever island you have sailed to
export const SHORE = 58;        // first row of sea floor

export const F = {
  void: 0, dirt: 1, heather: 2, turf: 3, mud: 4, shingle: 5, basalt: 6, tile: 7, mosaic: 8, water: 11, ink: 13, tilled: 14, wet: 15, plank: 16, stone: 17,
  cobble: 18, rug: 19, deck: 20, blot: 21, sand: 22, copperplate: 23, grate: 24, rugblue: 25, ruggreen: 26, flag: 28, parquet: 29, terra: 30, porc: 31, obs: 32, moon: 33, brined: 34, ash: 35, guano: 36, needles: 37,
};
export const FLOORS = [];
const floor = (id, name, col, o = {}) => { FLOORS[F[id]] = { key: id, id: F[id], name, col, ...o }; };
floor('void', 'Nothing', [0x0b0812, 0x0b0812, 0x0b0812, 0x0b0812]);
floor('dirt', 'Trodden earth', [0x4a3a4c, 0x6b5460, 0x8d7270, 0xc4a080], { step: 'step' });
floor('heather', 'Heather', [0x47364f, 0x66506a, 0x8d6a86, 0xe0a0c4], { step: 'stepgrass' });
floor('turf', 'Turf', [0x2f4548, 0x4b6654, 0x7b8e5a, 0xc6c47c], { step: 'stepgrass' });
floor('mud', 'Mudflat', [0x3a3c4a, 0x565560, 0x757078, 0xa09a92], { step: 'stepwet', slow: 0.82 });
floor('shingle', 'Shingle', [0x474660, 0x66637a, 0x8b8798, 0xc6beb8], { step: 'stepstone' });
floor('basalt', 'Basalt', [0x181c36, 0x2a3054, 0x434c74, 0x58d8d0], { step: 'stepstone' });
floor('tile', 'Parish tile', [0x2a3a68, 0x445a88, 0x6e8cae, 0xe9c66c], { step: 'stepstone' });
floor('mosaic', 'Mosaic', [0x2f3f88, 0x4a62ac, 0x7f9ad6, 0xf0cf7a], { step: 'stepstone' });
floor('water', 'The sea', [0x0c2440, 0x17466a, 0x3f8f9c, 0xeaf4e2], { liquid: 'water' });
floor('ink', 'The Rift', [0x060814, 0x0c1024, 0x1c2a4e, 0x7af0e0], { liquid: 'ink' });
floor('ash', 'Cinder', [0x16121c, 0x2c2430, 0x4a3c46, 0xe0602c], { step: 'stepstone' });
floor('guano', 'White rock', [0x6a6878, 0xb4aeb4, 0xe2dcd4, 0xfaf4e4], { step: 'stepstone' });
floor('needles', 'Pine needles', [0x33283a, 0x5a4240, 0x7e5c48, 0xb88a54], { step: 'stepgrass' });
floor('tilled', 'Dry soil', [0x4a2c3c, 0x6b4048, 0x8f5a52, 0xb57a58], { bed: 1, step: 'step' });
floor('wet', 'Watered soil', [0x2f2036, 0x4a2f42, 0x68444c, 0x8ab0b8], { bed: 1, step: 'stepwet' });
floor('brined', 'Brined soil', [0x2a2a40, 0x44384e, 0x5f5464, 0xe8e4dc], { bed: 1, step: 'stepwet' });
floor('plank', 'Plank floor', [0x4c3440, 0x755148, 0x946a56, 0xb48a68], { step: 'stepwood' });
floor('stone', 'Stone floor', [0x51506c, 0x74738e, 0x9d9ab0, 0xd0cad4], { step: 'stepstone' });
floor('cobble', 'Cobbles', [0x3a3046, 0x6e5e68, 0x9c8a8a, 0xcabab0], { step: 'stepstone', fast: 1.08 });
floor('rug', 'Madder rug', [0x5e1c2e, 0x932c34, 0xb0413a, 0xe0b878], { step: 'steppaper' });
floor('rugblue', 'Indigo rug', [0x1e2860, 0x2e4090, 0x4660b4, 0xe0b878], { step: 'steppaper' });
floor('ruggreen', 'Weed rug', [0x124440, 0x1c6452, 0x358466, 0xe0b878], { step: 'steppaper' });
floor('deck', 'Decking', [0x4a3844, 0x735a56, 0x967a68, 0xc8a884], { step: 'stepwood', fast: 1.08 });
floor('blot', 'Black silt', [0x10142c, 0x1a2444, 0x2c4068, 0x62f0d8], { step: 'stepwet', slow: 0.8 });
floor('sand', 'Strand', [0x6e5a62, 0xa58a78, 0xcfb08a, 0xf8e6bc], { step: 'step' });
floor('copperplate', 'Copper plate', [0x8a4030, 0xc8693f, 0xf09a5c, 0xffd59a], { step: 'stepstone' });
floor('grate', 'Iron grate', [0x2c2f48, 0x565d7c, 0x8c96ae, 0xc9d2dc], { step: 'stepstone' });
floor('flag', 'Flagstones', [0x453c50, 0x7d7078, 0xb09e9a, 0xe4d6c8], { step: 'stepstone', fast: 1.08 });
floor('parquet', 'Parquet', [0x43303e, 0x68484a, 0x84604f, 0xa88064], { step: 'stepwood' });
floor('terra', 'Terracotta tile', [0x7a3428, 0xb45a3a, 0xd98a58, 0xf6c890], { step: 'stepstone' });
floor('porc', 'Porcelain tile', [0x8a93b0, 0xd8dcea, 0xf8f8ff, 0x5a78d0], { step: 'stepstone' });
floor('obs', 'Black glass floor', [0x120c22, 0x261c40, 0x4c3a78, 0xb890ff], { step: 'stepstone' });
floor('moon', 'Moon floor', [0x3a4a8a, 0x6a80c8, 0xb0c4ff, 0xffffff], { step: 'stepstone' });

export const W = { none: 0, cliff: 1, stone: 2, reef: 3, scar: 4, vault: 5, books: 6, ring: 7, damask: 8, stripe: 9, wood: 10, brick: 11, redbrick: 12, glazed: 13, dairy: 14, night: 15, weedpaper: 16, beam: 17, terra: 18, porc: 19, obs: 20, wains: 21, old: 22, waves: 23 };
export const WALLS = [];
const wall = (id, name, col, o = {}) => { WALLS[W[id]] = { key: id, id: W[id], name, col, ...o }; };
wall('cliff', 'Cliff', [0x5a3a50, 0x9c6c60, 0xd8a47c, 0x6c5a62]);
wall('stone', 'Rock', [0x4a4566, 0x7a7494, 0xaea6bc, 0x5b5678]);
wall('ring', 'Standing stone', [0x3a3a5c, 0x646488, 0xa0a0b8, 0x50506e]);
wall('reef', 'Reef', [0x1d3f58, 0x3a6d80, 0x86b8a8, 0x2b5468]);
wall('scar', 'The scar', [0x120e2c, 0x2c2c58, 0x5a78a8, 0x1a1a3a]);
wall('vault', 'Parish brick', [0x2a3a68, 0x4a6490, 0x8fb0c8, 0x34507a]);
wall('wood', 'Boarded wall', [0x5a3a3c, 0x8a5c48, 0xb88460, 0x9a6a50], { square: true });
wall('brick', 'Brick wall', [0x4d4a68, 0x75728e, 0xaba6ba, 0x86829c], { square: true });
wall('beam', 'Timber frame wall', [0x4a3040, 0xcdbda8, 0xf4e8d0, 0x5c4044], { square: true });
wall('terra', 'Terracotta wall', [0x7a3428, 0xc0643f, 0xf0a870, 0xd07a4c], { square: true });
wall('porc', 'Porcelain wall', [0x7a88b8, 0xe8ecf8, 0xffffff, 0xc8d2ee], { square: true });
wall('obs', 'Black glass wall', [0x120c22, 0x2a2048, 0x8a68d0, 0x1c1434], { square: true });
wall('old', 'Drowned masonry', [0x3c4860, 0x64788c, 0xa8b8bc, 0x74879a], { square: true });
// papers and fronts for your own walls. There is room in the palette for 24 kinds of wall, and that is all of them.
wall('books', 'Shelves of books', [0x2a1a26, 0x6e4038, 0xc09a5c, 0x3e5a62], { square: true });
wall('damask', 'Madder damask', [0x551c30, 0x86303c, 0xb9524a, 0xe6b070], { square: true });
wall('stripe', 'Regency stripe', [0x4a4450, 0xd8c8a8, 0x7f98a0, 0xc2854a], { square: true });
wall('redbrick', 'Red brick', [0x4a2832, 0x93473c, 0xc97656, 0x74343a], { square: true });
wall('glazed', 'Bottle-green tile', [0x122e34, 0x1f5a56, 0x5aa890, 0xe0b868], { square: true });
wall('dairy', 'Dairy tile', [0x7a8a8c, 0xe2e4d4, 0xffffff, 0x4a9088], { square: true });
wall('night', 'Night tile', [0x0c1230, 0x1b2a5c, 0x3f64a8, 0x8af0e0], { square: true });
wall('weedpaper', 'Weed paper', [0x173a3a, 0x24584c, 0x5a9a68, 0xd8c07a], { square: true });
wall('wains', 'Ship\'s panelling', [0x3a2430, 0x74483c, 0xa4704e, 0xd8a460], { square: true });
wall('waves', 'Block-printed waves', [0x1c3458, 0xe6dcc0, 0x3a6a90, 0xc2453b], { square: true });

// ---- light through the day. sky falls on everything; sun comes from one side and is cut by whatever stands in it ----
// hour: [sky rgb], [sun rgb], ink, haze, how lit the windows are
const DAY = [
  [0, [0.055, 0.075, 0.15], [0, 0, 0], 0x0a0a1c, 0x24304e, 1],
  [4.6, [0.06, 0.08, 0.16], [0, 0, 0], 0x0a0a1c, 0x24304e, 0.9],
  [5.7, [0.17, 0.15, 0.24], [0.12, 0.05, 0.05], 0x140f22, 0x4a3a58, 0.75],
  [6.8, [0.24, 0.22, 0.32], [0.62, 0.36, 0.22], 0x1a1226, 0x6a4a5a, 0.2],
  [9, [0.29, 0.31, 0.38], [0.77, 0.65, 0.46], 0x1b142a, 0x5e5468, 0],
  [13, [0.31, 0.34, 0.41], [0.83, 0.74, 0.55], 0x1b142a, 0x5e5a6c, 0],
  [16.2, [0.26, 0.26, 0.35], [0.82, 0.57, 0.31], 0x1c1228, 0x6a4c58, 0.05],
  [18.2, [0.19, 0.16, 0.29], [0.74, 0.34, 0.13], 0x1a0e24, 0x74404e, 0.6],
  [19.4, [0.13, 0.11, 0.21], [0.16, 0.05, 0.06], 0x130c20, 0x4a3052, 1],
  [20.8, [0.065, 0.075, 0.155], [0, 0, 0], 0x0c0a1c, 0x2a2c4c, 1],
  [24, [0.055, 0.075, 0.15], [0, 0, 0], 0x0a0a1c, 0x24304e, 1],
  [30, [0.17, 0.15, 0.24], [0.1, 0.05, 0.05], 0x140f22, 0x4a3a58, 0.75],
];
const chan = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
export function daylight(h, weather, out, sn) {
  if (sn && h > 13 && h < 24) h = Math.min(24, h + sn.dusk * Math.min(1, (h - 13) / 4) * Math.min(1, (24 - h) / 2.5)); else if (sn && h < 9 && h > 4) h -= Math.max(0, sn.dusk) * 0.45 * Math.min(1, (9 - h) / 2);
  let i = 0; while (i < DAY.length - 2 && DAY[i + 1][0] <= h) i++;
  const a = DAY[i], b = DAY[i + 1], t = Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0]))), mix = (p, q) => p.map((v, k) => v + (q[k] - v) * t);
  out.sky = mix(a[1], b[1]); out.sun = mix(a[2], b[2]); out.ink = mix(chan(a[3]), chan(b[3])); out.haze = mix(chan(a[4]), chan(b[4])); out.eve = a[5] + (b[5] - a[5]) * t;
  // the sun climbs out of the east, stands over the sea at noon, and goes down behind the west cliff
  const u = Math.min(1, Math.max(0, (h - 5.6) / 13.6)), az = u * Math.PI; out.sunD = [Math.cos(az) * 0.94, 0.42 + 0.2 * Math.sin(az), 0.34 + 1.05 * Math.sin(az)];
  const cl = weather === 'rain' ? 0.12 : weather === 'storm' ? 0 : weather === 'fog' ? 0.22 : weather === 'grey' || weather === 'snow' ? 0.4 : 1;
  out.sun = out.sun.map(v => v * cl); const lift = (1 - cl) * 0.08, day = Math.min(1, out.sky[1] / 0.3); out.sky = out.sky.map((v, k) => v * (weather === 'storm' ? 0.62 : weather === 'rain' ? 0.86 : 1) + lift * day * [0.9, 1, 1.15][k]);
  if (sn) { out.sun = out.sun.map((v, k) => v * sn.sun[k]); out.sky = out.sky.map((v, k) => v * sn.light[k]); if (weather === 'snow') out.sky = out.sky.map((v, k) => v * [1.04, 1.08, 1.12][k]); }
  if (weather !== 'clear') out.eve = Math.min(1, out.eve + (weather === 'storm' ? 0.7 : 0.35));
  return out;
}
