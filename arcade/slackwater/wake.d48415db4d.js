// The first two minutes. The sea puts you down, goes away, and leaves you with a man holding a ledger.
import { T } from 'slackwater/tales.js';
import { clamp, lerp, rand } from 'slackwater/math.js';
import { OBJ } from 'slackwater/items.js';
import { SKY } from 'slackwater/opening.js';

export const LAY = [70.4, 70.8], STAND = [72, 69.6];
// What it is like in there, before anybody opens the curtains.
export const DARK = ['You went down to look for something.', 'You had hold of it, too.', 'Then something had hold of you.'];
export const BILL = { t: 'The first item on the bill', small: 'The sand below the quay, four minutes past five', beats: T`
  * The sea is walking out. You can hear it go. Somebody in a three-cornered hat is standing over you with a ledger.
  quill> Ah. You are breathing. That is a different form.
  quill> Quill Ottoway, Harbour Office. The sea put you down on my sand at four minutes past five. I have written that you were very heavy.
  ? My helmet will not come off. => quill> No. Two of us had a crowbar to it while you were asleep. The crowbar is on the bill.
  ? Where is this? => quill> Slackwater. The sea goes out in the morning and comes back before noon, and whatever it leaves behind belongs to whoever bends down.
  ? What bill? => quill> That one. It is a long one. There is no hurry. There is never any hurry.
  quill> You have twenty-five coins in your left boot, and no name that you can tell me. So I looked for something that nobody else would sign for, and I found you this.
  * A key, on a loop of tarred string. There is a paper tag on it. The tag says SALVAGE.
  quill> It is a shop. Up the steps, straight across the quay. The last person walked out of it one morning, down here, and kept walking.
  ? And the roof? => quill> Is mostly on.
  ? What would I sell? => quill> Look round you. People here will buy anything. I have watched them do it.
  quill> Fill your pockets first. Then I will walk you up. It is not far, and somebody ought to tell you what everything is.` };
const NEAR = [['p_driftwood', 1.6, 1.1], ['p_seaglass', -1.7, 0.4], ['p_cork', -0.6, 1.9], ['p_cockle', 2.4, 2.2], ['p_scrapbrass', -2.6, 1.8], ['p_seacoal', 3.4, 0.4], ['p_mussel', -3.4, -0.6], ['p_seaglass', 0.9, 3.4], ['p_driftwood', -1.8, 3.6], ['digspot', 2.6, -2.2], ['digspot', -2.8, -2.4]];

export class Wake {
  constructor(g) { this.g = g; this.st = null; this.t = 0; this.line = -1; this.muff = 0; this.tries = 0; this.pull = 0; }
  get on() { return !!this.st; }
  begin() {
    const g = this.g, p = g.player, W = g.world; this.st = 'sky'; this.t = 0; this.shot = 0; this.line = -1; this.muff = 0; [p.x, p.z] = LAY; p.lie = 1; p.a = 0.5; p.scarf.forEach((s, i) => { s.x = p.x; s.z = p.z - i * 0.1; s.y = 0.1; }); g.hour = 5.3; g.tide = g.tideNow(); g.goal = 1; g.did.sand = 1; g.did.woke = 1;
    for (const [id, x, z] of NEAR) { const X = Math.floor(LAY[0] + x), Z = Math.floor(LAY[1] + z), o = W.obj(X, Z); if (OBJ[id] && (!o || OBJ[o.id].pick)) W.setObj(X, Z, { id }); } this.hold9(); g.first.begin(); this.fly(0);
  }
  // The town, from above, while it is still asleep.
  fly(dt) {
    const g = this.g, shots = this.sky || SKY, S = shots[this.shot], q = S && this.t / S[2]; if (!S || q >= 1 - 1e-9) { if (++this.shot >= shots.length) return this.under(); this.t = 0; return this.fly(0); } const e = q * q * (3 - 2 * q) * 0.6 + q * 0.4, cut = !g.look24 || g.look24.shot !== this.shot; if (cut) { g.hour = S[4]; g.tide = g.tideNow(); } g.look24 = Object.assign([lerp(S[0][0], S[1][0], e), lerp(S[0][1], S[1][1], e)], { shot: this.shot, cut, k: 9 }); this.dim = clamp(1 - Math.min(this.t / 0.7, (S[2] - this.t) / 0.6));
  }
  under() { const g = this.g; if (this.sky) return g.homeAgain(); if (this.st !== 'sky') return; this.st = 'dark'; this.t = 0; this.line = 0; this.muff = 1; this.dim = 0; g.look24 = null; g.hour = 5.02; g.tide = g.tideNow(); g.town.dawn(); g.shop.cust.length = 0; this.hold9(); }
  // The harbourmaster is a patient man, and this is what he does instead of sleeping.
  hold9() { const q = this.g.town.list.find(f => f.id === 'quill'), p = this.g.player; if (!q) return; q.inn = false; q.path = null; [q.x, q.z] = STAND; q.gos = 0.3; q.face = Math.atan2(p.x - q.x, p.z - q.z); if (this.st === 'dark' || this.st === 'sky') q.a = q.face; }
  press() { if (this.st === 'sky') { const n = (this.sky || SKY)[this.shot]?.[2] ?? 0; if (this.t > 0.5 && this.t < n - 0.6) this.t = n - 0.6; return true; } if (this.st === 'dark') { if (++this.line >= DARK.length) this.open(); else this.t = 0; this.g.sound('drip', undefined, undefined, 0.4); return true; } if (this.st === 'glass' && this.t > 0.8) { this.t = Math.max(this.t, 5.2); return true; } return false; }
  open() { this.st = 'glass'; this.t = 0; this.line = -1; this.g.sound('surface', undefined, undefined, 0.6); }
  // Held still, and then not quite.
  hold(dt, I) {
    const g = this.g, p = g.player; if (!this.st) return false; this.t += dt; this.hold9(); p.vx = p.vz = 0; p.goto = null; g.depth = g.depthAt(p.x, p.z); if (this.st !== 'talk' && this.st !== 'sky') g.hour = Math.min(5.92, g.hour + dt * (this.st === 'dark' ? 0.012 : 0.034)); p.sqv += (-p.sq * 260 - p.sqv * 16) * dt; p.sq = clamp(p.sq + p.sqv * dt, -0.4, 0.4); p.blink -= dt; if (p.blink < 0) p.blink = rand(2, 5);
    const any = I.lp || I.usep || I.dash || I.rp, go = I.mx || I.mz; if ((any || (go && !this.was)) && this.press()) { this.was = go; return true; }
    if (this.st === 'sky') this.fly(dt); else if (this.st === 'dark') { if (this.t > 3.1) { this.t = 0; if (++this.line >= DARK.length) this.open(); } }
    else if (this.st === 'glass') { this.muff = clamp(1 - (this.t - 1) / 3); if (this.t > 7) { this.st = 'lie'; this.t = 0; this.muff = 0; } }
    else if (this.st === 'lie') { // three goes at it
      if ((go || any) && (!this.was || (this.pull += dt) > 0.42)) { this.pull = 0; this.tries++; p.sqv += 3.4; if (I.mx || I.mz) p.a = Math.atan2(I.mx || 0, I.mz || 0) * 0.35 + p.a * 0.65; g.sound(this.tries < 3 ? 'squelch' : 'surface', p.x, p.z, 0.6); for (let i = 0; i < 9; i++) g.fx.add({ x: p.x + rand(-0.4, 0.4), y: 0.15, z: p.z + rand(-0.3, 0.3), vx: rand(-1.4, 1.4), vy: rand(1.2, 2.6), vz: rand(-1, 1), g: -7, life: 0.5, s: 2, c: 0xcfeaf0, k: 1 }); if (this.tries >= 3) { this.st = 'up'; this.t = 0; } }
      p.lie += ([1, 0.86, 0.68, 0][this.tries] - p.lie) * Math.min(1, dt * 7);
    } else if (this.st === 'up') { p.lie = Math.max(0, p.lie - dt * 1.5); if (p.lie <= 0 && !this.stood) { this.stood = 1; p.sqv -= 4; g.fx.ring?.(p.x, p.z, 0xe8f8ff, 1.2, 0.5); g.fx.dust(p.x, p.z, 0xcfeaf0, 10); g.life?.scare?.(p.x, p.z, 12); } if (this.t > 1.5) { this.st = 'talk'; this.t = 0; if (g.ui) g.ui.scene({ w: 'quill', who: 'quill', c: BILL, beats: BILL.beats, small: BILL.small, done: () => this.end() }); else this.end(); } }
    this.was = go; return true;
  }
  // Up, and not quite on your own.
  end() { const g = this.g, p = g.player; if (this.st === 'sky') this.under(); const was = this.st; if (!was) return; this.st = null; this.muff = this.dim = 0; g.look24 = null; p.lie = 0; g.hour = Math.max(g.hour, 5.9); g.did.key = 1; g.ui?.wakeOff?.(); const q = g.town.list.find(f => f.id === 'quill'); if (q) { q.gos = 0; q.t = 0; } g.ui?.banner('Slackwater', 'the sea is out, and so are you', 4.2); g.sound('place_found'); g.ui?.dirty(); }
  // The first time that you put your key in your door.
  home() { const g = this.g, p = g.player, R = g.world.rooms.shop; if (!g.did.key || g.did.home9 || this.st || !R || p.x < R.x0 || p.x > R.x1 + 1 || p.z > R.z1 + 0.6 || p.z < R.z0) return; g.did.home9 = 1; g.ui?.banner(g.front.name, 'yours, and so is the mess', 4); g.sound('ignite', undefined, undefined, 0.7); g.sound('place_found', undefined, undefined, 0.6); g.punch = 1; for (let i = 0; i < 26; i++) g.fx.add({ x: lerp(R.x0, R.x1 + 1, Math.random()), y: rand(0.3, 1.8), z: lerp(R.z0, R.z1 + 1, Math.random()), vx: rand(-0.2, 0.2), vy: rand(-0.12, 0.16), vz: 0, g: 0, life: rand(1.2, 2.6), s: 2, c: 0xffe2a8, k: 1 }); }
}
