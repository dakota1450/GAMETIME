// Where the shops are kept: five places on a shelf, last night's copy of each, and the last one that you threw away.
export const KEY = 'slackwater.save.v1', SHELF = 5, LAST = 'slackwater.last', BIN = 'slackwater.bin';
export const keyOf = i => i === 0 ? KEY : `slackwater.save.${i}`; // the first is the name it has always had, so an old shop is still there
const parse = t => { try { const o = JSON.parse(t); return o && typeof o === 'object' ? o : null; } catch { return null; } };
export class Shelf {
  constructor(box) { this.box = box; }
  get(k) { try { return this.box.getItem(k); } catch { return null; } }
  raw(i) { return this.get(keyOf(i)); }
  read(i) { return parse(this.raw(i)) || parse(this.get(keyOf(i) + '.eve')); } // if today's will not read, last night's will
  eve(i) { const e = parse(this.get(keyOf(i) + '.eve')), s = parse(this.raw(i)); return e && (!s || e.day < s.day) ? e : null; }
  write(i, o) { // the last copy of any day but this one is put by first
    const k = keyOf(i), was = this.get(k), old = was && parse(was), text = JSON.stringify(o); if (old && old.day !== o.day) try { this.box.setItem(k + '.eve', was); } catch { }
    try { this.box.setItem(k, text); } catch (e) { for (const j of [BIN, k + '.eve']) try { this.box.removeItem(j); } catch { } this.box.setItem(k, text); } try { this.box.setItem(LAST, i); } catch { }
  }
  last() { const i = this.get(LAST); if (i !== null && this.read(i === 'try' ? i : +i)) return i === 'try' ? i : +i; let b = -1, t = -1; for (let j = 0; j < SHELF; j++) { const s = this.read(j); if (s && (s.at || 0) > t) { t = s.at || 0; b = j; } } return b; }
  all() { return Array.from({ length: SHELF }, (_, i) => { const s = this.read(i); return s ? { i, s, eve: this.eve(i) } : { i, s: null }; }); }
  free() { for (let i = 0; i < SHELF; i++) if (!this.raw(i) && !this.get(keyOf(i) + '.eve')) return i; return -1; }
  toss(i) { const t = this.raw(i) || this.get(keyOf(i) + '.eve'); if (t) try { this.box.setItem(BIN, t); } catch { } this.box.removeItem(keyOf(i)); this.box.removeItem(keyOf(i) + '.eve'); if (this.get(LAST) === String(i)) this.box.removeItem(LAST); }
  bin() { return parse(this.get(BIN)); }
  unbin() { const i = this.free(), o = this.bin(); if (i < 0 || !o) return -1; this.write(i, o); this.box.removeItem(BIN); return i; }
}
// ---- a shop in a file ----
export const wrap = s => JSON.stringify({ slackwater: 1, name: s.front?.name || 'SALVAGE', day: s.day, save: s });
export const nameOf = s => `slackwater-${(s.front?.name || 'salvage').toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '') || 'shop'}-day-${s.day}.json`;
const num = (v, lo = 0, hi = 1e12) => Number.isFinite(v) && v >= lo && v <= hi;
const scrub = (o, d = 0) => { if (d > 14) return null; if (typeof o === 'string') return o.slice(0, 200000).replace(/[<>"`]/g, ''); if (Array.isArray(o)) return o.map(x => scrub(x, d + 1)); if (o && typeof o === 'object') { const r = {}; for (const k in o) if (k !== '__proto__' && k !== 'constructor') r[k.replace(/[<>"`]/g, '')] = scrub(o[k], d + 1); return r; } return o; }; // it goes onto pages, and it may have come from anywhere
export function unwrap(text) { if (text.length > 6e6) return null; const f = parse(text), s = f?.slackwater ? f.save : f; if (!s || !num(s.v, 1, 99) || !num(s.day, 1, 1e6) || !num(s.coin) || !num(s.seed, -4e9, 4e9) || !Array.isArray(s.inv) || !s.world || !Array.isArray(s.world.mine) || !Array.isArray(s.world.fl) || !s.shop) return null; return scrub(s); }
export const ago = (t, now = Date.now()) => { if (!t) return ''; const m = (now - t) / 6e4; return m < 2 ? 'just now' : m < 60 ? `${Math.round(m)} minutes ago` : m < 1440 ? `${Math.round(m / 60)} hour${m < 90 ? '' : 's'} ago` : m < 2880 ? 'yesterday' : `${Math.floor(m / 1440)} days ago`; };
