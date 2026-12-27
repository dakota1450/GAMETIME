// The job book. You write down what you want, and it works out everything that has to happen first, in what order, and what you will have to go and fetch.
import { ITEMS, RECIPES, OBJ, MACH, CROPS, WRACK, LOOT, KIND_OF, PLANS } from 'slackwater/items.js';
import { SELLS, FOLK } from 'slackwater/folk.js';
import { DEEP } from 'slackwater/deep.js';
import { likesText } from 'slackwater/season.js';
import { queueMax, xz } from 'slackwater/works.js';
import { can, spend, add, count, room } from 'slackwater/bag.js';
export const JOBS = 3, HAND = new Set(['bench', 'stove']);
const ZONE = { strand: 'On the open sand', kelp: 'Among the kelp', wrecks: 'Round the wrecks', parish: 'In the drowned parish', rift: 'Beside the rift' }, WITH = { hatchet: 'with a hatchet', pick: 'with a pick', spade: 'with a spade', crowbar: 'with a crowbar', net: 'with a net', hand: 'by hand' };
const MINE = new Set(['spoil', 'tinlode', 'cobaltlode', 'silverlode', 'wolframlode', 'knocking', 'minecart']), ISLE = new Set(['blackoaktree', 'fallenlog', 'truffleground', 'gannetnest', 'guanoheap', 'obsrock', 'sulphurcrust', 'wildcorn', 'physicbed', 'bonerock', 'strandedbone']);
const TOLD = { clam: 'Dig where the sand is breathing', stormjar: 'A storm rod, in a storm', fogbottle: 'A fog catcher, on a foggy day', milk: 'A goat', henegg: 'Hens, in a boat', ice: 'An ice house', honey: 'A bee skep, near anything in flower', salt: 'A brine pan, at high water', herring: 'Fish for it, off the pier', mackerel: 'Fish for it, off the pier', conger: 'Fish for it, after dark', gurnard: 'Fish for it, further out', flounder: 'Fish for it, off the pier', lanternfish: 'Fish for it, late', moonfish: 'Fish for it, when there is a moon', saltfish: 'Fish for it, further out', oldcod: 'It is out there. Everybody has nearly had it', stingjelly: 'Drifting, in the deep. Go round it', oarfish: 'In the deep, when it chooses', bluejohn: 'Down the tin mine, behind something hollow', oldlight: 'Ask nobody', tideskin: 'The Undertow is wearing it', greatclaw: 'The Harbourmaster has two', lure: 'Something down there is holding it out to you', balloon: 'It got away from somebody', oldcam: 'Quill has one that does not work', gum: 'Grow it', fossil1: 'On an island, in the rock', fossil2: 'On an island, in the rock', fossil3: 'On an island, in the rock', fossil4: 'On an island, in the rock', fossil5: 'On an island, in the rock' };
let SRC = null;
function sources() {
  if (SRC) return SRC; SRC = {}; const put = (id, t, o = {}) => { const L = SRC[id] ||= []; if (!L.some(e => e.t === t)) L.push({ t, ...o }); };
  for (const id in TOLD) put(id, TOLD[id]); for (const z in WRACK) for (const [o] of WRACK[z]) { const d = OBJ[o]; if (!d) continue; if (d.pick) put(d.pick, `${ZONE[z]}, at low water`, { z }); else for (const [k] of d.drops || []) if (!['p_' + k].some(p => WRACK[z].some(e => e[0] === p))) put(k, `${ZONE[z]}, at low water`, { z }); }
  for (const o of Object.values(OBJ)) if (o.tool && !o.critter && !['crate', 'crateiron', 'wreckchest', 'wrackpile', 'digspot', 'oldpot', 'oysterrow'].includes(o.id)) for (const [k] of o.drops || []) if (ITEMS[k] && !ITEMS[k].seed) put(k, `${o.name}, ${WITH[o.tool]}${ISLE.has(o.id) ? ', on one of the islands' : MINE.has(o.id) ? ', down the tin mine' : ''}`);
  for (const [k] of LOOT.dig) put(k, 'Under the sand, where it breathes'); for (const [k] of LOOT.crate) put(k, 'In crates that wash up'); for (const [k] of LOOT.iron) put(k, 'In iron-bound crates');
  for (const c of Object.values(CROPS)) if (!c.wild) put(c.id, `Grow it. It likes ${likesText(c.id)}`, { crop: c.id }); for (const w in SELLS) for (const [id, p, s] of SELLS[w].goods || []) put(id, `${FOLK[w].name} sells it, for ${p}`, { who: w, st: s || 0 });
  for (const id in DEEP) put(id, `With a harpoon, ${Object.keys(DEEP[id].zn).map(z => ZONE[z].toLowerCase()).slice(0, 2).join(', or ')}`); return SRC;
}
export const whence = (g, id) => (sources()[id] || []).filter(e => !(e.st > g.stage)).slice(0, 5);
export const planSeller = plan => { for (const w in SELLS) for (const [p, c, s] of SELLS[w].plans || []) if (p === plan) return [w, c, s || 0]; return null; };
export const known = (g, r) => (!r.plan || g.plans.has(r.plan)) && (!r.secret || g.plans.has('x_' + r.out)) && (!r.know || g.plans.has('k_' + r.out)) && !(r.design !== undefined && !Object.keys(r.in).length);

export function extendJobs(Game) {
  const was = { update: Game.prototype.update };
  Object.assign(Game.prototype, {
    // machines of yours, by what they are: [[i, o], …]
    stations() { const M = {}; for (const [i, o] of this.world.objs) if (MACH[o.id] || HAND.has(o.id)) (M[o.id] ||= []).push([i, o]); return M; },
    makersOf(id) { const L = []; for (const r of RECIPES) if (r.out === id || KIND_OF[id]?.(r.out) && !r.know) L.push(r); return L; }, usersOf(id) { return RECIPES.filter(r => Object.keys(r.in).some(k => k === id || KIND_OF[k]?.(id)) && !(r.design !== undefined && !Object.keys(r.in).length)); },
    // Everything you own that something could be made out of, wherever it is.
    allBags() { const b = [this.inv]; for (const [i, o] of this.world.objs) { if (Array.isArray(o.s) && this.world.lot(...xz(i))) b.push(o.s); if (MACH[o.id] && o.out?.length) b.push(o.out); } return b; },
    // What it would take. Steps come out in the order they have to be done.
    planFor(ri, n = 1, more = {}) {
      const M = this.stations(), st = new Map(), steps = new Map(), raw = new Map(), add1 = (id, k) => st.set(id, (st.get(id) || 0) + k); for (const b of this.allBags()) for (const s of b) if (s) add1(s.id, s.n); const coming = new Map(); for (const id in M) for (const [, o] of M[id]) for (const q of o.q || []) { add1(RECIPES[q].out, RECIPES[q].n); coming.set(RECIPES[q].out, (coming.get(RECIPES[q].out) || 0) + RECIPES[q].n); }
      const fits = (k, id) => k === id || KIND_OF[k]?.(id), draw = (k, need) => { const L = [...st].filter(([id, c]) => c > 0 && fits(k, id)).sort((a, b) => ITEMS[a[0]].value - ITEMS[b[0]].value); for (const [id, c] of L) { const u = Math.min(c, need); st.set(id, c - u); need -= u; if (!need) break; } return need; };
      const best = (k, path) => { let b = null, bs = 1e9; for (const r of RECIPES) if (r.out === k && known(this, r) && !path.includes(k) && !r.seedy) { const own = !!M[r.at]; let s = own ? 0 : 500; for (const [i, c] of Object.entries(r.in)) { if (path.includes(i)) s += 9999; const h = [...st].reduce((t, [id, m]) => t + (fits(i, id) ? m : 0), 0); s += h >= c ? 1 : 10 + (ITEMS[i]?.value || 20) * c / r.n * 0.2; } if (s < bs && s < 9000) { bs = s; b = r; } } return b; };
      const make = (r, times, path) => { const N = r.at === 'bench' ? this.need(r) : r.in; for (const [k, c] of Object.entries(N)) { const short = draw(k, c * times); if (!short) continue; const sub = path.length < 7 ? best(k, path) : null; if (!sub) { raw.set(k, (raw.get(k) || 0) + short); continue; } const t = Math.ceil(short / sub.n); make(sub, t, [...path, k]); add1(k, t * sub.n - short); } const e = steps.get(r.i); if (e) e.n += times; else steps.set(r.i, { r, n: times, own: !!M[r.at] }); };
      const r = RECIPES[ri]; if (!more.whole) for (const [id, c] of coming) if (id === r.out) st.set(id, 0); make(r, n, [r.out]); const B = this.allBags(), S = [...steps.values()].map(e => ({ ...e, now: e.own && can(B, e.r.at === 'bench' ? this.need(e.r) : e.r.in) })); return { r, n, steps: S, raw: [...raw].map(([id, c]) => ({ id, n: c })), ready: !raw.size && S.every(e => e.own), short: S.filter(e => !e.own).map(e => e.r.at) };
    },
    // ---- the book ----
    jobAdd(i, n = 1) { if (this.jobs9.length >= JOBS) return false; const id = RECIPES[i].out; this.jobs9.push({ i, n, d: this.day, got: 0 }); this.count('jobs'); this.jobTick(0, true); return true; },
    jobDrop(k) { this.jobs9.splice(k, 1); this.ui?.dirty(); },
    // Whatever can be started, is. The last step counts itself down as it goes on, so that a job knows when it is over.
    jobTick(dt, first) {
      if (!this.jobs9?.length) return 0; const M = this.stations(); let did = 0; const p = this.player, home = this.world.lot(Math.floor(p.x), Math.floor(p.z)) || this.world.roofed(Math.floor(p.x), Math.floor(p.z));
      for (const J of [...this.jobs9]) {
        const r = RECIPES[J.i]; if (!r || r.design !== undefined && !Object.keys(r.in).length) { this.jobs9.splice(this.jobs9.indexOf(J), 1); continue; } if (J.got >= J.n) { if (!(J.wait ||= []).length || this.jobDone(J, M)) this.jobEnd(J); continue; }
        const P = this.planFor(J.i, J.n - J.got); J.p = { raw: P.raw, left: P.steps.reduce((s, e) => s + e.n, 0), short: P.short, at: P.steps.find(e => e.now)?.r.at }; for (const e of P.steps) { const B = (home || first ? [this.inv] : []).concat(this.allBags().slice(1)), last = e.r.i === J.i; let n = e.n; while (n > 0) {
          if (HAND.has(e.r.at)) { if (!M[e.r.at] || !spend(B, this.need(e.r))) break; this.jobPut(e.r, M[e.r.at][0][0], last ? J : null); }
          else { const L = (M[e.r.at] || []).filter(([, o]) => (o.q?.length || 0) < queueMax(this, o)).sort((a, b) => (a[1].q?.length || 0) - (b[1].q?.length || 0)); if (!L.length || !spend(B, e.r.in)) break; const [i, o] = L[0]; (o.q ||= []).push(e.r.i); if (last) (J.wait ||= []).push(i); this.sound('shelve', ...xz(i), 0.35); this.view?.shake(...xz(i), this.time); }
          n--; did++; if (last) J.got++; } }
        for (const o of this.world.objs.values()) if (o.out) o.out = o.out.filter(Boolean);
      }
      if (did) { this.ui?.dirty(); if (this.jobs9.some(J => J.got >= J.n && !J.wait?.length)) return did + this.jobTick(0); } return did;
    },
    jobPut(r, i, J) { const q = ITEMS[r.out].tags.length && !ITEMS[r.out].furniture ? this.works.quality(null) : 0, [x, z] = xz(i), c = this.works.chest(x, z, r.out, q); if (c && !J) { const l = add(c[0].s, r.out, r.n, q); if (l) this.give(r.out, l, q, 'quiet'); } else this.give(r.out, r.n, q, 'quiet'); this.did['b_' + r.out] = (this.did['b_' + r.out] || 0) + 1; this.finds[r.out] ||= this.day; this.xp('maker', 1); this.sound('craft', x, z, 0.6); this.view?.shake(x, z, this.time); },
    // finished, if none of the machines it was given to has any left to do
    jobDone(J) { for (const i of J.wait) if (this.world.objs.get(i)?.q?.includes(J.i)) return false; return true; },
    jobEnd(J) { const k = this.jobs9.indexOf(J); if (k >= 0) this.jobs9.splice(k, 1); const r = RECIPES[J.i], at = J.wait?.length ? OBJ[this.world.objs.get(J.wait[0])?.id]?.name : null; this.count('jobsdone'); this.sound('orderdone', undefined, undefined, 0.6); this.ui?.note?.(`${J.n * r.n > 1 ? J.n * r.n + ' × ' : ''}${ITEMS[r.out].name}, done.${at ? ` In the ${at.toLowerCase()}.` : ''}`, r.out); this.ui?.dirty(); },
    update(dt, ...a) { const r = was.update.call(this, dt, ...a); if (this.jobs9?.length && !this.asleep && (this.jt9 = (this.jt9 || 0) - dt) <= 0) { this.jt9 = 1.6; this.jobTick(dt); } return r; },
  });
}
