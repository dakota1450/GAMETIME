// Small kindnesses: the view out of your helmet, a finger that points, a list on the wall, and somewhere to look things up.
import { ITEMS, OBJ, MACH, RECIPES, TAGS, iconOf, nameOf } from 'slackwater/items.js';
import { count, add } from 'slackwater/bag.js';
import { DARK } from 'slackwater/wake.js';
import { clamp, lerp } from 'slackwater/math.js';
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), INK = '#160e1e', MAXPIN = 3;
const ease = q => q < 0.5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2;
// Bolts all the way round, and one that somebody has had a crowbar to.
const RIM = () => { let s = ''; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, x = Math.cos(a) * 121, y = Math.sin(a) * 121; s += `<circle cx="${x}" cy="${y}" r="6.4" fill="#160e1e"/><circle cx="${x}" cy="${y}" r="4.6" fill="${i === 11 ? '#6a4a2c' : '#d99a3c'}"/>${i === 11 ? '' : `<path d="M${x - 2.4} ${y - 1.6}l2.2-1.4" stroke="#ffe6a8" stroke-width="1.4"/>`}`; } return `<svg viewBox="-150 -150 300 300" aria-hidden="true"><path fill-rule="evenodd" fill="#07040b" d="M-900-900H900V900H-900Z M-100 0a100 100 0 1 0 200 0a100 100 0 1 0-200 0Z"/><circle r="121" fill="none" stroke="#160e1e" stroke-width="46"/><circle r="121" fill="none" stroke="#a8641f" stroke-width="38"/><circle r="129" fill="none" stroke="#7a4218" stroke-width="16"/><circle r="107" fill="none" stroke="#e8b04c" stroke-width="5"/><circle r="101" fill="none" stroke="#160e1e" stroke-width="5"/>${s}<path d="M52-88L74-104M58-80L70-88" stroke="#ffe6a8" stroke-width="2.6"/><path d="M-70-52Q-52-74-24-80" stroke="#f4fbf0" stroke-opacity=".5" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M-78-34q3-6 5-9" stroke="#f4fbf0" stroke-opacity=".5" stroke-width="7" fill="none" stroke-linecap="round"/></svg>`; };

export function extendFirst(UI) {
  const old = {}; for (const k of ['act', 'frame', 'render', 'recHTML', 'benchHTML', 's_machine', 's_pack', 's_menu', 'itemTip', 'drawOver', 'vitals', 'fresh', 'open']) old[k] = UI.prototype[k];
  Object.assign(UI.prototype, {
    // ---- waking up ----
    wakeOn() { let el = $('#wake'); if (!el) { el = document.createElement('div'); el.id = 'wake'; document.body.append(el); } el.innerHTML = `<div class="helm9">${RIM()}</div><div class="lid a"></div><div class="lid b"></div><p class="dk"></p><p class="up9"></p><small>Esc or Start to skip</small>`; el.className = 'on'; this.wk = { line: -2, up: '' }; document.body.classList.add('waking'); this.near9(1.6); },
    near9(k) { const r = this.g.view?.r; if (r) r.zoom = this.opt.zoom * k; },
    wakeOff() { const el = $('#wake'); document.body.classList.remove('waking'); this.near9(1); if (this.mode === 'tale') this.close(true); if (el) { el.className = ''; el.innerHTML = ''; } this.wk = null; },
    wakeFrame() {
      const w = this.g.wake, el = $('#wake'), K = this.wk; if (!K || !el) return; if (!w.on) return this.wakeOff(); el.dataset.st = w.st;
      if (K.line !== w.line) { K.line = w.line; const p = el.querySelector('.dk'); p.textContent = DARK[w.line] || ''; p.classList.remove('in'); void p.offsetWidth; p.classList.add('in'); }
      const t = w.t, S = el.style; if (w.st === 'glass') { // open, shut, open; and then somebody lets go of the camera
        const lid = t < 0.5 ? 0.3 * ease(t / 0.5) : t < 0.8 ? 0.3 * (1 - ease((t - 0.5) / 0.3)) : t < 1.9 ? ease(clamp((t - 0.95) / 0.9)) : t < 4.3 ? 1 : t < 4.42 ? 1 - (t - 4.3) / 0.12 : clamp((t - 4.42) / 0.22), out = clamp((t - 4.42) / 2.4); if (out > 0 && !K.back) { K.back = 1; this.near9(1); this.stage?.snap(); } S.setProperty('--lid', lid.toFixed(3)); S.setProperty('--r', lerp(0.92, 7.5, out ** 2.4).toFixed(3)); S.setProperty('--sw', (Math.sin(t * 0.9) * 0.9).toFixed(2)); }
      const up = w.st === 'lie' ? (this.g.ui.keys && document.body.classList.contains('pad') ? ['Push the stick', 'Again', 'Once more'] : ['Any direction, to get up', 'Again', 'Once more'])[w.tries] || '' : ''; if (K.up !== up) { K.up = up; const p = el.querySelector('.up9'); p.textContent = up; p.classList.remove('in'); void p.offsetWidth; if (up) p.classList.add('in'); }
    },
    frame(dt) { old.frame.call(this, dt); if (this.wk) this.wakeFrame(); },
    // ---- a finger, for the first few days, and never again ----
    drawOver(dt) { if (this.g.wake.on && !this.mode) return; old.drawOver.call(this, dt); if (!this.g.first.on) { this.way = null; return; } if (this.mode || this.g.wake.on) return; this.wayArt(dt); },
    wayArt(dt) {
      const g = this.g, p = g.player, c = this.over, W = innerWidth, H = innerHeight, u = H / 720; if (g.voy.away || g.voy.aboard || p.lens || p.scope || p.fish || g.shop.hag || g.play.busy() || g.first.tour) return; if ((this.wayT = (this.wayT || 0) - dt) <= 0) { this.wayT = 0.4; const P = g.first.step?.way?.(g) || null; if ((P && P.join()) !== (this.way && this.way.join())) this.wayK = 0; this.way = P; } const P = this.way; if (!P) return; const d = Math.hypot(P[0] - p.x, P[1] - p.z); this.wayK = clamp((this.wayK || 0) + (d < 1.7 ? -dt * 5 : dt * 2)); if (this.wayK <= 0) return;
      const [x, y] = g.view.r.project(g.view.scene, P[0], 1.15, P[1]), m = 74 * u, off = x < m || y < m * 1.3 || x > W - m || y > H - m * 1.5, b = Math.abs(Math.sin(g.time * 3.4)) * 7 * u; c.save(); c.globalAlpha = this.wayK; if (off) { const X = W / 2, Y = H / 2, dx = x - X, dy = y - Y, k = Math.min((W / 2 - m) / Math.abs(dx || 1), (H / 2 - m * 1.35) / Math.abs(dy || 1)); c.translate(X + dx * k, Y + dy * k); c.rotate(Math.atan2(dy, dx) - Math.PI / 2); c.translate(0, -b * 0.7); } else c.translate(x, y - 16 * u - b);
      c.scale(u, u); c.beginPath(); c.moveTo(0, 15); c.lineTo(13, -1); c.lineTo(5, -1); c.lineTo(5.6, -14); c.lineTo(-5.6, -14.6); c.lineTo(-5, -1); c.lineTo(-13, -1); c.closePath(); c.lineWidth = 7; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); c.fillStyle = '#ffc85a'; c.fill(); c.fillStyle = '#fff0c4'; c.fillRect(-3.4, -12.4, 2.4, 9.6); c.restore();
    },
    // ---- looking things up ----
    open(m, at) { this.find9 = ''; return old.open.call(this, m, at); },
    finder(n) { return n < 10 ? '' : `<div class="find9"><input id="find9" type="text" placeholder="Look for something" aria-label="Look for something" autocomplete="off" spellcheck="false" value="${esc(this.find9 || '')}"><button data-do="can9" class="${this.can9 ? 'on' : ''}">Ready now</button><small>Right-click to pin one up.</small></div>`; },
    benchHTML() { const h = old.benchHTML.call(this), n = h.split('data-rec=').length; return h.replace('<div class="recs" data-keep="recs">', this.finder(n) + '<div class="recs" data-keep="recs">'); },
    s_machine() { const h = old.s_machine.call(this), n = h.split('data-rec=').length, i = h.indexOf('<div class="recs"'); return i < 0 ? h : h.slice(0, i) + this.finder(n) + h.slice(i); },
    recHTML(list, bags, o) { const P = this.g.pins || []; return old.recHTML.call(this, list, bags, o).replace(/class="rec([^"]*)" data-rec="(\d+)"/g, (_, c, i) => `class="rec${c}${P.includes(+i) ? ' pin9' : ''}" data-alt="pin9" data-rec="${i}"`); },
    render() { const a = document.activeElement, keep = a?.id === 'find9' ? [a.selectionStart, a.selectionEnd] : null, r = this.safe9(() => old.render.call(this)), f = $('#find9'); if (f) { this.sieve(); if (keep) { f.focus(); f.setSelectionRange(...keep); } } return r; },
    // Should a page ever fail to print, it is put away again and the shop carries on.
    safe9(f) { try { return f(); } catch (e) { console.error(e); if (this.mode && !['night', 'morning', 'ending'].includes(this.mode)) { this.close(true); this.g.hint('That page is stuck together. Try it again in a minute.', 'stuck9'); } } },
    // Its name, what it is good for, or anything that goes into it.
    sieve() {
      const q = (this.find9 || '').trim().toLowerCase(), can = this.can9, R = $('#panel .recs'); if (!R) return; const words = this.words9 ||= new Map(); let any = 0; for (const el of R.querySelectorAll('.rec')) { const r = RECIPES[+el.dataset.rec]; let w = words.get(r.i); if (!w) { const it = ITEMS[r.out]; words.set(r.i, w = [it.name, ...it.tags.map(t => TAGS[t] || t), ...Object.keys(r.in).map(nameOf)].join(' ').toLowerCase()); } const no = (q && !w.includes(q)) || (can && !el.classList.contains('can')) || (!q && !this.lock9 && el.classList.contains('lock')); el.classList.toggle('gone', !!no); if (!no) any++; }
      for (const h of R.querySelectorAll('h4')) { let n = h.nextElementSibling, some = false; while (n && n.tagName !== 'H4') { if (n.classList.contains('rec') && !n.classList.contains('gone')) { some = true; break; } n = n.nextElementSibling; } h.classList.toggle('gone', !some); } R.classList.toggle('none9', !any);
    },
    // ---- pinned up ----
    fresh() { old.fresh.call(this); this.g.pins ||= []; this.pin9 = null; this.way = null; if (!this.wired13) { this.wired13 = 1; const p = document.createElement('div'); p.id = 'pins'; $('#side').append(p); $('#panel').addEventListener('input', e => { if (e.target.id === 'find9') { this.find9 = e.target.value; this.sieve(); } }); } },
    vitals() {
      old.vitals.call(this); const g = this.g, P = g.pins, el = $('#pins'); if (!P || !el) return; if (!P.length) { if (this.pin9 !== '') { this.pin9 = ''; el.innerHTML = ''; } return; } if (g.time - (this.pinT ?? -9) < 0.45 && this.pinN === P.length) return; this.pinT = g.time; this.pinN = P.length; const bags = g.reach(); let h = '';
      for (const i of P) { const r = RECIPES[i]; if (!r) continue; const need = r.at === 'bench' || r.at === 'stove' ? g.need(r) : r.in, L = Object.entries(need).map(([k, n]) => [k, n, count(bags, k)]), ok = L.every(l => l[2] >= l[1]); h += `<div class="${ok ? 'ok' : ''}"><b>${this.img(r.out)}${esc(ITEMS[r.out].name)}</b><p>${ok ? `<i>Ready. ${r.at === 'bench' ? 'At the workbench.' : `${esc(OBJ[r.at]?.name || 'Machine')}.`}</i>` : L.map(([k, n, c]) => `<span class="${c >= n ? 'y' : ''}">${this.img(iconOf(k))}${Math.min(c, n)}/${n}</span>`).join('')}</p></div>`; }
      if (h !== this.pin9) { const was = this.pin9; this.pin9 = h; el.innerHTML = h; if (was && h.split('class="ok"').length > was.split('class="ok"').length) this.snd.play('goal', { vol: 0.35 }); }
    },
    // ---- where did I put it ----
    itemTip(id, q, R) { const h = old.itemTip.call(this, id, q, R), g = this.g, it = ITEMS[id]; if (!it || !g.world) return h; let on = 0, by = 0, out = 0; for (const s of g.inv) if (s?.id === id) on += s.n; for (const o of g.world.objs.values()) { if (Array.isArray(o.s)) { for (const s of o.s) if (s?.id === id) by += s.n; } if (Array.isArray(o.w)) for (const s of o.w) if (s?.id === id) out += s.n; } if (!by && !out) return h; const L = [on && `${on} on you`, by && `${by} put by`, out && `${out} on the shelves`].filter(Boolean); return h + `<div class="q wh9">${L.join(', ')}.</div>`; },
    chests9() { const g = this.g, p = g.player, x = Math.floor(p.x), z = Math.floor(p.z); if (!g.world.lot(x, z) && !g.world.roofed(x, z)) return []; const L = []; for (const [i, o] of g.world.objs) if (Array.isArray(o.s) && !OBJ[o.id].dray && !MACH[o.id] && o.id !== 'outbox' && g.world.lot(i % 128, Math.floor(i / 128))) L.push(o); return L; },
    s_pack() { const h = old.s_pack.call(this); return this.chests9().length ? h.replace('<button data-do="tidy">Tidy up</button>', '<button data-do="tidy">Tidy up</button><button data-do="away9">Put it all away</button>') : h; },
    away9() { // to wherever there is some already; whatever has no place yet stays with you
      const g = this.g, C = this.chests9(), to = new Set(); let n = 0; g.inv.forEach((s, i) => { if (!s || i < 10) return; for (const o of C) { if (!o.s.some(q => q?.id === s.id) || !g.works.takes(o, s.id)) continue; const left = add(o.s, s.id, s.n, s.q || 0); if (left < s.n) { n += s.n - left; to.add(o); s.n = left; } if (!s.n) { g.inv[i] = null; break; } } }); return [n, to.size];
    },
    act(what, v, e) {
      const g = this.g, P = (n, o) => this.snd.play(n, o); switch (what) {
        case 'can9': this.can9 = !this.can9; P('click', { vol: 0.7 }); return this.render();
        case 'pin9': { const i = +v, k = g.pins.indexOf(i); if (k >= 0) g.pins.splice(k, 1); else { if (g.pins.length >= MAXPIN) g.pins.shift(); g.pins.push(i); } this.pinT = -9; P(k >= 0 ? 'take' : 'stamp', { vol: 0.5 }); g.count('pinned'); return this.render(); }
        case 'away9': { const [n, c] = this.away9(); if (!n) { P('deny'); g.hint('Nothing in here has a place of its own yet. Put one of each in a chest, and the rest will know where to go.', 'away'); return this.render(); } P('shelve'); this.note(`${n} thing${n > 1 ? 's' : ''} put away, in ${c === 1 ? 'one chest' : c + ' chests'}.`); this.dirty(); return this.render(); }
        case 'craft': case 'queue': { const i = +v, id = RECIPES[i].out, had = () => (g.did['b_' + id] || 0) + (g.did['m_' + id] || 0) + (this.at?.o?.q?.length || 0), was = had(), r = old.act.call(this, what, v, e), k = g.pins.indexOf(i); if (k >= 0 && had() > was) { g.pins.splice(k, 1); this.pinT = -9; } return r; }
      } return old.act.call(this, what, v, e);
    },
  });
}
