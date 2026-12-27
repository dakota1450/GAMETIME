// The sheets for the year: what the animals have eaten, what is in the cask, and what the season is good for.
import { ITEMS, OBJ, MACH, CROPS } from 'slackwater/items.js';
import { caskText, AGED, FEED } from 'slackwater/yield.js';
import { SEASONS, S as season, seasonOf, dateOf, likesText, suits, LIKES } from 'slackwater/season.js';
import { SPEED } from 'slackwater/works.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], num = n => NUM[n] || n, QN = ['', 'Fine', 'Superb'];
export function extendYear(UI) {
  const old = { passiveText: UI.prototype.passiveText, s_machine: UI.prototype.s_machine, packGrid: UI.prototype.packGrid, act: UI.prototype.act, itemTip: UI.prototype.itemTip };
  Object.assign(UI.prototype, {
    passiveText(o, k) {
      const g = this.g, f = o.feed || 0, c = o.ck, days = Math.ceil(f / SPEED[0]);
      if (k === 'hens' || k === 'goat') return `${f > 0 ? `${k === 'hens' ? 'They have' : 'She has'} food for about ${num(days)} day${days > 1 ? 's' : ''}.` : k === 'hens' ? 'They are looking at you. There is nothing in the trough.' : 'She is eating the fence. There is nothing else.'}</p><div class="feedbar">${Array.from({ length: 7 }, (_, i) => `<i class="${i < Math.ceil(f) ? 'on' : ''}"></i>`).join('')}</div><p class="q">Click anything green or grainy in your pack to tip it in. ${k === 'hens' ? 'They help themselves to barley from a chest close by.' : 'She helps herself to barley from a chest close by.'}`;
      if (k === 'ice') return { still: 'It cannot fill fast enough. Take some out.', glare: 'It is keeping what it has, and not much more.' }[season(g.day).id] || 'Dripping, slowly, the right way up.';
      if (k === 'warm') return `Beds within ${num(2 + (o.lv || 0))} steps of it think that it is whatever season they like best.`; if (k === 'power') return `Everything within three steps works ${['a quarter', 'two fifths', 'three fifths', 'nearly twice as'][o.lv || 0]} faster. The moon does the rest.`;
      if (k === 'cask') return `${c ? `<span class="inck">${this.img(c.id)}<b>${c.n}</b><span>${c.q ? QN[c.q] + ' ' : ''}${esc(ITEMS[c.id].name)}</span></span></p><p>` : ''}${caskText(o)}${c ? '</p><p><button class="go sm" data-do="uncask">Draw it off</button>' : '</p><p class="q">Click something in your pack that would be better for a wait: ' + AGED.filter(id => g.finds[id]).slice(0, 6).map(id => this.img(id)).join('') || '...'}`;
      return old.passiveText.call(this, o, k);
    },
    // In these three sheets a click on your pack puts the thing where it is wanted.
    s_machine() {
      const o = this.at.o, k = MACH[o.id].passive; if (!['hens', 'goat', 'cask'].includes(k)) return old.s_machine.call(this); const g = this.g;
      this.packGrid = (q = {}) => old.packGrid.call(this, { ...q, click: (s, right, shift, R) => { if (k === 'cask' ? !g.fillCask(o, R.key) : !g.feedBeast(o, s)) this.snd.play('deny', { vol: 0.5 }); else if (k !== 'cask') this.snd.play(k === 'hens' ? 'cluck' : 'bleat', { vol: 0.7 }); } }); try { return old.s_machine.call(this); } finally { delete this.packGrid; }
    },
    itemTip(id, q, R) {
      let h = old.itemTip.call(this, id, q, R); const it = ITEMS[id], g = this.g, c = it.seed || it.crop; if (c && LIKES[c]) { const k = suits(c, g.day); h += `<div class="q">${esc(likesText(c))}${it.seed ? k > 0 ? ' <span class="up">Good time to plant.</span>' : k < 0 ? ' <span class="dn">It will sulk if you plant it now.</span>' : '' : ''}</div>`; } if (AGED.includes(id) && g.plans.has('caskrack')) h += '<div class="q">Gets better in a cask.</div>'; if (FEED[id] && [...g.world.objs.values()].some(o => o.id === 'henboat' || o.id === 'goatpen')) h += '<div class="q">Something at home would eat this.</div>'; return h;
    },
    act(what, v, e) {
      const g = this.g, at = this.at; if (what === 'uncask') { if (!g.emptyCask(at.o)) return this.snd.play('deny'); this.snd.play('collect'); this.dirty(); return this.render(); } return old.act.call(this, what, v, e);
    },
  });
}
