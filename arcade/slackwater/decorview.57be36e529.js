// What moves in a well-kept shop, and the whole of the front of it.
import { M, clamp, lerp, hash, TAU } from 'slackwater/math.js';
import { Builder, KIND } from 'slackwater/mesh.js';
import { ITEMS } from 'slackwater/items.js';
import { DOOR } from 'slackwater/world.js';
import { BOARDS, AWN, DOORS, LAMPS } from 'slackwater/decor.js';
import { write } from 'slackwater/townhouse.js';
const sin = Math.sin, cos = Math.cos, HP = Math.PI / 2, PI = Math.PI;
export const WSIZE = { figurehead: 0.85, automaton: 0.85, bridal: 0.95, soldier: 1.1, marbles: 1.1 };
export const MOVES2 = new Set(['till', 'bellbuoy', 'shipwheel', 'cuckoo', 'orrery', 'giantclam', 'fountain', 'jellyjar', 'tentacle', 'smallrift', 'chandelier', 'chime', 'piano', 'rostrum', 'oven', 'dyevat', 'candler', 'glasser', 'stamper', 'organ2', 'packer', 'riftengine']);
const PLANET = [[0.17, 2.1, [1.6, 0.9, 0.5], 0.7], [0.24, 1.3, [0.5, 0.9, 1.6], 1], [0.31, 0.85, [1.5, 0.6, 0.5], 0.85], [0.37, 0.5, [0.7, 1.4, 1.1], 1.25]], DYE = [[0.9, 0.22, 0.24], [0.24, 0.38, 0.85], [0.55, 0.22, 0.6]], NOTE = ['♪', '♫'];
export function decor(v, r, cx, cz, x, z, o, d, time, id, fl) {
  const g = v.g, fx = g?.fx, on = !!(o.q?.length && !o.stuck), T = time * (1 + (o.lv || 0) * 0.45) + hash(x, z, 9) * 10, h = hash(x, z, 9), D = (m, mm, tint, glow = 0) => r.draw(m, mm, id, tint, fl, 0, glow), rnd = p => Math.random() < p;
  switch (o.id) {
    case 'till': { const B = M.trs(cx, 0, cz, (o.ry || 0) * HP); if (v.finish && g?.shop?.inside(x, z)) { if (built.counter !== v.finish || !r.meshes.shop_counter) { r.addMesh('shop_counter', joinery(v.finish, 'counter')); built.counter = v.finish; } D('shop_counter', B); } const n = g?.imp?.till || 0; if (n) D('till_up' + n, M.mul(B, M.trs(-0.12, 0.48, -0.04))); if (n > 2) { const a = time - (g.tillT ?? -9), k = a < 1.4 ? Math.exp(-a * 1.6) : 0; D('till_angel', M.mul(B, M.trs(-0.12, 1.22 + Math.abs(sin(a * 9)) * k * 0.12, -0.06, k * sin(a * 7) * 1.2))); } break; }
    case 'bellbuoy': { const turn = Math.abs(((g?.hour || 0) % 6) - 0.05) < 0.08 ? 1 : 0.25; D('bellbuoy_x', M.trs(cx, 0.86, cz, 0, 0, sin(time * 2.2 + h * 5) * 0.22 * turn)); break; }
    case 'shipwheel': D('shipwheel_x', M.trs(cx, 0.68, cz + 0.08, 0, 0, sin(time * 0.35 + h * 6) * 1.1)); break;
    case 'cuckoo': { const m = (g?.hour || 0) % 1, out = m < 0.07 ? sin(m / 0.07 * PI) : 0; if (out > 0.02) D('cuckoo_x', M.trs(cx, 0.81 + Math.abs(sin(time * 14)) * 0.012, cz + 0.17 + out * 0.17)); break; }
    case 'orrery': PLANET.forEach(([R, sp, c, s], i) => { const a = time * sp * 0.6 + i * 2, y = 0.52 + i * 0.045; D('orrery_x', M.trs(cx, y, cz, -a, 0, 0, R, 1, 1)); r.draw('orb', M.trs(cx + cos(a) * R, y + 0.17, cz + sin(a) * R, 0, 0, 0, s), id, c, fl); }); break;
    case 'giantclam': { const near = v.eye && Math.hypot(v.eye.x - cx, v.eye.z - cz) < 2 ? 1 : 0; o._a = lerp(o._a ?? 0.3, 0.32 + near * 0.45 + sin(time * 0.6 + h * 7) * 0.12, 0.06); D('giantclam_x', M.trs(cx, 0.14, cz - 0.24, 0, -o._a)); break; }
    case 'fountain': for (let i = 0; i < 10; i++) { const u = (time * 0.9 + i * 0.1) % 1, a = i * 2.4, R = 0.06 + u * 0.26; D('drop', M.trs(cx + cos(a) * R, 0.84 + u * 0.32 - u * u * 0.95, cz + sin(a) * R, 0, 0, 0, 1 - u * 0.3)); } break;
    case 'jellyjar': { const p = 0.5 + 0.5 * sin(time * 1.7 + h * 6); D('jellyjar_x', M.trs(cx, 0.72 + p * 0.12, cz + 0.22, time * 0.2, 0, 0, 1.08 - p * 0.16, 0.86 + p * 0.28, 1.08 - p * 0.16)); break; }
    case 'tentacle': { let X = cx, Y = 0.42, Z = cz + 0.02, a = 0.15, b = -0.9; for (let i = 0; i < 6; i++) { const w = sin(time * 1.1 + i * 0.7 + h * 9), s = 1 - i * 0.13; D('tentacle_x', M.trs(X, Y, Z, 0, HP * 0.9 * (1 - i / 5) + 0.12, a, s)); a += w * 0.24 + 0.1; b = HP * 0.9 * (1 - i / 5) + 0.12; X -= sin(a) * cos(b) * 0.15 * s; Y += cos(a) * cos(b) * 0.15 * s; Z += sin(b) * 0.15 * s; } break; }
    case 'smallrift': { const p = 1 + sin(time * 2.1) * 0.06; D('smallrift_x', M.trs(cx, 0.64, cz + 0.04, 0, 0, sin(time * 0.5) * 0.12, p, 1.02 / p, 1), null, 0.4); if (rnd(0.12)) fx?.add({ x: cx + (Math.random() - 0.5) * 0.3, y: 0.4 + Math.random() * 0.5, z: cz + 0.15, vx: 0, vy: 0.5, vz: 0.2, g: 0, life: 1.2, s: 2.4, c: 0xc8a8ff, k: 1 }); break; }
    case 'chandelier': D('chandelier_x', M.trs(cx, 1.13, cz + 0.34, sin(time * 0.3) * 0.3, 0, sin(time * 1.1 + h * 4) * 0.07)); if (rnd(0.03)) fx?.add({ x: cx + (Math.random() - 0.5) * 0.7, y: 0.75, z: cz + 0.34, vx: 0, vy: -0.7, vz: 0, g: 3, life: 0.5, s: 2, c: 0xc8f4ff, k: 1 }); break;
    case 'chime': for (let i = 0; i < 4; i++) D('chime_x', M.trs(cx - 0.18 + i * 0.12, 0.97, cz + 0.11, i, 0, sin(time * 1.6 + i * 1.9 + h * 3) * 0.13)); break;
    case 'piano': if (g?.shop?.open && rnd(0.02)) fx?.text(cx + (Math.random() - 0.5) * 0.5, 1.1, cz, NOTE[Math.floor(Math.random() * 2)], { c: ['#ffd0e0', '#ffe27a', '#a8e8ff'][Math.floor(Math.random() * 3)], size: 18, vy: 0.8, life: 1.4 }); break;
    case 'rostrum': D('rostrum_x', M.trs(cx + 0.2, 0.92, cz + 0.14, 0.4)); break;
    case 'oven': { const p = on ? (T * 0.22) % 1 : 0, inn = p < 0.4 ? p / 0.4 : p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4; if (on) { D('oven_x', M.trs(cx + 0.05, 0.47, cz + 0.62 - inn * 0.34)); if (p < 0.42 || p > 0.62) D('loaf', M.trs(cx + 0.05, 0.49, cz + 0.55 - inn * 0.34), p < 0.5 ? [1.2, 1.15, 1.1] : [0.9, 0.75, 0.6]); if (rnd(0.3)) fx?.embers(cx, 0.6, cz + 0.3, 0xffa040, 1, 0.12); } break; }
    case 'dyevat': for (let i = 0; i < 3; i++) { const u = on ? 0.5 + 0.5 * sin(T * 1.1 + i * 2.1) : 0.9, X = cx - 0.3 + i * 0.3, Z = cz + (i === 1 ? -0.12 : 0.1); D('dye_cloth', M.trs(X, 0.72 + u * 0.3, Z, 0, 0, on ? sin(T * 2 + i) * 0.05 : 0), DYE[i]); if (on && u > 0.75 && rnd(0.12)) fx?.add({ x: X, y: 0.6, z: Z + 0.05, vx: 0, vy: -0.2, vz: 0, g: 6, life: 0.3, s: 2.2, c: [0xb03a40, 0x3a5aa0, 0x7a3a80][i], k: 1 }); } break;
    case 'candler': { const u = on ? Math.pow(0.5 + 0.5 * sin(T * 1.3), 0.6) : 1; D('candler_x', M.trs(cx, 0.8 + u * 0.27, cz + 0.04)); if (on && u < 0.3 && rnd(0.15)) fx?.dust(cx + (Math.random() - 0.5) * 0.5, cz + 0.1, 0xffe8c0, 1, 0.5, 0.5); break; }
    case 'glasser': { const p = on ? (T * 0.2) % 1 : 0; if (on) { const heat = p < 0.3 ? 1 : 1 - (p - 0.3) / 0.7, X = cx + 0.02 + (p > 0.3 ? 0.12 : 0), Z = cz + (p < 0.3 ? 0.4 : 0.5), k = p < 0.3 ? 0.45 : 0.45 + (p - 0.3) * 1.1; D('glasser_x', M.mul(M.trs(X, 0.4, Z, PI, 0, 0), M.trs(0, 0, 0, 0, T * 5))); D('gather', M.trs(X, 0.4, Z, T * 3, 0, 0, k * 1.1, k, k), [0.5 + heat * 0.6, 0.9 - heat * 0.1, 1.5 - heat * 0.9], heat * 0.6); if (p < 0.3 && rnd(0.3)) fx?.embers(cx, 0.42, cz + 0.4, 0xffb050, 1, 0.08); } break; }
    case 'stamper': { const p = on ? (T * 0.55) % 1 : 0.4, y = p < 0.78 ? p / 0.78 : p < 0.86 ? 1 : Math.max(0, 1 - Math.pow((p - 0.86) / 0.1, 2)); D('stamper_x', M.trs(cx, 0.36 + y * 0.36, cz + 0.04)); if (on && y > 0.12) D('stamper_y', M.trs(cx, 0.325, cz + 0.04)); if (on && y < 0.05 && o._hit !== Math.floor(T * 0.55)) { o._hit = Math.floor(T * 0.55); fx?.sparks(cx, 0.4, cz + 0.25, 0xffd080, 7, 1); v.shake(x, z, time); if (v.eye && Math.hypot(v.eye.x - cx, v.eye.z - cz) < 7) g.sound('stomp', x, z, 0.35); } break; }
    case 'organ2': D('organ2_x', M.trs(cx + 0.36, 0.5, cz + 0.2, 0.2, 0, on ? sin(T * 1.8) * 0.3 : 0.1)); if (on && rnd(0.14)) { const i = Math.floor(Math.random() * 6); fx?.add({ x: cx - 0.35 + Math.random() * 0.7, y: 0.75, z: cz, vx: (Math.random() - 0.5) * 0.3, vy: 0.45, vz: 0.1, g: -0.1, life: 1.6, s: 3.4, c: [0x9ad8c0, 0xe8a0b0, 0xe8c060, 0x8aa8e0, 0xb888d0, 0xf0f0e0][i], k: 0 }); } break;
    case 'packer': { const p = on ? (T * 0.28) % 1 : 0; D('packer_x', M.trs(cx - 0.02, 0.47, cz + 0.1)); if (on) { if (p < 0.6) for (let i = 0; i < 3; i++) { const u = clamp(p / 0.2 - i); if (u > 0 && u < 1) D('loaf', M.trs(cx - 0.1 + i * 0.08, 0.95 - u * u * 0.38, cz + 0.1), [[1, 1, 1], [0.6, 1, 1.4], [1.3, 0.6, 0.6]][i]); } const k = clamp((p - 0.62) / 0.12); if (k > 0) D('packer_y', M.trs(cx - 0.02, 0.98 - k * k * 0.34, cz + 0.1)); } break; }
    case 'riftengine': { const s = on ? 1 : 0.18, p = 1 + sin(time * (on ? 9 : 1.4)) * (on ? 0.16 : 0.05); for (let i = 0; i < 3; i++) D('riftengine_x', M.mul(M.trs(cx, 0.68, cz + 0.02, time * s * (1.1 + i * 0.5) + i, i * 1.05 + time * s * 0.8), M.trs(0, 0, 0, 0, 0, 0, 1 - i * 0.17))); D('riftcore', M.trs(cx, 0.68, cz + 0.02, 0, 0, 0, (on ? 1 : 0.6) * p), null, on ? 0.6 : 0.1); if (on && rnd(0.4)) { const a = Math.random() * TAU; fx?.add({ x: cx + cos(a) * 0.5, y: 0.3 + Math.random() * 0.8, z: cz + sin(a) * 0.4, vx: -cos(a) * 0.8, vy: 0.1, vz: -sin(a) * 0.6, g: 0, life: 0.55, s: 2.6, c: 0xc8a8ff, k: 1 }); } break; }
  }
}
// Whatever you have bolted on, where you can see it.
export function parts(v, r, cx, cz, o, time, id) { const on = !!(o.q?.length && !o.stuck); o.pt.forEach((p, i) => r.draw('fit_' + p, M.trs(cx - 0.36 + i * 0.18, 0.17, cz + 0.42, 0, 0, on && (p === 'p_fly' || p === 'p_gov' || p === 'p_coil') ? time * (p === 'p_coil' ? 9 : 5) : 0), id, null, 0, 0, on ? 0.15 : 0)); }
export function porterDraw(v, r, m, time) {
  const w = m.v > 0.1 ? sin(m.ph) : 0, y = Math.abs(w) * 0.03, c = cos(m.a), s = sin(m.a), at = (dx, h, dz) => [m.x + dx * c + dz * s, h + y, m.z - dx * s + dz * c]; r.blob(m.x, m.z, 0.24, 0.9); r.draw('porterbody', M.trs(...at(0, 0, 0), m.a, m.hold ? -0.06 : 0, w * 0.05), 190);
  for (const k of [-1, 1]) { r.draw('porterleg', M.trs(...at(k * 0.065, 0, 0), m.a, w * k * 0.55), 190); r.draw('porterarm', M.trs(...at(k * 0.15, 0.43, 0.02), m.a, m.hold ? -0.75 : w * -k * 0.5), 190); } if (m.hold) r.draw(ITEMS[m.hold].mesh, M.trs(...at(0, 0.4, 0.24), m.a, 0, 0, 0.62), 191);
}

// ---- the front of the shop ----
function signMesh(name, B) { // as big as the front will carry, in whole pixels
  const b = new Builder(KIND.house), n = name.length, k = n > 13 ? 1.5 : 2, w = Math.max(2.4, Math.min(4.95, n * 4 * k / 24 + 0.62)); b.color(0x2e2030).at(0, -0.02, -0.02, q => q.box(w + 0.08, 0.84, 0.08, 0.02)); b.color(B.edge, 0.1).at(0, 0.02, 0.02, q => q.box(w, 0.76, 0.08, 0.02)); b.color(B.back).at(0, 0.08, 0.05, q => q.box(w - 0.13, 0.64, 0.07)); write(b, name, 0, 0.12 + (2 - k) * 0.1, 0.1, k, B.ink, 0.45); for (const e of [-1, 1]) { b.color(B.edge, 0.3).at(e * (w / 2 - 0.02), 0.4, 0.09, q => q.sphere(0.075, { seg: 8, rings: 6 })); b.color(0x3a3448).limb(e * w * 0.36, 0.78, 0, e * w * 0.36, 0.95, 0.1, 0.022, 0.022, 4); } return b;
}
function awningMesh(c, small) { const b = new Builder(KIND.house), l = 0xf0e0c0, zf = small ? 0.5 : 0.95, y = small ? 1.06 : 0.92; for (let k = 0; k < 12; k++) { const x0 = -1.5 + k * 0.25; b.color(k % 2 ? c : l).face([[x0, y, zf], [x0 + 0.25, y, zf], [x0 + 0.25, 1.32, 0.05], [x0, 1.32, 0.05]]); b.face([[x0, y - 0.1, zf + 0.01], [x0 + 0.125, y - 0.15, zf + 0.01], [x0 + 0.25, y - 0.1, zf + 0.01], [x0 + 0.25, y, zf], [x0, y, zf]]); } return b; }
function leafMesh(c, w, glass) { const b = new Builder(KIND.house); b.color(c).at(w / 2, 0, 0, q => q.box(w, 1.0, 0.07)); for (const s of [1, -1]) { if (!glass) b.color(c).at(w / 2, 0.1, s * 0.035, q => q.box(w * 0.7, 0.3, 0.03, 0.01)); b.as(KIND.pane, q => q.color(0xffc868, 0.8).at(w / 2, glass ? 0.16 : 0.54, s * 0.04, k => k.box(w * 0.68, glass ? 0.72 : 0.34, 0.02))); b.color(0xd89a48, 0.3).at(w * 0.86, 0.44, s * 0.06, q => q.box(0.03, 0.14, 0.03, 0.01)); } return b; }
function windowMesh(n, B) { // a bay: riser, sill, posts and a little roof
  const b = new Builder(KIND.house), w = [0, 1.1, 2.0, 2.9][n]; b.color(B.back).at(0, 0, 0.23, q => q.box(w, 0.26, 0.46, 0.012)); for (let i = 0; i < n * 2; i++) b.color(B.edge, 0.05).at(-w / 2 + (i + 0.5) * w / (n * 2), 0.05, 0.462, q => q.box(w / (n * 2) - 0.1, 0.15, 0.012, 0.004)); const F = 0x5a4048; b.color(F).at(0, 0.26, 0.24, q => q.box(w + 0.06, 0.035, 0.52, 0.01)); b.color(B.edge, 0.2).at(0, 0.265, 0.502, q => q.box(w + 0.06, 0.018, 0.01)); b.color(0x3a2434).at(0, 0.29, 0.02, q => q.box(w - 0.06, 0.6, 0.03)); b.color(0x8a2e40).at(0, 0.295, 0.24, q => q.box(w - 0.08, 0.02, 0.42));
  const P = n + 1; for (let i = 0; i < P; i++) b.color(F).at(-w / 2 + 0.03 + i * (w - 0.06) / (P - 1), 0.28, 0.47, q => q.box(0.035, 0.6, 0.035)); b.at(0, 0.86, 0.24, q => q.box(w + 0.06, 0.045, 0.52, 0.01)); b.color(0xffffff, 0.75); for (let i = 0; i < n; i++) b.at(-w / 2 + (i + 0.3) * w / n, 0.42, 0.485, q => q.box(0.016, 0.24, 0.004), 0, 0, -0.45); return b;
}
let built = {};
export function front(v, r, g, time) {
  const w = v.world, S = w.rooms.shop, s = v.scene, zf = S.z1 + 2, dx = DOOR.x + 0.5, lift = v.roofs.shop * 0.02, F = g?.front || { board: 0, awn: 0, door: 0, name: 'SALVAGE' }, B = BOARDS[F.board], imp = g?.imp || {}, wn = imp.window || 0, sg = F.name + F.board, mesh = (key, sig, f) => { if (built[key] !== sig || !r.meshes[key]) { r.addMesh(key, f()); built[key] = sig; } return key; };
  const up = v.roofs.shop, ruin = g?.ruin?.() || 0; if (up < 0.98) r.draw(mesh('live_sign', sg, () => signMesh(F.name, B)), ruin ? M.trs(dx + 0.12, 1.12, zf + 0.16, 0, 0, -0.13) : M.trs(dx + 0.2, 1.28 + up * 0.5, zf + 0.12), 111, null, 0, 0, 0, up); if (!ruin) r.draw(mesh('live_awn', F.awn + '/' + (wn ? 1 : 0), () => awningMesh(AWN[F.awn].c, wn)), M.trs(dx + 2.9, 0, zf - 0.03), 112);
  if (v.finish && !ruin && up > 0.9 && s.z > S.z0 - 2 && s.z < zf + 8 && s.x > S.x0 - 14 && s.x < S.x1 + 14) inside(v, r, S, mesh);
  if (wn) { r.draw(mesh('live_win', wn + '/' + F.board, () => windowMesh(wn, B)), M.trs(dx + 2.9, 0, zf - 0.02), 115); const n = [0, 1, 3, 5][wn], W = [0, 1.1, 2.0, 2.9][wn]; for (let i = 0; i < n; i++) { const it = g?.win[i]; if (!it) continue; const X = dx + 2.9 + (i - (n - 1) / 2) * (W - 0.2) / Math.max(1, n), k = ITEMS[it.id].furniture ? 0.42 : 0.95; r.draw(ITEMS[it.id].mesh, M.trs(X, 0.315, zf + 0.25, sin(time * 0.5 + i) * 0.25, 0, 0, k), 116 + i); if (it.q) v.sparkle(X, 0.6, zf + 0.3, it.q, time, i); } if (wn > 2 || s.eve > 0.3) v.lamp(dx + 2.9, zf + 0.5, [1.0, 0.7, 0.36, 4.4], (wn > 2 ? 0.35 : 0.2) + s.eve * 0.6, 0.2); }
  const a = g?.doorA || 0, dn = imp.doors || 0; if (!dn) r.draw(mesh('live_door', 'a' + F.door, () => leafMesh(DOORS[F.door].c, 0.76, 0)), M.trs(DOOR.x + 0.12, 0, DOOR.z + 0.72, a), 113); else { const m = mesh('live_door', dn + 'b' + F.door, () => leafMesh(DOORS[F.door].c, 0.42, dn > 1)); r.draw(m, M.trs(DOOR.x + 0.06, 0, DOOR.z + 0.72, a), 113); r.draw(m, M.trs(DOOR.x + 0.94, 0, DOOR.z + 0.72, PI - a), 113); }
  r.draw(g?.shop?.open ? 'signopen' : 'signshut', M.trs(DOOR.x - 0.62, 0.5, zf + 0.05, 0, 0, sin(time * 1.4) * 0.04 + (g?.signT > 0 ? sin(g.signT * 22) * g.signT * 0.5 : 0)), 114, null, 0, g?.hotSign ? 3 : 0); if (s.eve > 0.25) v.lamp(dx, zf + 0.5, [1.0, 0.64, 0.3, 5], s.eve * 0.8, 0.2);
  // the lamps everybody grades you by
  const L = g?.lampsHad || 0; for (let i = 0; i < 5; i++) { const X = dx + 0.2 + (i - 2) * 0.36, lit = i < L, since = time - (g?.lampT ?? -99), pop = lit && i === L - 1 && since < 1.2 ? 1 + sin(since * 14) * Math.exp(-since * 4) * 0.6 : 1; r.draw(lit ? 'ratelamp' : 'ratelamp0', M.trs(X, 2.12 - up * 0.72, zf + 0.2 - up * 0.16, 0, 0, sin(time * 1.2 + i) * 0.05, pop), 121 + i); } if (L) v.lamp(dx + 0.2, zf + 0.4, [1.0, 0.72, 0.32, 3.4], 0.12 + 0.06 * L + s.eve * 0.1 * L, 0.2);
  if (imp.gas) { for (const X of [DOOR.x - 2.3, S.x1 + 1.4]) { r.draw('gasarm', M.trs(X, 0, zf), 130); if (s.eve > 0.2) v.lamp(X, zf + 0.5, [1.0, 0.74, 0.36, 5.4], s.eve * 0.85, 0.2); } if (imp.gas > 1) { const x0 = S.x0 - 0.7, n = Math.floor((S.x1 + 1.7 - x0) / 0.42); for (let i = 0; i <= n; i++) r.draw('bulb', M.trs(x0 + i * 0.42, 1.24 - Math.abs(sin(i * 0.52)) * 0.09, zf + 0.06), 131, [[1.2, 0.5, 0.4], [1.2, 1, 0.5], [0.5, 1.1, 1.2]][i % 3], 0, 0, s.eve > 0.2 ? 0.3 + 0.7 * (sin(time * 3 + i * 1.9) > -0.6 ? 1 : 0) : 0); if (s.eve > 0.2) for (let X = S.x0; X <= S.x1 + 1; X += 4) v.lamp(X, zf + 0.7, [1.0, 0.7, 0.4, 5], s.eve * 0.5, 0.1); } }
  if (imp.post) r.draw('postbox', M.trs(DOOR.x - 1.55, 0, zf + 0.22), 133); if (imp.bell) { const W = w.rooms.work; if (W) r.draw('wirebell', M.trs(W.x1 + 0.5, 0.62, W.z0 + 0.05, 0, 0, sin(time * 30) * Math.max(0, 1 - (time - (g.bellPull ?? -9)) * 1.4) * 0.4), 134); }
}

// The joiner works round the pictures.
function joinery(n, part) {
  const b = new Builder(KIND.prop), wood = n < 3 ? 0x83483a : 0x235055, brass = n < 4 ? 0xd08a43 : 0xd69a44, ink = 0x362338;
  const box = (c, x, y, z, w, h, d, g = 0) => b.color(c, g).at(x, y, z, q => q.box(w, h, d));
  if (part === 'counter') {
    box(wood, 0, 0.03, 0.28, 0.94, 0.4, 0.06); box(brass, 0, 0.39, 0.31, 1, 0.05, 0.05, 0.22);
    for (const x of [-0.4, 0, 0.4]) box(brass, x, 0.06, 0.32, 0.05, 0.33, 0.04, 0.13);
    if (n >= 3) for (const x of [-0.2, 0.2]) b.color(brass, 0.4).at(x, 0.23, 0.33, q => q.extrude([[-0.11, 0], [0, -0.1], [0.11, 0], [0, 0.1]], 0.03));
    if (n >= 4) { box(wood, 0, 0.43, 0, 1.08, 0.05, 0.72); box(brass, 0, 0.45, 0.34, 1.1, 0.03, 0.06, 0.35); }
  } else if (part === 'beam') {
    box(wood, 0, 1.09, -0.02, 1, 0.16, 0.24); box(brass, 0, 1.12, 0.15, 1, 0.04, 0.02, 0.18);
    if (n >= 3) { box(ink, 0, 1.23, -0.02, 1, 0.06, 0.38); box(brass, 0, 1.29, 0.09, 1, 0.04, 0.085, 0.08); }
    if (n >= 4) { box(wood, 0, 1.27, -0.17, 1, 0.06, 0.42); box(brass, 0, 1.33, -0.36, 1, 0.025, 0.055, 0.2); for (const x of [-0.25, 0.25]) b.color(n === 5 ? 0xffcc58 : 0x82cfc6, 0.38).at(x, 1.34, -0.15, q => q.box(0.15, 0.02, 0.15), PI / 4); }
    if (n === 5) for (const x of [-0.36, 0, 0.36]) box(0xffe7a0, x, 1.33, 0.08, 0.08, 0.08, 0.08, 0.9);
  } else if (part === 'post') {
    box(wood, 0, 0, 0.06, 0.16, 1.16, 0.18);
    for (const y of [0.1, 0.89]) box(brass, 0, y, 0.06, 0.22, 0.09, 0.22, 0.25);
    if (n >= 2) for (const s of [-1, 1]) b.color(wood).limb(0, 0.64, 0.07, s * 0.41, 1.14, 0.07, 0.07, 0.055, 4);
  } else {
    box(ink, 0, 0.18, 0.02, 0.85, 0.89, 0.08); box(0x81ccce, 0, 0.24, 0.07, 0.72, 0.79, 0.03, 0.48);
    box(wood, 0, 0.19, 0.11, 0.055, 0.86, 0.06); box(wood, 0, 0.64, 0.11, 0.76, 0.055, 0.06);
    box(brass, 0, 0.16, 0.1, 0.93, 0.08, 0.25, 0.23);
    if (n >= 3) for (const s of [-1, 1]) { box(0xffc458, s * 0.19, 0.74, 0.1, 0.29, 0.24, 0.02, 0.72); box(0xa4343c, s * 0.41, 0.23, 0.13, n >= 4 ? 0.16 : 0.08, 0.86, 0.12); }
    if (n >= 4) b.color(0xeb6041, 0.65).at(0, 0.65, 0.15, q => q.extrude([[-0.22, 0], [0, -0.27], [0.22, 0], [0, 0.27]], 0.03));
    if (n >= 4) b.color(brass, 0.46).at(0, 1.07, 0.12, q => q.extrude([[-0.47, 0], [0.47, 0], [0, 0.33]], 0.09));
  }
  return b;
}
function inside(v, r, S, mesh) {
  const n = v.finish, w = v.world, z = S.z0, draw = (part, x, Z, a = 0) => r.draw(mesh('shop_' + part, n, () => joinery(n, part)), M.trs(x, 0, Z, a), 108);
  for (let x = S.x0; x <= S.x1; x++) {
    if (!w.wall(x, z - 1)) continue;
    draw('beam', x + 0.5, z);
    if (w.obj(x, z - 1) || w.paper.shop) continue;
    if ((x - S.x0) % 3 === 0) draw('post', x + 0.5, z);
    else if (n >= 2 && (x - S.x0) % 3 === 1) { draw('glass', x + 0.5, z); v.lamp(x + 0.5, z + 0.45, [0.76, 0.88, 1, 3.8], 0.16 + n * 0.065, 0.2); }
  }
  for (const x of [S.x0, S.x1 + 1]) for (let j = z; j <= S.z1; j++) {
    const a = x === S.x0 ? HP : -HP; draw('beam', x, j + 0.5, a);
    if (n >= 2 && (j === z + 1 || j === z + 4)) { draw('glass', x, j + 0.5, a); const k = 0.17 + n * 0.07; v.glow(x + sin(a) * 0.45, j + 0.5, k, k * 0.76, k * 0.39); }
  }
}
