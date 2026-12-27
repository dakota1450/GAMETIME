import { $, esc } from 'slackwater/ui.js';
import { ITEMS } from 'slackwater/items.js';

export function extendHud(UI) {
  const { fresh, frame, vitals } = UI.prototype;
  Object.assign(UI.prototype, {
    fresh() {
      this.messages = []; this.reading = this.readCount = undefined; this.keepClear = []; this.peek = this.spread = this.elapsed = 0; this.infoHeld = false; this.lastSlot = this.g.sel; this.changes = new Map(); this.hudT = 0;
      $('#firsts').replaceChildren(); fresh.call(this);
    },
    strip(html, cls, ms = 4200, key = cls + ':' + html, n = 1) {
      const a = this.messages, old = a.find(m => m.key === key);
      if (old) { old.n += n; old.html = html; if (a.length === 1) old.left = Math.max(old.left, 1.2); return old; }
      const m = { html, cls, key, n, left: ms / 1000, find: cls === 'pickup' || String(key).startsWith('find:') }, i = a.findIndex(q => q.find);
      if (!m.find && i >= 0) a.splice(i, 0, m); else a.push(m);
      if (m.find) { const finds = a.filter(q => q.find); if (finds.length > 4) a.splice(a.indexOf(finds.find(q => q.cls === 'pickup') || finds[0]), 1); } return m;
    },
    toast(id, n, q = 0) { const first = this.messages.find(m => m.key === 'find:' + id); if (first && !q) { first.n += first.counted ? n : n - 1; first.counted = true; return; } this.strip(this.img(id) + `${q ? `<em class="q${q}">${q > 1 ? 'Superb' : 'Fine'}</em> ` : ''}${esc(ITEMS[id].name)}`, 'pickup', 2100, id + ':' + q, n); },
    hint(t, key) { const html = esc(t), old = key && this.messages.find(m => m.key === key); if (old) { if (old.html !== html) { old.html = html; old.left = 1.6 + t.length * 0.04; this.reading = null; } return; } this.strip(html, 'nt', 1600 + t.length * 40, key); },
    banner(a, b, t = 3) { this.strip(`<span><strong>${esc(a)}</strong>${b ? `<small>${esc(b)}</small>` : ''}</span>`, 'notice', t * 1000); },
    readNext(dt) {
      const a = this.messages, box = $('#firsts'), paused = this.mode || this.g.wake.on || this.sp27 || this.g.asleep;
      if (box.hidden !== !!paused) box.hidden = !!paused; if (paused) return;
      if (a[0] && (a[0].left -= dt * Math.min(2, 1 + (a.length - 1) * .15)) <= 0) a.shift();
      const m = a[0]; if (m === this.reading && m?.n === this.readCount) return;
      this.reading = m; this.readCount = m?.n;
      box.innerHTML = m ? `<div class="${m.cls}">${m.html}${m.cls === 'pickup' ? `<b>${m.n}</b>` : m.n > 1 ? `<b>×${m.n}</b>` : ''}</div>` : '';
    },
    vitals() {
      vitals.call(this);
      const g = this.g, p = g.player, r = g.world.rooms.shop, shop = p.x >= r.x0 && p.x < r.x1 + 1 && p.z >= r.z0 && p.z < r.z1 + 1, t = g.target, near = t && Math.hypot(t.x - p.x, t.z - p.z) < 3 ? t : null;
      const show = (el, key, here, value = el?.textContent) => {
        const was = this.changes.get(key);
        if (!was || was.value !== value) this.changes.set(key, { value, until: was ? this.elapsed + 5 : 0 });
        el?.classList.toggle('away', !here && this.changes.get(key).until <= this.elapsed);
      };
      const bench = near?.o?.id === 'bench', here = { page9: near?.id === 'quill', day28: near?.kind === 'day9', pins: bench, jobs9: bench, wants: shop && near?.o?.w, mini: g.voy.aboard, sign: shop, hot: true, packet: near?.kind === 'packet' || near?.o?.id === 'packetoffice', can: !g.world.roofed(Math.floor(p.x), Math.floor(p.z)) || ITEMS[g.held()?.id]?.seed };
      for (const id of ['quest', 'page9', 'day28', 'pins', 'jobs9', 'wants', 'call29', 'mini']) show($('#' + id), id, here[id]);
      for (const k of ['sign', 'hot', 'pick', 'fath', 'can', 'cup', 'tonic', 'packet']) {
        const el = $('#chips .' + k);
        show(el, k, here[k], k === 'cup' ? g.cup?.id || '' : k === 'tonic' ? !!el : el?.textContent);
      }
      if (this.all || here.mini) this.drawMini();
    },
    frame(dt) {
      if (!this.mode) this.elapsed += dt;
      const g = this.g, hud = $('#hud'), all = g.first.on || this.opt.full || this.infoHeld || this.peek > this.elapsed;
      if (this.all !== !!all) { this.all = !!all; hud.classList.toggle('quiet', !all); this.hudT = 0; }
      if (this.lastSlot !== g.sel) { this.lastSlot = g.sel; this.spread = this.elapsed + 2; }
      $('#bar').classList.toggle('fold', !all && this.elapsed >= this.spread);
      frame.call(this, dt); this.readNext(dt);
    },
    // Keep labels above the brass helmet and the brass drawer.
    placeTip() {
      const [w, h] = this.tipSize, { x, y } = this.mouse, right = innerWidth - w - 8, top = y + 20 + h > innerHeight ? Math.max(6, y - h - 12) : y + 20;
      let left = Math.min(x + 18, right);
      if (!this.mode) left = [left, Math.max(8, x - w - 18), right, 8].find(l => !this.keepClear.some(r => l < r.x + r.w && l + w > r.x - r.w && top < r.bottom && top + h > r.top)) ?? left;
      $('#tip').style.transform = `translate(${left}px, ${top}px)`;
    },
    clearY(x, y, w, h) {
      if (y < -h) return y; const start = y;
      for (const r of this.keepClear) if (Math.abs(x - r.x) < r.w + w && y + h > r.top && y - h < r.bottom) y = r.top - h;
      if (y < h) { y = Math.max(h, start); for (const r of [...this.keepClear].reverse()) if (Math.abs(x - r.x) < r.w + w && y + h > r.top && y - h < r.bottom) y = r.bottom + h; }
      return y;
    },
    clearTill(pr) {
      const g = this.g, p = g.player, t = g.shop.till(), W = innerWidth, H = innerHeight, [x, y] = t ? pr(t[0] + .5, .55, t[1] + .5) : [-W, -H], [px, py] = pr(p.x, p.y || 0, p.z), tile = pr(p.x + 1, 0, p.z)[0] - px;
      this.keepClear = [{ x: px, w: tile * .55, top: py - tile * 1.6, bottom: py + tile * .38 }];
      const near = x > -.08 * H && x < W + .08 * H && y > -.12 * H && y < H * 1.12;
      if (near) { this.keepClear.push({ x, w: tile * .75, top: y - tile, bottom: y + tile }); this.keepClear.sort((a, b) => b.top - a.top); }
      if (this.tipS && this.tipSize) this.placeTip();
      const edge = near && x < W * .33 ? 'left' : near && x > W * .67 ? 'right' : '';
      const hud = $('#hud'), middle = near && x > W * .15 && x < W * .85, pos = edge ? edge + (y < H / 2 ? 'Top' : 'Foot') : '';
      if (hud.dataset.till !== pos) hud.dataset.till = pos;
      hud.classList.toggle('low', middle && y < H * .34);
      hud.classList.toggle('high', middle && y > H * .72);
    },
  });
}
