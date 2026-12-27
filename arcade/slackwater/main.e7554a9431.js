import { createGL } from 'slackwater/gl.js';
import { Renderer } from 'slackwater/render.js';
import { World } from 'slackwater/world.js';
import { View } from 'slackwater/view.js';
import { buildModels } from 'slackwater/models.js';
import { buildWare } from 'slackwater/waregoods.js';
import { buildSome } from 'slackwater/somegoods.js';
import { buildBox } from 'slackwater/boxgoods.js';
import { buildHafted } from 'slackwater/haftgoods.js';
import { Sound } from 'slackwater/audio.js';
import { Game, clock } from 'slackwater/game.js';
import { Stage } from 'slackwater/stage.js';
import { UI, money } from 'slackwater/ui.js';
import { Title } from 'slackwater/title.js';
import { SHORE } from 'slackwater/defs.js';
import { clamp, M } from 'slackwater/math.js';
import { Shelf, SHELF, wrap, unwrap, nameOf, ago } from 'slackwater/shelf.js';
import { Pad } from 'slackwater/pad.js';
import { TOWN } from 'slackwater/everdata.js';
import { Prints } from 'slackwater/prints.js';

const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const seedOf = t => { t = String(t || '').trim(); if (!t) return (Math.random() * 1e9) | 0; if (/^\d{1,9}$/.test(t)) return +t; let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 1e9; };
const q = new URLSearchParams(location.search);

function boot() {
  // After a graphics reset, come back gentler: the low-power GPU and shorter shadow rays.
  const canvas = $('#c'), hurt = +localStorage.getItem('slackwater.reset') > Date.now() - 864e5, gl = createGL(canvas, hurt ? 'low-power' : 'default'); if (!gl) return fail(hurt ? 'The graphics driver restarted, so this browser has switched off WebGL for the page. Your shop is saved.<br>Quit the browser and open it again to carry on.' : NOGL);
  const r = new Renderer(gl, canvas); if (hurt) r.quality = 0; buildModels(r); r.make = n => { const b = n.startsWith('w.') ? buildWare(n, r.meshes) : n.startsWith('s.') ? buildSome(n, r.meshes) : n.startsWith('h~') ? buildHafted(n, r.meshes) : n.startsWith('x~') && buildBox(n, r.meshes); if (!b) return null; r.addMesh(n, b); return r.meshes[n]; };
  r.prints = new Prints(r); r.prints.all();
  const opt = { sfx: 0.8, music: 0.45, text: 1, pace: 1, shake: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1, zoom: 1, ...load('slackwater.opt') };
  const snd = new Sound(), view = new View(r, new World(7)), game = new Game(view, snd), stage = new Stage(game), title = new Title(game, view); let ui = null, mode = 'title', last = performance.now(), lost = false, slot = 0, saveT = 0, time = 0, acc = 1 / 60, fade = 1, fadeFn = null;
  for (const k in r.p) r.p[k].check(); snd.wake();
  const input = { mx: 0, mz: 0, cx: innerWidth / 2, cy: innerHeight / 2, l: false, r: false, lp: false, rp: false, dash: false, use: false, usep: false, use2: false, keys: false }, held = new Set();

  const shelf = new Shelf(localStorage), pad = new Pad({ input, ui: () => ui, mode: () => mode, axis: () => axis(), pick: d => game.select((game.sel + d + 10) % 10) });
  const dress = c => { document.body.className = c + (pad.on ? ' pad' : ''); };
  const toTitle = () => { mode = 'title'; dress('titling'); title.enter(); menu(); };
  const begin = (seed, save, on, legacy) => {
    if (on !== undefined) slot = on; snd.start(); game.start(seed, save, legacy); if (!ui) { ui = new UI(game, snd, opt); ui.stage = stage; ui.onSave = saveGame; ui.onQuit = () => { saveGame(); toTitle(); }; ui.onFile = () => { saveGame(); const s = shelf.read(slot); if (s) toFile(s); }; ui.room = () => shelf.free() >= 0; ui.onWalk = pack => { saveGame(); const i = shelf.free(); if (i < 0) return ui.hint('There is no room on the shelf for another shop.'); fadeFn = () => begin((Math.random() * 1e9) | 0, null, i, pack); }; ui.fadeTo = fn => { fadeFn = fn; }; ui.begun = () => ui.banner(`Day ${game.day}`, clock(game.hour), 2.4); } mode = 'play'; r.prints.first(game.inv.filter(Boolean).map(s => s.id)); dress(''); ui.fresh(); if (game.last9?.door) ui.open('ending'); if (game.last9?.sky) ui.wakeOn(); stage.snap(); saveT = 0; fade = 0; canvas.focus({ preventScroll: true });
    const T = TOWN[game.ever.town]; const wakes = !save && !legacy && (on !== 'try' || q.get('wake')) && q.get('wake') !== '0'; if (wakes) { game.wake.begin(); ui.wakeOn(); stage.snap(); } else if (!save) setTimeout(() => ui.banner(T?.n || 'Slackwater', T ? T.q.toLowerCase() : 'the sea is out, and so are you', 4), 700); if (!save) saveGame(); snd.setVol(opt.sfx, opt.music);
  };
  const saveGame = () => { if (mode !== 'play' || !game.world || game.asleep) return; try { const o = game.save(); o.at = Date.now(); shelf.write(slot, o); } catch (e) { ui?.hint('This browser would not save the game: its storage is full or turned off.'); console.warn(e); } };
  function menu(fresh) {
    const li = shelf.last(), s = li === -1 ? null : shelf.read(li), full = shelf.free() < 0, el = $('#title'); el.className = ''; let h = '<nav>'; if (fresh) h += `<label for="seed">Seed, if you have one</label><input id="seed" maxlength="24" autocomplete="off" spellcheck="false"><button data-m="new" ${full ? 'disabled' : ''}>Begin</button>${full ? '<small>There is no room on the shelf. Throw one out first.</small>' : s ? '<small>Your other shops will be all right without you.</small>' : ''}<button data-m="back" class="lil">Back</button>`; else { if (s) h += `<button data-m="go">Continue</button><small>${esc(s.front?.name || 'SALVAGE')}. ${about(s)}</small>`; h += `<button data-m="${s ? 'fresh' : 'new'}">${s ? 'New shop' : 'Begin'}</button>`; h += s ? '<button data-m="shops" class="lil">Your shops</button>' : `<button data-m="fresh" class="lil">Choose a seed</button>${shelf.bin() ? '<button data-m="shops" class="lil">Your shops</button>' : '<button data-m="from" class="lil">Open one from a file</button>'}`; } el.innerHTML = h + '</nav><footer>Once a day the sea walks out and leaves its pockets on the sand.</footer>'; $('#seed')?.focus();
  }
  $('#title').addEventListener('click', e => { const mb = e.target.closest('[data-m]'), m = mb?.dataset.m, mi = +mb?.dataset.i; if (!m) return; snd.start(); snd.setVol(opt.sfx, opt.music); snd.play('click'); if (m === 'fresh') return menu(true); if (m === 'back') return menu(); if (m === 'shops') return shops(); if (m === 'toss' || m === 'eve') return shops({ i: mi, k: m }); if (m === 'toss!') { shelf.toss(mi); return shelf.all().some(q => q.s) || shelf.bin() ? shops() : menu(); } if (m === 'unbin') { shelf.unbin(); return shops(); } if (m === 'file') { const s = shelf.read(mi); if (s) toFile(s); return say('It is with your downloads.'); } if (m === 'from') { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = () => f.files[0] && fromFile(f.files[0]); return f.click(); }
    const on = m === 'go' ? shelf.last() : m === 'new' ? shelf.free() : mi, s = m === 'new' ? null : m === 'eve!' ? shelf.eve(mi) : shelf.read(on); if (on < 0 || (m !== 'new' && !s)) return menu(); const txt = $('#seed')?.value; $('#title').className = 'away'; snd.play('tidebell', { vol: 0.4 }); title.leave(() => begin(s ? s.seed : seedOf(txt), s, on)); });
  $('#title').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'seed') $('[data-m=new]').click(); e.stopPropagation(); });

  // ---- the shelf ----
  const toFile = s => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([wrap(s)], { type: 'application/json' })); a.download = nameOf(s); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const fromFile = async f => { const i = shelf.free(); if (i < 0) return say('There is no room. Throw one out first.'); let s = null; try { s = unwrap(await f.text()); if (s) new Game(null, { play() { } }).start(s.seed, JSON.parse(JSON.stringify(s))); } catch (e) { console.warn(e); s = null; } if (!s) return say('That is not one of ours, or it has got wet.'); s.at = Date.now(); try { shelf.write(i, s); } catch { return say('This browser has no room left to keep it in.'); } shops(); say(`${s.front?.name || 'SALVAGE'} is on the shelf.`); };
  const say = t => { const f = $('#title footer'); if (f) { f.textContent = t; f.classList.remove('nudge'); void f.offsetWidth; f.classList.add('nudge'); } };
  const about = s => `Day ${s.day}, ${money(s.coin)} in the till`;
  function shops(ask = null) {
    const el = $('#title'); el.className = ''; let h = '<nav class="shops">'; for (const { i, s, eve } of shelf.all()) h += s ? ask?.i === i ? `<div class="shopc ask"><b>${ask.k === 'toss' ? 'Throw this shop away?' : `Go back to day ${eve.day}?`}</b><small>${ask.k === 'toss' ? 'You can get back the last one that you threw away, but only the last one.' : `Everything since the end of day ${eve.day} is lost.`}</small><p><button data-m="${ask.k}!" data-i="${i}">Yes</button><button data-m="shops">No</button></p></div>` : `<div class="shopc"><button data-m="open" data-i="${i}"><b>${esc(s.front?.name || 'SALVAGE')}</b><small>${about(s)}</small><small class="wh">${esc(TOWN[s.ever?.town]?.n || 'Slackwater')}${s.at ? `, ${ago(s.at)}` : ''}</small></button><p>${eve ? `<button data-m="eve" data-i="${i}">Go back a day</button>` : ''}<button data-m="file" data-i="${i}">Copy to a file</button><button data-m="toss" data-i="${i}">Throw away</button></p></div>` : ''; const room = shelf.free() >= 0, bin = shelf.bin();
    el.innerHTML = h + `<div class="shopb">${room ? '<button data-m="from" class="lil">Open one from a file</button>' : `<small>All ${SHELF} places are taken.</small>`}${bin && room ? `<button data-m="unbin" class="lil">Get ${esc(bin.front?.name || 'SALVAGE')} back out</button>` : ''}<button data-m="back" class="lil">Back</button></div></nav><footer>They keep themselves here, in this browser. A copy in a file will keep anywhere.</footer>`;
  }

  // ---- input ----
  const axis = () => { input.mx = (held.has('KeyD') || held.has('ArrowRight')) - (held.has('KeyA') || held.has('ArrowLeft')); input.mz = (held.has('KeyS') || held.has('ArrowDown')) - (held.has('KeyW') || held.has('ArrowUp')); };
  const letGo = () => { held.clear(); if (ui) ui.infoHeld = false; axis(); input.l = input.r = input.use = input.use2 = false; }, sheets = { KeyE: 'pack', Tab: 'pack', KeyT: 'chart', KeyL: 'works', KeyJ: 'journal', KeyM: 'map' };
  addEventListener('keydown', e => {
    if (mode !== 'play' || e.metaKey || e.ctrlKey || e.altKey) return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && e.target.tagName !== 'INPUT') e.preventDefault(); if (e.repeat) return; if (game.wake.on && !ui.isOpen() && !/^(Key[WASDFC]|Arrow|Space|Enter|Escape)/.test(e.code)) return; if (ui.key(e)) return; held.add(e.code); axis();
    if (e.code === 'Escape') { if (game.wake.st === 'sky') game.wake.under(); else if (game.wake.on) game.wake.end(); else if (ui.isOpen()) ui.close(); else if (game.play?.busy()) game.play.stop(); else ui.open('menu'); } else if (sheets[e.code]) ui.toggle(sheets[e.code]); else if (e.code === 'KeyP') ui.toggle('menu'); else if (ui.isOpen()) return; else if (e.code === 'Space') input.dash = true; else if (e.code === 'KeyF' || e.code === 'Enter') { input.usep = input.use = input.use2 = true; input.keys = true; } else if (e.code === 'KeyC') { input.r = input.rp = true; input.keys = true; } else if (e.code === 'KeyI') { ui.infoHeld = true; ui.peek = ui.elapsed + 5; } else if (e.code === 'KeyQ') pad.pick(-1); else { const n = /^Digit(\d)$/.exec(e.code); if (n) game.select((+n[1] + 9) % 10); }
  });
  addEventListener('keyup', e => { held.delete(e.code); if (e.code === 'KeyI' && ui) ui.infoHeld = false; axis(); if (e.code === 'KeyC') input.r = false; if (e.code === 'KeyF' || e.code === 'Enter') input.use = input.use2 = false; }); addEventListener('blur', letGo);
  const where = e => { if (Math.abs(e.clientX - input.cx) + Math.abs(e.clientY - input.cy) > 3) input.keys = false; input.cx = e.clientX; input.cy = e.clientY; };
  canvas.addEventListener('mousedown', e => { if (mode === 'play' && ui.mode === 'deco') { document.activeElement?.blur?.(); return ui.decoDown(e); } if (mode !== 'play' || ui.isOpen()) return; input.keys = false; where(e); if (e.button === 0) input.l = input.lp = true; if (e.button === 2) input.r = input.rp = true; }); addEventListener('mouseup', e => { if (mode === 'play') ui?.decoUp(e); if (e.button === 0) input.l = false; if (e.button === 2) input.r = false; }); addEventListener('mousemove', where); addEventListener('contextmenu', e => { if (mode === 'play') e.preventDefault(); });
  let wheel = 0; addEventListener('wheel', e => { if (mode !== 'play' || ui.isOpen() || e.target.closest?.('#side,#vitals')) return; wheel += e.deltaY; if (Math.abs(wheel) > 30) { game.select((game.sel + (wheel > 0 ? 1 : 9)) % 10); wheel = 0; } }, { passive: true });
  // Browsers may take the graphics context away (sleep, driver reset, a crowded GPU). Save, reload and carry on from the same spot.
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); lost = true; saveGame(); const S = sessionStorage, T = (S.getItem('slackwater.lost') || '').split(',').map(Number).filter(t => Date.now() - t < 60000); T.push(Date.now()); S.setItem('slackwater.lost', T); try { localStorage.setItem('slackwater.reset', Date.now()); } catch { } if (T.length > 3) return fail('The graphics driver keeps stopping. Your shop is saved. Closing other tabs that use the graphics card may help, then reload this page.');
    if (mode === 'play') S.setItem('slackwater.resume', 1); const go = () => location.reload(); canvas.addEventListener('webglcontextrestored', go); setTimeout(go, 1500);
  });
  addEventListener('pagehide', saveGame); document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); saveGame(); if (mode === 'play' && ui && !ui.isOpen()) ui.open('menu'); } });

  // ---- a frame ----
  const mood = () => { const p = game.player; if (game.voy.away && !(game.under > 0.5 && !game.voy.below)) return game.voy.mood(); if (game.under > 0.5) { if (game.deep.beast()?.hp > 0) return 'beast'; const z = game.world.zone(Math.floor(p.x), Math.floor(p.z)); return z === 'rift' ? 'rift' : z === 'parish' || z === 'wrecks' ? 'parish' : 'deep'; } if (p.z >= SHORE) return game.hour > 20 ? 'night' : 'strand'; if (p.z < 27) return 'heath'; if (game.fest?.live() && Math.hypot(p.x - 51, p.z - 50) < 17) return game.fest.k === 3 && game.fest.lan?.on ? 'night' : 'fest'; if (game.shop.open && Math.hypot(p.x - 70, p.z - 47) < 11) { const D = game.playing9(); return D ? 'disc_' + D.k : 'shop'; } return game.hour > 19.5 || game.hour < 5 ? 'night' : 'town'; };
  const sim = dt => { // the rules, a moment at a time; a hit holds everything still for a couple of frames
    if (ui.paused()) { input.l = input.r = input.use = input.use2 = false; game.time += dt; game.fx.update(dt); } else if (game.stop > 0) game.stop -= dt; else { if (r.off && !input.keys) { const g = r.unproject(view.scene, input.cx, input.cy); input.gx = g[0]; input.gz = g[1]; game.pointer = g; } else if (input.keys) { input.gx = input.gz = undefined; game.pointer = null; } game.update(dt, input); } input.lp = input.rp = input.dash = input.usep = false; ui.keys = input.keys;
    game.lit = !!game.built.light; game.pier = !!game.built.pier; if (ui.mode === 'deco') ui.decoMove(dt, input, stage); else if (!ui.paused() || game.look24) stage.move(dt, input);
  };
  const step = dt => {
    sim(dt); if (fadeFn) { fade -= dt * 3.2; if (fade <= 0) { fade = 0; const f = fadeFn; fadeFn = null; f(); stage.snap(); } } else fade = Math.min(1, fade + dt * 2.2); stage.fade = fade; stage.update(dt); M.lend(); stage.draw(time); if (ui.covers()) r.drop(); else r.frame(view.scene); M.back(); if (game.snap.want) game.snap.develop(canvas); ui.frame(dt); snd.tick(mood(), game);
    if ((saveT += dt) > 45 && !ui.isOpen() && !game.asleep) { saveT = 0; saveGame(); }
  };
  function frame(now) { requestAnimationFrame(frame); if (lost) return; const dt = clamp((now - last) / 1000, 0.001, 0.05); pad.frame(dt); if (mode === 'play') pad.feel(game, opt.shake); last = now; time += dt; r.resize(); if (mode === 'title') title.frame(dt, time, input, snd); else if (!window.__hold) step(dt); const spare = mode === 'title' || ui?.isOpen() ? 5 : 2; if (r.unsent.length) r.warm(spare); else r.prints.tick(spare); acc = acc * 0.95 + dt * 0.05; window.__fps = 1 / acc; }
  // Test hooks: ?play=1&seed=… skips the title; step(n) advances without waiting for frames; sim(n) does so without drawing.
  window.SW = { game, view, r, snd, title, stage, input, begin, saveGame, toTitle, shelf, pad, unwrap, wrap, get slot() { return slot; }, get ui() { return ui; }, get mode() { return mode; }, step: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) { time += dt; r.seen = null; r.resize(); step(dt); } }, sim: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) { time += dt; sim(dt); } } };
  const back = sessionStorage.getItem('slackwater.resume') && shelf.last(); if (q.get('play') && back !== 'try') begin(seedOf(q.get('seed') || '7'), null, 'try'); else if (back !== null && back !== -1 && back !== false) { sessionStorage.removeItem('slackwater.resume'); const s = shelf.read(back); begin(s.seed, s, back); ui.open('menu'); } else toTitle(); requestAnimationFrame(frame); Promise.all(['16px Ultra', '16px Fell', '16px Pirata', '16px FellSC'].map(f => document.fonts.load(f))).then(() => { document.body.dataset.ready = 1; });
}
const NOGL = 'Slackwater needs WebGL 2, and this browser would not start it.<br>Try a current version of Chrome, Edge, Firefox or Safari with hardware acceleration turned on.';
function fail(t) { const f = $('#fail'); f.style.display = 'grid'; f.innerHTML = `<p>${t}</p>`; document.body.dataset.ready = 1; }
try { boot(); } catch (e) { console.error(e); fail(NOGL); }
