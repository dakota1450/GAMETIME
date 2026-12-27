// Everything about keeping shop that is not the shop: a man across the square who sells everything, a second counter, and work too big for one afternoon.
import { ITEMS } from 'slackwater/items.js';
import { count, take, worth, add } from 'slackwater/bag.js';
import { heartOf } from 'slackwater/folk.js';
import { MOVES, REPLIES, WEEKS, SCENES, BRANCH, JOBS, JOB, RUN } from 'slackwater/tradedata.js';
import { seasonOf, dayIn, S as season } from 'slackwater/season.js';
import { rankOf } from 'slackwater/shop.js';
import { hash, clamp } from 'slackwater/math.js';
const fresh = () => ({ rv: null, br: null, job: null, jobs: {}, hist: [] });
export const jobStats = (T, s) => { for (const id in T.jobs || {}) for (const k in JOB[id]?.st || {}) s[k] += JOB[id].st[k]; };
export const jobSlack = T => Object.keys(T.jobs || {}).reduce((n, id) => n + (JOB[id]?.slack || 0), 0);
export const newTrade = fresh;
export class Trade {
  constructor(g) { this.g = g; for (const k in fresh()) if (this.T[k] === undefined) this.T[k] = fresh()[k]; }
  get T() { return this.g.trade; }
  // ---- the man with the balloons ----
  get rv() { return this.T.rv; }
  here() { return !!this.rv && !this.rv.gone; }
  on() { const c = this.rv?.c; return c && !this.rv.gone && this.g.day >= c.from && this.g.day <= c.to ? c : null; }
  move() { const c = this.on(); return c && !REPLIES[c.re]?.cancel ? MOVES[c.mv] : null; }
  reply() { const c = this.on(); return c && c.re ? REPLIES[c.re] : null; }
  foot() { const m = this.move(), r = this.reply(), h = this.g.hour; return (m?.foot || 0) + (r?.foot || 0) + (r?.eve && h >= 18 ? 0.9 : 0); }
  // What the week's price-cutting does to a thing of yours. He cannot do Fine.
  press(id, q = 0) { const c = this.on(); if (!c) return 1; const r = this.reply(); let k = r?.will || 1; if (ITEMS[id].tags.includes(c.tag) && !q) k *= 0.86 - (this.move()?.cut || 0); if (q && r?.fine) k *= 1 + r.fine; return k; }
  more() { return this.reply()?.more || 0; }
  blind() { return !!this.move()?.win; }
  mine() { const c = this.rv?.c; return c ? c.mine.reduce((a, b) => a + b, 0) + (this.on() ? this.g.shop.day.coin : 0) : 0; }
  his() { const c = this.rv?.c; if (!c) return 0; const h = clamp((this.g.hour - 8) / 10); return c.his.reduce((a, b) => a + b, 0) + (this.on() ? Math.round(this.takes(c) * h) : 0); }
  takes(c) { const m = this.move(), r = this.reply(); return Math.round(c.base * [0.9, 0.96, 1.02][Math.min(2, this.rv.n)] * (m?.his || 1) * (r?.his || 1) * (1 - Math.min(0.4, this.rv.lost * 0.1)) * (0.92 + hash(this.g.seed, this.g.day, 5) * 0.16)); }
  can(k) { const g = this.g, c = this.on(), r = REPLIES[k]; if (!c || c.re || c.used.includes(k)) return false; return !r.who || heartOf(g.hearts[r.who] || 0) >= 2; }
  answer(k) { const g = this.g, c = this.on(), r = REPLIES[k]; if (!this.can(k) || (r.coin && g.coin < this.price(r))) return false; if (r.coin) { g.coin -= this.price(r); g.shop.day.spent += this.price(r); } c.re = k; c.used.push(k); g.count('replies'); g.sound('stamp'); g.ui?.dirty(); return true; }
  price(r) { return Math.round((r.coin || 0) * (1 + this.g.stage * 0.8)); }
  begin() { // three days, tills counted
    const g = this.g, rv = this.rv, H = this.T.hist.slice(-4), avg = H.length ? H.reduce((a, b) => a + b, 0) / H.length : 0, k = Math.floor(hash(g.seed, g.day, 3) * WEEKS.length); rv.c = { from: g.day, to: g.day + RUN - 1, tag: WEEKS[k].tag, tn: WEEKS[k].n, base: Math.max(avg, 90 + g.stage * 130), mine: [], his: [], used: [], re: null, mv: null };
  }
  // ---- the second shop ----
  get br() { return this.T.br; }
  buyBranch() { const g = this.g, c = BRANCH.cost; if (this.br || !this.rv?.gone || g.coin < c) return false; g.coin -= c; g.shop.day.spent += c; this.T.br = { s: new Array(BRANCH.slots[0]).fill(null), lv: { room: 0, name: 0, till: 0 }, spec: null, log: [], total: 0, day: g.day }; g.shop.standing += 25; g.count('branch'); g.xp('keeper', 200); g.sound('build'); g.punch = 1; g.ui?.dirty(); return true; }
  branchCost(k) { const l = this.br?.lv[k] ?? 9; return BRANCH.ups[k].cost[l] ? this.g.cost(BRANCH.ups[k].cost[l]) : null; }
  upBranch(k) { const g = this.g, c = this.branchCost(k); if (!c || !g.pay(c)) return false; this.br.lv[k]++; if (k === 'room') while (this.br.s.length < BRANCH.slots[this.br.lv.room]) this.br.s.push(null); g.xp('keeper', 80); g.sound('build'); g.count('branchup'); g.ui?.dirty(); return true; }
  // How many things he can get through in a day, and what he gets for one.
  pace() { const b = this.br, g = this.g; return Math.round((9 + b.lv.name * 7 + g.stage * 2.5 + rankOf(g.shop.standing) * 1.4) * ({ storm: 0.5, rain: 0.85, fog: 0.85 }[g.weather] || 1)); }
  rate(id, q) { const b = this.br, t = ITEMS[id].tags, w = season(this.g.day).want; return worth(id, q) * (0.78 + b.lv.till * 0.09) * (b.spec && t.includes(b.spec) ? 1.25 : 1) * (t.includes(w[0]) || t.includes(w[1]) ? 1.08 : 1) * (1 + this.g.st.price * 0.5); }
  collect() { // the cart: whatever is in the box marked for it
    const g = this.g, b = this.br; let n = 0; if (!b) return 0; for (const o of g.world.objs.values()) if (o.id === 'outbox') for (let i = 0; i < o.s.length; i++) { const s = o.s[i]; if (!s || !(ITEMS[s.id].value > 0) || ITEMS[s.id].seed) continue; const left = add(b.s, s.id, s.n, s.q || 0); n += s.n - left; if (left) s.n = left; else o.s[i] = null; } return n;
  }
  branchDay(note) {
    const g = this.g, b = this.br; if (!b) return; const sold = {}; let left = this.pace(), sum = 0, n = 0; const L = () => b.s.filter(Boolean).sort((a, c) => this.rate(c.id, c.q) - this.rate(a.id, a.q)); let guard = 0;
    // a few of everything, dearest first, so that one good thing does not sell out while the rest gathers dust
    while (left > 0 && guard++ < 60) { let any = 0; for (const s of L()) { if (left <= 0) break; const dear = worth(s.id, s.q || 0) > 900 ? 1 : 3, k = Math.min(s.n, left, dear); if (k <= 0 || (dear === 1 && (sold[s.id] || 0) >= 1 + b.lv.name)) continue; const c = Math.round(this.rate(s.id, s.q || 0) * k * (1 - Math.min(0.4, (sold[s.id] || 0) * 0.014))); sum += c; n += k; left -= k; sold[s.id] = (sold[s.id] || 0) + k; s.n -= k; any = 1; if (!s.n) b.s[b.s.indexOf(s)] = null; } if (!any) break; }
    if (sum) g.earn(sum, 'branch'); b.total += sum; b.last = { day: g.day - 1, sum, n, sold }; b.log.push(sum); if (b.log.length > 14) b.log.shift(); g.shop.standing += n * 0.06; for (const id in sold) g.shop.sales[id] = (g.shop.sales[id] || 0) + sold[id]; const c = this.collect(); note(n ? `The other shop took ${sum.toLocaleString('en-GB')} yesterday, for ${n} thing${n > 1 ? 's' : ''}.${c ? ` The cart has been, and took ${c} more.` : ''}` : `Mr Purl writes: "${BRANCH.none}"${c ? ` The cart has just taken him ${c} thing${c > 1 ? 's' : ''}.` : ''}`, 'buttons');
  }
  // ---- the big jobs ----
  offers() { const g = this.g, D = this.T.jobs; const H = this.T.half || {}; return JOBS.filter(j => j.stage <= g.stage && !D[j.id] && this.T.job?.id !== j.id).sort((a, b) => (H[a.id]?.n || 0) - (H[b.id]?.n || 0)).slice(0, 2); }
  pay(j) { let s = 0; for (const k in j.parts) s += ITEMS[k].value * j.parts[k]; return Math.round(s * 1.7 / 10) * 10; }
  takeJob(id) { const g = this.g; if (this.T.job || this.T.jobs[id] || !JOB[id] || JOB[id].stage > g.stage) return false; this.T.job = { id, got: { ...this.T.half?.[id]?.got }, day: g.day }; g.sound('paper'); return true; }
  // Put it down for now. What has been brought stays brought, and it goes to the back of the board.
  dropJob() { const J = this.T.job; if (!J) return false; const H = this.T.half ||= {}; H[J.id] = { got: J.got, n: 1 + Math.max(0, ...Object.values(H).map(h => h.n)) }; this.T.job = null; this.g.sound('paper'); this.g.ui?.dirty(); return true; }
  jobLeft(k) { const J = this.T.job; return J ? JOB[J.id].parts[k] - (J.got[k] || 0) : 0; }
  bring(k) { const g = this.g, J = this.T.job, w = this.jobLeft(k); if (!J || w <= 0) return 0; const n = Math.min(w, count(g.reach(), k)); if (!n) return 0; take(g.reach(), k, n); J.got[k] = (J.got[k] || 0) + n; g.sound('shelve'); g.ui?.dirty(); if (Object.keys(JOB[J.id].parts).every(p => this.jobLeft(p) <= 0)) this.jobDone(); return n; }
  jobDone() { const g = this.g, J = this.T.job, j = JOB[J.id]; this.T.job = null; this.T.jobs[j.id] = g.day; if (this.T.half) delete this.T.half[j.id]; const c = this.pay(j); g.earn(c, 'order'); g.hearts2(j.who, 40); g.shop.standing += 10 + j.stage * 5; if (j.flag) g.did[j.flag] = 1; g.refresh(); g.xp('keeper', 70 + j.stage * 40); g.count('jobs'); g.sound('orderdone'); g.punch = 1; this.just = { j, c }; g.ui?.jobDone?.(j, c); }
  // ---- every morning ----
  night(coin) { const T = this.T, c = this.on(); T.hist.push(coin); T.best = Math.max(T.best || 0, coin); if (T.hist.length > 8) T.hist.shift(); if (c) { c.mine.push(coin); c.his.push(this.takes(c)); } }
  dawn(note) {
    const g = this.g, T = this.T, rv = this.rv; this.branchDay(note);
    if (!rv && g.stage >= 2 && g.day >= 8 && ![6, 7].includes(dayIn(g.day))) { T.rv = { open: g.day, n: 0, lost: 0, c: null }; T.say = 'open'; note('There is a new shop in the old net loft. There are balloons.', 'balloon'); return; }
    if (!rv || rv.gone) return; const c = rv.c;
    if (c && g.day > c.to && !c.over) { c.over = 1; const a = c.mine.reduce((x, y) => x + y, 0), b = c.his.reduce((x, y) => x + y, 0); if (a >= b) { rv.n++; g.shop.standing += 12 + rv.n * 8; const p = Math.round(c.base * (0.8 + rv.n * 0.35)); g.earn(p, 'other'); g.count('beaten'); T.say = 'win' + Math.min(2, rv.n - 1); note(`The tills have been counted. You took ${a.toLocaleString('en-GB')}, and he took ${b.toLocaleString('en-GB')}. The harbour has sent you ${p.toLocaleString('en-GB')}, for services to sleeping at night.`, 'coin'); if (rv.n >= 3) rv.gone = g.day; } else { rv.lost++; T.say = 'lose'; note(`The tills have been counted. He took ${b.toLocaleString('en-GB')}, and you took ${a.toLocaleString('en-GB')}. He has sent round a balloon.`, 'balloon'); g.give('balloon', 1, 0, 'quiet'); } if (rv.gone) return; }
    const k = dayIn(g.day); if ((k === 1 || k === 4) && (!rv.c || rv.c.over)) { this.begin(); note(`Mr Purl is counting tills. It is ${rv.c.tn} this time: he is under you on all of it for three days. Whoever takes the most, over the whole of it, wins.`, 'balloon'); }
    const o = this.on(); if (o) { const M = Object.keys(MOVES); let i = Math.floor(hash(g.seed, g.day, 11) * M.length); if (M[i] === o.mv) i = (i + 1) % M.length; o.mv = M[i]; o.re = null; }
  }
  update() { const g = this.g, s = this.T.say; if (!s || g.hour < 6.1 || g.ui?.isOpen?.() || g.lives?.T.ask) return; const p = g.player; if (p.z < 51.5 || p.z > 60 || g.under > 0.1 || g.shop.hag || g.fest?.live() || g.world.roofed(Math.floor(p.x), Math.floor(p.z))) return; this.T.say = null; g.ui?.purl?.(s); }
}
