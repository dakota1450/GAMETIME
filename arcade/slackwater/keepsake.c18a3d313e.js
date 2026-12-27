// The keepsake. One thing that you made, worn on a cord. On a stand it changes the shop, on a stone it changes the town, and on you it changes you.
import { ITEMS } from 'slackwater/items.js';
export const WORN = {
  b: ['lamp', 0.055, 'You carry more light about with you.'], w: ['pet', 0.09, 'Animals take to you sooner.'], s: ['crop', 0.022, 'Plants give you one more, now and then.'], f: ['swim', 0.022, 'You move more easily under the water.'], q: ['speed', 0.011, 'You walk faster.'], l: ['magnet', 0.11, 'Loose things come when you are near.'], d: ['air', 0.032, 'Your air lasts longer.'],
  c: ['fish', 0.03, 'Fish pull less, and tire sooner.'], a: ['bite', 0.045, 'Fish bite sooner.'], h: ['hit', 0.045, 'Your tools land harder.'], o: ['twice', 0.007, 'Now and then, what you pick up is two.'], u: ['calm', 0.045, 'Wild things are slower to notice you.'], x: ['fineFind', 0.011, 'What you pick up is oftener fine.'],
};
const MOST = { calm: 0.9, bite: 1.5, fish: 1.2, twice: 0.5 }; // some of these run out of sense before they run out of numbers
export function extendKeepsake(Game) {
  const was = { refresh: Game.prototype.refresh, kept: Game.prototype.kept };
  Object.assign(Game.prototype, {
    // What wearing a thing would do: [nature, how much of it, stat, amount]
    wornFor(id, q = 0) { const w = ITEMS[id]?.ware; if (!w) return []; const k = (1 + q * 0.2) * (w.m ? 1.6 : 1); return [[w.T.lead, w.T.v[0]], [w.T.next, w.T.v[1]]].filter(e => e[0] && WORN[e[0]]).map(([n, v]) => [n, Math.min(9, v) * k, WORN[n][0], Math.min(9, v) * k * WORN[n][1]]); },
    refresh() { const s = was.refresh.call(this); if (this.worn9) for (const [, , st, v] of this.wornFor(this.worn9.id, this.worn9.q)) s[st] = (s[st] || 0) + v; for (const k in MOST) if (s[k] > MOST[k]) s[k] = MOST[k]; return s; },
    // A great one works round your neck as well as it does in your pack.
    kept(m) { was.kept.call(this, m); const w = this.worn9 && ITEMS[this.worn9.id]?.ware?.m; if (w) this.keptS.add(w); return this.keptS.has(m); },
    // Put one on. What was there goes back in the pack.
    putOn9(id, q = 0) { if (!ITEMS[id]?.ware) return false; const old = this.worn9; this.worn9 = { id, q }; if (old) this.give(old.id, 1, old.q || 0, 'quiet'); this.keptT = -9; this.count('worn9'); this.refresh(); this.ui?.dirty(); return true; },
    takeOff9() { const old = this.worn9; if (!old) return false; this.worn9 = null; this.give(old.id, 1, old.q || 0, 'quiet'); this.keptT = -9; this.refresh(); this.ui?.dirty(); return true; },
  });
}
