import { extendHud } from 'slackwater/hud.js';
import { extendShopTalk } from 'slackwater/shoptalk.js';
import { extendEveningPage } from 'slackwater/eveningpage.js';
// Everything printed over the picture: the tide ribbon, the purse, the hotbar, bubbles, the haggle, the sale being counted out.
// The sheets of paper themselves are in sheets.js, the skill chart in chart.js.
import { ITEMS, OBJ, MACH } from 'slackwater/items.js';
import { FLOORS, WALLS, MW, MH, SHORE, F, END, ISLE_Z } from 'slackwater/defs.js';
import { HOUSES, PLACES, DOOR, tideOf } from 'slackwater/world.js';
import { clock, AIR } from 'slackwater/game.js';
import { EFFECT } from 'slackwater/leaf.js';
import { label, reachOf } from 'slackwater/act.js';
import { FOLK } from 'slackwater/folk.js';
import { Builder } from 'slackwater/mesh.js';
import { M, hex, clamp, lerp, damp, hash, TAU } from 'slackwater/math.js';
import { drawPet } from 'slackwater/stage.js';
import { extendSheets } from 'slackwater/sheets.js';
import { extendChart } from 'slackwater/chart.js';
import { extendMore, wireMore } from 'slackwater/sheets2.js';
import { extendBrew, wireBrew } from 'slackwater/sheets3.js';
import { extendYear } from 'slackwater/sheets4.js';
import { extendFest } from 'slackwater/sheets5.js';
import { extendLives } from 'slackwater/sheets6.js';
import { extendTrade } from 'slackwater/sheets7.js';
import { extendEver } from 'slackwater/sheets8.js';
import { extendInventing } from 'slackwater/sheets9.js';
import { extendDeep } from 'slackwater/sheets10.js';
import { extendVoyage } from 'slackwater/sheets11.js';
import { extendFreight } from 'slackwater/sheets12.js';
import { extendFirst } from 'slackwater/sheets13.js';
import { extendSeeds } from 'slackwater/sheets14.js';
import { extendOwn } from 'slackwater/sheets15.js';
import { extendAsks } from 'slackwater/sheets16.js';
import { extendLook } from 'slackwater/sheets17.js';
import { extendKeep } from 'slackwater/sheets18.js';
import { extendJudge } from 'slackwater/sheets19.js';
import { extendDaysPage } from 'slackwater/sheets28.js';
import { extendEndingPage } from 'slackwater/endingpage.js';
import { extendSomebody } from 'slackwater/sheets20.js';
import { extendBoxPage } from 'slackwater/sheets21.js';
import { extendBackwall } from 'slackwater/sheets22.js';
import { extendApron } from 'slackwater/sheets23.js';
import { extendGreatPage } from 'slackwater/sheets24.js';
import { extendRoll } from 'slackwater/sheets25.js';
import { extendTown26 } from 'slackwater/sheets26.js';
import { GREAT, WORKS } from 'slackwater/greatworks.js';
import { viewFor } from 'slackwater/prints.js';
import { Slips } from 'slackwater/slips.js';

export const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const money = n => Math.round(n).toLocaleString('en-GB');
const INK = '#160e1e', PAPER = '#f1e4c6', RED = '#c2352b', OCHRE = '#e39a2a';
import { S as season } from 'slackwater/season.js';
import { extendOpeningPage } from 'slackwater/sheets27.js';
const WX = { clear: 'Clear', grey: 'Grey', rain: 'Rain', fog: 'Fog', storm: 'Storm', snow: 'Snow' };
const backOut = t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);

export class UI {
  constructor(game, sound, opt) {
    this.g = game; game.ui = this; this.snd = sound; this.opt = opt; this.prints = game.view.r.prints; this.pics = this.prints.pics; this.urls = this.prints.urls; this.mode = null; this.carry = null; this.refs = []; this.mouse = { x: innerWidth / 2, y: innerHeight / 2 }; this.pan = [0, 0]; this.mz = 7; this.over = new Slips($('#over')); this.mini = $('#mini').getContext('2d'); this.tideC = $('#tide').getContext('2d'); this.shown = null; this.sales = []; this.coins = []; this.lead = 0; this.tab = 'goals'; this.need = true; this.ground = null; this.groundT = -9;
    addEventListener('mousemove', e => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.tipAt(e.target); if (this.mode === 'map' && e.buttons & 1) { this.pan[0] -= e.movementX / this.mz; this.pan[1] -= e.movementY / this.mz; } });
    for (const el of [$('#veil'), $('#bar')]) { el.addEventListener('mousedown', e => this.press(e)); el.addEventListener('contextmenu', e => e.preventDefault()); }
    $('#veil').addEventListener('mousedown', e => { if (e.target.id === 'veil' && !this.carry && this.canShut()) this.close(); });
    $('#panel').addEventListener('mousedown', e => { this.pressed = !!e.target.closest('[data-do]'); }); for (const k of ['mouseup', 'blur']) addEventListener(k, () => { this.pressed = false; }); // nothing is redrawn under a finger
    $('#panel').addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) this.act(b.dataset.do, b.dataset.v, e); }); $('#panel').addEventListener('contextmenu', e => { const b = e.target.closest('[data-alt]'); if (b) this.act(b.dataset.alt, b.dataset.v, e); });
    $('#panel').addEventListener('input', e => { const k = e.target.dataset.opt; if (k) { this.opt[k] = +e.target.value; this.applyOpt(); } const n = e.target.dataset.name; if (n !== undefined && this.g.pets[n]) this.g.pets[n].name = e.target.value.slice(0, 14) || '?'; if (e.target.dataset.n9 !== undefined) this.g.voy.rename(e.target.value.slice(0, 24) || 'Nameless'); });
    wireMore(this); wireBrew(this); $('#veil').addEventListener('wheel', e => { if (this.mode === 'map') this.mz = clamp(this.mz * (e.deltaY > 0 ? 0.87 : 1.15), 3, 14); }, { passive: true });
  }
  applyOpt() { this.snd.setVol(this.opt.sfx, this.opt.music); this.g.view.r.zoom = this.opt.zoom; this.g.pace = this.opt.pace || 1; document.documentElement.style.setProperty('--tx', this.opt.text || 1); if (this.stage) this.stage.shakeK = this.opt.shake; try { localStorage.setItem('slackwater.opt', JSON.stringify(this.opt)); } catch { } }
  fresh() { this.shown = this.g.coin; this.lead = 0; this.sales.length = this.coins.length = 0; this.questStr = null; this.ground = null; this.mode = null; this.hold = 0; this.carry = null; document.body.classList.remove('open', 'solid'); this.dirty(); this.applyOpt(); }

  // ---- pictures ----
  // Every icon is the real model, printed small.
  viewFor(id) { return viewFor(id); }
  pic(mesh, view, size) { return this.prints.pic(mesh, view, size); }
  itemPic(id) { return this.pic(ITEMS[id].mesh, this.viewFor(id)); }
  url(mesh, view, size) { return this.prints.url(mesh, view, size); }
  img(id, cls = '') { const it = ITEMS[id]; return `<img${cls ? ` class="${cls}"` : ''} src="${this.url(it.mesh, this.viewFor(id))}" alt="${esc(it.name)}" draggable="false">`; }
  coinImg() { return `<img class="ci" src="${this.url('i_coin', { ry: 0.3, rx: 0.2 })}" alt="coin" draggable="false">`; }
  // A head and shoulders, cut from the same model that walks about outside.
  face(id, L) {
    const key = 'face_' + id; if (!this.g.view.r.meshes[key]) { const r = this.g.view.r, b = new Builder(); const put = (n, y, tint, cut) => { const s = r.meshes[n]?.src; if (!s) return; const t = tint == null ? [1, 1, 1] : typeof tint === 'number' ? hex(tint) : tint, q = { v: s.v.slice(), n: s.n, c: s.c.slice(), e: s.e, kd: s.kd, i: [] }; for (let i = 0; i < q.c.length; i += 4) for (let k = 0; k < 3; k++) q.c[i + k] *= t[k]; for (let i = 0; i < s.i.length; i += 3) { if (cut && [0, 1, 2].some(k => s.v[s.i[i + k] * 3 + 1] < cut)) continue; q.i.push(s.i[i], s.i[i + 1], s.i[i + 2]); } b.at(0, y, 0, m => m.append(q)); };
      // only the shoulders: throw away everything below the chest
      const low = 0.3; put(L.dress ? 'f_dress' : 'f_coat', 0, L.coat, low); if (L.over) put(L.over, 0, L.oc, low); if (L.scarf) put('w_scarf', 0, L.scarf, low); put('f_head', 0.61, L.skin); if (L.hair && L.hat !== 'c_hood' && L.hat !== 'c_veil') put(L.hair, 0.61, L.hc); if (L.beard) put(L.beard, 0.61, L.hc || 0x9a96a4); if (L.hat) put(L.hat, 0.61, L.tc); if (L.over2) put(L.over2, 0.61); if (L.specs) put('c_specs', 0.61);
      // keep only the vertices in use, so the picture is framed on the bust and not on the boots
      const used = [...new Set(b.i)], at = new Map(used.map((v, i) => [v, i])), c = new Builder(); for (const u of used) { c.v.push(...b.v.slice(u * 3, u * 3 + 3)); c.n.push(...b.n.slice(u * 3, u * 3 + 3)); c.c.push(...b.c.slice(u * 4, u * 4 + 4)); c.e.push(...b.e.slice(u * 2, u * 2 + 2)); c.kd.push(b.kd[u]); } c.i = b.i.map(v => at.get(v)); r.addMesh(key, c); }
    return `<img class="face" src="${this.url(key, { ry: 0.38, rx: 0.08 }, 64)}" alt="" draggable="false">`;
  }

  // The animals sit for theirs: whatever the stage would draw, gathered into one model.
  beast(k) {
    const key = 'beast_' + k, r = this.g.view.r; if (!r.meshes[key]) {
      const b = new Builder(), sitter = { meshes: r.meshes, blob() { }, draw(m, M4) { const s = r.meshes[m]?.src; if (!s) return; const v = [], n = []; for (let i = 0; i < s.v.length; i += 3) { v.push(...M.point(M4, s.v[i], s.v[i + 1], s.v[i + 2])); n.push(...M.dir(M4, s.n[i], s.n[i + 1], s.n[i + 2])); } b.append({ v, n, c: s.c, e: s.e, kd: s.kd, i: s.i }); } };
      drawPet({ k, x: 0, z: 0, a: 0, ph: 0, v: 0, love: 3 }, sitter, 0.4, null, null); r.addMesh(key, b);
    }
    return `<img class="face" src="${this.url(key, { ry: 0.62, rx: 0.26 }, 64)}" alt="" draggable="false">`;
  }

  // ---- messages ----
  dirty() { this.need = true; }
  level(name, l) { this.strip(`${esc(name)} <b>${l}</b> <span>A fathom to spend. Press T.</span>`, 'lv', 5200); }
  first(id) { this.snd.play('first', { vol: 0.5 }); const it = ITEMS[id]; this.strip(`${this.img(id)}<span><i>New</i> ${esc(it.name)}<small>${esc(it.desc)}</small></span>`, 'new', 4000, 'find:' + id); }
  note(t) { this.strip(esc(t), 'nt', 6000); }
  toastCoin(n) { const old = this.messages.find(m => m.key === 'takings'), sum = n + (old?.sum || 0), html = `${this.coinImg()} <b>${money(sum)}</b> <span>taken at the shop</span>`; if (old) { old.html = html; old.sum = sum; this.reading = null; } else this.strip(html, 'nt', 2600, 'takings').sum = sum; }
  goalDone(G) { const el = $('#quest'); el.classList.add('done'); setTimeout(() => { el.classList.remove('done'); this.questStr = null; }, 620); if (G.coin) this.fly(G.coin, innerWidth - 150, 260); }
  saveSoon() { setTimeout(() => this.onSave?.(), 300); }
  // A sale is counted out over the till, thing by thing, and then the coins go home.
  sale(s) { if (s.clerk && this.sales.length > 1) return; this.lead += s.take; this.sales.push({ ...s, t: 0, flown: 0 }); if (this.sales.length > 3) this.sales.splice(0, this.sales.length - 3); }
  fly(n, x, y, held) { const k = Math.min(held ? 6 : 14, 2 + Math.floor(Math.sqrt(n) / 1.6)); for (let i = 0; i < k; i++) this.coins.push({ x, y, x0: x, y0: y, vx: (Math.random() - 0.5) * (held ? 155 : 380), vy: -160 - Math.random() * (held ? 90 : 240), t: -i * 0.035, held, v: n / k }); if (!held) this.lead += n; }

  // ---- opening and shutting ----
  isOpen() { return !!this.mode; }
  paused() { return !!this.mode; }
  covers() { return this.mode === 'chart' && this.chT > 0.3; } // the chart is spread over the whole of it
  canShut() { return !['night', 'ending'].includes(this.mode) && !(this.mode === 'tale' && this.at?.phase !== 'end') && !(this.mode === 'fest' && (this.g.fest.w?.over || this.g.fest.w?.show !== undefined)); }
  open(m, at) {
    if (this.mode === 'night' && m !== 'morning') return; const was = this.mode; this.mode = m; this.at = at; this.openT = 0; if (was !== m) this.sub = null; document.body.classList.add('open'); document.body.classList.toggle('solid', ['menu', 'night', 'morning', 'ending'].includes(m)); if (m === 'map') { const p = this.g.player; this.pan = [p.x, p.z]; } const P = $('#panel'); P.className = 'p-' + m; this.snd.play('open', { vol: 0.55 }); P.style.animation = 'none'; void P.offsetWidth; P.style.animation = ''; if (m === 'chart') this.chartOpen(); this.render();
  }
  close(quiet) {
    if (!this.mode) return; if (this.carry) { this.stow(this.carry); this.carry = null; } const was = this.mode; this.mode = null; this.at = null; this.sub = null; document.body.classList.remove('open', 'solid'); $('#panel').className = ''; $('#tip').style.display = $('#carry').style.display = 'none'; if (!quiet) this.snd.play('close', { vol: 0.5 }); this.dirty(); $('#c').focus({ preventScroll: true }); if (was === 'morning') this.begun?.();
  }
  toggle(m) { if (this.mode === m) this.close(); else { if (this.mode && !this.canShut()) return; if (this.mode) this.close(true); this.open(m); } }
  stow(s) { const n = this.g.give(s.id, s.n, s.q || 0, 'quiet'); return n; }
  openObj(t) {
    const o = t.o, d = OBJ[o.id], at = { x: t.tx, z: t.tz, o }, g = this.g; if (o.id === 'till') { this.ttab = 'takings'; this.open('till', at); } else if (d.bed) this.open('bed', at); else if (d.slots) this.open('shelf', at); else if (d.store) this.open('chest', at); else if (d.station) this.open('bench', at); else if (MACH[o.id]) this.open('machine', at);
    else { const it = ITEMS[o.id]; g.hint(o.id === 'penny' ? 'Penny looks at the door. Then at you. Then at the till.' : it ? it.desc : d.name, 'look' + o.id); }
  }
  talk(who) { this.line = this.g.talk(who); this.typed = 0; this.snd.play('paper', { vol: 0.4 }); this.open('talk', { who }); }
  house(H) {
    const g = this.g, f = H.who && g.town.list.find(p => p.id === H.who); if (H.who) { if (f && !f.inn && Math.hypot(f.x - f.door[0], f.z - f.door[1]) > 1.6 && !(g.hour > 20)) { if (Math.hypot(f.x - g.player.x, f.z - g.player.z) < 40) { g.hint(`${FOLK[H.who].name} has put a card in the window: "Back in a minute. Come in." ${g.lives.doing(H.who)}.`, 'card'); } } return this.talk(H.who); }
    if (g.stage < H.shut) return g.hint(['Nobody. Somebody has written "SOON" in the dust, from the inside.', 'The nets are still hung up to dry. They are quite dry.'][H.shut % 2], 'shut' + H.id); g.hint(['Somebody waves from an upstairs window. They have washing-up on.', 'You can hear a piano. It stops when you knock, and then starts again, quieter.', 'A very small person tells you that nobody is in.', 'It smells of toast. That is new.'][(g.day + H.shut) % 4], 'home' + H.id);
  }
  use(what) { const g = this.g; if (what === 'board') this.open('board'); else if (what === 'door') { if (g.stage >= 5) g.inward(); else { g.hint(g.stage >= 3 ? 'It is locked. Your key is almost too hot to hold. Not yet.' : 'It is a door, standing up, at the bottom of the sea. It is locked. Your key is warm.', 'door'); this.snd.play('drownedbell', { vol: 0.4 }); g.fx.ring(64.5, 181.8, 0x8af0e0, 2.4, 0.7); } } }
  found(f) { this.open('found', f); }
  letter(L) { this.open('letter', L); this.snd.play('paper'); }
  rescued(lost) { this.open('rescued', lost); }
  night(L) { this.close(true); this.led = { ...L, t: 0, step: 0, shown: 0 }; this.open('night'); }
  morning(notes) { this.shown = this.g.coin; this.lead = 0; this.mode = null; this.open('morning', notes); }

  // ---- slots ----
  slot(arr, key, o = {}) { const i = this.refs.push({ arr, key, ...o }) - 1, s = arr[key]; return `<div class="slot${s ? '' : ' empty'}${o.sel ? ' sel' : ''}${o.big ? ' big' : ''}" data-r="${i}">${o.n !== undefined ? `<u>${o.n}</u>` : ''}${s ? this.img(s.id) + (s.q ? `<s class="q${s.q}"></s>` : '') + (s.n > 1 ? `<i>${s.n}</i>` : '') : ''}</div>`; }
  packGrid(o = {}) { const inv = this.g.inv; let h = '<div class="grid hot">'; for (let i = 0; i < 10; i++) h += this.slot(inv, i, { sel: i === this.g.sel, n: (i + 1) % 10, pack: 1, ...o }); h += '</div><div class="grid">'; for (let i = 10; i < inv.length; i++) h += this.slot(inv, i, { pack: 1, ...o }); return h + '</div>'; }
  press(e) {
    const b = e.target.closest('[data-b]'); if (b) { e.preventDefault(); if (!this.mode) this.g.select(+b.dataset.b); return; }
    const el = e.target.closest('.slot[data-r]'); if (!el || !this.mode) return; e.preventDefault(); const R = this.refs[+el.dataset.r]; if (!R) return; const right = e.button === 2, s = R.arr[R.key], c = this.carry, P = (n, o) => this.snd.play(n, { vol: 0.6, ...o });
    if (R.click) { if (s || R.blank) { R.click(s, right, e.shiftKey, R); this.render(); } return; }
    if (R.take) { if (!s) return; const got = s.n; if (this.g.give(s.id, s.n, s.q || 0, 'quiet') >= got) R.arr[R.key] = null; P('take'); R.after?.(); return this.render(); }
    const same = c && s && s.id === c.id && (s.q || 0) === (c.q || 0);
    if (!c) { if (!s) return; if (e.shiftKey && R.pack) { const inv = this.g.inv, lo = R.key < 10 ? 10 : 0, hi = R.key < 10 ? inv.length : 10; for (let i = lo; i < hi; i++) if (!inv[i]) { inv[i] = s; R.arr[R.key] = null; break; } } else if (right && s.n > 1) { const h = Math.ceil(s.n / 2); s.n -= h; this.carry = { ...s, n: h }; } else { this.carry = s; R.arr[R.key] = null; } P('take'); }
    else { const cap = ITEMS[c.id].stack; if (same) { const k = Math.min(right ? 1 : c.n, cap - s.n); s.n += k; c.n -= k; } else if (!s) { const k = right ? 1 : c.n; R.arr[R.key] = { ...c, n: k }; c.n -= k; } else if (!right) { R.arr[R.key] = c; this.carry = s; } if (this.carry && this.carry.n <= 0) this.carry = null; P('shelve', { vol: 0.35 }); }
    this.render();
  }

  // ---- what the pointer is over ----
  tipAt(t) {
    const tip = $('#tip'); let h = ''; if (this.mode || t.closest?.('#bar')) { const el = t.closest?.('[data-r],[data-rec],[data-item],[data-tip],[data-b]'); if (el && !this.carry) { if (el.dataset.r !== undefined) { const R = this.refs[+el.dataset.r], s = R?.arr[R.key]; if (s) h = this.itemTip(s.id, s.q, R); } else if (el.dataset.b !== undefined) { const s = this.g.inv[+el.dataset.b]; if (s) h = this.itemTip(s.id, s.q); } else if (el.dataset.rec !== undefined) h = this.recTip(+el.dataset.rec); else if (el.dataset.item) h = this.itemTip(el.dataset.item, 0); else h = el.dataset.tip; } }
    if (h !== this.tipS) { this.tipS = h; tip.innerHTML = h; tip.style.display = h ? 'block' : 'none'; } if (h) { this.tipSize = [tip.offsetWidth, tip.offsetHeight]; this.placeTip(); }
    if (this.carry) { const c = $('#carry'); c.style.display = 'block'; c.style.transform = `translate(${this.mouse.x - 26}px, ${this.mouse.y - 26}px)`; }
  }

  // ---- every frame ----
  frame(dt) {
    const g = this.g; if (!g.world) return; this.openT = (this.openT || 0) + dt; if (this.need && !this.pressed) { this.need = false; this.hotbar(); if (this.mode && !['night', 'chart', 'map', 'morning'].includes(this.mode)) this.render(); }
    this.hudT = (this.hudT || 0) - dt; if (this.hudT <= 0) { this.hudT = 0.12; this.vitals(); }
    // the purse counts up as the coins land
    const want = g.coin - this.lead; if (this.shown === null) this.shown = want; if (Math.abs(this.shown - want) > 0.5) { const was = Math.round(this.shown); this.shown = damp(this.shown, want, 9, dt); if (Math.abs(this.shown - want) < 0.6) this.shown = want; const now = Math.round(this.shown); if (now !== was) $('#purse b').textContent = money(now); } else if (this.purseN !== want) { this.purseN = want; this.shown = want; $('#purse b').textContent = money(want); }
    if (this.mode === 'talk' && !this.sub) this.typeOn(dt); if (this.mode === 'night') this.nightTick(dt); if (this.mode === 'tale') this.taleTick(dt); if (this.mode === 'chart') this.chartFrame(dt); if (this.mode === 'map') this.bigMap(); this.over.begin(); this.drawOver(dt); this.over.end();
  }
  hotbar() { const g = this.g; let h = ''; for (let i = 0; i < 10; i++) { const s = g.inv[i]; h += `<div class="slot${s ? '' : ' empty'}${i === g.sel ? ' sel' : ''}" data-b="${i}"><u>${(i + 1) % 10}</u>${s ? this.img(s.id) + (s.q ? `<s class="q${s.q}"></s>` : '') + (s.n > 1 ? `<i>${s.n}</i>` : '') : ''}</div>`; } $('#bar').innerHTML = h; }
  vitals() {
    const g = this.g, S = g.shop, set = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; return true; } }; this.ribbon(); set($('#when'), `<b>${clock(g.hour)}</b> Day ${g.day}, ${season(g.day).name} <i>${WX[g.weather]}${tideOf(g.day).spring ? ', spring tide' : ''}</i>`); if (!$('#purse img').src) $('#purse img').src = this.url('i_coin', { ry: 0.3, rx: 0.2 });
    const run = S.streakT > 0 && S.streak > 1; set($('#purse span'), run ? `${S.streak} in a row` : ''); const line = S.cust.filter(c => c.st === 'pay' || c.st === 'queue'), inn = S.cust.filter(c => c.in).length, chips = []; chips.push(`<div class="chip sign${S.open ? ' on' : ''}"><b>${S.open ? 'Open' : 'Shut'}</b>${S.open ? (inn ? `${inn} in the shop${line.length ? `, ${line.length} at the till` : ''}` : g.hour < 8 ? 'Quiet before eight' : g.weather === 'storm' ? 'Few out in the storm' : 'nobody in') : 'Your shop'}</div>`);
    if (S.open && line.length && !S.clerk()) { const w = Math.min(...line.map(c => c.pat)); if (w < 0.45) chips.push(`<div class="chip hot">Somebody is tired of waiting</div>`); } if (g.customs?.picks) chips.push(`<div class="chip pick"><b>H</b>A custom to choose</div>`); if (g.sp) chips.push(`<div class="chip fath"><b>T</b>${g.sp} fathom${g.sp > 1 ? 's' : ''} to sail</div>`); const h = g.held(), it = h && ITEMS[h.id], garden = g.world.lot(Math.floor(g.player.x), Math.floor(g.player.z)); if (g.water && (garden || it?.seed)) chips.push(`<div class="chip can"><b>${g.water}</b>${g.waterKind === 'brine' ? 'sea water' : 'sweet water'} in the can</div>`); if (g.cup?.t > 0) chips.push(`<div class="chip cup">${this.img(g.cup.id)}<b>${Math.ceil(g.cup.t)}</b>${EFFECT(g.cup.a)}</div>`); if (g.packet.here()) chips.push('<div class="chip packet">Packet at the pier until 7pm</div>'); if (g.boost > 0) chips.push(`<div class="chip tonic"><b>${Math.ceil(g.boost)}</b>Tonic</div>`); set($('#chips'), chips.join(''));
    const G = g.goalNow(), q = $('#quest'); let s = ''; if (G) { const c = Math.min(G.n, G.c(g) || 0); s = `<b>${esc(G.t)}</b>${G.n > 1 ? ` <em>${c}/${G.n}</em>` : ''}<span>${esc(g.goalD(G))}</span>`; } if (this.questStr !== s && !q.classList.contains('done')) { this.questStr = s; q.innerHTML = s; q.style.display = s ? '' : 'none'; q.classList.remove('in'); void q.offsetWidth; q.classList.add('in'); }
    const n = S.news; { const tl = this.tradeLine(); set($('#wants'), (n ? `<i>Wanted today</i> ${esc(n.name)}` : '') + (tl ? `<br>${tl}` : '')); }
  }
  // The day as a strip of water: how high the sea will be at every hour, and the small brass head that is you, being carried along it.
  ribbon() {
    const c = this.tideC, W = 220, H = 66, g = this.g, x0 = 9, x1 = W - 9, yT = 13, yB = 52, X = h => x0 + (h - 6) / 20 * (x1 - x0), Y = l => lerp(yB - 3, yT + 5, clamp((l - 0.12) / 0.7)), key = g.day + ',' + g.slack() + ',' + g.cal9.on + ',' + g.cal9.low; if (this.ribK !== key) {
      this.ribK = key; const k = this.rib = document.createElement('canvas'); k.width = W; k.height = H; const b = k.getContext('2d'); b.fillStyle = INK; b.beginPath(); for (let i = 0; i <= 44; i++) { const u = i / 44; b.lineTo(2 + u * (W - 4), 5 + Math.sin(i * 2.1) * 1.4); } for (let i = 44; i >= 0; i--) { const u = i / 44; b.lineTo(2 + u * (W - 4), H - 6 + Math.sin(i * 1.7) * 1.4); } b.fill(); b.fillStyle = PAPER; b.fillRect(x0 - 3, yT - 4, x1 - x0 + 6, yB - yT + 8);
      // sky: engraved finer toward night
      b.fillStyle = '#d9c597'; for (let x = x0 - 3; x < x1 + 3; x++) { const h = 6 + (x - x0) / (x1 - x0) * 20, n = clamp((h - 17.5) / 4), m = clamp((7 - h) / 1.2) * 0.4; for (let y = yT - 4; y < yB + 4; y++) if ((x + y * 2) % 5 < (n + m) * 4) { b.fillStyle = n > 0.5 ? '#5d5470' : '#c9b083'; b.fillRect(x, y, 1, 1); } }
      const lv = h => g.tideNow(h); for (let x = x0 - 3; x < x1 + 3; x++) { const h = 6 + (x - x0) / (x1 - x0) * 20, y = Math.round(Y(lv(Math.max(0, h)))); for (let j = y; j < yB + 4; j++) { b.fillStyle = j <= y + 1 ? '#f4f8ec' : (j - y + (x >> 3)) % 4 === 0 ? '#5fb0b4' : '#1d4f74'; b.fillRect(x, j, 1, 1); } b.fillStyle = INK; b.fillRect(x, y - 1, 1, 1); }
      b.fillStyle = INK; for (let h = 6; h <= 26; h += 2) b.fillRect(Math.round(X(h)), yB + 2, 1, h % 6 === 0 ? 4 : 2);
    }
    c.clearRect(0, 0, W, H); c.drawImage(this.rib, 0, 0); const h = clamp(g.hour, 6, 26), x = Math.round(X(h)), y = Math.round(Y(g.tide)); c.fillStyle = RED; c.fillRect(x, yT - 4, 1, yB - yT + 8); const bob = Math.round(Math.sin(g.time * 2) * 0.8); c.fillStyle = INK; disc(c, x, y - 4 + bob, 7); c.fillStyle = OCHRE; disc(c, x, y - 4 + bob, 6); c.fillStyle = '#ffd98a'; disc(c, x - 2, y - 6 + bob, 2); c.fillStyle = INK; disc(c, x, y - 4 + bob, 3); c.fillStyle = '#5fb0b4'; disc(c, x, y - 4 + bob, 2); c.fillStyle = '#fff'; c.fillRect(x - 1, y - 6 + bob, 1, 1);
  }

  // ---- maps ----
  // One pixel a tile. The sea floor stays blank until you have stood on it.
  survey() {
    const g = this.g, w = g.world, away = g.voy.away, Z0 = away ? ISLE_Z : 0, Z1 = away ? MH : END; if (this.wasAway !== g.voy.key) { this.wasAway = g.voy.key; this.groundT = -9; this.gim?.data.fill(0); } if (this.ground && g.time - this.groundT < 1.5) return this.ground; this.groundT = g.time; const cv = this.ground ||= Object.assign(document.createElement('canvas'), { width: MW, height: MH }), c = cv.getContext('2d'), im = this.gim ||= c.createImageData(MW, MH), D = im.data, C = this.mcol ||= { f: FLOORS.map(f => f && f.col.map(hex)), w: WALLS.map(f => f && f.col.map(hex)) };
    for (let z = Z0; z < Z1; z++) for (let x = 0; x < MW; x++) { const i = z * MW + x, o = i * 4, wl = w.walls[i], f = w.floors[i]; let q = wl ? C.w[wl][0] : C.f[f]?.[(hash(x, z) > 0.75 ? 2 : 1)] || [0, 0, 0]; let k = 1; if (z >= SHORE && !wl) { if (f !== F.deck) { const dep = g.tide - w.bed[i]; if (dep > 0) { const u = clamp(dep * 1.7 + 0.35); q = [lerp(q[0], 0.09, u), lerp(q[1], 0.3, u), lerp(q[2], 0.44, u)]; if ((z + (x >> 2)) % 5 === 0) k = 1.35; } } if (!w.seen[i]) { q = (x + z * 2) % 7 < 1 ? [0.62, 0.52, 0.4] : [0.85, 0.77, 0.6]; k = 1; } } else if (z >= SHORE && !w.seen[i]) q = [0.85, 0.77, 0.6]; D[o] = q[0] * k * 285; D[o + 1] = q[1] * k * 285; D[o + 2] = q[2] * k * 285; D[o + 3] = 255; }
    const px = (x, z, r, gg, b) => { if (x < 0 || z < 0 || x >= MW || z >= MH) return; const o = (z * MW + x) * 4; D[o] = r; D[o + 1] = gg; D[o + 2] = b; }; for (const H of HOUSES) { const q = hex(H.roof ?? 0xcfc8d8).map(v => v * 300); for (let z = H.z; z < H.z + H.d; z++) for (let x = H.x; x < H.x + H.w; x++) px(x, z, x === H.x || z === H.z + H.d - 1 ? 30 : q[0], x === H.x || z === H.z + H.d - 1 ? 20 : q[1], x === H.x || z === H.z + H.d - 1 ? 40 : q[2]); }
    for (const [i, o] of w.objs) if (OBJ[o.id]?.tree) { const x = i % MW, z = Math.floor(i / MW); px(x, z, 40, 66, 58); px(x, z - 1, 70, 104, 76); } c.putImageData(im, 0, 0); return cv;
  }
  drawMap(c, W, H, x, z, s) { c.fillStyle = '#cdb88c'; c.fillRect(0, 0, W, H); c.imageSmoothingEnabled = false; c.drawImage(this.survey(), Math.round(W / 2 - x * s), Math.round(H / 2 - z * s), MW * s, MH * s); }
  drawMini() { const c = this.mini, S = 168, p = this.g.player, s = 3, at = (x, z) => [S / 2 + (x - p.x) * s, S / 2 + (z - p.z) * s]; if (!this.rim) { this.rim = new Path2D(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, q = S / 2 - 4 + Math.sin(i * 5.1) * 1.6; this.rim.lineTo(S / 2 + cos(a) * q, S / 2 + Math.sin(a) * q); } } c.clearRect(0, 0, S, S); c.save(); c.clip(this.rim); this.drawMap(c, S, S, p.x, p.z, s); const dot = (x, z, r, f) => { const [X, Y] = at(x, z); c.fillStyle = INK; c.beginPath(); c.arc(X, Y, r + 1.6, 0, 7); c.fill(); c.fillStyle = f; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); }; for (const f of this.g.town.list) if (!f.inn) dot(f.x, f.z, 2, '#f0a8b0'); dot(DOOR.x + 0.5, DOOR.z, 3, this.g.shop.open ? '#ffd24a' : '#c2352b'); if (this.g.voy.away && !this.g.voy.below && !this.g.voy.aboard) dot(this.g.voy.boat.x, this.g.voy.boat.z, 3.4, '#ffc85a'); c.restore(); c.save(); c.translate(S / 2, S / 2); c.rotate(-p.a); c.fillStyle = INK; c.beginPath(); c.moveTo(0, 9); c.lineTo(6.5, -6.5); c.lineTo(-6.5, -6.5); c.fill(); c.fillStyle = '#fff6dd'; c.beginPath(); c.moveTo(0, 5.6); c.lineTo(3.6, -4.4); c.lineTo(-3.6, -4.4); c.fill(); c.restore(); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(this.rim); c.lineWidth = 2.5; c.strokeStyle = PAPER; c.stroke(this.rim); }
  bigMap() {
    const cv = $('#bigmap'); if (!cv) return; const w = cv.clientWidth, h = cv.clientHeight, g = this.g; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const c = cv.getContext('2d'), s = this.mz, top = g.voy.away ? ISLE_Z : 0, bottom = g.voy.away ? MH : END, dx = Math.min(w / s, MW) / 2, dz = Math.min(h / s, bottom - top) / 2; this.pan[0] = clamp(this.pan[0], dx, MW - dx); this.pan[1] = clamp(this.pan[1], top + dz, bottom - dz); this.drawMap(c, w, h, this.pan[0], this.pan[1], s); const at = (x, z) => [w / 2 + (x - this.pan[0]) * s, h / 2 + (z - this.pan[1]) * s]; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const text = (t, x, z, size, f, font = 'Fell') => { const [X, Y] = at(x, z); c.font = `${size}px ${font}`; c.lineWidth = size * 0.28; c.strokeStyle = 'rgba(22,14,30,.92)'; c.strokeText(t, X, Y); c.fillStyle = f; c.fillText(t, X, Y); }; const k = clamp(s / 7, 0.8, 1.6), done = []; if (g.voy.away) { const b = g.voy.boat; if (!g.voy.below) text(g.voy.S.name, b.x, b.z - 2, 15 * k, '#ffc85a'); text(g.voy.title(), 76, g.voy.below ? 274 : 228, 24 * k, '#ffe6ac', 'Pirata'); } const put = (t, x, z, size, f, alt) => { c.font = `${size}px Fell`; const w = c.measureText(t).width / 2 + 4; for (const zz of [z, alt, z + 2.2, alt - 2.2]) { const [X, Y] = at(x, zz); if (done.some(q => Math.abs(q[0] - X) < q[2] + w && Math.abs(q[1] - Y) < size * 1.05)) continue; done.push([X, Y, w]); text(t, x, zz, size, f); return; } }; put('Your shop', DOOR.x + 0.5, DOOR.z + 2.4, 18 * k, '#ffc85a', DOOR.z + 2.4); if (!g.voy.away) { put('Path up', 46, 27, 13 * k, '#ffda88', 24); if (g.packet.here()) put('Packet', 31, 75, 15 * k, '#ffda88', 72); } for (const H of HOUSES) if (H.who) put(H.name, H.x + H.w / 2, H.z + H.d + 1.3, 14 * k, '#fff0cc', H.z - 1.4); if (!g.voy.away) for (const w of WORKS) { const st = g.work9(w); if (st) put(st > 2 && w === 'whale' ? g.gw.whale.name : GREAT[w].n, GREAT[w].x, GREAT[w].z + 2.4, 15 * k, st > 2 ? '#ffd24a' : '#f2b48a', GREAT[w].z - 2.6); } for (const P of PLACES) text(g.places[P.id] ? P.name : '?', P.x, P.z, (g.places[P.id] ? 19 : 22) * k, g.places[P.id] ? '#ffe6ac' : 'rgba(255,240,204,.75)', 'Pirata');
    for (const f of g.town.list) if (!f.inn) { const [X, Y] = at(f.x, f.z); c.fillStyle = INK; c.beginPath(); c.arc(X, Y, 5, 0, 7); c.fill(); c.fillStyle = '#f0a8b0'; c.beginPath(); c.arc(X, Y, 3.2, 0, 7); c.fill(); if (s > 8.5) put(FOLK[f.id].name.split(' ')[0], f.x, f.z - 1.4, 12 * k, '#f8c8cc', f.z + 1.4); } const p = g.player, [X, Y] = at(p.x, p.z), a = 1 + 0.12 * Math.sin(performance.now() / 180); c.save(); c.translate(X, Y); c.rotate(-p.a); c.scale(a, a); c.fillStyle = INK; c.beginPath(); c.moveTo(0, 15); c.lineTo(11, -11); c.lineTo(-11, -11); c.fill(); c.fillStyle = '#ff6a4a'; c.beginPath(); c.moveTo(0, 9.5); c.lineTo(6.4, -7.6); c.lineTo(-6.4, -7.6); c.fill(); c.restore();
  }

  // ---- over the picture ----
  drawOver(dt) {
    const c = this.over, g = this.g, d = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight, sc = g.view.scene, pr = (x, y, z) => g.view.r.project(sc, x, y, z), u = H / 720; c.size(W, H, d); c.setTransform(d, 0, 0, d, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.imageSmoothingEnabled = false; const open = !!this.mode, S = g.shop, p = g.player, seen = (x, y) => x > -80 && y > -80 && x < W + 80 && y < H + 80;
    if (g.night29) return !open && this.eveningArt(c, pr, u);
    if (!open) this.clearTill(pr);
    if (!open || this.mode === 'found') { // what people are thinking
      for (const k of S.cust) if (this.shopTalk(c, k, pr, u, seen)) continue; else if (k.em && S.hag?.c !== k) { const [x, y] = pr(k.x, k.k === 'tall' ? 2.5 : 1.42 * (k.L.size || 1), k.z); if (seen(x, y)) this.bubble(c, x + (k.paid != null ? 34 * u : 0), y, k.em.icon, u * (k.paid != null ? 0.58 : 0.84), clamp((g.time - k.em.t0) / 0.2), clamp(k.em.t / 0.18)); } else if ((k.st === 'pay' || k.st === 'queue') && k.pat < 0.6 && S.hag?.c !== k) { const [x, y] = pr(k.x, 1.4, k.z); this.pie(c, x, y, 8 * u, k.pat, k.pat < 0.3 ? RED : OCHRE); }
      const w = S.waiting(); if (w && !S.hag && !w.em) { const [x, y] = pr(w.x, w.k === 'tall' ? 2.6 : 1.5 * (w.L.size || 1), w.z); if (seen(x, y)) { const b = Math.sin(g.time * 5) * 2 * u; this.tag(c, x + 22 * u, y - 12 * u + b, money(S.sum(w)), u * 0.85); } }
    }
    for (const t of g.fx.texts) { const q = t.t / t.life, [x, y] = pr(t.x, t.y, t.z), k = t.t < 0.09 ? 1.7 - t.t / 0.09 * 0.7 : 1, a = q > 0.7 ? (1 - q) / 0.3 : 1; c.globalAlpha = Math.max(0, a) * (open ? 0.4 : 1); this.ultra(c, t.str, x, open ? y : this.clearY(x, y, t.str.length * t.size * u * .5, t.size * u), t.size * u * 1.15 * k, t.c); } c.globalAlpha = 1;
    if (!open) { this.livesArt(c, pr, u, W, H); g.play.art(c, pr, u, W, H, this); g.fest.art(c, pr, u, W, H, this); } if (S.hag) this.haggleArt(c, pr, u, dt); this.saleArt(c, pr, u, dt); this.coinArt(c, u, dt);
    if (!open) {
      if (g.voy.aboard) g.voy.art(c, pr, u, W, H, this); if (!g.last9 && (g.under > 0.05 || g.air < g.airMax() - 0.5)) this.airArt(c, pr, u); if (p.fish) this.fishArt(c, pr, u); if (!g.last9 && g.under > 0.5) g.deep.art(c, pr, u, this, W, H); if (p.hold || p.lift) { const o = p.hold || p.lift, [x, y] = pr(o.x ?? o.t.x, 0.7, o.z ?? o.t.z); if (!p.lift || o.q > 0.16) this.pie(c, x, y, 13 * u, clamp(p.hold ? o.q : o.q), p.lift ? '#ffb24a' : PAPER); }
      if (!g.last9 && !p.fish && !S.hag && !S.pr && !g.play.busy() && !this.sales.some(s => s.t < 1.1 && !s.clerk)) this.labelArt(c, pr, u);
      if (p.lens) g.snap.art(c, pr, u, W, H, this); else this.handsArt(c, pr, u, W, H); if (!this.keys && !p.scope && !p.lens) this.cursor(c, u);
    }
  }
  ultra(c, s, x, y, size, col) { c.font = `${Math.round(size)}px Ultra`; c.lineWidth = Math.max(3, size * 0.3); c.strokeStyle = INK; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); }
  fell(c, s, x, y, size, col, font = 'Fell') { c.font = `${Math.round(size)}px ${font}`; c.lineWidth = Math.max(3, size * 0.3); c.strokeStyle = INK; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); }
  pie(c, x, y, r, v, col) { c.fillStyle = INK; c.beginPath(); c.arc(x, y, r + 3, 0, 7); c.fill(); c.fillStyle = 'rgba(241,228,198,.25)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(v)); c.fill(); }
  // A scrap of paper with something on it.
  scrap(c, x, y, w, h, seed = 1, tail = true, fill = PAPER) { c.beginPath(); const n = 7, P = []; for (let i = 0; i <= n; i++) P.push([x - w / 2 + w * i / n, y - h / 2 + (hash(i, seed) - 0.5) * 3]); for (let i = 1; i <= 3; i++) P.push([x + w / 2 + (hash(i, seed, 2) - 0.5) * 3, y - h / 2 + h * i / 3]); for (let i = n; i >= 0; i--) { P.push([x - w / 2 + w * i / n, y + h / 2 + (hash(i, seed, 3) - 0.5) * 3]); if (tail && i === 4) { P.push([x + 5, y + h / 2]); P.push([x - 1, y + h / 2 + 9]); P.push([x - 5, y + h / 2]); } } for (const [a, b] of P) c.lineTo(a, b); c.closePath(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.fillStyle = fill; c.fill(); }
  tag(c, x, y, s, u) { c.font = `${Math.round(17 * u)}px Ultra`; const w = c.measureText(s).width + 20 * u; y = this.clearY(x, y, w / 2, 24 * u); this.scrap(c, x, y, w, 25 * u, 3, true, '#ffe9a8'); c.fillStyle = INK; c.fillText(s, x, y + 1.5 * u); }
  bubble(c, x, y, icon, u, k, out) {
    const s = backOut(k) * Math.min(1, out), r = 17 * u; c.save(); c.translate(x, this.clearY(x, y - 14 * u, r * 1.3, r * 1.6)); c.scale(s, s); this.scrap(c, 0, 0, r * 2.1, r * 1.9, icon.length, true); c.lineWidth = 3 * u; c.strokeStyle = c.fillStyle = INK; const L = (...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i] * u, p[i + 1] * u); c.stroke(); };
    if (ITEMS[icon]) { const pic = this.itemPic(icon); if (pic) c.drawImage(pic, -15 * u, -15 * u, 30 * u, 30 * u); } else if (icon === 'heart') { c.fillStyle = RED; c.beginPath(); c.moveTo(0, 9 * u); c.bezierCurveTo(-17 * u, -3 * u, -7 * u, -14 * u, 0, -5 * u); c.bezierCurveTo(7 * u, -14 * u, 17 * u, -3 * u, 0, 9 * u); c.fill(); } else if (icon === 'yes') { c.strokeStyle = '#3f7a4a'; c.lineWidth = 5 * u; L(-8, 0, -2, 7, 9, -8); } else if (icon === 'dear') { const pic = this.pic('i_coin', { ry: 0.3, rx: 0.2 }); if (pic) c.drawImage(pic, -13 * u, -13 * u, 26 * u, 26 * u); c.strokeStyle = RED; c.lineWidth = 4.5 * u; L(-10, 10, 10, -10); }
    else if (icon === 'cup') { c.fillStyle = '#fff'; c.lineWidth = 2.6 * u; c.beginPath(); c.arc(9 * u, 1 * u, 4.5 * u, -1.5, 1.6); c.stroke(); c.beginPath(); c.moveTo(-10 * u, -4 * u); c.lineTo(8 * u, -4 * u); c.quadraticCurveTo(8 * u, 9 * u, 2 * u, 10 * u); c.lineTo(-4 * u, 10 * u); c.quadraticCurveTo(-10 * u, 9 * u, -10 * u, -4 * u); c.fill(); c.stroke(); c.strokeStyle = '#a8641a'; c.lineWidth = 2 * u; const w = performance.now() / 260; for (const i of [-5, 0, 5]) L(i, -8, i + Math.sin(w + i) * 1.6, -11, i, -14); } else if (icon === 'dots') { for (const i of [-1, 0, 1]) { c.beginPath(); c.arc(i * 8 * u, Math.sin(performance.now() / 160 + i) * 2 * u, 2.7 * u, 0, 7); c.fill(); } } else if (icon === 'clock') { c.beginPath(); c.arc(0, 0, 10 * u, 0, 7); c.stroke(); const a = performance.now() / 200; L(0, 0, Math.sin(a) * 7, -cos(a) * 7); L(0, 0, 0, -6); } else if (icon === 'huff') { c.strokeStyle = RED; c.lineWidth = 3.6 * u; L(-10, 5, -5, -6, 0, 5, 5, -6, 10, 5); } else if (icon === 'storm') { c.fillStyle = '#4a4458'; for (const [a, b, q] of [[-7, -1, 7], [1, -5, 8], [8, 0, 6]]) { c.beginPath(); c.arc(a * u, b * u, q * u, 0, 7); c.fill(); } c.strokeStyle = '#ffb24a'; c.lineWidth = 3.4 * u; L(1, 2, -3, 8, 2, 8, -2, 14); } c.restore();
  }
  // Holding out for more. The number climbs, their face goes, and nobody tells you where the edge is.
  haggleArt(c, pr, u, dt) {
    const H = this.g.shop.hag, k = H.c, r = clamp(H.r || 0), mul = 1 + H.v * 0.62, [x, y] = pr(k.x, k.k === 'tall' ? 2.7 : 1.66 * (k.L.size || 1), k.z), sum = this.g.shop.sum(k), n = Math.round(sum * mul), jit = Math.max(0, r - 0.4) * 9 * u, X0 = x, y0 = y + 20 * u + (Math.random() - 0.5) * jit, size = (30 + H.v * 26) * u * (1 + 0.1 * clamp(1 - (H.t * 10 % 1)) * r); if ((this.hagT = (this.hagT || 0) - dt) <= 0 && H.v > 0.02) { this.hagT = 0.085 - r * 0.035; this.snd.play('haggle', { vol: 0.5 + r * 0.4, pitch: 1 + H.v * 1.5 }); }
    if (H.t < 0.16) return this.tag(c, x, y - 12 * u, money(sum), u); const w = (44 + H.v * 30) * u + String(n).length * size * 0.62, X = X0 + 30 * u + w / 2 + (Math.random() - 0.5) * jit, Y = this.clearY(X, y0, w / 2, size); this.scrap(c, X, Y, w, size * 1.5, 5, false, r > 0.8 ? '#ffd0b8' : '#ffe9a8'); const heat = r < 0.5 ? '#2f7a4a' : r < 0.8 ? '#b06a10' : RED; c.font = `${Math.round(size)}px Ultra`; c.fillStyle = heat; c.fillText(money(n), X, Y + size * 0.06);
    if (this.g.st.honest) { const L = 96 * u, bx = X - L / 2, by = Y - size * 0.98; c.fillStyle = INK; c.fillRect(bx - 3 * u, by - 3 * u, L + 6 * u, 13 * u); c.fillStyle = '#4a3a50'; c.fillRect(bx, by, L, 7 * u); c.fillStyle = heat; c.fillRect(bx, by, L * r, 7 * u); c.fillStyle = '#9ad8ff'; c.fillRect(bx + L * 0.965, by - 5 * u, 4 * u, 17 * u); }
    // beads of sweat
    if (r > 0.55 && Math.random() < r * 0.4) this.g.fx.add({ x: k.x + (Math.random() - 0.5) * 0.3, y: 0.95, z: k.z, vx: (Math.random() - 0.5) * 2, vy: 1.6, vz: 0.2, g: 7, life: 0.5, s: 2, c: 0xd8f0ff, k: 1 });
  }
  saleArt(c, pr, u, dt) {
    for (let i = 0; i < this.sales.length; i++) {
      const s = this.sales[i], t = this.g.shop.till(), fast = 1 + (this.sales.length - 1) * 0.8, was = s.t; s.t += dt * fast; if (!t) { this.sales.splice(i--, 1); continue; } let [x, y] = pr(t[0] + 0.5, 2.0, t[1]); y = clamp(y - i * 58 * u, 70 * u, innerHeight - 200 * u); x = clamp(x, 160 * u, innerWidth - 160 * u); const n = s.items.length, step = 0.15, T0 = 0.05, tm = T0 + n * step, hv = s.mul > 1.02 && !s.soured, rn = s.run > 0.005, t1 = tm + (hv ? 0.24 : 0), t2 = t1 + (rn ? 0.24 : 0), tEnd = t2 + 0.12, w = (n * 44 + 40) * u, sum = s.items.slice(0, clamp(Math.floor((s.t - T0) / step) + 1, 0, n)).reduce((a, b) => a + b.price, 0); const hit = at => was < at && s.t >= at; for (let k = 0; k < n; k++) if (hit(T0 + k * step)) this.snd.play('count', { vol: 0.7, pitch: 1 + k * 0.12 }); if (hv && hit(tm)) this.snd.play('count', { vol: 1, pitch: 1.6 }); if (rn && hit(t1)) this.snd.play('count', { vol: 1, pitch: 1.9 }); if (hit(tEnd)) { s.flown = 1; this.fly(s.take, x, y, true); }
      const a = s.t > tEnd + 0.5 ? 1 - (s.t - tEnd - 0.5) / 0.22 : 1; if (a <= 0) { this.sales.splice(i--, 1); continue; } c.globalAlpha = a; const lift = s.t > tEnd ? (s.t - tEnd) * 10 * u : 0, Y = y - lift;
      if (s.t < tEnd) { this.scrap(c, x, Y, Math.max(w, 120 * u), 50 * u, 9, false); s.items.forEach((b, k) => { const q = clamp((s.t - T0 - k * step) / 0.14); if (!q) return; const X = x + (k - (n - 1) / 2) * 44 * u, sz = 34 * u * (0.4 + 0.6 * backOut(q)), pic = this.itemPic(b.id); if (pic) c.drawImage(pic, X - sz / 2, Y - sz / 2 - 5 * u, sz, sz); c.font = `${Math.round(12.5 * u)}px Ultra`; c.fillStyle = INK; c.fillText('+' + b.price, X, Y + 18 * u); }); const m = s.t >= t1 && rn ? s.mul * (1 + s.run) : s.t >= tm && hv ? s.mul : 1, z = s.t - (s.t >= t1 && rn ? t1 : tm); this.ultra(c, money(sum * m), x, Y - 42 * u, 24 * u * (1 + 0.35 * Math.max(0, 1 - z * 7) * (m > 1)), '#ffe27a'); if (m > 1) this.ultra(c, s.t >= t1 && rn ? `${s.streak} in a row` : s.sharp ? 'Sharp!' : `and ${money(sum * (s.mul - 1))} more`, x, Y + 42 * u, 16 * u, s.t >= t1 && rn ? '#ff9a7a' : '#ffb24a'); }
      else { const q = clamp((s.t - tEnd) / 0.16), big = (30 + Math.min(26, Math.sqrt(s.take) * 0.9)) * u; this.ultra(c, money(s.take), x, Y - 20 * u, big * (1.7 - 0.7 * backOut(q)), '#ffe27a'); } c.globalAlpha = 1;
    }
  }
  coinArt(c, u, dt) { if (!this.coins.length) { if (!this.sales.some(s => !s.flown)) this.lead = 0; return; } const el = $('#purse'), R = el.getBoundingClientRect(), tx = R.left + 26, ty = R.top + R.height / 2, pic = this.pic('i_coin', { ry: 0.3, rx: 0.2 }); for (let i = this.coins.length - 1; i >= 0; i--) { const k = this.coins[i]; k.t += dt; if (k.t < 0) continue; const q = clamp(k.t / (k.held ? 0.44 : 0.62)), e = q * q; k.x = lerp(k.x0 + k.vx * k.t, tx, e); k.y = lerp(k.y0 + k.vy * k.t + 520 * k.t * k.t, ty, e); const z = (k.held ? 18 : 26) * u * (1 - 0.35 * q); if (pic) { const f = Math.abs(cos(k.t * 14 + i)); c.drawImage(pic, k.x - z * f / 2, k.y - z / 2, z * f, z); } if (q >= 1) { this.coins.splice(i, 1); this.lead = Math.max(0, this.lead - k.v); this.snd.play('coin', { vol: 0.28, pitch: 1 + Math.random() * 0.25 }); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); } } if (!this.coins.length && !this.sales.some(s => !s.flown)) this.lead = 0; }
  airArt(c, pr, u) { const g = this.g, p = g.player, max = g.airMax(), v = clamp(g.air / max), [x, y] = pr(p.x, 1.05, p.z), r = 27 * u, low = g.air < 12, a = Math.max(clamp(g.under * 2), v < 0.99 ? 0.5 : 0); this.airA = lerp(this.airA || 0, a, 0.12); if (this.airA < 0.03) return; c.globalAlpha = this.airA; const X = x + Math.max(46 * u, (pr(p.x + 1, 0, p.z)[0] - x) * .56 + r), Y = y - 8 * u; c.fillStyle = INK; c.beginPath(); c.arc(X, Y, r * 0.8, 0, 7); c.fill(); c.lineWidth = 3 * u; c.strokeStyle = OCHRE; c.beginPath(); c.arc(X, Y, r * 0.68, 0, 7); c.stroke(); c.fillStyle = low && Math.sin(g.time * 14) > 0 ? '#ffb0a0' : PAPER; c.beginPath(); c.arc(X, Y, r * 0.6, 0, 7); c.fill(); const A0 = Math.PI * 0.78, A1 = Math.PI * 2.22; c.lineWidth = 4 * u; c.strokeStyle = RED; c.beginPath(); c.arc(X, Y, r * 0.45, A0, A0 + (A1 - A0) * 0.2); c.stroke(); c.strokeStyle = '#2a8a92'; c.beginPath(); c.arc(X, Y, r * 0.45, A0 + (A1 - A0) * 0.24, A1); c.stroke(); const n = lerp(A0, A1, v) + (low ? (Math.random() - 0.5) * 0.12 : 0); c.strokeStyle = INK; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + cos(n) * r * 0.5, Y + Math.sin(n) * r * 0.5); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(X, Y, 3 * u, 0, 7); c.fill(); if (g.under > 0.4) this.ultra(c, Math.ceil(g.air), X, Y + r * 1.12, (low ? 17 : 13) * u, low ? '#ff8a72' : '#d8f4f0'); c.globalAlpha = 1; }
  fishArt(c, pr, u) {
    const g = this.g, f = g.player.fish, [x, y] = pr(g.player.x, 1.75, g.player.z); if (f.st === 'bite') { const [a, b] = pr(f.x, 0.6, f.z); this.ultra(c, '!', a, b - 14 * u, 42 * u * (1 + 0.15 * Math.sin(g.time * 30)), '#ffe27a'); return; } if (f.st !== 'reel') return;
    const W = 150 * u, H = 17 * u, X = x - W / 2, Y = y - 34 * u, j = f.ten > 0.75 ? (Math.random() - 0.5) * (f.ten - 0.75) * 20 * u : 0; c.save(); c.translate(j, j * 0.6); this.scrap(c, x, Y + H / 2, W + 14 * u, H + 14 * u, 4, false); c.fillStyle = '#d9c597'; c.fillRect(X, Y, W, H); c.fillStyle = '#e8a090'; c.fillRect(X + W * 0.8, Y, W * 0.2, H); for (let i = 0; i < 6; i++) { c.fillStyle = RED; c.fillRect(X + W * (0.82 + i * 0.032), Y, 2 * u, H); } c.fillStyle = f.ten > 0.8 ? RED : f.ten > 0.55 ? OCHRE : '#3f7a4a'; c.fillRect(X, Y + H * 0.2, W * Math.min(1, f.ten), H * 0.6); c.fillStyle = INK; c.fillRect(X + W * Math.min(1, f.ten) - 2 * u, Y - 2 * u, 4 * u, H + 4 * u); c.restore(); this.pie(c, x + W / 2 + 26 * u, Y + H / 2, 14 * u, f.pr, '#5fb0b4'); if (f.run > 0.2) this.ultra(c, 'It runs!', x, Y - 20 * u, 17 * u, '#ff9a7a'); else if (f.pr < 0.45) this.fell(c, 'Hold to reel', x, Y - 18 * u, 16 * u, '#fff0cc');
  }
  labelArt(c, pr, u) {
    const g = this.g, T = g.target, L = T && label(g, T), G = g.ghost; if (G) { const [x, y] = pr(G.x + 0.5, 0.9, G.z + 0.5); if (g.world.lot(G.x, G.z)) { if (G.no && !G.far && g.world.lot(G.x, G.z)) this.fell(c, G.no, x, y, 16 * u, '#ff9a86'); else if (!G.far) this.fell(c, 'Put down', x, y, 16 * u, '#d8ffd0'); return; } } if (!L) return; const near = Math.hypot(T.x - g.player.x, T.z - g.player.z) <= reachOf(g, T), y0 = T.kind === 'house' ? 1.2 : T.kind === 'folk' || T.kind === 'serve' || T.kind === 'cup' ? 1.55 : T.kind === 'pet' ? 0.9 : T.kind === 'crop' ? 0.85 : T.kind === 'bed' || T.kind === 'sea' ? 0.5 : OBJ[T.o?.id]?.pick || OBJ[T.o?.id]?.critter ? 0.6 : OBJ[T.o?.id]?.tree ? 2.4 : 1.35; const [x, y] = pr(T.x, y0 * (T.f?.L.size || 1), T.z); let Y = y - (T.kind === 'serve' || T.kind === 'cup' ? 44 : 12) * u; const [name, doit, alt] = L; Y = this.clearY(x, Y, Math.max(name.length, doit?.length || 0, alt?.length || 0) * 5 * u, 33 * u); this.fell(c, name, x, Y - (doit ? 17 * u : 0), 19 * u, near ? '#fff0cc' : '#c8b498'); if (doit) this.fell(c, doit, x, Y + 2 * u, 14.5 * u, near ? '#ffc85a' : '#a08c78'); if (alt && near && this.altT > 0.9) this.fell(c, alt, x, Y + 19 * u, 13 * u, '#c8b498'); const key = name + T.x + ',' + T.z; this.altT = this.altK === key ? (this.altT || 0) + 1 / 60 : 0; this.altK = key; const o = T.o; if (T.kind === 'obj' && OBJ[o.id].hp && o.hp !== undefined && o.hp < OBJ[o.id].hp) { const w = 44 * u, v = clamp(o.hp / OBJ[o.id].hp); c.fillStyle = INK; c.fillRect(x - w / 2 - 2, Y + 14 * u, w + 4, 8 * u); c.fillStyle = '#ffc85a'; c.fillRect(x - w / 2, Y + 14 * u + 2, w * v, 8 * u - 4); }
  }
  cursor(c, u) { const { x, y } = this.mouse, T = this.g.target, far = T && Math.hypot(T.x - this.g.player.x, T.z - this.g.player.z) > reachOf(this.g, T), r = (T ? 9 : 6.5) * u; this.cr = lerp(this.cr || r, r, 0.35); c.lineCap = 'butt'; c.lineWidth = 4.6 * u; c.strokeStyle = INK; for (let k = 0; k < 2; k++) { c.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; c.moveTo(x + cos(a) * this.cr * 0.6, y + Math.sin(a) * this.cr * 0.6); c.lineTo(x + cos(a) * this.cr * 1.55, y + Math.sin(a) * this.cr * 1.55); } c.stroke(); c.lineWidth = 2 * u; c.strokeStyle = T ? (far ? '#b8a68c' : '#ffc85a') : '#fff6dd'; } }
}
const cos = Math.cos, disc = (c, x, y, r) => { for (let j = -r; j <= r; j++) { const w = Math.floor(Math.sqrt(r * r - j * j + 0.5)); c.fillRect(x - w, y + j, w * 2 + 1, 1); } };
extendShopTalk(UI); extendSheets(UI); extendChart(UI); extendMore(UI); extendBrew(UI); extendYear(UI); extendFest(UI); extendLives(UI); extendTrade(UI); extendEver(UI); extendInventing(UI); extendDeep(UI); extendVoyage(UI); extendFreight(UI); extendFirst(UI); extendSeeds(UI); extendOwn(UI); extendAsks(UI); extendLook(UI); extendKeep(UI); extendJudge(UI); extendSomebody(UI); extendBoxPage(UI); extendBackwall(UI); extendApron(UI); extendGreatPage(UI); extendRoll(UI); extendTown26(UI); extendOpeningPage(UI); extendDaysPage(UI); extendEndingPage(UI); extendEveningPage(UI); extendHud(UI);
