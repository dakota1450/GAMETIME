// The page at the back of the notebook that has got wet: what you have had on the end of the line, and what has had you.
import { ITEMS } from 'slackwater/items.js';
import { DEEP, DEEPORDER, BEASTS, weigh } from 'slackwater/deep.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), ZN = { kelp: 'the kelp', wrecks: 'the wrecks', parish: 'the parish', rift: 'the rift' };
export const BIGPIC = { harbourmaster: ['hm_body', { ry: 0.6, rx: 0.5 }], undertow: ['ut_head', { ry: 0.9, rx: 0.25 }], nobody: ['nb_helm', { ry: 0.45, rx: 0.12 }] };
export function extendDeep(UI) {
  const old = { s_journal: UI.prototype.s_journal };
  Object.assign(UI.prototype, {
    landed(id, lb, fresh) { const S = DEEP[id]; this.snd.play('first', { vol: 0.6 }); this.strip(`${this.img(id)}<span><i>${fresh ? 'In the wet book' : 'Your heaviest'}</i> ${esc(S.n)}, ${weigh(lb)}<small>${esc(S.d)}</small></span>`, 'new', 5600); this.dirty(); },
    felled(k, first) { const D = BEASTS[k]; this.banner(k === 'nobody' ? 'He lets go first' : D.n, first ? k === 'nobody' ? 'and shows you something about breathing' : 'is persuaded' : 'remembers you', 4.4); if (first) this.strip(`${this.img(D.first)}<span><i>Yours</i> ${esc(D.n)}<small>${esc(D.gain)}</small></span>`, 'lv', 8000); this.saveSoon?.(); },
    s_journal() {
      const g = this.g, on = g.did.reeled || g.gad.harpoon; if (!on) return old.s_journal.call(this); const mine = this.tab === 'deep'; if (mine) this.tab = 'goals'; let H = old.s_journal.call(this); if (mine) this.tab = 'deep'; const btn = `<button data-do="page" data-v="deep" class="${mine ? 'on' : ''}">The deep</button>`; H = H.replace(/(<button data-do="page" data-v="letters")/, btn + '$1'); if (!mine) return H;
      H = H.replace('data-v="goals" class="on"', 'data-v="goals" class=""'); const F = g.book.fish, B = g.book.beasts, n = Object.keys(F).length; let h = H.slice(0, H.indexOf('<div class="page"')) + `<div class="page dp" data-keep="page"><p class="q">${n} of ${DEEPORDER.length} sorts. Right-click under the water. Then hold on, and let it run when it wants to.</p><div class="wet">`;
      for (const id of DEEPORDER) { const S = DEEP[id], f = F[id], z = Object.keys(S.zn).map(k => ZN[k]); h += f ? `<div data-item="${id}">${this.img(id)}<b>${esc(S.n)}</b><em>${weigh(f.lb)}</em><small>${f.n} landed. Found in ${z.join(' and ')}.</small></div>` : `<div class="un">${this.img(id)}<b>?</b><small>Something in ${z[0]}.</small></div>`; }
      h += '</div><h3 class="outh">Persons of note</h3><div class="wet big">'; for (const k in BEASTS) { const D = BEASTS[k], b = B[k], met = g.did['met_' + k], [m, view] = BIGPIC[k]; h += `<div class="${met ? '' : 'un'}"><img src="${this.dyed(m, null, view, 96)}" alt="" draggable="false"><b>${met ? esc(D.n) : '?'}</b><small>${b?.n ? `${esc(D.d)} <i>${esc(D.gain)}</i>` : met ? `${esc(D.d)} <i>${esc(D.tip)}</i>` : k === 'harbourmaster' ? 'Something has been at the wreck of the Intent. It has moved the anchor.' : k === 'undertow' ? 'There is a clearing in the kelp where nothing grows. It goes round.' : 'Somebody has left a lamp on, on the far side of the Parish.'}</small></div>`; } return h + '</div></div>';
    },
  });
}
