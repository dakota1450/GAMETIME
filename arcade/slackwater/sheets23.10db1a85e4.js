// The apron: a page of the notebook with everything you do with your hands sewn on it, and something to be going on with.
import { ITEMS } from 'slackwater/items.js';
import { TRADES, TRADEK, SEWN } from 'slackwater/notions.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function extendApron(UI) {
  const old = {}; for (const k of ['act', 's_journal', 's_bench']) old[k] = UI.prototype[k];
  Object.assign(UI.prototype, {
    pic23(k) { const T = TRADES[k]; return `<img src="${T.mesh ? this.url(T.pic, { ry: 0.4, rx: 0.4 }, 72) : this.url(ITEMS[T.pic].mesh, this.viewFor(T.pic), 72)}" alt="">`; },
    s_journal() {
      const mine = this.tab === 'making'; if (mine) this.tab = 'goals'; let H = old.s_journal.call(this); if (mine) this.tab = 'making'; H = H.replace(/(<button data-do="page" data-v="people")/, `<button data-do="page" data-v="making" class="${mine ? 'on' : ''}">Making</button>$1`); if (!mine) return H;
      H = H.replace('data-v="goals" class="on"', 'data-v="goals" class=""'); const i = H.indexOf('<div class="page"'); return H.slice(0, i) + `<div class="page pg23" data-keep="making">${this.making23()}</div>`;
    },
    making23() {
      const g = this.g, N = g.notions9(this.th23 || 0, 3), A = g.apron; g.sew9(); const fresh = this.new23 || {}; this.new23 = null;
      let h = `<div class="nt23"><div class="hd23"><h3>Something to be going on with</h3>${N.length ? '<button class="go sm" data-do="more23">Think of something else</button>' : ''}</div><div class="nl23">${N.length ? this.notes23(N) : '<p class="q">Nothing comes to mind. Go and pick something up, and see what it looks like.</p>'}</div></div>`; this.n23 = N;
      return h + `<div class="ap23">${TRADEK.map((k, i) => { const T = TRADES[k], n = T.have(g), gr = A[k] || 0, nx = T.at[gr], lo = gr ? T.at[gr - 1] : 0, w = gr > 2 ? 100 : Math.min(100, n / nx * 100); return `<${T.go && gr ? `button data-do="tr23" data-v="${k}"` : 'div'} class="pt23 g${gr}${fresh[k] ? ' new' : ''}" style="--r:${[-0.9, 0.7, -0.4, 1.1, 0.5, -1.1][i * 5 % 6]}deg;--d:${i * 0.03}s">${this.pic23(k)}<b>${esc(T.n)}</b>${gr ? `<p>${esc(T.say(g))}</p><u><i style="width:${w}%"></i></u><small>${gr > 2 ? esc(T.gain) : `${esc(SEWN[gr])}. ${n} of ${nx}`}</small>` : `<p>${esc(T.start)}</p>`}</${T.go && gr ? 'button' : 'div'}>`; }).join('')}</div><p class="q un23">Tacked on when you start. Sewn on when you are some good, and that is worth a fathom on the chart. In gold thread when there is not much left that you have not made, and that is worth something every day.</p>`;
    },
    sewn23(up) { const N = this.new23 ||= {}; for (const [k, , n] of up) N[k] = n; const top = up.sort((a, b) => b[2] - a[2])[0], T = TRADES[top[0]]; if (up.length > 2) this.strip(`<b>${up.length} patches</b> <span>on your apron. They are in the notebook, under Making.</span>`, 'lv', 5200); else this.strip(`${this.pic23(top[0])} <b>${esc(T.n)}</b> <span>${top[2] > 2 ? esc(T.gain) : top[2] > 1 ? 'Sewn on. A fathom to spend.' : 'A patch, tacked on your apron. It is in the notebook, under Making.'}</span>`, top[2] > 1 ? 'lv' : 'nt', 5200); this.snd.play(top[2] > 2 ? 'orderdone' : top[2] > 1 ? 'fine' : 'stamp', { vol: 0.8 }); this.dirty(); },
// Under your things, at the workbench, where there was nothing but paper.
    s_bench() { const h = old.s_bench.call(this); if (this.btab || this.at?.o?.id !== 'bench') return h; const i = h.indexOf('</div><div class="bench'); if (i < 0) return h; const N = this.g.notions9(this.th23 || 0, 3); if (!N.length || this.g.first?.on) return h; this.n23 = N; return h.slice(0, i) + `<div class="id23"><div class="hd23"><h3>Something to be going on with</h3><button class="lk23" data-do="more23">Something else</button></div>${this.notes23(N)}</div>` + h.slice(i); },
    notes23(N) { return N.map((o, i) => `<button class="n23" data-do="go23" data-v="${i}">${o.id ? ITEMS[o.id].ware ? `<img src="${this.wpic(o.id)}" alt="">` : this.img(o.id) : `<img src="${this.url(ITEMS[o.pic].mesh, this.viewFor(o.pic))}" alt="">`}<span>${esc(o.t)}</span></button>`).join(''); },
    act(d, v, e) {
      const g = this.g, P = (n, o) => this.snd.play(n, o); switch (d) {
        case 'more23': this.th23 = (this.th23 || 0) + 1; P('page', { vol: 0.6 }); return this.render();
        case 'tr23': { const [a, b] = TRADES[v].go; if (a === 'tab') { this.close(true); return this.open(b); } return this.act(a, b); }
        case 'go23': { const o = this.n23?.[+v]; if (!o) return; if (!o.go) { P('paper'); return; } const [a, b] = o.go; if (a === 'lk') return this.lookUp(b); if (a === 'tools25') return this.toolRoll(b); if (a === 'town26') { this.tw = { k: b || null }; P('page', { vol: 0.6 }); return this.open('town26'); } const at = this.near(['bench']); P('paper'); if (!at) return g.hint(a === 'nbox' ? 'Boxes are packed at a workbench. Go and stand at one.' : 'You make up your own things at a workbench. Go and stand at one.', 'go23' + g.time); this.btab = a === 'nbox' ? 'box' : 'own'; if (a === 'nbox') this.box21().o = b; return this.open('bench', at); }
      } return old.act.call(this, d, v, e);
    },
  });
}
