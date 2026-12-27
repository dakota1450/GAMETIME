// The Second Hand. You show it one thing you made, and it goes on making it. It keeps eight things in mind, if you give it the drawers for them.
import { ITEMS, RECIPES } from 'slackwater/items.js';
import { PAT, MARVEL, ware, parseWare } from 'slackwater/wares.js';
import { COPIES } from 'slackwater/oddments.js';
export function extendCopies(Game) {
  const was = { start: Game.prototype.start };
  Object.assign(Game.prototype, {
    start(...a) { const r = was.start.apply(this, a); this.setCopies(); return r; },
    setCopies() { for (let k = 0; k < COPIES; k++) { const r = RECIPES.find(r => r.design === k), id = this.copy9[k], w = id && ware(id) && parseWare(id); r.out = w ? id : 'plank'; r.in = w ? this.wareNeed(w.p, w.b, w.f, w.h, w.t) : {}; r.t = w ? Math.round(PAT[w.p].min * 1.5 + 15) : 60; } for (const p of [...this.plans]) if (p.startsWith('k_w.') && !this.copy9.includes(p.slice(2))) this.plans.delete(p); for (const id of this.copy9) if (id) this.plans.add('k_' + id); this.ui?.dirty(); },
    copyMax(o) { return Math.min(COPIES, 2 + (o?.lv || 0) * 2); },
    copyWhy(id) { const w = ITEMS[id]?.ware; return !w ? 'It only does things that you designed.' : w.m && MARVEL[w.m]?.great ? 'It has a go, and stops, and sits looking at its hands. Some things can only be made the once.' : null; },
    copySet(k, id) { if (id && (this.copyWhy(id) || this.copy9.includes(id))) return false; const old = this.copy9[k]; if (old) for (const [, o] of this.world.objs) if (o.id === 'copier') { if (o.q?.some(i => RECIPES[i].design === k)) return false; if (o.auto !== undefined && RECIPES[o.auto].design === k) o.auto = undefined; if (o.ord) o.ord = o.ord.filter(e => RECIPES[e.i]?.design !== k); } this.copy9[k] = id || null; this.setCopies(); if (id) this.count('copies9'); return true; },
  });
}
