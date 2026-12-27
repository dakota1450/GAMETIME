// The town, the heath above it and the sea floor below it. The town is laid out by hand; the ground around it comes from the seed.
import { F, W, WALLS, FLOORS, MW, MH, END, ISLE_Z, SHORE } from 'slackwater/defs.js';
import { hash, vnoise, fbm, clamp, lerp, RNG } from 'slackwater/math.js';
import { ITEMS, OBJ } from 'slackwater/items.js';
import { dressTown, BIG } from 'slackwater/curios.js';
import { dressGardens } from 'slackwater/gardens.js';

const N = MW * MH;
// Your lot, and how the building on it grows. x0..x1 and z0..z1 are the rooms inside the walls.
export const LOT = { x0: 62, z0: 30, x1: 90, z1: 51 };
export const ROOMS = {
  shop: [{ x0: 66, x1: 72, z0: 44, z1: 49 }, { x0: 66, x1: 76, z0: 44, z1: 49 }, { x0: 66, x1: 80, z0: 44, z1: 49 }, { x0: 66, x1: 86, z0: 44, z1: 49 }],
  work: [{ x0: 66, x1: 71, z0: 38, z1: 42 }, { x0: 66, x1: 76, z0: 38, z1: 42 }, { x0: 66, x1: 80, z0: 38, z1: 42 }, { x0: 66, x1: 86, z0: 38, z1: 42 }],
  home: [{ x0: 66, x1: 70, z0: 32, z1: 36 }, { x0: 66, x1: 74, z0: 32, z1: 36 }, { x0: 66, x1: 80, z0: 32, z1: 36 }],
};
export const DOOR = { x: 69, z: 50 };
export const BED = { x: 67, z: 32 };
// Everyone else's. The tile rectangle is solid; the door is where you knock.
export const HOUSES = [
  { id: 'yard', name: "Crake's Yard", who: 'bettany', x: 10, z: 43, w: 9, d: 6, h: 1.9, roof: 0x4a4e68, wall: 0x8a6a58, trim: 0x4a3440, style: 'board', chim: 1, sign: 'hammer', door: 4 },
  { id: 'tavern', name: 'The Drowned Bell', who: 'odile', x: 23, z: 43, w: 9, d: 6, h: 2.3, roof: 0x7a3a3a, wall: 0xcdb898, trim: 0x4a2c34, style: 'timber', chim: 2, sign: 'bell', door: 4 },
  { id: 'office', name: 'Harbour Office', who: 'quill', x: 37, z: 41, w: 8, d: 6, h: 2.7, roof: 0x3a5a5e, wall: 0x8c8aa2, trim: 0xc8c0c8, style: 'stone', chim: 1, sign: 'anchor', door: 3, tower: 1 },
  { id: 'smith', name: "Tamp's Forge", who: 'ivo', x: 94, z: 43, w: 8, d: 6, h: 1.8, roof: 0x5a3a48, wall: 0x7a6e80, trim: 0x3a2a3a, style: 'stone', chim: 2, sign: 'cog', door: 3, glow: 1 },
  { id: 'pell', name: "Pell's Remedies", who: 'pell', x: 105, z: 43, w: 7, d: 6, h: 2.2, roof: 0x3f6a5a, wall: 0xd8ceb8, trim: 0x2c4a48, style: 'timber', chim: 1, sign: 'phial', door: 3 },
  { id: 'sorrel', name: "Sorrel's Seeds", who: 'sorrel', x: 23, z: 30, w: 8, d: 6, h: 1.7, roof: 0x8a6a3e, wall: 0xb8a68c, trim: 0x5a4438, style: 'timber', chim: 1, sign: 'leaf', door: 5 },
  { id: 'fenwick', name: 'Fenwick & Daughters', who: 'fenwick', x: 47, z: 30, w: 10, d: 7, h: 2.8, roof: 0x5a2c44, wall: 0xb89aa0, trim: 0xe0c078, style: 'brick', chim: 2, sign: 'crown', door: 5, tower: 0 },
  { id: 'h1', name: 'A shut-up house', x: 11, z: 30, w: 7, d: 6, h: 1.9, roof: 0x4a4e68, wall: 0xa89488, trim: 0x4a3440, style: 'timber', chim: 1, door: 3, shut: 1 },
  { id: 'h2', name: 'Net loft', x: 36, z: 30, w: 6, d: 5, h: 2.1, roof: 0x4a4458, wall: 0x7c5e54, trim: 0x3e2c38, style: 'board', chim: 0, door: 2, shut: 2 },
  { id: 'h3', name: 'A shut-up house', x: 95, z: 30, w: 7, d: 6, h: 2.2, roof: 0x6a3e44, wall: 0xb09c94, trim: 0x46303c, style: 'timber', chim: 1, door: 4, shut: 3 },
  { id: 'h4', name: 'A shut-up house', x: 106, z: 30, w: 6, d: 6, h: 1.8, roof: 0x3f5a62, wall: 0x8c86a0, trim: 0x3a3450, style: 'stone', chim: 1, door: 2, shut: 4 },
  { id: 'light', name: 'The Light', who: 'marl', x: 117, z: 46, w: 4, d: 4, h: 5.4, tower: 2, door: 1 },
];
export const SPOTS = { square: [50, 48], bell: [52.5, 46.5], board: [47.5, 50.5], pump: [59.5, 45.5], stepsW: [41, 57], stepsE: [84, 57], pier: [31.5, 66], up: [46, 28], westEnd: [8, 54], eastEnd: [113, 54], door: [DOOR.x + 0.5, 52.5] };
// Places on the sea floor. Each is worth something the first time you stand in it.
export const PLACES = [
  { id: 'perdita', name: 'The Perdita', sub: 'gone down with all her cutlery', x: 24, z: 76, r: 6 },
  { id: 'pools', name: 'The Looking Pools', sub: 'something in them looks back', x: 96, z: 72, r: 7 },
  { id: 'kelp', name: 'The Kelpwood', sub: 'it stands up even when the sea has gone', x: 62, z: 97, r: 12 },
  { id: 'garden', name: 'The Oyster Beds', sub: 'planted, once, in rows', x: 104, z: 98, r: 7 },
  { id: 'cormorant', name: 'The Black Cormorant', sub: 'her holds are still locked', x: 30, z: 118, r: 8 },
  { id: 'intent', name: 'The Good Intentions', sub: 'carried brass, and too much of it', x: 88, z: 122, r: 8 },
  { id: 'parish', name: 'The Drowned Parish', sub: 'they rang the bell until the water reached it', x: 60, z: 142, r: 15 },
  { id: 'organ', name: 'The Weed Organ', sub: 'the current knows one tune', x: 100, z: 146, r: 6 },
  { id: 'rift', name: 'The Rift', sub: 'the sea keeps its own shop here', x: 64, z: 164, r: 16 },
  { id: 'door', name: 'The Door', sub: 'your key is getting warm', x: 64, z: 178, r: 5 },
  { id: 'heath', name: 'The Heights', sub: 'you can see how far out it goes', x: 46, z: 18, r: 9 },
  { id: 'quarry', name: 'The Clay Pit', sub: 'grey, wet and useful', x: 98, z: 13, r: 7 },
  { id: 'circle', name: 'The Nine Creditors', sub: 'they have been waiting longer than you', x: 18, z: 12, r: 6 },
];

export class World {
  constructor(seed = 7) {
    this.seed = seed | 0; this.floors = new Uint8Array(N); this.walls = new Uint8Array(N); this.bed = new Float32Array(N); this.tall = new Float32Array(N); this.roof = new Uint8Array(N); this.solid = new Uint8Array(N); this.seen = new Uint8Array(N);
    this.objs = new Map(); this.dirtyMesh = new Set(); this.houses = HOUSES; this.stage = 0; this.build();
  }
  in(x, z) { return x >= 0 && z >= 0 && x < MW && z < MH; }
  idx(x, z) { return z * MW + x; }
  wall(x, z) { if (this.in(x, z)) return this.walls[z * MW + x]; return z >= MH ? 0 : z < SHORE ? W.cliff : W.stone; }
  floor(x, z) { return this.in(x, z) ? this.floors[z * MW + x] : z >= MH ? F.ink : F.turf; }
  bedAt(x, z) { return this.in(x, z) ? this.bed[z * MW + x] : z >= MH ? 0 : 1; }
  obj(x, z) { return this.objs.get(z * MW + x); }
  solidAt(x, z) { return this.in(x, z) ? this.solid[z * MW + x] : 1; }
  roofed(x, z) { return this.in(x, z) ? this.roof[z * MW + x] : 0; }
  touch(x, z) { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) this.dirtyMesh.add(((x + i) >> 4) + ',' + ((z + j) >> 4)); }
  setWall(x, z, w) { if (!this.in(x, z)) return; const i = z * MW + x; if (this.walls[i] !== w) { this.walls[i] = w; this.touch(x, z); } this.tall[i] = w ? 1.2 : 0; }
  setFloor(x, z, f) { if (!this.in(x, z)) return; const i = z * MW + x; if (this.floors[i] !== f) { this.floors[i] = f; this.touch(x, z); } }
  setObj(x, z, o) { const i = z * MW + x, had = this.objs.has(i); if (o) this.objs.set(i, o); else this.objs.delete(i); if (had !== !!o) this.touch(x, z); return o; }
  lot(x, z) { return x >= LOT.x0 && x <= LOT.x1 && z >= LOT.z0 && z <= LOT.z1; }
  sea(z) { return z >= SHORE; }
  // Floor height as the eye sees it, smoothed between tiles: what the waterline follows.
  bedSmooth(x, z) { const i = Math.floor(x - 0.5), j = Math.floor(z - 0.5), u = x - 0.5 - i, v = z - 0.5 - j; return lerp(lerp(this.bedAt(i, j), this.bedAt(i + 1, j), u), lerp(this.bedAt(i, j + 1), this.bedAt(i + 1, j + 1), u), v); }
  zone(x, z) {
    if (z >= ISLE_Z) return this.isle || 'open'; if (z < 27) return 'heights'; if (z < SHORE) return 'town'; const w = z + vnoise(x / 9, z / 9, this.seed + 71) * 6;
    return w < 84 ? 'strand' : w < 110 ? 'kelp' : w < 132 ? 'wrecks' : w < 155 ? 'parish' : 'rift';
  }

  build() {
    const s = this.seed; this.bed.fill(1);
    // ---- the heights ----
    for (let z = 0; z < SHORE; z++) for (let x = 0; x < MW; x++) {
      const i = z * MW + x, n = vnoise(x / 11, z / 9, s + 1), m = vnoise(x / 5, z / 5, s + 2);
      this.floors[i] = z < 27 ? (n > 0.12 ? F.heather : F.turf) : m > 0.34 ? F.turf : F.dirt;
      const edge = Math.min(x, MW - 1 - x), rough = vnoise(x / 4, z / 4, s + 3) * 2.2;
      if (z + rough < 3.4 || edge + rough < (z < 27 ? 4 : 5.2)) this.walls[i] = W.cliff;
      if (z < 27 && z > 4 && vnoise(x / 3.4, z / 3.4, s + 4) > 0.5) this.walls[i] = W.stone;
    }
    for (let x = 0; x < MW; x++) { const c = 26.4 + vnoise(x / 6, 3, s + 5) * 1.3; for (let z = 23; z < 30; z++) { const i = z * MW + x; if (Math.abs(z + 0.5 - c) < 1.5) this.walls[i] = W.cliff; else if (z > c - 3 && z < c + 3 && this.walls[i] === W.stone) this.walls[i] = 0; } }
    const carve = (x0, z0, x1, z1, f, wild) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (this.in(x, z)) { const i = z * MW + x; if (wild && hash(x, z, s + 6) < 0.12 * (Math.min(x - x0, x1 - x, z - z0, z1 - z) < 1)) continue; this.walls[i] = 0; if (f) this.floors[i] = f; } };
    carve(45, 22, 47, 30, F.cobble); carve(101, 22, 103, 30, F.cobble); // the two stairs
    for (let z = 8; z < 23; z++) { const x = Math.round(46 + Math.sin(z * 0.45) * 2.4); carve(x - 1, z, x + 1, z, F.dirt); }
    for (let x = 22; x < 104; x++) { const z = Math.round(15 + Math.sin(x * 0.14) * 3); carve(x, z, x, z + 1, F.dirt); }
    for (let z = 6; z < 20; z++) for (let x = 91; x < 106; x++) { const d = Math.hypot((x - 98) / 7, (z - 13) / 5.4) + vnoise(x / 3, z / 3, s + 7) * 0.2; if (d < 1) { carve(x, z, x, z, d < 0.55 ? F.mud : F.dirt); } }
    for (let z = 5; z < 20; z++) for (let x = 10; x < 27; x++) { const d = Math.hypot(x - 18, (z - 12) * 1.15); if (d < 6.6) carve(x, z, x, z, d < 1.4 ? F.flag : F.turf); }
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, x = Math.round(18 + Math.sin(a) * 4.7), z = Math.round(12 + Math.cos(a) * 4); this.walls[z * MW + x] = W.ring; this.tall[z * MW + x] = 1.2; }
    // ---- the town ----
    carve(6, 38, 121, 41, F.cobble); carve(5, 50, 122, 57, F.cobble); carve(33, 38, 60, 57, F.flag); carve(19, 38, 21, 57, F.cobble); carve(91, 38, 93, 57, F.cobble); carve(8, 36, 119, 37, F.cobble, 1); carve(60, 30, 61, 57, F.cobble); carve(112, 42, 122, 57, F.flag);
    for (let x = 0; x < MW; x++) for (let z = 55; z < SHORE; z++) if (!this.walls[z * MW + x]) this.floors[z * MW + x] = F.flag;
    for (let z = LOT.z0; z <= LOT.z1; z++) for (let x = LOT.x0; x <= LOT.x1; x++) { const i = z * MW + x; this.walls[i] = 0; this.floors[i] = vnoise(x / 4, z / 4, s + 8) > 0.05 ? F.turf : F.dirt; }
    for (const h of HOUSES) { for (let z = h.z; z < h.z + h.d; z++) for (let x = h.x; x < h.x + h.w; x++) { const i = z * MW + x; this.walls[i] = 0; this.solid[i] = 1; this.tall[i] = h.id === 'light' ? 3.9 : z >= h.z + h.d - 3 ? 3.3 : 0.7; this.roof[i] = 0; } carve(h.x + h.door - 1, h.z + h.d, h.x + h.door + 1, h.z + h.d + 1, F.flag); }
    // ---- the sea floor ----
    for (let z = END; z < MH; z++) for (let x = 0; x < MW; x++) { this.floors[z * MW + x] = F.ink; this.bed[z * MW + x] = 0; }
    for (let z = SHORE; z < END; z++) for (let x = 0; x < MW; x++) {
      const i = z * MW + x, q = z - SHORE, prof = q < 26 ? lerp(0.68, 0.46, q / 26) : q < 52 ? lerp(0.46, 0.29, (q - 26) / 26) : q < 74 ? lerp(0.29, 0.2, (q - 52) / 22) : q < 97 ? lerp(0.2, 0.12, (q - 74) / 23) : lerp(0.1, 0.0, (q - 97) / 31);
      const bar = vnoise(x / 13, z / 7, s + 20) * 0.075 + vnoise(x / 5, z / 4, s + 21) * 0.025; this.bed[i] = clamp(prof + bar * (q < 4 ? q / 4 : 1), 0, 0.88);
      const zn = this.zone(x, z), n = vnoise(x / 8, z / 6, s + 22), m = vnoise(x / 4, z / 4, s + 23);
      this.floors[i] = zn === 'strand' ? (n > 0.42 ? F.shingle : F.sand) : zn === 'kelp' ? (n > 0.1 ? F.mud : F.sand) : zn === 'wrecks' ? (n > 0.3 ? F.shingle : n < -0.3 ? F.mud : F.sand) : zn === 'parish' ? (n > 0.25 ? F.mud : F.sand) : n > 0.05 ? F.basalt : F.blot;
      const edge = Math.min(x, MW - 1 - x), rough = vnoise(x / 5, z / 5, s + 24) * 3; let wl = 0;
      if (edge + rough < 5) wl = zn === 'rift' ? W.scar : W.reef; const r = fbm(x / 7, z / 6, s + 25, 3);
      if (r > (zn === 'strand' ? 0.44 : zn === 'kelp' ? 0.38 : zn === 'wrecks' ? 0.4 : zn === 'parish' ? 0.42 : 0.22)) wl = zn === 'rift' ? W.scar : zn === 'parish' || zn === 'wrecks' ? W.stone : W.reef;
      if (zn === 'rift' && z > 180) wl = z > 183 || Math.abs(x - 64) > 5 ? W.scar : 0; if (q < 5 && edge > 6) wl = 0; this.walls[i] = wl;
      if (!wl && zn === 'strand' && q > 5 && q < 28 && vnoise(x / 3.2, z / 2.6, s + 26) > 0.56) this.floors[i] = F.water;
    }
    const clear = (cx, cz, rx, rz, f) => { for (let z = Math.floor(cz - rz); z <= cz + rz; z++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (this.in(x, z) && ((x + 0.5 - cx) / rx) ** 2 + ((z + 0.5 - cz) / rz) ** 2 < 1 + (hash(x, z, s + 27) - 0.5) * 0.3) { const i = z * MW + x; this.walls[i] = 0; if (f || this.floors[i] === F.water) this.floors[i] = f || F.sand; } };
    // a way through, always: one crooked channel from the steps to the Door
    let px = 62; for (let z = SHORE + 3; z < 182; z++) { px += vnoise(3, z / 6, s + 28) * 1.3 + (62 - px) * 0.05; clear(px, z, 3, 1.6); }
    for (const [x, z, a, b] of [[24, 76, 8, 5], [96, 72, 8, 6], [104, 98, 8, 6], [30, 118, 10, 7], [88, 122, 10, 7], [100, 146, 6, 5], [64, 178, 6, 5], [62, 97, 10, 8], [41, 62, 4, 4], [84, 62, 4, 4], [64, 163, 10, 6]]) clear(x, z, a, b);
    for (let z = 65; z < 80; z++) for (let x = 88; x < 105; x++) { const d = vnoise(x / 2.6, z / 2.4, s + 29); if (d > 0.16) { this.floors[z * MW + x] = F.water; this.walls[z * MW + x] = 0; } }
    for (const [x0, z0] of [[24, 95], [104, 70]]) for (let k = 0; k < 40; k++) clear(lerp(62, x0, k / 40), lerp(z0, z0, k / 40) + Math.sin(k * 0.3), 2, 1.6);
    for (let k = 0; k < 40; k++) { clear(lerp(62, 30, k / 40), 118 + Math.sin(k * 0.4), 2, 1.6); clear(lerp(62, 88, k / 40), 122 + Math.sin(k * 0.4), 2, 1.6); clear(lerp(64, 100, k / 40), 146 + Math.sin(k * 0.4), 2, 1.6); clear(lerp(62, 104, k / 40), 98, 2, 1.6); }
    this.big = []; this.parish(); this.pier(); this.dress(); this.wrecks(); dressTown(this, F, SHORE, MW, hash); dressGardens(this, F, MW); for (const [mesh, x, z, s] of BIG) this.big.push({ mesh, x, z, s });
    this.layShop({ shop: 0, work: 0, home: 0 });
  }
  // A long pier over the strand: the quickest way out, and the best place to fish.
  pier() { for (let z = SHORE; z < 74; z++) for (let x = 30; x < 33; x++) { const i = z * MW + x; this.floors[i] = F.deck; this.walls[i] = 0; this.bed[i] = 1; } for (let z = 71; z < 75; z++) for (let x = 28; x < 35; x++) { const i = z * MW + x; this.floors[i] = F.deck; this.walls[i] = 0; this.bed[i] = 1; } }
  parish() {
    const s = this.seed, room = (x0, z0, w, d, f, doors, broken = 0.12) => { for (let z = z0; z < z0 + d; z++) for (let x = x0; x < x0 + w; x++) { const i = z * MW + x, e = x === x0 || z === z0 || x === x0 + w - 1 || z === z0 + d - 1; this.floors[i] = f; this.walls[i] = e && !doors.some(([a, b]) => Math.abs(a - x) + Math.abs(b - z) < 2) && hash(x, z, s + 40) > broken ? W.old : 0; } };
    for (let z = 133; z < 155; z++) for (let x = 42; x < 80; x++) { const i = z * MW + x; if (hash(x >> 1, z >> 1, s + 41) > 0.2) { this.walls[i] = 0; if (hash(x >> 1, z >> 1, s + 42) > 0.45) this.floors[i] = F.tile; } }
    room(52, 134, 17, 14, F.tile, [[60, 147], [52, 141], [68, 141]]); for (const x of [56, 64]) for (const z of [137, 140, 143]) { this.walls[z * MW + x] = W.old; } // the nave
    room(43, 137, 7, 6, F.mosaic, [[49, 140]]); room(71, 136, 8, 6, F.tile, [[71, 139]]); room(44, 147, 7, 6, F.tile, [[47, 147]]); room(71, 146, 7, 7, F.mosaic, [[74, 146]]);
    for (let z = 148; z < 156; z++) for (let x = 58; x < 63; x++) { this.walls[z * MW + x] = 0; this.floors[z * MW + x] = F.tile; }
  }
  // The rooms of your building, at whatever size you have paid for.
  layShop(lv) {
    this.lv = { ...lv }; this.paper ||= {}; this.homeless = []; for (let z = 31; z <= 50; z++) for (let x = 65; x <= 87; x++) { const i = z * MW + x; if (this.roof[i]) { this.roof[i] = 0; if (this.walls[i]) this.setWall(x, z, 0); } }
    this.rooms = {}; const inside = new Set();
    for (const k of ['shop', 'work', 'home']) { const r = this.rooms[k] = { ...ROOMS[k][lv[k]], key: k }; for (let z = r.z0 - 1; z <= r.z1 + 1; z++) for (let x = r.x0 - 1; x <= r.x1 + 1; x++) { const i = z * MW + x, e = x < r.x0 || z < r.z0 || x > r.x1 || z > r.z1; this.roof[i] = 1; if (!e) { inside.add(i); if (![F.plank, F.parquet, F.terra, F.porc, F.stone, F.obs, F.moon, F.rug, F.rugblue, F.ruggreen, F.copperplate, F.grate].includes(this.floors[i])) this.setFloor(x, z, k === 'work' ? F.stone : F.plank); } } }
    // A wall takes its face from the room in front of it; the street side takes the shop front you chose.
    const evict = (x, z, o) => { if (ITEMS[o.id]?.furniture) this.homeless.push(o); this.setObj(x, z, null); };
    for (const k of ['shop', 'work', 'home']) { const r = this.rooms[k]; for (let z = r.z0 - 1; z <= r.z1 + 1; z++) for (let x = r.x0 - 1; x <= r.x1 + 1; x++) { const i = z * MW + x, o = this.objs.get(i); if (inside.has(i)) { if (o && OBJ[o.id]?.hang) evict(x, z, o); continue; } const f = this.faceOf(x, z); this.setWall(x, z, f ? this.paper[f] || (f === 'work' ? W.brick : W.beam) : z === this.rooms.shop.z1 + 1 ? this.paper.front || W.beam : k === 'work' ? W.brick : W.beam); if (o && !(f && OBJ[o.id]?.hang)) evict(x, z, o); } }
    const gap = (x, z) => { this.setWall(x, z, 0); this.setFloor(x, z, F.plank); }; gap(DOOR.x, DOOR.z); gap(68, 43); gap(68, 37); gap(65, 40); // street door, back room, home, and out to the lot
    this.setFloor(64, 40, F.flag); this.setFloor(DOOR.x, 51, F.flag); this.setFloor(DOOR.x, 52, F.flag);
  }
  // Which room looks at this bit of wall from the south, if any. That is where pictures go.
  faceOf(x, z) { for (const k in this.rooms) { const r = this.rooms[k]; if (z === r.z0 - 1 && x >= r.x0 && x <= r.x1 && ![[68, 43], [68, 37]].some(d => d[0] === x && d[1] === z)) return k; } return null; }
  // Whether something solid stands on a tile (walls, houses, furniture).
  blockedFor(x, z) { if (this.wall(x, z) || this.solidAt(x, z)) return true; const o = this.obj(x, z); return !!(o && OBJ[o.id]?.solid); }

  // ---- what always stands where it stands ----
  dress() {
    const s = this.seed, put = (x, z, id, o = {}) => { if (this.in(x, z) && !this.walls[z * MW + x]) this.objs.set(z * MW + x, { id, fixed: 1, ...o }); };
    for (let z = 4; z < 25; z++) for (let x = 5; x < MW - 5; x++) { // heath
      const i = z * MW + x; if (this.walls[i] || ![F.heather, F.turf].includes(this.floors[i]) || Math.hypot(x - 18, z - 12) < 7 || Math.hypot(x - 98, z - 13) < 7) continue; const h = hash(x, z, s + 50), g = vnoise(x / 7, z / 6, s + 51), near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const f = this.floor(x + a, z + b); return f === F.dirt || f === F.cobble; });
      if (!near && h < 0.05 + Math.max(0, g) * 0.3) put(x, z, g > 0.1 ? 'pine' : 'thorn'); else if (h > 0.985) put(x, z, 'boulder'); else if (h > 0.965) put(x, z, 'bramble');
    }
    for (const [x, z] of [[96, 11], [100, 14], [97, 15], [94, 13], [101, 11]]) put(x, z, 'claybank');
    for (const [x, z] of [[8, 53], [21, 53], [36, 53], [48, 53], [59, 53], [74, 53], [92, 53], [103, 53], [114, 53], [21, 40], [34, 39], [45, 39], [59, 39], [92, 40], [104, 39]]) put(x, z, 'streetlamp');
    for (const [x, z] of [[31, 73], [34, 72], [28, 72], [30, 66], [32, 60]]) put(x, z, 'pierlamp');
    put(52, 46, 'tidebell'); put(47, 50, 'board'); put(59, 45, 'pump'); put(43, 53, 'townbench'); put(55, 53, 'townbench'); put(50, 40, 'townbench'); put(56, 48, 'marketstall', { v: 0 }); put(56, 43, 'marketstall', { v: 1 });
    for (const [x, z, id] of [[12, 51, 'boat'], [20, 49, 'barrels'], [32, 49, 'barrels'], [33, 45, 'pots'], [24, 56, 'pots'], [27, 57, 'bollard'], [35, 57, 'bollard'], [55, 57, 'bollard'], [70, 57, 'bollard'], [90, 57, 'bollard'], [104, 57, 'bollard'], [103, 47, 'barrels'], [93, 49, 'scrapheap'], [16, 56, 'netrack'], [97, 56, 'netrack'], [112, 46, 'pots'], [31, 35, 'cratestack'], [22, 36, 'planter'], [58, 36, 'planter'], [46, 37, 'planter'], [58, 32, 'cratestack'], [19, 34, 'barrels'], [108, 38, 'handcart'], [30, 72, 'fishcrate'], [10, 50, 'timberpile'], [27, 55, 'packetoffice']]) put(x, z, id);
    [...'bwsfqldcahoux'].forEach((k, i) => put(62 + i * 3, 54, 'plinth9', { k })); // the thirteen
    for (let z = LOT.z0; z <= LOT.z1; z++) for (const x of [LOT.x0 - 1, LOT.x1 + 1]) if (z > 31 && hash(x, z, s) > 0.08) put(x, z, 'fence', { along: 'z' });
    for (const [x, z] of [[84, 34], [87, 42], [79, 33], [63, 47], [88, 48], [83, 48]]) put(x, z, 'oldpot'); for (const [x, z] of [[85, 37], [83, 41], [88, 36], [64, 33], [86, 46]]) put(x, z, 'bramble');
    // the strand's own furniture
    for (let z = SHORE + 6; z < END - 4; z++) for (let x = 6; x < MW - 6; x++) {
      const i = z * MW + x; if (this.walls[i] || this.objs.has(i) || wetF(this.floors[i])) continue; const zn = this.zone(x, z), h = hash(x, z, s + 60), g = vnoise(x / 6, z / 5, s + 61), old = this.floors[i] === F.tile || this.floors[i] === F.mosaic;
      if (zn === 'kelp') { if (h < 0.05 + Math.max(0, g) * 0.3 && Math.hypot(x - 104, z - 98) > 7) put(x, z, 'kelpstalk'); else if (h > 0.985) put(x, z, 'deadcoral'); }
      else if (zn === 'wrecks') { if (h < 0.018) put(x, z, 'kelpstalk'); else if (h > 0.982) put(x, z, 'deadcoral'); else if (h > 0.974) put(x, z, 'ribs'); }
      else if (zn === 'parish') { if (!old && h < 0.03) put(x, z, 'kelpstalk'); else if (h > 0.988) put(x, z, old ? 'pewter' : 'livecoral'); }
      else if (zn === 'rift') { if (h < 0.022) put(x, z, 'glowweed'); else if (h > 0.982) put(x, z, 'livecoral'); else if (h > 0.975) put(x, z, 'vent'); else if (h > 0.968) put(x, z, 'riftglass'); }
    }
    for (const [x, z] of [[56, 136], [64, 136], [60, 135]]) put(x, z, x === 60 ? 'altar' : 'saint'); for (const [x, z] of [[54, 145], [66, 145], [47, 139], [74, 149], [75, 138]]) put(x, z, 'saint'); put(60, 151, 'drownedbell');
    for (const [x, z] of [[100, 145], [98, 146], [102, 146], [100, 147]]) put(x, z, 'organpipe'); put(64, 181, 'thedoor'); for (const [x, z] of [[62, 178], [66, 178], [61, 175], [67, 175]]) put(x, z, 'riftlamp');
    for (const [x, z] of [[66, 118], [58, 128], [70, 134], [46, 144], [80, 143], [57, 160], [72, 166], [64, 172], [84, 160], [44, 162], [96, 148], [30, 124], [90, 128], [67, 102], [56, 94]]) put(x, z, 'vent');
    for (let j = 0; j < 3; j++) for (let k = 0; k < 5; k++) put(100 + k * 2, 95 + j * 3, 'oysterrow');
  }
  wrecks() {
    this.big = []; const wreck = (mesh, x, z, cells, seeds) => { this.big.push({ mesh, x, z }); for (const [a, b] of cells) { const X = Math.floor(x) + a, Z = Math.floor(z) + b, i = Z * MW + X; this.solid[i] = 1; this.tall[i] = 1.1; this.objs.delete(i); } for (const [a, b, id, o] of seeds) { const X = Math.floor(x) + a, Z = Math.floor(z) + b; this.walls[Z * MW + X] = 0; this.solid[Z * MW + X] = 0; this.objs.set(Z * MW + X, { id, fixed: 1, ...o }); } };
    const line = (x0, x1, z) => { const o = []; for (let x = x0; x <= x1; x++) o.push([x, z]); return o; };
    wreck('wreck0', 24, 76, [...line(-4, 3, -1), ...line(-4, -3, 0), [3, 0], [4, -1]], [[-1, 0, 'wreckchest', { loot: 'perdita' }], [1, 1, 'crate', {}], [-2, 2, 'crate', {}], [5, 1, 'crate', {}]]);
    wreck('wreck1', 30, 118, [...line(-5, 5, -2), ...line(-5, -4, -1), [5, -1], ...line(-5, -3, 0)], [[-1, -1, 'wreckchest', { loot: 'cormorant', lock: 2 }], [2, -1, 'crateiron', {}], [4, 1, 'crateiron', {}], [-2, 2, 'crate', {}], [1, 2, 'crate', {}]]);
    wreck('wreck2', 88, 122, [...line(-5, 4, -2), ...line(-5, -4, -1), [4, -1], [4, 0]], [[-1, -1, 'wreckchest', { loot: 'intent', lock: 2 }], [1, -1, 'crateiron', {}], [-3, 1, 'crateiron', {}], [2, 2, 'crateiron', {}], [-1, 2, 'crate', {}]]);
    for (let z = 71; z <= 74; z++) { this.solid[z * MW + 36] = 1; this.objs.delete(z * MW + 36); } // the hull at the end of the pier
    for (const [x, z, loot, lock] of [[46, 139, 'parish1', 2], [76, 138, 'parish2', 2], [46, 150, 'parish3', 3], [74, 150, 'parish4', 3], [60, 137, 'parish5', 3], [48, 164, 'rift1', 3], [82, 168, 'rift2', 3], [104, 101, 'garden', 1], [98, 74, 'pools', 1], [18, 12, 'circle', 1]]) { this.walls[z * MW + x] = 0; this.objs.set(z * MW + x, { id: 'wreckchest', fixed: 1, loot, lock }); }
  }

  // ---- what the last tide left ----
  // strength: 1 an ordinary tide, more after a storm or on a spring tide. Everything loose from the tide before is taken back first.
  strew(rng, table, strength, extra = []) {
    for (const [i, o] of this.objs) if (o.tide) this.objs.delete(i); const spots = [];
    const tries = Math.round(2100 * strength); let n = 0;
    for (let k = 0; k < tries; k++) {
      const x = rng.int(6, MW - 7), z = Math.floor(SHORE + 3 + Math.pow(rng.next(), 1.12) * (178 - SHORE)), i = z * MW + x; if (this.walls[i] || this.solid[i] || this.objs.has(i) || this.floors[i] === F.deck) continue;
      const pool = wetF(this.floors[i]), zn = this.zone(x, z), T = table[zn]; if (!T) continue; const dens = { strand: 0.62, kelp: 0.36, wrecks: 0.22, parish: 0.14, rift: 0.15 }[zn] * (0.6 + 0.8 * Math.max(0, vnoise(x / 6, z / 4, this.seed + 90))); if (rng.next() > dens) continue;
      let sum = 0; for (const [id, w, need] of T) if (!need || need === (pool ? 'pool' : 'dry')) sum += w; let r = rng.next() * sum, got = null; for (const [id, w, need] of T) if (!need || need === (pool ? 'pool' : 'dry')) { r -= w; if (r <= 0) { got = id; break; } } if (!got || (pool && !T.some(e => e[0] === got && e[2] === 'pool'))) continue;
      this.objs.set(i, { id: got, tide: 1, s: rng.int(0, 9999) }); n++; spots.push([x, z, got]);
    }
    for (let k = 0; k < 400; k++) { // and the heath gives a little every morning
      const x = rng.int(6, MW - 7), z = rng.int(5, 24), i = z * MW + x; if (this.walls[i] || this.objs.has(i) || ![F.heather, F.turf].includes(this.floors[i]) || rng.next() > 0.13) continue; const id = rng.pick(['p_mushroom', 'p_mushroom', 'p_flint', 'p_branch', 'p_branch', 'p_pepperwort', ...extra]); this.objs.set(i, { id, tide: 1, s: k });
    }
    for (let z = 0; z < Math.ceil(MH / 16); z++) for (let x = 0; x < 8; x++) this.dirtyMesh.add(x + ',' + z); return n;
  }

  save() { // only what differs from a fresh world
    const mine = [], fl = []; for (let z = LOT.z0; z <= LOT.z1; z++) for (let x = LOT.x0; x <= LOT.x1; x++) { const i = z * MW + x, o = this.objs.get(i); if (o && !o.tide) mine.push([i, strip(o)]); fl.push(this.floors[i]); }
    const tide = []; for (const [i, o] of this.objs) if (o.tide && i < ISLE_Z * MW) tide.push([i, strip(o)]);
    return { mine, fl, tide, lv: this.lv, paper: this.paper, gone: [...(this.gone || [])], seen: pack(this.seen) };
  }
  load(d) {
    this.paper = d.paper || {};
    for (let z = LOT.z0; z <= LOT.z1; z++) for (let x = LOT.x0; x <= LOT.x1; x++) this.objs.delete(z * MW + x);
    let k = 0; for (let z = LOT.z0; z <= LOT.z1; z++) for (let x = LOT.x0; x <= LOT.x1; x++) this.floors[z * MW + x] = d.fl[k++]; this.layShop(d.lv);
    for (const [i, o] of d.mine) this.objs.set(i, o); for (const [i, o] of d.tide) this.objs.set(i, o); this.gone = new Map(d.gone); for (const [i] of this.gone) this.objs.delete(i); unpack(d.seen, this.seen);
    for (let z = 0; z < Math.ceil(MH / 16); z++) for (let x = 0; x < 8; x++) this.dirtyMesh.add(x + ',' + z);
  }
}
const wetF = f => f === F.water || f === F.ink;
const strip = o => { const q = {}; for (const k in o) if (k[0] !== '_') q[k] = o[k]; return q; };
const pack = a => { let s = ''; for (let i = 0; i < a.length; i += 6) { let v = 0; for (let k = 0; k < 6; k++) v |= (a[i + k] ? 1 : 0) << k; s += String.fromCharCode(48 + v); } return s; };
const unpack = (s, a) => { for (let i = 0; i < s.length; i++) { const v = s.charCodeAt(i) - 48; for (let k = 0; k < 6; k++) if (i * 6 + k < a.length) a[i * 6 + k] = v >> k & 1; } };

// How far the sea has gone, by the clock. It leaves once a day, a little later each time.
export const HIGH = 0.8;
export function tideOf(day) { const spring = day % 7 === 0, c = 8.6 + ((day - 1) * 0.85) % 10.2; return { centre: c, low: spring ? 0.165 : day < 4 ? [0.44, 0.4, 0.37][day - 1] : day % 7 === 6 || day % 7 === 1 ? 0.27 : 0.345, hold: spring ? 2.6 : 2.1, run: 2.3, spring }; }
export function tideLevel(day, hour, extra = 0) {
  const at = (d, h) => { const t = tideOf(d), u = Math.abs(h - t.centre), k = clamp((u - t.hold - extra) / t.run); return lerp(t.low, HIGH, k * k * (3 - 2 * k)); }; return Math.min(at(day, hour), at(day + 1, hour - 24));
}
