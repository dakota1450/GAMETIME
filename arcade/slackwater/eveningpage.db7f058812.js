import { EVENINGS, DURATION, COURSE, DIG } from 'slackwater/evenings.js';
import { dateOf } from 'slackwater/season.js';
const count = (s, d) => s.score + ' ' + (s.score === 1 ? d.unit === 'flashes' ? 'flash' : d.unit.slice(0, -1) : d.unit);
const $ = s => document.querySelector(s), ink = '#160e1e', gold = '#ffcd72';
export function extendEveningPage(UI) {
  const P = UI.prototype, { fresh, frame, act, key } = P;
  Object.assign(P, {
    fresh() {
      fresh.call(this);
      if (!this.call29) {
        const b = this.call29 = document.createElement('button'); b.id = 'call29'; b.onclick = () => { if (!this.mode) this.visit29(); }; $('#vitals').append(b);
        const l = this.time29 = document.createElement('button'); l.id = 'time29'; l.onclick = () => this.g.eveningLeave(); $('#hud').append(l);
      }
      this.call29.textContent = ''; this.scene29();
    },
    scene29() {
      const s = this.g.night29; document.body.classList.toggle('out29', !!s);
      this.g.view.r.zoom = s ? s.cam.zoom : this.opt.zoom; if (s?.id === 4) this.g.view.roofs.shop = 1;
      if (s) { this.keepClear = []; this.pictures29(s); }
    },
    pictures29(s) {
      for (const id of s.id === 4 ? COURSE : s.id === 12 ? DIG : []) this.itemPic(id);
      if (this.prints.w && this.prints.now.length) this.prints.tick(2);
    },
    visit29() {
      const g = this.g; if (!g.eveningReady()) return;
      if (g.evenings.live.pick == null) return this.open('evening');
      this.close(true); g.eveningReturn(); this.scene29();
    },
    almanac29() {
      const g = this.g, E = g.evenings, s = E.live, d = EVENINGS[s?.id]; let h = '';
      if (s && !E.past[s.id]) h = `<h3>${d.title}</h3><p>${d.note}</p>${g.eveningReady() ? '<button class="go" data-do="visit29">Go along</button>' : ''}`;
      for (const id of Object.keys(E.past).reverse()) h += `<h3>${EVENINGS[id].title} · ${dateOf(E.past[id].day)}</h3><p>${g.eveningStory(id)}</p>`;
      return h ? '<div class="log29">' + h + '</div>' : '';
    },
    key(e) {
      if (this.mode === 'evening' && ['Digit1', 'Digit2', 'KeyF', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
        const a = [...$('#panel').querySelectorAll('button')], i = a.indexOf(document.activeElement);
        if (e.code.startsWith('Arrow')) a[(i + (['ArrowLeft', 'ArrowUp'].includes(e.code) ? a.length - 1 : 1)) % a.length].focus();
        else a[e.code === 'Digit2' ? 1 : e.code === 'Digit1' ? 0 : Math.max(0, i)]?.click();
        e.preventDefault?.(); return true;
      }
      if (!this.mode && this.g.night29) {
        if (['Escape', 'KeyN'].includes(e.code)) { this.g.eveningLeave(); this.scene29(); return true; }
        if (!/^(Key[WASDF]|Arrow\w+|Enter|Space)$/.test(e.code)) return true;
      }
      if (!this.mode && e.code === 'KeyN' && this.g.eveningReady()) { this.visit29(); return true; } return key.call(this, e);
    },
    act(k, v, e) {
      if (k === 'visit29') return this.visit29();
      if (k === 'pick29' && this.g.eveningStart(+v)) { this.close(true); return this.scene29(); }
      return act.call(this, k, v, e);
    },
    frame(dt) {
      const g = this.g, s = g.night29, el = this.call29;
      if (s !== this.out29) { this.out29 = s; this.scene29(); }
      if (s) {
        const d = EVENINGS[s.id], left = Math.ceil(DURATION - s.t), line = s.t % 45 < 4 && s.t >= 45 ? d.beats[Math.floor(s.t / 45)] : s.until > s.t ? s.say : s.t > 6 && s.t < 10 ? d.beats[0] : d.how;
        if (s.line?.text !== line) s.line = { text: line, instant: line === d.how };
        const label = d.title + '   ·   ' + left + ' s   ·   ' + count(s, d) + '   ·   Leave (Esc)';
        if (this.time29.textContent !== label) this.time29.textContent = label;
        this.time29.style.setProperty('--left', left / DURATION * 100 + '%');
      }
      frame.call(this, dt); const l = g.evenings.live, call = !s && !this.mode && g.eveningReady() ? EVENINGS[l.id].title + (l.pick == null ? ' · Go along' : ' · Return') + ' (N)' : '';
      if (el && el.textContent !== call) el.textContent = call;
    },
    eveningArt(c, pr, u) {
      const g = this.g, s = g.night29, p = g.player;
      const picture = (x, y, id, size = 1) => {
        const k = size * u;
        if (s.id !== 4 || this.itemPic(id)) return this.bubble(c, x, y, id, k, 1, 1);
        // Supper can beat the printer.
        c.save(); c.translate(x, y - 14 * k); c.scale(k, k); this.scrap(c, 0, 0, 36, 32, id.length);
        c.fillStyle = '#c87834'; c.strokeStyle = ink; c.lineWidth = 2;
        if (id === 'coldtea') {
          c.fillRect(-3, -12, 6, 9); c.fillRect(-7, -6, 14, 18); c.strokeRect(-7, -6, 14, 18); c.fillStyle = '#fff0cd'; c.fillRect(-5, 0, 10, 6);
        } else {
          c.beginPath(); c.ellipse(0, 1, 13, id === 'pie' ? 6 : 9, 0, 0, 7); c.fill(); c.stroke();
          c.fillStyle = id === 'pie' ? '#466181' : '#ffe0a6'; for (const a of [-6, 0, 6]) c.fillRect(a - 1.5, id === 'pie' ? -9 : -5, 3, 7);
        }
        c.restore();
      };
      const near = g.eveningTarget({ keys: true });
      const disc = (x, y, i) => {
        c.fillStyle = s.pick ? ['#ff764e', '#6cdfc7', '#f8c856', '#d19ae4'][i] : gold;
        c.strokeStyle = ink; c.lineWidth = 3 * u; c.beginPath(); c.arc(x, y, 16 * u, 0, 7); c.fill(); c.stroke();
        c.fillStyle = ink; c.font = 'bold ' + 19 * u + 'px Fell';
        if (s.pick) c.fillText('ABCD'[i], x, y + 1);
        else for (let j = 0; j <= i; j++) { c.beginPath(); c.arc(x + (i ? 6 * u * Math.cos(j * 6.28 / (i + 1)) : 0), y + (i ? 6 * u * Math.sin(j * 6.28 / (i + 1)) : 0), 2.6 * u, 0, 7); c.fill(); }
      };
      for (const q of s.spots) {
        const { i, kind } = q, [x, y] = pr(q.x, 0, q.z), hot = g.target === q;
        if (hot) { c.lineWidth = 2 * u; c.strokeStyle = gold; c.beginPath(); c.ellipse(x, y, 26 * u, 12 * u, 0, 0, 7); c.stroke(); }
        const tag = (t, a = 0.95) => q === near && this.ultra(c, t, x, pr(q.x, a, q.z)[1], 15 * u, gold);
        if (kind === 'guest' && s.want[i] >= 0) picture(x, pr(q.x, 1.65, q.z)[1], COURSE[s.want[i]]);
        if (kind === 'counter') tag('Supper', 1.48);
        if (kind === 'oil') { this.pie(c, x, pr(q.x, 1.5, q.z)[1], 10 * u, s.oil[i] / 100, gold); tag('Oil', 2); }
        if (kind === 'tray') disc(x, pr(q.x, 1.5, q.z)[1], i);
        if (kind === 'fit') {
          const h = pr(q.x, 1.35, q.z)[1]; this.scrap(c, x, h, 40 * u, 39 * u, 5); disc(x, h, s.ticket[0]);
          tag('Wanted', 2.8); for (let j = 0; j < s.ticket.length; j++) { c.fillStyle = ink; c.fillRect(x + (j - s.ticket.length / 2) * 10 * u, y - 13 * u, 7 * u, 4 * u); }
        }
        if (kind === 'dig' && s.bed[i]) {
          if (s.dug.includes(i) || s.peek > s.t) picture(x, y, s.bed[i]);
          else tag('Dig', 0.6);
        }
        if (kind === 'bell') tag('Air', 1.5);
        if (kind === 'stall' && s.hand) tag('Sell', 1.6);
        if (kind === 'wick' && s.wicks[i] <= s.t) tag('Light', 2.6);
      }
      const [x, y] = pr(p.x, 1.95, p.z);
      if (s.hand != null) { if (s.id === 8) disc(x, y, s.hand); else picture(x, y, s.hand, 0.86); }
      if (s.id === 12) this.airArt(c, pr, u);
      if (!this.keys) this.cursor(c, u);
    },
    s_evening() {
      const g = this.g, s = g.evenings.live, d = EVENINGS[s.id], done = g.evenings.past[s.id];
      if (!done) this.pictures29(s);
      const h = `<header><h2>${d.title}</h2><span>${done ? count(s, d) : 'One evening · 2¼ minutes'}</span></header>`;
      if (done) return h + `<p>${g.eveningStory(s.id)}</p><button class="go" data-do="close">Back to town</button>`;
      return h + `<p>${d.start}</p><p><b>${d.ask}</b></p>${d.choices.map((t, i) => `<button class="go" data-do="pick29" data-v="${i}">${t}</button>`).join('')}<button class="go dim" data-do="close">Not now</button>`;
    },
  });
}
