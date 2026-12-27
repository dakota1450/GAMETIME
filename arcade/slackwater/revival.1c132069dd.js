// The book, as seen from the street. One look for each page already paid.
import { ITEMS } from 'slackwater/items.js';
import { DRESSMAKER } from 'slackwater/evenings.js';
import { PURL } from 'slackwater/tradedata.js';
import { F, SHORE } from 'slackwater/defs.js';
import { M, TAU } from 'slackwater/math.js';
import { pageAt, PAGES } from 'slackwater/pages.js';
import { dormer } from 'slackwater/townhouse.js';
export const LOOKS = [
  [41, 47, 'Quill has found the matches.'], [69.5, 50, 'Something has taken root upstairs.'], [54, 53, 'The lamps have grown skirts.'], [28, 47, 'Fresh paint. Mind your sleeve.'],
  [31, 56, 'The post comes under flags now.'], [52.5, 46, 'The bell has a hat.'], [57, 44, 'There is a run on bread.'], [41, 44, 'Somebody is up in the attic.'],
  [59.5, 45, 'The pump has got above itself.'], [70, 49, 'Gold leaf. Very thin.'], [54, 56, 'The quay has its evening clothes on.'], [31, 66, 'Word has reached the fishing fleet.'],
  [55, 49, 'The fish market has company.'], [99, 47, 'More keys. More windows.'], [52, 52, 'Sorrel had a few left over.'], [53, 46, 'Every light in the house.'],
];
export const turned = g => g.ever.towns.length ? pageAt(PAGES, g.stage) : g.page();
// The fourth byte of the picture tile. The surveyor keeps his old map.
export function finish(n, x, z, f) {
  if (n < 3 || z < 36 || z >= SHORE || x < 5 || x > 122) return 0;
  if (f === F.dirt || f === F.turf) {
    if (n < (x < 33 ? 8 : x < 62 ? 7 : x < 75 ? 6 : x < 91 ? 10 : 14)) return 0;
    if (n >= 15 && x >= 76 && x <= 86 && z >= 43 && z <= 50 && (x === 81 || z === 47)) return 2;
    if (x >= 62 && x <= 90 && (z === 51 || x === 63 || x === 88 || z === 42)) return 2;
    return 1;
  }
  if (f !== F.flag && f !== F.cobble) return 0;
  const due = z >= 55 ? 11 : z < 42 && (x < 45 || x > 59 || z < 39) ? 14 : x < 21 ? 9 : x < 33 ? 5 : x < 46 ? 3 : x < 60 ? 7 : x < 81 ? 8 : 12;
  return n < due ? 0 : n >= (z >= 55 ? 16 : x < 46 ? 14 : x < 60 ? 13 : 15) ? 3 : 2;
}
const paint = { yard: [9, 1.15, 1.55, 1.62], tavern: [4, 1.28, 1.05, 0.92], office: [8, 1.04, 1.26, 1.17], smith: [14, 1.65, 1.18, 1.06], pell: [14, 1.12, 1.35, 1.24], fenwick: [13, 1.55, 1.12, 1.04], sorrel: [12, 1.26, 1.38, 1.06] };
export function freshPaint(n, id) { const p = paint[id]; return p && n >= p[0] ? p.slice(1) : null; }
const gold = 0xf6b849, ink = 0x423044, sea = 0x248e88, red = 0xd44240, cream = 0xffebbb, sin = Math.sin, cos = Math.cos;
export function revivalGoods(def, lantern) {
  def('rooflight', b => {
    b.color(ink).lathe([[0.53, 0], [0.53, 0.54], [0.62, 0.61], [0.62, 0.69], [0.44, 0.76]], 8); lantern(b, 0.74, 3.6);
    for (let i = 0; i < 8; i++) b.color(cream).push(0, 0, 0, i * TAU / 8).at(0, 0.7, 0.46, q => q.cyl(0.05, 0.04, 0.81, 5)).pop();
    b.color(sea).lathe([[0.69, 1.52], [0.53, 1.68], [0.48, 1.91], [0.34, 2.12], [0.09, 2.28]], 8);
    b.color(gold, 0.16).lathe([[0.69, 1.45], [0.69, 1.54]], 8).lathe([[0.62, 0.65], [0.62, 0.74]], 8).at(0, 2.26, 0, q => q.sphere(0.14));
  });
  def('baytree', b => {
    b.color(sea).lathe([[0.31, 0], [0.4, 0.43], [0.4, 0.51], [0, 0.51]], 10); b.color(gold).lathe([[0.42, 0.41], [0.42, 0.49]], 10);
    b.color(ink).limb(0, 0.5, 0, 0, 1.32, 0, 0.08, 0.06, 6);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.44 - i * 0.043, y = 1.24 + i * 0.084;
      b.color([0x316346, 0x4e843e, 0x8aa836][i >> 2]).at(cos(a) * d, y, sin(a) * d, q => q.rock(0.43, i, 0.18, 1));
      for (const h of [-0.3, 0.3]) b.color(i % 2 ? cream : 0xff7062, 0.12).at(cos(a + h) * (d + 0.36), y + 0.17, sin(a + h) * (d + 0.36), q => q.sphere(0.11, { seg: 5, rings: 3 }));
    }
  });
  def('topsail', b => {
    for (const side of [-1, 1]) {
      const P = (u, h) => [0.07 + side * u * 1.48, 2.65 - u * (side < 0 ? 1.49 : 1.92) - h * (side < 0 ? 1.53 : 1.75), 0.32 * sin(u * Math.PI)];
      for (let i = 0; i < 5; i++) { const u = i / 5, v = u + 0.2; b.color(i === 3 ? red : cream).face([P(u, 0), P(u, 1 - u), P(v, 1 - v), P(v, 0)]); }
    }
  });
  def('buttontray', b => {
    b.color(ink).box(0.94, 0.08, 0.58);
    for (const a of [-1, 1]) b.color(gold).at(0, 0.07, a * 0.29, q => q.box(0.96, 0.055, 0.04)).at(a * 0.46, 0.07, 0, q => q.box(0.04, 0.055, 0.56));
    for (let j = -1; j <= 1; j++) for (const a of [-1, 1]) b.color(cream).at(j * 0.28, 0.08, a * 0.13, q => q.cyl(0.1, 0.1, 0.05, 10));
  });
  def('parishstall', b => {
    for (const a of [-1, 1]) b.color(ink).at(a * 0.73, 0, 0, q => q.box(0.09, 0.84, 0.48));
    b.color(0x327080).at(0, 0.28, 0, q => q.box(1.6, 0.42, 0.5)); b.color(0x8ab9af).at(0, 0.72, 0, q => q.box(1.9, 0.08, 0.68));
    for (let j = -3; j <= 3; j++) b.color(j % 2 ? sea : cream).at(j * 0.25, 0.56, 0.32, q => q.box(0.25, 0.2, 0.04));
  });
  def('buttoncounter', b => { b.color(ink).box(1.6, 0.6, 0.55); b.color(cream).at(0, 0.6, 0, q => q.box(1.72, 0.08, 0.65)); for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) b.color([gold, red, sea, cream][(i + j) % 4]).at(i * 0.25 - 0.62, 0.17 + j * 0.26, 0.28, q => q.sphere(0.11, { seg: 8, rings: 4, sz: 0.4 })); });
  def('booklight', b => { b.color(ink).lathe([[0.16, 0], [0.16, 0.1], [0.07, 0.19], [0.05, 1.15]], 8); b.color(gold).at(0, 1.08, 0, q => q.cyl(0.1, 0.19, 0.1, 8)); lantern(b, 1.18, 1.85); });
  def('windowbox', b => { b.color(sea).at(0, 0, 0, q => q.box(1.22, 0.24, 0.42, 0.04)); b.color(gold).at(0, 0.18, 0, q => q.box(1.26, 0.05, 0.45)); for (let i = 0; i < 11; i++) { const x = (i - 5) * 0.112, z = (i % 2 ? 1 : -1) * 0.13, y = 0.28 + sin(i * 4) * 0.065; b.color(i % 2 ? 0x458054 : 0x84a442).at(x, y, z, q => q.sphere(0.17, { seg: 5, rings: 3 })); b.color([red, cream, gold, 0xe85486][i % 4], 0.18).at(x, y + 0.13, z + 0.05, q => q.sphere(0.11, { seg: 6, rings: 4 })); } });
  def('bookspire', b => { b.color(gold, 0.16).lathe([[0.44, 0], [0.44, 0.09], [0.12, 0.36], [0.04, 1.6]], 8); b.at(0, 1.6, 0, q => q.sphere(0.1)); for (let i = 0; i < 3; i++) b.color([red, cream, sea][i], 0.14).face([[0, 1.52 - i * 0.19, 0], [0, 1.32 - i * 0.19, 0], [1.38 - i * 0.45, 1.52 - i * 0.19, 0.28]]); });
  def('attic', b => dormer(b, 0, 0, 0.4, 1.22, 0.69, sea, cream, ink, 73, { box: 1 }));
  def('spring', b => { b.color(0x686785).lathe([[0.91, 0], [0.94, 0.12], [0.78, 0.22], [0.88, 0.38]], 16); b.color(cream).lathe([[0.88, 0.38], [0.9, 0.47], [0.76, 0.47], [0.76, 0.36]], 16); b.color(0x37bac8, 0.24).lathe([[0.77, 0.4], [0, 0.4]], 16); b.color(gold).lathe([[0.12, 0.88], [0.25, 1.05], [0.1, 1.18]], 8); for (let i = 0; i < 6; i++) b.color(0x9aeafa, 0.35).push(0, 0, 0, i * TAU / 6).tube([[0, 1.14, 0], [0.21, 1.42, 0], [0.41, 1.36, 0], [0.54, 1.05, 0], [0.64, 0.4, 0]], 0.028, 4).pop(); });
  def('signal', b => { for (const x of [-3.9, 3.9]) { b.color(ink).limb(x, 0, 0, x, 3, 0, 0.065, 0.04, 6); b.color(gold).at(x, 3, 0, q => q.sphere(0.11)); } b.color(cream).limb(-3.9, 2.85, 0, 3.9, 2.85, 0, 0.025, 0.025, 4); });
  def('gilt', b => { for (const s of [-1, 1]) { b.color(gold, 0.22).limb(0, 2.15, 0, s * 2.94, -0.12, 0, 0.075, 0.075, 6); for (let i = 1; i <= 6; i++) b.color(i % 2 ? gold : cream, 0.15).at(s * i * 0.41, 1.94 - i * 0.318, 0, q => q.sphere(0.105, { seg: 6, rings: 4 })); } });
  def('paperlamp', b => { b.color(ink).cyl(0.11, 0.11, 0.55, 6); b.color(0xfff0ce, 0.74).lathe([[0.11, 0.05], [0.23, 0.16], [0.23, 0.39], [0.11, 0.5]], 8); b.color(gold).limb(0, 0, 0, 0, -0.16, 0, 0.02, 0.05, 5); });
}
const pennants = [[1.4, 0.28, 0.2], [1.4, 0.92, 0.29], [0.27, 1.1, 0.9], [1.2, 1.1, 0.96]];
const lamps = [[48.5, 53.5], [59.5, 53.5], [45.5, 39.5], [59.5, 39.5], [36.5, 53.5], [74.5, 53.5], [21.5, 53.5], [92.5, 53.5], [103.5, 53.5]];
const tubs = [[8, 35, 48], [8, 45, 48], [9, 11, 49], [9, 17, 49], [12, 23, 50], [12, 31, 50], [13, 46, 40], [13, 58, 40], [14, 94, 50], [14, 101, 50], [14, 105, 50], [14, 111, 50], [15, 64, 51], [15, 74, 51], [16, 46, 52], [16, 58, 52], [16, 79, 51], [16, 85, 51]];
const walks = [[5, 23, 32, 51.7, 3], [6, 36, 45, 52.5, 1], [8, 63, 76, 52.3, 4], [9, 10, 20, 53, 2], [10, 46, 51, 44, 0], [11, 49, 60, 55.3, 3], [12, 18, 26, 54.8, 0], [12, 67, 81, 55.5, 1], [13, 49, 57, 51.8, 2], [14, 94, 111, 52.4, 2], [15, 34, 44, 54.7, 4], [15, 73, 84, 53.3, 0], [16, 48, 55, 42.6, 1], [16, 59, 68, 55.9, 3], [16, 26, 35, 52.6, 2]];
const visitors = [[3, 39.2, 48.8, 3], [6, 26.4, 50.6, 0], [8, 72.4, 51.9, 1], [10, 25.1, 50.5, 4], [11, 38.5, 53.56, 2], [12, 29.4, 50.5, 1], [13, 77.5, 56.56, 4], [14, 55.5, 53.56, 0], [15, 50.5, 40.56, 3], [16, 67.3, 51.8, 2], [16, 43.5, 53.56, 1], [7, 55.48, 43.86, 0], [7, 57.5, 45.3, 1], [11, 48.4, 57, 2], [12, 31.2, 64, 3], [13, 57.55, 48.2, 2], [13, 55.45, 49.6, 4], [14, 100, 49.8, 0], [15, 48.7, 41.6, 3], [16, 51.9, 40.7, 4], [16, 52.6, 41, 1]];
export function revival(g, v, r, t, see, folk, looks, n) {
  const eve = v.scene.eve, put = (m, x, y, z, k = 1, a = 0, tint, up = 0) => r.draw(m, M.trs(x, y, z, a, 0, 0, k), 185, tint, 0, 0, 0, up), light = (x, z) => v.lamp(x, z, [1, 0.61, 0.24, 4.6], 0.25 + eve * 0.62, 0.2);
  const { 4: street, 8: loft, 12: parish, 15: wall } = g.evenings.past;
  if (street?.pick != null && see(66, 51.5, 3)) {
    for (let i = 0; i < (street.good ? 2 : 1); i++) { const x = 66.8 - i * 1.1; put(street.pick ? 'booklight' : 'table', x, 0, 51.5); if (street.pick) { put('paperlamp', x, 0.46, 51.65, 0.8); light(x, 51.5); } else put(ITEMS[i ? 'bread' : 'pie'].mesh, x, 0.52, 51.5, 0.85); }
  }
  if (loft?.pick != null && see(36.5, 36, 3)) {
    put('buttoncounter', 36.5, 0, 36.35); if (loft.good) put('balloons', 35.75, 0.6, 36.32, 0.7);
    if (g.hour >= 20.5) { folk(r, loft.pick ? DRESSMAKER : PURL.L, 36.5, 35.8, 0.12, 0, 0, t, { id: 188, wave: sin(t) > 0.6 }); light(36.5, 36.4); }
  }
  if (parish?.pick != null && see(60, 145, 4)) {
    const x = 58.5; put(parish.pick ? 'booklight' : ITEMS.deepbell.mesh, x, 0, 145); v.lamp(x, 145, [0.34, 0.96, 1, 6], 0.8, 0.3);
    if (parish.good) folk(r, { tall: 1 }, x - 1, 145, 0.4, 0, 0, t, { id: 189 });
  }
  if (wall?.pick != null) {
    const x = wall.pick ? 84 : 41; if (see(x, 57.5, 8)) for (const side of [-1, 1]) for (let i = 0; i < (wall.good ? 5 : 3); i++) {
      const X = x + side * (2 + i * 0.62 + (wall.pick && side > 0 && i > 1 ? 1.1 : 0)), it = ITEMS[wall.lights[(i * 2 + (side > 0 ? 1 : 0)) % wall.lights.length]];
      put('paperlamp', X, 0.32, 57.5, 0.9); if (it) put(it.mesh, X, 0.82, 57.5, it.obj ? 0.4 : 0.62); if (i % 2 === 0) light(X, 57.5);
    }
  }
  for (const [page, x, z] of [[1, 40.5, 47.48], [1, 52.5, 37.52], [4, 27.5, 49.6], [4, 69.5, 51.35], [11, 31.5, 57.5], [14, 97.5, 49.4], [14, 108.5, 49.4]]) if (n >= page && see(x, z, 2)) for (const s of [-1, 1]) { const X = x + s * (x === 31.5 ? 1.9 : 1.1); put('booklight', X, 0, z); light(X, z); }
  if (v.roofs.shop < 0.98 && see(69.5, 49, 5)) {
    const up = v.roofs.shop, x = 69.7, y = up * 0.5;
    if (n >= 2) for (const s of [-1, 1]) put('windowbox', x + s * 1.66, 2.22 + y, 51.28, 0.81, 0, null, up); if (n >= 10) { put('gilt', x, 3.02 + y, 51.55, 1, 0, null, up); put('bookspire', x, 5.05 + y, 49.5, 1.22, sin(t) * 0.15, null, up); }
    if (n >= 7 && Math.random() < 0.065) v.puffs?.push([67.8, 4.7, 47.9]);
    if (n >= 16) for (const X of [66.1, 73.25]) { put('rooflight', X, 2.12 + y, 49, 1.17, 0, null, up); if (eve > 0.2) light(X, 51.4); }
    put('signal', 69.5, 2 + y, 47.4, 1, 0, null, up); for (let i = 0; i < n; i++) put('sc_flag', 65.9 + i * 0.48, 4.86 + y, 47.41, 2.45, 0, pennants[i % 4], up);
  }
  if (n >= 3) for (const [x, z] of lamps) if (see(x, z)) put('windowbox', x, 0.72, z, 0.82);
  if (n >= 6 && see(52.5, 46.5)) put('bookspire', 52.5, 1.84, 46.5, 1, sin(t) * 0.2);
  if (n >= 7 && see(57.5, 43.5)) put('marketstall0', 57.94, 0, 43.5, 0.93, 0, [1, 1.65, 0.62]);
  if (n >= 8) for (const [page, x, y, z] of [[8, 42.8, 3.38, 46.8], [8, 40.8, 3.38, 46.8], [14, 98, 2.9, 48.9]]) if (n >= page && see(x, z, 3)) { put('attic', x, y, z); if (eve > 0.2) light(x, z); }
  if (n >= 9 && see(59.5, 45.5)) { put('spring', 59.5, 0, 45.5); for (let i = 0; i < 6; i++) { const a = TAU * i / 6, q = (t * 1.4 + i * 0.37) % 1, d = q * 0.65; r.part(59.5 + cos(a) * d, 1.18 + q * (1.65 - q * 2.4), 45.5 - sin(a) * d, 2, 0.85, 1, 1, 1, 1); } v.lamp(59.5, 45.5, [0.21, 0.8, 1, 3.6], 0.32 + eve * 0.4); }
  if (n >= 11) for (const x of [27.5, 35.5, 55.5, 70.5, 90.5, 104.5]) if (see(x, 57.5)) { put('booklight', x, 0.32, 57.5, 0.88); light(x, 57.5); }
  if (n >= 13 && see(56.5, 49.5)) put('marketstall1', 56.5, 0, 49.86, 0.85, 0, [1.5, 1, 1.42]);
  if (n >= 15) for (const x of [38.5, 43.5, 55.5, 77.5, 95.5]) { const z = x > 70 ? 56.5 : 53.5; if (see(x, z, 2)) for (const s of [-1, 1]) put('windowbox', x + 1.12 * s, 0, z, 0.94); }
  const free = (x, z) => !g.world.obj(x, z) && !g.world.roofed(x, z) && !g.world.wall(x, z) && finish(n, x, z, g.world.floor(x, z));
  for (const [page, x, z] of tubs) if (n >= page && see(x, z, 2) && free(x, z)) {
    const fade = Math.max(0, 1 - Math.hypot(x + 0.5 - g.player.x, z + 0.5 - g.player.z) * 0.84);
    put('baytree', x + 0.5, 0, z + 0.5, 1.12, x, null, fade); r.blob(x + 0.5, z + 0.5, 0.62, 0.9 * (1 - fade));
  }
  if (n >= 16 && eve > 0.2) for (const [x, z] of [[57, 44], [57, 49], [24, 50], [30, 50]]) if (see(x, z)) light(x, z);
  if (n >= 6 && see(75, 47, 16)) {
    const edge = g.world.rooms.shop.x1 + 2;
    if (n >= 15) for (const cx of [78, 84]) for (const cz of [45, 49]) {
      if (cx <= edge + 1 || !see(cx, cz, 2)) continue;
      for (const [x, z] of [[cx, cz - 1], [cx - 1, cz], [cx + 1, cz], [cx, cz + 1]]) if (free(x, z) === 1) put('flowbed', x + 0.5, 0, z + 0.5, 1.08);
      if (n >= 16 && free(cx, cz) === 1) { put('booklight', cx + 0.5, 0, cz + 0.5); light(cx + 0.5, cz + 0.5); }
    }
    for (let z = 43; z <= 50; z++) for (const x of [64, edge, 87]) {
      if ((x !== 64 && n < 10) || (x === 87 && (edge >= 86 || n < 15)) || !see(x, z) || free(x, z) !== 1) continue;
      put(z % 3 ? 'flowbed' : 'hedge', x + 0.5, 0, z + 0.5);
    }
  }
  if (g.hour <= 6 || g.hour >= 22 || !folk) return;
  const clear = (x, z) => see(x, z) && Math.hypot(x - g.player.x, z - g.player.z) > 0.74 && !g.town.list.some(f => !f.inn && Math.hypot(x - f.x, z - f.z) < 0.58);
  for (const [page, a, b, z, i] of walks) if (n >= page) {
    const q = t * 0.24 + a, x = a + (b - a) * (0.5 + 0.5 * sin(q)), speed = (b - a) * 0.12 * cos(q);
    if (clear(x, z)) folk(r, looks[i], x, z, Math.atan(speed * 9), x * 6, Math.abs(speed), t, { id: 180 + i, blink: (t + a) % 4 < 0.12, look: sin(q * 3) * 0.4 });
  }
  for (const [page, x, z, i] of visitors) if (n >= page && clear(x, z)) {
    const sit = g.world.obj(Math.floor(x), Math.floor(z))?.id === 'townbench';
    folk(r, looks[i], x, z, sit ? 0 : z === 45.3 ? 3 : sin(x) * 0.9, 0, 0, t, { id: 180 + i, sit, sweep: page === 3, eat: sit, blink: (t + x) % 4 < 0.12, look: sin(t * 0.7 + x) * 0.48, nod: sin(t * 1.5 + z) * 0.08 });
  }
}
