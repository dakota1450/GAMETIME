// A record going round, and a book lying open.
import { ITEMS } from 'slackwater/items.js';
import { NAT } from 'slackwater/natures.js';
import { AURA } from 'slackwater/wares.js';
import { DISC, DISCS, BOOK } from 'slackwater/crafts.js';
import { PAGE } from 'slackwater/craftplay.js';
import { OCC } from 'slackwater/boxes.js';
import { ARMS } from 'slackwater/skills.js';
import { count } from 'slackwater/bag.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function extendBackwall(UI) {
  const old = {}; for (const k of ['act', 'openObj', 'itemTip']) old[k] = UI.prototype[k];
  const best = (bags, id) => { let q = -1; for (const b of bags) for (const s of b) if (s?.id === id) q = Math.max(q, s.q || 0); return q; };
  Object.assign(UI.prototype, {
    openObj(t) {
      if (t.o.id !== 'gramophone') return old.openObj.call(this, t); const g = this.g, s = g.held(), at = { x: t.tx, z: t.tz, o: t.o };
      if (s && ITEMS[s.id].disc) { const { id, q = 0 } = s; if (--s.n <= 0) g.inv[g.sel] = null; this.play22(at, id, q); return; } return this.open('horn22', at);
    },
    play22(at, id, q) { const g = this.g, first = !g.heard?.[ITEMS[id].disc], ok = g.setDisc(at.o, id, q, at.x, at.z), k = ITEMS[id].disc; this.snd.play('ratchet', { vol: 0.5 }); this.snd.play('discover', { vol: 0.35, pitch: 0.8 }); g.fx.ring(at.x + 0.5, at.z + 0.5, DISC[k][4], 2.2, 0.8); if (!ok) this.strip(`<b>${esc(ITEMS[id].name)}</b> <span>It wants to be in the shop, with nothing else playing.</span>`, 'nt', 3400); else this.strip(`${this.img(id)} <b>${esc(ITEMS[id].name)}</b> <span>${esc(AURA[k][2])}</span>`, first ? 'lv' : 'nt', 3600); },
    s_horn22() {
      const g = this.g, o = this.at.o, D = o.disc, k = D && ITEMS[D.id].disc, bags = g.reach(), c = k ? NAT[k].col : '#5a4a58', live = g.disc9?.o === o;
      let h = `<div class="horn22"><div class="lf"><div class="deck22${k && live ? ' on' : ''}" style="--c:${c}"><div class="vin">${k ? `<b>${esc(ITEMS[D.id].name)}</b>` : ''}</div><i></i></div>${k ? `<h2>${esc(ITEMS[D.id].name)}</h2>${D.q ? `<p class="qq22">${['', 'A fine pressing', 'A superb pressing'][D.q]}</p>` : ''}<p class="q">${esc(DISC[k][1])}</p><p class="does22" style="--c:${c}">${live ? esc(AURA[k][2]) : 'Nobody can hear it from here. It wants to be in the shop, and the only one going.'}</p><div class="acts"><button class="go dim" data-do="off22">Take it off</button></div>` : '<h2>Nothing on</h2><p class="q">It turns round all the same, and looks at people.</p><p class="q">A cutting horn makes records. Ivo has the drawing. What is on the record is what the room is like while you are open.</p>'}</div><div class="rt"><h4 class="cap">Records</h4><div class="slv22">`;
      for (const j of DISCS) { const id = 'disc_' + j, n = count(bags, id), got = g.did['m_' + id] || g.finds[id], on = j === k; h += n || on ? `<button class="${on ? 'on' : ''}" ${on ? 'disabled' : `data-do="put22" data-v="${id}"`} data-item="${id}" data-q="${on ? D.q || 0 : Math.max(0, best(bags, id))}" style="--c:${NAT[j].col}">${this.img(id)}<span>${esc(DISC[j][0])}</span>${n > 1 ? `<i>${n}</i>` : ''}</button>` : `<div class="no" style="--c:${NAT[j].col}"><u>${got ? this.img(id) : ''}</u><span>${got ? esc(DISC[j][0]) + '<small>Not to hand</small>' : `Something ${esc(NAT[j].n.toLowerCase())}<small>Not cut yet</small>`}</span></div>`; }
      return h + '</div></div></div>';
    },
    // ---- read ----
    book22(id, first, occ) { this.bk22 = { id, first, occ }; this.snd.play('page'); this.open('book22'); },
    s_book22() {
      const B = this.bk22, [arm, , got] = BOOK[B.id], [txt] = PAGE[B.id], it = ITEMS[B.id], O = B.occ && OCC[B.occ], known = O && this.g.box9.occ[B.occ];
      return `<div class="book22"><div class="pg22"><small>${esc(it.name)}</small><p>${esc(txt)}</p><u>${20 + it.name.length * 7}</u></div><div class="pg22 r"><img src="${this.url(it.mesh, this.viewFor(B.id), 120)}" alt=""><p class="got22">${esc(B.first ? got : 'You have read this one. It has not changed. You may have, a bit.')}</p>${B.first ? `<p class="xp22" style="--c:${ARMS[arm].col}">${esc(ARMS[arm].name)} knows a little more</p>` : ''}${O && !known ? `<p class="occ22"><b>It puts you in mind of a box</b>${esc(O.hint)}</p>` : ''}<button class="go" data-do="close">Shut it</button></div></div>`;
    },
    itemTip(id, q, R) {
      const h = old.itemTip.call(this, id, q, R), it = ITEMS[id]; if (!h || !it) return h; if (it.disc && this.mode !== 'horn22') return h + `<div class="tr18"><b>On a horn player</b>${esc(AURA[it.disc][2])}</div>`; if (it.disc) return h + `<div class="tr18"><b>While it plays</b>${esc(AURA[it.disc][2])}</div>`;
      if (it.read) return h + `<div class="tr18"><b>${this.g.read9?.[id] ? 'You have read it' : 'You have not read it'}</b>${this.g.read9?.[id] ? 'It is all right.' : 'Hold it, and right-click.'}</div>`; if (it.cheese && (q || 0) < 2) return h + '<div class="tr18"><b>In the cellar</b>Better every morning that you leave it there.</div>'; return h;
    },
    act(d, v, e) {
      const g = this.g; switch (d) {
        case 'put22': { const bags = g.reach(), q = best(bags, v); if (q < 0) return this.snd.play('deny'); let done = false; for (const b of bags) for (let i = 0; i < b.length && !done; i++) if (b[i]?.id === v && (b[i].q || 0) === q) { if (--b[i].n <= 0) b[i] = null; done = true; } this.play22(this.at, v, q); return this.render(); }
        case 'off22': g.setDisc(this.at.o, null, 0, this.at.x, this.at.z); this.snd.play('take'); return this.render();
      } return old.act.call(this, d, v, e);
    },
  });
}
