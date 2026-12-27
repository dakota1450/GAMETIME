// Stacks of things: the pack, chests, and what a recipe can reach.
import { ITEMS, KIND_OF } from 'slackwater/items.js';
export const QMUL = [1, 1.35, 1.9], QNAME = ['', 'Fine', 'Superb'];
export const worth = (id, q = 0) => Math.round(ITEMS[id].value * QMUL[q || 0]);
const fits = (s, id) => s && (s.id === id || KIND_OF[id]?.(s.id));
// Returns how many did not fit.
export function add(bag, id, n = 1, q = 0) { const cap = ITEMS[id].stack; for (const s of bag) if (s && s.id === id && (s.q || 0) === q && s.n < cap) { const k = Math.min(n, cap - s.n); s.n += k; n -= k; if (!n) return 0; } for (let i = 0; i < bag.length && n; i++) if (!bag[i]) { const k = Math.min(n, cap); bag[i] = q ? { id, n: k, q } : { id, n: k }; n -= k; } return n; }
export const room = (bag, id, q = 0) => { let r = 0; for (const s of bag) r += !s ? ITEMS[id].stack : s.id === id && (s.q || 0) === q ? ITEMS[id].stack - s.n : 0; return r; };
export const count = (bags, id) => { let n = 0; for (const b of bags) for (const s of b) if (fits(s, id)) n += s.n; return n; };
// Takes the plainest first, so nothing superb goes into soup. Returns the stacks taken, or null and takes nothing.
export function take(bags, id, n = 1) { if (count(bags, id) < n) return null; const got = [], all = []; for (const b of bags) b.forEach((s, i) => { if (fits(s, id)) all.push([b, i, s]); }); all.sort((a, b) => (a[2].q || 0) - (b[2].q || 0) || ITEMS[a[2].id].value - ITEMS[b[2].id].value); for (const [b, i, s] of all) { if (!n) break; const k = Math.min(n, s.n); s.n -= k; n -= k; got.push({ id: s.id, n: k, q: s.q || 0 }); if (!s.n) b[i] = null; } return got; }
export const can = (bags, ins, k = 1) => Object.entries(ins).every(([id, n]) => count(bags, id) >= n * k);
export const spend = (bags, ins) => can(bags, ins) ? Object.entries(ins).flatMap(([id, n]) => take(bags, id, n)) : null;
export function tidy(bag, from = 0) { const rest = bag.slice(from).filter(Boolean), out = []; for (const s of rest) { const t = out.find(o => o.id === s.id && (o.q || 0) === (s.q || 0) && o.n + s.n <= ITEMS[s.id].stack); if (t) t.n += s.n; else out.push(s); } const cls = i => i.seed ? 5 : i.furniture ? 4 : i.crop ? 2 : i.fish ? 1 : i.tags.length ? 3 : 0; out.sort((a, b) => cls(ITEMS[a.id]) - cls(ITEMS[b.id]) || ITEMS[a.id].name.localeCompare(ITEMS[b.id].name) || (b.q || 0) - (a.q || 0)); for (let i = from; i < bag.length; i++) bag[i] = out[i - from] || null; }
