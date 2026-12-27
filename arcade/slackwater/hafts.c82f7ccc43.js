// Something to hold it by. A handle that you made goes on a tool that you own, and the tool takes after it.
// Seven tools, thirteen natures, and a handle has two of them, so there is a good deal to find out by hitting things.
import { ITEMS, OBJ, LOOT, CROPS } from 'slackwater/items.js';
import { NAT, NKEYS } from 'slackwater/natures.js';
import { TOOLS } from 'slackwater/folk.js';
import { ware } from 'slackwater/wares.js';
import { SHORE, MW } from 'slackwater/defs.js';
import { suits as suitsNow } from 'slackwater/season.js';
import { clamp, pick } from 'slackwater/math.js';
export const HELD = ['hatchet', 'pick', 'spade', 'crowbar', 'net', 'can', 'rod'], CLASS = t => t === 'net' || t === 'can' || t === 'rod' ? t : 'hit';
// what it does, by what it is most like. One line each, and every one of them is so.
export const DOES = {
  hit: {
    b: 'What it turns up is oftener fine.', w: 'Under the water, every blow is a breath. Above it, there is sometimes something warm in what comes out.', s: 'The longer you go on without stopping, the more there is.', f: 'What comes loose comes to you, and what grew there will be back tomorrow.',
    q: 'It is down again before you have lifted it.', l: 'You hit one thing, and everything next to it hears.', d: 'It goes on down. Sometimes there is something underneath.', c: 'The clock waits while you work.',
    a: 'On the sand, it finds one more. Anywhere else, it finds something that ought to be on the sand.', h: 'It goes through in fewer.', o: 'Somebody was here before you, and dropped something.', u: 'Now and then the thing does not notice that it has gone.', x: 'What comes out is not always what was in there.',
  },
  net: {
    b: 'What it catches is oftener fine.', w: 'Under the water, every catch is a breath. Above it, there is sometimes something warm in the bottom.', s: 'The longer you go on without stopping, the more there are.', f: 'They do not mind it. They bring a friend.',
    q: 'It is over them before they have looked up.', l: 'Everything else near by runs to see, and into the net.', d: 'It scoops. There is something in with the sand.', c: 'The clock waits while you creep up on things.',
    a: 'It finds one more. It always finds one more.', h: 'It takes in whatever is lying about, as well.', o: 'There is something of somebody\'s in the bottom of it.', u: 'Now and then the thing does not notice that it has been caught.', x: 'There was a crab in it. There was certainly a crab.',
  },
  can: {
    b: 'What it waters comes up finer.', w: 'Things come on under it that are out of their month.', s: 'There is one more on the plant than there would have been.', f: 'It is as good as feeding them.',
    q: 'Now and then a thing grows while you are looking.', l: 'It waters the beds in front and behind.', d: 'There is a good deal more in it than there is room for.', c: 'The beds stay wet for another day.',
    a: 'Sea or sweet, each bed gets the one it likes.', h: 'It does not waste a drop. It often does not use one.', o: 'It washes things up out of the bed. They have been there for years.', u: 'The plants trust it. They let it have a seed.', x: 'Something else comes up beside them. You did not plant it.',
  },
  rod: {
    b: 'What you land is oftener fine.', w: 'Some of them come up already smoked.', s: 'They tell one another. After the first, the rest come sooner.', f: 'The line gives, and does not go.',
    q: 'They bite before the float has settled.', l: 'It calls them, and they come in twos.', d: 'It goes down to where the large ones are.', c: 'The clock waits while your line is out.',
    a: 'There is something else of the sea\'s on the hook as well.', h: 'It fetches them in quicker.', o: 'It comes up with a fish, and with something that a person lost.', u: 'They do not know that they are caught, and hardly run.', x: 'It is not always a fish.',
  },
};
const OLD = ['coin', 'coin', 'spoons', 'buttons', 'pipe', 'cork', 'bone', 'doll'], SEAS = ['seaglass', 'cockle', 'driftwood', 'starfish', 'mussel', 'cork'], HOT = ['seacoal', 'seacoal', 'seacoal', 'candle', 'ember'], ALWAYS = ['seaglass', 'starfish', 'buttons', 'mushroom', 'amber', 'flint'];
const num = k => parseInt(NAT[k].col.slice(1), 16), FULL = 8.5;
// What a handle brings to a tool: its strongest nature, and rather less of the next.
export const powersOf = (id, q = 0) => { const w = ware(id)?.ware; if (w?.p !== 'haft') return []; const m = (1 + q * 0.13) * (w.m ? 1.15 : 1), L = [[w.T.lead, clamp(w.T.v[0] / FULL, 0.25, 1.25) * m]]; if (w.T.next) L.push([w.T.next, clamp(w.T.v[1] / FULL, 0.2, 1.1) * m * 0.85]); return L; };
export const MUCH = v => v > 1.15 ? 'a great deal' : v > 0.7 ? 'a good deal' : v > 0.4 ? 'somewhat' : 'a little';
export const newHafts = () => ({ on: {}, seen: {} });
export const haftMesh = (t, lv, id) => `h~${t}${lv}~${id}`;

export function extendHafts(Game) {
  const P = Game.prototype, was = {}; for (const k of ['start', 'update', 'damage', 'hitNode', 'breakNode', 'gather', 'pour', 'wet', 'reap', 'canHolds', 'wareDawn', 'load', 'kept']) was[k] = P[k];
  const spend = (g, k) => Math.random() < k;
  Object.assign(P, {
    // ---- what is on what ----
    hafted(t) { return this.haft9.on[t] || null; },
    knack9(t) { let n = 0; for (const k of NKEYS) if (this.haft9.seen[t + k]) n++; return n; },
    // How much of one nature a tool has about it: from its own handle, and half of whatever the same old axe is lending round.
    hk(t, k) {
      const C = this.hkc ||= {}; if (C[t] === undefined) { const o = C[t] = {}, H = this.haft9.on, on = H[t], n = 1 + this.knack9(t) / 13 * 0.25; if (on) for (const [j, v] of powersOf(on.id, on.q)) o[j] = (o[j] || 0) + v * n; for (const u of HELD) if (u !== t && H[u] && ware(H[u].id)?.ware.m === 'sameaxe') { for (const [j, v] of powersOf(H[u].id, H[u].q)) o[j] = (o[j] || 0) + v * 0.5; break; } C[t + '!'] = Object.keys(o).length; }
      return C[t][k] || 0;
    },
    has9(t) { this.hk(t, 'b'); return this.hkc[t + '!'] > 0; },
    toolMesh(t) { const on = this.haft9.on[t]; return on ? haftMesh(t, this.tools[t], on.id) : `t_${t}${this.tools[t]}`; },
    swing9(t) { return 1 / (1 + 0.6 * this.hk(t, 'q')); },
    // It comes off a shelf, out of a chest or out of your pack, and whatever was on there goes back in your pack.
    fitHaft(t, id, q = 0) {
      if (!HELD.includes(t) || !powersOf(id, q).length) return null; let got = 0; for (const b of this.reach()) { for (let i = 0; i < b.length && !got; i++) if (b[i]?.id === id && (b[i].q || 0) === q) { if (--b[i].n <= 0) b[i] = null; got = 1; } if (got) break; } if (!got) return null;
      this.offHaft(t, 1); this.haft9.on[t] = { id, q, d: this.day }; this.hkc = null; const fresh = powersOf(id, q).map(e => e[0]).filter(k => !this.haft9.seen[t + k]); for (const k of fresh) this.haft9.seen[t + k] = this.day; if (fresh.length) { this.xp('maker', 12 * fresh.length); this.count('haftways', fresh.length); } this.count('hafted'); this.hkc = null; this.ui?.dirty(); return { fresh };
    },
    offHaft(t) { const on = this.haft9.on[t]; if (!on) return false; delete this.haft9.on[t]; this.hkc = null; this.give(on.id, 1, on.q || 0, 'quiet'); this.ui?.dirty(); return true; },
    start(...a) { this.haft9 = newHafts(); this.hkc = this.run9 = this.slow9 = null; return was.start.apply(this, a); },
    load(o) { this.haft9 = newHafts(); const r = was.load.call(this, o); this.hkc = null; for (const t in this.haft9.on) if (!powersOf(this.haft9.on[t].id).length) delete this.haft9.on[t]; return r; },
    kept(m) { if (m === 'sameaxe' && HELD.some(t => this.haft9.on[t] && ware(this.haft9.on[t].id)?.ware.m === m)) return true; return was.kept.call(this, m); },
    // ---- a little of what it is, coming off it ----
    show9k(k, x, z, say, y = 0.9) { const c = num(k); this.fx.sparks(x, y * 0.6, z, c, 7, 0.55); if (say) this.fx.text(x, y, z, say, { c: NAT[k].col, size: 14, life: 0.95 }); this.sound('count', x, z, 0.35, { pitch: 0.9 + NKEYS.indexOf(k) * 0.05 }); },
    odd9(v) { const L = Object.keys(this.finds).filter(i => { const it = ITEMS[i]; return it && !it.furniture && !it.floor && !it.seed && !it.part && !it.gad && !it.ware && !it.box && it.value >= v * 0.9 + 4 && it.value <= v * 3.5 + 26; }); return pick(L.length > 3 ? L : ALWAYS); },
    // Whatever has just come out of something. Everything that is not about the blow itself is in here.
    more9(t, x, z, got, sea) {
      const K = k => this.hk(t, k), cx = x + 0.5, cz = z + 0.5, first = got.find(d => ITEMS[d.id]) || null, out = (id, n = 1) => this.spill(id, n, this.finish(id), x, z, 3.2);
      const s = K('s'); if (s) { const S = this.run9; if (S && S.t === t && this.time - S.at < 8) S.n++; else this.run9 = { t, n: 0 }; const R = this.run9; R.at = this.time; if (R.n && first && spend(this, Math.min(0.8, R.n * 0.15 * s))) { out(first.id); this.show9k('s', cx, cz, `${R.n + 1} in a row`); } }
      const d = K('d'); if (d && spend(this, 0.4 * d)) { const [id, n] = this.roll(LOOT.dig); out(id, n); this.show9k('d', cx, cz, 'and under it'); }
      const a = K('a'); if (a) { if (sea && first && spend(this, 0.5 * a)) { out(first.id); this.show9k('a', cx, cz, 'one more'); } else if (!sea && spend(this, 0.28 * a)) { out(pick(SEAS)); this.show9k('a', cx, cz, 'a long way up'); } }
      const o = K('o'); if (o && spend(this, 0.28 * o)) { out(pick(OLD)); this.show9k('o', cx, cz, 'somebody\'s'); }
      const w = K('w'); if (w && this.under < 0.3 && spend(this, 0.28 * w)) { out(pick(HOT)); this.show9k('w', cx, cz, 'still warm'); }
    },
    // ---- hitting things ----
    damage(t) { return was.damage.call(this, t) * (1 + 0.65 * this.hk(t, 'h')); },
    hitNode(x, z, o, dx = 0, dz = 0) {
      const t = this.toolFor(o), on = t && this.has9(t) && !this.tooHard(o), r = was.hitNode.call(this, x, z, o, dx, dz); if (!on) return r; const K = k => this.hk(t, k), lead = this.haft9.on[t] && ware(this.haft9.on[t].id)?.ware.T.lead; if (lead) this.fx.sparks(x + 0.5, 0.5, z + 0.5, num(lead), 3, 0.5);
      if (K('w') && this.under > 0.3) this.air = Math.min(this.airMax(), this.air + 1.6 * K('w'));
      const l = K('l'); if (l && !this.loud9) { this.loud9 = 1; let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = (i || j) && this.world.obj(x + i, z + j), D = q && OBJ[q.id]; if (!D || D.tool !== OBJ[o.id].tool || q.id === 'wreckchest' || this.tooHard(q)) continue; n++; q.hp = (q.hp ?? D.hp) - this.damage(t) * Math.min(1, 0.6 * l); this.view?.shake(x + i, z + j, this.time); this.fx.sparks(x + i + 0.5, 0.45, z + j + 0.5, num('l'), 3, 0.4); if (q.hp <= 0) this.breakNode(x + i, z + j, q); } if (n) { this.fx.ring(x + 0.5, z + 0.5, num('l'), 1.7, 0.3); this.sound('clang', x, z, 0.18, { pitch: 0.7 }); } this.loud9 = 0; }
      return r;
    },
    breakNode(x, z, o) {
      const t = this.toolFor(o); if (!t || o.id === 'wreckchest' || !HELD.includes(t) || !this.has9(t)) return was.breakNode.call(this, x, z, o); const K = k => this.hk(t, k), st = this.st, ff = st.fineFind, n0 = this.drops.length, i = z * MW + x, sea = z >= SHORE; st.fineFind = ff + 0.34 * K('b'); let r;
      try { r = was.breakNode.call(this, x, z, o); this.more9(t, x, z, this.drops.slice(n0), sea); } finally { st.fineFind = ff; } const got = this.drops.slice(n0), p = this.player, cx = x + 0.5, cz = z + 0.5;
      if (K('x')) for (const d of got) if (ITEMS[d.id].value < 70 && spend(this, 0.3 * K('x'))) { d.id = this.odd9(ITEMS[d.id].value); d.q = this.finish(d.id); this.show9k('x', cx, cz, 'that was not in there'); }
      if (K('f')) { for (const d of got) { d.x = p.x + (d.x - cx) * 0.6; d.z = p.z + (d.z - cz) * 0.6; d.t = 0.2; } const G = this.world.gone.get(i); if (G && G.d > this.day + 1 && G.d < 9999 && spend(this, 0.35 + 0.5 * K('f'))) { G.d = this.day + 1; this.show9k('f', cx, cz, 'back tomorrow'); } }
      if (K('u') && !this.world.obj(x, z) && spend(this, 0.24 * K('u'))) { const c = { ...o }; delete c.hp; delete c._j; this.world.gone.delete(i); this.world.setObj(x, z, c); this.show9k('u', cx, cz, 'still there', 1.3); }
      return r;
    },
    // ---- catching things ----
    gather(x, z, o) {
      const D = OBJ[o.id]; if (!D.critter || D.pick || !this.has9('net') || this.net9) return was.gather.call(this, x, z, o); const K = k => this.hk('net', k), st = this.st, ff = st.fineFind, id = D.drops[0][0], cx = x + 0.5, cz = z + 0.5; this.net9 = 1; st.fineFind = ff + 0.34 * K('b'); let r;
      try {
        r = was.gather.call(this, x, z, o); if (K('w') && this.under > 0.3) this.air = Math.min(this.airMax(), this.air + 5 * K('w')); this.more9('net', x, z, [{ id }], true); if (K('f') && spend(this, 0.5 * K('f'))) { this.spill(id, 1, this.finish(id), x, z); this.show9k('f', cx, cz, 'and a friend'); }
        if (K('x') && spend(this, 0.3 * K('x'))) { const w = this.odd9(ITEMS[id].value); this.spill(w, 1, 0, x, z); this.show9k('x', cx, cz, 'what was that'); }
        const R = K('l') ? 1.5 + 1.8 * K('l') : 0, S = K('h') ? 1.2 + 1.6 * K('h') : 0, M = Math.ceil(Math.max(R, S)); let n = 0; for (let j = -M; j <= M; j++) for (let i = -M; i <= M; i++) { const q = (i || j) && this.world.obj(x + i, z + j), E = q && OBJ[q.id]; if (!E) continue; const d = Math.hypot(i, j); if ((E.critter && !E.pick && d <= R) || (E.pick && d <= S)) { was.gather.call(this, x + i, z + j, q); n++; } } if (n) { const k = R ? 'l' : 'h'; this.show9k(k, cx, cz, `and ${n} more`); this.fx.ring(cx, cz, num(k), Math.max(R, S), 0.4); }
        if (K('u') && !this.world.obj(x, z) && spend(this, 0.3 * K('u'))) { this.world.setObj(x, z, { ...o }); this.show9k('u', cx, cz, 'still there', 1.1); }
      } finally { st.fineFind = ff; this.net9 = 0; } return r;
    },
    // ---- the garden ----
    canHolds() { return Math.round(was.canHolds.call(this) * (1 + 0.9 * this.hk('can', 'd'))); },
    pour(x, z) {
      if (!this.has9('can')) return was.pour.call(this, x, z); const K = k => this.hk('can', k), W = this.water; this.can9 = 1; let r; try { r = was.pour.call(this, x, z); if (r && K('l')) { const far = K('l') > 0.8; for (const [i, j] of [[0, -1], [0, 1], ...(far ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : [])]) if (this.wet(x + i, z + j, this.waterKind)) { this.count('watered'); this.fx.sparks(x + i + 0.5, 0.4, z + j + 0.5, 0x8ad0f0, 5, 0.4); } } } finally { this.can9 = 0; }
      if (r && K('h') && spend(this, 0.68 * K('h'))) { this.water = W; this.show9k('h', x + 0.5, z + 0.5, 'not a drop'); } return r;
    },
    wet(x, z, kind) {
      if (!this.can9) return was.wet.call(this, x, z, kind); const K = k => this.hk('can', k), o = this.world.obj(x, z), C = o?.id === 'crop' && CROPS[o.c]; if (C && K('a')) kind = C.likes === 'brine' ? 'brine' : 'sweet'; const r = was.wet.call(this, x, z, kind); if (!r || !C || o.hd9 === this.day) return r; o.hd9 = this.day; const cx = x + 0.5, cz = z + 0.5, young = o.g < C.days;
      if (K('b') && spend(this, 0.6 * K('b'))) { o.lk++; this.fx.sparks(cx, 0.4, cz, num('b'), 5, 0.4); } if (K('s')) o.sw9 = Math.max(o.sw9 || 0, K('s')); if (K('f') && spend(this, 0.4 * K('f')) && (o.fd || 0) < 3) { o.fd = (o.fd || 0) + 1; this.show9k('f', cx, cz, 'fed'); }
      if (young && ((K('q') && spend(this, 0.36 * K('q'))) || (K('w') && spend(this, (suitsNow(o.c, this.day, 0) < 0 ? 0.8 : 0.12) * K('w'))))) { o.g = Math.min(C.days, o.g + 1); this.show9k(K('q') ? 'q' : 'w', cx, cz, o.g >= C.days ? 'ready' : 'it grew'); this.view?.shake(x, z, this.time); }
      if (K('c')) o.cw9 = K('c'); if (K('o') && spend(this, 0.12 * K('o'))) { this.spill(pick(OLD), 1, 0, x, z); this.show9k('o', cx, cz, 'somebody\'s'); } if (K('u') && ITEMS['s_' + o.c] && spend(this, 0.2 * K('u'))) { this.spill('s_' + o.c, 1, 0, x, z); this.show9k('u', cx, cz, 'a seed'); } if (K('x') && spend(this, 0.12 * K('x'))) { this.spill(this.odd9(ITEMS[o.c].value * 0.6), 1, 0, x, z); this.show9k('x', cx, cz, 'and what is that'); } return r;
    },
    reap(o) { const r = was.reap.call(this, o); if (o.sw9) { if (Math.random() < 0.65 * o.sw9) r.n++; o.sw9 = 0; } return r; },
    // Beds that were watered cold are still wet in the morning.
    wareDawn(note) { for (const [i, o] of this.world.objs) if (o.id === 'crop' && o.cw9) { if (Math.random() < 0.8 * o.cw9) { const x = i % MW, z = (i / MW) | 0; was.wet.call(this, x, z, CROPS[o.c].likes === 'brine' ? 'brine' : 'sweet'); } o.cw9 = 0; } return was.wareDawn.call(this, note); },
    // ---- the line ----
    bite9() { const R = this.run9, s = this.hk('rod', 's'); return Math.max(0.22, 1 - 0.5 * this.hk('rod', 'q')) * (s && R?.t === 'rod' && this.time - R.at < 25 ? Math.max(0.2, 1 - 0.7 * s) : 1); },
    landed9(f, n, q) {
      if (!this.has9('rod')) return [f.id, n, q]; const K = k => this.hk('rod', k), x = f.x - 0.5, z = f.z - 0.5, p = this.player, n0 = this.drops.length; let id = f.id; if (K('l') && spend(this, 0.45 * K('l'))) { n++; this.show9k('l', p.x, p.z, 'two of them', 1.5); } if (!q && K('b') && spend(this, 0.4 * K('b'))) { q = Math.random() < 0.25 ? 2 : 1; } if (K('s')) this.run9 = { t: 'rod', n: 1, at: this.time };
      if (K('a') && spend(this, 0.5 * K('a'))) { this.spill(pick(SEAS), 1, 0, f.x, f.z, 5); this.show9k('a', p.x, p.z, 'and this', 1.5); } if (K('o') && spend(this, 0.4 * K('o'))) { this.spill(pick(OLD), 1, 0, f.x, f.z, 5); this.show9k('o', p.x, p.z, 'somebody\'s', 1.5); }
      if (K('w') && ITEMS[id].value < ITEMS.smokedfish.value && spend(this, 0.5 * K('w'))) { id = 'smokedfish'; this.show9k('w', p.x, p.z, 'done to a turn', 1.5); } else if (K('x') && spend(this, 0.3 * K('x'))) { id = this.odd9(ITEMS[id].value); this.show9k('x', p.x, p.z, 'that is not a fish', 1.5); }
      for (const d of this.drops.slice(n0)) { d.vx = (p.x - f.x) * 1.5; d.vz = (p.z - f.z) * 1.5; } return [id, n, q];
    },
    // ---- the clock ----
    update(dt, ...a) {
      const p = this.player, T = !p ? null : p.act ? p.act.tool : p.fish ? 'rod' : p.hold && OBJ[p.hold.t?.o?.id]?.critter ? 'net' : null, k = T && !this.asleep ? this.hk(T, 'c') : 0; if (k) this.slow9 = { k, t: this.time + 0.55 }; const S = this.slow9; if (!S || S.t < this.time) return was.update.call(this, dt, ...a); const p0 = this.pace; this.pace = (p0 || 1) * (1 + 5 * Math.min(1.3, S.k)); try { return was.update.call(this, dt, ...a); } finally { this.pace = p0; }
    },
  });
}
export const toolName = t => TOOLS[t].name.toLowerCase();
