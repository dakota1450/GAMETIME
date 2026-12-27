// The other side of the door. The goods here have already been made once.
import { ITEMS } from 'slackwater/items.js';
import { FOLK, CAST, heartOf } from 'slackwater/folk.js';
import { REGS } from 'slackwater/regulars.js';
import { PEOPLE } from 'slackwater/crew.js';
import { GREAT } from 'slackwater/greatworks.js';
import { DOOR } from 'slackwater/world.js';
import { SKY } from 'slackwater/opening.js';
import { WHO, talesDone } from 'slackwater/lives.js';
import { newPlayer } from 'slackwater/player.js';

const BYE = {
  quill: ['Good luck. Keep the key.', 'I have put you down as expected back.', 'I have dried the page. Try to keep it that way.', 'I owe you a bed. See that you come back for it.'],
  bettany: ['Mind the step. There may be several.', 'The roof will hold. I give you my word.', 'Take the Shed if you need her.', 'Gran would have liked you. Mind the keel.'],
  odile: ['Good luck. Supper at six.', 'I shall keep yours hot. Both straws.', 'Your mug is on its hook. Leave it there.', 'Two chairs by the fire. We can fit a third.'],
  ivo: ['GOOD LUCK.', 'I shall hear you coming back. I know your step.', 'Knock twice. I can hear that much.', 'Eight days. I can give you eight days.'],
  pell: ['Do remember to breathe.', 'Come straight back. I should miss the case.', 'I shall want that pulse back.', 'I know the tune now. I shall listen for it.'],
  sorrel: ['Good luck. Take root somewhere.', 'I have put a row in for you.', 'If you see my garden, give it a drink.', 'I thought I was finished too. See you tomorrow.'],
  fenwick: ['Best of luck. Strictly between ourselves.', 'I have shut early to see you off. Do not tell anyone.', 'Write. A postcard will do.', 'My daughter sends her love. I enclose mine.'],
  marl: ['The Light will see you out.', 'The Light will see you home as well.', 'I have put in a long wick for you.', 'You know who the Light is for. Look up.'],
  wren: ['Good luck. Bags I have your spade.', 'I found you once. I can do it again.', 'If you get lost, stay under the crane.', 'I put you in the book. In ink.'],
};
const MARK = { hat: ['The Founder', 'My hat is off to you. With some difficulty.'], tam: ['Tam', 'I shall sweep the step till you get back.'], loom: ['Mr Loom', 'I shall play you out. Leave the window open.'], gulls: ['The gulls', 'One last piece of pie. For the road.'] };
const farewell = (g, w) => {
  const n = g.tales[w]?.n || 0, a = g.tales.answers?.[w]?.[0];
  if (w === 'quill' && n && a != null) return ['Good luck, Shopkeeper. It turned out to be a name.', 'I left the name blank. I have pencilled in tomorrow.', 'I know what the word was now. Neighbour.'][a];
  if (w === 'bettany' && n && a != null) return a ? 'It IS a lovely shed. She will bring you home.' : 'You were right about the keel. Come home safe.';
  return BYE[w][n >= 4 ? 3 : n ? 2 : heartOf(g.hearts[w]) >= 2 ? 1 : 0];
};
const REGARDS = { hobb: 'Keep a hand on the rope.', mim: 'I shall bring the bread. You bring yourself.', dov: 'You have to come back. It is your turn.', brill: 'Write as soon as you get there. In pencil.', sexton: 'I shall ring you home.', vane: 'Fair winds. Even down there.', ash: 'Good walking. It all counts.', mossop: 'I have put a little something in your pocket.', lisle: 'Good luck. You may use my name.', oke: 'Bring back a specimen. Yourself will do.', dame: 'We shall expect you at tea.', long: 'One out. One back. Please.' };
const regulars = g => Object.keys(g.regs).filter(k => REGS[k] && g.regs[k].n).sort((a, b) => g.regs[b].n - g.regs[a].n);
function card(g) {
  const lines = WHO.filter(w => w === 'quill' || g.met[w] || g.hearts[w] || g.tales[w]?.n).map(w => [FOLK[w].name, farewell(g, w)]);
  for (const k in MARK) if (g.cal9.marks[k]) lines.push(MARK[k]);
  for (const k of regulars(g)) lines.push([REGS[k].name, REGARDS[k]]);
  for (const h of g.crew.on) lines.push([PEOPLE[h.id].n, { till: 'I can give change. Off you go.', sand: 'I shall walk the beach twice today.', works: 'I know which one to kick.', beds: 'I shall mind the beds. Mind yourself.' }[h.role] || 'I shall keep your place.']);
  const r = g.trade.rv; if (r) lines.push([CAST.purl.name, g.trade.br ? 'Both shops are yours. Do come back to one of them.' : r.gone ? 'You beat me fair. Give it the same treatment.' : 'Good luck. I shall deny saying so.']);
  return lines;
}
function orders(g) {
  const sold = g.shop.sales, made = Object.entries(g.did).filter(([k]) => k.startsWith('m_') || k.startsWith('b_')).map(([k, n]) => [k.slice(2), n]);
  const best = [...Object.entries(sold), ...made].filter(([id, n]) => ITEMS[id]?.value > 0 && n > 0).sort((a, b) => b[1] - a[1]), ids = [...new Set(best.map(([id]) => id))];
  const w = WHO.filter(w => w !== 'quill').sort((a, b) => (g.hearts[b] || 0) - (g.hearts[a] || 0))[0], k = regulars(g)[0];
  return [
    { who: 'quill', id: ids[2] || 'paper', text: 'A receipt, please. I have never had one from this side.' },
    { who: k || w, id: g.regs[k]?.tea || ids[1] || 'birdbox', text: k ? g.regs[k].tea ? 'My usual, please. You remembered.' : 'You see. I said I would be back.' : 'So this is where you keep the good things.' },
    { who: 'tide', id: ids[0] || 'seaglass', text: 'One, please. I have watched you make a living out of these.' },
  ];
}
const count = o => Object.keys(o).length, number = n => n.toLocaleString('en-GB');
function flight(g, id) {
  const L = [], say = (i, text, h = SKY[i][4]) => L.push([...SKY[i].slice(0, 2), 5.4, text, h]), d = g.did, S = g.shop;
  const pan = (x, z, text, h) => L.push([[x - 7, z + 2], [x + 5, z], 5.4, text, h]);
  say(0, 'The sea walks out with its purchase. ' + ITEMS[id].name + '. It keeps the paper too.');
  say(1, 'Paid in full. They put the shutters away. In the end they made tables of them.');
  if (count(g.built) || count(g.trade.jobs)) say(2, `You put the town back together. Jobs in the ledger, ${count(g.built) + count(g.trade.jobs)}. Sets of initials, one.`);
  for (const k in g.gw) if (g.gw[k]?.on) { const { x, z } = GREAT[k]; L.push([[x - 5, z + 3], [x + 3, z], 5, { organ: 'The sea plays your organ twice a day. It knows one tune.', round: 'The roundabout goes round. The children have yet to tire of the view.', engine: 'They still talk about the weather. Now they can put in an order.', whale: 'At night your iron whale goes out. The others have begun to answer.' }[k], 17]); }
  if (g.sail.st >= 3) pan(36, 72, `They said she would never float. ${g.sail.name} has a berth here for good.`, 12);
  if (d.crates9) pan(31, 62, `The packet took ${number(d.crates9)} ${d.crates9 === 1 ? 'crate' : 'crates'}. A little of this town lives up the coast now.`, 14);
  if (d.woken) pan(80, 54, `Of the Thirteen, you woke ${d.woken}. Nobody has asked them to go back to sleep.`, 18);
  if (d.wares || d.marvels) say(3, `Things of your own making, ${number(d.wares || 0)}. Marvels, ${d.marvels || 0}. The rest defy description.`, 15);
  if (d.showwins) pan(52, 48, `First prizes at the makers' table, ${d.showwins}. The judges have asked for a bigger table.`, 16);
  if (d.occasions) pan(68, 40, `Reasons you found to wrap a present, ${d.occasions}. Some of the boxes are still being passed round.`, 16);
  if (count(g.sail.healed)) pan(109, 47, 'Dr Pell has a letter from the quarantine house. The patients are asking after you.', 17);
  if (g.crew.on.length) pan(68, 50, `${PEOPLE[g.crew.on[0].id].n} has a key. For once you can be late.`, 18);
  if (g.trade.rv?.gone) pan(39, 34, g.trade.br ? 'Across the square the other shop has your name over it too.' : 'Mr Purl went away. He still asks how much you took.', 18);
  if (talesDone(g.tales) || g.tales.supper) pan(27, 48, g.tales.supper ? 'At the Bell they lay a place for you. They have done it every night since that supper.' : `You stayed for ${talesDone(g.tales)} ${talesDone(g.tales) === 1 ? 'chapter' : 'chapters'} of other people’s lives. They stayed for yours.`, 19);
  if (g.tales.supper || WHO.some(w => heartOf(g.hearts[w]) >= 3)) pan(42, 47, 'Under next of kin, Quill has put the name of the town.', 19.2);
  say(3, `${number(g.day)} ${g.day === 1 ? 'day' : 'days'}.  ${number(S.sold)} things sold.  ${number(S.total)} taken.  ${number(count(g.finds))} things found.`);
  say(4, 'Slackwater. Harbour accounts by Quill Ottoway. Salvage by the sea. The shop kept by you.', 5.3);
  say(3, 'At four minutes past five the bell goes. Somebody would like to know if you are open.', 5.07);
  return L;
}

function counter(g) {
  const S = g.shop, real = S.till(), t = real || [71, 46], [x, z] = t, q = S.spotInLine(0) || [x, z + 1];
  const p = [[x, z - 1], [x - 1, z], [x + 1, z], [x, z + 1]].find(([a, b]) => !S.blocked(a, b) && S.inside(a, b) && (a !== q[0] || b !== q[1])) || [x, z - 1];
  return { till: t, borrowed: !real, q, p };
}
function visitor(g) {
  const e = g.last9, { who, id, text } = e.orders[e.i], S = g.shop, R = REGS[who], tide = who === 'tide', name = tide ? 'The tide' : (R || FOLK[who]).name;
  const L = tide ? { tide: true, size: 1.35, coat: 0x218998, skin: 0x97efdf, hair: 'h_long', hc: 0x468ca0, scarf: 0xe5ffed } : (R || FOLK[who]).L;
  const c = { name, L, k: R?.k || 'neighbour', x: DOOR.x + 0.5, z: DOOR.z + 0.5, a: Math.PI, v: 0, ph: 0, sp: tide ? 1.55 : 2.4, blink: 1, in: true, pat: 1, mood: 0.8, limit: tide ? 0.9 : 0.55, st: 'queue', qi: 0, bag: [{ id, q: 0, price: Math.max(1, Math.round(ITEMS[id].value)), good: 1 }] };
  S.cust = [c]; if (!S.go(c, ...e.q)) { c.path = [[e.q[0] + 0.5, e.q[1] + 0.5]]; c.pi = 0; }
  e.line = { name: name + '  ·  ' + ITEMS[id].name, text }; g.sound(tide ? 'drownedbell' : 'opensign'); g.doorT = 1;
}
function stand(g) {
  const e = g.last9, S = g.shop; g.dry9 = S.cust; S.cust = []; S.open = true; g.under = 1; g.depth = 0; g.air = g.airMax();
  Object.assign(g.player, newPlayer(e.p[0] + 0.5, e.p[1] + 0.5)); g.player.a = Math.atan2(e.q[0] - e.p[0], e.q[1] - e.p[1]); g.target = g.ghost = g.hover = null;
  if (e.c) { S.cust.push(e.c); if (e.hag) S.hag = { ...e.hag, c: e.c }; delete e.c; delete e.hag; }
  else if (!e.wait && !e.sky) visitor(g);
}
function sky(g) {
  const e = g.last9, w = g.wake; g.under = 0; g.target = null; g.shop.cust = []; e.line = null; w.st = 'sky'; w.sky = e.sky; w.t = e.t; w.shot = e.shot; w.fly(0);
}
export function extendEnding(Game, Shop) {
  const { start, update, save, talk } = Game.prototype, sell = Shop.prototype.sell;
  Object.assign(Game.prototype, {
    start(...a) {
      this.last9 = this.receipt9 = this.dry9 = this.look24 = this.bye9 = null; const g = start.apply(this, a), e = this.last9;
      if (e && !e.door) { stand(this); if (e.sky) sky(this); } return g;
    },
    save() {
      const o = save.call(this), e = this.last9, S = this.shop;
      if (e && !e.door) {
        o.carried = this.dry9.flatMap(c => c.bag.map(b => [b.id, b.q])); o.shop.open = e.open;
        o.last9 = { ...e, c: S.cust[0], hag: S.hag && { ...S.hag, c: undefined } };
        if (e.sky) { o.hour = e.hour; o.last9.shot = this.wake.shot; o.last9.t = this.wake.t; }
      }
      return o;
    },
    talk(w) { const fresh = this.talked[w] !== this.day, s = talk.call(this, w); return fresh && this.stage >= 5 && !this.did.ended && BYE[w] ? farewell(this, w) : s; },
    inward() {
      if (this.stage < 5 || this.player.fish || this.player.sit || this.player.lens || this.player.scope || this.ride9 || this.play.busy() || this.last9 || this.voy.away || this.voy.aboard || this.shop.hag || this.shop.pr) return false;
      this.bye9 = null; this.last9 = { door: true, lines: this.receipt9?.lines || card(this), orders: this.receipt9?.orders || orders(this) }; this.ui?.open?.('ending'); return true;
    },
    turnSign() {
      const e = this.last9, S = this.shop, p = this.player; if (!e?.door) return;
      Object.assign(e, counter(this), { door: false, i: 0, open: S.open, x: p.x, z: p.z, hour: this.hour, under: this.under, air: this.air, replay: !!this.receipt9 });
      this.did.ended = 1; this.signT = 1; stand(this); this.sound('organ'); this.ui?.stage?.snap?.(); this.ui?.saveSoon?.();
    },
    update(dt, I) {
      const e = this.last9; if (!e) {
        if (this.stage >= 5 && !this.did.ended && !this.voy.away && this.under < 0.2) {
          if (this.bye9 && (this.bye9.t -= dt) <= 0) this.bye9 = null;
          if (!this.bye9) for (const f of this.town.list) if (!f.inn && BYE[f.id] && !this.tales[f.id]?.bye && Math.hypot(f.x - this.player.x, f.z - this.player.z) < 4) {
            this.lives.of(f.id).bye = this.day; this.bye9 = { who: f.id, text: farewell(this, f.id), t: 5 }; break;
          }
        }
        return update.call(this, dt, I);
      }
      if (e.door) return;
      this.time += dt; this.fx.update(dt); this.punch = Math.max(0, (this.punch || 0) - dt * 3); this.signT = Math.max(0, this.signT - dt);
      if (e.sky) { const w = this.wake; w.t += dt; if (I.lp || I.usep || I.dash) w.press(); return w.fly(dt); }
      const S = this.shop, c = S.cust[0]; this.doorT -= dt; this.doorA += ((this.doorT > 0 ? -1.35 : 0) - this.doorA) * Math.min(1, dt * 9);
      if (Math.random() < dt * 14) this.fx.add({ x: e.till[0] + Math.random() * 12 - 5.5, y: 0.1, z: e.till[1] + Math.random() * 7 - 3, vx: 0.12, vy: 0.75, vz: 0.06, g: 0, life: 3, s: 1.5, c: 0x96e2ef, k: 1, sway: 0.4, a: 0.8 });
      if (e.wait) {
        if (c) { if (c.em && (c.em.t -= dt) <= 0) c.em = null; S.walk(c, dt); } if ((e.wait -= dt) > 0) return; e.wait = 0;
        if (e.i < e.orders.length) return visitor(this);
        e.sky = this.receipt9?.sky || flight(this, e.orders.at(-1).id); e.shot = e.t = 0; sky(this); this.ui?.wakeOn?.(); this.ui?.saveSoon?.(); return;
      }
      if (c.L.tide) { c.y9 = 0.14 + 0.08 * Math.sin(this.time * 2); if (Math.random() < dt * 4) this.fx.ring(c.x, c.z, 0x9ffff3, 1.3, 1); }
      if (c.st === 'queue' && S.walk(c, dt)) c.st = 'pay'; if (c.st !== 'pay') return;
      S.face(c, this.player.x, this.player.z, dt);
      this.target = I.keys || I.gx == null || Math.hypot(I.gx - c.x, I.gz - c.z + 0.45) < 1.5 ? { kind: 'serve', c, x: c.x, z: c.z } : null;
      if (S.hag) S.atTill(dt, I);
      else if (I.usep || I.lp && this.target) S.startHaggle(c);
    },
    homeAgain() {
      const e = this.last9, S = this.shop; if (!e?.sky) return;
      this.wake.st = this.wake.sky = this.look24 = null; this.hour = e.hour; this.tide = this.tideNow(); S.cust = this.dry9; S.open = e.open; this.dry9 = this.last9 = null;
      if (e.replay) { Object.assign(this.player, newPlayer(e.x, e.z)); this.under = e.under; this.air = e.air; }
      else { this.receipt9 = { sky: e.sky, lines: e.lines, orders: e.orders }; this.ended = this.day; this.air = this.airMax(); }
      this.depth = this.depthAt(this.player.x, this.player.z); this.ui?.wakeOff?.(); this.ui?.stage?.snap?.(); this.ui?.banner?.('Open', 'for as long as you like', 6); this.ui?.saveSoon?.();
    },
  });
  Shop.prototype.sell = function(c, ...a) {
    const g = this.g, e = g.last9; if (!e) return sell.call(this, c, ...a);
    if (c.st !== 'pay' || e.wait) return;
    c.purchase = c.bag.slice(); if (!e.replay) sell.call(this, c, ...a);
    else { c.st = 'leave'; this.go(c, DOOR.x, DOOR.z); g.sound('sale'); }
    g.target = null; e.i++; e.wait = c.L.tide ? 3.6 : 1.9; if (c.L.tide) e.line = { name: 'The tide', text: 'Thank you. I shall be in again tomorrow.' }; g.ui?.saveSoon?.();
  };
}
