// About the town. Eighteen places where a thing of yours might be, and what sort of town it comes to.
import { ITEMS } from 'slackwater/items.js';
import { TEMPER } from 'slackwater/wares.js';
import { NAT, NKEYS, across } from 'slackwater/natures.js';
import { DOORS, DKEYS, TOWNS, HOW, TURNS } from 'slackwater/abroad.js';
import { FOLK } from 'slackwater/folk.js';
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), low = s => s[0].toLowerCase() + s.slice(1), cap = s => s[0].toUpperCase() + s.slice(1), Q = ['', 'Fine ', 'Superb '];
export function extendTown26(UI) {
  const old = {}; for (const k of ['act', 'making23', 'itemTip', 'fresh']) old[k] = UI.prototype[k];
  Object.assign(UI.prototype, {
    fresh() { old.fresh.call(this); this.tw = null; },
    here26(k) { const D = DOORS[k], p = this.g.player; return !this.g.voy?.away && Math.hypot(p.x - D.x, p.z - D.z) < 3.2; },
    // Clicked on in the street. With one of yours in your hand and nothing there, it simply goes down.
    door26(k) {
      const g = this.g, s = g.held(), e = g.doors9.at[k]; if (!e && s && ITEMS[s.id].ware) return this.put26(k, s.id, s.q || 0); const fresh = g.notice9(k); if (fresh) { this.snd.play('discover', { vol: 0.5, pitch: 1.2 }); g.fx.text(DOORS[k].x, 1.1, DOORS[k].z, 'yours', { c: '#ffe27a', size: 17, life: 1.2 }); } this.tw = { k }; this.snd.play('page', { vol: 0.5 }); return this.open('town26');
    },
    put26(k, id, q) {
      const g = this.g, i = g.inv.findIndex(s => s && s.id === id && (s.q || 0) === q); if (i < 0) return this.snd.play('deny'); const s = g.inv[i]; if (!--s.n) g.inv[i] = null; const r = g.leave9(k, id, q); if (!r) { g.give(id, 1, q, 'quiet'); return this.snd.play('deny'); }
      const D = DOORS[k], c = parseInt(NAT[ITEMS[id].ware.T.lead || 'b'].col.slice(1), 16); g.doors9.jump = { k, t: g.time }; g.fx.ring(D.x, D.z, c, 1.1, 0.4); g.fx.sparks(D.x, 0.6, D.z, c, 12, 0.7); this.snd.play('place', { vol: 0.8 }); this.snd.play('count', { vol: 0.5, pitch: 1.2 }); g.punch = Math.max(g.punch || 0, 0.2); if (!this.mode) this.strip(`<span>${esc(ITEMS[id].name)}, ${esc(D.at)}.</span>`, 'nt', 2600); this.dirty(); return true;
    },
    s_town26() {
      const g = this.g, O = g.doors9, T = g.town9(), tw = this.tw ||= {}, k = tw.k ||= DKEYS.find(k => O.at[k]) || DKEYS[0], D = DOORS[k], e = O.at[k], here = this.here26(k), open = g.doorOpen(k), nm = T.lv ? NAT[T.k].n : '', top = T.lead && T.n ? NAT[T.lead].n : '', want = TURNS[0][0] - T.n;
      const say = T.lv ? `<h2>${esc(cap(TOWNS[T.k][0]))}</h2><p>${esc(TOWNS[T.k][1])}</p><p class="tx26"><b>${esc(nm)}</b> things sell for ${['', 'a little more', 'more', 'a good deal more'][T.lv]}.${T.k === 'x' ? '' : ` ${NAT[across(T.k)].n} ones are not much wanted.`}</p>` : `<h2>Just a town</h2><p>${T.n ? `There ${T.n === 1 ? 'is one thing' : `are ${['', '', 'two', 'three'][T.n] || T.n} things`} of yours about.${want > 0 ? ' It would take a few more before anybody noticed.' : ` It is a bit of everything. ${top} is ahead.`}` : 'When somebody buys a thing of your own, they take it home, and some of them stand it by the door. Put enough of one sort about, and the town begins to be like that.'}</p>`;
      const A = g.wish9(), left = A ? A.by - g.day : 0, wish = A ? `<div class="wn26" style="--c:${NAT[A.k].col}">${this.face(A.w, FOLK[A.w].L)}<p><b>${esc(FOLK[A.w].name)} would like ${esc(TOWNS[A.k][0])}${left < 1 ? ' by tonight' : left === 1 ? ' by tomorrow' : ` in ${left} days`}.</b> “${esc(A.say)}”</p></div>` : '';
      const pips = `<div class="pi26">${NKEYS.map(n => { const w = O.ways[n]; return `<span class="${w ? 'on' : ''}${T.k === n && T.lv ? ' now' : ''}" style="--c:${NAT[n].col}" data-tip="${esc(w ? `<b>${cap(TOWNS[n][0])}</b><span class='q'>${TOWNS[n][1]}</span>` : `<b>${NAT[n].n}</b><span class='q'>It has never been like that. You could see to it.</span>`)}"><i></i>${w ? NAT[n].n : ''}</span>`; }).join('')}</div>`;
      const cards = DKEYS.map(j => { const E = O.at[j], n = E && ITEMS[E.id].ware.T.lead, ok = g.doorOpen(j); return `<button class="dc26${j === k ? ' on' : ''}${E ? '' : ' em'}${ok ? '' : ' sh'}" data-do="tp26" data-v="${j}" ${n ? `style="--c:${NAT[n].col}"` : ''}>${E ? `<img src="${this.wpic(E.id)}" alt="">` : '<s></s>'}<span>${esc(ok ? DOORS[j].n : 'Shut up')}</span></button>`; }).join('');
      let body; if (!open) body = `<div class="nt26"><h3>${esc(D.n)}</h3><p>There is nobody living here. There might be, if there were a town to live in.</p></div>`;
      else if (e) { const w = ITEMS[e.id].ware, days = g.day - e.d; body = `<div class="bp26"><img src="${this.wpic(e.id)}" alt="" data-item="${esc(e.id)}" data-q="${e.q || 0}"></div><div class="nt26"><h3>${esc((Q[e.q || 0] ? cap(low(Q[e.q]).trim()) + ' ' + low(ITEMS[e.id].name) : ITEMS[e.id].name).replace(/ (the) /, ' the '))}<small style="--tone:${w.T.lead ? NAT[w.T.lead].col : ''}">${w.T.lead ? NAT[w.T.lead].n : ''}</small></h3><p>${esc(g.use9(k))}</p><p class="q">${cap(D.at)}, ${days < 1 ? 'since today' : days === 1 ? 'since yesterday' : `for ${days} days`}. ${e.mine ? 'You put it there.' : 'They bought it from you.'}</p></div>`; }
      else body = `<div class="bp26 em"><s></s></div><div class="nt26"><h3>${esc(D.n)}</h3><p>There is nothing of yours ${esc(D.at)}.</p></div>`;
      const mine = here && open ? this.mine9().filter(m => g.inv.some(s => s && s.id === m.id && (s.q || 0) === m.q)) : []; const acts = !open ? '' : here ? `${e?.mine ? '<button class="go sm dim" data-do="ft26">Take it back</button>' : ''}${mine.length ? `<h4 class="cap">${e ? 'Put something else there' : 'Leave something here'}</h4><div class="mts w9 mt26" data-keep="mt26">${mine.map(m => { const n = ITEMS[m.id].ware.T.lead; return `<button class="rec" data-do="lv26" data-v="${esc(m.id)}|${m.q}" data-item="${esc(m.id)}" data-q="${m.q}"><img src="${this.wpic(m.id)}" alt="">${n ? `<em style="background:${NAT[n].col}"></em>` : ''}</button>`; }).join('')}</div>` : '<p class="q">You have nothing of your own with you to leave here.</p>'}` : `<p class="q">You could change that, if you were standing there.</p>`;
      return `<div class="tw26"><div class="hd26" ${T.lv ? `style="--c:${NAT[T.k].col}"` : ''}><div>${say}</div>${pips}</div>${wish}<div class="gd26">${cards}</div><div class="ft26">${body}<div class="ac26">${acts}</div></div></div>`;
    },
    wished26(A, n) { this.banner(cap(TOWNS[A.k][0]), `${n}: “${A.thx}”`, 6); this.snd.play('orderdone', { vol: 0.9 }); this.strip(`<b>+${A.pay}</b> <span>from ${esc(n)}, in an envelope.</span>`, 'nt', 5000); },
    making23() { const g = this.g, h = old.making23.call(this), O = g.doors9; if (!O.n && !g.wares9.n) return h; const T = g.town9(), i = h.indexOf('<div class="hd23"><h3>Great works'), j = i < 0 ? h.indexOf('<div class="ap23">') : i; return h.slice(0, j) + `<button class="tb26" data-do="town26" ${T.lv ? `style="--c:${NAT[T.k].col}"` : ''}><b>About the town</b><span>${T.lv ? `It is ${HOW[T.lv] === 'rather' ? '' : HOW[T.lv] + ' '}${low(NAT[T.k].n)} just now.` : T.n >= TURNS[0][0] ? 'It is a bit of everything.' : T.n ? 'It has not made up its mind.' : 'Nothing of yours is out there yet.'}</span><small>${T.n} of ${DKEYS.filter(k => g.doorOpen(k)).length} places, ${Object.keys(O.ways).length} of 13 ways</small></button>` + h.slice(j); },
    act(d, v, e) {
      const g = this.g, P = (n, o) => this.snd.play(n, o), tw = this.tw; switch (d) {
        case 'town26': this.tw = { k: v || null }; P('page', { vol: 0.6 }); return this.open('town26');
        case 'tp26': tw.k = v; if (this.here26(v)) g.notice9(v); P('lift', { vol: 0.5, pitch: 0.9 + DKEYS.indexOf(v) * 0.02 }); return this.render();
        case 'lv26': { const [id, q] = v.split('|'); if (!this.here26(tw.k) || !this.put26(tw.k, id, +q)) return P('deny'); this.render(); $('.bp26 img')?.animate?.([{ transform: 'translateY(-40%) scale(1.3)' }, { transform: 'none', offset: 0.5 }, { transform: 'scale(1.12,.86)', offset: 0.65 }, { transform: 'none' }], { duration: 360, easing: 'ease-out' }); return; }
        case 'ft26': if (!this.here26(tw.k) || !g.fetch9(tw.k)) return P('deny'); P('take'); return this.render();
      } return old.act.call(this, d, v, e);
    },
  });
}
