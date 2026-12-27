// What people do with the time it takes to decide.
import { OBJ } from 'slackwater/items.js';
import { DOOR } from 'slackwater/world.js';

const HABIT = {
  hobb: ['Sound enough.', 'weigh'], mim: ['One for each.', 'count'], dov: ['That big?', 'hop'], brill: ['Show your sums.', 'peer'],
  sexton: ['Room for one more.', 'bow'], vane: ['Plenty of time.', 'turn'], ash: ['A little light.', 'bow'], mossop: ['Nearly.', 'peer'],
  lisle: ['Send it on.', 'turn'], oke: ['Must write that down.', 'peer'], dame: ['He had one.', 'bow'], long: ['One. Two. One.', 'count'],
};
const TALK = [['Any luck?', 'Somebody else had it.'], ['Tide in?', 'Up to here.'], ['After you.', 'I was hoping so.'], ['How is the pier?', 'Shorter.'], ['For a friend?', 'If it fits.'], ['Is this the end?', 'It was.']];
const near = (a, b, d) => Math.hypot(a.x - b.x, a.z - b.z) < d;
const free = c => c.in && (c.st === 'look' || c.st === 'browse' || c.st === 'queue' && c.pat > 0.55) && !c.v;
export function extendShopLife(Game, Shop) {
  Game.prototype.counterAt = function (x, z) {
    const a = (this.world.obj(x, z)?.ry || 0) * Math.PI / 2, C = Math.cos(a), S = Math.sin(a);
    return { x: x + 0.5 + 0.27 * C + 0.13 * S, y: 0.5, z: z + 0.5 - 0.27 * S + 0.13 * C, dx: -0.39 * C, dz: 0.39 * S, t: this.time };
  };
  Object.assign(Shop.prototype, {
    bendLine(L, used) {
      const R = this.g.world.rooms.shop, moves = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let j = L.length - 1; j >= 0 && L.length < 26;) {
        const [x, z] = L[j]; let next = null;
        for (const [dx, dz] of moves) { const X = x + dx, Z = z + dz; if (Z === R.z1 && X === DOOR.x || !this.inside(X, Z) || used.has(X + ',' + Z) || this.blocked(X, Z)) continue; next = [X, Z]; break; }
        if (!next) { j--; continue; } L.push(next); used.add(next.join(',')); j = L.length - 1;
      }
    },
    remark(c, text, pose, at) {
      const g = this.g; if (g.time < (this.hush || 0) || this.hag || c.st === 'pay') return false;
      this.hush = g.time + 2.2; c.aside = { text, pose, at, t: g.time }; g.snd?.at('mutter', c.x, c.z, 0.64, { pitch: c.k === 'child' ? 1.6 : c.k === 'tall' ? 0.64 : 0.92 + c.ph % 0.32 }); return true;
    },
    inspect(c) {
      c.sight = null; const w = c.want, d = OBJ[w.o.id], s = w.o.w?.[w.k]; if (!s) return;
      const [x, y, z] = d.at[w.k], a = d.hang ? 0 : (w.o.ry || 0) * Math.PI / 2, C = Math.cos(a), S = Math.sin(a);
      c.sight = { x: w.x + 0.5 + x * C + z * S, y, z: w.z + (d.hang ? 1.03 : 0.5) - x * S + z * C };
      if (c.reg && HABIT[c.reg]) { const [text, pose] = HABIT[c.reg]; c.habit = pose; if (!c.spoke) c.spoke = this.remark(c, text, pose); }
      else if (s.n >= this.shelfMax() || w.o.w.filter(Boolean).length === d.slots && d.slots > 1) this.remark(c, c.k === 'child' ? 'All of them, please.' : 'Spoilt for choice.', 'count');
      this.say(c, s.id, c.lt + 0.4);
    },
    chatter() {
      const g = this.g; if (g.time < (this.hush || 0) || this.hag || !this.open || !this.reply && g.time < (this.nextTalk || 0)) return;
      const A = this.cust.filter(free); if (!A.length) { this.nextTalk = g.time + 0.4; this.reply = null; return; }
      if (this.reply) { const { c, to, text } = this.reply; this.reply = null; if (A.includes(c) && this.cust.includes(to) && near(c, to, 2.7)) { this.remark(c, text, 'turn', to); this.hush += 3; return; } }
      if (g.time < (this.nextTalk || 0)) return; this.nextTalk = g.time + 1;
      for (const p of g.pets) if (p.k === 'cat' || p.k === 'dog') {
        const c = A.find(o => !o.pet && near(o, p, 1.8)); if (!c) continue; c.pet = p.k; this.remark(c, p.k === 'cat' ? 'Who keeps whom?' : 'Good dog.', 'bow', p); p.joy = g.time; this.nextTalk += 6; return;
      }
      const W = g.world.rooms.work;
      for (let z = W.z1; z >= W.z0; z--) for (let x = W.x0; x <= W.x1; x++) {
        const o = g.world.obj(x, z); if (o?.id !== 'oven' || !o.q?.length || o.stuck) continue;
        const c = A.find(o => !o.sniff); if (c) { c.sniff = true; this.remark(c, 'Something baking?', 'sniff', { x: 68.5, z: 43.5 }); this.nextTalk += 8; return; }
      }
      for (const c of A) {
        const to = A.find(o => o !== c && near(o, c, 2.2)); if (!to) continue;
        const [text, answer] = TALK[(this.chatNo || 0) % TALK.length]; this.chatNo = (this.chatNo || 0) + 1; this.remark(c, text, 'turn', to); this.reply = { c: to, to: c, text: answer }; return;
      }
    },
  });
}
