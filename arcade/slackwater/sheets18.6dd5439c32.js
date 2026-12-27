// What you wear. A page with one hook on it, and what the same thing would do if it were somewhere else.
import { ITEMS } from 'slackwater/items.js';
import { MARVEL, AURA } from 'slackwater/wares.js';
import { BOON } from 'slackwater/briefs.js';
import { WORN } from 'slackwater/keepsake.js';
import { NAT } from 'slackwater/natures.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), low = s => s[0].toLowerCase() + s.slice(1);
export function extendKeep(UI) {
  const old = {}; for (const k of ['act', 'toolsHTML', 'itemTip', 'fresh']) old[k] = UI.prototype[k];
  Object.assign(UI.prototype, {
    fresh() { old.fresh.call(this); this.kp = null; },
    toolsHTML() { const g = this.g, h = old.toolsHTML.call(this), w = g.worn9; if (!w && !g.wares9?.n) return h; return h + `<button class="wr9${w ? '' : ' un'}" data-do="keep18" ${w ? `data-item="${w.id}" data-q="${w.q || 0}"` : ''}>${w ? `<img src="${this.wpic(w.id)}" alt="">` : '<u></u>'}<span><small>Your keepsake</small><b>${w ? esc(ITEMS[w.id].name) : 'Nothing, yet'}</b><em>${w ? g.wornFor(w.id, w.q).map(e => esc(WORN[e[0]][2])).join(' ') : 'Wear one thing that you made, and see what it does to you.'}</em></span></button>`; },
    s_keep18() {
      const g = this.g, M = this.mine9(), w = g.worn9, P = this.kp || (w ? { id: w.id, q: w.q || 0 } : M[0] || null), on = P && w && P.id === w.id && P.q === (w.q || 0), it = P && ITEMS[P.id], W = it?.ware; if (!P) return `<div class="bench"><h2>Something to wear</h2><p class="big">You have not made anything of your own yet. The page for it is at your workbench.</p></div>`; this.tn9 = P.id;
      const row = (t, d, T, img) => `<div><h4>${t}<small>${d}</small></h4>${[[W.T.lead, W.T.v[0]], [W.T.next, W.T.v[1]]].filter(e => e[0] && T[e[0]]).map(([k]) => `<p style="--c:${NAT[k].col}"><i></i>${esc(T[k][2])}</p>`).join('')}</div>`, V = W.m && MARVEL[W.m];
      return `<div class="kp18"><div class="lf"><div class="hk18${on ? ' on' : ''}"><canvas id="turn9" width="160" height="160"></canvas></div><h2>${P.q ? ['', 'Fine ', 'Superb '][P.q] : ''}${esc(it.name)}</h2><p class="q">${esc(it.desc || '')}</p>${V?.great ? `<p class="pow9">${esc(V.great)}</p>` : ''}<div class="acts">${on ? '<button class="go" data-do="off18">Take it off</button>' : '<button class="go hot" data-do="on18">Wear it</button>'}${on && V?.use ? `<button class="go sm" data-do="use18" ${g.wares9.used[W.m] === g.day ? 'disabled' : ''}>Use it</button>` : ''}</div></div><div class="rt"><div class="tri18">${row('Worn', 'it changes you', WORN)}${row('On a stand', 'it changes your shop', AURA)}${row('On an old stone', 'it changes the town', BOON)}</div><h4 class="cap">What you have made</h4>${M.length ? `<div class="mts w9" data-keep="kp18">${M.map(e => `<button class="rec${P.id === e.id && P.q === e.q && !on ? ' want' : ''}" data-do="try18" data-v="${e.id}|${e.q}" data-item="${e.id}" data-q="${e.q}"><img src="${this.wpic(e.id)}" alt="">${e.q ? `<s class="q${e.q}"></s>` : ''}<i>${e.n}</i></button>`).join('')}</div>` : '<p class="q">Only this one, and you have got it on.</p>'}<p class="q">You can wear one thing at a time. The more there is of its strongest nature, the more it does.</p></div></div>`;
    },
    itemTip(id, q, R) { const h = old.itemTip.call(this, id, q, R), w = ITEMS[id]?.ware; if (!w || !h || this.mode === 'keep18') return h; const A = WORN[w.T.lead], S = AURA[w.T.lead]; return h + (A ? `<div class="tr18"><b>Worn</b>${esc(A[2])}</div>` : '') + (S ? `<div class="tr18"><b>On a stand</b>${esc(S[2])}</div>` : ''); },
    act(d, v, e) {
      const g = this.g, P = (n, o) => this.snd.play(n, o); switch (d) {
        case 'keep18': this.kp = null; P('page', { vol: 0.6 }); return this.open('keep18');
        case 'try18': { const [id, q] = v.split('|'); this.kp = { id, q: +q }; P('lift', { vol: 0.5, pitch: 1.1 }); return this.render(); }
        case 'on18': { const M = this.mine9(), p = this.kp || (M[0] && { id: M[0].id, q: M[0].q }); if (!p || !this.take9(p.id, p.q)) return P('deny'); g.putOn9(p.id, p.q); this.kp = null; P('place'); P('fine', { vol: 0.7, pitch: 0.9 }); g.fx.ring(g.player.x, g.player.z, parseInt(NAT[ITEMS[p.id].ware.T.lead]?.col.slice(1) || 'ffe27a', 16), 1.6, 0.6); return this.render(); }
        case 'off18': g.takeOff9(); this.kp = null; P('take'); return this.render(); case 'use18': this.close(true); g.useWare({ id: g.worn9.id }); return;
      } return old.act.call(this, d, v, e);
    },
  });
}
