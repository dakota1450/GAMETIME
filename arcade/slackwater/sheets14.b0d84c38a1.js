// The seed cabinet: what everything knows, who it could learn from, and what to call it when it is finished.
import { ITEMS, CROPS, OBJ } from 'slackwater/items.js';
import { TRAITS, TRAITIDS, LENDS, NEEDS, BESIDE, READY, TRAYC, MEDAL, CATALOGUE } from 'slackwater/strain.js';
import { count } from 'slackwater/bag.js';
import { clamp } from 'slackwater/math.js';
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), money = n => Math.round(n).toLocaleString('en-GB');
const pip = (k, n) => `<span class="tp" style="--c:${TRAITS[k].col}">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
export function extendSeeds(UI) {
  const old = { act: UI.prototype.act, openObj: UI.prototype.openObj, itemTip: UI.prototype.itemTip, fresh: UI.prototype.fresh };
  Object.assign(UI.prototype, {
    openObj(t) { if (OBJ[t.o.id]?.seeds) return this.open('seeds', { x: t.tx, z: t.tz, o: t.o }); return old.openObj.call(this, t); },
    fresh() { old.fresh.call(this); this.sd9 = null; this.nm9 = {}; if (this.wired14) return; this.wired14 = 1; $('#panel').addEventListener('input', e => { if (e.target.id === 'nm9') this.nm9[this.sd9] = e.target.value; }); },
    // Four coloured ticks, small enough to go anywhere.
    ticks(id) { const s = this.g.seeds9?.S[id]; return s && s.h + s.q + s.f + s.t ? `<span class="tks">${TRAITIDS.filter(k => s[k]).map(k => `<i style="--c:${TRAITS[k].col}">${s[k]}</i>`).join('')}</span>` : ''; },
    itemTip(id, q, R) { let h = old.itemTip.call(this, id, q, R); const g = this.g, c = ITEMS[id]?.seed || ITEMS[id]?.crop, s = c && g.seeds9?.S[c]; if (!s || !g.pipsOf(c)) return h; return h + `<div class="q">${s.n ? `Your own. <b>${esc(s.n)}</b>. ` : ''}${TRAITIDS.filter(k => s[k]).map(k => `${TRAITS[k].n} ${s[k]}`).join(', ')}.</div>`; },
    s_seeds() {
      const g = this.g, T = g.seeds9, L = Object.keys(CROPS).filter(id => g.finds[id] || T.S[id]), bags = g.reach(), tray = id => T.T.find(t => t.c === id); if (!L.includes(this.sd9)) this.sd9 = L.slice().sort((a, b) => (T.S[b]?.s || 0) - (T.S[a]?.s || 0))[0]; const id = this.sd9, S = id && g.strain(id), c = CROPS[id];
      let h = `<div class="hd9"><div><h2>The seed cabinet</h2><p class="q">Whatever you pick leaves a little seed in the drawers. Good ones leave more. Put a plant beside its neighbour for a night, and it comes up having learned something.</p></div><button class="go sm" data-do="close">Shut the drawers</button></div>`; if (!id) return h + '<p class="big">Forty-eight empty drawers. Grow something, and pick it.</p>';
      h += `<div class="sdc"><div class="sdl" data-keep="sdl">${L.map(k => { const s = T.S[k], p = g.pipsOf(k); return `<button class="sd${k === id ? ' on' : ''}${s?.c ? ' nmd' : ''}" data-do="sd9" data-v="${k}" data-item="${k}">${this.img(k)}<span><b>${esc(s?.n || CROPS[k].name)}</b><small>${s?.s ? `${s.s} seed${s.s === 1 ? '' : 's'}` : 'None saved'}</small></span>${p ? this.ticks(k) : ''}${tray(k) ? '<em>in a tray</em>' : ''}</button>`; }).join('')}</div>`;
      // the card
      const pips = g.pipsOf(id); h += `<div class="sdm"><div class="sdcard${S.c ? ' nmd' : ''}">${this.img(id, 'huge9')}<h3>${esc(S.n || c.name)}</h3>${S.n ? `<small>${esc(c.name)}, by you</small>` : ''}<div class="trs">${TRAITIDS.map(k => `<div style="--c:${TRAITS[k].col}" class="${S[k] ? 'has' : ''}"><b>${TRAITS[k].n}</b>${pip(k, S[k])}<small>${S[k] ? TRAITS[k].d[S[k] - 1] : S[k] < 3 ? 'Not yet.' : ''}</small></div>`).join('')}</div>`;
      if (S.c) h += `<p class="q">On page ${12 + (S.c * 7 + id.length * 5) % 60} of ${esc(CATALOGUE)}. They send you ${this.coinImg()}<b>${money(g.pays9(id))}</b> every morning, and people here pay a bit over for the real thing.</p>`;
      else if (pips >= READY) { const sum = Math.round(200 + ITEMS[id].value * 18); h += `<div class="nm9"><p>This is nobody's plant but yours. Give it a name, and send some inland.</p><div><input id="nm9" type="text" maxlength="24" autocomplete="off" spellcheck="false" aria-label="Its name" value="${esc(this.nm9[id] ?? g.suggest9(id))}"><button class="sg9" data-do="sug9">Another</button><button class="go" data-do="send9">Send it to the catalogue ${this.coinImg()}${money(sum)}</button></div></div>`; }
      else h += `<p class="q">${pips ? `${READY - pips} more ${READY - pips === 1 ? 'thing' : 'things'} to learn, and it will be a plant that nobody else has.` : 'It is as it came out of the packet.'}</p>`;
      h += '</div>';
      // the trays
      h += `<div class="tr9">${Array.from({ length: g.trays() }, (_, i) => { const t = T.T[i]; return t ? `<div class="full" style="--c:${TRAITS[t.k].col}">${this.img(t.c)}<b>+</b>${this.img(t.w)}<small>${t.d - g.day <= 1 ? 'Up tomorrow' : `Up in ${t.d - g.day} days`}</small></div>` : '<div><small>An empty tray</small></div>'; }).join('')}${TRAYC[T.lv] ? `<button data-do="tray9" ${g.afford(g.cost(TRAYC[T.lv])) ? '' : 'disabled'}><b>One more tray</b>${this.costHTML(g.cost(TRAYC[T.lv]))}</button>` : ''}</div></div>`;
      // who it could stand next to
      const W = Object.keys(CROPS).filter(w => w !== id && (count(bags, w) >= 1 || T.know[w])).map(w => ({ w, n: count(bags, w), k: LENDS[w], p: g.pair(id, w) })).sort((a, b) => (typeof a.p === 'string') - (typeof b.p === 'string') || (b.n >= BESIDE) - (a.n >= BESIDE) || TRAITIDS.indexOf(T.know[a.w] ? a.k : 'x') - TRAITIDS.indexOf(T.know[b.w] ? b.k : 'x')), low = !W.some(e => typeof e.p !== 'string') && W.length;
      h += `<div class="sdr"><h3>Stand it next to</h3><div class="gauge"><i style="width:${clamp(S.s / NEEDS[2]) * 100}%"></i>${NEEDS.slice(0, 2).map(n => `<u style="left:${n / NEEDS[2] * 100}%"></u>`).join('')}</div><p class="q">${S.s} saved. The first lesson wants ${NEEDS[0]}, the second ${NEEDS[1]}, and the last ${NEEDS[2]}. And ${BESIDE} of the neighbour.</p><div class="nbs" data-keep="nbs">${W.map(({ w, n, k, p }) => { const know = T.know[w], ok = typeof p !== 'string'; return `<button class="nb${ok ? '' : ' no'}" ${ok ? '' : 'aria-disabled="true"'} data-do="sow9" data-v="${w}" style="--c:${know ? TRAITS[k].col : '#9a8c84'}" data-tip="${esc(`<b>${CROPS[w].name}</b><span class='q'>${know ? `Teaches a plant to be ${TRAITS[k].n.toLowerCase()}.` : 'You do not know what this one has to teach. There is a way to find out.'}${ok ? ` Up ${p.days > 1 ? 'in two days' : 'tomorrow'}.` : ` ${p}`}</span>`)}">${this.img(w)}<b>${know ? TRAITS[k].n : '?'}</b><i>${n}</i></button>`; }).join('') || '<p class="q">You have nothing else that grows. Three of anything will do.</p>'}</div>${low ? `<p class="q">${esc(W[0].p)}</p>` : ''}<p class="q ct9">${g.named() ? `${g.named()} of your plants ${g.named() === 1 ? 'is' : 'are'} in the catalogue.${T.sent ? ` ${money(T.sent)} from it so far.` : ''}${g.named() < MEDAL ? ` They give a medal for ${MEDAL}.` : ''}` : 'There is a catalogue, inland. They pay for plants that nobody else has.'}</p></div></div>`;
      return h;
    },
    act(d, v, e) {
      const g = this.g; if (d === 'sd9') { this.sd9 = v; this.snd.play('lift', { vol: 0.5, pitch: 1.2 }); return this.render(); }
      if (d === 'sow9') { const r = g.sow9(this.sd9, v); if (r !== true) { this.snd.play('deny', { vol: 0.5 }); g.hint(r, 'sow9'); } return this.render(); }
      if (d === 'tray9') { if (!g.moreTrays()) this.snd.play('deny', { vol: 0.5 }); return this.render(); }
      if (d === 'sug9') { g.sug9 = (g.sug9 || 0) + 1; this.nm9[this.sd9] = undefined; this.snd.play('page', { vol: 0.5 }); return this.render(); }
      if (d === 'send9') { const id = this.sd9, sum = g.send9(id, $('#nm9')?.value); if (!sum) return this.snd.play('deny', { vol: 0.5 }); this.render(); this.banner?.(g.strain(id).n, `Page ${12 + (g.day * 7 + id.length * 5) % 60}, with a picture. ${money(sum)} on account.`); return; }
      return old.act.call(this, d, v, e);
    },
  });
}
