import { $, esc } from 'slackwater/ui.js';

export function extendEndingPage(UI) {
  const { act, wakeOn, frame, key, fresh } = UI.prototype;
  Object.assign(UI.prototype, {
    fresh() { this.wet9 = false; document.body.classList.remove('below9'); fresh.call(this); },
    s_ending() {
      return `<div class="leaf end"><h2>It opens inwards</h2><p>On the other side there is a shop. It has your shelves in it, and your till, and a bell on the door. The tide is standing outside with its hat in its hands. It has come a very long way, every day, and it would like to buy something.</p><small>On the back of the sign, in several hands</small><div class="names9" data-keep="names" tabindex="0">${this.g.last9.lines.map(([n, t]) => `<div><b>${esc(n)}</b> ${esc(t)}</div>`).join('')}</div><p>You are asked if you are open.</p><button class="go" data-do="ended">Turn the sign</button></div>`;
    },
    act(k, ...a) {
      const g = this.g;
      if (k === 'inward') { if (!g.inward()) g.hint('Read that one at home, with both hands free.'); return; }
      if (k === 'ended') { this.close(true); g.turnSign(); return; }
      return act.call(this, k, ...a);
    },
    key(e) {
      if (this.mode === 'journal' && this.g.receipt9 && !this.g.last9 && e.code === 'KeyR') { this.act('inward'); return true; }
      if (this.mode === 'ending' && ['ArrowDown', 'ArrowUp'].includes(e.code)) { $('.names9').scrollTop += e.code === 'ArrowDown' ? 65 : -65; return true; }
      if (this.g.last9 && !this.mode && !['KeyF', 'Enter', 'Escape', 'Space', 'KeyJ', 'KeyP'].includes(e.code)) return true;
      return key.call(this, e);
    },
    wakeOn() {
      wakeOn.call(this); if (!this.g.wake.sky) return;
      const el = $('#wake small'); el.textContent = 'Skip   ·   Esc or Start'; el.className = 'skip9'; el.onclick = () => this.g.wake.under();
    },
    frame(dt) {
      const e = this.g.last9, wet = !!e && !e.door && !e.sky;
      if (wet !== this.wet9) { this.wet9 = wet; document.body.classList.toggle('below9', wet); if (wet) { this.near9(1.65); this.g.view.roofs.shop = 1; } }
      frame.call(this, dt);
    },
  });
}
