// What the camera can see: the ground window, the light in it, and everything standing on it.
import { wake, tell } from 'slackwater/workview.js';
import { houseMesh } from 'slackwater/tradegoods.js';
import { RW, RH } from 'slackwater/shaders.js';
import { F, FLOORS, WALLS, T, K, SHORE, daylight } from 'slackwater/defs.js';
import { OBJ, CROPS, ITEMS, MACH } from 'slackwater/items.js';
import { buildCell } from 'slackwater/worldmesh.js';
import { ROOMS, HOUSES, DOOR } from 'slackwater/world.js';
import { finish, freshPaint } from 'slackwater/revival.js';
import { SMOKE } from 'slackwater/townhouse.js';
import { machine, MOVES } from 'slackwater/machview.js';
import { decor, parts, front, porterDraw, MOVES2, WSIZE } from 'slackwater/decorview.js';
import { brewing, tended, bred, cabinet, MOVES3 } from 'slackwater/leafview.js';
import { yielding, MOVES4 } from 'slackwater/yieldview.js';
import { inventing, MOVES5 } from 'slackwater/inventview.js';
import { crafting, MOVES7 } from 'slackwater/craftview.js';
import { showing, MOVES6 } from 'slackwater/wareview.js';
import { M, hash, clamp, lerp } from 'slackwater/math.js';

const SOFT = new Set(['tuftsea', 'tuftdry', 'ling', 'eelgrass', 'wrackbits', 'pebbles', 'shellbits', 'tubeworm', 'wormcast', 'rubble']);
const tint = (m, S) => !S ? null : m[0] === 't' && m.startsWith('tuft') ? S.tuft : m === 'ling' || m === 'thrift' ? S.ling : m.startsWith('ivy') ? S.leaf : null;
const HALF = Math.PI / 2, N = RW * RH, OPEN = 0.865, SHUT = 0.5, FR = Math.fround, DOPEN = Math.pow(FR(OPEN), 1.36), DSHUT = Math.pow(FR(SHUT), 1.36);
export class View {
  constructor(renderer, world) {
    this.r = renderer; this.world = world;
    this.tiles = new Uint8Array(N * 4); this.map = new Uint8Array(N * 4); this.amb = new Float32Array(N * 4); this.src = new Float32Array(N * 3); this.air = new Float32Array(N);
    this.dl = {}; daylight(9, 'clear', this.dl); this.puffs = []; this.thin = new Map(); this.shakes = new Map(); this.page = 0; this.roofs = { shop: 0, work: 0, home: 0 }; this.beam = 0;
    this.scene = { x: 0, z: 0, rx: 0, rz: 0, time: 0, tiles: this.tiles, map: this.map, amb: this.amb, ink: [0.1, 0.07, 0.15], haze: [0.35, 0.3, 0.4], sky: [0.3, 0.3, 0.33], partSky: [0.3, 0.3, 0.33], sun: [0.5, 0.45, 0.4], sunD: [0.5, 0.5, 1], fog: [0.5, 0.5, 0.6, 0], tide: 0.8, under: 0, wet: 0, eve: 0, snow: [0, 1.16], litA: [0, 0, 0, 0], litB: [0, 0, 0], ripples: new Float32Array(32), pushes: new Float32Array(32), slip: [0, 0], punch: [0, 0, 0, 0], tone: 2.4, hour: 9, dial: [52.5 * T, 46.5 * T, 6, 6], win: [0, 0, 0, 0], air: [0, 0] };
  }
  setWorld(w) { this.page = 0; this.world = w; for (const k of [...this.r.cells.keys()]) this.r.dropCell(k); this.thin.clear(); this.shakes.clear(); }

  // The year turns over at night: four soils recut, the leaves gone over with a different ink, and snow if it is time for it.
  season(S) { if (this.sn === S) return; this.sn = S; const c = v => [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; this.scene.litA = [...c(S.lit[0]), S.lit[2]]; this.scene.litB = c(S.lit[1]); this.r.repaint(S.pal); }
  // env: { hour, weather, tide, under (0..1), wet (0..1), season }
  update(x, z, time, dt, env, snap) {
    const s = this.scene, w = this.world; s.x = x; s.z = z; s.time = time; s.rx = Math.floor(x) - RW / 2; s.rz = Math.floor(z) - RH / 2;
    if (env.season) this.season(env.season); const d = env.cave ? CAVE : daylight(env.hour, env.weather, this.dl, env.season), k = snap ? 1 : 1 - Math.exp(-dt * 2.4), u = env.under, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    for (const c of ['sky', 'sun', 'ink', 'haze']) for (let i = 0; i < 3; i++) s[c][i] = lerp(s[c][i], d[c][i] * (env.tint && c !== 'ink' ? env.tint[i] : 1), k);
    s.sunD = d.sunD; s.eve = lerp(s.eve, d.eve, k); s.tide = env.tide; s.under = u; s.wet = lerp(s.wet, env.wet, k); s.partSky = mix(s.sky, s.sky.map((v, i) => v + s.sun[i] * 0.5), 1);
    const sno = env.season?.snow ? env.weather === 'snow' ? 1 : 0.8 : 0; s.snow[0] = lerp(s.snow[0], sno, snap ? 1 : 1 - Math.exp(-dt * 0.5)); s.snow[1] = 1.16 + 1.3 * Math.max(this.roofs.shop, this.roofs.work, this.roofs.home); const foggy = env.weather === 'fog' ? 0.43 + (env.thick || 0) : env.weather === 'snow' ? 0.1 : env.weather === 'rain' ? 0.13 : env.weather === 'storm' ? 0.2 : 0.02; s.fog = [s.haze[0] * 0.8 + s.sky[0] * 0.5, s.haze[1] * 0.8 + s.sky[1] * 0.6, s.haze[2] * 0.8 + s.sky[2] * 0.7, lerp(s.fog[3], foggy, k)]; if (u > 0) { const q = Math.max(0.12, s.sky[1] * 3); s.fog = [lerp(s.fog[0], 0.03 * q, u), lerp(s.fog[1], 0.13 * q, u), lerp(s.fog[2], 0.2 * q, u), lerp(s.fog[3], 0.1, u)]; }
    s.hour = env.hour % 24; if (env.dial) { s.dial[2] = env.dial[0]; s.dial[3] = env.dial[1]; } const lowSun = clamp(1.15 - Math.abs(s.sunD[2] - 0.62) * 2.2) * clamp(Math.max(...s.sun) * 2.2), cl = { clear: 0.62, grey: 0.3, rain: 0, storm: 0, fog: 0, snow: 0.1 }[env.weather]; s.air[0] = lerp(s.air[0], cl, k); s.air[1] = lerp(s.air[1], u > 0.5 ? 0.8 : lowSun * (env.weather === 'clear' ? 0.34 : env.weather === 'fog' ? 0.5 : 0.12), k); const SR = w.rooms?.shop; if (SR) s.win = [SR.x0 + 0.1, SR.x1 + 0.9, SR.z1 + 1, 1 + (this.finish || 0)];
    const t = this.tiles, m = this.map, air = this.air, p = this.eye || { x, z }, W = w.walls, B = w.bed; let o = 0;
    for (let j = 0; j < RH; j++) for (let i = 0; i < RW; i++, o++) {
      const tx = s.rx + i, tz = s.rz + j, wl = w.wall(tx, tz), rf = w.roofed(tx, tz), q = o * 4; t[q] = w.floor(tx, tz); t[q + 1] = wl; t[q + 2] = 255; const work = t[q + 3] = !rf && !wl && this.page ? finish(this.page, tx, tz, t[q]) : 0;
      if (this.finish && SR && t[q] === F.plank && tx >= SR.x0 && tx <= SR.x1 && tz >= SR.z0 && tz <= SR.z1) t[q + 3] = 8 + this.finish + (tx === SR.x0 ? 16 : tx === SR.x1 ? 32 : 0) + (tz === SR.z0 ? 64 : tz === SR.z1 ? 128 : 0);
      if (work === 1) t[q] = F.turf; else if (work && (t[q] === F.dirt || t[q] === F.turf)) t[q] = F.cobble;
      m[q] = clamp(w.bedAt(tx, tz)) * 255; const so = w.solidAt(tx, tz); m[q + 1] = (wl ? 1.2 : w.in(tx, tz) ? w.tall[tz * 128 + tx] : 0) * 63.75; m[q + 2] = rf ? 255 : 0; air[o] = wl || so ? SHUT : OPEN;
    }
    this.src.fill(0);
    if (w.seen) { const vx = 13, vz = 8, x0 = Math.floor(p.x), z0 = Math.floor(p.z); for (let j = -vz; j <= vz; j++) for (let i = -vx; i <= vx; i++) if (w.in(x0 + i, z0 + j) && i * i / 169 + j * j / 64 < 1) w.seen[(z0 + j) * 128 + x0 + i] = 1; }
    // daylight comes in at the windows
    const day = Math.max(0, s.sky[1] + s.sun[1] * 0.45); if (w.rooms) for (const k2 of ['shop', 'work', 'home']) { const R = w.rooms[k2]; if (!R) continue; for (let gx = R.x0; gx <= R.x1; gx++) for (const gz of k2 === 'shop' ? [R.z1, R.z0] : [R.z1, R.z0]) this.glow(gx + 0.5, gz + 0.5, day * 0.72, day * 0.66, day * 0.62); }
    let budget = this.r.cells.size < 4 || snap ? 99 : 2; const x0 = Math.floor((x - RW / 2) / 16), x1 = Math.floor((x + RW / 2) / 16), z0 = Math.floor((z - RH / 2) / 16), z1 = Math.floor((z + RH / 2) / 16);
    for (const key of w.dirtyMesh) if (this.r.cells.has(key)) { const [mx, mz] = key.split(',').map(Number); this.r.setCell(key, buildCell(w, mx, mz)); } w.dirtyMesh.clear();
    for (let mz = z0; mz <= z1; mz++) for (let mx = x0; mx <= x1; mx++) { const key = mx + ',' + mz; if (!this.r.cells.has(key) && budget-- > 0) this.r.setCell(key, buildCell(w, mx, mz)); }
    if (this.r.cells.size > 60) for (const [key, c] of this.r.cells) if (performance.now() - c.seen > 8000) this.r.dropCell(key);
  }
  glow(x, z, r, g, b) { const i = Math.floor(x) - this.scene.rx, j = Math.floor(z) - this.scene.rz; if (i < 0 || j < 0 || i >= RW || j >= RH) return; const o = (j * RW + i) * 3, s = this.src; s[o] = Math.max(s[o], r); s[o + 1] = Math.max(s[o + 1], g); s[o + 2] = Math.max(s[o + 2], b); }
  lamp(x, z, L, k = 1, skip = 0.5) { this.r.light(x, z, L[3], L[0] * k, L[1] * k, L[2] * k, skip); const a = 0.27 * k; this.glow(x, z, L[0] * a, L[1] * a, L[2] * a); }
  // Light runs from tile to tile and loses a little each time. Two sweeps each way; a row with nothing lit in it or beside it is stepped over.
  flood() {
    const s = this.src, a = this.air, out = this.amb, hot = this.hot ||= new Uint8Array(RH + 2), R = RW * 3; hot.fill(0); for (let j = 0; j < RH; j++) for (let o = j * R, e = o + R; o < e; o++) if (s[o] > 0) { hot[j + 1] = 1; break; }
    const row = (j, dir) => {
      const up = j - dir, first = dir > 0 ? 0 : RW - 1, has = up >= 0 && up < RH && hot[up + 1]; if (!hot[j + 1] && !has) return; hot[j + 1] = 1;
      for (let n = 0, i = first; n < RW; n++, i += dir) {
        const o = (j * RW + i) * 3, k = a[j * RW + i], d = k > 0.7 ? DOPEN : DSHUT; let r = s[o], g = s[o + 1], b = s[o + 2], p, v;
        if (n) { p = o - dir * 3; v = FR(s[p] * k); if (v > r) r = v; v = FR(s[p + 1] * k); if (v > g) g = v; v = FR(s[p + 2] * k); if (v > b) b = v; }
        if (has) {
          p = (up * RW + i) * 3; v = FR(s[p] * k); if (v > r) r = v; v = FR(s[p + 1] * k); if (v > g) g = v; v = FR(s[p + 2] * k); if (v > b) b = v;
          if (i) { v = FR(s[p - 3] * d); if (v > r) r = v; v = FR(s[p - 2] * d); if (v > g) g = v; v = FR(s[p - 1] * d); if (v > b) b = v; }
          if (i < RW - 1) { v = FR(s[p + 3] * d); if (v > r) r = v; v = FR(s[p + 4] * d); if (v > g) g = v; v = FR(s[p + 5] * d); if (v > b) b = v; }
        }
        s[o] = r; s[o + 1] = g; s[o + 2] = b;
      }
    };
    for (let it = 0; it < 2; it++) { for (let j = 0; j < RH; j++) row(j, 1); for (let j = RH - 1; j >= 0; j--) row(j, -1); }
    for (let o = 0, q = 0; q < N * 4; o += 3, q += 4) { out[q] = s[o]; out[q + 1] = s[o + 1]; out[q + 2] = s[o + 2]; out[q + 3] = 1; }
  }
  lightAt(x, z) { const i = Math.floor(x) - this.scene.rx, j = Math.floor(z) - this.scene.rz; if (i < 0 || j < 0 || i >= RW || j >= RH) return 0; const o = (j * RW + i) * 4; return Math.max(this.amb[o], this.amb[o + 1], this.amb[o + 2]); }

  objects(time, hover, g) {
    this.g = g; const w = this.world, s = this.scene, r = this.r, HX = r.W / T / 2, HZ = r.H / T / 2, x0 = Math.floor(s.x - HX - 9), x1 = s.x + HX + 9, z1 = s.z + HZ + 9;
    for (let z = Math.floor(s.z - HZ - 9); z <= z1; z++) for (let x = x0; x <= x1; x++) { const o = w.obj(x, z); if (!o) continue; this.object(x, z, o, time, hover && hover.x === x && hover.z === z, Math.abs(x + 0.5 - s.x) < HX + 1.6 && z > s.z - HZ - 1.6 && z < s.z + HZ + 3.4); }
    const hx = HX + 1, hz = HZ + 2; for (const [, c] of r.cells) for (const d of c.deco) if (Math.abs(d.x - s.x) < hx && Math.abs(d.z - s.z) < hz && (d.wall || !this.tiles[((Math.floor(d.z) - s.rz) * RW + Math.floor(d.x) - s.rx) * 4 + 3])) r.draw(d.mesh, M.trs(d.x, d.y || 0, d.z, d.ry, 0, d.y ? Math.sin(time * 1.3 + d.x * 2) * 0.012 : 0, d.s), SOFT.has(d.mesh) ? 1 : 2, d.z < 60 || d.z > 200 ? tint(d.mesh, this.sn) : null);
    const see = (x, z, a, b) => Math.abs(x - s.x) < HX + a && z - s.z > -HZ - 1 && z - s.z < HZ + b;
    for (const b of w.big) if (see(b.x, b.z, 7, 4)) r.draw(b.mesh, M.trs(b.x, 0, b.z, 0, 0, 0, b.s || 1), 60 + Math.floor(b.x) % 9);
    HOUSES.forEach((H, i) => { if (H.id === 'h2' && g?.night29?.id === 8) return; const cx = H.x + H.w / 2, cz = H.z + H.d / 2; if (!see(cx, H.z + H.d, H.w / 2 + 2, 9)) return; const open = H.shut && (g?.stage || 0) >= H.shut; r.draw(houseMesh(g, H.id) || 'house_' + H.id + (open ? '_open' : ''), M.trs(cx, 0, cz), 80 + i, freshPaint(this.page, H.id), 0, g?.hotHouse === H.id ? 3 : 0); const dx = H.x + H.door + 0.5; if ((!H.shut || open) && s.eve > 0.3 && H.id !== 'light') { const k = (s.eve - 0.3) * 1.2; this.lamp(dx, H.z + H.d + 0.7, [1.0, 0.62, 0.28, 4.8], k, 0.2); this.glow(cx, H.z + H.d + 0.5, 0.2 * k, 0.12 * k, 0.05 * k); } const sm = SMOKE[H.id]; if (sm && (!H.shut || open) && Math.random() < 0.05 && see(cx, cz, 4, 4)) this.puffs.push([cx + sm[0], sm[1], cz + sm[2], 1]); if (H.glow) this.lamp(H.x + 1.2, H.z + H.d + 0.3, [1.0, 0.42, 0.14, 3.6], 0.7 + 0.12 * Math.sin(time * 11), 0.2); });
    // the Light, when it is lit
    const L = HOUSES[11]; if (g?.lit && s.eve > 0.3 && see(L.x + 2, L.z + 4, 30, 30)) { const a = time * 0.5; this.lamp(L.x + 2 + Math.cos(a) * 9, L.z + 8 + Math.sin(a) * 9, [1.0, 0.85, 0.5, 11], 0.7 * s.eve, 0.1); r.draw('lightbeam', M.trs(L.x + 2, 5.45, L.z + 2, 0, 0, 0, 0.9 + 0.2 * Math.sin(a * 2)), 91, null, 0, 0, 1); }
    // your own roofs lift when you are under them
    const e = this.eye, inn = e && ['home', 'work', 'shop'].some(k => { const R = w.rooms[k]; return R && e.x > R.x0 - 0.6 && e.x < R.x1 + 1.6 && e.z > R.z0 - 0.6 && e.z < R.z1 + (k === 'shop' ? 1.7 : 1.5); }); for (const k of ['home', 'work', 'shop']) { const R = w.rooms[k]; if (!R) continue; let v = this.roofs[k]; v = clamp(v + ((inn || g?.peek ? 1 : 0) - v) * 0.14); this.roofs[k] = v; const lv = w.lv[k], cx = (R.x0 + R.x1 + 1) / 2, cz = (R.z0 + R.z1 + 1) / 2; if (v < 0.98 && see(cx, cz + 3, 13, 9)) r.draw(`roof_${k}${!lv && g?.ruin?.() ? 'x' : k === 'shop' && this.page >= 13 ? 'red' + lv : lv}`, M.trs(cx, v * 0.5, cz), 100 + 'shw'.indexOf(k[0]) * 3, null, 0, 0, 0, v); }
    if (w.rooms.shop) front(this, r, g, time); if (g?.works?.man) porterDraw(this, r, g.works.man, time);
  }
  shake(x, z, t) { this.shakes.set(x + ',' + z, t); }
  object(x, z, o, time, hover, near) {
    const d = OBJ[o.id]; if (!d) return; const r = this.r, g = this.g, h = hash(x, z, 9), loose = d.pick || d.critter, cx = x + 0.5 + (loose ? (hash(x, z, 21) - 0.5) * 0.4 : 0), cz = z + 0.5 + (loose ? (hash(x, z, 22) - 0.5) * 0.4 : 0), key = x + ',' + z;
    if (d.hang) { if (near) this.hung(x, z, o, d, time, hover); return; }
    if (o.id === 'crop') { const c = CROPS[o.c], st = o.g >= c.days ? 3 : Math.min(2, Math.floor(o.g / c.days * 3)); if (st === 3 && c.light) this.lamp(cx, cz, c.light, 0.9 + 0.1 * Math.sin(time * 2 + h * 9), 0.3); if (!near) return; const sh = this.wob(key, time), sd = g?.seeds9?.S[o.c], big = 1 + (sd ? sd.h * 0.055 : 0); if (sd) bred(this, r, cx, cz, x, z, o, sd, st, time, h); r.draw(o.c + st, M.trs(cx, 0, cz, c.front ? (h - 0.5) * 0.7 : h * 6, 0, sh[0], big + sh[1], big - sh[1], big + sh[1]), 3 + (x * 7 + z * 13) % 40, o.dry ? [0.8, 0.72, 0.6] : null, sh[2], hover ? 3 : 0); if (o.cl || o.fd > 0) tended(this, r, cx, cz, o, time, 3 + (x * 7 + z * 13) % 40, h); return; }
    if (g?.night29?.id === 4 && d.light && g.night29.spots.some(q => q.kind === 'oil' && q.x === cx && q.z === cz)) return;
    if (d.light && !(d.night && this.scene.eve < 0.35 && o.id !== 'streetlamp') && !(o.id === 'streetlamp' && g?.life && !g.life.glowOf(x, z)) && !(d.id === 'pierlamp' && !g?.pier)) { const f = d.flame || d.smoke ? 0.92 + 0.06 * Math.sin(time * 9 + h * 50) + 0.04 * Math.sin(time * 23 + h * 90) : 0.95 + 0.05 * Math.sin(time * 1.6 + h * 30), k = f * (o.id === 'streetlamp' && g?.life ? g.life.glowOf(x, z) : d.night ? this.scene.eve : 1) * (MACH[o.id] && !o.q?.length && !o.tray && !d.passive && o.id !== 'broodlamp' ? 0 : 1); if (k > 0.01) this.lamp(cx, cz + (o.id === 'pierlamp' ? 0.1 : 0.15), d.light, k, d.solid ? 0.55 : 0.4); }
    if (!near) return; if (d.r && !d.floor) r.blob(cx, cz, d.r * 1.25, d.r > 0.15 ? 1 : 0.55);
    const [lean, sq, fl] = this.wob(key, time), id = d.light ? 203 + ((x + z) & 1) : 3 + ((x * 7 + z * 13) % 50 + 50) % 50, wild = !d.mine && !d.use && !o.fixed, sc = loose ? (z >= SHORE && d.pick ? 0.92 : 0.7) + h * 0.16 : wild && d.tool ? 0.86 + h * 0.34 : 1, ry = loose ? h * 6.28 : wild && d.tool && !d.loot && o.id !== 'ribs' ? (h - 0.5) * 1.2 : (o.ry || 0) * HALF;
    let mesh = o.id === 'plinth9' ? 'plinth_' + o.k + (g?.asks9?.pl[o.k] ? '_lit' : '') : o.id === 'oddthing' ? 'odd_' + o.odd : o.id === 'marketstall' ? 'marketstall' + (o.v || 0) : o.id === 'wreckchest' && o.open ? 'chestopen' : o.id === 'winze' && !o.open ? 'winze_shut' : d.mesh, y = o.id === 'oddthing' ? -0.62 + (o.n || 0) * 0.15 + Math.max(0, 0.25 - (time - (o._u ?? -9))) * 0.5 : 0; if (o.id === 'oddthing' && o.odd === 'bath') r.draw('odd_arm', M.trs(cx - 0.1, y + 0.36, cz, Math.sin(time * 0.9) * 0.6, 0, Math.sin(time * 2.1) * 0.16), id, null, fl, hover ? 3 : 0); if (d.critter) { const run = Math.sin(time * 1.3 + h * 20); r.draw(mesh, M.trs(cx + run * 0.12, Math.abs(Math.sin(time * 9 + h * 5)) * 0.02 * (run > 0.4 ? 1 : 0), cz, h * 6 + run * 0.5, 0, lean, 0.66), id, null, fl, hover ? 3 : 0); return; }
    if (d.pick && near && z >= SHORE && !o.fixed) this.glint(o, cx, y, cz, h, time, d);
    if (o.id === 'crab') return; const mood = d.use || d.mine ? wake(this, r, x, z, o, d, time) : null, sm = sq + (mood ? mood.sq : 0); r.draw(mesh, M.trs(cx, y, cz, ry, 0, lean + (mood ? mood.lean : 0), sc * (1 + sm), sc * (1 - sm), sc * (1 + sm)), id, null, fl, hover ? 3 : 0);
    if (o.id === 'raftstall') r.draw('raftstall_' + (o.v || 0), M.trs(cx, 0, cz), id + 1, null, fl, hover ? 3 : 0); if (o.id === 'cage' && g?.voy) { const s = Math.sin(time * 1.1) * 0.012; r.draw('minelamp', M.trs(cx + 0.62, 0, cz + 0.3, 0, 0, s), id + 2); }
    if (d.tree) { const p = this.eye, hid = p && Math.abs(p.x - cx) < 1.05 && p.z < cz - 0.05 && p.z > cz - 2.6 ? 0.62 : 0; let v = this.thin.get(key) || 0; v += (hid - v) * 0.16; if (v < 0.01 && !hid) this.thin.delete(key); else this.thin.set(key, v); r.draw(o.id === 'blackoaktree' ? 'blackoaktree_top' : o.id + 'top', M.trs(cx, 0, cz, 0, 0, lean * 0.8 + Math.sin(time * 0.9 + x) * 0.015, sc * (1 + sq), sc * (1 - sq), sc * (1 + sq)), id, o.id === 'pine' ? null : this.sn?.leaf, fl, hover ? 3 : 0, 0, v); }
    if (o.id === 'fence') { const s2 = this.world.obj(x, z + 1); if (s2?.id === 'fence') r.draw('fencez', M.trs(cx, 0, cz), id); const e2 = this.world.obj(x + 1, z); if (e2?.id === 'fence') r.draw('fencez', M.trs(cx, 0, cz, Math.PI / 2), id); }
    if (d.flame) this.flame(cx + d.flame[0], d.flame[1], cz + d.flame[2] + 0.02, d.flame[3], time, h * 40, id);
    if (d.slots && o.w) this.wares(o, d, cx, cz, x, z, id, time, ry);
    if (MOVES.has(o.id)) machine(this, r, cx, cz, x, z, o, d, time, id, fl, hover); if (MOVES2.has(o.id)) decor(this, r, cx, cz, x, z, o, d, time, id, fl); if (o.id === 'seedcab') cabinet(this, r, cx, cz, x, z, o, time, id); if (MOVES3.has(o.id)) brewing(this, r, cx, cz, x, z, o, d, time, id, fl); if (MOVES4.has(o.id)) yielding(this, r, cx, cz, x, z, o, d, time, id, fl); if (MOVES5.has(o.id)) inventing(this, r, cx, cz, x, z, o, d, time, id, fl); if (MOVES6.has(o.id)) showing(this, r, cx, cz, x, z, o, time, id, fl); if (MOVES7.has(o.id)) crafting(this, r, cx, cz, x, z, o, time, id, fl); if (o.pt?.length) parts(this, r, cx, cz, o, time, id); if (mood) tell(this, r, cx, cz, x, z, o, d, time, id, mood, hover);
    if (o.id === 'tidebell') { const since = time - (g?.bellT ?? -99); r.draw('tidebellbody', M.trs(cx, 1.62, cz, 0, 0, since < 7 ? Math.sin(since * 5.2) * 0.5 * Math.exp(-since * 0.42) : Math.sin(time * 0.7) * 0.015), id + 3); }
    if (o.id === 'vent' && Math.random() < 0.25) g?.fx.add({ x: cx + (Math.random() - 0.5) * 0.2, y: 0.3, z: cz, vx: (Math.random() - 0.5) * 0.3, vy: 1.6 + Math.random(), vz: 0, g: -0.5, life: 1.1, s: 2 + Math.random() * 2, c: 0xb8f4f0, k: 1 }); if (o.id === 'digspot' && Math.random() < 0.02) g?.fx.add({ x: cx, y: 0.05, z: cz, vx: 0, vy: 0.7, vz: 0, g: 0.6, life: 0.6, s: 2, c: 0xe8f4ff, k: 1 });
    if (d.smoke && Math.random() < (MACH[o.id] && !o.q?.length ? 0 : 0.05)) this.puffs.push([cx + d.smoke[0], d.smoke[1], cz + d.smoke[2]]);
  }
  // Goods on display: big enough to want, heaped when there are plenty, with a ticket in front.
  wares(o, d, cx, cz, x, z, id, time, turn) {
    const r = this.r, c = Math.cos(turn), sn = Math.sin(turn), shop = this.g?.shop; for (let i = 0; i < d.slots; i++) {
      const s = o.w[i], a = d.at[i], X = cx + a[0] * c + a[2] * sn, Z = cz - a[0] * sn + a[2] * c, j = o._j?.[i] !== undefined ? time - o._j[i] : 9; if (!s) { const was = o.keep?.[i] || o.was?.[i]; if (was && shop) r.draw('tagempty', M.trs(X, a[1] + 0.01, Z + 0.1), id + 60 + i); continue; }
      const it = ITEMS[s.id], pop = j < 0.5 ? Math.sin(j * 26) * Math.exp(-j * 8) * 0.4 : 0, big = it.furniture ? 0.42 : WSIZE[s.id] || 1, k = 0.92 * (d.ws || 1) * big * (1 + pop * 0.5), n = Math.min(3, Math.ceil(s.n / 3)), drop = j < 0.12 ? (0.12 - j) * 2 : 0, h = hash(i, x, z) - 0.5;
      for (let q = n - 1; q >= 0; q--) { const b = q ? 0.86 : 1, ox = q === 1 ? -0.085 : q === 2 ? 0.09 : 0, oz = q ? -0.085 : 0.02; r.draw(it.mesh, M.trs(X + ox * (d.ws || 1), a[1] + drop + (q ? 0.012 : 0), Z + oz * (d.ws || 1), h * 0.6 + q * 1.9, 0, 0, k * b * (1 + pop), k * b * (1 - pop), k * b * (1 + pop)), id + 60 + i, null, j < 0.08 ? 0.6 : 0, 0); }
      if (shop) { const t = shop.tag(s.id); r.draw(t > 1.02 ? 'taghigh' : t < 0.98 ? 'taglow' : 'tag', M.trs(X + 0.02, a[1], Z + 0.13 * (d.ws || 1) + 0.03, h * 0.2, 0, 0, Math.min(1, 0.55 + (d.ws || 1) * 0.45)), id + 70 + i); }
      if (s.q) this.sparkle(X, a[1] + 0.24, Z, s.q, time, i + x * 3); if (it.tags.includes('light') && j > 0.5) this.glow(X, Z + 0.6, 0.16, 0.12, 0.07);
    }
  }
  // Things on the walls. They live on the wall's own tile and lean out over the floor in front of it.
  hung(x, z, o, d, time, hover) {
    const r = this.r, g = this.g, h = hash(x, z, 9), cx = x + 0.5, cz = z + 1.03, key = x + ',' + z, id = 3 + ((x * 7 + z * 13) % 50 + 50) % 50, [lean, sq, fl] = this.wob(key, time), drop = o._p !== undefined && time - o._p < 0.35 ? Math.exp(-(time - o._p) * 12) * Math.sin((time - o._p) * 40) * 0.12 : 0;
    if (d.light) this.lamp(cx, cz + 0.35, d.light, 0.94 + 0.06 * Math.sin(time * 2.2 + h * 30), 0.3); r.draw(d.mesh, M.trs(cx, sq * 0.2, cz, 0, 0, lean * 0.5 + drop, 1 + sq, 1 - sq, 1), id, null, fl, hover ? 3 : 0);
    if (d.slots && o.w) this.wares(o, d, cx, cz, x, z, id, time, 0); if (MOVES2.has(o.id)) decor(this, r, cx, cz, x, z, o, d, time, id, fl);
  }
  // Wet things catch the light, and good things catch more of it. Once in a while each, so that the whole beach is never winking at once.
  glint(o, x, y, z, h, time) { const p = this.eye, v = ITEMS[o.id.slice(2)]?.value || 8, d = p ? Math.hypot(p.x - x, p.z - z) : 9; if (d > 15) return; const u = (time * (v > 60 ? 0.34 : 0.21) + h * 17.3) % 1; if (u > 0.13) return; const k = Math.sin(u / 0.13 * Math.PI), s = (v > 60 ? 7 : 4.6) * k, [a, b, c] = v > 60 ? [1, 0.82, 0.36] : [1, 0.97, 0.86], X = x + (hash(h * 99, 1) - 0.5) * 0.14, Y = y + 0.2; this.r.part(X, Y, z + 0.12, s * 0.5, a, b, c, 1, 1); for (let i = 1; i < 4; i++) { const q = i * 0.045 * k, w = s * (0.42 - i * 0.09); this.r.part(X + q, Y, z + 0.12, w, a, b, c, 1 - i * 0.2, 1); this.r.part(X - q, Y, z + 0.12, w, a, b, c, 1 - i * 0.2, 1); this.r.part(X, Y + q, z + 0.12, w, a, b, c, 1 - i * 0.2, 1); this.r.part(X, Y - q, z + 0.12, w, a, b, c, 1 - i * 0.2, 1); } }
  sparkle(x, y, z, q, time, ph) { const u = (time * 0.7 + ph * 0.37) % 1; if (u < 0.35) this.r.part(x + Math.sin(ph * 7) * 0.16, y + Math.cos(ph * 5) * 0.1, z + 0.1, 3 * Math.sin(u / 0.35 * Math.PI), q > 1 ? 1 : 0.8, q > 1 ? 0.85 : 0.9, q > 1 ? 0.4 : 1, 1, 1); }
  wob(key, time) { const sh = this.shakes.get(key); if (sh === undefined) return NOWOB; const a = time - sh; if (a > 0.5) { this.shakes.delete(key); return NOWOB; } const e = Math.exp(-a * 9); return [Math.sin(a * 46) * e * 0.2, Math.sin(a * 38) * e * 0.12, a < 0.07 ? 0.75 : 0]; }
  flame(x, y, z, s, time, ph, id, tint) { const k = 1 + 0.12 * Math.sin(time * 13 + ph) + 0.08 * Math.sin(time * 29 + ph * 2), lean = Math.sin(time * 6.3 + ph) * 0.14 + Math.sin(time * 2.1 + ph) * 0.06; this.r.draw('flame', M.trs(x, y, z, Math.sin(time * 5 + ph) * 0.5, 0, lean, s * (2 - k), s * k, s * (2 - k)), id, tint, 0); }
}
const NOWOB = [0, 0, 0], CAVE = { sky: [0.058, 0.062, 0.1], sun: [0, 0, 0], ink: [0.03, 0.025, 0.06], haze: [0.12, 0.13, 0.2], sunD: [0.5, 0.5, 1], eve: 1 };
