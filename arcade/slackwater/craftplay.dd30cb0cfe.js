// What the back wall does besides make things: what turns up inside a stone, what a cheese does in the night, what is in the books, and what a room is like with a record on.
import { ITEMS } from 'slackwater/items.js';
import { BOOK, DISC, DISCS, FOUND_IN, CHEESES } from 'slackwater/crafts.js';
import { NAT } from 'slackwater/natures.js';
import { MW } from 'slackwater/defs.js';
export const HORN = (q = 0) => 8 + q * 2; // how much of its nature a record puts into a room
// A page out of each, and which box it will put you in mind of.
export const PAGE = {
  blankbook: ['Page one. Page two. Somebody has turned down the corner of page two. Page three.', null],
  shellbook: ['Take the shell in your left hand, and hold it to your ear. If you can hear the sea, it is a shell. If you can hear somebody asking who this is, put it back where you found it, the same way up.', 'inland'],
  flowerbook: ['PRIMROSE. By the wall, on a wet Tuesday. We had said four o\'clock. DAISY. The same place, half past five. DAISY. A quarter to seven. I have pressed some of the rain as well, as best I could.', 'bride'],
  fishbook: ['One: eat it. Two: eat it cold. Three: give it to somebody who has annoyed you. Thirty: a kite (see the drawing). Forty-one: put it back. You would be surprised how few people get to forty-one.', 'catch'],
  songbook: ['The second verse is generally sung as "and never came home". This is a mistake. The old books all have "and never came home late". It is a song about somebody who was very good at being on time. All join in.', 'evening'],
  ghostbook: ['The ninth ghost is only ever seen by people who are reading. It stands behind the chair, on the left, and reads along. It is slower than you are. If you turn over too soon, you will hear it sigh. Not yet. Wait. Now.', 'anybody'],
  tidebook: ['FOURTH DAY. High water at ten past six. It was late, because it had met somebody. FIFTH DAY. High water at seven o\'clock. It does not wish to talk about the fourth day. SIXTH DAY. See the fourth day.', 'sea'],
  machinebook: ['Part A turns part B. Part B lifts part C. Nobody has been able to find out what part C is for. But when we took it out, the whole machine stopped, and stood there, and seemed to be waiting for it to come back.', 'winds'],
  lovebook: ['You go round and round, and you never look at me for more than a second. I counted. It is one second in every nine, and I have arranged my evenings about it. The last page is in a different hand. It says: I was counting too.', 'question'],
  bigbook: ['Of the largest of them we have only a part, and we do not know which part. We have drawn a small boat beside it, to show the size. We have since been told that it has drawn one as well.', 'nobody'],
};
export function extendCrafts(Game) {
  const G = Game.prototype, was = { made: G.made, refresh: G.refresh, aura9: G.aura9, lift: G.lift, wareDawn: G.wareDawn, heard9: G.heard9 };
  Object.assign(G, {
    made(r, o, x, z, live) {
      const first = !this.did['m_' + r.out]; was.made.call(this, r, o, x, z, live); if (!o) return;
      if (r.at === 'gemwheel' && r.out !== 'stylus' && Math.random() < 0.13 + (o.lv || 0) * 0.04) { let w = Math.random() * FOUND_IN.reduce((a, e) => a + e[1], 0), id = 'amber'; for (const [k, n] of FOUND_IN) if ((w -= n) <= 0) { id = k; break; } this.works.put(o, id, 1); this.count('insides'); if (live) { this.fx?.ring(x + 0.5, z + 0.5, 0xffe27a, 1.4, 0.6); this.sound('discover', x, z, 0.6, { pitch: 1.3 }); this.fx?.text(x + 0.5, 1.5, z + 0.4, ITEMS[id].name, { c: '#ffe27a', size: 18, life: 1.6 }); } }
      if (r.at === 'preparator') this.works.put(o, 'bone', 1 + (r.t > 140 ? 1 : 0)); // it is surprising what is left over
      if (r.at === 'bindery' && first) { const e = o.out?.find(e => e.id === r.out && (e.q || 0) < 2); if (e) { if (--e.n <= 0) o.out.splice(o.out.indexOf(e), 1); this.works.put(o, r.out, 1, 2); this.ui?.strip?.(`${this.ui.img(r.out)} <b>${ITEMS[r.out].name}</b> <span>The first one off the press. It is always the best.</span>`, 'nt', 3600); } } // the first edition
      if (ITEMS[r.out].disc && first) this.count('discs');
    },
    // ---- a cheese left alone ----
    wareDawn(note) {
      was.wareDawn.call(this, note); let n = 0; for (const [, o] of this.world.objs) if (o.id === 'cheesecave' && o.out?.length) { const L = o.out.splice(0); for (const e of L) { const up = ITEMS[e.id]?.cheese && (e.q || 0) < 2; if (up) n += e.n; this.works.put(o, e.id, e.n, (e.q || 0) + (up ? 1 : 0)); } }
      if (n) { this.count('ripened', n); note(n > 1 ? 'The cheeses in the cellar have come on in the night.' : 'The cheese in the cellar has come on in the night.'); }
    },
    // ---- reading what you print ----
    readBook(id) {
      const B = BOOK[id], P = PAGE[id]; if (!B) return false; const R = this.read9 ||= {}, first = !R[id]; if (first) { R[id] = this.day; this.count('read9'); this.xp(B[0], B[1]); this.hour = Math.min(25.9, this.hour + 0.25); this.sound('fine'); }
      this.ui?.book22?.(id, first, P[1]); return true;
    },
    heard9() { const L = was.heard9.call(this), R = this.read9 || {}; for (const id in R) { const o = PAGE[id]?.[1]; if (o && !this.box9.occ[o] && !L.includes(o)) L.push(o); } return L; },
    // ---- the horn player ----
    horns9() { const R = this.world.rooms.shop, L = []; for (const [i, o] of this.world.objs) if (o.id === 'gramophone' && o.disc && ITEMS[o.disc.id]) { const x = i % MW, z = Math.floor(i / MW); if (x >= R.x0 && x <= R.x1 && z >= R.z0 && z <= R.z1) L.push({ x, z, o, k: ITEMS[o.disc.id].disc, q: o.disc.q || 0 }); } return L; },
    playing9() { return this.disc9 && this.shop.open ? this.disc9 : null; },
    setDisc(o, id, q = 0, x, z) { if (o.disc) this.give(o.disc.id, 1, o.disc.q || 0, 'quiet'); o.disc = id ? { id, q } : null; if (!id) delete o.disc; else { const M = this.heard ||= {}; if (!M[ITEMS[id].disc]) { M[ITEMS[id].disc] = this.day; this.count('played9'); this.xp('keeper', 14); } } this.keptT = -9; this.refresh(); if (x !== undefined) this.view?.shake(x, z, this.time); this.ui?.dirty(); return this.disc9?.o === o; },
    refresh() { if (this.world?.rooms) this.disc9 = this.horns9()[0] || null; return was.refresh.call(this); },
    aura9() { const A = was.aura9.call(this), D = this.disc9; if (D) A[D.k] = (A[D.k] || 0) + HORN(D.q); return A; },
    lift(x, z) { const o = this.world.obj(x, z), d = o?.id === 'gramophone' && o.disc, r = was.lift.call(this, x, z); if (r === true && d) { this.give(d.id, 1, d.q || 0, 'quiet'); this.refresh(); } return r; },
  });
}
export const discCol = k => parseInt(NAT[k].col.slice(1), 16);
