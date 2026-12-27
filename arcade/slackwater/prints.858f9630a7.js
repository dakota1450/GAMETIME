// Every picture of a thing is the thing itself, printed small. The printing is done next door, in printer.js. Everything in the
// game is printed ahead while you look at the title; whatever is wanted before it is ready gets a blank of the right size to
// hold its place, and is inked in when it comes. Where a browser has no room next door, they are printed here, one at a time.
import { ITEMS } from 'slackwater/items.js';

const BLANK = 'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27', SHEET = 64;
const blank = (size, k) => `${BLANK}${size}%27 height=%27${size}%27/%3E#${encodeURIComponent(k)}`;
export const viewFor = id => { const it = ITEMS[id]; if (!it) return {}; if (it.floor) return { ry: 0.78, rx: 0.9 }; if (it.obj) return { ry: 0.5, rx: 0.5 }; if (it.fish) return { ry: 1.25, rx: 0.35, rz: 0.2 }; return { ry: 0.6, rx: 0.55 }; };

export class Prints {
  constructor(r) {
    this.r = r; this.pics = new Map(); this.urls = new Map(); this.raw = new Map(); this.asked = new Map(); this.want = []; this.now = []; this.on = []; this.out = new Map(); this.due = new Map(); this.id = 0; this.n = 0;
    try { this.w = new Worker("./printer.494b82ff5e.js", { type: 'module' }); this.w.onmessage = e => e.data.fail ? this.alone(e.data.fail) : this.back(e.data.out); this.w.onerror = e => this.alone(e.message); } catch (e) { this.alone(e); }
  }
  alone(why) { if (this.lone) return; this.lone = 1; console.info('Pictures will be printed as they are wanted.', why); this.w?.terminate(); this.w = null; this.now.unshift(...[...this.out.values()].filter(e => e.soon)); this.want.unshift(...[...this.out.values(), ...this.on.map(o => o.e)].filter(e => !e.soon)); this.out.clear(); this.on = []; }
  // Everything there is, once. A model that is shown from two sides is left for whoever asks first, as it always was.
  all() { const seen = new Map([['i_coin', 0]]); for (const id in ITEMS) { const m = ITEMS[id].mesh, v = JSON.stringify(viewFor(id)); if (!m || seen.has(m)) { if (seen.get(m) !== v) seen.set(m, 0); } else seen.set(m, v); } for (const [m, v] of seen) if (v) this.ask(m, 40, JSON.parse(v), this.want); }
  // These first: whatever is in somebody's pockets.
  first(ids) { const s = new Set(ids.map(id => ITEMS[id]?.mesh)); this.want.sort((a, b) => s.has(b.m) - s.has(a.m)); }
  ask(m, size, v, to = this.now) { const k = m + size; let e = this.asked.get(k); if (e && (e.soon || to !== this.now)) return; if (!e) this.asked.set(k, e = { k, m, size, v }); if (to === this.now) { e.soon = 1; if (e.sent) return; e.v = v; } to.push(e); }
  // The picture, or nothing yet.
  pic(m, v, size = 40) { const k = m + size, c = this.pics.get(k); if (c !== undefined) return c; const D = this.raw.get(k); if (D) { const q = this.canvas(D, size); this.pics.set(k, q); this.raw.delete(k); return q; } this.ask(m, size, v || {}); return null; }
  // Something to put in an <img>, which will be the picture if it is not already.
  url(m, v, size = 40) { const k = m + size, u = this.urls.get(k); if (u !== undefined) return u; this.ask(m, size, v || {}); return blank(size, k); }
  // One picture made out of another.
  made(k, m, v, size, fn) { const u = this.urls.get(k); if (u !== undefined) return u; const c = this.pic(m, v, size); if (c) { const q = fn(c); this.urls.set(k, q); return q; } this.due.set(k, [m, size, fn]); return blank(size, k); }
  // The same thing from a good many sides.
  turn(m, size, views, fn, end) { let left = views.length; views.forEach((v, i) => this.now.push({ k: '', m, size, v, soon: 1, fn: c => { fn(c, i); if (!--left) end?.(); } })); }
  // The model has changed: no picture of it is any good, and nor is one that is still at the printer's.
  forget(m) { for (const M of [this.pics, this.urls, this.raw]) for (const k of [...M.keys()]) if (k.startsWith(m)) M.delete(k); for (const [k, e] of [...this.asked]) if (k.startsWith(m)) { e.dead = 1; this.asked.delete(k); } }
  busy() { return !!(this.now.length || this.out.size || this.want.length || this.on.length); }
  canvas(D, size) { const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d', { willReadFrequently: true }).putImageData(new ImageData(D, size, size), 0, 0); return c; }

  // What goes next door: the model, and how to look at it.
  pack(e, seen) { if (e.dead || e.sent) return null; e.sent = 1; const mesh = this.r.meshes[e.m] || this.r.make?.(e.m); if (!mesh) { this.land(e, null, ''); return null; } let d = seen?.get(mesh); if (!d) { d = mesh.src.data(); seen?.set(mesh, d); } return { e, id: 0, v: d.vertices, i: d.indices, m: this.r.aim(mesh, e.size, e.v), bare: !!e.fn }; }
  send(on) { for (const o of on) { o.id = ++this.id; this.out.set(o.id, o.e); } this.w.postMessage({ size: on[0].e.size, on: on.map(({ id, v, i, m, bare }) => ({ id, v, i, m, bare })) }, [...new Set(on.flatMap(o => [o.v, o.i.buffer]))]); }
  back(L) { if (!this.hot && L[0]?.px) { this.hot = 1; this.canvas(L[0].px, L[0].size || Math.sqrt(L[0].px.length / 4)); } let got = null; // the first of these takes longer than a frame, so it is done while nobody is walking about
    for (const o of L) { const e = this.out.get(o.id); this.out.delete(o.id); if (!e || e.dead) continue; const g = this.land(e, o.px, o.url); if (g) got = [...got || [], ...g]; } if (got) this.fill(new Map(got)); }
  land(e, D, u) { this.n++; if (e.fn) { if (D) e.fn(this.canvas(D, e.size)); return null; } if (D) this.raw.set(e.k, D); else this.pics.set(e.k, null); this.urls.set(e.k, u); if (!e.soon) return null; const got = [[e.k, u]]; if (D) for (const [k, [m, size, fn]] of [...this.due]) if (m + size === e.k) { this.due.delete(k); const q = fn(this.pic(m, null, size)); this.urls.set(k, q); got.push([k, q]); } return got; }

  // A few thousandths of a second at a time.
  tick(ms) {
    if (!this.now.length && !this.want.length && !this.on.length) return; const t = performance.now(), late = () => performance.now() - t > ms;
    if (this.lone) { for (const L of [this.now, this.want]) while (L.length && !late()) { const e = L.shift(); if (e.dead || e.sent) continue; e.sent = 1; const c = this.r.icon(e.m, e.size, e.v), g = this.land(e, c && c.getContext('2d').getImageData(0, 0, e.size, e.size).data, c && !e.fn ? c.toDataURL() : ''); if (g) this.fill(new Map(g)); } return; }
    if (this.now.length) { const by = new Map(); while (this.now.length && !late()) { const e = this.now.shift(); if (!by.has(e.size)) by.set(e.size, [new Map(), []]); const g = by.get(e.size), o = this.pack(e, g[0]); if (o) g[1].push(o); } for (const [, on] of by.values()) if (on.length) this.send(on); }
    if (this.out.size) return; while (this.want.length && this.on.length < SHEET && !late()) { const o = this.pack(this.want.shift()); if (o) this.on.push(o); } if (this.on.length === SHEET || !this.want.length && this.on.length) { this.send(this.on); this.on = []; }
  }
  fill(got) { for (const im of document.images) { const s = im.getAttribute('src'); if (!s?.startsWith(BLANK)) continue; const u = got.get(decodeURIComponent(s.slice(s.indexOf('#') + 1))); if (u) im.src = u; } }
}
