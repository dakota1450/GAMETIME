// The way round the furniture. A* over tiles, eight ways, never cutting a corner.
const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
export function path(blocked, ax, az, bx, bz, max = 2600) {
  ax = Math.floor(ax); az = Math.floor(az); bx = Math.floor(bx); bz = Math.floor(bz); if (ax === bx && az === bz) return [[bx + 0.5, bz + 0.5]];
  const key = (x, z) => z * 4096 + x, G = new Map([[key(ax, az), 0]]), from = new Map(), heap = [[0, ax, az]], done = new Set(); let n = 0;
  const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
  while (heap.length && n++ < max) {
    const [, x, z] = pop(), k = key(x, z); if (done.has(k)) continue; done.add(k);
    if (x === bx && z === bz) { const out = []; let c = k; while (c !== undefined) { out.push([(c % 4096) + 0.5, Math.floor(c / 4096) + 0.5]); c = from.get(c); } out.reverse(); out.shift(); return out; }
    const g = G.get(k); for (const [dx, dz, w] of D) { const X = x + dx, Z = z + dz, K = key(X, Z); if (done.has(K) || (blocked(X, Z) && !(X === bx && Z === bz))) continue; if (dx && dz && (blocked(x + dx, z) || blocked(x, z + dz))) continue; const h = g + w; if (h < (G.get(K) ?? 1e9)) { G.set(K, h); from.set(K, k); const ex = Math.abs(X - bx), ez = Math.abs(Z - bz); push([h + Math.max(ex, ez) + Math.min(ex, ez) * 0.42, X, Z]); } }
  }
  return null;
}
