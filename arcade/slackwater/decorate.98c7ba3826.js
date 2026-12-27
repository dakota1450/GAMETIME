// Arranging the shop. The clock stops, the roof comes off, and everything you own can be picked up with whatever is on it.
import { F, FLOORS, MW } from 'slackwater/defs.js';
import { ITEMS, OBJ, MACH, PART } from 'slackwater/items.js';
import { add, take, room } from 'slackwater/bag.js';
import { xz } from 'slackwater/works.js';
import { mood, IMPROVE, KINDF, owns, LAMPGIFT } from 'slackwater/decor.js';
import { rankOf } from 'slackwater/shop.js';
import { rand } from 'slackwater/math.js';

export const FLOORITEM = {}; for (const id in ITEMS) if (ITEMS[id].floor && ITEMS[id].floor !== 'tilled') FLOORITEM[F[ITEMS[id].floor]] = id;
const INSHOP = new Set(['penny', 'till', 'porter', 'rostrum']);

export function extendGame(Game, KEEP) {
  Object.assign(Game.prototype, {
    // Charm, style and lamps, worked out at most twice a second.
    mood() { if (!this._mood || this._moodT !== Math.floor(this.time * 2) || this._moodN !== this.world.objs.size) { this._mood = mood(this); this._moodT = Math.floor(this.time * 2); this._moodN = this.world.objs.size; } return this._mood; },
    fresh() { this._mood = null; this.shop.lineKey = null; this.ui?.dirty(); },
    rank() { return rankOf(this.shop.standing); },
    // A new one of something, with its shelves and drawers in.
    makeObj(id) { const d = OBJ[id], o = { id }; if (d.slots) o.w = new Array(d.slots).fill(null); if (d.store) o.s = new Array(d.store).fill(null); const L = this.mlv[id]; if (L?.length) o.lv = L.sort().pop(); return o; },
    // Why a thing cannot stand (or hang) here, or null if it can.
    fits(id, x, z, stood = true) {
      const W = this.world, d = OBJ[id], i = z * MW + x; if (!W.lot(x, z)) return 'Only inside your own fence.';
      if (d.hang) { const f = W.faceOf(x, z); if (!f) return 'That hangs on a wall, facing you.'; if (W.obj(x, z)) return 'Something is hanging there already.'; if (d.slots && f !== 'shop') return 'Nobody can buy it from in here.'; return null; }
      if (W.wall(x, z)) return 'There is a wall there.'; if (KEEP.has(i)) return 'That would block the way.'; if (W.obj(x, z)) return 'Something is there already.'; if (INSHOP.has(id)) { const R = W.rooms.shop; if (x < R.x0 || x > R.x1 || z < R.z0 || z > R.z1) return 'That belongs in the shop.'; } const p = this.player; if (stood && d.solid && Math.abs(p.x - x - 0.5) < 0.62 && Math.abs(p.z - z - 0.5) < 0.62) return 'You are standing there.'; return null;
    },
    // The wall you are really pointing at, when you point at the face of one.
    wallAt(mx, mz, far = 2.2) { const W = this.world, x = Math.floor(mx); for (const k in W.rooms) { const R = W.rooms[k], z = R.z0 - 1; if (x >= R.x0 && x <= R.x1 && mz > z + 0.05 && mz < z + far) return [x, z]; } return null; },
    mayMove(o) { const d = o && OBJ[o.id]; return !d?.mine ? 'That stays where it is.' : o.q?.length ? 'It is in the middle of something.' : o.egg > 0 ? 'There is somebody in there.' : null; },
    // ---- the attic: everything that is not out, for as long as you like ----
    owned() { const n = {}; for (const id in this.attic) if (this.attic[id] > 0) n[id] = this.attic[id]; for (const b of this.reach()) for (const s of b) if (s && ITEMS[s.id].furniture && !ITEMS[s.id].part) n[s.id] = (n[s.id] || 0) + s.n; return n; },
    unattic(id) { if (this.attic[id] > 0) { if (!--this.attic[id]) delete this.attic[id]; return true; } return take(this.reach(), id, 1); },
    toAttic(id, n = 1) { this.attic[id] = (this.attic[id] || 0) + n; },
    // Goods come off and go to the nearest place with room; the thing itself goes upstairs.
    putAway(id, n, q = 0) { for (const [, o] of this.world.objs) if (Array.isArray(o.s) && n && this.works.takes(o, id) && room(o.s, id, q)) n = add(o.s, id, n, q); if (n) n = add(this.inv, id, n, q); if (n) this.spill(id, n, q, this.player.x, this.player.z); },
    stowObj(o, i) { if (o.tray) { this.putAway(o.tray.c, o.tray.n, Math.round(o.tray.q)); o.tray = null; } if (o.br) { if (o.br.n > 7) this.putAway(o.br.id, Math.floor(o.br.n / 8), o.br.q); o.br = null; } if (o.cl) this.putAway('cloche', 1); if (o.tk) this.putAway(o.tk, 1); if (o.ck) { this.putAway(o.ck.id, o.ck.n, o.ck.q || 0); o.ck = null; } if (o.w) for (const s of o.w) if (s) this.putAway(s.id, s.n, s.q || 0); if (o.out) for (const s of o.out) this.putAway(s.id, s.n, s.q || 0); const held = o.s; if (o.lv) (this.mlv[o.id] ||= []).push(o.lv); for (const p of o.pt || []) this.toAttic(p); if (i !== undefined) { const back = this.works.drop(i); if (back) this.putAway('tube', back); } this.toAttic(o.id === 'crop' ? 's_' + o.c : o.id); if (held) for (const s of held) if (s) this.putAway(s.id, s.n, s.q || 0); },
    dPick(x, z) { const o = this.world.obj(x, z), no = this.mayMove(o); if (no) return no; this.world.setObj(x, z, null); this.hand = { o, from: [x, z] }; this.fresh(); this.sound('lift', undefined, undefined, 0.7); return true; },
    dTake(id) { if (this.hand) this.dBack(); if (ITEMS[id].floor) return false; if (!this.unattic(id)) return false; this.hand = { o: this.makeObj(ITEMS[id].obj), from: null }; this.sound('lift', undefined, undefined, 0.6); this.ui?.dirty(); return true; },
    dPut(x, z) {
      const H = this.hand; if (!H) return false; const no = this.fits(H.o.id, x, z, false); if (no) return no; this.world.setObj(x, z, H.o); if (H.from) { const a = H.from[1] * MW + H.from[0], b = z * MW + x; for (const l of this.works.links) { if (l[0] === a) l[0] = b; if (l[1] === a) l[1] = b; } this.works.nets = null; } else if (MACH[H.o.id]) this.count('placed_' + H.o.id);
      const again = !H.from && !H.o.s && (this.owned()[H.o.id] || 0) > 0 ? H.o.id : null, ry = H.o.ry; this.hand = null; H.o._p = this.time; this.count('arranged'); this.fresh(); this.view?.shake(x, z, this.time); this.fx.dust(x + 0.5, z + 0.9, 0xd8c8b0, 6); this.sound('place', undefined, undefined, 0.9); const p = this.player; if (OBJ[H.o.id].solid && !OBJ[H.o.id].hang && Math.abs(p.x - x - 0.5) < 0.7 && Math.abs(p.z - z - 0.5) < 0.7) this.unstick(); if (again) { this.dTake(again); if (this.hand && ry) this.hand.o.ry = ry; } return true;
    },
    dBack() { const H = this.hand; if (!H) return; if (H.from && !this.fits(H.o.id, ...H.from, false)) { this.world.setObj(...H.from, H.o); this.hand = null; } else { this.hand = null; this.stowObj(H.o, H.from ? H.from[1] * MW + H.from[0] : undefined); } this.sound('place', undefined, undefined, 0.5); this.fresh(); },
    dStow(x, z) { let o, i; if (this.hand) { o = this.hand.o; i = this.hand.from ? this.hand.from[1] * MW + this.hand.from[0] : undefined; if (['till', 'bedframe'].includes(o.id)) return o.id === 'till' ? 'A shop needs a till.' : 'You will want that later.'; this.hand = null; } else { o = this.world.obj(x, z); const no = this.mayMove(o); if (no) return no; if (['till', 'bedframe'].includes(o.id)) return o.id === 'till' ? 'A shop needs a till.' : 'You will want that later.'; i = z * MW + x; this.world.setObj(x, z, null); } this.stowObj(o, i); this.sound('collect', undefined, undefined, 0.6); this.fresh(); return true; },
    dTurn(o) { o = o || this.hand?.o; if (!o || OBJ[o.id].hang) return false; o.ry = ((o.ry || 0) + 1) % 4; if (!o.ry) delete o.ry; this.sound('tick', undefined, undefined, 0.6); return true; },
    // Lay a floor; the old one goes back upstairs, so changing your mind costs nothing.
    dPaint(x, z, id) { const W = this.world, f = F[ITEMS[id].floor]; if (!W.lot(x, z) || W.wall(x, z) || W.floor(x, z) === f || FLOORS[W.floor(x, z)].bed) return false; if (!this.unattic(id)) return 'That is the last of it.'; const old = FLOORITEM[W.floor(x, z)]; if (old) this.toAttic(old); W.setFloor(x, z, f); this.sound('click', undefined, undefined, 0.5); this.fx.dust(x + 0.5, z + 0.5, 0xd8c8b0, 2); this.fresh(); return true; },
    unstick() { const p = this.player, X = Math.floor(p.x), Z = Math.floor(p.z); for (let r = 0; r < 6; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (!this.world.blockedFor(X + dx, Z + dz)) { p.x = X + dx + 0.5; p.z = Z + dz + 0.5; return; } },

    // ---- walls, front and name ----
    finish2(kind, id, room = 'shop') { // buys it if you must, then puts it up
      const D = KINDF[kind][id]; if (!D) return false; if (!owns(this, kind, id)) { if (!this.pay({ coin: D.cost })) return false; this.papers[kind + id] = 1; this.count('papers'); } if (kind === 'paper' || kind === 'front') { this.world.paper[kind === 'front' ? 'front' : room] = +id; this.world.layShop(this.world.lv); this.rehome(); } else this.front[kind] = +id; this.sound('build', undefined, undefined, 0.5); this.fresh(); return true;
    },
    rehome() { for (const o of this.world.homeless.splice(0)) this.stowObj(o); },
    rename(t) { t = (t || '').toUpperCase().replace(/[^A-Z' ]/g, '').replace(/ +/g, ' ').trim().slice(0, 13).trim(); this.front.name = t || 'SALVAGE'; this.count('named'); this.sound('stamp', undefined, undefined, 0.6); return this.front.name; },
    improveCost(k) { const lv = this.imp[k] || 0, c = IMPROVE[k].cost[lv]; return c ? this.cost(c) : null; },
    improve(k) { const c = this.improveCost(k); if (!c || !this.pay(c)) return false; this.imp[k] = (this.imp[k] || 0) + 1; this.count('improved'); this.xp('keeper', 25); this.sound('build'); this.punch = 0.8; this.fresh(); return true; },
    // ---- the window ----
    setWin(k, i) { if (k >= this.shop.windows()) return false; const was = this.win[k], s = this.inv[i]; if (s && (!ITEMS[s.id].tags.length)) return false; if (was) { this.win[k] = null; const left = add(this.inv, was.id, 1, was.q || 0); if (left) { this.win[k] = was; return false; } } const t = this.inv[i]; if (s && t && t.id === s.id) { this.win[k] = { id: s.id, n: 1, q: s.q || 0 }; if (--t.n <= 0) this.inv[i] = null; this.count('windowed'); this.sound('shelve'); } else this.sound('click'); this.ui?.dirty(); return true; },

    // ---- being noticed ----
    ladder() { // checked now and then: ranks, lamps and styles all pay out here
      const r = this.rank(); if (r > this.rankHad) { this.rankHad++; this.customs.picks++; this.ui?.ranked?.(this.rankHad); this.sound('level'); return; }
      const m = this.mood(); if (m.lamps > this.lampsHad) { const n = ++this.lampsHad; if (n === 1 || n === 5) this.customs.picks++; if (n === 2) this.earn(250, 'lamp'); if (n === 3) this.toAttic('lampgull'); if (n === 5) { this.toAttic('chandelier'); this.customs.rare = 1; } this.shop.standing += n * 3; this.ui?.lamped?.(n, LAMPGIFT[n - 1]); this.sound('lamp'); this.punch = 1; return; }
      for (const k in m.tier) if (m.tier[k] > (this.styl[k] || 0)) { this.styl[k] = m.tier[k]; this.ui?.styled?.(k, m.tier[k]); this.sound('fine'); this.xp('keeper', 15 * m.tier[k]); return; }
    },
    // Overnight: whatever is on the shelves goes out to people who cannot come in.
    postOut(note) { const n = [0, 6, 14, 26][this.imp.post || 0]; if (!n) return; let c = 0, k = 0; for (let j = 0; j < n; j++) { const W = this.shop.wares(); if (!W.length) break; const w = W[Math.floor(Math.random() * W.length)], s = w.o.w[w.k]; c += this.shop.priceOf(s.id, s.q || 0); (w.o.was ||= [])[w.k] = s.id; if (!--s.n) w.o.w[w.k] = null; this.shop.sold++; this.shop.sales[s.id] = (this.shop.sales[s.id] || 0) + 1; this.shop.sat[s.id] = Math.max(0.45, (this.shop.sat[s.id] ?? 1) - 0.01); k++; } if (k) { this.earn(c, 'post'); this.count('posted', k); note(`${k} thing${k > 1 ? 's' : ''} went out by post in the night, for ${c}.`, 'letter'); } },

    // ---- machine parts ----
    parts() { const n = {}; const more = (id, k) => { if (PART[id]) n[id] = (n[id] || 0) + k; }; for (const id in this.attic) more(id, this.attic[id]); for (const b of this.reach()) for (const s of b) if (s) more(s.id, s.n); return n; },
    fitPart(o, id) { if ((o.pt?.length || 0) >= 1 + (o.lv || 0) || o.pt?.includes(id) || !this.unattic(id)) return false; (o.pt ||= []).push(id); this.count('fitted'); this.sound('ratchet'); this.ui?.dirty(); return true; },
    pullPart(o, k) { const id = o.pt?.[k]; if (!id) return false; o.pt.splice(k, 1); this.toAttic(id); this.sound('lift', undefined, undefined, 0.6); this.ui?.dirty(); return true; },
    // One pull on the bell wire.
    collectAll() { let n = 0, k = 0; const got = {}; for (const [, o] of this.world.objs) if (MACH[o.id] && o.out?.length) { for (const s of o.out.splice(0)) { this.putAway(s.id, s.n, s.q || 0); n += s.n; got[s.id] = (got[s.id] || 0) + s.n; if (!this.finds[s.id]) { this.finds[s.id] = this.day; this.ui?.first(s.id); } } o.stuck = 0; o.fresh = 0; k++; } if (n) { this.sound('bellpull'); this.ui?.dirty(); } return { n, k, got }; },
  });
}
