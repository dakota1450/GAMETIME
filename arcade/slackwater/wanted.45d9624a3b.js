// Who would want it. Everything in the town that has a use for a thing, asked all at once, so that you do not have to go round and knock.
// It only ever tells you what you have found out.
import { ITEMS } from 'slackwater/items.js';
import { NAT, NKEYS, natureOf } from 'slackwater/natures.js';
import { FOLK, heartOf } from 'slackwater/folk.js';
import { GREAT, WORKS, SKYOF } from 'slackwater/greatworks.js';
import { TASTE, PORTS } from 'slackwater/freight.js';
import { OCC, SORT, boxable } from 'slackwater/boxes.js';
import { HELD, toolName } from 'slackwater/hafts.js';
import { DKEYS, DOORS } from 'slackwater/abroad.js';
const low = s => s[0].toLowerCase() + s.slice(1), the = s => s.replace(/^The /, 'the ');
export const leadOf = id => { const n = natureOf(id); return NKEYS.filter(k => n[k]).sort((a, b) => n[b] - n[a])[0] || null; };
// [{ k: what sort of want, t: said out loud, pic: what to draw, go: where it takes you, no: they would rather you did not }], most pressing first.
export function wanted(g, id) {
  const it = ITEMS[id], L = [], add = (w, k, t, o = {}) => L.push({ w, k, t, ...o }); if (!it || it.furniture || it.floor || it.seed) return L; const n = natureOf(id), F = g.packet?.open?.() ? g.freight : null;
  for (const o of g.orders || []) if (o.id === id) add(10, 'order', `${FOLK[o.who]?.name || 'Somebody'} has asked for ${o.n > 1 ? `${o.n} of these` : 'one'}. It is on the notice board.`, { who: o.who });
  if (it.ware) for (const a of g.asks9.open) if (g.judge9(a, id).g > 0) { const b = g.askOf(a); add(9, 'ask', `${b.who ? FOLK[b.who].name : 'A stranger'} described something, and it could be this.`, { who: b.who }); }
  for (const w of WORKS) { const st = g.work9(w); if (st !== 1 && st !== 2) continue; const P = g.gw[w]?.p || {}, q = GREAT[w].slots.find(q => (P[q.k]?.length || 0) < q.c && !(q.diff && P[q.k]?.some(e => e.id === id)) && q.ok(id)); if (q) add(st === 2 ? 8 : 5, 'great', `It would do for ${the(low(q.n)).replace(/^something to start it with$/, 'starting it with')}, in ${the(GREAT[w].n)}.${q.same && q.c > 1 ? ` You would want ${q.c}.` : ''}`, { mesh: 'gw_sign', pic: 'plank', go: ['gw24', w] }); }
  if (it.ware?.p === 'haft' && g.haft9) { const t = HELD.find(t => !g.haft9.seen[t + it.ware.T.lead]); add(7.5, 'haft', t ? `You could. Nobody has tried ${/^[aeiou]/i.test(NAT[it.ware.T.lead].n) ? 'an' : 'a'} ${low(NAT[it.ware.T.lead].n)} ${toolName(t)}.` : 'You could, on any of your tools.', { col: NAT[it.ware.T.lead].col, go: ['tools25', t || ''] }); }
  if (it.ware) for (const k in it.ware.n) { const w = g.wokenBy(k, id), P = g.asks9.pl[k]; if (w && (!P || it.ware.n[k] > P.v) && w > (P?.g || 0)) { add(7, 'stone', `One of the old stones is waiting for something this ${NAT[k].n.toLowerCase()}.`, { col: NAT[k].col }); break; } }
  if (F) { for (const o of F.orders) if (g.packet.suits(o, id) && o.got < o.n) add(8, 'port', `${PORTS[o.p].n} has asked for ${o.n} ${o.nk ? o.what : 'of them'}, by the packet.`, { col: PORTS[o.p].col }); if (g.packet.takes(id)) for (const p of g.packet.ports()) { const K = g.packet.knows(p), T = TASTE[p]; if (F.orders.some(o => o.p === p && g.packet.suits(o, id))) continue; if (K[2] && (n[T[2]] || 0) >= 2) add(1, 'port', `They would not thank you for it in ${PORTS[p].n}.`, { col: PORTS[p].col, no: 1 }); else if ([0, 1].some(i => K[i] && (n[T[i]] || 0) >= 2)) add(4, 'port', `It is the sort of thing they like in ${PORTS[p].n}.`, { col: PORTS[p].col }); } }
  if (boxable(id) && (g.box9.n || g.stage + g.day > 2)) { const O = g.heard9().filter(o => OCC[o].need.some(k => !['same', 'cross'].includes(k) && SORT[k][1](it, id))); for (const o of O.slice(0, 2)) add(3, 'box', `It might go in a box. ${OCC[o].hint}`, { pic: 'packer' }); if (O.length > 2) add(2.9, 'more', `And in ${O.length === 3 ? 'one other' : `${O.length - 2} others`} you have heard about.`, { pic: 'packer' }); }
  if (g.town9) { const T = g.town9(), f = g.taste9(id); if (T.lv && f > 1.02) add(4, 'town', `The town is ${low(NAT[T.k].n)} just now, and pays more for things that are.`, { col: NAT[T.k].col, go: ['town26', ''] }); else if (T.lv && f < 0.98) add(0.8, 'town', `Not many people. The town is ${low(NAT[T.k].n)} just now, and this is ${low(NAT[leadOf(id)]?.n || 'plain')}.`, { col: NAT[T.k].col, no: 1, go: ['town26', ''] }); if (it.ware) { const k = DKEYS.find(k => g.doorOpen(k) && !g.doors9.at[k]); if (k) add(1.6, 'door', `You could leave it ${DOORS[k].at}. There is nothing there.`, { pic: 'plank', go: ['town26', k] }); } }
  for (const w in FOLK) { const h = heartOf(g.hearts[w] || 0); if (g.met[w] && h && (FOLK[w].likes.slice(0, 1 + h).includes(id) || h > 3 && FOLK[w].love === id)) add(3.5, 'folk', `${FOLK[w].name} would like one.`, { who: w }); }
  if (g.gw?.engine?.on && !it.box) { const k = leadOf(id), e = g.gw.engine.log?.[k]; if (k && e) add(2, 'sky', k === 'x' ? 'In the engine on the hill, it could be anything.' : `In the engine on the hill, it would make tomorrow ${{ clear: 'fair', grey: 'grey', rain: 'wet', fog: 'foggy', storm: 'stormy', snow: 'white' }[SKYOF[k]]}.`, { pic: 'stormjar' }); }
  return L.sort((a, b) => b.w - a.w);
}
