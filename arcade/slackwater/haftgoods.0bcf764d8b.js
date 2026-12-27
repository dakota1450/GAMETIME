// A tool with something of your own to hold it by. The old wooden grip comes off, and yours goes on.
import { Builder } from 'slackwater/mesh.js';
import { ware } from 'slackwater/wares.js';
import { mat, hilt, GROWS, DONE, EXTRA } from 'slackwater/waregoods.js';
const WOOD = [[0x8a, 0x60, 0x48], [0x5a, 0x3a, 0x38]].map(c => c.map(v => v / 255));
const wooden = (s, i) => { const r = s.c[i * 4], g = s.c[i * 4 + 1], b = s.c[i * 4 + 2]; return WOOD.some(([R, G, B]) => { const k = (r + g + b) / (R + G + B); return Math.abs(r - R * k) + Math.abs(g - G * k) + Math.abs(b - B * k) < 0.02; }) && Math.hypot(s.v[i * 3], s.v[i * 3 + 2]) < 0.045; };
// Everything of the old one but the wood of it.
export function headOf(s) {
  const keep = { v: [], n: [], c: [], e: [], kd: [], i: [] }, at = new Map(), nv = s.v.length / 3, ek = s.e.length / nv, dk = s.kd.length / nv;
  for (let t = 0; t < s.i.length; t += 3) { const T = [s.i[t], s.i[t + 1], s.i[t + 2]]; if (T.every(i => wooden(s, i))) continue; for (const i of T) { let j = at.get(i); if (j === undefined) { at.set(i, j = keep.v.length / 3); keep.v.push(s.v[i * 3], s.v[i * 3 + 1], s.v[i * 3 + 2]); keep.n.push(s.n[i * 3], s.n[i * 3 + 1], s.n[i * 3 + 2]); for (let k = 0; k < 4; k++) keep.c.push(s.c[i * 4 + k]); for (let k = 0; k < ek; k++) keep.e.push(s.e[i * ek + k]); for (let k = 0; k < dk; k++) keep.kd.push(s.kd[i * dk + k]); } keep.i.push(j); } }
  return keep;
}
// where it goes on each of them: [x, y, z, turned, how long, how thick]
const SEAT = { hatchet: [0, -0.34, 0, 0, 0.62, 1], pick: [0, -0.34, 0, 0, 0.64, 1], spade: [0, -0.34, 0, 0, 0.7, 1], net: [0, -0.34, 0, 0, 0.62, 1], crowbar: [0, -0.32, 0, 0, 0.34, 1.12], rod: [0, -0.38, 0, 0, 0.27, 1.05], can: [0.045, 0.345, 0, Math.PI / 2 + 0.12, 0.2, 0.92] };
export function buildHafted(name, meshes) {
  const [, t, id] = name.split('~'), kind = t.slice(0, -1), src = meshes['t_' + t]?.src, w = ware(id)?.ware, S = SEAT[kind]; if (!src || !w || !S) return null; const b = new Builder(), B = mat(w.b, w.t, meshes), F = mat(w.f, null, meshes), H = mat(w.h, null, meshes); b.append(headOf(src));
  const [x, y, z, rz, L, r] = S; b.push(x, y, z, 0, 0, rz); hilt(b, B, F, H, L, r); const A = { t: Math.min(L * 0.62, 0.34), f: [0, L * 0.45, 0.036], r: 0.043, br: 0.043, m: L * 0.4 }; if (w.T.next) GROWS[w.T.next](b, A, w.m ? 1 : 0); GROWS[w.T.lead]?.(b, A, 1); DONE[w.t]?.(b, A); if (w.m) EXTRA[w.m]?.(b, H, L); b.pop(); return b;
}
