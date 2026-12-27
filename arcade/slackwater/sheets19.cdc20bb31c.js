// The makers' table, on paper: what they want, who else has come, three people holding up numbers, and what the smith's face did.
import { ITEMS, OBJ } from 'slackwater/items.js';
import { FOLK } from 'slackwater/folk.js';
import { MARVEL } from 'slackwater/wares.js';
import { NAT } from 'slackwater/natures.js';
import { FESTS } from 'slackwater/festdata.js';
import { RANKS } from 'slackwater/briefs.js';
import { RIVALS, DAUGHTER, JUDGES, SLY, word } from 'slackwater/judging.js';
import { seasonOf } from 'slackwater/season.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), money = n => Math.round(n).toLocaleString('en-GB'), low = s => s[0].toLowerCase() + s.slice(1), $ = s => document.querySelector(s);
const PL = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth'], ROW = 230, JGAP = 1500; // how long between one card and the next, and one judge and the next
export function extendJudge(UI) {
  const old = {}; for (const k of ['act', 'ahead', 'asksHTML', 'fresh', 'itemTip', 'close']) old[k] = UI.prototype[k];
  const nw = (k, no) => `<span class="nw${no ? ' x' : ''}" style="--c:${NAT[k].col}">${no ? 'Not ' + low(NAT[k].n) : NAT[k].n}</span>`;
  Object.assign(UI.prototype, {
    fresh() { old.fresh.call(this); this.mt = null; },
    // the notice, wherever it is pinned up
    theme19(cls = '') { const g = this.g, t = g.theme9(), F = FESTS[seasonOf(g.day)], left = g.themeIn(); return `<div class="thm19 ${cls}"><small>${left ? `The makers' table, ${left === 1 ? 'tomorrow' : `in ${left} days`}, at ${esc(low(F.name))}` : 'The makers\' table, tonight'}</small><b>${esc(t.t)}</b><p>“${esc(t.say)}”</p></div>`; },
    ahead() { const h = old.ahead.call(this); return this.g.wares9?.n || this.g.stage > 0 ? h.replace('</i></div>', `</i></div>${this.theme19()}`) : h; },
    asksHTML() { const h = old.asksHTML.call(this); return this.ak || this.gv ? h : (this.g.showDone() ? '' : this.theme19('pin')) + h; },
    itemTip(id, q, R) { const h = old.itemTip.call(this, id, q, R), b = this.g.show9?.best; return h && b?.id === id ? h + '<div class="pow9">It has a blue ribbon on it, and everybody wants one like it.</div>' : h; },
    fest_makers() {
      const g = this.g, th = g.theme9(), S = g.show9, M = this.mt; if (M?.r) return M.done ? this.judged19() : this.judging19(); const open = g.showOpen(), rows = g.field9(), mine = this.mine9(), P = M?.pick && mine.find(e => e.id === M.pick.id && e.q === M.pick.q);
      if (g.showDone() && S.last) return `<div class="mkt19"><h2>The makers' table</h2>${this.theme19()}<p class="big">You came ${low(PL[S.last.pl])}, with ${esc(low(ITEMS[S.last.id]?.name || 'something'))}. They have left everything out, so that people can walk round it with a drink.</p>${this.rivals19(rows)}</div>`;
      return `<div class="mkt19"><h2>The makers' table</h2><div class="tp19">${this.theme19()}<div class="jd19">${JUDGES.map(([w, t]) => `<div>${this.face(w, FOLK[w].L)}<b>${esc({ quill: 'Quill', marl: 'Marl', wren: 'Wren' }[w])}</b><small>${esc(t)}</small></div>`).join('')}</div></div>${this.rivals19(rows)}<h4 class="cap">What will you put on it?</h4>${!open ? `<p class="q">${g.hour < 16 ? 'They are still ironing the cloth. Come back at four.' : 'They have put the cloth away.'}</p>` : mine.length ? `<div class="pk19"><div class="mts w9" data-keep="mk19">${mine.map(e => `<button class="rec${P && P.id === e.id && P.q === e.q ? ' want' : ''}" data-do="mtpick" data-v="${e.id}|${e.q}" data-item="${e.id}" data-q="${e.q}"><img src="${this.wpic(e.id)}" alt="">${e.q ? `<s class="q${e.q}"></s>` : ''}<i>${e.n}</i></button>`).join('')}</div>${P ? `<div class="mn19"><img src="${this.wpic(P.id)}" alt=""><div><h3>${P.q ? ['', 'Fine ', 'Superb '][P.q] : ''}${esc(ITEMS[P.id].name)}</h3><p>${Object.entries(ITEMS[P.id].ware.n).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4).map(e => nw(e[0])).join(' ')}</p>${S.seen[P.id] ? '<p class="q">They have seen this one before. Wren will say so.</p>' : ''}<button class="go hot" data-do="mtgo">Put it on the table</button></div></div>` : '<p class="q mn19">One thing, once. You get it back.</p>'}</div>` : '<p class="big">You have nothing that you designed yourself. There is a workbench, and there are some hours left.</p>'}</div>`;
    },
    rivals19(rows) { return `<div class="rv19">${rows.map(r => `<div><div class="pc19"><img src="${this.wpic(r.id)}" alt=""></div><b>${esc(r.t)}</b><small>${esc(r.n)}</small><p>“${esc(r.say)}”</p></div>`).join('')}</div>`; },
    // Everyone's things in a line, and the numbers going up.
    judging19() {
      const M = this.mt, R = M.r, el = performance.now() - M.t0, dl = (j, i) => `${Math.round(700 + j * JGAP + i * ROW - el)}ms`, end = 700 + 3 * JGAP + 300 - el; return `<div class="mkt19"><h2>${esc(R.th.t)}</h2><div class="tb19"><div class="hd"><span></span><span></span>${JUDGES.map(([w]) => `<span>${this.face(w, FOLK[w].L)}</span>`).join('')}<span></span></div>${R.rows.map((r, i) => `<div class="rw19${r.me ? ' me' : ''}"><img src="${this.wpic(r.id)}" alt=""><span class="nm"><b>${esc(r.t)}</b><small>${esc(r.n)}</small></span>${r.m.map((n, j) => `<span class="cd19" style="animation-delay:${dl(j, i)}"><i class="${n >= 9 ? 'hi' : n <= 3 ? 'lo' : ''}">${n}</i></span>`).join('')}<span class="sm19" style="animation-delay:${Math.round(end + i * 90)}ms">${r.sum}</span></div>`).join('')}</div><div class="acts mid"><button class="go sm dim" data-do="mtskip">Get on with it</button></div></div>`;
    },
    judged19() {
      const R = this.mt.r, m = R.me, F = R.sly && SLY[R.sly], sly = R.rows.find(r => r.who === 'slype'), top = R.rows.find(r => r.pl === 1); if (this.mt.sly && F) return `<div class="bill sly19"><div class="fc19">${this.face('slype', RIVALS[0].L)}${R.sly > 1 ? this.face('isolde', DAUGHTER.L) : ''}</div><h2>${esc(F.t)}</h2>${F.p.map(p => `<p>${esc(p)}</p>`).join('')}${F.file ? '<p class="pow">Her file. What you make is oftener fine from now on, and what is fine is oftener superb.</p>' : ''}<button class="go" data-do="close">${F.file ? 'Take it' : 'Well'}</button></div>`;
      return `<div class="bill won p${Math.min(3, R.pl)} jg19"><div class="stampd">${PL[R.pl]}</div><h2>${esc(m.t)}</h2><div class="sd19">${JUDGES.map(([w, , L], j) => `<div><span class="fn19">${this.face(w, FOLK[w].L)}<i>${m.m[j]}</i></span><p>“${esc(word(L, m.m[j]))}”</p></div>`).join('')}</div><p class="q">${R.pl === 1 ? `${esc(R.rows.find(r => r.pl === 2).n)} was second, with ${R.rows.find(r => r.pl === 2).sum} to your ${m.sum}. For a week, everybody will want one like it.` : `${esc(top.n)} had ${top.sum}, with ${esc(top.t)}. You had ${m.sum}.`}</p><div class="prize"><span>${this.coinImg()}<b>${money(R.coin)}</b></span>${R.mk ? `<span><u class="mk9 big">✶</u><b>${R.mk} maker's mark${R.mk > 1 ? 's' : ''}</b></span>` : ''}${R.got.map(id => `<span data-item="${id}">${this.img(id)}<b>${esc(ITEMS[id].name)}</b></span>`).join('')}</div>${R.got.some(id => ITEMS[id].furniture) ? '<p class="q">The ribbon has gone up to your attic, for when you next arrange the shop.</p>' : ''}${R.rank ? `<div class="up9"><h3>They call you ${esc(low(RANKS[R.rank][1]))}</h3><p>${esc(RANKS[R.rank][2])}</p></div>` : ''}<button class="go" data-do="${F ? 'mtsly' : 'close'}">${F ? 'Mr Slype is coming over' : 'Good'}</button></div>`;
    },
    // Each number makes a sound when it goes up, and yours makes a better one.
    mtRun() { const M = this.mt; if (!M || this.mode !== 'fest' || M.done) return; const el = performance.now() - M.t0, L = M.q; while (L.length && L[0][0] <= el) { const [, n, me] = L.shift(); if (n === 'end') { M.done = 1; this.snd.play(M.r.pl === 1 ? 'cheer' : 'clapping', { vol: 0.9 }); if (M.r.pl === 1) { this.snd.play('discover'); this.g.punch = 0.6; this.fly?.(M.r.coin, innerWidth / 2, innerHeight / 2); } return this.render(); } if (n === 'drum') this.snd.play('drumlow', { vol: 0.8 }); else if (n === 'sum') this.snd.play('stamp', { vol: 0.4 }); else this.snd.play(me ? n >= 9 ? 'fine' : 'count' : 'click', { vol: me ? 0.9 : 0.35, pitch: 0.7 + n * 0.07 }); } },
    act(d, v, e) {
      const g = this.g, P = (n, o) => this.snd.play(n, o); switch (d) {
        case 'mtpick': { const [id, q] = v.split('|'); this.mt = { pick: { id, q: +q } }; P('shelve', { vol: 0.6 }); return this.render(); }
        case 'mtgo': { const p = this.mt?.pick, r = p && g.enter9(p.id, p.q); if (!r) return P('deny'); const q = []; for (let j = 0; j < 3; j++) { q.push([500 + j * JGAP, 'drum']); r.rows.forEach((w, i) => q.push([760 + j * JGAP + i * ROW, w.m[j], w.me])); } r.rows.forEach((w, i) => q.push([1000 + 3 * JGAP + i * 90, 'sum'])); q.push([1000 + 3 * JGAP + 1700, 'end']); this.mt = { r, t0: performance.now(), q }; P('place'); this.saveSoon?.(); return this.render(); }
        case 'mtskip': if (this.mt?.q) { this.mt.q = [[0, 'end']]; this.mtRun(); } return; case 'mtsly': this.mt.sly = 1; P('mutter'); if (this.mt.r.sly === 4) setTimeout(() => P('heart'), 500); return this.render();
      } return old.act.call(this, d, v, e);
    },
    close(q) { if (this.mode === 'fest' && this.mt) { this.mt = null; } return old.close.call(this, q); },
  });
  const fr = UI.prototype.frame; UI.prototype.frame = function (dt) { fr.call(this, dt); if (this.mt?.q) this.mtRun(); };
}
