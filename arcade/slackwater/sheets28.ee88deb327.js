// The unusual days, on the page: the notice in the paper, the slip in the corner, what came of it, and the almanac they are all written up in.
import { DAYS, ORDER, TOTAL } from 'slackwater/daydata.js';
import { CAST, FOLK } from 'slackwater/folk.js';
import { ITEMS } from 'slackwater/items.js';
import { dateOf } from 'slackwater/season.js';
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), money = n => Math.round(n).toLocaleString('en-GB');
export function extendDaysPage(UI) {
  const P = UI.prototype, old = {}; for (const k of ['fresh', 'frame', 's_morning', 's_tale', 's_journal', 'answer', 'key', 'voice', 'leaf27']) old[k] = P[k];
  Object.assign(P, {
    fresh() { old.fresh.call(this); this.hd28 = null; this.hd28t = 0; let q = $('#day28'); if (!q) { q = document.createElement('div'); q.id = 'day28'; $('#page9').after(q); } q.innerHTML = ''; },
    // ---- in the corner ----
    frame(dt) { old.frame.call(this, dt); const E = this.g.days9; if (!E) return;
      if (E.show && !E.S?.done && !this.mode && !this.g.wake.on && !this.g.asleep && E.D) { E.show = 0; this.banner(E.D.n, E.D.sub, 4.6); this.snd.play('place_found', { vol: 0.6 }); } if ((this.hd28t -= dt) > 0) return; this.hd28t = 0.15; const H = E.hud(), el = $('#day28'); let s = ''; if (H) { const [t, n, m, L] = H; s = `<b>${esc(E.D.n)}</b><span>${esc(t)}${m !== undefined ? ` <em>${n} of ${m}</em>` : ''}</span>${L ? `<ul>${L.map(l => `<li class="${l[1] ? 'ok' : ''}">${esc(l[0])}</li>`).join('')}</ul>` : ''}`; } if (s !== this.hd28) { this.hd28 = s; el.innerHTML = s; } },
    // A bit of paper, held up where you can read it while you walk.
    scrap28(text, who) { this.strip(`${who ? this.face(who, CAST[who].L) : ''}<p>${esc(text)}</p>`, 'new', 3600 + text.length * 48); this.snd.play('paper', { vol: 0.5 }); },
    day28(D, r, got) { this.strip(`<section><strong>${esc(D.n)}</strong><p>${esc(D.res[r] || D.res[''])}</p>${got.length ? `<div>${got.map(([id, n]) => id === 'coin' ? `<span>${this.coinImg()}<b>${money(n)}</b></span>` : `<span>${this.img(id)}<b>${n > 1 ? n + ' ' : ''}${esc(ITEMS[id].name)}</b></span>`).join('')}</div>` : ''}</section>`, 'notice', 8200); },
    // ---- in the paper ----
    s_morning() { const D = this.g.days9?.D, N = this.at || [], i = D ? N.findIndex(n => n.day) : -1; if (i < 0) return old.s_morning.call(this); const n = N[i], at = this.at; this.at = N.filter(q => q !== n); const h = old.s_morning.call(this); this.at = at; return h.replace('<div class="paper">', '<div class="paper odd28">').replace('<div class="pc">', () => `<div class="xt28"><img src="${this.url(D.pic || ITEMS[D.ic].mesh, { ry: 0.5, rx: 0.16 }, 96)}" alt=""><div><i>Today</i><h2>${esc(D.n)}</h2><p>${esc(n.text)}</p></div></div><div class="pc">`); },
    // ---- in the talking ----
    voice(w) { if (w && !FOLK[w]) return this.snd.play('mutter', { vol: 0.35, pitch: 0.8 + (w.charCodeAt(0) * 7 + w.length * 3) % 9 * 0.07 }); return old.voice.call(this, w); },
    answer(k) { const A = this.at, c = A?.ask?.[k]; if (c?.k) A.got = c.k; return old.answer.call(this, k); },
    key(e) { if (this.mode === 'tale' && /^Digit[56]$/.test(e.code)) { this.answer(+e.code[5] - 1); return true; } return old.key.call(this, e); },
    s_tale() { const A = this.at, h = old.s_tale.call(this); if (!A?.pic || A.who || (A.cur && A.cur !== 'me')) return h; return h.replace(/<div class="cast[^"]*">.*?<\/b><\/div>/s, () => `<div class="cast on pic28"><img src="${this.url(A.pic, { ry: 0.55, rx: 0.2 }, 160)}" alt=""></div>`); },
    // ---- in the notebook ----
    leaf27(k) { return k === 'days' ? !!this.g.evenings.live || Object.keys(this.g.evenings.past).length > 0 || Object.keys(this.g.cal9.seen).length > 0 : old.leaf27.call(this, k); },
    s_journal() {
      const g = this.g, C = g.cal9; if (!this.leaf27('days')) return old.s_journal.call(this); const tab = `<button data-do="page" data-v="days" class="${this.tab === 'days' ? 'on' : ''}">Days</button>`, put = h => h.replace(/(<button data-do="page" data-v="places")/, tab + '$1'); if (this.tab !== 'days') { const h = old.s_journal.call(this); return h.includes('data-v="places"') ? put(h) : h.replace(/(<\/div><div class="page")/, tab + '$1'); }
      this.tab = 'goals'; const h = old.s_journal.call(this); this.tab = 'days'; const top = h.slice(0, h.indexOf('<div class="page"')).replace('data-v="goals" class="on"', 'data-v="goals" class=""'), head = top.includes('data-v="places"') ? put(top) : top.replace(/<\/div>$/, tab + '</div>'), S = ORDER.filter(k => C.seen[k]).sort((a, b) => C.seen[b].d - C.seen[a].d), n = S.length;
      return head + `<div class="page" data-keep="page">${this.almanac29()}<p class="q">Most days in Slackwater are quite like the other days. These were not. You have seen ${n} of ${TOTAL}. ${n < TOTAL ? 'There is room in the almanac for the rest.' : 'Some of them come round again.'}</p><div class="al28">${S.map(k => { const D = DAYS[k], s = C.seen[k], live = g.days9.is(k) && !g.days9.S.done; return `<div class="${s.r ? 'well' : ''}"><img src="${this.url(D.pic || ITEMS[D.ic].mesh, { ry: 0.5, rx: 0.16 }, 64)}" alt=""><div><h3>${esc(D.n)}</h3><small>${esc(dateOf(s.d))}${s.k > 1 ? `, and ${s.k === 2 ? 'once' : s.k - 1 + ' times'} before that` : ''}</small><p>${esc(live ? 'It is not over yet.' : D.res[s.r] || D.res[''])}</p></div></div>`; }).join('')}</div></div>`;
    },
  });
}
