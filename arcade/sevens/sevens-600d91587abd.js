'use strict';
// The downloadable single-file edition supplies local object URLs.
const assetURL = path => window.sevensFiles?.[path] || path;
// Fetch the title's card art while the rest of this script runs. A preload in
// the page would compete with the stylesheet and script themselves.
const titleArt = ['back', 'house-eye'].map(name => Object.assign(new Image(), {src:assetURL(`art/${name}.webp`)}));

// Load the local bundle once. The CSS table stays playable without WebGL 2.
window.loadThree = (() => {
  let pending;
  return () => {
    if (window.THREE) return Promise.resolve(window.THREE);
    if (!pending) pending = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = assetURL('vendor/three/three.min.js');
      const failed = () => {
        script.remove();
        pending = null;
        reject(new Error('Three.js could not load'));
      };
      script.onload = () => window.THREE ? resolve(window.THREE) : failed();
      script.onerror = failed;
      document.head.append(script);
    });
    return pending;
  };
})();

;
'use strict';
/* =====================================================================
   HOUSE OF SEVENS — sound. Mostly synthesized; real card and chip recordings (Kenney's Casino
   Audio, CC0, in sfx/) are layered under the hits so they have a physical body.
   The band changes charts between halls. It closes in as the hand gets crowded,
   following the tension on the felt rather than the real odds.
   ===================================================================== */
const Sound = (() => {
  let ctx, master, sfx, musBus, musFilter, musGain, musicEcho, rev, noiseBuf;
  const MASTER = 0.8, BAND = 0.44;
  const volumes = { music: 100, effects: 100 };
  let effectsGain, upright, sleepTimer;
  const level = () => globalThis.Flow?.level ?? 0;
  // Named gates overlap without touching player preferences or the last-card hush.
  const roomGates = new Set(), bandGates = new Set();
  function gate(set, name, active) {
    if (set.has(name) === active) return;
    if (active) set.add(name); else set.delete(name);
    if (!ctx) return;
    if (set === roomGates) syncOutput();
    else {
      fade(musGain.gain, bandLevel(), active ? .02 : .22);
      schedule();
    }
  }
  // Keep improvisation, impulse noise and sample selection off the card RNG.
  let seed = Date.now() >>> 0;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  let started = false, muted = false, musicOn = true, ducked = false, risk = 0;
  let hushed = false, still = false;
  try {
    muted = localStorage.getItem('sevens.mute') === '1';
    musicOn = localStorage.getItem('sevens.music') !== '0';
    for (const key of Object.keys(volumes)) {
      const value = Number(localStorage.getItem('sevens.volume.' + key) ?? 100);
      if (value >= 0 && value <= 100) volumes[key] = value;
    }
  } catch (e) {}

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  let callPitch = 65;
  // F major pentatonic ladder — each card dealt climbs one rung
  const LADDER = [65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89, 91, 93];

  // Building the context is slow on some Macs (the audio device wakes up: half a second or more,
  // all on the main thread), so it is built ahead of time while the title sits idle. Before a
  // click it stays suspended; start() only resumes it and counts the band in.
  let prepared = false;
  function prepare() {
    if (prepared || muted) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    prepared = true;
    try { ctx = new AC(); } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = muted || roomGates.size || document.hidden ? 0 : MASTER;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.22;
    master.connect(comp); comp.connect(ctx.destination);
    effectsGain = ctx.createGain(); effectsGain.gain.value = effectsLevel(); effectsGain.connect(master);
    sfx = ctx.createGain(); sfx.gain.value = 0.74; sfx.connect(effectsGain);

    // A wound string's octave and third harmonic keep the walking line
    // audible on a phone. Reuse one wavetable for every pluck.
    upright = ctx.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, 0.42, 0.27, 0.12, 0.04, 0.06]));
    musBus = ctx.createGain(); musBus.gain.value = BAND;
    musFilter = ctx.createBiquadFilter(); musFilter.type = 'lowpass'; musFilter.frequency.value = 15000; musFilter.Q.value = 0.6;
    musGain = ctx.createGain(); musGain.gain.value = bandLevel();
    musBus.connect(musFilter); musFilter.connect(musGain); musGain.connect(master);

    // A short, dark reflection for instruments only. Both dry sound and
    // reflection pass through the music fader, including during a hard mute.
    musicEcho = ctx.createDelay(0.25);
    musicEcho.delayTime.value = 0.143;
    const wall = ctx.createBiquadFilter(), reflection = ctx.createGain();
    wall.frequency.value = 2200;
    reflection.gain.value = 0.29;
    musicEcho.connect(wall).connect(reflection).connect(musBus);

    // The decay has already lost ~30 dB by 1.2s. Taper out the
    // quietest part of the tail before feeding it to the convolver.
    rev = ctx.createConvolver();
    const duration = [1.25,1,.8][level()];
    const len = Math.floor(ctx.sampleRate * duration);
    const decay = 1/(ctx.sampleRate*1.7);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    const left = ir.getChannelData(0), right = ir.getChannelData(1);
    for (let i = 0; i < len; i++) {
      const amp = (1 - i*decay) ** 3.2 * Math.min(1, 6*(1-i/len));
      left[i] = (random()*2-1)*amp;
      right[i] = (random()*2-1)*amp;
    }
    rev.buffer = ir;
    const rg = ctx.createGain(); rg.gain.value = 0.32; rev.connect(rg); rg.connect(effectsGain);

    if (!navigator.connection?.saveData) requestTake('pack');
    // Every brush stroke starts at a different point in this looping bed.
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate*.75), ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = random()*2-1;
  }

  // Partials of a note can share a pan position and a reverb send. A
  // strip lives only for the duration of the voices feeding it.
  const instruments = new Set(), effects = new Set(), strips = new Map();
  function route(src, filtered, gain, bus, send, pan) {
    filtered.connect(gain);
    const music = bus === musBus, voices = music ? instruments : effects;
    let strip;
    if (send || pan) {
      const key = `${music}/${pan}/${send}`;
      strip = strips.get(key);
      if (!strip) {
        const panner = pan && ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        const wet = send ? ctx.createGain() : null;
        if (panner) {
          panner.pan.value = pan;
          panner.connect(bus || sfx);
        }
        if (wet) {
          wet.gain.value = send;
          panner?.connect(wet);
          wet.connect(music ? musicEcho : rev);
        }
        strip = {key, panner, wet, users:0};
        strips.set(key, strip);
      }
      strip.users++;
    }
    gain.connect(strip?.panner || bus || sfx);
    if (!strip?.panner && strip?.wet) gain.connect(strip.wet);
    voices.add(src);
    src.onended = () => {
      src.onended = null;
      voices.delete(src);
      src.disconnect();
      if (filtered !== src) filtered.disconnect();
      gain.disconnect();
      if (strip && --strip.users === 0) {
        strip.panner?.disconnect();
        strip.wet?.disconnect();
        strips.delete(strip.key);
      }
    };
  }
  function silence(voices) {
    for (const src of voices) src.stop(ctx.currentTime + 0.035);
    voices.clear();
  }
  function fade(param, value, seconds) {
    const now = ctx.currentTime, from = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(from, now);
    param.linearRampToValueAtTime(value, now + seconds);
  }
  function start() {
    prepare();
    if (!ctx || document.hidden) return;
    if (started) {
      if (!muted && !roomGates.size && ctx.state !== 'running') ctx.resume().catch(() => {});
      return;
    }
    started = true;
    ctx.onstatechange = schedule;
    document.addEventListener('visibilitychange', syncOutput);
    syncOutput();
  }
  function syncOutput() {
    if (!ctx) return;
    const off = muted || roomGates.size || document.hidden;
    fade(master.gain, off ? 0 : MASTER, off ? 0.025 : 0.06);
    clearTimeout(sleepTimer);
    if (off) {
      silence(effects);
      // Let scheduled sources end and the last reflection die before
      // parking the device. Short in-game silences keep its clock running.
      if (muted || document.hidden) sleepTimer = setTimeout(() => {
        if (ctx.state === 'running' && (muted || document.hidden)) ctx.suspend().catch(() => {});
      }, 1500);
    } else if (started) {
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      loadSamples();
    }
    schedule();
  }

  // recorded foley: each group is a few takes, picked at random and pitched a hair either way
  const SAMPLES = {
    place: ['card-place-1', 'card-place-2', 'card-place-3', 'card-place-4'],
    slide: ['card-slide-1', 'card-slide-2', 'card-slide-3', 'card-slide-4'],
    shove: ['card-shove-1', 'card-shove-2'],
    shuffle: ['card-shuffle'], fan: ['card-fan-1', 'card-fan-2'], pack: ['cards-pack-open-1'],
    chipLay: ['chip-lay-1', 'chip-lay-2', 'chip-lay-3'],
    chipsCollide: ['chips-collide-1', 'chips-collide-2', 'chips-collide-3'],
    chipsStack: ['chips-stack-1', 'chips-stack-2', 'chips-stack-3'],
    chipsHandle: ['chips-handle-1', 'chips-handle-2'],
    dice: ['dice-throw-1', 'dice-throw-2'],
  };
  const bufs = {}, lastTake = {};
  // Start only the common gestures. A group earns one additional
  // recording per use. No burst of simultaneous fetches on the first click.
  const pending = new Set(), queue = [];
  let loading = 0;
  function pump() {
    if (muted || !volumes.effects || document.hidden) return;
    while (queue.length && loading < 2) {
      const k = queue.shift(), file = SAMPLES[k][bufs[k].length];
      loading++;
      fetch(assetURL(`sfx/${file}.wav`), {priority:'low'})
        .then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
        .then(data => ctx.decodeAudioData(data))
        .then(buffer => bufs[k].push(buffer))
        .catch(() => {}) // Synth fallback now. Retry on the next gesture.
        .finally(() => { loading--; pending.delete(k); pump(); });
    }
  }
  function requestTake(k) {
    if (!ctx || muted || !volumes.effects || pending.has(k)) return;
    const list = bufs[k] ||= [];
    if (list.length >= SAMPLES[k].length || (list.length && navigator.connection?.saveData)) return;
    pending.add(k);
    queue.push(k);
    pump();
  }
  function loadSamples() {
    if (!started || muted || !volumes.effects) return;
    if (!navigator.connection?.saveData) {
      for (const k of ['pack','shuffle','slide','place','chipsStack','chipsCollide','chipsHandle']) {
        if (!bufs[k]?.length) requestTake(k);
      }
    }
    pump();
  }
  function play(k, { t = 0, v = 0.6, rate = 1, send = 0, pan = 0, lp = 0 } = {}) {
    if (!started || still || !volumes.effects || muted || roomGates.size || document.hidden) return false;
    requestTake(k);
    const list = bufs[k];
    if (!list.length) return false;
    let i = random() * list.length | 0;
    if (list.length > 1 && i === lastTake[k]) i = (i + 1) % list.length;   // never the same take twice running
    lastTake[k] = i;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = list[i]; src.playbackRate.value = rate * (0.95 + random() * 0.1);
    g.gain.value = v;
    let n = src;
    if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; n.connect(fl); n = fl; }
    route(src, n, g, null, send, pan);
    src.start(ctx.currentTime + t);
    return true;
  }

  function canPlay(bus) {
    if (!started || muted || roomGates.size || document.hidden) return false;
    return bus === musBus ? !bandGates.size && musicOn && volumes.music : !still && volumes.effects;
  }

  function tone({ f, type = 'sine', t = 0, at, a = 0.004, d = 0.3, v = 0.2, bus, send = 0, lp = 0, bend = 0, pan = 0, detune = 0, scoop = 0, hold = 0 }) {
    if (!canPlay(bus)) return;
    const t0 = at != null ? at : ctx.currentTime + t;
    const o = ctx.createOscillator(), g = ctx.createGain();
    if (type === 'upright') o.setPeriodicWave(upright);
    else o.type = type;
    o.frequency.setValueAtTime(f, t0);
    if (scoop) {
      o.detune.setValueAtTime(detune + scoop, t0);
      o.detune.linearRampToValueAtTime(detune, t0 + a + 0.042);
    } else o.detune.value = detune;
    if (bend) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * bend), t0 + a + d);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + a);
    if (hold) g.gain.exponentialRampToValueAtTime(v * 0.38, t0 + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
    let n = o;
    if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; n.connect(fl); n = fl; }
    route(o, n, g, bus, send, pan);
    o.start(t0); o.stop(t0 + a + d + 0.008);
  }

  function noise({ t = 0, at, a = 0.002, d = 0.2, v = 0.2, f0 = 2000, f1, q = 1, type = 'bandpass', bus, send = 0, pan = 0, claps = 0 }) {
    if (!canPlay(bus)) return;
    const t0 = at != null ? at : ctx.currentTime + t;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t0);
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t0 + a + d);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
    // Reuse the same filtered noise and send for a spectator's entire
    // applause pattern. Only the envelope and resonant frequency change.
    let end = t0 + a + d;
    for (let i=1; i<claps; i++) {
      const beat = t0 + i*.21 + random()*.085;
      fl.frequency.setValueAtTime(1100+random()*900,beat);
      g.gain.setValueAtTime(.0001,beat);
      g.gain.exponentialRampToValueAtTime(v,beat+a);
      end = beat+a+d;
      g.gain.exponentialRampToValueAtTime(.0001,end);
    }
    s.connect(fl); route(s, fl, g, bus, send, pan);
    s.start(t0, random() * noiseBuf.duration); s.stop(end + 0.008);
  }

  // vibraphone: sine body + bright 4th partial, a little tremolo shimmer from detune
  function vibe(m, { t = 0, at, v = 0.14, d = 1.1, bus, send = 0.45, pan = 0 } = {}) {
    const f = mtof(m);
    tone({ f, t, at, v, d, bus, send, pan });
    tone({ f, t, at, v: v * 0.35, d: d * 0.8, bus, send, pan, detune: 7 });
    tone({ f: f * 4, t, at, v: v * 0.12, d: d * 0.25, bus, send, pan });
  }
  function bell(f, t = 0, v = 0.1, pan = 0) {
    [[1, 1, 1.4], [2.76, 0.45, 0.8], [5.4, 0.2, 0.4], [8.93, 0.08, 0.2]].forEach(([m, a, d]) =>
      tone({ f: f * m, t, v: v * a, d, send: 0.5, pan }));
  }

  /* ---------------- the house band ---------------- */
  // Upright bass line and rootless four-note voicing, in MIDI pitches.
  const Gm = { bass: [43, 45, 46, 47], keys: [58, 62, 65, 69] };
  const C7 = { bass: [48, 46, 43, 42], keys: [58, 62, 64, 69] };
  const F  = { bass: [41, 45, 48, 49], keys: [57, 60, 64, 67] };
  const D7 = { bass: [50, 48, 45, 44], keys: [60, 64, 66, 71] };
  const Dm = { bass: [38, 41, 45, 48], keys: [57, 60, 64, 65] };
  const Bb = { bass: [46, 41, 43, 45], keys: [57, 60, 62, 65] };
  const Em = { bass: [40, 43, 46, 44], keys: [58, 62, 64, 67] }; // half diminished
  const A7 = { bass: [45, 43, 40, 37], keys: [55, 58, 61, 64] };

  // Each head is two bars. Zeroes are rests. Leave six bars for the
  // rhythm section and occasional replies before bringing the head back.
  const halls = [
    { bpm: 96, bars: [Gm, C7, F, D7], lead: 'piano', head: [70, 0, 69, 67, 64, 67, 0, 0] }, // Copper
    { bpm: 106, bars: [F, Bb, Gm, C7], lead: 'guitar', two: true, head: [69, 72, 74, 72, 65, 0, 62, 65] }, // Belle
    { bpm: 82, bars: [Dm, Gm, Em, A7], lead: 'horn', soft: true, head: [0, 69, 65, 64, 62, 0, 58, 0] }, // Velvet
    { bpm: 112, bars: [Gm, C7, F, Bb], lead: 'vibes', head: [0, 74, 77, 81, 79, 0, 76, 72] }, // Sapphire
    { bpm: 116, bars: [Bb, F, Gm, C7], lead: 'piano', meter: 3, head: [74, 77, 81, 79, 76, 0] }, // Gilded
    { bpm: 90, bars: [Dm, Bb, Em, A7], lead: 'horn', head: [62, 0, 69, 72, 70, 0, 65, 0] }, // Grand
    { bpm: 104, bars: [Gm, A7, Dm, D7], lead: 'guitar', head: [62, 65, 0, 69, 67, 64, 0, 61] }, // After Hours
  ];
  const title = { bpm: 94, bars: [Gm, C7, F, D7], lead: 'vibes', head: [0, 65, 69, 70, 72, 0, 67, 0] };
  const shop = { bpm: 90, bars: [F, D7, Gm, C7], lead: 'guitar', soft: true, two: true };
  const duel = { bpm: 88, bars: [Em, A7, Dm, Dm], lead: 'horn', head: [64, 0, 62, 58, 61, 64, 0, 0] };
  // Midnight Match: a three-beat clock, a descending answer to the opening
  // vibraphone call and a long minor turnaround of its own.
  const midnight = {
    bpm: 86, meter: 3, soft: true, bars: [Dm, Bb, Gm, A7, Dm, Gm, Em, A7],
    lead: 'vibes', head: [69, 74, 76, 77, 0, 74, 70, 69, 0, 67, 64, 61, 62],
  };
  const bossCalls = {
    fog: [67, 65, 0, 62], toll: [60, 0, 60, 65], miser: [69, 65, 64, 62],
    gale: [67, 70, 74, 77], moth: [77, 0, 69], dark: [50, 0, 57, 53],
  };
  let chart = title, boss = null, high = false, beat = 0, next = 0, timer;
  function room({ index = 0, table = 0, boss: id, duel: last, midnight: daily, screen = 'title' } = {}) {
    const song = screen === 'title' ? title : screen === 'shop' ? shop : daily ? midnight :
      last ? duel : halls[index] || halls.at(-1);
    const call = screen === 'play' && !last && !daily ? bossCalls[id] || null : null;
    const stakes = screen === 'play' && table === 1 && !last && !daily;
    if (chart === song && boss === call && high === stakes) return;
    chart = song;
    boss = call;
    high = stakes;
    beat = 0;
    next = 0;
    if (started) {
      // A room change can come between scheduling a note and hearing it
      // (especially when the very first click goes straight into a deal).
      fade(musBus.gain, 0, 0.025);
      silence(instruments);
      musBus.gain.linearRampToValueAtTime(BAND, ctx.currentTime + 0.125);
      schedule();
    }
  }

  // At most one timeout, one beat per wake. A late tab never tries to
  // replay the measures it missed. AudioContext time places the swing notes.
  function schedule() {
    clearTimeout(timer);
    if (!started) return;
    if (muted || roomGates.size || bandGates.size || !musicOn || !volumes.music || document.hidden || ctx.state !== 'running') {
      silence(instruments);
      next = 0;
      return;
    }
    const now = ctx.currentTime;
    if (!next) next = now + 0.13;
    if (next < now) next = now + 0.03;
    if (next <= now + 0.22) {
      const span = 60 / (chart.bpm + (boss ? 8 : high ? 4 : 0));
      playBeat(beat++, next, span);
      next += span;
    }
    timer = setTimeout(schedule, Math.max(35, (next - now - 0.2) * 1000));
  }

  function lead(m, at, voice, vel, pan = 0.32) {
    const f = mtof(m), line = { f, at, bus: musBus, pan, send: 0.4 };
    if (voice === 'horn') {
      // A small lip scoop, then settle into the pitch before letting go.
      const scoop = -18 - 42 * random(), hold = 0.13 + random() * 0.12;
      tone({ ...line, type: 'sawtooth', lp: 930, a: 0.053, d: 0.73, v: 0.045 * vel, scoop, hold });
      tone({ ...line, type: 'triangle', a: 0.045, d: 0.84, v: 0.038 * vel, detune: -5, scoop, hold });
    } else if (voice === 'vibes') {
      vibe(m, { ...line, d: chart === midnight ? 2.2 : 1.15, v: 0.051 * vel });
    } else {
      const guitar = voice === 'guitar';
      tone({ ...line, type: guitar ? 'triangle' : 'sine', lp: 1700, d: guitar ? 0.7 : 1.35, v: 0.071 * vel });
      tone({ ...line, f: f * 2, d: 0.27, v: 0.021 * vel });
    }
  }

  function playBeat(n, at, span) {
    const beats = chart.meter || 4, step = n % beats, bar = Math.floor(n / beats) % 8;
    const chorus = Math.floor(n / (beats * 8)) % 3;
    const { bass, keys } = chart.bars[bar % chart.bars.length];
    // The drummer sits behind the bass. Ease toward straighter eighths
    // at faster tempos and let the soloist lay out over a dangerous hand.
    const swing = at + span * (chart.bpm > 105 ? 0.61 : 0.655);
    const tense = ducked || risk >= 0.45;
    const breakBar = bar === 7 && chorus === 2 && !boss && chart !== midnight;
    const band = { bus: musBus, at };
    const off = step % 2 === 1;
    const soft = chart.soft && !boss;
    // A two-beat bass on the boat, walking quarters on the floor, and
    // beats one and three for waltzes. Vary the pickup into the next bar.
    const two = chart.two || (chorus === 1 && bar < 4 && !boss && !high && beats === 4);
    if (!(two && off) && !(beats === 3 && step === 1) && !(breakBar && step === 2)) {
      const pitch = step === 3 && random() < 0.42 ? chart.bars[(bar + 1) % chart.bars.length].bass[0] - 1 : bass[step];
      const f = mtof(pitch), d = span * (two || beats === 3 ? 1.55 : 1.05);
      const v = (step ? 0.171 : 0.194) * (0.92 + random() * 0.13);
      tone({ ...band, f, type: 'upright', a: 0.007, d, v, hold: d * 0.25, scoop: 14 });
      tone({ ...band, f: f / 2, a: 0.01, d: d * 0.83, v: 0.061 });
      noise({ ...band, d: 0.03, v: 0.025, f0: 900, q: 2 });
    }
    // Brushes and the skip on the ride leave room for the snap of a card.
    if (chart === midnight) {
      tone({ ...band, f: step ? 1060 : 790, d: 0.055, v: 0.029, pan: step === 1 ? -0.31 : 0.31 });
    } else {
      const ride = { ...band, at: at + 0.007 + random() * 0.012, d: 0.35, f0: (soft ? 4800 : 6500) + random() * 800, q: 0.7, pan: 0.45 };
      noise({ ...ride, v: soft ? 0.017 : off ? 0.036 : 0.026 });
      if (off && !tense && !breakBar) noise({ ...ride, at: swing, d: 0.22, v: soft ? 0.012 : 0.021 });
    }
    if (breakBar && step === beats - 1) {
      // Brush across the snare into the returning head.
      noise({ ...band, a: span * 0.94, d: 0.28, v: 0.054, f0: 760, f1: 4200, q: 0.8, pan: -0.44 });
    } else if (random() < (soft ? 0.45 : 0.25)) {
      noise({ ...band, a: 0.12, d: 0.32, v: 0.018, f0: 3100, f1: 1900, q: 0.55, pan: -0.3 });
    }
    if ((boss || high || chart === duel) && off) {
      noise({ ...band, d: 0.13, v: 0.047, f0: 2000, q: 0.8, pan: -0.16 });
      tone({ ...band, f: boss ? 143 : 185, d: 0.12, v: 0.069, bend: 0.8 });
    }
    // Piano comps, with clipped offbeat guitar chords aboard the Belle.
    const strum = chart.two && off;
    const comp = !chart.two && (!step || (off && !tense && random() < 0.48));
    if ((strum || comp) && !(breakBar && step)) {
      const time = !step || strum || beats === 3 ? at : swing;
      // Invert the lower voice on alternate choruses. A small spread
      // between the hands keeps the chord out of the center of the felt.
      const notes = chorus === 1 ? [...keys.slice(1), keys[0] + 12] : keys;
      const spread = strum ? 0.005 : 0.007 + random() * 0.009;
      notes.forEach((m, i) => {
        const key = { ...band, at: time + i * spread, f: mtof(m), pan: -0.49 + i * 0.076 };
        tone({ ...key, v: step ? 0.028 : 0.037, d: strum ? 0.48 : 1.65, type: strum ? 'triangle' : 'sine', send: 0.34 });
        tone({ ...key, f: key.f * 2, v: 0.008, d: 0.35 });
      });
    }
    const phrase = n % (8 * beats);
    if (boss && bar === 0) {
      if (boss[step]) lead(boss[step], at, 'horn', 1.2);
    } else if (tense || breakBar) {
      return;
    } else if (chorus === 1 && chart !== midnight) {
      // Trade two-bar phrases. The answer reverses the contour using
      // the current chord tones, so it works in minor and in waltz time.
      const reply = bar % 4 === 2;
      const voice = reply ? 'guitar' : 'vibes', pan = reply ? -0.23 : 0.37;
      if (bar % 2 === 0) {
        const line = reply ? [3, 2, null, 0] : [0, null, 1, 3];
        const degree = line[step];
        if (degree !== null) lead(keys[degree] + 12, step === 1 || step === 3 ? swing : at,
          voice, step ? 0.64 : 0.81, pan);
      } else if (!step) {
        lead(keys[reply ? 0 : 2] + 12, at, voice, 0.72, pan);
      }
    } else if (chart.head?.[phrase]) {
      const pitch = chart.head[phrase];
      const voice = chorus === 2 && chart !== midnight && !boss ? (chart.lead === 'horn' ? 'piano' : 'horn') : chart.lead;
      lead(pitch, step === 1 && beats === 4 ? swing : at, voice, step ? 0.92 + random() * 0.13 : 1.06);
      if (chart === midnight && step === 2) lead(pitch - 12, swing, 'piano', 0.45, -0.35);
    } else if (bar > 3 && step === 1 && random() < (high ? 0.55 : 0.26)) {
      lead(keys[2] + 12, at, 'vibes', 0.62);
      lead(keys[1] + 12, swing, 'vibes', 0.52);
    }
  }

  function underHit(volume, hold) {
    if (!started || muted || !musicOn || document.hidden || !volumes.effects) return;
    fade(musBus.gain, volume, 0.018);
    musBus.gain.setTargetAtTime(BAND, ctx.currentTime + hold, 0.105);
  }
  let lastCut = -1;
  function applyMusicTone() {
    if (!started) return;
    const cut = Math.round(ducked ? 700 : 15000 - Math.min(1, risk / 0.55) * 12500);
    if (Math.abs(cut - lastCut) > 40) {
      lastCut = cut;
      musFilter.frequency.setTargetAtTime(cut, ctx.currentTime, 0.25);
    }
  }

  function bandLevel() {
    return musicOn && !bandGates.size && !hushed ? (ducked ? 0.55 : 1) * volumes.music / 100 : 0;
  }

  function effectsLevel() {
    return still ? 0 : volumes.effects / 100;
  }

  // Tap the mixed output only while the cabinet is on screen.
  function meter() {
    if (!muted && !ctx?.createAnalyser) return null;
    let node, samples;
    return {
      read() {
        // With a saved mute there is no graph until the player un-mutes
        // from this very panel. Attach on its first audible frame.
        if (!node) {
          if (!ctx?.createAnalyser) return 0;
          node = ctx.createAnalyser();
          node.fftSize = 2048;
          samples = new Float32Array(node.fftSize);
          master.connect(node);
        }
        node.getFloatTimeDomainData(samples);
        let sum = 0;
        for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
        return Math.sqrt(sum / samples.length);
      },
      close() { if (node) master.disconnect(node); },
    };
  }

  return {
    start, prepare, room, meter,
    silenceRoom(name, on) { gate(roomGates, name, !!on); },
    silenceBand(name, on) { gate(bandGates, name, !!on); },

    // The striker belongs to the table. Pitched voices, reflections and
    // the closing brass chord all follow the player's music fader.
    scoreNote({voice, midi, pan, repeat, accent, quick, t = 0}) {
      if (!t) {
        noise({d:.036, f0:accent ? 1800 : 3900, v:.11, q:1.65, pan});
        tone({f:accent ? 154 : 940, d:accent ? .23 : .042, v:accent ? .23 : .041, bend:accent ? .44 : .81});
      }
      if (!canPlay(musBus) || hushed) return;
      const v = (repeat ? .16 : .21) * (quick ? .74 : 1);
      const d = quick ? .27 : accent ? .87 : .56;
      const f = mtof(midi), base = {bus:musBus, f, v, d, t, pan, send:repeat ? .67 : .23};
      switch (voice) {
        case 'brass':
          tone({...base, type:'sawtooth', v:v*.56, lp:f*2.2, a:.027, hold:d*.13, scoop:-73});
          tone({...base, type:'triangle', detune:5, a:.021, scoop:-48});
          break;
        case 'reed':
          tone({...base, type:'square', lp:f*2, v:v*.61, a:.017, hold:d*.1});
          tone({...base, f:f*3, v:v*.13, a:.035, detune:-6});
          break;
        case 'wood':
          tone({...base, type:'upright', d:d*.75});
          tone({...base, f:f*2.98, v:v*.21, d:.086});
          break;
        case 'glass':
          tone({...base, d:d*1.65});
          tone({...base, f:f*2.76, v:v*.24, d:d*.61});
          tone({...base, f:f*5.4, v:v*.09, d:.08});
          break;
        case 'strings':
          tone({...base,type:'triangle',a:.009,hold:d*.13});
          tone({...base,type:'sawtooth',lp:f*2.4,detune:9,v:v*.41,a:.035});
          break;
        default: vibe(midi, base);
      }
      if (accent) {
        tone({...base,f:f/4,type:'upright',d:.42,v:.23});
        tone({...base,f:f*2,t:t+(quick ? .019 : .047),v:.076,d:.39});
      }
    },
    spill(tier, quick) {
      const mix = level();
      if (canPlay()) {
        const takes = quick ? 2 : tier+1-mix;
        for (let i=0;i<takes;i++) {
          play(i%2 ? 'chipsStack' : 'chipsCollide',
            {t:.095+i*.061, pan:(i%2 ? .6 : -.6), rate:.87+.09*i, v:.24});
        }
        if (tier >= 4 && !quick) {
          // Spread a smaller crowd across the full stereo field under load.
          const count = [9,6,4][mix], v = .046*Math.sqrt(9/count);
          for (let i=0;i<count;i++) {
            const x = i/(count-1), pan = x*1.6-.8, t = random()*.21;
            noise({t, a:.19, d:1.55, v, q:3, f0:420+x*768, f1:630+x*1088, send:.74, pan});
            noise({t:t+.14+random()*.1, d:.075, v, f0:1100+random()*900, q:1.4, pan, send:.56, claps:3});
          }
        }
      }
      if (tier < 4 || quick || !canPlay(musBus) || hushed) return;
      const chord = mix === 2 ? [41,53,65,69,79] : [41,53,60,65,69,74,79];
      chord.forEach((m,i) => {
        tone({f:mtof(m),bus:musBus,type:i<2 ? 'upright' : 'sawtooth',lp:1700,
          t:i*.023,a:.045,d:1.4,hold:.21,v:i<2 ? .16 : .065,pan:i/(chord.length-1)-.5,scoop:-36});
      });
    },
    volume(key) { return volumes[key]; },
    setVolume(key, percent) {
      if (!(key in volumes) || !Number.isFinite(percent)) return;
      const previous = volumes[key];
      volumes[key] = Math.max(0, Math.min(100, percent));
      try { localStorage.setItem('sevens.volume.' + key, volumes[key]); } catch {}
      if (!effectsGain) return;
      if (key === 'music') {
        fade(musGain.gain, bandLevel(), 0.025);
        if (!previous || !volumes.music) schedule();
      } else {
        if (!previous && volumes.effects) loadSamples();
        if (!volumes.effects) silence(effects);
        fade(effectsGain.gain, effectsLevel(), 0.025);
      }
    },
    get muted() { return muted; },
    get musicOn() { return musicOn; },
    toggle() {
      muted = !muted;
      try { localStorage.setItem('sevens.mute', muted ? '1' : '0'); } catch (e) {}
      if (!muted && !started) start();
      else syncOutput();
      return muted;
    },
    toggleMusic() {
      musicOn = !musicOn;
      try { localStorage.setItem('sevens.music', musicOn ? '1' : '0'); } catch (e) {}
      if (musGain) fade(musGain.gain, bandLevel(), musicOn ? 0.12 : 0.025);
      schedule();
      return musicOn;
    },
    // The band keeps time below the fader so a Stand can bring it back
    // mid-phrase. A last-card bust cuts the reverb return as well.
    hush(on, silenceRoom = false) {
      if (on !== hushed || silenceRoom) {
        hushed = on;
        if (musGain) fade(musGain.gain, bandLevel(), silenceRoom ? .012 : on ? 1.05 : .58);
      }
      if (still === silenceRoom) return;
      still = silenceRoom;
      if (!effectsGain) return;
      fade(effectsGain.gain, effectsLevel(), still ? .012 : .05);
      if (still) silence(effects);
    },
    rivalNote(midi, t = 0, d = .5, vowel = null) {
      if (!vowel) return vibe(midi, {t, d, v:.08, bus:musBus});
      // A voiced syllable. Round the vowel's resonance to a harmonic
      // of this speaker's pitch, and scoop the partials into tune.
      const f = mtof(midi), resonant = f * Math.max(2, Math.round(vowel / f));
      const voice = {t, d, a:.024, hold:d*.21, scoop:-85, send:.14};
      tone({...voice, f, v:.064, type:'triangle', lp:840});
      tone({...voice, f:f*2, v:.025, detune:-5});
      tone({...voice, f:resonant, v:.032, detune:7, a:.037});
    },
    pulse(force) {
      // Two soft valves. Keep a little of the upper partial for small speakers.
      for (const t of [0, .16]) {
        const f = t ? 66 : 76, v = (t ? .15 : .23) * force;
        tone({f, t, a:.022, d:.23, v, bend:.61});
        tone({f:f*2.5, t, a:.013, d:.13, v:v*.24, bend:.68});
      }
    },
    setRisk(p) { risk = p; applyMusicTone(); },
    duck(on) {
      if (ducked === on) return;
      ducked = on;
      if (musGain && musicOn) fade(musGain.gain, bandLevel(), 0.17);
      applyMusicTone();
    },

    /* ---------- the physical card ---------- */
    hover() { noise({ d: 0.03, v: 0.1, f0: 4200, q: 1.4 }); tone({ f: 1900, type: 'triangle', d: 0.03, v: 0.025 }); },
    click() { tone({ f: 520, type: 'triangle', d: 0.06, v: 0.08, lp: 2400 }); noise({ d: 0.02, v: 0.05, f0: 3000, q: 2 }); },
    slide() { if (!play('slide', { v: 0.5 })) noise({ a: 0.01, d: 0.16, v: 0.16, f0: 2600, f1: 900, q: 0.9 }); },
    land(h = 1) {
      play('place', { v: 0.42 * h, rate: 1.12 });
      noise({ d: 0.05, v: 0.22 * h, f0: 1100, q: 0.6, type: 'lowpass' });
      tone({ f: 120, d: 0.08, v: 0.22 * h, bend: 0.5 });
    },
    flip(big) {
      // the card turning over: only a lift of air. Every transient lives in slam(), which fires on
      // the impact frame, so nothing can land a beat before or after the hit.
      noise({ a: 0.02, d: 0.09, v: big ? 0.16 : 0.11, f0: 900, f1: 4200, q: 0.9 });
    },
    slam(big, k = 1) {
      // the face hitting the felt: paper snap, bright smack, a felt thud in the 200-700Hz band small
      // speakers carry, a papery body, a 160Hz triangle thump that drops, and a sine sub for headphones.
      // k is the punch dial; loudness follows its square root so 2x punch is not 2x volume.
      const m = Math.max(0.65, Math.min(1.4, Math.sqrt(k)));
      play('place', { v: (big ? 1 : 0.85) * m, rate: big ? 0.86 : 0.97 });
      if (big) play('shove', { v: 0.45 * m, rate: 0.8, lp: 2600 });
      noise({ d: 0.012, v: (big ? 0.27 : 0.22) * m, f0: 5600, q: 1.1 });
      noise({ d: 0.018, v: (big ? 0.62 : 0.5) * m, f0: 3400, q: 0.7 });
      noise({ d: 0.075, v: (big ? 0.55 : 0.42) * m, f0: 380, q: 0.8 });
      noise({ d: 0.05, v: (big ? 0.38 : 0.28) * m, f0: 1000, q: 0.6, type: 'lowpass' });
      tone({ f: 160, type: 'triangle', d: big ? 0.18 : 0.13, v: (big ? 0.52 : 0.42) * m, bend: 0.38 });
      tone({ f: 80, d: big ? 0.22 : 0.15, v: (big ? 0.38 : 0.26) * m, bend: 0.6 });
      // the music ducks under the hit and swells back, so the slam owns the moment
      underHit(0.16, 0.055);
      if (big) {
        tone({ f: 52, t: 0.01, d: 0.34, v: 0.36, bend: 0.7 });
        noise({ t: 0.012, d: 0.3, v: 0.07, f0: 1400, f1: 300, q: 0.7, send: 0.4 });
      }
    },
    creak() {
      // card stock bending: a few dry fibre crackles over a faint groan
      const n = 2 + (random() * 3 | 0);
      for (let i = 0; i < n; i++) noise({ t: i * (0.02 + random() * 0.03), d: 0.012 + random() * 0.02, v: 0.22 + random() * 0.12, f0: 1800 + random() * 2600, q: 1.6 });
      tone({ f: 210 + random() * 90, type: 'sawtooth', a: 0.03, d: 0.16, v: 0.018, lp: 900, bend: 1.12 });
    },
    heartbeat(p = 0.5) {
      const v = 0.3 + p * 0.4;
      tone({ f: 62, d: 0.13, v, bend: 0.7 });
      tone({ f: 58, t: 0.17, d: 0.15, v: v * 0.7, bend: 0.7 });
    },
    ladder(i, big) {
      const m = LADDER[Math.min(LADDER.length - 1, Math.max(0, i - 1))];
      vibe(m, { v: big ? 0.17 : 0.13, d: big ? 1.4 : 1 });
      if (big) vibe(m + 7, { t: 0.06, v: 0.08, d: 1.2 });
    },
    closeCall() { bell(1567.98, 0.05, 0.055, -0.13); bell(2093, 0.14, 0.045, 0.13); },
    closeShave() {
      // Air slips past the card. A low grace note slides up into the
      // answer, leaving the top register for the card's own ladder note.
      noise({ t: 0.036, a: 0.09, d: 0.21, v: 0.12, f0: 2400, f1: 760, q: 0.7, pan: -0.35 });
      tone({ f: mtof(64), t: 0.09, type: 'triangle', a: 0.025, d: 0.25, v: 0.094, scoop: -73, pan: -0.19 });
      vibe(65, { t: 0.23, v: 0.108, d: 1.44, pan: 0.22 });
    },
    gambit(name) {
      // Dealer knocks, player answers. A clipped run for the blitz,
      // descending fourth for steady, bright sixth for the bounty.
      const notes = name === 'blitz' ? [57, 60, 63, 66] : name === 'bounty' ? [60, 64, 69] : [65, 60];
      const pace = name === 'blitz' ? 0.061 : 0.11;
      play(name === 'bounty' ? 'chipsStack' : 'chipLay', { v: 0.46, rate: 0.92, pan: -0.22 });
      tone({ f: 153, d: 0.14, v: 0.24, bend: 0.62 });
      notes.forEach((m, i) => vibe(m, { t: 0.055 + i * pace, v: 0.092, pan: -0.2 + i * 0.15,
        d: i === notes.length - 1 ? 1.32 : 0.52 }));
    },
    // Each suit asks at a different pitch. A match resolves up a fifth,
    // a miss falls a semitone. Storing and retrieving use opposite gestures.
    call(suit) {
      callPitch = ({ coin: 65, key: 69, flame: 72, eye: 74 })[suit] || 65;
      play('chipLay', { v: 0.28, rate: 1.15 });
      vibe(callPitch, { v: 0.09, d: 0.68 });
    },
    called(won) {
      if (won) {
        vibe(callPitch, { v: 0.078, d: 0.58 });
        vibe(callPitch + 7, { t: 0.095, v: 0.092, d: 1.1 });
      } else {
        tone({ f: mtof(callPitch - 12), type: 'triangle', d: 0.26, v: 0.082 });
        tone({ f: mtof(callPitch - 13), type: 'triangle', t: 0.09, d: 0.34, v: 0.067 });
      }
    },
    pocket() {
      play('slide', { v: 0.36, rate: 0.89, lp: 2700, pan: -0.25 });
      vibe(65, { v: 0.06, d: 0.48 });
      vibe(60, { v: 0.072, t: 0.085, d: 0.56, pan: -0.25 });
    },
    pocketReturn() {
      play('place', { v: 0.29, rate: 1.14, pan: -0.25 });
      vibe(60, { v: 0.065, d: 0.44, pan: -0.25 });
      vibe(65, { v: 0.08, t: 0.085, d: 0.7 });
    },
    /* ---------- the gambler's noises ---------- */
    reveal() {
      // a special rising into the light: an airy swell under a glassy shimmer
      noise({ a: 0.18, d: 0.5, v: 0.1, f0: 600, f1: 5200, q: 0.7, send: 0.5 });
      [84, 88, 91, 96].forEach((m, i) => tone({ f: mtof(m), t: 0.05 + i * 0.045, d: 0.6, v: 0.035, send: 0.5 }));
      tone({ f: 90, a: 0.06, d: 0.5, v: 0.2, bend: 1.4 });
    },
    ride() {
      // shoving the stake forward: a chip slide, then a snare roll that hangs in the air
      this.chips(6);
      for (let i = 0; i < 14; i++) noise({ t: 0.12 + i * 0.035, d: 0.03, v: 0.06 + i * 0.012, f0: 2400, q: 0.9 });
      tone({ f: 98, t: 0.1, a: 0.3, d: 0.5, v: 0.14, type: 'triangle', bend: 1.5 });
    },
    toss() {
      // a thumb-flicked coin: the ping off the nail, then it rings as it spins
      tone({ f: 3520, d: 0.05, v: 0.08, type: 'triangle' });
      for (let i = 0; i < 9; i++) tone({ f: i % 2 ? 2637 : 3136, t: 0.06 + i * 0.075, d: 0.06, v: 0.05 - i * 0.004 });
    },
    sneak() {
      // cloth on cloth: a card slipping up a cuff
      noise({ a: 0.03, d: 0.16, v: 0.13, f0: 1600, f1: 700, q: 0.6, pan: 0.3 });
      noise({ t: 0.1, a: 0.01, d: 0.08, v: 0.07, f0: 3200, q: 1, pan: 0.4 });
    },
    caught() {
      // a pit boss's whistle and the room going quiet
      tone({ f: 2350, type: 'square', a: 0.01, d: 0.22, v: 0.05, lp: 4000 });
      tone({ f: 2350, type: 'square', t: 0.28, a: 0.01, d: 0.5, v: 0.05, lp: 4000, bend: 0.97 });
      tone({ f: 55, t: 0.05, d: 0.9, v: 0.5, bend: 0.5 });
      [43, 44].forEach((m, i) => tone({ f: mtof(m), type: 'sawtooth', t: 0.1, a: 0.02, d: 1.1, v: 0.08, lp: 800, detune: i * 12 }));
    },
    lever() {
      // the bandit's arm coming down, and its gears catching
      tone({ f: 140, type: 'sawtooth', d: 0.18, v: 0.07, lp: 700, bend: 0.6 });
      for (let i = 0; i < 4; i++) noise({ t: 0.04 + i * 0.03, d: 0.02, v: 0.2, f0: 1400, q: 2 });
      tone({ f: 70, t: 0.16, d: 0.2, v: 0.35, bend: 0.5 });
    },
    reel() { noise({ d: 0.015, v: 0.07, f0: 2600 + random() * 600, q: 2.5 }); },
    reelStop(i = 0) {
      tone({ f: 110, d: 0.12, v: 0.3, bend: 0.6 }); noise({ d: 0.03, v: 0.22, f0: 1600, q: 1.2 });
      bell([1318.5, 1567.98, 1975.5][i] || 1318.5, 0.02, 0.05);
    },
    special(kind) {
      if (kind === 'ward') { bell(1318.5, 0, 0.1); bell(1975.5, 0.09, 0.06); }
      else if (kind === 'coin') this.toss();
      else if (kind === 'ride') { this.chips(4); vibe(79, { t: 0.05, v: 0.12 }); vibe(86, { t: 0.12, v: 0.1 }); }
      else if (kind === 'double') { play('dice', { v: 0.55 }); tone({ f: 220, type: 'sawtooth', d: 0.25, v: 0.08, lp: 1800 }); vibe(77, { t: 0.04, v: 0.14 }); vibe(84, { t: 0.1, v: 0.12 }); }
      else if (kind === 'tip') this.coin(3);
      else { this.chips(5); vibe(74, { v: 0.12 }); }
    },
    chips(n = 4) {
      const real = play(n > 6 ? 'chipsHandle' : 'chipsStack', { v: Math.min(0.85, 0.4 + n * 0.05) });
      if (real && n > 3) play('chipsCollide', { t: 0.05 + random() * 0.04, v: 0.35 });
      if (real) n = Math.ceil(n / 3);
      for (let i = 0; i < n; i++) {
        const t = i * 0.045 + random() * 0.02;
        noise({ t, d: 0.03, v: 0.32, f0: 3000 + random() * 1500, q: 2.2 });
        tone({ f: 2400 + random() * 900, t, d: 0.05, v: 0.06 });
      }
    },
    coin(n = 1) {
      for (let i = 0; i < Math.min(n, 6); i++) {
        tone({ f: 2093, t: i * 0.07, d: 0.18, v: 0.05 });
        tone({ f: 3136, t: i * 0.07 + 0.025, d: 0.25, v: 0.04 });
      }
    },
    ward() { bell(1318.5, 0, 0.1); bell(1760, 0.1, 0.08); noise({ d: 0.5, v: 0.05, f0: 900, f1: 4000, q: 2 }); },
    bust() {
      // a hit of brass, a crash, and the floor dropping out
      [40, 46, 51, 52].forEach((m, i) => tone({ f: mtof(m), type: 'sawtooth', a: 0.01, d: 0.9, v: 0.09, lp: 1400, detune: i * 6 - 9, bend: 0.94 }));
      noise({ d: 1.3, v: 0.3, f0: 5000, f1: 300, q: 0.4, type: 'lowpass', send: 0.4 });
      tone({ f: 70, d: 0.6, v: 0.6, bend: 0.4 });
      tone({ f: mtof(52), type: 'sawtooth', t: 0.25, d: 0.9, v: 0.07, lp: 900, bend: 0.5 });
    },
    stamp() { tone({ f: 80, d: 0.18, v: 0.5, bend: 0.5 }); noise({ d: 0.09, v: 0.3, f0: 600, q: 0.7, type: 'lowpass' }); },
    tumble() {
      for (let i = 0; i < 7; i++) noise({ t: 0.18 + i * 0.06 + random() * 0.05, d: 0.05, v: 0.22, f0: 1600 + random() * 1200, q: 1 });
    },
    tick(i, kind) {
      const m = LADDER[Math.min(LADDER.length - 1, Math.floor(i / 1.5))] + (kind === 'chips' ? 0 : 12);
      tone({ f: mtof(m), type: 'triangle', d: 0.18, v: 0.2, lp: 5000 });
      noise({ d: 0.025, v: 0.16, f0: 4200, q: 2 });
      if (kind !== 'chips') tone({ f: mtof(m + 7), t: 0.02, d: 0.22, v: 0.09 });
    },
    xmult() { tone({ f: 140, d: 0.25, v: 0.35, bend: 0.5 }); noise({ d: 0.12, v: 0.15, f0: 1800, q: 1 }); bell(1760, 0.02, 0.06); },
    charm() {
      // a knuckle-rap on the felt, then a bright two-note ping
      tone({ f: 170, d: 0.09, v: 0.22, bend: 0.6 }); noise({ d: 0.02, v: 0.16, f0: 2400, q: 1.5 });
      tone({ f: 880, type: 'triangle', t: 0.01, d: 0.14, v: 0.14, send: 0.2 }); tone({ f: 1320, t: 0.05, d: 0.18, v: 0.1, send: 0.25 });
    },
    register(k = 0.5) {
      if (!canPlay()) return;
      if (globalThis.Flow?.rushing) {
        // A single bright till stroke replaces the usual second bell and roll.
        tone({f:2093,t:.028,d:.34,v:.11+k*.05,send:.3});
        tone({f:2637,t:.067,d:.25,v:.075,send:.3});
        if (!play('chipsStack',{v:.5})) noise({d:.066,v:.19,f0:2400});
        return;
      }
      noise({ d: 0.06, v: 0.2, f0: 1200, q: 1 });
      bell(2093, 0.05, 0.1 + k * 0.05); bell(2637, 0.12, 0.08 + k * 0.05);
      this.chips(6 + Math.round(k * 6));
    },
    ignite() {
      // the hand now beats the house: a rush of air catching, a low thump, three rising bells
      noise({ a: 0.08, d: 0.34, v: 0.15, f0: 500, f1: 3800, q: 0.8, send: 0.3 });
      tone({ f: 150, type: 'triangle', d: 0.22, v: 0.26, bend: 0.5 });
      bell(1318.5, 0.08, 0.09); bell(1975.5, 0.16, 0.08); bell(2637, 0.24, 0.07);
    },
    jackpot() {
      // Fan the payout across the table. Let the high chinks tail off
      // before the final two notes of the arpeggio ring out.
      for (let i = 0; i < 8; i++) tone({ f: i % 2 ? 2093 : 1568, t: i * 0.052, d: 0.12,
        v: 0.053 - i * 0.004, type: 'triangle', pan: 0.34 - i * 0.1 });
      [65, 69, 72, 77, 81, 84].forEach((m, i) => vibe(m, { t: 0.1 + i * 0.07, v: 0.12, d: 1.6, pan: -0.33 + i * 0.13 }));
      this.chips(7);
    },
    win() {
      // Resolve the daily clock motif, or answer the dealer in D major.
      const cadence = chart === midnight ? [69, 74, 76, 77, 81, 86] :
        chart === duel ? [62, 66, 69, 74, 78] : [65, 69, 72, 76, 79];
      cadence.forEach((m, i) => vibe(m, { t: i * 0.09, v: 0.12, d: 2 }));
      bell(chart === midnight || chart === duel ? mtof(86) : 2093, 0.5, 0.08);
      this.chips(10);
    },
    lose() {
      // The band drops away under the trombone.
      underHit(0.04, 1.75);
      [[58, 0], [57, 0.4], [56, 0.8], [55, 1.2]].forEach(([m, t], i) =>
        tone({ f: mtof(m - 12), type: 'sawtooth', t, a: 0.05, d: i === 3 ? 1.6 : 0.42, v: 0.09, lp: 900, bend: i === 3 ? 0.94 : 1, send: 0.4 }));
    },
    buy() { play('chipLay', { v: 0.6 }); this.chips(4); vibe(77, { t: 0.03, v: 0.1 }); vibe(81, { t: 0.1, v: 0.1 }); },
    sell() { this.coin(2); },
    deny() { tone({ f: 196, type: 'square', d: 0.1, v: 0.05, lp: 900 }); tone({ f: 185, type: 'square', t: 0.08, d: 0.14, v: 0.05, lp: 900 }); },
    shuffle() { if (!play('shuffle', { v: 0.42 })) for (let i = 0; i < 9; i++) noise({ t: i * 0.04, d: 0.05, v: 0.16, f0: 3800, f1: 2000, q: 0.8 }); },
    fan() { if (!play('fan', { v: 0.5 })) noise({a:.045,d:.32,v:.16,f0:800,f1:4300}); },
    pack() {
      if (play('pack', { v: 0.55 })) return;
      noise({a:.025,d:.22,v:.19,f0:5100,f1:1700});
      noise({t:.084,d:.13,v:.25,f0:2700,f1:5900});
    },
    intro() {
      this.shuffle();
      if (chart === midnight || chart === duel || boss) {
        tone({ f: 73.42, t: 0.05, a: 0.08, d: 0.85, v: 0.13, bend: 0.98 });
      } else {
        vibe(72, { t: 0.3, v: 0.085 });
        vibe(77, { t: 0.42, v: 0.085 });
      }
    },
  };
})();

;
'use strict';

// One frame clock for the room, table and effects. Nothing here decides
// which cards are dealt, how they score, or which choices are available.
window.Flow = (() => {
  const html = document.documentElement, root = document.getElementById('root');
  const collect = document.getElementById('btnCollect');
  const key = 'sevens.quality', options = ['auto','full','lean'];
  let mode = 'auto';
  try {
    const saved = localStorage.getItem(key);
    if (options.includes(saved)) mode = saved;
  } catch {}
  // iOS has a shared memory budget for the page and its GPU surfaces.
  // Waiting for missed frames can be too late during the first table reveal.
  const mobileApple = html.classList.contains('mobile-apple');
  const starter = mobileApple ? 2 : navigator.connection?.saveData || navigator.deviceMemory <= 2 ? 1 : 0;
  let level = -1, covered = false, idle = false, moving = false, recent = performance.now();
  let sample = 0, frames = 0, missed = 0, headroom = 0;
  let counting = false, rushing = false, release = null;
  function reset() { sample = frames = missed = headroom = 0; }
  function change(value) {
    if (level === value) return;
    level = value;
    html.dataset.quality = ['full','balanced','lean'][level];
    dispatchEvent(new Event('sevens-quality'));
  }
  function choose(value) {
    if (!options.includes(value)) return;
    mode = value;
    reset();
    try { localStorage.setItem(key,mode); } catch {}
    change(mode==='auto' ? starter : mode==='lean' ? 2 : 0);
  }
  change(mode==='auto' ? starter : mode==='lean' ? 2 : 0);
  function wake() {
    recent = performance.now();
    if (idle) { idle = false; delete html.dataset.idle; dispatchEvent(new Event('sevens-wake')); }
  }
  for (const type of ['pointerdown','pointermove','pointerup','keydown','wheel','resize']) {
    addEventListener(type,wake,{passive:true,capture:true});
  }
  function cover() {
    const next = document.hidden || root.inert || !!document.querySelector('.overlay.on,dialog[open]');
    if (next===covered) return;
    covered = next;
    reset(); wake();
    html.toggleAttribute('data-covered',covered);
    dispatchEvent(new Event('sevens-cover'));
  }
  const observer = new MutationObserver(cover);
  observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  observer.observe(root,{attributes:true,attributeFilter:['inert','data-screen']});
  document.querySelectorAll('.overlay').forEach(el=>observer.observe(el,{attributes:true,attributeFilter:['class']}));
  document.addEventListener('visibilitychange',cover);
  document.addEventListener('close',cover,true);
  cover();
  // Long tasks and a background tab shouldn't set the quality level.
  // Measure unthrottled refresh intervals, never our own idle cadence.
  function frame(now, delta, playing) {
    if (playing && !covered) recent = now;
    // Ambient loops hold their pose while a card or score is moving. Leave them
    // held between the beats of one turn instead of toggling the whole room.
    const stirring = !covered && (playing || moving && now-recent<650);
    if (moving!==stirring) {
      moving = stirring;
      html.toggleAttribute('data-moving',moving);
      if (moving) window.Rooms?.hold(true);
    }
    const resting = now-recent >= (covered ? 900 : 2100);
    if (idle!==resting) {
      idle = resting;
      html.toggleAttribute('data-idle',idle);
      if (idle) window.Rooms?.hold(false);
    }
    if (mobileApple || mode!=='auto' || covered || idle || delta<=0 || delta>700) return;
    sample += delta;
    frames++;
    if (delta>25) missed++;
    if (sample<850 || frames<5) return;
    const strain = missed / frames;
    if (strain>.26) {
      // Reduce the decorative load promptly on software renderers.
      change(Math.min(2,level+(sample/frames>45 ? 2 : 1)));
      headroom = 0;
    } else if (!idle && strain<.07 && sample/frames<18.5) {
      headroom += sample;
      if (headroom>8000) { change(Math.max(0,level-1)); headroom=0; }
    } else if (strain>=.07) headroom=0;
    sample = frames = missed = 0;
  }

  // Only presentation waits can be interrupted. The scorer and settlement
  // each execute once, even when the player double-taps Collect.
  function startCount() {
    counting = true; rushing = false; wake();
    collect.disabled = false;
    collect.hidden = false;
    root.setAttribute('data-counting','');
  }
  function wait(ms) {
    if (rushing) return Promise.resolve();
    return new Promise(resolve => {
      const done = () => { clearTimeout(timer); release = null; resolve(); };
      const timer = setTimeout(done,ms);
      release = done;
    });
  }
  function rush() {
    if (!counting || rushing || covered) return;
    rushing = true;
    collect.disabled = true;
    for (const coin of document.querySelectorAll('#pops .tosscoin')) {
      for (const a of coin.getAnimations()) a.finish();
    }
    release?.();
  }
  function endCount() {
    counting = rushing = false;
    collect.hidden = true;
    root.removeAttribute('data-counting');
  }
  collect.addEventListener('click',rush);
  document.addEventListener('keydown',event=>{
    if (!counting || covered || event.key!=='Enter' || event.ctrlKey || event.altKey || event.metaKey ||
        event.defaultPrevented || event.target.closest?.('button:enabled') && event.target!==collect) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) rush();
  },true);
  return {mobileApple, frame, wake, choose, startCount, endCount, wait,
    get level(){return level;}, get mode(){return mode;}, get idle(){return idle;},
    get covered(){return covered;}, get rushing(){return rushing;}};
})();

;
'use strict';
/* =====================================================================
   HOUSE OF SEVENS — stage, camera, spring physics, particles, pops.
   A 1600×900 stage turns upright on phones, with more felt on tall screens.
   ===================================================================== */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
let REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
try {
  const savedMotion = localStorage.getItem('sevens.reduced');
  if (savedMotion !== null) REDUCED = savedMotion === '1';
} catch {}
document.documentElement.classList.toggle('sevens-reduced', REDUCED);
// one dial for how hard every hit lands (0.5 = gentle, 1 = house default, 2 = brutal); the ` key opens it
let PUNCH = 1;
try {
  const stored = parseFloat(localStorage.getItem('sevens.punch'));
  if (stored >= 0.5 && stored <= 2) PUNCH = stored;
} catch {}
const easeOutBack = (k, s = 1.5) => 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
const easeOut3 = k => 1 - Math.pow(1 - k, 3);

const V = { W: 1600, H: 900, s: 1, ox: 0, oy: 0 };
const Mouse = { x: -9999, y: -9999 };

function fitStage() {
  const upright = innerWidth < innerHeight;
  V.W = upright ? 880 : 1600;
  // Allocate tall phones' vertical space to the deal before scaling. Keep
  // one coordinate system for DOM controls, card springs and WebGL props.
  V.extra = upright ? clamp(Math.floor(innerHeight * V.W / innerWidth) - 1560, 0, 500) : 0;
  V.H = upright ? 1560 + V.extra : 900;
  document.documentElement.classList.toggle('portrait', upright);
  document.documentElement.classList.toggle('roomy', V.extra >= 60);
  const root = $('#root');
  root.style.setProperty('--extra-height', V.extra + 'px');
  root.style.width = V.W + 'px';
  root.style.height = V.H + 'px';
  const s = Math.min(innerWidth / V.W, innerHeight / V.H);
  document.documentElement.classList.toggle('wide-phone', !upright && s < .66);
  root.style.setProperty('--touch', Math.min(124, Math.ceil(44 / s)) + 'px');
  V.s = s; V.ox = (innerWidth - V.W * s) / 2; V.oy = (innerHeight - V.H * s) / 2;
  // The scenery runs past the 16:9 stage to the edges of the window. These are
  // the margins outside it in stage pixels, and the scale that covers it all.
  const bx = s > 0 ? Math.max(0, V.ox/s) : 0, by = s > 0 ? Math.max(0, V.oy/s) : 0;
  root.style.setProperty('--bx', bx.toFixed(1) + 'px');
  root.style.setProperty('--by', by.toFixed(1) + 'px');
  root.style.setProperty('--bx-n', bx.toFixed(1));
  root.style.setProperty('--by-n', by.toFixed(1));
  root.style.setProperty('--cover', Math.max(1 + bx/800, 1 + by/450).toFixed(4));
  if (Flow.mobileApple && s > 0) {
    // Cover only the real letterbox around the scaled table, not three
    // stage widths and heights of transparent modal backing.
    root.style.setProperty('--curtain', -Math.ceil(V.oy/s) + 'px ' + -Math.ceil(V.ox/s) + 'px');
  }
  $('#root').style.transform = `translate(${V.ox}px,${V.oy}px) scale(${s})`;
  FX.resize();
}
// the stage is a fixed scaled box: never let focus or scrollIntoView shift the page under it
addEventListener('scroll', e => {
  if (scrollX || scrollY) scrollTo(0, 0);
  const t = e.target;
  if (t && t.id && /^(root|cam|table|playArea|shop|title|panel)$/.test(t.id)) { t.scrollTop = 0; t.scrollLeft = 0; }
}, true);
addEventListener('pointermove', e => { Mouse.x = (e.clientX - V.ox) / V.s; Mouse.y = (e.clientY - V.oy) / V.s; });
addEventListener('pointerleave', () => { Mouse.x = Mouse.y = -9999; });

/* Position of an element in stage coordinates, ignoring transforms (so camera shake never leaks in). */
function posOf(el) {
  const cam = $('#cam');
  let x = 0, y = 0, n = el;
  while (n && n !== cam) {
    x += n.offsetLeft; y += n.offsetTop;
    n = n.offsetParent;
    if (n && n !== cam) { x += n.clientLeft; y += n.clientTop; }
  }
  const w = el.offsetWidth, h = el.offsetHeight;
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
}
/* client rect -> stage coordinates (includes transforms) */
function stageRect(el) {
  const r = el.getBoundingClientRect();
  return { x: (r.left - V.ox) / V.s, y: (r.top - V.oy) / V.s, w: r.width / V.s, h: r.height / V.s };
}

/* ---------------- camera: trauma shake + cinematic push-in ---------------- */
const Cam = (() => {
  let trauma = 0, zoom = 1, zoomT = 1, fx = 800, fy = 450, t = 0;
  // kick: a damped drop-and-rebound, so a slap reads as one heavy thud rather than a rattle.
  // Solved exactly (not stepped), so the full drop is on screen the frame after the hit,
  // and its clock runs on game time, so the hit-stop holds the table at the bottom of the slap.
  let kx = 0, ky = 0, kAge = 9, pz = 0, pAge = 9;
  let camEl = null, lastTf = '', lastOrg = '';
  const kickAt = a => Math.exp(-a / 0.07) * Math.cos(a * 28.6);
  return {
    shake(a) { trauma = Math.min(1, trauma + a * (REDUCED ? 0.2 : 1)); },
    kick(x, y) {
      const m = REDUCED ? 0.25 : 1, k = kickAt(kAge);
      kx = kx * k + x * m; ky = ky * k + y * m; kAge = 0;
    },
    // punch: a sharp push-in on a hit that springs back out, same curve and clock as the kick
    punch(a, x, y) {
      if (REDUCED) return;
      if (x != null && Math.abs(zoom - 1) < 0.01) { fx = x; fy = y; }
      pz = pz * kickAt(pAge) + a; pAge = 0;
    },
    zoom(z, x, y) {
      zoomT = REDUCED ? 1 : z;
      if (x != null && Math.abs(zoom - 1) < 0.01) { fx = x; fy = y; }
    },
    update(dt, game = dt) {
      camEl = camEl || $('#cam');
      t += dt;
      trauma = Math.max(0, trauma - dt * 1.5);
      zoom += (zoomT - zoom) * (1 - Math.exp(-dt * 5));
      // Any camera move redraws the whole window. Finish each one as soon as
      // what remains is under half a pixel at the edge of the table.
      if (Math.abs(zoomT - zoom) < .0006) zoom = zoomT;
      const s = trauma < .13 ? 0 : trauma * trauma;
      const sx = s * 26 * (Math.sin(t * 53.1) * 0.6 + Math.sin(t * 97.3 + 1.7) * 0.4);
      const sy = s * 20 * (Math.sin(t * 61.7 + 0.5) * 0.6 + Math.sin(t * 89.9 + 2.9) * 0.4);
      const sr = s * 2.2 * Math.sin(t * 41.3 + 0.9);
      const k = kAge < 0.4 && Math.hypot(kx, ky) * Math.exp(-kAge / .07) > .4 ? kickAt(kAge) : 0; kAge += game;
      const zp = pAge < 0.4 && Math.abs(pz) * Math.exp(-pAge / .07) > .0005 ? pz * kickAt(pAge) : 0; pAge += game;
      const ox = kx * k, oy = ky * k, scale = zoom * (1 + zp), level = !s && scale === 1;
      const org = `${fx}px ${fy}px`;
      // A plain knock stays on pixel boundaries, so nothing is resampled. A
      // busy GPU never rotates the table, and leaves the 3D tilt to each card.
      const tf = level || Flow.level === 2
        ? `translate3d(${Math.round((sx+ox)*V.s)/V.s}px,${Math.round((sy+oy)*V.s)/V.s}px,0)`
        : `translate(${(sx + ox).toFixed(2)}px,${(sy + oy).toFixed(2)}px) rotate(${sr.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
      if (org !== lastOrg) { lastOrg = org; camEl.style.transformOrigin = org; }
      if (tf !== lastTf) { lastTf = tf; camEl.style.transform = tf; }
    },
  };
})();

/* ---------------- tension: darkens the room while you wait on a card ---------------- */
const Tension = (() => {
  let v = 0, tv = 0, el = null, last = '';
  return {
    to(x, fx, fy) {
      tv = x;
      if (fx != null) { const el = $('#tension'); el.style.setProperty('--fx', (V.ox + fx * V.s).toFixed(0) + 'px'); el.style.setProperty('--fy', (V.oy + fy * V.s).toFixed(0) + 'px'); }
    },
    update(dt) {
      v += (tv - v) * (1 - Math.exp(-dt * 6));
      if (Math.abs(v - tv) < 0.002) v = tv;
      const o = v.toFixed(3);
      if (o !== last) { last = o; (el = el || $('#tension')).style.opacity = o; }
    },
    get value() { return v; },
  };
})();

/* ---------------- spring bodies (cards, charms) ---------------- */
let zTop = 10;
class Body {
  constructor(el, o) {
    this.el = el;
    this.tiltEl = el.querySelector('.c-tilt');
    this.flipEl = el.querySelector('.c-flip');
    this.shEl = el.querySelector('.c-shadow');
    this.artEl = el.querySelector('.c-back .art');
    this.flapEl = el.querySelector('.c-back .flap');
    this.w = o.w; this.h = o.h;
    this.x = this.tx = o.x; this.y = this.ty = o.y;
    this.r = this.tr = o.r || 0; this.s = this.ts = o.s ?? 1;
    this.vx = this.vy = this.vr = this.vs = 0;
    this.sq = this.vsq = 0;   // impact impulse for rocking about the long edge
    this.k = 190; this.c = 19;
    this.f = o.f ?? 1; this.fa = null; this.flipLift = 0;
    this.lift = 0; this.liftT = 0; this.ax = 0; this.ay = 0;
    this.peel = 0; this._peel = -1;
    this.trem = 0; this.sway = o.sway ?? 1; this.ph = Math.random() * 6.28;
    this.mode = 'spring'; this.hoverable = o.hoverable ?? true; this.draggable = o.draggable ?? false;
    this.z = o.z ?? ++zTop; this._z = -1; this._hov = false;
    this.alive = true;
    Phys.add(this);
    Flow.wake();
  }
  to(x, y, r, s) { this.tx = x; this.ty = y; if (r != null) this.tr = r; if (s != null) this.ts = s; return this; }
  place(x, y, r, s) { this.to(x, y, r, s); this.x = x; this.y = y; if (r != null) this.r = r; if (s != null) this.s = s; this.vx = this.vy = 0; return this; }
  kick(vx = 0, vy = 0, vr = 0, vs = 0) { this.vx += vx; this.vy += vy; this.vr += vr; this.vs += vs; return this; }
  pop(amt = 0.22, spin = 9) { this.s += amt; this.vr += (Math.random() < 0.5 ? -1 : 1) * spin * 22; this.vy -= 260; return this; }
  flipTo(to, dur = 0.2, onMid) {
    return new Promise(res => {
      this.fa = { from: this.f, to, t: 0, dur, mid: false, onMid: onMid || res, res: onMid ? res : null };
    });
  }
  flash(cls = 'flash') {
    const e = this.el;
    // Only an already running flash needs a layout flush to restart it.
    if (e.classList.contains(cls)) { e.classList.remove(cls); void e.offsetWidth; }
    e.classList.add(cls);
    setTimeout(() => e.classList.remove(cls), 600);
  }
  fall(vx = rand(-380, 380), vy = rand(-1100, -500), vr = rand(-720, 720)) {
    this.mode = 'free'; this.vx = vx; this.vy = vy; this.vr = vr; this.hoverable = false; this.trem = 0;
  }
  fly(x, y, r = 0, s = 0.4, then = 'destroy', ms = 420) {
    this.hoverable = false; this.k = 140; this.c = 16; this.to(x, y, r, s);
    setTimeout(() => { if (then === 'destroy') this.destroy(); }, ms);
  }
  destroy() { if (!this.alive) return; this.alive = false; Phys.remove(this); this.el.remove(); }

  update(dt, T) {
    const hovered = Phys.hover === this;
    // Once the pose is below display precision, leave the material, shadow
    // and transforms untouched. Direct kicks, flips, stamps and drag all wake it.
    if (this.resting && this.mode === 'spring' && !hovered && !this._hov && !this.fa &&
      !this.liftT && !this.trem && !this.peel && !this.sq && !this.vsq &&
      this.z===this._z && this.tx===this.x && this.ty===this.y && this.ts===this.s &&
      this.tr===this.r && !this.vx && !this.vy && !this.vs && !this.vr &&
      this._front?.parentNode && this.restF===this.f && this.restMotion===REDUCED && this.restLevel===Flow.level) return;
    this.resting = false;
    if (this.mode === 'free') {
      this.vy += 2700 * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.r += this.vr * dt;
      if (this.y > V.H + 400) { this.destroy(); return; }
    } else {
      const drag = Phys.drag === this;
      const tx = drag ? Mouse.x + this.dox : this.tx, ty = drag ? Mouse.y + this.doy : this.ty;
      const k = drag ? 1100 : this.k, c = drag ? 57 : this.c, n = Math.max(2,Math.ceil(dt * 96)), h = dt / n;
      for (let i = 0; i < n; i++) {
        this.vx += (k * (tx - this.x) - c * this.vx) * h; this.x += this.vx * h;
        this.vy += (k * (ty - this.y) - c * this.vy) * h; this.y += this.vy * h;
        this.vr += (230 * (this.tr - this.r) - 17 * this.vr) * h; this.r += this.vr * h;
        this.vs += (420 * (this.ts - this.s) - 26 * this.vs) * h; this.s += this.vs * h;
      }
    }
    // Damp the rebound on game time, so a hit-stop holds the impact.
    if (this.sq || this.vsq) {
      const n = Math.max(1, Math.ceil(dt * 96)), hq = dt / n;
      for (let i = 0; i < n; ++i) {
        this.vsq += (-620 * this.sq - 19 * this.vsq) * hq; this.sq += this.vsq * hq;
      }
      if (Math.abs(this.sq) + Math.abs(this.vsq) < 0.002) this.sq = this.vsq = 0;
    }
    const hov = Phys.hover === this;
    const drag = Phys.drag === this;
    const lt = REDUCED ? 0 : this.liftT + (drag ? .85 : hov ? .30 : 0);
    this.lift += (lt - this.lift) * (1 - Math.exp(-dt * (lt < this.lift ? 23 : 16)));
    // Grab at the original contact point. Movement of the pointer relative
    // to the lagging centre should never change which edge is pinched.
    let ax = 0, ay = 0;
    if (hov && this.mode !== 'free') {
      const dx = drag ? -this.dox : Mouse.x - this.x, dy = drag ? -this.doy : Mouse.y - this.y;
      const a = -this.r * Math.PI / 180;
      const lx = clamp((dx * Math.cos(a) - dy * Math.sin(a)) / (this.w * this.s / 2), -1, 1);
      const ly = clamp((dx * Math.sin(a) + dy * Math.cos(a)) / (this.h * this.s / 2), -1, 1);
      ax = -ly * 12; ay = lx * 15;
      this._mx = lx * 50 + 50; this._my = ly * 50 + 50;
    }
    // Bank while crossing the table. As the back rises to be squeezed
    // the near right corner tips toward the eye.
    const bank = drag ? .015 : .004;
    ax += clamp(-this.vy * bank, -15, 15) + this.peel * 11;
    ay += clamp(this.vx * bank, -17, 17) - this.peel * 13;
    const ke = 1 - Math.exp(-dt * (drag ? 19 : 15));
    this.ax += (ax - this.ax) * ke; this.ay += (ay - this.ay) * ke;
    // flip tween
    if (this.fa) {
      const a = this.fa; a.t += dt;
      const k = Math.min(1, a.t / a.dur);
      // Carry angular speed into the turn, then brake before contact.
      const e = REDUCED ? +(k >= .5) : 1 - (1 - k) ** 2 * (1 + 1.55 * k);
      this.f = a.from + (a.to - a.from) * e;
      this.flipLift = a.grounded || REDUCED ? 0 : Math.sin(e * Math.PI);
      const half = (a.from + a.to) / 2;
      if (!a.mid && (a.to > a.from ? this.f >= half : this.f <= half)) { a.mid = true; a.onMid && a.onMid(); }
      if (k >= 1) { this.f = a.to; this.flipLift = 0; this.fa = null; if (!a.mid) a.onMid && a.onMid(); a.res && a.res(); }
    }
    if (!hov && !drag && this.mode==='spring' && !lt && !this.fa && !this.trem && !this.peel &&
        Math.abs(this.vx)+Math.abs(this.vy)+Math.abs(this.vr)+Math.abs(this.vs)<.045 &&
        Math.abs(this.x-this.tx)+Math.abs(this.y-this.ty)+Math.abs(this.r-this.tr)<.008 &&
        Math.abs(this.s-this.ts)<.0001 && Math.abs(this.ax)+Math.abs(this.ay)<.01 && this.lift<.0001) {
      this.x=this.tx; this.y=this.ty; this.r=this.tr; this.s=this.ts;
      this.vx=this.vy=this.vs=this.vr=this.ax=this.ay=this.lift=0;
      this.resting=true;
      this.restF=this.f; this.restMotion=REDUCED; this.restLevel=Flow.level;
      this._front=this.flipEl?.querySelector('.c-front');
    }
    // A settled card is a flat picture. Only a moving one needs its 3D parts.
    const flat = this.resting && this.f === 1 && !!this.flipEl;
    if (flat !== !!this._flat) { this._flat = flat; this.el.classList.toggle('settled', flat); }
    this.render(T, hov);
  }

  render(T, hov) {
    // The felt arrests idle sway. Tremor is continuous, including at high
    // refresh rates, and remains perfectly still during a hit-stop.
    const afloat = REDUCED || this.mode === 'free' ? 0 : this.sway * Math.min(1, this.lift + this.flipLift);
    const tr = REDUCED ? 0 : this.trem;
    const beat = T * 31 + this.ph;
    const lean = REDUCED || this.mode === 'free' ? 0 : clamp(this.vx * .007, -13, 13);
    const rot = this.r + lean + (afloat ? Math.sin(T * 1.9 + this.ph) * afloat : 0) + tr * .23 * Math.sin(beat);
    const x = this.x + tr * .44 * Math.sin(beat * .85);
    const y = this.y + tr * .32 * Math.cos(beat) - this.lift * 9 - this.flipLift * 10;
    // Preserve the printed aspect ratio. Transfer impact energy to a
    // brief edge rock instead of stretching the rank and suit.
    const sc = REDUCED ? this.ts : this.s - Math.max(0, this.s - this.ts) * .55;
    const rock = Math.min(0, this.sq) * 95;
    const pitch = REDUCED ? 0 : this.ax + rock + 7 * this.flipLift + tr * .6 * Math.sin(beat * .36);
    const yaw = REDUCED ? 0 : this.ay - rock * .42;
    const turn = (1 - this.f) * 180;
    const height = Math.max(this.lift * 64, this.flipLift * this.w * .57, -rock * 2);
    const placement = `translate3d(${(x - this.w / 2).toFixed(2)}px,${(y - this.h / 2).toFixed(2)}px,0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
    const tilt = `translateZ(${height.toFixed(2)}px) rotateX(${pitch.toFixed(2)}deg) rotateY(${yaw.toFixed(2)}deg)`;
    // Springs keep integrating below print precision. Leave the DOM alone
    // until the rounded pose changes, including while a card is face down.
    if (placement !== this._placement) this.el.style.transform = this._placement = placement;
    if (this.tiltEl && tilt !== this._tilt) this.tiltEl.style.transform = this._tilt = tilt;
    if (this.flipEl && turn !== this._turn) {
      this._turn = turn;
      if (Flow.mobileApple) {
        // Mobile WebKit can composite the back above the face through a
        // nested 3D hinge. Project the same turn onto a single visible leaf.
        const breadth = Math.cos(turn * Math.PI / 180);
        this.flipEl.classList.toggle('back-up', breadth < 0);
        this.flipEl.style.transform = `scaleX(${Math.abs(breadth).toFixed(4)})`;
      } else this.flipEl.style.transform = `rotateY(${turn.toFixed(2)}deg)`;
    }
    if (hov !== this._hov) { this._hov = hov; this.el.classList.toggle('hov', hov); }
    if (hov) {
      const mx=this._mx.toFixed(1), my=this._my.toFixed(1);
      if (mx!==this.lastX) { this.lastX=mx; this.el.style.setProperty('--mx', mx+'%'); }
      if (my!==this.lastY) { this.lastY=my; this.el.style.setProperty('--my', my+'%'); }
    }
    const z = this.z + (hov ? 300 : 0) + (Phys.drag === this ? 900 : 0) + (this.mode === 'free' ? 600 : 0);
    if (z !== this._z) { this._z = z; this.el.style.zIndex = z; }
    if (this.peel !== this._peel && this.artEl) this.renderPeel();
    // Keep both printed faces and the real flip. Skip the eight extra
    // composited edge planes and projected varnish on mobile WebKit.
    if (!Flow.mobileApple) window.CardDepth?.render(this, hov, pitch, yaw + turn, rot, height);
  }

  renderPeel() {
    this._peel = this.peel;
    const W = this.w, H = this.h, d = this.peel * Math.min(W, H) * 0.82;
    this.el.style.setProperty('--fold-size', d.toFixed(2) + 'px');
    this.el.style.setProperty('--fold-angle', REDUCED ? '0deg' : (-54 + this.peel * 29).toFixed(1) + 'deg');
    if (d < 0.5) { this.artEl.style.clipPath = ''; if (this.flapEl) this.flapEl.style.display = 'none'; return; }
    this.artEl.style.clipPath = `polygon(0 0,${W}px 0,${W}px ${H - d}px,${W - d}px ${H}px,0 ${H}px)`;
    const f = this.flapEl; if (!f) return;
    f.style.display = 'block';
    f.style.clipPath = `polygon(${W - d}px ${H}px,${W}px ${H - d}px,${W - d}px ${H - d}px)`;
    const tot = W + H, tip = (tot - 2 * d) / tot * 100, fold = (tot - d) / tot * 100;
    f.style.background = `linear-gradient(135deg, #a47136 ${tip}%, #fff4ca ${tip + .65}%, #f6e9cb ${(tip + fold) / 2}%, #dec593 ${fold - 2}%, #fffbe9 ${fold - .5}%, #846240 ${fold}%)`;
    const idx = f.firstElementChild;
    if (idx) {
      idx.style.left = (W - d * 0.66) + 'px'; idx.style.top = (H - d * 0.66) + 'px';
      idx.style.fontSize = (d * 0.3).toFixed(1) + 'px';
      idx.style.opacity = clamp((this.peel - 0.3) * 2.6, 0, 1).toFixed(2);
    }
  }
}

const Phys = (() => {
  const bodies = new Set(), updaters = new Set();
  let last = performance.now(), freezeUntil = 0, T = 0, blocked = false, down = null;
  const api = {
    hover: null, drag: null,
    add(b) { bodies.add(b); },
    remove(b) { bodies.delete(b); if (api.hover === b) api.hover = null; if (api.drag === b) api.drag = null; },
    on(fn) { updaters.add(fn); return () => updaters.delete(fn); },
    freeze(ms) {
      if (REDUCED) return;
      const until = performance.now() + ms;
      if (until <= freezeUntil) return;
      freezeUntil = until;
      if (ms >= 60 && Flow.level===0) {
        // Freeze only brief effects over the felt. Pausing and restarting
        // every animation in the room forced an expensive document flush.
        const anims = $('#pops').getAnimations({subtree:true}).filter(a => a.playState === 'running');
        anims.forEach(a => a.pause());
        setTimeout(() => anims.forEach(a => { try { a.play(); } catch (e) {} }), ms);
      }
    },
    block(v) { blocked = v; if (v) cancel(); },
    get time() { return T; },
  };
  function pickHover() {
    if (blocked) { api.hover = null; return; }
    if (api.drag) { api.hover = api.drag; return; }
    let best = null;
    for (const b of bodies) {
      if (!b.hoverable || b.mode !== 'spring') continue;
      const dx = Mouse.x - b.x, dy = Mouse.y - b.y, a = -b.r * Math.PI / 180;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) < b.w * b.s / 2 && Math.abs(ly) < b.h * b.s / 2 && (!best || b.z > best.z)) best = b;
    }
    if (best !== api.hover) {
      api.hover = best;
      if (best) {
        if (!REDUCED) { best.vr += clamp((Mouse.x - best.x) * .75, -48, 48); best.vs += .65; }
        if (best.onHover) best.onHover(best);
      }
    }
  }
  let sampled = 0, nap = 0;
  // At rest the table needs a few looks a second. Sleep on a timer between
  // them so the browser can skip whole frames. Input ends the nap at once.
  function rouse() {
    if (!nap) return;
    clearTimeout(nap); nap = 0;
    frame = requestAnimationFrame(now => { sampled = now; loop(now); });
  }
  addEventListener('sevens-wake', rouse);
  function loop(now) {
    Flow.frame(now,now-sampled,!!(api.drag || down || (typeof busy !== 'undefined' && (busy || scoring || hitHeld))));
    sampled = now;
    // A slow display should still reach the reverse side of the card on
    // time. Integrate springs in bounded substeps, render the resulting pose once.
    const real = clamp((now-last)/1000,0,.125);
    const dt = Math.max(0,Math.min(real,(now-freezeUntil)/1000));
    last = now;
    T += dt;
    pickHover();
    for (const b of bodies) b.update(dt, T);
    for (const f of updaters) f(dt, T, real);
    Cam.update(real, dt); Tension.update(real); FX.update(dt);
    if (Flow.idle) nap = setTimeout(rouse, Flow.covered ? 80 : 32);
    else frame = requestAnimationFrame(loop);
  }
  addEventListener('pointerdown', e => {
    Mouse.x = (e.clientX - V.ox) / V.s; Mouse.y = (e.clientY - V.oy) / V.s;
    if (e.button !== 0 || blocked || down || !e.isPrimary) return;
    pickHover();
    if (e.target.closest && e.target.closest('button, #shoe, .overlay, .panel, #tip, .punch-dial')) return;
    const b = api.hover; if (!b) return;
    down = { x: Mouse.x, y: Mouse.y, b, id:e.pointerId };
    if (b.draggable) { api.drag = b; b.dox = b.x - Mouse.x; b.doy = b.y - Mouse.y; }
  });
  function cancel() {
    down = null;
    api.hover = api.drag = null;
  }
  addEventListener('blur', cancel);
  addEventListener('pointercancel', e => { if (down?.id === e.pointerId) cancel(); });
  let frame;
  function syncVisibility() {
    cancelAnimationFrame(frame);
    clearTimeout(nap); nap = 0;
    if (document.hidden) { cancel(); return; }
    frame = requestAnimationFrame(now => { last = sampled = now; loop(now); });
  }
  document.addEventListener('visibilitychange', syncVisibility);
  addEventListener('pointerup', e => {
    if (!down || down.id !== e.pointerId) return;
    Mouse.x = (e.clientX - V.ox) / V.s; Mouse.y = (e.clientY - V.oy) / V.s;
    const {x,y,b} = down, dragged = api.drag === b;
    down = null; api.drag = null;
    if (!b.alive || blocked) return;
    if (Math.hypot(Mouse.x - x, Mouse.y - y) < 9) b.onClick?.(b);
    else if (dragged) b.onDrop?.(b);
  });
  syncVisibility();
  return api;
})();

/* ---------------- particles & light ---------------- */
const FX = (() => {
  let cv, g, dpr = 1, dirty = false, drawn = -1, box = null;
  const P = [], E = [];
  // Each redrawn canvas makes the browser composite everything beneath it. Keep
  // this one just big enough for what is flying, and off the page otherwise.
  function frame(dt) {
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    const add = (x, y, m) => { l = Math.min(l, x - m); t = Math.min(t, y - m); r = Math.max(r, x + m); b = Math.max(b, y + m); };
    for (const e of E) {
      if (e.kind === 'zap') { add(e.x1, e.y1, 80); add(e.x2, e.y2, 80); }
      else add(e.x, e.y, e.kind === 'rays' ? e.len : e.kind === 'ring' ? Math.max(e.r0, e.r1) + e.w : e.r);
    }
    for (const p of P) {
      if (p.kind === 'home') { if (p.t + dt >= 0) { add(p.x, p.y, 60 + p.size * 3); } continue; }
      add(p.x, p.y, p.size * 2.3 + 2);
      add(p.x + p.vx * dt, p.y + p.vy * dt, p.size * 2.3 + 2 + Math.max(Math.abs(p.vx), Math.abs(p.vy)) * .035);
    }
    l = Math.max(0, l); t = Math.max(0, t); r = Math.min(V.W, r); b = Math.min(V.H, b);
    if (r <= l || b <= t) return !!box;
    const spare = box && (box.r - box.l) * (box.b - box.t) > 1.8 * Math.max(90000, (r - l) * (b - t));
    if (box && !spare && l >= box.l && t >= box.t && r <= box.r && b <= box.b) return true;
    // Leave room to grow, so a burst does not resize the canvas on every frame.
    const out = (v, d, max) => clamp((d < 0 ? Math.floor((v - 70) / 80) : Math.ceil((v + 70) / 80)) * 80, 0, max);
    box = { l: out(l, -1, V.W), t: out(t, -1, V.H), r: out(r, 1, V.W), b: out(b, 1, V.H) };
    const w = Math.ceil((box.r - box.l) * dpr), h = Math.ceil((box.b - box.t) * dpr);
    if (cv.width !== w) cv.width = w;
    if (cv.height !== h) cv.height = h;
    cv.style.cssText = `display:block;left:${box.l}px;top:${box.t}px;width:${w / dpr}px;height:${h / dpr}px`;
    return true;
  }
  const api = {
    resize() {
      drawn = -1;
      cv = cv || $('#fx'); g = g || cv.getContext('2d');
      // sparks and dust don't need retina sharpness, and this canvas covers the whole stage
      const ratio = Math.min(1.5, window.devicePixelRatio || 1) * V.s;
      dpr = Math.min(ratio, Math.sqrt([1800000,960000,360000][Flow.level]/(V.W*V.H)));
      box = null; cv.style.cssText = '';
    },
    burst(x, y, o = {}) {
      const n = Math.round((o.n ?? 24) * (REDUCED ? .24 : [1,.72,.42][Flow.level]));
      for (let i = 0; i < n; i++) {
        const a = o.angle != null ? o.angle + rand(-o.spread, o.spread) : rand(0, Math.PI * 2);
        const sp = rand(0.3, 1) * (o.speed ?? 650);
        P.push({
          kind: o.kind || 'spark', x: x + rand(-1, 1) * (o.jit || 0), y: y + rand(-1, 1) * (o.jit || 0),
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0), g: o.g ?? 900, drag: o.drag ?? 2.4,
          t: 0, life: rand(0.6, 1) * (o.life ?? 0.7), size: rand(0.6, 1.3) * (o.size ?? 3),
          color: pick(o.colors || ['#ffe39a', '#fff6d8', '#ffc24a']), r: rand(0, 6.28), vr: rand(-14, 14),
        });
      }
      if (P.length > 1400) P.splice(0, P.length - 1400);
    },
    // one hot frame over the whole table, fading as the hit-stop releases
    flash(color = '#fff3d0', a = 0.2) {
      const el = $('#flash'); if (!el || REDUCED || a <= 0) return;
      el.style.background = color;
      el.animate([{ opacity: Math.min(0.45, a * 0.8) }, { opacity: 0 }], { duration: 190, easing: 'cubic-bezier(.2,.8,.3,1)' });
    },
    dust(x, y, n = 8) { api.burst(x, y, { kind: 'dust', n, speed: 160, g: -30, drag: 4, life: 0.8, size: 14, colors: ['#d9d2c0'], spread: 0.9, angle: -Math.PI / 2, jit: 30 }); },
    coins(n = 40) {
      n = Math.ceil(n * (REDUCED ? .18 : [1,.76,.5][Flow.level]));
      for (let i = 0; i < n; i++) P.push({ kind: 'coin', x: rand(450, 1550), y: rand(-200, -20), vx: rand(-60, 60), vy: rand(100, 500), g: 1300, drag: 0.4, t: 0, life: 2.2, size: rand(9, 14), color: '#f3c94e', r: rand(0, 6.28), vr: rand(6, 14) });
    },
    chipRain(x, y, n = 18) {
      api.burst(x, y, { kind: 'chip', n, speed: 900, up: 500, g: 1800, drag: 0.8, life: 1.6, size: 10, colors: ['#b3202f', '#1f4e8c', '#1f7a4a', '#eee3c6', '#121014'] });
    },
    rays(x, y, o = {}) { E.push({ kind: 'rays', x, y, t: 0, life: o.life || 0.6, color: o.color || '#ffe7a3', n: o.n || 14, len: o.len || 300, spin: rand(-0.6, 0.6) }); },
    ring(x, y, o = {}) { E.push({ kind: 'ring', x, y, t: 0, life: o.life || 0.45, color: o.color || '#fff2c8', r0: o.r0 || 40, r1: o.r1 || 170, w: o.w || 10 }); },
    zap(x1, y1, x2, y2, o = {}) { E.push({ kind: 'zap', x1, y1, x2, y2, t: 0, life: o.life || 0.7, color: o.color || '#ff4a4a' }); },
    glow(x, y, o = {}) { E.push({ kind: 'glow', x, y, t: 0, life: o.life || 0.5, color: o.color || '255,230,160', r: o.r || 220 }); },
    stream(x1, y1, x2, y2, o = {}, onArrive) {
      const n = o.n || 6; let first = true;
      for (let i = 0; i < n; i++) {
        const cx = lerp(x1, x2, 0.5) + rand(-160, 160), cy = Math.min(y1, y2) - rand(60, 220);
        P.push({ kind: 'home', x: x1, y: y1, x1, y1, x2, y2, cx, cy, t: -i * 0.035, life: o.life || 0.55, size: o.size || 5, color: o.color || '#ffd060',
          done: () => { if (first) { first = false; onArrive && onArrive(); } } });
      }
    },
    flame(x, y, w, k = 1) {
      for (let i = 0; i < 2 * k; i++) P.push({ kind: 'flame', x: x + rand(-w / 2, w / 2), y: y + rand(-4, 4), vx: rand(-20, 20), vy: rand(-260, -120) * k, g: -120, drag: 1.2, t: 0, life: rand(0.35, 0.7), size: rand(7, 15) * (0.7 + k * 0.3), color: '#ffb030', r: 0, vr: 0 });
    },
    update(dt) {
      if (!g) return;
      if (!P.length && !E.length) { if (box) { box = null; cv.style.cssText = ''; } dirty = false; return; }
      // Hold the existing pixels through hit-stop. An arrival during the
      // freeze must still be visible on its first frame.
      if (!dt && dirty && drawn === P.length + E.length) return;
      drawn = P.length + E.length;
      if (!frame(dt)) return;
      dirty = true;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, cv.width, cv.height);
      g.setTransform(dpr, 0, 0, dpr, -box.l * dpr, -box.t * dpr);
      // effects
      for (let i = E.length - 1; i >= 0; i--) {
        const e = E[i]; e.t += dt; const k = e.t / e.life;
        if (k >= 1) { E.splice(i, 1); continue; }
        if (e.kind === 'rays') {
          g.save(); g.globalCompositeOperation = 'lighter'; g.translate(e.x, e.y); g.rotate(e.spin * e.t);
          g.fillStyle = e.color; g.globalAlpha = (1 - k) * 0.42;
          const L = e.len * easeOut3(Math.min(1, k * 1.6));
          g.beginPath();
          for (let j = 0; j < e.n; j++) {
            const a = j / e.n * Math.PI * 2;
            g.moveTo(0, 0);
            g.lineTo(Math.cos(a - 0.06) * L, Math.sin(a - 0.06) * L); g.lineTo(Math.cos(a + 0.06) * L, Math.sin(a + 0.06) * L);
            g.closePath();
          }
          g.fill(); g.restore();
        } else if (e.kind === 'ring') {
          g.save(); g.globalCompositeOperation = 'lighter';
          g.strokeStyle = e.color; g.globalAlpha = 1 - k; g.lineWidth = e.w * (1 - k);
          g.beginPath(); g.arc(e.x, e.y, lerp(e.r0, e.r1, easeOut3(k)), 0, Math.PI * 2); g.stroke(); g.restore();
        } else if (e.kind === 'glow') {
          g.save(); g.globalCompositeOperation = 'lighter';
          const gr = g.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r);
          gr.addColorStop(0, `rgba(${e.color},${0.55 * (1 - k)})`); gr.addColorStop(1, `rgba(${e.color},0)`);
          g.fillStyle = gr; g.fillRect(e.x - e.r, e.y - e.r, e.r * 2, e.r * 2); g.restore();
        } else if (e.kind === 'zap') {
          g.save(); g.globalCompositeOperation = 'lighter';
          const segs = 12, pts = [];
          for (let j = 0; j <= segs; j++) {
            const q = j / segs, off = (j === 0 || j === segs) ? 0 : rand(-22, 22);
            const nx = -(e.y2 - e.y1), ny = e.x2 - e.x1, nl = Math.hypot(nx, ny) || 1;
            pts.push([lerp(e.x1, e.x2, q) + nx / nl * off, lerp(e.y1, e.y2, q) + ny / nl * off - Math.sin(q * Math.PI) * 50]);
          }
          [[10, 0.25], [3, 0.95]].forEach(([w, a]) => {
            g.strokeStyle = a > 0.5 ? '#ffd9d0' : e.color; g.lineWidth = w; g.globalAlpha = a * (1 - k);
            g.beginPath(); pts.forEach(([px, py], j) => j ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke();
          });
          g.restore();
        }
      }
      // particles
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; p.t += dt;
        if (p.kind === 'home') {
          if (p.t < 0) continue;
          const k = Math.min(1, p.t / p.life), e = k * k * (3 - 2 * k);
          const u = 1 - e;
          p.x = u * u * p.x1 + 2 * u * e * p.cx + e * e * p.x2; p.y = u * u * p.y1 + 2 * u * e * p.cy + e * e * p.y2;
          g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = p.color; g.globalAlpha = 0.9;
          g.beginPath(); g.arc(p.x, p.y, p.size * (1.2 - k * 0.5), 0, Math.PI * 2); g.fill();
          g.globalAlpha = 0.25; g.beginPath(); g.arc(p.x, p.y, p.size * 3, 0, Math.PI * 2); g.fill(); g.restore();
          if (k >= 1) { P.splice(i, 1); p.done(); }
          continue;
        }
        const k = p.t / p.life;
        if (k >= 1) { P.splice(i, 1); continue; }
        p.vx -= p.vx * p.drag * dt; p.vy -= p.vy * p.drag * dt; p.vy += p.g * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        g.save();
        if (p.kind === 'spark') {
          g.globalCompositeOperation = 'lighter'; g.strokeStyle = p.color; g.globalAlpha = 1 - k; g.lineWidth = p.size * (1 - k * 0.7); g.lineCap = 'round';
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.stroke();
        } else if (p.kind === 'dust') {
          g.fillStyle = p.color; g.globalAlpha = 0.16 * (1 - k);
          g.beginPath(); g.arc(p.x, p.y, p.size * (0.6 + k * 1.6), 0, Math.PI * 2); g.fill();
        } else if (p.kind === 'flame') {
          g.globalCompositeOperation = 'lighter';
          g.fillStyle = k < 0.3 ? '#fff0b0' : k < 0.6 ? '#ffb030' : '#e0401a'; g.globalAlpha = (1 - k) * 0.7;
          g.beginPath(); g.arc(p.x, p.y, p.size * (1 - k * 0.6), 0, Math.PI * 2); g.fill();
        } else if (p.kind === 'coin') {
          g.translate(p.x, p.y); const sx = Math.cos(p.r);
          g.scale(Math.max(0.12, Math.abs(sx)), 1);
          g.globalAlpha = k > 0.8 ? (1 - k) * 5 : 1;
          g.fillStyle = sx > 0 ? '#f6d264' : '#c99a2e'; g.beginPath(); g.arc(0, 0, p.size, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#8a6418'; g.lineWidth = 1.5; g.stroke();
          g.fillStyle = '#fff3b8'; g.beginPath(); g.arc(-p.size * 0.3, -p.size * 0.3, p.size * 0.25, 0, Math.PI * 2); g.fill();
        } else if (p.kind === 'chip') {
          g.translate(p.x, p.y); g.rotate(p.r * 0.3); g.scale(1, Math.max(0.2, Math.abs(Math.cos(p.r))));
          g.globalAlpha = k > 0.8 ? (1 - k) * 5 : 1;
          g.fillStyle = p.color; g.beginPath(); g.arc(0, 0, p.size, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#f5ecd6'; g.lineWidth = p.size * 0.28; g.setLineDash([p.size * 0.5, p.size * 0.5]);
          g.beginPath(); g.arc(0, 0, p.size * 0.82, 0, Math.PI * 2); g.stroke();
        } else if (p.kind === 'ink') {
          g.fillStyle = p.color; g.globalAlpha = 1 - k * k;
          g.beginPath(); g.arc(p.x, p.y, p.size * (1 - k * 0.5), 0, Math.PI * 2); g.fill();
        } else if (p.kind === 'confetti') {
          g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(p.r * 2));
          g.fillStyle = p.color; g.globalAlpha = 1 - k * k; g.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
        }
        g.restore();
      }
    },
  };
  return api;
})();

/* ---------------- floating text: tickets, stamps, banners ---------------- */
const Pop = {
  badge(text, x, y, kind = 'chips', o = {}) {
    const el = document.createElement('div');
    el.className = 'pop ' + kind; el.textContent = text;
    el.style.left = x + 'px'; el.style.top = y + 'px';
    $('#pops').appendChild(el);
    const tilt = rand(-7, 7);
    el.animate([
      { transform: `translate(-50%,-50%) scale(.2) rotate(${tilt * 2}deg)`, opacity: 0 },
      { transform: `translate(-50%,-62%) scale(1.3) rotate(${-tilt}deg)`, opacity: 1, offset: 0.16 },
      { transform: `translate(-50%,-70%) scale(1) rotate(${tilt * 0.3}deg)`, opacity: 1, offset: 0.34 },
      { transform: `translate(-50%,-${o.rise || 120}%) scale(.92) rotate(0deg)`, opacity: 0 },
    ], { duration: o.dur || 950, easing: 'cubic-bezier(.2,.75,.3,1)' }).onfinish = () => el.remove();
    return el;
  },
  stamp(text, x, y, kind = 'bust', o = {}) {
    const el = document.createElement('div');
    el.className = 'stamp ' + kind; el.innerHTML = `<span>${text}</span>`;
    el.style.left = x + 'px'; el.style.top = y + 'px';
    $('#pops').appendChild(el);
    const rot = o.rot ?? rand(-14, -6);
    el.animate([
      { transform: `translate(-50%,-50%) scale(3.4) rotate(${rot - 8}deg)`, opacity: 0 },
      { transform: `translate(-50%,-50%) scale(.92) rotate(${rot}deg)`, opacity: 1, offset: 0.08 },
      { transform: `translate(-50%,-50%) scale(1) rotate(${rot}deg)`, opacity: 1, offset: 0.14 },
      { transform: `translate(-50%,-50%) scale(1) rotate(${rot}deg)`, opacity: 1, offset: 0.82 },
      { transform: `translate(-50%,-50%) scale(1.06) rotate(${rot}deg)`, opacity: 0 },
    ], { duration: o.dur || 1600, easing: 'cubic-bezier(.3,.9,.3,1)' }).onfinish = () => el.remove();
    return el;
  },
  banner(title, sub, kind = 'gold', dur = 1700) {
    const el = document.createElement('div');
    el.className = 'banner ' + kind;
    el.innerHTML = `<div class="bn-bulbs"></div><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}`;
    $('#pops').appendChild(el);
    el.animate([
      { transform: 'translate(-50%,-50%) scaleX(.05) scaleY(.4)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scaleX(1.08) scaleY(1.08)', opacity: 1, offset: 0.12 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.2 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.85 },
      { transform: 'translate(-50%,-50%) scaleX(1.2) scaleY(.1)', opacity: 0 },
    ], { duration: dur, easing: 'cubic-bezier(.3,.9,.3,1)' }).onfinish = () => el.remove();
    return el;
  },
};

addEventListener('sevens-quality', () => FX.resize());

/* ---------------- atmosphere: film grain ---------------- */
// Film grain: light and dark specks on a transparent tile, so it needs no blend mode
// (a full-screen blend layer forces the whole scene through an extra pass every frame).
function grain() {
  if (Flow.mobileApple) return;
  const N = 192, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random(), light = v > 0.5;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = light ? 255 : 0;
    img.data[i + 3] = Math.abs(v - 0.5) * 2 * 255;
  }
  g.putImageData(img, 0, 0);
  $('#grain').style.backgroundImage = `url(${c.toDataURL()})`;
}
// Barely visible, so it waits until the title has been painted.
addEventListener('load', () => setTimeout(grain, 600));

;
'use strict';
/* =====================================================================
   HOUSE OF SEVENS — the light on the felt. One fragment shader draws an
   engraved weave under the lamp: it tightens as the bust odds climb,
   ripples where a card slams down, and glows under blacklight. The room,
   the rail and the lounge's desk are ordinary images around it.

   Board.layout({ field }, ms)     stage rect {x,y,w,h}, read from the DOM
   Board.heat(p)                   bust odds 0..1
   Board.ripple(x, y, k)           a shockwave through the cloth
   Board.uv(on, ms)                blacklight
   Board.bust()                    the field flushes red
   Board.note(on)                  the table slides in from the player's side
   ===================================================================== */
const Board = (() => {
  const cv = $('#board');
  // Keep the title independent of the GPU. An explicit capability check
  // still reports the real context, including a disabled WebGL setting.
  let gl, available;
  const api = {
    get ok() {
      if (available === undefined) {
        gl = cv.getContext('webgl2', {antialias:false, depth:false, alpha:true, powerPreference:'low-power'});
        if (gl) available = true;
        else usePaper();
      }
      return available;
    }
  };
  function usePaper() {
    available = false;
    document.documentElement.classList.add('no-gl');
  }
  // Use the existing printed board on iOS, even after rotating. This also
  // stops the props observer from opening a second context above the table.
  if (Flow.mobileApple) usePaper();
  let dirty = true, parallel, pass;
  cv.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    pass = parallel = null;
    usePaper();
  });
  cv.addEventListener('webglcontextrestored', () => {
    available = true;
    resize();
  });

  const VS = `#version 300 es
  in vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }`;

  const FS = `#version 300 es
  precision highp float;
  uniform float uPx;           // canvas pixels per stage pixel
  uniform float uT;
  uniform vec2 uCorner;        // the canvas's lower left corner, in stage px
  uniform vec4 uField;                            // x, y, w, h in stage px
  uniform vec2 uLight;
  uniform float uHeat, uUV, uBust;
  uniform vec4 uRip[6];                           // x, y, age (s), strength
  out vec4 o;


  // a family of engraved lines: one at every integer of f, hw = half width in device pixels
  float lines(float f, float hw) {
    float fw = max(fwidth(f), 1e-4);
    float d = abs(fract(f + .5) - .5) / fw;
    float l = 1. - smoothstep(hw - .55, hw + .55, d);
    return mix(l, min(1., hw * 2. * fw), smoothstep(.22, .45, fw));   // fade to flat tone before it can shimmer
  }

  void main() {
    vec2 frag = gl_FragCoord.xy / uPx;
    vec2 p0 = vec2(uCorner.x + frag.x, uCorner.y - frag.y);     // stage px, y down

    // ---- shockwaves: displace the paper outward along an expanding ring
    vec2 disp = vec2(0.); float rshade = 0., ring = 0.;
    for (int i = 0; i < 6; i++) {
      vec4 r = uRip[i]; if (r.w <= 0.) continue;
      vec2 dv = p0 - r.xy; float d = length(dv) + 1e-3;
      float R = r.z * 1150., k = (d - R) / (34. + r.z * 120.);
      float env = r.w * exp(-k * k) * exp(-r.z * 2.6) * smoothstep(0., 40., d);
      disp += dv / d * env * -k * 24.;
      rshade += env * k * .32;
      ring += env * exp(-k * k * 4.);              // the crest catches the lamp
    }
    vec2 p = p0 + disp;

    // The curved salon rail clips the canvas to the baize. This pass just
    // adds light to the fabric, keeping impacts anchored to the real cards.
    vec2 q = (p - uField.xy - uField.zw * .5) / (uField.zw * .5);
    vec2 oval = q * vec2(1.56, 1.);
    float angle = atan(oval.y, oval.x);
    float r = length(oval);
    float speed = uT * (.18 + .84 * uHeat);
    float weave = lines(23. * r + sin(32. * angle + 4. * r - speed) * .45, .52);
    float etch = lines(23. * r - sin(32. * angle + 4. * r + speed) * .45, .52);
    float d = length((p-uLight)/vec2(620.,340.));
    vec3 beam = vec3(.45,.40,.27) * exp(-d*d) * .21;
    beam += max(weave,etch) * vec3(.85,.73,.44) * smoothstep(.15,.82,r)*.12;
    beam += vec3(.54,.11,.02)*pow(uHeat,2.) * (.75 + .25*sin(uT*6.)) * r;
    beam += vec3(.97,.68,.27)*max(0., .63*ring+rshade);
    beam += vec3(1.,.13,.09)*uBust*(r*.55+.25);
    beam += vec3(.18,.08,.58)*uUV*max(weave,etch);
    // Composite the light with ordinary premultiplied alpha so the
    // browser needn't read the felt back through a screen-blend layer.
    vec3 light = clamp(beam, 0., 1.) * .30;
    o = vec4(light, max(light.r,max(light.g,light.b)));
  }`;

  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    return s;
  };
  // Link once per context, when someone first sits down. Do not
  // synchronously query the shader while the GPU is compiling it.
  function prepare() {
    try {
      if (!pass) {
        parallel = gl.getExtension('KHR_parallel_shader_compile');
        const prog = gl.createProgram();
        const vertex = sh(gl.VERTEX_SHADER, VS);
        const fragment = sh(gl.FRAGMENT_SHADER, FS);
        gl.attachShader(prog, vertex);
        gl.attachShader(prog, fragment);
        gl.bindAttribLocation(prog,0,'a');
        gl.linkProgram(prog);
        gl.deleteShader(vertex);
        gl.deleteShader(fragment);
        pass = {prog};
      }
      const {prog} = pass;
      if (pass.U) return pass;
      if (parallel && !gl.getProgramParameter(prog,parallel.COMPLETION_STATUS_KHR)) return;
      if (!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      const U = pass.U = {};
      gl.useProgram(prog);
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
      for (const n of ['uPx','uT','uCorner','uField','uLight','uHeat','uUV','uBust','uRip']) U[n] = gl.getUniformLocation(prog,n);
      return pass;
    } catch (error) {
      console.warn('Using printed felt', error);
      usePaper();
      return false;
    }
  }

  const st = {
    field: [276, 336, 1048, 364],
    heat: 0, heatT: 0, uv: 0, uvT: 0, uvMs: 400, bust: 0, noteOn: 0, noteOnT: 0,
    light: [800, 470], lightT: [800, 470], rips: [], t: 0,
    fieldFrom: null, fieldTo: null, fieldK: 1, fieldMs: 1,
  };
  // The light is soft, so it needs about half the screen's resolution. Card
  // physics and text stay at native resolution even on slow GPUs.
  const root = $('#root'), cam = $('#cam');
  // Flow is shared with the rest of the scene. Each level is reversible:
  // a busy deal cannot ratchet subsequent hands down to a tiny print.
  const levels = [
    { pixels:1100000, scale:.56, impact:33, drift:80, idle:180 },
    { pixels:640000, scale:.48, impact:36, drift:145, idle:300 },
    { pixels:190000, scale:.4, impact:49, drift:220, idle:480 },
  ];
  const quality = () => levels[window.Flow?.level || 0];
  let lastDraw = 0, lastPhase = 0, px = 1, wasActive = false, pendingResize = true;
  let paused = false, lastScreen, box;
  function resize() {
    pendingResize = false;
    const hidden = V.H > V.W || root.dataset.screen !== 'play';
    if (!hidden && !api.ok) return;
    // Only soft light is rendered here on the felt. The engraved desk,
    // card art and type keep their own independent resolution.
    const {pixels,scale} = quality();
    px = Math.min(2, devicePixelRatio || 1) * V.s * scale;
    px = Math.min(px, Math.sqrt(pixels / (V.W * V.H)));
    if (!hidden) box = posOf(cv);
    const w = hidden ? 1 : Math.max(1, Math.round(box.w * px));
    const h = hidden ? 1 : Math.max(1, Math.round(box.h * px));
    if (cv.width !== w) cv.width = w;
    if (cv.height !== h) cv.height = h;
    if (available) gl.viewport(0, 0, w, h);
    dirty = true;
  }
  function invalidate() { dirty = true; }
  function refit() { pendingResize = true; }
  addEventListener('resize',refit);
  addEventListener('sevens-quality',refit);
  addEventListener('sevens-motion',invalidate);
  addEventListener('sevens-cover',invalidate);
  document.addEventListener('visibilitychange',invalidate);

  Phys.on((dt, T, real) => {
    const screen = root.dataset.screen;
    if (lastScreen !== screen) {
      lastScreen = screen;
      pendingResize = true;
    }
    if (pendingResize) resize();
    if (screen === 'title') {
      if (st.rips.length) st.rips.length = 0;
      st.bust = st.uv = st.noteOn = st.heat = 0;
      return;
    }
    if (available === false) return;
    if (!REDUCED) st.t += dt;
    st.heat += (st.heatT - st.heat) * Math.min(1, real * 3);
    st.uv += Math.sign(st.uvT - st.uv) * Math.min(Math.abs(st.uvT - st.uv), real * 1000 / st.uvMs);
    st.bust = Math.max(0, st.bust - dt * 0.6);   // held through the hit-stop, fades as the cards fall
    st.noteOn += (st.noteOnT - st.noteOn) * Math.min(1, real * 5.5);
    // the lamp leans a little toward the cursor, like someone shifting in their chair
    const mx = Mouse.x > -999 ? Mouse.x : 800, my = Mouse.y > -999 ? Mouse.y : 470;
    st.lightT[0] = 800 + (mx - 800) * .22;
    st.lightT[1] = 440 + (my - 450) * .16;
    const follow = Math.min(1, real * 2.5);
    for (let i = 0; i < 2; i++) st.light[i] += (st.lightT[i] - st.light[i]) * follow;
    if (st.fieldK < 1) {   // the field grows or shrinks between the table and the lounge
      st.fieldK = Math.min(1, st.fieldK + real * 1000 / st.fieldMs);
      const e = st.fieldK < 1 ? 1 - Math.pow(1 - st.fieldK, 4) : 1;
      st.field = st.fieldFrom.map((v, i) => lerp(v, st.fieldTo[i], e));
    }
    for (const r of st.rips) r[2] += dt;
    while (st.rips.length && st.rips[0][2] >= 1.6) st.rips.shift();
    draw();
  });

  const ripBuf = new Float32Array(24);
  function draw() {
    if (V.H > V.W || root.dataset.screen !== 'play' || !api.ok || root.inert || document.hidden) {
      dirty = true;
      return;
    }
    // Paint one complete frame behind a ticket. Force a fresh frame when
    // uncovered, even if a reduced-motion transition finished under it.
    const covered = cam.inert || !!window.Flow?.covered;
    if (paused !== covered) { paused = covered; dirty = true; }
    if (paused && !dirty) return;
    const time = performance.now(), delay = time - lastDraw;
    const q = quality();
    const impact = st.fieldK < 1 || Math.abs(st.noteOnT - st.noteOn) > .001 ||
      st.bust > 0 || st.uv !== st.uvT || st.rips.length || Math.abs(st.heatT - st.heat) > .001;
    const lamp = Math.abs(st.lightT[0] - st.light[0]) + Math.abs(st.lightT[1] - st.light[1]) > 2;
    const active = impact || (!REDUCED && lamp);
    if (!dirty) {
      const lightFelt = q === levels[2];
      if (active && wasActive && (delay < (lightFelt ? 66 : q.impact) ||
          (lightFelt && st.t === lastPhase && !REDUCED && st.rips.length))) return;
      if (!active && !wasActive) {
        if (REDUCED || st.t === lastPhase) return;
        const interval = window.Flow?.idle ? q.idle : st.heat > .4 ? q.impact * 2 : q.drift;
        if (delay < interval || st.t - lastPhase < .038) return;
      }
    }
    if (!prepare()) return;
    const {U,prog} = pass;
    gl.useProgram(prog);
    if (dirty && document.documentElement.classList.contains('no-gl')) document.documentElement.classList.remove('no-gl');
    dirty = false;
    wasActive = active;
    lastDraw = time;
    lastPhase = st.t;
    gl.uniform1f(U.uPx, px);
    gl.uniform2f(U.uCorner, box.x, box.y + box.h);
    gl.uniform1f(U.uT, st.t);
    const slide = (1 - st.noteOn) * 110;   // the note is slid onto the desk from the player's side
    gl.uniform4f(U.uField, st.field[0], st.field[1] + slide, st.field[2], st.field[3]);
    gl.uniform2f(U.uLight, ...st.light);
    gl.uniform1f(U.uHeat, st.heat); gl.uniform1f(U.uUV, st.uv); gl.uniform1f(U.uBust, st.bust);
    const r = ripBuf.fill(0);
    for (let i = 0; i < st.rips.length; i++) r.set(st.rips[i], i * 4);
    gl.uniform4fv(U.uRip, r);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const rect = r => [r.x, r.y, r.w, r.h];
  Object.assign(api, {
    resize,
    layout(o, ms = 0) {
      pendingResize = dirty = true;
      if (o.field) { if (ms) { st.fieldFrom = st.field.slice(); st.fieldTo = rect(o.field); st.fieldK = 0; st.fieldMs = ms; } else { st.field = rect(o.field); st.fieldK = 1; } }
    },
    heat(v) { st.heatT = clamp(v, 0, 1); },
    ripple(x, y, k = 1) { if (REDUCED) return; if (st.rips.length === 6) st.rips.shift(); st.rips.push([x, y, 0, k]); },
    uv(on, ms = 500) { st.uvT = on ? 1 : 0; st.uvMs = ms; },
    bust() { st.bust = 1; },
    note(on) { st.noteOnT = on ? 1 : 0; },
    get state() { return st; },
  });
  return api;
})();

;
!function(f,a,c){var s,l=256,p="random",d=c.pow(l,6),g=c.pow(2,52),y=2*g,h=l-1;function n(n,t,r){function e(){for(var n=u.g(6),t=d,r=0;n<g;)n=(n+r)*l,t*=l,r=u.g(1);for(;y<=n;)n/=2,t/=2,r>>>=1;return(n+r)/t}var o=[],i=j(function n(t,r){var e,o=[],i=typeof t;if(r&&"object"==i)for(e in t)try{o.push(n(t[e],r-1))}catch(n){}return o.length?o:"string"==i?t:t+"\0"}((t=1==t?{entropy:!0}:t||{}).entropy?[n,S(a)]:null==n?function(){try{var n;return s&&(n=s.randomBytes)?n=n(l):(n=new Uint8Array(l),(f.crypto||f.msCrypto).getRandomValues(n)),S(n)}catch(n){var t=f.navigator,r=t&&t.plugins;return[+new Date,f,r,f.screen,S(a)]}}():n,3),o),u=new m(o);return e.int32=function(){return 0|u.g(4)},e.quick=function(){return u.g(4)/4294967296},e.double=e,j(S(u.S),a),(t.pass||r||function(n,t,r,e){return e&&(e.S&&v(e,u),n.state=function(){return v(u,{})}),r?(c[p]=n,t):n})(e,i,"global"in t?t.global:this==c,t.state)}function m(n){var t,r=n.length,u=this,e=0,o=u.i=u.j=0,i=u.S=[];for(r||(n=[r++]);e<l;)i[e]=e++;for(e=0;e<l;e++)i[e]=i[o=h&o+n[e%r]+(t=i[e])],i[o]=t;(u.g=function(n){for(var t,r=0,e=u.i,o=u.j,i=u.S;n--;)t=i[e=h&e+1],r=r*l+i[h&(i[e]=i[o=h&o+t])+(i[o]=t)];return u.i=e,u.j=o,r})(l)}function v(n,t){return t.i=n.i,t.j=n.j,t.S=n.S.slice(),t}function j(n,t){for(var r,e=n+"",o=0;o<e.length;)t[h&o]=h&(r^=19*t[h&o])+e.charCodeAt(o++);return S(t)}function S(n){return String.fromCharCode.apply(0,n)}if(j(c.random(),a),"object"==typeof module&&module.exports){module.exports=n;try{s=require("crypto")}catch(n){}}else"function"==typeof define&&define.amd?define(function(){return n}):c["seed"+p]=n}("undefined"!=typeof self?self:this,[],Math);
;
'use strict';

// The Case survives a run. The table supplies a snapshot of the deck and
// clause actually in play, even if a different one is selected for next time.
window.Campaign = (() => {
  const KEY = 'sevens.ledger.v1';
  const prestigeCost = 35;
  const decks = [
    {
      id: 'house', name: 'House Rules', rival: 'Kit Vale', cost: 0,
      desc: 'The standard 70 cards. Four specials, no changes to scoring.',
      feat: 'Bank 3+ numbers in one hand',
      art: 'art/charm/bookie.webp', color: '#185443',
      quote: '“I’ll sign anything I can count on one hand.”',
    },
    {
      id: 'torch', name: 'Hot Dice', rival: 'Ruby Ash', cost: 3,
      desc: '+4 chips per Flame. Start without Insurance.',
      feat: 'Bank 2 Flames in one hand',
      art: 'art/charm/hotstreak.webp', color: '#9f301c',
      quote: '“Hold the slip still. My cuffs are smoking.”',
    },
    {
      id: 'glass', name: 'Spyglass', rival: 'Iris Venn', cost: 6,
      desc: 'Two extra peeks and one fewer hand per table.',
      feat: 'Bank all 4 suits in one hand',
      art: 'art/charm/spyglass.webp', color: '#235279',
      quote: '“Watch the dealer’s reflection. He knows I’m looking.”',
    },
    {
      id: 'mint', name: 'Fresh Mint', rival: 'Ned Brass', cost: 8,
      desc: '+$1 per Coin you bank. Start the run with $3 less.',
      feat: 'Bank 3 Coins across one table',
      art: 'art/charm/luckycoin.webp', color: '#855017',
      quote: '“I used to bite every coin. Cost me two good teeth.”',
    },
    {
      id: 'wild', name: 'Wild Pair', rival: 'Bea Fox', cost: 11,
      desc: 'Two 11s start Wild. No Double Down in the starting deck.',
      feat: 'Bank 5+ numbers in one hand',
      art: 'art/charm/sparkwing.webp', color: '#663569',
      quote: '“Pick a card. Keep it. I’ve got another in my cuff.”',
    },
    {
      id: 'highwire', name: 'High Wire', rival: 'Jules Kite', cost: 14,
      desc: 'One extra Ride per table. The first bust costs an extra hand.',
      feat: 'Land a Ride with 4+ numbers',
      art: 'art/charm/firstlight.webp', color: '#1e6267',
      quote: '“The trick is to look down and like the view.”',
    },
  ];
  // Two decks belong to the Drowned Register. They have no witnesses,
  // prices or prestige, so the original six signatures still unlock the duel.
  const secretDecks = [
    {id:'ebb', name:'Eclipse', secret:true, color:'#8bd8d8', rival:'The Widow',
      art:'art/board/tide-ebb.svg', feat:'Two marked sevens',
      desc:'Two sevens double the odds. Start without Insurance.'},
    {id:'wake', name:'Undertow', secret:true, color:'#8bb5ee', rival:'The Ferryman',
      art:'art/board/tide-wake.svg', feat:'Follow the pocket card',
      desc:'Bank a hand started from Pocket for ×1.5 odds. Start without Double Down.'},
  ];
  const pack = id => decks.find(d => d.id === id) || secretDecks.find(d => d.id === id);
  const proofs = ['ebb','wake','eclipse','royal','omen','pair','widow','clock','baron','vault','devil','ferry','light','free'];
  const clauses = [
    { id: 'short', name: 'Short Stack', desc: 'One fewer hand per table.', bonus: 2 },
    { id: 'blind', name: 'Blindfold', desc: 'Chips, odds and payout stay hidden until you stand.', bonus: 1 },
    { id: 'climb', name: 'Steep Odds', desc: 'Targets rise by 25%, rounded up.', bonus: 2 },
  ];

  // The witnesses can sign in any order. The story follows the evidence.
  const epilogue = 'You lay down six honest signatures and the dealer’s wager. His split nib gives him away. He strikes out CHEAT and writes your name back on the winners’ roll. “Keep the pen,” you tell him.';
  const chapters = [
    {
      title: 'The Black Ledger',
      text: 'The dealer draws a line through your name on the winners’ roll. “Six players saw you deal from the bottom.” He opens the Black Ledger. Six signatures under one word. CHEAT.',
      objective: 'Complete a deck’s feat to earn a signature.',
    },
    {
      title: 'A steady hand',
      text: 'Your first witness signs a score slip. You hold it beside the ledger. One signature leans left, the other right. “Whoever wrote that was sober. Ask anyone. I wasn’t.”',
      objective: 'Earn a second signature with a different deck.',
    },
    {
      title: 'Double lines',
      text: 'Two witnesses, two mismatches. You tilt the ledger towards the light. Every downward stroke in the six names splits into twin lines, like tracks left by a pair of skates.',
      objective: 'Earn a third signature with an unsigned deck.',
    },
    {
      title: 'Half a confession',
      text: 'Three slips in your pocket. The dealer offers you half the night’s take to burn them. You slide a blank score slip across the felt. “Put it in writing.”',
      objective: 'Collect a fourth rival’s signature.',
    },
    {
      title: 'The counteroffer',
      text: 'The dealer laughs and writes a wager instead. “Bring six witnesses. Beat me at my own table. I’ll give you your name back.” He signs with a flourish.',
      objective: 'Earn the fifth signature.',
    },
    {
      title: 'The split nib',
      text: 'You hold his wager up to the light. Twin tracks. The same damaged pen wrote every name in the Black Ledger. One more witness and you can make him show his hand.',
      objective: 'Sign the last deck to unlock the dealer’s duel.',
    },
    {
      title: 'The Last Wager',
      get text() {
        return record.stats.duels ? epilogue : 'Six signed slips hit the felt. The dealer counts them twice. “Put up your ledger, then. Seventy-seven points in three hands. If you lose, I keep the evidence.” Good thing you brought copies.';
      },
      get objective() {
        return record.stats.duels ? 'Your name is clear. Replay the duel with any deck.' : 'Beat the dealer. Bank 77 points in three hands.';
      },
    },
  ];

  const deckIds = decks.map(d => d.id);
  const counters = ['tables', 'wins', 'bosses', 'clean', 'bets', 'rides', 'charlies', 'best', 'clears', 'duels', 'clauseWins'];
  const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
  const uniqueIds = (ids, allowed) => Array.isArray(ids) ? [...new Set(ids.filter(id => allowed.includes(id)))] : [];
  const clauseFor = id => clauses.find(c => c.id === id);
  const validDay = day => /^\d{4}-\d{2}-\d{2}$/.test(day);
  function restore(save) {
    const owned = uniqueIds(save?.owned, deckIds);
    if (!owned.includes('house')) owned.unshift('house');
    const signed = uniqueIds(save?.signed, owned);
    const finds = uniqueIds(save?.finds, proofs);
    for (const d of secretDecks) if (finds.includes(d.id)) owned.push(d.id);
    const stats = Object.fromEntries(counters.map(k => [k, count(save?.stats?.[k])]));
    const prestige = Object.fromEntries(deckIds.map(id => [id, count(save?.prestige?.[id])]));
    const matches = {};
    for (const [day, result] of Object.entries(save?.matches || {})) {
      if (!validDay(day) || !count(result?.attempts)) continue;
      matches[day] = { attempts: count(result.attempts), best: count(result.best), won: result.won === true };
    }
    return {
      matches, finds, scrip: count(save?.scrip), owned, signed, stats, prestige,
      deck: owned.includes(save?.deck) ? save.deck : 'house',
      clause: clauseFor(save?.clause)?.id ?? null,
    };
  }

  // Refresh before spending. If storage is blocked, keep playing in memory
  // instead of reverting to the last disk save on every purchase.
  let persistent = true, record = restore(), saved = null;
  function load() {
    if (!persistent) return;
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw === saved) return;
      saved = raw;
      record = restore(JSON.parse(raw));
    } catch (error) {
      if (error instanceof SyntaxError) record = restore();
      else persistent = false;
    }
  }
  function save() {
    if (!persistent) return;
    try {
      saved = JSON.stringify(record);
      window.localStorage.setItem(KEY, saved);
    } catch {
      persistent = false;
    }
  }
  load();

  function state() {
    const { owned, signed, stats, prestige, matches, ...settings } = record;
    return {
      ...settings, finds: [...record.finds], owned: [...owned], signed: [...signed], stats: { ...stats },
      prestige: { ...prestige }, chapter: signed.length, persistent,
    };
  }
  const matchReward = 3;
  function match(day) {
    load();
    return { ...(record.matches[day] || { attempts: 0, best: null, won: false }) };
  }
  // A rematch can set a new personal best, but only the first win pays.
  // Keep the record and the Scrip together in the same save.
  function recordMatch(day, score, par) {
    if (!validDay(day) || count(score) !== score || count(par) !== par) throw new Error('Invalid match result');
    const previous = match(day);
    const newBest = previous.best === null || score > previous.best;
    const earned = !previous.won && score > par ? matchReward : 0;
    record.matches[day] = { attempts: previous.attempts + 1, best: newBest ? score : previous.best, won: previous.won || score > par };
    record.scrip += earned;
    save();
    return { earned, newBest };
  }
  function buy(id) {
    load();
    const deck = decks.find(d => d.id === id);
    if (!deck || record.owned.includes(id) || record.scrip < deck.cost) return false;
    record.scrip -= deck.cost;
    record.owned.push(id);
    record.deck = id;
    save();
    return true;
  }
  function choose(id) {
    load();
    if (!record.owned.includes(id)) return false;
    record.deck = id;
    save();
    return true;
  }
  function setClause(id) {
    load();
    if (id !== null && !clauseFor(id)) return false;
    record.clause = id;
    save();
    return true;
  }
  function prestige(id) {
    load();
    if (!deckIds.includes(id) || record.signed.length !== decks.length || !record.owned.includes(id) || record.scrip < prestigeCost) return false;
    record.scrip -= prestigeCost;
    record.prestige[id]++;
    save();
    return true;
  }

  // Discoveries on a score slip commit in the same save as its award.
  function discover(ids) {
    const added = uniqueIds(ids, proofs).filter(id => !record.finds.includes(id));
    record.finds.push(...added);
    for (const d of secretDecks) if (added.includes(d.id)) record.owned.push(d.id);
    return added;
  }
  function ending(choice) {
    load();
    if (!record.finds.includes('ferry') || !['light','free'].includes(choice)) return;
    if (discover([choice]).length) save();
  }
  function settle({ won, venue, table, clean, bet, charlie, ride, best, deck, clause, feat, duel, gambit, finds }) {
    load();
    const { stats, owned, signed } = record;
    stats.tables++;
    stats.best = Math.max(stats.best, count(best));
    let earned = 3;
    const reasons = [];
    function award(points, label, stat) {
      earned += points;
      reasons.push(label);
      if (stat) stats[stat]++;
    }
    if (won) {
      award(1, duel ? 'Duel' : 'Win', 'wins');
      if (duel) stats.duels++;
      if (!duel && table === 2) {
        award(2, 'Boss', 'bosses');
        if (gambit === 'bounty') award(2, 'Bounty');
        if (venue === 5) stats.clears++;
      }
      if (!duel && venue >= 2) award(venue >= 4 ? 2 : 1, 'Deep run');
      if (clean) award(1, 'Clean', 'clean');
      const risk = !duel && clauseFor(clause);
      if (risk) award(risk.bonus, risk.name, 'clauseWins');
    }
    if (bet) award(1, 'Bet', 'bets');
    if (ride) award(1, 'Ride', 'rides');
    if (charlie) award(2, 'Charlie', 'charlies');
    const signature = !!feat && deckIds.includes(deck) && owned.includes(deck) && !signed.includes(deck);
    if (signature) signed.push(deck);
    record.scrip += earned;
    const discoveries = duel ? [] : discover(finds);
    save();
    return { earned, discoveries, reason: reasons.join(' · ') || 'Table played', signature };
  }

  return { state, decks, secretDecks, pack, ending, clauses, chapters, epilogue, match, recordMatch, matchReward, buy, choose, setClause, prestige, prestigeCost, settle };
})();

;
'use strict';

// Every date has a fresh 70-card shoe. Orders are saved as indices rather
// than card objects so two visits cannot share any mutable game state.
window.Midnight = (() => {
  const dayMs = 86400000;
  const days = (now = Date.now()) => Array.from({length: 7}, (_, i) =>
    new Date(now - i * dayMs).toISOString().slice(0, 10));
  const charms = ['oddwick', 'evenkeel', 'lowlamps', 'eleventh', 'beacon', 'longfuse'];
  const cache = new Map();
  const quotes = [
    '“Three neat columns, three good hands. Mind your arithmetic.”',
    '“The even cards are mine. I’ll lend you the odd ones.”',
    '“Count the little cards. People let them slip by.”',
    '“Eleven is a fine number. Seeing it twice is expensive.”',
    '“The higher you climb, the better the view.”',
    '“Three cards is a start. Four is where it gets interesting.”',
  ];

  // The rival, the deal generator and incoming telegrams all use the same
  // Midnight rules. A telegram provides legal inputs only, never a score.
  // Stop on the first illegal move or unfinished hand. Never touch S.
  function simulate(shoe, charm, next) {
    const state = { charms:[{id:charm}], loadout:{id:'house'} };
    const hands = [];
    let top = 0, total = 0, held = null, pocketUsed = false, rideUsed = false;
    for (let i = 0; i < 3; i++) {
      const hand = { nums:held ? [held] : [], specials:[], wards:[], specialCount:0, ride:false };
      const record = { fromPocket:held, draws:[], pocket:null, call:null };
      held = null;
      let bust = false, charlie = false, riding = false;
      while (true) {
        const move = next(i, hand.nums.length, top, pocketUsed, rideUsed);
        if (move === 'S') {
          if (!hand.nums.length) return null;
          break;
        }
        if (move === 'B') {
          if (pocketUsed || hand.nums.length < 2 || i === 2) return null;
          pocketUsed = true;
          held = record.pocket = hand.nums.pop();
          continue;
        }
        riding = move !== 'H';
        if (riding) {
          if (rideUsed || hand.nums.length < 3 || !/^[R1-4]$/.test(move)) return null;
          rideUsed = true;
          if (move !== 'R') hand.call = record.call = SUITS[Number(move) - 1];
        }
        const c = shoe[top++];
        if (!c) return null;
        record.draws.push(c);
        if (c.kind === 'sp') {
          hand.specialCount++;
          (c.sp === 'ward' ? hand.wards : hand.specials).push(c);
          hand.ride = riding && !hand.call;
        } else if (hand.nums.some(n => n.rank === c.rank)) {
          if (!hand.wards.pop()) { bust = true; break; }
          // A saved pair consumes a Ride and pays at ordinary odds.
        } else {
          hand.nums.push(c);
          hand.ride = riding && (!hand.call || c.suit === hand.call);
          charlie = hand.nums.length === 7;
        }
        if (riding || charlie) break;
      }
      const points = bust ? 0 : scoreHand(hand, charlie, state).total;
      total += points;
      hands.push({ ...record, points, bust, charlie, riding, ride:bust ? riding : hand.ride });
    }
    return { hands, total };
  }
  function play(shoe, charm, stops, rideHand) {
    return simulate(shoe, charm, (i, count) => count < stops[i] ? 'H' : i === rideHand ? 'R' : 'S');
  }
  function replay(deal, moves) {
    const deck = starterDeck();
    let pos = 0;
    const result = simulate(deal.order.map(i => deck[i]), deal.charm, () => moves[pos++]);
    return pos === moves.length ? result : null;
  }

  function edition(day) {
    if (cache.has(day)) return cache.get(day);
    const serial = Date.parse(day + 'T00:00:00Z') / dayMs;
    if (!Number.isInteger(serial)) throw new Error('Invalid date');
    const index = ((serial % charms.length) + charms.length) % charms.length;
    const charm = charms[index], opponent = Campaign.decks[index];
    const random = new Math.seedrandom('house-of-sevens/midnight/v1/' + day);
    const cards = starterDeck();
    // A deal must have a verified winning line without knowing a suit or
    // using Pocket. Reject lopsided rounds before showing the invitation.
    for (let attempt = 0; attempt < 256; attempt++) {
      const order = cards.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      const shoe = order.map(n => cards[n]);
      const rival = play(shoe, charm, [3,3,3], index % 3);
      if (rival.total < 58 || rival.total > 180 || rival.hands.filter(h => h.bust).length > 1) continue;
      const lines = [[4,3,3],[3,4,3],[3,3,4],[2,3,5],[4,4,2],[3,2,3],[5,2,4]];
      const canWin = lines.some(stops => stops.some((count, i) =>
        count >= 3 && play(shoe, charm, stops, i).total >= rival.total + 10));
      if (!canWin) continue;
      const deal = { day, index, charm, rival:opponent.rival, art:opponent.art, color:opponent.color,
        quote:quotes[index], charmName:CHARM[charm].name, charmDesc:CHARM[charm].desc(),
        par:rival.total, rivalHands:rival.hands, order };
      cache.set(day, deal);
      return deal;
    }
    throw new Error('Could not find a playable shoe');
  }
  function describe(day) {
    const { order, rivalHands, ...card } = edition(day);
    return { ...card, ...Campaign.match(day), persistent:Campaign.state().persistent, reward:Campaign.matchReward };
  }
  function start(day) {
    const { rivalHands, order } = edition(day);
    return { ...describe(day), rivalHands, order };
  }

  // An optional puzzle for a *completed* daily deal. Explore legal lines
  // using the exact replay scorer. For a known next card we can ignore
  // losing calls: a matching call dominates a plain Ride on a safe number,
  // a plain Ride dominates a miss on a special, and Hit (then Stand if
  // insured) leaves a player at least as well off on a pair.
  const crowns = new Map();
  function crown(day) {
    if (crowns.has(day)) return crowns.get(day);
    const deal = edition(day), deck = starterDeck();
    const shoe = deal.order.map(i => deck[i]);
    const branches = [''];
    let best = null;
    while (branches.length) {
      let moves = branches.pop(), cursor = 0;
      const line = simulate(shoe, deal.charm, (i,count,top,pocketUsed,rideUsed) => {
        if (cursor < moves.length) return moves[cursor++];
        if (count) branches.push(moves+'S');
        if (!pocketUsed && count >= 2 && i < 2) branches.push(moves+'B');
        if (!rideUsed && count >= 3) {
          const card = shoe[top];
          branches.push(moves + (card.kind === 'num' ? 1 + SUITS.indexOf(card.suit) : 'R'));
        }
        cursor++;
        moves += 'H';
        return 'H';
      });
      if (!best || line.total > best.total || (line.total === best.total && moves.length < best.moves.length)) {
        best = { ...line, moves };
      }
    }
    crowns.set(day,best);
    return best;
  }
  return { start, days, describe, replay, crown };
})();

;
'use strict';

// The Wire, first issue. An H7 code records a day and a sequence of moves.
// Three hands can consume at most 21 numbers, four specials, a saved pair,
// three Stands and one Pocket. A bust takes the place of a seventh number.
// Four base32 digits carry the day and move count, then 3 bits per move,
// then two check digits for mistypes. No player identifiers or save data.
window.Wire = (() => {
  const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const moves = 'HBSR1234';
  const epoch = Date.UTC(2020,0,1), ms = 86400000;
  const encode = (number, bits) => number.toString(2).padStart(bits,'0');
  function check(s) {
    let n = 7;
    for (const char of s) n = (n * 37 + char.charCodeAt(0)) % 1021;
    return alphabet[n >> 5] + alphabet[n & 31];
  }
  function write(day, actions) {
    const n = (Date.parse(day + 'T00:00:00Z') - epoch) / ms;
    if (!Number.isInteger(n) || n < 0 || n > 32767 || !/^[HBSR1-4]{6,30}$/.test(actions)) return null;
    let bits = encode(n,15) + encode(actions.length,5);
    for (const action of actions) bits += encode(moves.indexOf(action),3);
    const text = bits.match(/.{1,5}/g).map(g => alphabet[parseInt(g.padEnd(5,'0'),2)]).join('');
    return 'H7-' + (text + check(text)).match(/.{1,4}/g).join('-');
  }
  function read(input) {
    if (typeof input !== 'string' || input.length > 64) return null;
    const text = input.toUpperCase().replace(/[\s-]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');
    if (!text.startsWith('H7') || text.length < 12 || text.length > 26) return null;
    const body = text.slice(2,-2);
    if (check(body) !== text.slice(-2)) return null;
    let bits = '';
    for (const char of body) {
      const digit = alphabet.indexOf(char);
      if (digit < 0) return null;
      bits += encode(digit,5);
    }
    const date = epoch + parseInt(bits.slice(0,15),2) * ms;
    if (date > Date.now()) return null;
    const day = new Date(date).toISOString().slice(0,10);
    const length = parseInt(bits.slice(15,20),2);
    let actions = '';
    for (let i = 20; i < 20 + length * 3; i += 3) actions += moves[parseInt(bits.slice(i,i+3),2)];
    const code = write(day,actions);
    if (!code || code.replaceAll('-','') !== text) return null;
    const deal = Midnight.start(day);
    const result = Midnight.replay(deal, actions);
    if (!result) return null;
    return { ...deal, ghost:true, rival:'Friend', color:'#863724', code,
      par:result.total, rivalHands:result.hands, quote:'“Same shoe. Same charm. Let’s see what you make of it.”' };
  }
  return { write, read };
})();
// Hand-engraved seal for the telegraph office. The wings turn out from
// the brass rim once, on receipt. The ribbon and stamp are part of the die.
window.WireDesk = (() => {
  const petals = Array.from({length:40},(_,i) => `<g transform="rotate(${i*9} 180 150)">
    <ellipse cx="180" cy="40" rx="10" ry="18" fill="none" stroke="#d59149" stroke-width="1.7"/>
    <path d="M180 46l-3-15 3-13 3 13z" fill="#f6cd72"/></g>`).join('');
  const feathers = `<path d="M119 144Q82 116 5 76Q18 126 48 135L25 135Q43 171 69 169L53 176Q74 198 113 184Z" fill="url(#wireGold)" stroke="#311c15" stroke-width="4"/>
    <path d="M112 143Q60 127 18 93Q47 130 96 141Q72 141 40 136Q58 152 99 151Q76 153 61 156Q76 162 100 160Q81 169 65 176Q93 178 107 169" fill="#592e1e"/>
    <path d="M118 140Q68 120 36 99M112 147Q79 143 53 134M104 156Q90 154 70 159M102 166L77 175" stroke="#ffea9e" stroke-width="2" fill="none"/>`;
  const seal = `<svg aria-hidden="true" class="mm-cameo wire-seal" viewBox="0 0 360 300">
    <defs>
      <linearGradient id="wireGold" x1=".25" x2=".7" y2="1"><stop stop-color="#df903e"/><stop offset=".28" stop-color="#fff3ae"/><stop offset=".66" stop-color="#e29b40"/><stop offset=".87" stop-color="#ffe599"/><stop offset="1" stop-color="#975122"/></linearGradient>
      <pattern id="wireLines" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><rect width="3" height="3" fill="#121d22"/><path d="M0 1H3" stroke="#b37638" stroke-width=".6"/></pattern>
    </defs>
    <circle cx="180" cy="150" r="122" fill="#211719" stroke="url(#wireGold)" stroke-width="4"/>
    ${petals}
    <circle cx="180" cy="150" r="103" fill="url(#wireLines)" stroke="url(#wireGold)" stroke-width="6"/>
    <circle cx="180" cy="150" r="94" fill="none" stroke="#d5a05b" stroke-width="3" stroke-dasharray="2.5 5"/>
    <path d="M170 45L124 112 161 101 151 148 198 79 163 89 191 44Z M204 156L155 225 194 217 172 258 242 197 205 203 229 162Z" fill="#ffcc57" stroke="#472512" stroke-width="3"/>
    <g class="wire-wings">${feathers}<g transform="translate(360) scale(-1 1)">${feathers}</g></g>
    <g transform="rotate(-9 180 150)" stroke="#411f15" stroke-linejoin="round">
      <rect x="94" y="92" width="172" height="118" rx="6" fill="#331b0f" stroke-width="5"/>
      <rect x="97" y="91" width="166" height="113" rx="4" stroke-width="2" fill="url(#wireGold)"/>
      <path d="M99 99L179 166 261 98 M98 202L164 148 M262 202L197 147" fill="none" stroke-width="3"/>
      <path d="M100 95H260L180 161Z" fill="#ffeea4" stroke-width="2"/>
      <path d="M112 100H246L180 152Z" stroke-width="1.4" stroke-dasharray="3 2" fill="none"/>
      <g class="wire-wax">
        <path d="M181 121Q192 115 201 128Q217 130 209 148Q221 160 208 167Q209 181 189 178Q176 191 166 178Q148 179 150 162Q138 149 152 141Q152 124 167 126Z" stroke-width="3" fill="#b13018"/>
        <circle cx="180" cy="151" r="24" fill="#782214" stroke="#eb5729" stroke-width="3"/>
        <path d="M165 137H193L177 169H168L185 143H171L169 148H165Z" fill="#ffd681"/>
      </g>
    </g>
  </svg>`;
  const symbol = '<svg aria-hidden="true" viewBox="0 0 40 28" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="2" y="2" width="36" height="24" rx="2"/><path d="M3 4L20 17 37 4 M3 24L15 13 M25 13L37 24"/></svg>';

  function telegram(d, outgoing, day) {
    return `<div class="mm-profile">
      <div class="mm-caption">House Telegraph</div>${seal}
      <div class="mm-name"><h3>${outgoing ? 'Your telegram' : 'Play a friend'}</h3>
        <blockquote>${outgoing ? 'Only the date and your moves travel over the wire.' : 'Three hands each. One shared shuffle. High score takes the match.'}</blockquote>
      </div>
    </div>
    <div class="mm-slip wire-slip">
      <div class="mm-date"><div><small>${outgoing ? 'Outgoing' : 'Incoming'} &nbsp; ✦ &nbsp; Midnight Match</small></div></div>
      ${outgoing ? `
        <h2>Can they beat <span class="mm-target">${d.score}</span>?</h2>
        <p class="mm-terms">Tell them to open Midnight Match, choose <b>Play a friend</b> and enter this code.</p>
        <input class="wire-code" aria-label="Challenge code" readonly value="${d.wire}">
        <button class="mm-play" data-action="send" autofocus>Copy code</button>
        <div class="wire-or">or</div>
        <button class="wire-link" data-action="pass">Pass this device ›</button>
        <p class="mm-history">They’ll play the same deal from ${day}.</p>` : `
        <h2>Have a code?</h2>
        <p class="mm-terms">Enter a friend’s telegram to take their seat<br>and try to beat their score.</p>
        <input class="wire-code" aria-label="Enter challenge code" aria-describedby="wire-status" autofocus maxlength="64" placeholder="H7-…" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go">
        <span id="wire-status" role="status" hidden></span>
        <button class="mm-play" data-action="read">Open challenge</button>
        <div class="wire-or">or</div>
        <button class="wire-link" data-action="start">Set a score ›</button>
        <p class="mm-history">Play ${day}, then share your code.</p>`}
    </div>`;
  }

  // Only shown after both parties have played their last card.
  function trace(player, h) {
    const card = c => {
      const symbol = c.kind === 'num' ? `${c.rank}<svg viewBox="-6 -6 112 112"><use href="#su-${c.suit}"/></svg>` :
        c.sp === 'stack' ? '+6' : c.sp === 'ward' ? 'Ins.' : '×2';
      const label = c.kind === 'num' ? cardName(c) : SPECIAL[c.sp].name;
      return `<span class="wire-card ${c === h.pocket ? 'away' : c === h.fromPocket ? 'held' : h.bust && c === h.draws.at(-1) ? 'pair' : ''}"
        aria-label="${label}" role="img">${symbol}</span>`;
    };
    const note = [h.fromPocket && 'From Pocket', h.pocket && 'Pocketed ' + h.pocket.rank,
      h.call ? 'Called ' + SUIT_NAME[h.call] : h.riding && !h.ride ? 'Ride pushed' : '',
      h.charlie && 'Charlie', h.bust ? 'Pair · Bust' : h.ride ? (h.call ? '×5' : 'Ride ×2') : h.call ? 'Miss' : !h.charlie && !h.riding && 'Stood'].filter(Boolean).join(' · ');
    return `<div class="wire-row"><strong>${player} <b>${h.points}</b></strong>
      <div>${h.fromPocket ? card(h.fromPocket) : ''}${h.draws.map(card).join('')}</div>
      <p>${note}</p></div>`;
  }
  function hint(d,i) {
    if (d.ghost || !d.won) return '';
    const target = Midnight.crown(d.day);
    if (d.best === target.total) return `<p class="mm-prize">Perfect score · ${target.total}</p>`;
    const h = target.hands[i];
    const note = h.pocket ? `Pocket the ${h.pocket.rank} in this hand.` :
      h.bust ? 'Even a bust can set up the next hand.' :
      h.charlie ? 'Find a way to reach seven numbers.' :
      h.riding ? 'This is the hand for your Ride.' :
      h.draws.length === 0 ? 'Stand with the card from your Pocket.' :
      `Try standing after ${h.draws.length === 1 ? 'one draw' : h.draws.length + ' draws'}.`;
    return `<button class="wire-clue" data-action="clue">Clue for a perfect ${target.total} ›</button>
      <div class="wire-hint" tabindex="-1" hidden><b>Hand ${i+1} · ${h.points} points</b> ${note}</div>`;
  }
  function review(d, i) {
    const { hands } = Midnight.replay(d, d.moves);
    return `<div class="mm-slip wire-log">
      <div class="mm-date">${[1,2,3].map(n => `<button data-action="hand" data-index="${n-1}" aria-pressed="${i===n-1}">Hand ${n}</button>`).join('')}</div>
      ${trace('You',hands[i])}${trace(d.rival,d.rivalHands[i])}
      ${hint(d,i)}
      <button class="wire-link" data-action="return">Back to scorecard</button></div>`;
  }
  return { seal, symbol, telegram, review };
})();

;
// The back of the bookmaker's ticket is a counteroffer. Changes to the
// preview never touch the actual run. The signature is binding on entry.
'use strict';
window.Gambits = (() => {
  const bountyCash = 8;
  const deals = {
    blitz:{
      name:'All in', limit:'Lose one hand', benefit:'×1.5 odds', effect:'Every hand',
      note:'Play one fewer hand. Multiply the odds of every hand by 1.5.',
      drawing:'M36 4L13 33H28L21 56 47 24H32Z',
    },
    steady:{
      name:'Steady hand', limit:'Give up all Rides', benefit:'×1.5 odds', effect:'2–3 numbers',
      note:'Exactly two or three numbers on the felt earn ×1.5 odds. No Rides at this table.',
      drawing:'M10 21L36 13 44 47 18 54Z M23 16L24 6H51V41H43 M21 29L27 20 36 31 30 43Z',
    },
    bounty:{
      name:'The bounty', limit:'Target rises 25%', benefit:'+$' + bountyCash, effect:'+2 Scrip',
      note:'Win against the higher target for an extra $' + bountyCash + ' at the cashier and 2 Scrip.',
      drawing:'M12 22L6 12 24 18 30 5 36 18 54 12 46 32H14Z M15 39H45V46H15Z M30 17L35 24 30 29 25 24Z',
    },
  };
  function medallion(id) {
    return `<svg class="gb-die" viewBox="-5 -5 70 70" aria-hidden="true" stroke="currentColor" fill="none">
      <circle cx="30" cy="30" r="33" stroke-width="2"/>
      <circle cx="30" cy="30" r="29" stroke-dasharray="1.6 3.2" stroke-width="3"/>
      <path d="${deals[id].drawing}" stroke-width="3" stroke-linejoin="round"/></svg>`;
  }
  function offer(panel) {
    const bets = panel.querySelector('.tc-bets'), status = panel.querySelector('.hp-status');
    const seat = panel.querySelector('.btn.primary'), target = panel.querySelector('.tc-target b');
    const hands = panel.querySelector('.tc-target small'), reward = panel.querySelector('.tc-reward');
    const cashText = reward.textContent, betCaption = status.textContent;
    let pick = null;
    const see = document.createElement('div');
    see.className = 'gb-choose';
    see.setAttribute('role','group');
    see.setAttribute('aria-label', 'Optional table terms');
    see.innerHTML = '<button type="button" aria-pressed="true">Boss deals</button><button type="button" aria-pressed="false">Side bets</button>';
    const counter = document.createElement('div');
    counter.className = 'gb-offer';
    counter.innerHTML = `<p>Optional · This table only</p>${Object.entries(deals).map(([id,d]) => {
      const locked = id === 'blitz' && S.handsMax < 2;
      return `<button type="button" data-gambit="${id}" aria-pressed="false" ${locked ? 'disabled' : ''}>
        ${medallion(id)}<b>${d.name}</b><span>${locked ? 'Needs two hands' : d.limit}</span>
        <strong>${d.benefit}</strong><small>${d.effect}</small></button>`;
    }).join('')}`;
    bets.before(see, counter);
    bets.hidden = true;
    const cards = [...counter.querySelectorAll('button')];
    const [front,back] = see.children;
    const goal = () => pick === 'bounty' ? Math.ceil(S.target * 1.25) : S.target;
    const handsLeft = () => S.handsMax - Number(pick === 'blitz');
    function preview() {
      for (const b of cards) b.setAttribute('aria-pressed', String(b.dataset.gambit === pick));
      target.textContent = goal().toLocaleString();
      hands.textContent = 'in ' + handsLeft() + (handsLeft() === 1 ? ' hand' : ' hands');
      reward.textContent = pick === 'bounty'
        ? `Win $${PAY[S.table] + bountyCash} plus spare hands and 2 extra Scrip` : cashText;
      seat.textContent = pick ? 'Accept deal' : 'Take a seat';
      status.textContent = !bets.hidden ? betCaption : !pick ? 'No deal · Keep the house rules' :
        pick === 'steady' ? '2 or 3 number cards only · No Rides' :
        pick === 'bounty' ? 'Beat ' + goal().toLocaleString() + ' to claim the bounty' :
        handsLeft() + (handsLeft() === 1 ? ' hand' : ' hands') + ' · All odds multiplied by 1.5';
    }
    function switchSide(frontOn) {
      if (frontOn === bets.hidden) return;
      // Switching books withdraws the previous selection. Use the original
      // bet handler to keep its chip and aria-pressed state in sync.
      bets.querySelector('.bet.on')?.click();
      pick = null;
      counter.hidden = !frontOn;
      bets.hidden = frontOn;
      front.setAttribute('aria-pressed', String(frontOn));
      back.setAttribute('aria-pressed', String(!frontOn));
      preview();
      Sound.slide();
    }
    front.onclick = () => switchSide(true);
    back.onclick = () => switchSide(false);
    for (const b of cards) b.onclick = () => {
      pick = pick === b.dataset.gambit ? null : b.dataset.gambit;
      preview();
      if (pick) Sound.gambit(pick);
      else Sound.click();
    };
    preview();
    return () => {
      if (!pick || S.pick || !bets.hidden) return;
      S.round.gambit = pick;
      S.target = goal();
      S.handsMax = S.handsLeft = handsLeft();
      if (pick === 'steady') S.rideLeft = 0;
      Sound.stamp();
    };
  }
  function print(el, id) {
    const d = deals[id];
    el.hidden = false;
    el.className = 'betslip gb-slip';
    el.classList.toggle('lit', id === 'steady' && [2,3].includes(S.hand?.nums.length));
    const rule = id === 'bounty' ? '+$8 · +2 Scrip' : (id === 'steady' ? '2–3 · ×1.5' : 'All · ×1.5');
    html(el,`<span class="bs-cap">Boss deal</span><b>${d.name}</b><span class="bs-odds">${rule}</span>`);
    el.tip = '<b>' + d.name + '</b>' + d.note;
  }
  return { offer, print, bountyCash, valid:id => typeof id === 'string' && Object.hasOwn(deals,id) };
})();

;
// Rival terms live on the round, so a saved seat can resume between cards
// without rerolling a copied charm, charging twice or repeating an offer.
'use strict';
window.Nemeses = (() => {
  const bosses = [
    { id:'widow', name:'The Widow', k:1, rule:'Trade a higher target for better odds. Offers improve at ⅓ and ⅔ of target.' },
    { id:'clock', name:'The Clockmaker', k:1, rule:'A new rule each hand. Match it for ×1.5 odds or take ×0.75.' },
    { id:'baron', name:'The Baron', k:.9, rule:'Copies a charm. When it scores he takes a quarter of the hand.' },
    { id:'vault', name:'The Collector', k:.85, rule:'Your rightmost charm stays locked away until you win.' },
    { id:'devil', name:'The Devil', k:1, rule:'One last hand costs all your cash and half your score.' },
  ];
  const hours = [
    ['End on an odd number', a => a.at(-1).rank % 2 === 1],
    ['Bank 3 or fewer numbers', a => a.length <= 3],
    ['End on an even number', a => a.at(-1).rank % 2 === 0],
    ['Bank 4 or more numbers', a => a.length >= 4],
  ];
  const vows = [
    { rate:1.5, price:15, line:'A little more to play for, darling?' },
    { rate:2, price:20, line:'Half my heart is already yours.' },
    { rate:3, price:25, line:'So close. Let me give you everything.' },
  ];
  // A passive charm leaves no scoring steps. If the rack contains only
  // passives the Baron copies one as a standing levy instead.
  const passive = new Set(['ash','spareward','purse','heron','sixth','afterglow','key','twin','bookie','compcard']);
  function prepare() {
    const r = S.round;
    if (bossIs('baron') && S.charms.length) {
      r.mirror = (S.charms.find(k => !passive.has(k.id)) || S.charms[0]).id;
    }
    if (bossIs('vault') && !r.hostage && S.charms.length) {
      const k = r.hostage = S.charms.pop();
      Rack.get(k)?.destroy();
      Rack.delete(k);
    }
  }
  function reclaim() {
    if (!bossIs('vault') || !S.round.hostage) return;
    const k = S.round.hostage;
    S.charms.push(k);
    delete S.round.hostage;
    layoutRack();
    window.HouseEye?.release(k);
    fireCharm(k.id, 'Returned');
  }
  function badge() {
    const id = S.round.mirror || S.round.hostage?.id;
    if (!id || !Object.hasOwn(CHARM,id) || (S.round.mirror && !C(id))) return HouseEye.badge(S.boss.id);
    return `<span class="nm-mini nm-${S.boss.id}" aria-hidden="true">
      <img alt="" src="${artURL('plate/'+id+'.webp')}"></span>`;
  }
  function rule(ticket = false) {
    const r = S.round;
    switch (S.boss?.id) {
      case 'widow':
        if (ticket) return S.boss.rule;
        if (r.vow === S.handNo && vows[r.widow-1]) return 'Signed · ×' + vows[r.widow-1].rate + ' odds this hand';
        return r.widow === 3 ? 'No more offers.' : 'Next offer at ' + Math.ceil(S.target * (r.widow || 1) / 3) + ' points.';
      case 'clock': {
        const hour = hours[Math.max(0,S.handNo) % hours.length][0];
        return ticket ? 'New rule each hand. First up, ' + hour.toLowerCase() + ' for ×1.5 odds. Miss for ×0.75.' :
          hour + ' for ×1.5, else ×0.75.';
      }
      case 'baron': {
        const name = CHARM[r.mirror]?.name;
        if (!name) return 'An empty rack. No charm to copy.';
        if (!C(r.mirror)) return 'The charm is gone. His mirror is empty.';
        return passive.has(r.mirror) ? 'Copies ' + name + ' · ×0.75 every hand.' :
          'Copies ' + name + ' · ×0.75 when it scores.';
      }
      case 'vault':
        if (r.hostage) return CHARM[r.hostage.id].name + ' locked until you win.';
        return S.take >= S.target ? 'The vault is open.' : 'An empty rack. Nothing to lock away.';
      case 'devil':
        if (r.borrowed) return 'Final hand. No more bargains.';
        if (ticket) return S.boss.rule + ' With neither, the target rises 25%.';
        break;
    }
    return S.boss.rule;
  }

  // The preview and the count-out evaluate the same immutable terms.
  function score(game,H,steps,push) {
    const r = game.round, id = game.boss?.id;
    if (!r || !H.nums.length) return;
    if (id === 'widow' && r.vow === game.handNo && vows[r.widow-1]) {
      push({from:'Widow', type:'xodds', val:vows[r.widow-1].rate});
    }
    if (id === 'clock') {
      const match = hours[game.handNo % hours.length][1](H.nums);
      push({from:'Clock', type:'xodds', val:match ? 1.5 : .75});
    }
    if (id === 'baron' && r.mirror && game.charms.some(k => k.id === r.mirror) && (passive.has(r.mirror) ||
        steps.some(s => s.charm === r.mirror && s.from !== 'Gilt' && !(s.flip && s.val === 1)))) {
      push({from:'Baron', type:'xodds', val:.75});
    }
  }
  function bargain(caption,line,benefit,price,terms,yes,no) {
    const id = S.boss.id;
    Cameos.speak(id);
    return modal(`<div class="nm-seal">${HouseEye.figure(id)}</div>
      <div class="nm-caption">${caption}</div><h2>${S.boss.name}</h2>
      <p class="nm-line">“${line}”</p>
      <div class="nm-terms"><strong>${benefit}</strong><span>${price}</span></div>
      <p class="nm-print">${terms}</p>`,
      [[yes,true,'primary'],[no,false,'']], 'nm-bargain nm-'+id, id==='widow' ? false : undefined);
  }
  async function beginHand() {
    if (bossIs('clock')) {
      Sound.reelStop(S.handNo % 3);
      if (S.handNo > 0) Cameos.react('tick');
      return;
    }
    if (!bossIs('widow')) return;
    const tier = 1 + Math.min(2, Math.floor(3 * S.take / S.target));
    if (tier <= (S.round.widow || 0)) return;
    const {rate,price,line} = vows[tier-1];
    S.round.widow = tier;
    const yes = await bargain('Offer ' + tier + ' of 3', line, '×' + rate + ' odds this hand',
      'Raise the target by ' + price + ' points',
      'Banked ' + S.take + ' · Target ' + S.target + ' → ' + (S.target + price) +
      '<br>The higher target stays even if you bust.', 'Sign the deal', 'Pass');
    if (yes) {
      S.target += price;
      S.round.vow = S.handNo;
      Sound.stamp();
    }
  }
  async function lastChance() {
    if (!bossIs('devil') || S.round.borrowed) return false;
    const keep = Math.floor(S.take / 2), broke = S.cash === 0 && S.take === 0;
    const target = broke ? Math.ceil(S.target * 1.25) : S.target;
    const yes = await bargain('Out of hands', 'No need to leave. I can keep the lights on.',
      'One final hand', broke ? 'Raise the target by 25%' : 'Pay all your cash and half your score',
      (broke ? 'Empty purse and no score · Target ' + S.target + ' → ' + target :
        'Cash $' + S.cash + ' → $0 · Score ' + S.take + ' → ' + keep) +
      '<br>Bank ' + (target - keep) + ' more points in one hand to win.',
      'Buy one hand', 'Accept defeat');
    if (!yes) return false;
    S.round.borrowed = true;
    S.target = target;
    S.take = keep;
    S.cash = 0;
    S.handsMax++;
    S.handsLeft = 1;
    Sound.heartbeat();
    return true;
  }
  return { bosses, prepare, reclaim, score, rule, badge, beginHand, lastChance };
})();

;
'use strict';

// Definitions also own their scoring and settlement rules. Only settlement
// writes to a run. A replay can evaluate a frozen hand without a live seat.
globalThis.Orchestra = (() => {
  const icons = {
    Suit:'✥', Rank:'⚄', Pocket:'◇', Ride:'➶', Guard:'⚿',
    Cash:'¤', Grit:'♠', Growth:'❧', Echo:'♫', Craft:'✧'
  };
  const families = Object.keys(icons);
  const legacy = {
    tinderbox:'Cash', oddwick:'Rank', evenkeel:'Rank', lowlamps:'Rank',
    mothjar:'Rank Pocket', firstlight:'Grit', eleventh:'Rank', ash:'Grit Cash',
    beacon:'Rank', longfuse:'Grit', echo:'Rank Echo', brinkman:'Grit Ride',
    lastcandle:'Grit', runofthree:'Rank', kindling:'Growth Grit', bellows:'Growth Grit',
    spareward:'Guard', purse:'Cash', goldenhour:'Cash', ascetic:'Echo',
    heron:'Pocket Guard', sparkwing:'Craft', sevensong:'Grit', sixth:'Rank Grit',
    afterglow:'Grit Guard', key:'Guard', twin:'Guard', hotstreak:'Growth',
    martingale:'Grit Growth', roulette:'Rank Cash', bookie:'Cash', compcard:'Cash',
    luckycoin:'Cash', bell:'Ride Suit'
  };
  const tagsById = new Map(Object.entries(legacy).map(([id, list]) => [id, list.split(' ')]));
  const defs = [], rules = new Map();
  const tags = id => tagsById.get(id) || [];
  function charm(id, name, rarity, list, text, play, change, progress) {
    const group = list.split(' ');
    tagsById.set(id, group);
    const desc = k => text + (progress && k?.n != null ? ' ' + progress(k.n) : '');
    defs.push({ id, name, rar:rarity[0], cost:Number(rarity.slice(1)), icon:icons[group[0]],
      tags:group, desc, ...(change ? {n:0} : {}) });
    rules.set(id, {play, change, echo:group[0] === 'Echo'});
  }

  const suits = ['coin','key','flame','eye'];
  const suitNames = ['Coins','Keys','Flames','Eyes'];
  const sum = a => a.reduce((s,v) => s + v, 0);
  const count = (a,test) => a.filter(test).length;
  const chips = chips => ({chips});
  const odds = odds => ({odds});
  const times = xodds => ({xodds});
  const rounded = v => Math.round(v * 100) / 100;
  const nowChips = n => 'Now +' + n + ' chips.';
  const nowOdds = n => 'Now +' + rounded(n / 100) + ' odds.';
  const positions = (a,test) => count(a, (v,i) => i > 0 && test(a[i-1],v));
  const same = (a,b) => tags(a?.id).some(t => tags(b?.id).includes(t));
  function context(g, h, charlie, bust) {
    const cards = h.nums, ranks = cards.map(c => c.rank), palette = cards.map(c => c.suit);
    // A returned card loses its temporary flag when discarded. The hand
    // keeps the link, so later projections still see its original Wild.
    const wild = (c,i) => c.enh === 'wild' || c.linked || c.wildSeven || (h.linkedIds ? h.linkedIds.includes(c.id) : i === 0 && h.linked);
    const finished = (c,i) => c.enh || wild(c,i);
    const n = cards.length, distinct = new Set(ranks), colors = new Set(palette).size;
    const counts = Object.fromEntries(suits.map(s => [s,count(palette,v => v === s)]));
    const group = tag => count(g.charms,k => tags(k.id).includes(tag));
    return {
      g, h, charlie, bust, cards, ranks, palette, n, distinct, colors, counts, group,
      cash:g.cash || 0, round:g.round || {}, rack:g.charms, total:sum(ranks),
      first:cards[0], last:cards.at(-1), low:Math.min(...ranks), high:Math.max(...ranks),
      saved:h.saved || 0, wards:h.wards?.length || 0, wild, finished, marked:count(cards,finished),
      specials:h.specialCount || 0
    };
  }

  // Suits. Count numbers in felt order, even when a special came between them.
  charm('mint','Midnight Mint','C5','Suit Cash',
    'Each Coin adds 6 chips, plus 2 per other Cash charm.',
    x => chips(x.counts.coin * (6 + 2 * (x.group('Cash') - 1))));
  charm('locksmith','Locksmith','U6','Suit Guard',
    'Keys add 0.4 odds each. Double that with unused Insurance or a saved pair.',
    x => odds(x.counts.key * (x.wards || x.saved ? .8 : .4)));
  charm('firebreak','Firebreak','C5','Suit Rank',
    'After each Flame, add the next number’s value again as chips.',
    x => chips(sum(x.cards.map((c,i) => x.palette[i-1] === 'flame' ? c.rank : 0))));
  charm('owl','Night Watch','C5','Suit',
    'An Eye at either end adds 12 chips. Eyes at both ends of 2+ numbers also add 1 odds.',
    x => (x.first.suit === 'eye' || x.last.suit === 'eye') &&
      {chips:12, odds:Number(x.n > 1 && x.first.suit === 'eye' && x.last.suit === 'eye')});
  charm('prism','Prism Waltz','U6','Suit',
    'Exactly three suits give +0.8 odds. All four give ×1.8 instead.',
    x => x.colors === 4 ? times(1.8) : x.colors === 3 && odds(.8));
  charm('twinrail','Twin Rails','C5','Suit',
    'Each neighboring pair of numbers in the same suit gives +12 chips.',
    x => chips(12 * positions(x.palette,(a,b) => a === b)));
  charm('dyepot','Dyer’s Pot','R8','Suit Craft',
    'Three of a suit give ×1.8 odds. Four or more give ×3 instead.',
    x => {
      const best = Math.max(...Object.values(x.counts));
      return best >= 3 && times(best >= 4 ? 3 : 1.8);
    });
  charm('flagship','Flagship','U6','Suit Pocket',
    'Each later number matching the first suit gives +0.6 odds, or +1 on a Pocket return.',
    x => odds((x.counts[x.first.suit] - 1) * (x.h.fromPocket ? 1 : .6)));
  charm('ferrybell','Harbor Bell','C4','Suit',
    'Each Coin adds 10 chips if you have a Key. Each Key adds 4 chips if you have a Coin.',
    ({counts:c}) => c.coin && c.key && chips(c.coin * 10 + c.key * 4));
  charm('semaphore','Semaphore','U6','Suit Ride',
    'Each suit change between numbers adds 0.2 odds. Double on a successful Ride.',
    x => odds(positions(x.palette,(a,b) => a !== b) * (x.h.ride ? .4 : .2)));
  charm('compass','Brass Compass','U6','Suit',
    'Bank to lock your last suit. Next hand, +10 chips per match. A bust keeps the lock.',
    (x,k) => chips((x.counts[suits[k-1]] || 0) * 10),
    (x,k) => x.bust ? k : suits.indexOf(x.last.suit)+1,
    k => k ? 'Locked on ' + suitNames[k-1] + '.' : 'Unlocked.');
  charm('mosaic','Mosaic','R8','Suit Echo',
    'With 3+ suits, ×1.2 odds plus 0.3 per other Suit charm.',
    x => x.colors >= 3 && times(1.2 + .3 * (x.group('Suit')-1)));

  // Ranks. Wild numbers still have their printed value.
  charm('abacus','Abacus','C5','Rank',
    'Every full 15 in printed values adds 0.3 odds.',
    x => odds(.3 * Math.floor(x.total / 15)));
  charm('fork','Tuning Fork','U6','Rank',
    'Each distinct value with its double on the felt adds 1 odds.',
    x => odds(count([...x.distinct],r => x.distinct.has(2*r))));
  charm('pivot','See-Saw','U6','Rank',
    'Each pair of numbers totaling 14 adds 16 chips.',
    x => chips(16 * sum(x.ranks.map((r,i) => count(x.ranks.slice(0,i),v => r+v === 14)))));
  charm('ladder','Loft Ladder','C5','Rank',
    'Whenever the next number climbs, gain the size of the climb in chips, doubled.',
    x => chips(2 * sum(x.ranks.slice(1).map((r,i) => Math.max(0,r-x.ranks[i])))));
  charm('snake','Sidewinder','C5','Rank',
    'Each switch between odd and even adds 0.35 odds.',
    x => odds(.35 * positions(x.ranks,(a,b) => a%2 !== b%2)));
  charm('trident','Trident','U6','Rank',
    'Every 3, 6 or 9 gives 6 chips. Hold all three for ×3 odds too.',
    x => ({chips:6 * count(x.ranks,r => r%3 === 0), xodds:[3,6,9].every(r => x.distinct.has(r)) ? 3 : 1}));
  charm('blinds','Double Blinds','C4','Rank',
    'With exactly two numbers, gain their sum again in chips.',
    x => x.n === 2 && chips(x.total));
  charm('gallows','Tightrope','U6','Rank Grit',
    'With 3+ numbers, ×1.7 odds if the highest and lowest are at most 4 apart.',
    x => x.n >= 3 && x.high-x.low <= 4 && times(1.7));
  charm('telescope','Long Lens','C5','Rank Pocket',
    'Gain 3 chips per point between the first and last numbers.',
    x => chips(3 * Math.abs(x.first.rank-x.last.rank)));
  charm('cradle','Cat’s Cradle','R8','Rank',
    'If the first and last numbers total 14, ×2.5 odds. A 7 anywhere adds 7 chips once.',
    x => ({chips:x.distinct.has(7) ? 7 : 0, xodds:x.n > 1 && x.first.rank+x.last.rank === 14 ? 2.5 : 1}));
  charm('saw','Sawtooth','U6','Rank',
    'Gain 0.45 odds each time the numbers turn from rising to falling or back.',
    x => odds(.45 * count(x.ranks,(r,i,a) => (r-a[i-1]) * (a[i+1]-r) < 0)));
  charm('horizon','Far Horizon','R8','Rank Grit',
    'Printed values totaling 35 to 44 give ×1.4 odds. At 45+ get ×2.',
    x => x.total >= 35 && times(x.total >= 45 ? 2 : 1.4));

  // Pocket and Ride offer choices about when to bank and what to carry forward.
  charm('satchel','Satchel','C5','Pocket Rank',
    'While holding a Pocket card for next hand, gain twice its value in chips.',
    x => x.round.hold && chips(2 * x.round.hold.rank));
  charm('snip','Cutpurse','U6','Pocket Cash',
    'Pocket returns add 15 chips, plus 1 per dollar below $15.',
    x => x.h.fromPocket && chips(15 + Math.max(0,15-x.cash)));
  charm('thread','Golden Thread','R8','Pocket Craft',
    'A Pocket return gives ×1.5 odds. A linked return gives ×2.5 instead.',
    x => x.h.fromPocket && times(x.h.linked ? 2.5 : 1.5));
  charm('porter','Night Porter','U6','Pocket Growth',
    'Each bank with a returning Pocket card grows this by 5 chips, up to 30.',
    (x,k) => chips(k),
    (x,k) => !x.bust && x.h.fromPocket ? Math.min(30,k+5) : k, nowChips);
  charm('saddle','Side Saddle','U6','Ride Pocket',
    'Ride or Pocket return gives +0.75 odds. Both together give ×2 instead.',
    ({h}) => h.ride && h.fromPocket ? times(2) : (h.ride || h.fromPocket) && odds(.75));
  charm('freight','Fast Freight','R8','Ride Grit',
    'Each number past three adds 4 chips. On a Long Ride each adds 12 instead.',
    x => chips((x.n-3) * (x.h.long ? 12 : 4)));
  charm('pennant','Photo Finish','U6','Ride Rank',
    'A successful Ride adds the last number twice in chips, four times if it’s your highest.',
    x => x.h.ride && chips(x.last.rank * (x.last.rank === x.high ? 4 : 2)));
  charm('bugle','Last Bugle','R8','Ride Suit',
    'Call a suit. A hit gives ×1.5 extra odds. A miss that banks gives ×2.',
    x => !x.bust && x.h.call && times(x.h.ride ? 1.5 : 2));
  charm('spur','Silver Spur','C5','Ride',
    'Each Ride left adds 7 chips. A successful Ride also adds 0.6 odds.',
    x => ({chips:7 * (x.g.rideLeft || 0), odds:x.h.ride ? .6 : 0}));
  charm('pilot','Pilot Light','U6','Ride Guard',
    'A Long Ride gives +1 odds. With its guard intact, get ×2 instead.',
    x => x.h.long && (x.h.longGuard ? times(2) : odds(1)));

  charm('wax','Sealing Wax','C5','Guard',
    'Each unused Insurance adds 12 chips. A saved pair adds 12 more once.',
    x => chips(12 * (x.wards + Number(x.saved > 0))));
  charm('vault','Vault Door','U6','Guard Rank',
    'Your first bank locks its highest number for the run. Hold it for ×1.7 odds.',
    (x,k) => x.distinct.has(k) && times(1.7),
    (x,k) => k || (x.bust ? 0 : x.high),
    k => k ? 'Locked on ' + k + '.' : 'Unlocked.');
  charm('patch','Patchwork','R8','Guard Echo',
    'After saving a pair, gain ×1.5 odds plus 0.5 per other Guard charm.',
    x => x.saved && times(1.5 + .5 * (x.group('Guard')-1)));

  charm('broker','Pawnbroker','C5','Cash Craft',
    'Each trick up your sleeve adds 6 chips. Each point of Heat adds 4.',
    x => chips(6 * (x.g.sleeve?.length || 0) + 4 * (x.g.heat || 0)));
  charm('blackbook','Black Book','U6','Cash Echo',
    'Each other Cash charm adds 0.35 odds, doubled if you have $20 or more.',
    x => odds((x.group('Cash')-1) * (x.cash >= 20 ? .7 : .35)));
  charm('bread','Breadline','C4','Cash Grit',
    'Gain 2 chips per dollar below $10.',
    x => chips(2 * (10-x.cash)));
  charm('clover','Rainy Day','U6','Cash Guard',
    'Gain 1 chip per dollar up to 15. Unused Insurance raises the cap to 35.',
    x => chips(Math.min(x.cash,x.wards ? 35 : 15)));
  charm('tollgate','Turnpike','C5','Cash Rank',
    'The last digit of your cash is lucky. Hold it for +24 chips. Zero means 10.',
    x => x.distinct.has(x.cash%10 || 10) && chips(24));
  charm('ransom','King’s Ransom','R8','Cash Rank',
    'With an 11, gain ×1.3 odds plus 0.3 per full $10, up to ×2.5.',
    x => x.distinct.has(11) && times(1.3 + .3 * Math.min(4,Math.floor(x.cash/10))));
  charm('bail','Bail Money','U6','Grit Cash',
    'A bust stores your cash as chips, up to 40. Your next bank spends the chips.',
    (x,k) => !x.bust && chips(k),
    x => x.bust ? Math.min(x.cash,40) : 0, nowChips);
  charm('sandbag','Sandbag','C5','Grit',
    'With two hands left and less than half the target banked, gain ×2 odds.',
    x => x.g.handsLeft === 2 && x.g.take * 2 < x.g.target && times(2));
  charm('veil','Widow’s Veil','U6','Grit',
    'At a boss table, gain 0.6 odds plus 0.4 per bust this table.',
    x => x.g.boss && odds(.6 + .4 * (x.round.busts || 0)));
  charm('anchor','Sea Anchor','U6','Grit Guard',
    'Each bust this table adds 8 chips. Double this bonus on the last hand.',
    x => chips((x.round.busts || 0) * (x.g.handsLeft === 1 ? 16 : 8)));
  charm('sunrise','Daybreak','U6','Grit Growth',
    'After a bust, your next bank gets +5 chips per number in the busted hand.',
    (x,k) => !x.bust && chips(k),
    x => x.bust ? 5 * x.n : 0, nowChips);
  charm('sundial','Sundial','C5','Grit',
    'On odd-numbered hands gain 9 chips. On even hands gain 0.5 odds.',
    x => x.g.handNo%2 ? odds(.5) : chips(9));

  // Each counter lives on the purchased charm, including through a save.
  charm('vine','Climbing Vine','U6','Growth Suit',
    'Bank all four suits to grow by 0.4 odds, up to 3.2.',
    (x,k) => odds(k/100),
    (x,k) => !x.bust && x.colors === 4 ? Math.min(320,k+40) : k, nowOdds);
  charm('pearl','Cultured Pearl','U6','Growth Guard',
    'Each unused Insurance you bank grows this by 6 chips, up to 36.',
    (x,k) => chips(k),
    (x,k) => x.bust ? k : Math.min(36,k+6*x.wards), nowChips);
  charm('inkwell','Inkwell','C5','Growth Craft',
    'Each special dealt on a bank grows this by 0.25 odds, up to 2.5.',
    (x,k) => odds(k/100),
    (x,k) => x.bust ? k : Math.min(250,k + 25 * x.specials), nowOdds);
  charm('fossil','Fossil','U6','Growth',
    'Bank the opening hand of a table to grow by 5 chips, up to 35.',
    (x,k) => chips(k),
    (x,k) => !x.bust && x.g.handNo === 0 ? Math.min(35,k+5) : k, nowChips);
  charm('kiln','Potter’s Kiln','R8','Growth Grit',
    'Banks of 1–3 numbers store 0.5×, up to +2×. Cash it in on a bank of 5+.',
    (x,k) => !x.bust && x.n >= 5 && times(1+k/2),
    (x,k) => x.bust || x.n === 4 ? k : x.n >= 5 ? 0 : Math.min(4,k+1),
    k => 'Ready ×' + (1+k/2) + '.');
  charm('hourglass','Borrowed Time','U6','Growth Grit',
    'Start at +25 chips. Each bank loses 5 of this bonus. A bust restores it.',
    (x,k) => chips(25-k),
    (x,k) => x.bust ? 0 : Math.min(25,k+5), k => nowChips(25-k));

  // Echoes run once from left to right, after the other families. They read
  // actual awards, never re-run another rule or its settlement callback.
  charm('gramophone','Gramophone','R8','Echo',
    'Repeat the chips and added odds of the charm immediately left. Caps at 40 chips and +2 odds.',
    x => ({chips:Math.min(40,x.left.chips), odds:Math.min(2,x.left.odds)}));
  charm('baton','Conductor','U6','Echo',
    'For every 5 chips from the charm immediately left, gain 0.25 odds, up to +2.',
    x => odds(Math.min(2,Math.floor(x.left.chips/5)*.25)));
  charm('cymbal','Crash Cymbal','R8','Echo',
    'Repeat the largest odds multiplier from the charm immediately left, up to ×2.',
    x => times(Math.min(2,x.left.xodds)));
  charm('duet','Duet','U6','Echo',
    'Between two charms that share a tag, gain ×1.5 odds.',
    x => same(x.prev,x.next) && times(1.5));
  charm('choir','Choir Loft','R8','Echo',
    'Gain ×1.25 odds for each charm that scored to the left, compounded and rounded to hundredths.',
    x => times(1.25 ** x.before.length));
  charm('reed','Single Reed','C4','Echo',
    'On either end of the rack, gain 4 chips per distinct first tag on the rack.',
    x => (!x.prev || !x.next) && chips(4 * new Set(x.rack.map(k => tags(k.id)[0])).size));
  charm('bass','Double Bass','U6','Echo',
    'Each full +0.25 odds added by the charm immediately left gives 4 chips, up to 32.',
    x => chips(4 * Math.min(8,Math.floor(x.left.odds*4))));
  charm('metronome','Metronome','U6','Echo Rank',
    'Gain 0.5 odds per other charm whose slot matches the first number’s parity. Count from 1.',
    x => odds(.5 * count(x.rack,(k,i) => k.id !== 'metronome' && (i+1)%2 === x.first.rank%2)));
  charm('harmony','Close Harmony','U6','Echo',
    'Each neighboring pair of charms sharing a tag adds 0.45 odds.',
    x => odds(.45 * positions(x.rack,same)));
  charm('medley','Grand Medley','R8','Echo',
    'Four different first tags on your rack give ×1.4 odds. Five give ×2 instead.',
    x => {
      const size = new Set(x.rack.map(k => tags(k.id)[0])).size;
      return size >= 4 && times(size === 5 ? 2 : 1.4);
    });
  charm('marquee','Top Billing','U6','Echo',
    'In the first slot, gain 6 chips for each other charm with two tags.',
    x => !x.prev && chips(6 * count(x.rack,k => tags(k.id).length === 2)));
  charm('encore','Encore','R8','Echo Grit',
    'With 3+ charms to the left, gain ×2 odds if all of them scored.',
    x => x.i >= 3 && x.before.length === x.i && times(2));

  charm('mask','Masquerade','U6','Craft Rank',
    'Each Wild adds 12 chips. A repeated value on the felt also gives ×2 odds once.',
    x => ({chips:12 * count(x.cards,x.wild), xodds:x.n > x.distinct.size ? 2 : 1}));
  charm('glaze','Blue Glaze','U6','Craft Suit',
    'Each suit with a finished number gives 0.8 odds.',
    x => odds(.8 * new Set(x.cards.filter(x.finished).map(c => c.suit)).size));
  charm('chisel','Fine Cut','R8','Craft',
    'Each different finish on the felt gives 8 chips. Two or more also give ×1.6 odds.',
    x => {
      const finishes = new Set(x.cards.map(c => c.enh).filter(Boolean));
      if (x.cards.some(x.wild)) finishes.add('wild');
      const kinds = finishes.size;
      return {chips:8*kinds, xodds:kinds >= 2 ? 1.6 : 1};
    });
  charm('thimble','Thimble','C5','Craft Grit',
    'If no special landed and all your numbers are unfinished, gain 3 chips per number.',
    x => !x.specials && !x.marked && chips(3*x.n));
  charm('roulettepin','Lapel Pin','U6','Craft Echo',
    'Each finished number adds 5 chips per Craft charm on your rack.',
    x => chips(5 * x.marked * x.group('Craft')));

  function award(steps,id) {
    const out = {chips:0,odds:0,xodds:1,scored:false};
    if (!id) return out;
    for (const st of steps) {
      if (st.charm !== id) continue;
      if (st.type === 'xodds') out.xodds = Math.max(out.xodds,st.val);
      else out[st.type] += st.val;
      if (st.val > (st.type === 'xodds' ? 1 : 0)) out.scored = true;
    }
    out.odds = rounded(out.odds);
    return out;
  }
  const allowed = (g,h) => !g.match && !g.duel && h.nums.length && g.charms.some(k => rules.has(k.id));
  function score(game,H,steps,push,charlie=false,busted=false) {
    if (!allowed(game,H)) return;
    const ctx = context(game,H,charlie,busted);
    // Keep our own ledger so projection callbacks need not mutate their input.
    const ledger = steps.slice();
    for (const echo of [false,true]) {
      ctx.rack.forEach(({id,n},i) => {
        const rule = rules.get(id);
        if (!rule || rule.echo !== echo) return;
        const x = echo ? {...ctx,i,prev:ctx.rack[i-1],next:ctx.rack[i+1],
          left:award(ledger,ctx.rack[i-1]?.id),
          before:ctx.rack.slice(0,i).filter(k => award(ledger,k.id).scored)} : ctx;
        const result = rule.play(x,n || 0);
        if (!result) return;
        for (const [type,v] of Object.entries(result)) {
          const val = rounded(v);
          if (val <= (type === 'xodds' ? 1 : 0)) continue;
          const step = {charm:id,type,val};
          ledger.push(step);
          push(step);
        }
      });
    }
  }
  function settle(game,H,kind) {
    if (!allowed(game,H) || !['stand','charlie','bust'].includes(kind)) return;
    const x = context(game,H,kind === 'charlie',kind === 'bust');
    for (const k of game.charms) {
      if (globalThis.Croupiers?.disabled(game,k)) continue;
      const change = rules.get(k.id)?.change;
      if (change) k.n = change(x,k.n || 0);
    }
  }
  // One open draw, one family connection and a possible change of direction.
  // Weights are stable across both passes of the game's weighted sampler.
  function shelf(pool, game, draw, pair) {
    const {charms, stats} = game;
    const last = new Set(game.shop.items.map(it => it.def.id));
    const recent = stats.seenCharms || [];
    const options = pool.filter(d => !last.has(d.id));
    const rack = new Set(charms.flatMap(k => tags(k.id)));
    const fits = (d,set) => tags(d.id).some(t => set.has(t));
    const picked = [];
    function take(choices, weight) {
      const live = choices.length ? choices : options;
      const items = live.filter(d => !recent.includes(d.id));
      const choice = draw(items.length ? items : live, d =>
        weight(d) * (d.cost <= game.cash ? 1.4 : 1));
      picked.push(choice);
      options.splice(options.indexOf(choice),1);
      return choice;
    }
    const request = families.includes(stats.request) && stats.request;
    const first = take(options, d => !charms.length && tags(d.id)[0] === 'Echo' ? .3 : 1);
    const connections = new Set([...rack,...tags(first.id)]);
    const projected = {...game,charms:[...charms,first]};
    const partner = d => pair(d.id,projected) || globalThis.Foundry?.partner(d.id,projected);
    const reserve = request && !tags(first.id).includes(request);
    const choices = options.filter(d => reserve ? tags(d.id).includes(request) : fits(d,connections) || partner(d));
    take(choices, d => partner(d) ? 7 : fits(d,rack) ? 2 : 1);
    const seen = new Set(picked.flatMap(d => tags(d.id)));
    take(options.filter(d => !seen.has(tags(d.id)[0])), d => pair(d.id) ? 4 : !fits(d,rack) ? 2 : 1);
    stats.seenCharms = [...recent,...picked.map(d => d.id)].slice(-18);
    delete stats.request;
    return picked;
  }
  function register(list) {
    for (const d of list) tagsById.set(d.id,d.tags);
  }
  return {defs, families, tags, score, settle, shelf, register};
})();

;
'use strict';

// Legendary stock lives outside the ordinary sampler and daily challenges.
globalThis.Myths = (() => {
  const legend = (id,name,cost,icon,tags,text) => ({
    id,name,cost,icon,tags:tags.split(' '),rar:'L',
    desc:typeof text === 'function' ? text : () => text
  });
  const defs = [
    legend('counterfeit','The Counterfeit',12,'◈','Echo Craft',
      'Copy the first other charm that scores, including its evolution.'),
    legend('blackhole','The Black Hole',11,'◉','Echo Growth', k => k?.entombed ?
      'Absorbed ' + CHARM[k.entombed.id].name + ' · adds half its scoring bonuses.' :
      'Feed it a scoring charm to keep half its bonuses.'),
    legend('resurrection','The Resurrection',14,'♨','Guard Grit',
      'Your first bust each table reverses the hand and scores it.'),
    legend('bottomless','Bottomless Pocket',11,'◇','Pocket Guard',
      'Pocket up to three numbers per table. All return on your next hand.'),
    legend('ouroboros','The Ouroboros',12,'∞','Echo Rank',
      'Last charm fires? Repeat the first. Put me last to do it every hand.'),
    legend('falseking','The False King',11,'♛','Rank Guard',
      'An 11 counts as 1 when it saves you from a pair.'),
    legend('seventhseal','The Seventh Seal',14,'❼','Echo Grit',
      'Every seventh number drawn triggers your whole scoring rack again.')
  ];
  const mods = {
    gilded:{pupil:'coin', tint:'#ffc93f', name:'Gilded', desc:'Earn $1 each time this charm scores.'},
    haunted:{pupil:'ghost', tint:'#c9b8ff', name:'Haunted', desc:'Score twice. Each bust costs an extra $2.'},
    mirrored:{pupil:'twin', tint:'#a9e6f2', name:'Mirrored', desc:'Give each neighbor half this charm’s scoring bonuses.'},
    unstable:{pupil:'bolt', tint:'#ff8a4a', name:'Unstable', desc:'Gain 25% power after scoring. A 1 in 12 chance to break each time.'},
    eternal:{pupil:'loop', tint:'#7fe0a4', name:'Eternal', desc:'Cannot be sold, traded, consumed or destroyed.'},
    weightless:{pupil:'feather', tint:'#bfe0ff', name:'Weightless', desc:'Uses no regular slot. Hold up to two extra charms.'},
    bloodbound:{pupil:'drop', tint:'#f0463c', name:'Bloodbound', desc:'Gain 25% scoring power after every bust.'}
  };
  const utility = new Set(['ash','spareward','purse','heron','sixth','afterglow','key','twin','bookie','compcard',
    'resurrection','bottomless','falseking','seventhseal']);
  const enabled = g => !!g && !g.match && !g.duel && !g.mythProbe;
  const stock = g => enabled(g) && (g.stats?.tables > 1 || g.shop?.items?.length);
  const choose = (list, random) => list[Math.floor(random() * list.length)];
  function roll(g,random = Math.random) {
    if (!stock(g) || (g.venue < 3 || g.stats?.sawLegend) && random() >= .04) return null;
    const owned = new Set([...g.charms.map(k => k.id), ...(g.shop?.items || []).map(it => it.def.id)]);
    return choose(defs.filter(d => !owned.has(d.id)),random)?.id || null;
  }
  function variant(g,random = Math.random,id) {
    if (!stock(g) || random() >= .09) return null;
    return choose(utility.has(id) ? ['eternal','weightless'] : Object.keys(mods),random);
  }
  function tip(k) {
    const m = mods[k.mod];
    if (!m) return '';
    const power = k.power ? ' Now +' + 25*k.power + '%.' : '';
    return '<u><strong>' + m.name + '</strong> · ' + m.desc + power + '</u>';
  }
  function valid(k) {
    if (k.mod != null && !Object.hasOwn(mods,k.mod)) return false;
    if (k.power != null && (!['bloodbound','unstable'].includes(k.mod) ||
      !Number.isSafeInteger(k.power) || k.power < 0)) return false;
    const t = k.entombed;
    return t == null || (k.id === 'blackhole' && Object.hasOwn(CHARM,t.id) && CHARM[t.id].rar !== 'L' &&
      Number.isFinite(t.n) && !t.entombed && !t.mod && !t.power && !t.burn &&
      (!t.inlay || ['silver','gold'].includes(t.inlay)) && (globalThis.Mastery?.valid(t) ?? true));
  }

  // Normalize combined Ride and Charlie multipliers to just the charm's
  // contribution. A replay never flips the coin or pays the hand bonus twice.
  function collect(steps,id,h) {
    const out = {chips:0, odds:0, xodds:1};
    for (const st of steps) {
      if (st.charm !== id || st.pair || st.val <= (st.type === 'xodds' ? 1 : 0)) continue;
      if (st.type !== 'xodds') out[st.type] += st.val;
      else {
        const base = st.bonus === 'ride' ? rideMultiplier(h.call,false,h.knownCall) : st.bonus === 'charlie' ? 2 : 1;
        out.xodds *= st.val / base;
      }
    }
    return out.chips || out.odds || out.xodds > 1 ? out : null;
  }
  function score(g,h,steps,push,charlie,busted,project) {
    if (!enabled(g) || !h.nums.length) return;
    const rack = g.charms;
    if (!h.boost && !rack.some(k => k.mod || defs.some(d => d.id === k.id))) return;
    const first = rack[0], last = rack.at(-1);
    const own = id => rack.find(k => k.id === id);
    const ledger = steps.slice();
    const replay = (award,charm,from,share=1,source=charm,repeat=1) => {
      if (!award || !share) return;
      for (const [type,value] of Object.entries(award)) {
        const base = type === 'xodds' ? 1 : 0;
        const bonus = base ? value**repeat - 1 : value*repeat;
        const val = base + Math.round(bonus*share*10000)/10000;
        if (val <= base) continue;
        const step = {type,val,charm,from,retrigger:source,repeat};
        ledger.push(step);
        push(step);
      }
    };
    const victim = own('blackhole')?.entombed;
    if (victim && project) {
      // Project the captured stamp in the Hole's seat. Its original counters
      // are fixed. Resold duplicates, other inlays and later bonds stay out.
      const charms = rack.filter(k => k.id !== victim.id)
        .map(k => k.id === 'blackhole' ? victim : k.inlay ? {...k,inlay:null} : k);
      const probe = project(h,charlie,{...g,charms,mythProbe:true},busted);
      replay(collect(probe.steps,victim.id,h),'blackhole','Black Hole',.5);
    }
    if (own('counterfeit')) {
      const target = rack.find(k => k.id !== 'counterfeit' && collect(ledger,k.id,h));
      if (target) replay(collect(ledger,target.id,h),'counterfeit','Counterfeit');
    }
    if (own('ouroboros') && first !== last && (last.id === 'ouroboros' || collect(ledger,last.id,h))) {
      replay(collect(ledger,first.id,h),'ouroboros','Ouroboros',1,first.id);
    }
    // All modifiers read one snapshot. No two mirrors can feed each other.
    const awards = rack.map(k => collect(ledger,k.id,h));
    rack.forEach((k,i) => {
      const a = awards[i];
      if (!a) return;
      if (k.mod === 'haunted') replay(a,k.id,'Haunted');
      if (k.mod === 'mirrored') {
        for (const neighbor of [rack[i-1],rack[i+1]]) {
          if (neighbor) replay(a,neighbor.id,'Mirrored',.5,k.id);
        }
      }
      if (k.mod === 'bloodbound' || k.mod === 'unstable') replay(a,k.id,mods[k.mod].name,(k.power || 0)/4);
    });
    // At most one repeated bundle per scoring stamp for each of the two
    // triggers. Neither trigger can see the other's generated steps.
    const final = ledger.slice();
    const seal = own('seventhseal') && Math.min(h.seal || 0, 3);
    for (const k of rack) {
      if (k.id !== h.boost && !seal) continue;
      const a = collect(final,k.id,h);
      if (k.id === h.boost) replay(a,k.id,'Pocket');
      if (seal) replay(a,k.id,'Seventh Seal',1,k.id,seal);
    }
  }

  // Stable across checkpoint reloads, independent of shuffle and FX RNGs.
  function cracks(g,k,h) {
    let v = 2166136261;
    const key = [k.id,k.power,g.stats?.tables,g.handNo,...h.nums.map(c => c.id ?? c.rank)].join('/');
    for (const ch of key) v = Math.imul(v ^ ch.charCodeAt(0),16777619);
    return (v >>> 0) % 12 === 0;
  }
  function settle(g,h,kind,result) {
    const broken = [];
    if (!enabled(g)) return broken;
    const bust = kind === 'bust';
    const live = typeof S !== 'undefined' && g === S;
    for (const k of g.charms) {
      if (!k.mod || globalThis.Croupiers?.disabled(g,k)) continue;
      const fire = (label,type) => { if (live) fireCharm(k.id,label,type); };
      if (bust && k.mod === 'haunted') {
        const lost = Math.min(2,g.cash);
        g.cash -= lost;
        if (lost) fire('−$' + lost,'bad');
      }
      if (bust && k.mod === 'bloodbound') {
        k.power = (k.power || 0)+1;
        fire('+' + k.power*25 + '%','odds');
      }
      if (bust || !['gilded','unstable'].includes(k.mod)) continue;
      const activations = new Set();
      for (const s of result.steps) {
        if (s.charm !== k.id || s.pair || s.val <= (s.type === 'xodds' ? 1 : 0)) continue;
        for (let i=0; i<(s.repeat || 1); i++) {
          activations.add(s.card || (s.retrigger ? s.from + i : k.id));
        }
      }
      if (!activations.size) continue;
      if (k.mod === 'gilded') {
        g.cash += activations.size;
        if (live) globalThis.Notes?.earn(activations.size);
        fire('+$'+activations.size,'cash');
      } else {
        k.power = (k.power || 0)+1;
        if (cracks(g,k,h)) {
          broken.push(k);
          if (live) toast(CHARM[k.id].name + ' broke');
        } else fire('+' + k.power*25 + '%','odds');
      }
    }
    for (const k of broken) g.charms.splice(g.charms.indexOf(k),1);
    return broken;
  }

  function canConsume(g,t) {
    const hole = g?.charms.find(k => k.id === 'blackhole');
    return !!(enabled(g) && hole && !hole.entombed && g.charms.includes(t) &&
      CHARM[t.id].rar !== 'L' && t.mod !== 'eternal' && !utility.has(t.id) &&
      !globalThis.Croupiers?.disabled(g,hole) && !globalThis.Croupiers?.disabled(g,t));
  }
  function consume(g,t) {
    if (!canConsume(g,t)) return false;
    // Keep only the captured scoring state. A charged Wildfire is a
    // one-hand action and cannot turn into a permanent multiplier.
    const {id,n=0,mastery,path,inlay} = t;
    g.charms.find(k => k.id === 'blackhole').entombed = {id,n,mastery,path,inlay};
    g.charms.splice(g.charms.indexOf(t),1);
    return true;
  }
  const image = id => '<img alt="" src="' + artURL('plate/'+id+'.webp') + '">';
  async function openHole(target) {
    if (!canConsume(S,target)) return false;
    const name = CHARM[target.id].name;
    const saved = [target.path && 'evolution',target.inlay && 'inlay'].filter(Boolean).join(' and ');
    const accepted = await modal(
      '<div class="myth-offering">' + image(target.id) + '<span>✦</span>' + image('blackhole') + '</div>' +
      '<h2>Feed the Black Hole?</h2><p>Remove <b>' + name + '</b> permanently for no cash. ' +
      'The Hole keeps half its scoring bonuses at their current level' + (saved ? ', including its '+saved : '') +
      '. Its conditions still apply.</p><p>' +
      (target.mod ? 'Its '+mods[target.mod].name+' modifier is lost. ' : '') +
      'The Hole can only feed once.</p>',
      [['Keep charm',false,'primary'],['Consume',true,'']], 'myth-confirm',false);
    if (!accepted || !consume(S,target)) return false;
    reveal(S.charms.find(k => k.id === 'blackhole'),target);
    return true;
  }

  function reveal(k,food) {
    const d = CHARM[k.id], legendary = d?.rar === 'L', m = mods[k.mod];
    if (!legendary && !m) return;
    document.querySelector('.myth-reveal')?.remove();
    const seal = document.createElement('aside');
    seal.className = 'myth-reveal' + (food ? ' feeding' : '');
    seal.setAttribute('role','status');
    seal.innerHTML = '<div class="myth-art">' + image(k.id) + (food ? image(food.id) : '') +
      '</div><div><small>' + (food ? 'Absorbed ' + CHARM[food.id].name :
        [m?.name,legendary && 'Legendary'].filter(Boolean).join(' · ')) +
      '</small><b>' + d.name + '</b></div>';
    document.body.append(seal);
    if (food) Sound.ignite();
    else if (legendary) Sound.jackpot();
    else Sound.charm();
    setTimeout(() => seal.remove(),2350);
  }
  return {defs,mods,roll,variant,tip,valid,score,settle,canConsume,consume,openHole,reveal};
})();

;
'use strict';

// Only the circuit can mint a fusion. Its rules live outside the shop pool.
// Score is pure so the cabinet, replay and live hand use the same arithmetic.
globalThis.Foundry = (() => {
  const defs = [], recipes = [], rules = new Map();
  function plate(id, name, pair, tags, clue, desc, play, change) {
    defs.push({id, name, cost:12, rar:'F', icon:'✧', tags:tags.split(' '),
      desc:typeof desc === 'function' ? desc : () => desc});
    recipes.push({id, ids:pair.split(' '), clue});
    rules.set(id,{play,change});
  }
  const count = (array,fn) => array.filter(fn).length;
  const neighbors = (array,fn) => count(array,(v,i) => i && fn(array[i-1],v));
  const growing = text => k => text + (k ? ' Now +'+(k.n || 0)+' chips.' : '');

  plate('printer','Money Printer','tinderbox gramophone','Cash Echo',
    'What if the house could play its twelve chips on repeat?',
    '+24 chips. Every $5 held prints another 5 chips, up to +49 total.',
    x => ({chips:24+5*Math.min(5,Math.floor(x.cash/5))}));
  plate('phoenix','The Phoenix','hotstreak martingale','Growth Grit',
    'A string of wins burns down. A string of losses doubles back.',
    k => '+0.5 odds per bank in a row, up to +4. Each bust in a row doubles the next bank, up to ×8.' +
      (k ? (k.n < 0 ? ' Ready ×'+2**-k.n+'.' : ' Now +'+k.n/2+' odds.') : ''),
    (x,n) => n < 0 ? {xodds:x.bust ? 1 : 2**-n} : {odds:n/2},
    (x,n) => x.bust ? Math.max(-3,Math.min(0,n)-1) : Math.min(8,Math.max(0,n)+1));
  plate('symphony','Symphony','bass choir','Echo Craft',
    'The lowest strings call up to the singers in the rafters.',
    '+8 chips per charm to the left. Each different first tag there multiplies odds by 1.3.',
    x => ({chips:8*x.left.length,xodds:1.3**new Set(x.left.map(k => Orchestra.tags(k.id)[0])).size}));
  plate('pendulum','Pendulum','oddwick evenkeel','Rank Grit',
    'First odd, then even. Back and forth across the felt.',
    '+8 chips and +0.4 odds whenever neighboring numbers switch between odd and even.',
    x => {const n=neighbors(x.ranks,(a,b) => a%2 !== b%2); return {chips:8*n,odds:.4*n};});
  plate('equinox','Equinox','firstlight lastcandle','Grit Growth',
    'The first light of the morning meets the last call of the night.',
    '+12 chips each hand. Triple the odds on the first or last hand of a table.',
    x => ({chips:12,xodds:x.g.handNo===0 || x.g.handsLeft===1 ? 3 : 1}));
  plate('elevator','Sky Lift','lowlamps beacon','Rank Ride',
    'One roller starts in the cellar. The other knows the roof.',
    '+10 chips per 1–4, +0.6 odds per 9–11. Having both adds ×1.5 odds.',
    x => ({chips:10*count(x.ranks,r=>r<=4),odds:.6*count(x.ranks,r=>r>=9),xodds:x.low<=4 && x.high>=9 ? 1.5 : 1}));
  plate('lookingglass','The Mirror','mothjar echo','Rank Echo',
    'Look twice at the very first deal.',
    'Add three times the first number in chips. If it is the highest, double the odds.',
    x => ({chips:3*x.first.rank,xodds:x.first.rank===x.high ? 2 : 1}));
  plate('royalmint','Royal Mint','mint locksmith','Suit Cash',
    'A midnight press needs someone to turn a key.',
    '+12 chips per Coin and +0.7 odds per Key. Two of each also give ×2 odds.',
    x => ({chips:x.suit('coin')*12, odds:x.suit('key')*.7,xodds:Math.min(x.suit('key'),x.suit('coin'))>=2 ? 2 : 1}));
  plate('firebird','Night Fire','owl firebreak','Suit Rank',
    'The Eye keeps watch over a line of flames.',
    'Each Eye or Flame gives +8 chips. Each switch directly between those suits gives +1 odds.',
    x => ({chips:8*(x.suit('eye')+x.suit('flame')),odds:neighbors(x.suits,(a,b)=>a!==b && [a,b].every(s=>s==='eye'||s==='flame'))}));
  plate('iris','The Iris','prism dyepot','Suit Craft',
    'Bend a beam of light into a pot of dye.',
    '+0.5 odds per different suit. All four suits or three of one suit also give ×2 odds.',
    x => ({odds:.5*x.colors,xodds:x.colors===4 || x.suits.some(s=>x.suit(s)>=3) ? 2 : 1}));
  plate('zeppelin','Zeppelin','flagship compass','Suit Pocket',
    'Who steers the fleet when the brass needle points skyward?',
    '+12 chips for every number in the first suit. A Pocket start or three matches including the first give ×2 odds.',
    x => ({chips:12*x.suit(x.first.suit),xodds:x.h.fromPocket || x.suit(x.first.suit)>=3 ? 2 : 1}));
  plate('locomotive','Night Train','twinrail freight','Ride Suit',
    'Fast freight comes roaring down two parallel lines.',
    '+5 chips per number, tripled on a Long Ride. Each neighboring suit match gives +0.7 odds.',
    x => ({chips:x.n*(x.h.long ? 15 : 5),odds:.7*neighbors(x.suits,(a,b)=>a===b)}));
  plate('windrose','Tailwind','semaphore spur','Ride Suit',
    'A signal flag waves. A silver heel kicks.',
    '+0.4 odds per suit change. Ride to gain +20 chips and ×1.5 odds.',
    x => ({odds:.4*neighbors(x.suits,(a,b)=>a!==b),chips:x.h.ride ? 20 : 0,xodds:x.h.ride ? 1.5 : 1}));
  plate('tapestry','Tapestry','satchel thread','Pocket Craft',
    'Sew the travel bag shut with a strand of gold.',
    '+15 chips. A Pocket return doubles odds, or quadruples them with a Wild link.',
    x => ({chips:15,xodds:x.h.fromPocket ? x.h.linked ? 4 : 2 : 1}));
  plate('staircase','Stairway','ladder runofthree','Rank Growth',
    'Climb to the loft three consecutive rungs at a time.',
    'Each rise between numbers gives +12 chips. Three consecutive values in any order give ×2.5 odds.',
    x => ({chips:12*neighbors(x.ranks,(a,b)=>a<b),xodds:x.ranks.some(r=>x.ranks.includes(r+1)&&x.ranks.includes(r+2)) ? 2.5 : 1}));
  plate('trinity','The Triad','fork trident','Rank Echo',
    'Two prongs sound a note. Three rule the deep.',
    'Each different value paired with its double or triple gives +1.5 odds. Both give +3 instead.',
    x => ({odds:1.5*[...new Set(x.ranks)].reduce((a,r)=>a+Number(x.ranks.includes(2*r))+Number(x.ranks.includes(3*r)),0)}));
  plate('crownjewel','Crown Jewel','eleventh ransom','Cash Rank',
    'A king offers his fortune at the eleventh hour.',
    '+1 chip per dollar held, up to 30. An 11 adds 22 chips and triples odds.',
    x => ({chips:Math.min(30,x.cash)+(x.high===11?22:0),xodds:x.high===11 ? 3 : 1}));
  plate('bankroll','The Reserve','goldenhour purse','Cash Growth',
    'A wallet fit to burst and a bond that bears interest.',
    'Every $5 held gives +5 chips and +0.5 odds, up to +30 chips and +3 odds.',
    x => {const n=Math.min(6,Math.floor(x.cash/5)); return {chips:5*n,odds:n/2};});
  plate('waterlily','Water Lily','clover bread','Cash Guard',
    'A rainy day at the breadline.',
    '+30 chips, minus 1 per dollar held, down to +10. Insurance or a saved pair doubles odds.',
    x => ({chips:Math.max(10,30-x.cash),xodds:x.wards || x.h.saved ? 2 : 1}));
  plate('oyster','Black Pearl','wax pearl','Guard Growth',
    'A jewel from the sea hides under a red seal.',
    growing('Bank with Insurance or a saved pair to grow by 10 chips, up to 60. Start with +10 chips each hand on top.'),
    (x,n) => ({chips:10+n}), (x,n)=>!x.bust && (x.wards || x.h.saved) ? Math.min(60,n+10) : n);
  plate('avalanche','Avalanche','kindling longfuse','Growth Grit',
    'Take a long shot at a snowball rolling downhill.',
    growing('Each number past three adds +0.6 odds. Bank 5+ numbers to grow by 7 chips, up to 70.'),
    (x,n) => ({chips:n,odds:.6*(x.n-3)}), (x,n)=>!x.bust && x.n>=5 ? Math.min(70,n+7) : n);
  plate('gravedigger','Grave Gold','ash bellows','Grit Growth',
    'A prize for losing, a grudge for keeping.',
    growing('Each bust leaves 12 more chips for every future hand, up to 60. Double odds after any bust this table.'),
    (x,n) => ({chips:n,xodds:x.g.round?.busts ? 2 : 1}), (x,n)=>x.bust ? Math.min(60,n+12) : n);
  plate('shipwreck','Shipwreck','anchor veil','Grit Guard',
    'The widow’s veil drifts past an anchor on the seabed.',
    '+12 chips per bust this table. Double odds at boss tables or on the final hand. Both give ×4.',
    x => ({chips:12*(x.g.round?.busts||0),xodds:(x.g.boss?2:1)*(x.g.handsLeft===1?2:1)}));
  plate('hourwheel','Orrery','sundial hourglass','Growth Grit',
    'Measure time by shadows, then borrow some in sand.',
    '+8 chips per hand left, including this one. Add 1 odds for every hand already played this table.',
    x => ({chips:8*x.g.handsLeft,odds:x.g.handNo}));
  plate('firework','Fireworks','inkwell sparkwing','Craft Growth',
    'Give the showman a drop of ink.',
    growing('Each special gives +1 odds. Every special banked adds 5 chips to future hands, up to 50.'),
    (x,n) => ({chips:n,odds:x.specials}), (x,n)=>x.bust ? n : Math.min(50,n+5*x.specials));
  plate('stainedglass','Rose Window','glaze chisel','Craft Suit',
    'A fine cut through a layer of blue glaze.',
    'Each finished number adds 14 chips. Each different suit among them adds +1 odds.',
    x => ({chips:14*x.marked.length,odds:new Set(x.marked.map(c=>c.suit)).size}));
  plate('harp','Golden Harp','reed harmony','Echo Suit',
    'A single reed longs for close harmony.',
    '+8 chips per different first tag on the rack. Each neighboring pair of charms sharing a tag adds +0.6 odds.',
    x => ({chips:8*new Set(x.tags.map(a=>a[0])).size,odds:.6*neighbors(x.tags,(a,b)=>a.some(t=>b.includes(t)))}));
  plate('shootingstar','Starfall','brinkman sevensong','Grit Ride',
    'A daredevil bets it all on a lucky seven.',
    '+1 odds per number past three. Double odds on a Ride and triple them on a Charlie.',
    x => ({odds:x.n-3,xodds:(x.h.ride?2:1)*(x.charlie?3:1)}));

  function apply(g,h,charlie,bust,emit) {
    if (!h.nums.length || g.match || g.duel || g.stats?.express) return;
    g.charms.forEach((k,i) => {
      const rule=rules.get(k.id);
      if (!rule || (!emit && (!rule.change || globalThis.Croupiers?.disabled(g,k)))) return;
      const ranks=h.nums.map(c=>c.rank), suits=h.nums.map(c=>c.suit);
      const x={g,h,charlie,bust,ranks,suits,n:ranks.length,first:h.nums[0],low:Math.min(...ranks),high:Math.max(...ranks),
        cash:g.cash||0,wards:h.wards?.length||0,specials:h.specialCount||0,colors:new Set(suits).size,
        suit:s=>count(suits,v=>v===s),left:g.charms.slice(0,i),tags:g.charms.map(c=>Orchestra.tags(c.id)),
        marked:h.nums.filter((c,j)=>c.enh || c.linked || c.wildSeven || (h.linkedIds ? h.linkedIds.includes(c.id) : !j && h.linked))};
      if (!emit) { k.n=rule.change(x,k.n || 0); return; }
      for (const [type,amount] of Object.entries(rule.play(x,k.n || 0))) {
        const val=Math.round(100*amount)/100;
        if (val>(type==='xodds'?1:0)) emit({charm:k.id,type,val});
      }
    });
  }
  function score(g,h,steps,push,charlie=false,busted=false) { apply(g,h,charlie,busted,push); }
  function settle(g,h,kind) {
    if (!['bust','stand','charlie'].includes(kind)) return;
    apply(g,h,kind==='charlie',kind==='bust');
    if (typeof S!=='undefined' && g===S && circuit(g) && g.charms.some(k=>!memory.has(k.id))) journal();
  }

  const circuit = g => g && !g.duel && !g.match && !g.stats?.express && !g.rehearsal;
  const has = (g,id) => g.charms.find(k => k.id===id);
  function partner(id,g=S) {
    return !!circuit(g) && recipes.some(r => r.ids.includes(id) && !has(g,r.id) &&
      r.ids.some(i=>i!==id && has(g,i) && !protectedCharm(has(g,i))));
  }
  function combine(r,g) {
    const parts=r.ids.map(id=>has(g,id));
    if (parts.some(k=>!k)) return {reason:'Find both charms and bring them to the lounge.'};
    if (!circuit(g) || g.screen!=='shop') return {reason:'Fuse in the circuit lounge between tables.'};
    if (parts.some(protectedCharm)) return {reason:'Eternal charms cannot be consumed.'};
    if (has(g,r.id)) return {reason:'This fusion is already on your rack.'};
    const rack=g.charms.filter(k=>!parts.includes(k)), made={id:r.id,n:0};
    rack.splice(Math.min(...parts.map(k=>g.charms.indexOf(k))),0,made);
    if (!fitsRack(rack)) return {reason:'Both are weightless. Free a regular slot first.'};
    return {rack,made,parts};
  }
  const ready = (g=S) => !!circuit(g) && g.screen==='shop' && recipes.some(r=>combine(r,g).made);

  const key='sevens.foundry.v1', memory=new Set();
  function journal() {
    try {
      const ids=JSON.parse(localStorage.getItem(key));
      if (Array.isArray(ids)) for (const id of ids) if (typeof id==='string' && Object.hasOwn(CHARM,id)) memory.add(id);
    } catch {}
    for (const k of S.charms) memory.add(k.id);
    try { localStorage.setItem(key,JSON.stringify([...memory])); } catch {}
  }
  // A sealed fusion shows only the outline of its icon.
  const image = (id, sealed) => '<img alt="" src="'+artURL((sealed ? 'charm/' : 'plate/')+id+'.webp')+'">';
  const number = r => String(recipes.indexOf(r)+1).padStart(2,'0');
  function open() {
    if (!S || overlayOpen() || busy || pulling || scoring) return;
    journal();
    const g=S, panel=$('#modalPanel');
    const quantity = r => count(r.ids,id=>has(g,id));
    let current=recipes.find(r=>combine(r,g).made) || recipes.find(quantity) || recipes[0];
    const dialog=modal('<div class="f-library"><section><header><h2>The Secret Foundry</h2><strong></strong></header>'+
      '<div class="f-cases"></div><footer>✦ &nbsp; Gold seals match your rack &nbsp; ✦</footer></section>'+
      '<article aria-live="polite"></article></div>',
      [[g.screen==='shop'?'Back to lounge':'Back to hand',1,'primary']], 'foundry',1);
    const page=panel.querySelector('article'), cases=panel.querySelector('.f-cases');
    function album() {
      panel.querySelector('header strong').textContent=count(recipes,r=>memory.has(r.id))+' / '+recipes.length;
      cases.innerHTML=recipes.map(r=>'<button data-seal="'+number(r)+'" aria-label="'+number(r)+' · '+
        (memory.has(r.id)?CHARM[r.id].name:'Sealed')+' · '+quantity(r)+' of 2 held" class="f-held'+quantity(r)+'">'+
        image(r.id,!memory.has(r.id))+'<span>'+number(r)+'</span></button>').join('');
      cases.querySelectorAll('button').forEach((b,i)=>{
        b.classList.toggle('sealed',!memory.has(recipes[i].id));
        b.onclick=()=>{Sound.slide(); current=recipes[i]; detail();};
      });
    }
    function detail(confirm=false,reveal=false) {
      const r=current, d=CHARM[r.id], known=memory.has(r.id), plan=combine(r,g);
      cases.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.seal===number(r))));
      const parts=r.ids.map(id=>{
        const k=has(g,id), show=known || memory.has(id);
        return '<div class="f-part '+(k?'here':'')+'">'+(show ? image(id) : '<b>?</b>')+
          '<span>'+(show ? CHARM[id].name : Orchestra.tags(id)[0]+' charm')+'</span></div>';
      }).join('<i>+</i>');
      const icon='<div class="f-coin '+(known?'':'sealed')+'">'+image(d.id,!known)+'</div>';
      const action=(label,mode)=>'<button class="f-action" data-forge="'+mode+'">'+label+'</button>';
      const result='<h3>'+d.name+'</h3><p>'+d.desc()+'</p>';
      let body='<small>Plate '+number(r)+' &nbsp; ✦ &nbsp; '+(known?'Discovered':'Sealed')+'</small>'+
        icon+(known ? result : '<h3>Unwritten</h3><p class="f-riddle">'+r.clue+'</p>')+
        '<div class="f-parts">'+parts+'</div>'+(plan.reason ? '<footer>'+plan.reason+'</footer>' : action('Inspect fusion','check'));
      if (confirm && plan.made) {
        const lost=Bonds.active(g).filter(p=>p.ids.some(id=>r.ids.includes(id))).map(p=>p.name);
        const warning=lost.length ? '<footer>Ends '+lost.join(' and ')+'.</footer>' : '';
        const forecast=known ? '<footer>Sample 6, 7, 8 &nbsp; '+Cabinet.forecast(0).total+' → '+Cabinet.forecast(0,plan.rack).total+'</footer>' : '';
        body='<small>Plate '+number(r)+' &nbsp; ✦ &nbsp; Final proof</small><div class="f-parts">'+parts+'</div>'+
          '<h3>Fuse these charms?</h3><p>This consumes both charms and all their modifiers, inlays and mastery. One new charm takes the earlier slot.</p>'+
          warning+forecast+'<div class="f-choice">'+action('Cancel','cancel')+action('Fuse both','commit')+'</div>';
      }
      if (reveal) body='<small>Plate '+number(r)+' &nbsp; ✦ &nbsp; Fused</small><div class="f-press">'+
        r.ids.map(id=>'<div>'+image(id)+'</div>').join('')+icon+'</div><div class="f-title">'+result+action('Turn the page','next')+'</div>';
      page.innerHTML=body;
      page.classList.toggle('f-reveal',reveal && !REDUCED);
      page.querySelectorAll('button').forEach(b=>b.onclick=()=>{
        const mode=b.dataset.forge;
        if (mode==='commit') return commit(r);
        Sound.click();
        if (mode==='next') current=recipes.find(o=>combine(o,g).made) || r;
        detail(mode==='check');
        page.querySelector('button')?.focus({preventScroll:true});
      });
    }
    function commit(r) {
      if (S!==g || busy || pulling || scoring || !panel.contains(page) || !overlayOpen()) return;
      const {made,rack,parts}=combine(r,g);
      if (!made) return detail();
      for (const k of parts) { Rack.get(k)?.destroy(); Rack.delete(k); }
      selCharm=null;
      g.charms=rack;
      journal();
      layoutRack();
      renderShop();
      album(); detail(false,true);
      Sound.slide();
      const press=page.querySelector('.f-press');
      setTimeout(()=>{
        if (!press.isConnected) return;
        Sound.stamp(); Sound.ladder(7,true);
        Rack.get(made)?.pop(.3,12);
      },REDUCED ? 0 : 650);
    }
    function keys(e) {
      if (e.target.matches('button') && (e.key==='Enter' || e.code==='Space')) e.stopPropagation();
    }
    panel.addEventListener('keydown',keys);
    album(); detail();
    return dialog.finally(()=>panel.removeEventListener('keydown',keys));
  }
  return {defs,recipes,score,settle,partner,ready,open};
})();

;
'use strict';
/* =====================================================================
   HOUSE OF SEVENS — rules, run state, and the sequences that play them.
   Hit deals from the shoe; a repeated value busts; seven different
   values is a Seven-card Charlie. Stand banks chips × odds.
   ===================================================================== */
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Quick deal only shortens presentation. The player can still hold a card
// to squeeze it, and the same rules resolve every deal in the same order.
let quickDeal = false;
try { quickDeal = localStorage.getItem('sevens.quick') === '1'; } catch {}
const pace = (normal, fast) => sleep(quickDeal ? fast : normal);
const nextFrame = () => new Promise(r => requestAnimationFrame(r));
const rnd = n => Math.floor(Math.random() * n);
const shuffle = (a, roll = rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = roll(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const tableRoll = key => window.Crossroads?.roll(key) ?? Math.random();
const reshuffle = () => shuffle(S.discard, n => Math.floor(tableRoll('shuffle') * n));
const fmt = g => String(Math.round(g * 100) / 100);
// The ticket has room for six digits. Keep exact numbers on the
// inspection slip, receipt, screen reader and checkpoint.
const shortScore = new Intl.NumberFormat('en-US',{notation:'compact',maximumSignificantDigits:4});
const ticketScore = n => n>=1000000 ? shortScore.format(n) : n.toLocaleString();
const bankTotal = (bank,hand) => Math.min(Number.MAX_SAFE_INTEGER,bank+hand);
const sv = (v, c) => typeof v === 'function' ? v(c) : v;
const CW = 140, CH = 196, KW = 108, KH = 136;

/* ---------------- the circuit ---------------- */
const VENUES = [
  { name: 'The Copper Room', blurb: 'Sawdust on the floor, a two-dollar minimum, and a piano nobody tunes.', felt: '#13603f' },
  { name: 'The Riverboat Belle', blurb: 'The tables lean with the current. So do the odds.', felt: '#0f5560' },
  { name: 'The Velvet Lounge', blurb: 'Plush chairs, quiet money, and a dealer who never blinks.', felt: '#6e1528' },
  { name: 'The Sapphire Club', blurb: 'Members only. Membership costs whatever you lose here.', felt: '#183a7a' },
  { name: 'The Gilded Cage', blurb: 'Gold on every surface, and every door locks from the outside.', felt: '#4e2063' },
  { name: 'The Grand Salon', blurb: 'The house deals this table itself.', felt: '#22201f' },
];
const AFTER = { name: 'After Hours', blurb: 'The lights are off. The game is not.', felt: '#3d0f12' };
const venueOf = v => v < 6 ? VENUES[v] : AFTER;
const STAKES = ['Low stakes', 'High stakes', 'Boss table'];
// One boss per house, gentlest first. k eases a boss table's target, since its rule already makes
// the table harder. Every number here was tuned with tools/balance-sim.mjs: keep the two in step.
const BOSSES = [
  { id: 'fog', name: 'Madame Smoke', k: 1, rule: 'Your chips, odds and payout stay hidden until you stand.' },
  { id: 'toll', name: 'The Tollkeeper', k: 1, rule: 'Cards 1 to 4 score no chips.' },
  { id: 'miser', name: 'The Bookkeeper', k: 0.8, rule: 'You get one fewer hand at this table.' },
  { id: 'gale', name: 'Quick Hands', k: 0.9, rule: 'Every hand starts with two cards dealt for you.' },
  { id: 'moth', name: 'The Cooler', k: 0.8, rule: 'Special cards have no effect.' },
  { id: 'dark', name: 'The House', k: 0.8, rule: 'Each bust costs you two hands.' },
];
// each house's low-stakes target; its high-stakes and boss tables ask 1.4 and 1.85 times as much
const BASE_TARGET = [45, 80, 130, 195, 290, 420];
const TABLE_K = [1, 1.4, 1.85];
const targetFor = (v, t, boss) => {
  const b = v < 6 ? BASE_TARGET[v] : BASE_TARGET[5] * Math.pow(1.75, v - 5);
  return Math.round(b * TABLE_K[t] * (boss ? boss.k : 1) / 5) * 5;
};
const PAY = [4, 5, 7];

/* ---------------- cards ---------------- */
// the House deck: numerals 1 to 11 in four suits of our own
const RANK = ['', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
const RANK_NAME = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven'];
const SUITS = ['coin', 'key', 'flame', 'eye'];
const SUIT_NAME = { coin: 'Coins', key: 'Keys', flame: 'Flames', eye: 'Eyes' };
const SUIT_LETTER = { coin: 'C', key: 'K', flame: 'F', eye: 'E' };
// flat tattoo inks, and the lighter sparks each suit throws when it lands
const SUIT_INK = { coin: '#eaa823', key: '#2f8a3e', flame: '#d2342a', eye: '#2f6fa8' };
const SUIT_FX = {
  coin: { ray: '#ffe7a3', burst: ['#ffe9a8', '#f2b632', '#fff8e0'] },
  key: { ray: '#c8f0b8', burst: ['#9fe3a6', '#e8ffd8', '#f2b632'] },
  flame: { ray: '#ffb3a0', burst: ['#ff6f5a', '#ffd0a0', '#f2b632'] },
  eye: { ray: '#bcd8ff', burst: ['#8fc0ff', '#e6f0ff', '#fff8e0'] },
};
const cardName = c => c.rank === 11 ? `The House of ${SUIT_NAME[c.suit]}` : `${RANK_NAME[c.rank]} of ${SUIT_NAME[c.suit]}`;
// stacked odds: every value appears as many times as it's worth (one 1 ... eleven 11s)
const COPIES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
let uid = 1;
const mkN = (rank, suit, enh = null) => ({ id: uid++, kind: 'num', rank, suit, enh });
const mkS = (sp, val = 0) => ({ id: uid++, kind: 'sp', sp, val });
function starterDeck(id = 'house') {
  const d = [];
  for (let r = 1; r <= 11; r++) for (let i = 0; i < COPIES[r]; i++) d.push(mkN(r, SUITS[(r + i) % 4]));
  if (id === 'wild') d.filter(c => c.rank === 11).slice(0, 2).forEach(c => c.enh = 'wild');
  if (id === 'ebb') d.filter(c => c.rank === 7).slice(0, 2).forEach(c => c.enh = 'eclipse');
  if (id !== 'torch' && id !== 'ebb') d.push(mkS('ward'));
  d.push(mkS('stack', 6), mkS('stack', 6));
  if (id !== 'wild' && id !== 'wake') d.push(mkS('double'));
  return d;
}
const ENH = {
  eclipse: { name:'Eclipse', desc:'A legendary mark. Double the odds when banked.' },
  royal: { name:'Royal', desc:'A legendary mark. Add 15 chips and 0.5 odds.' },
  silver: { name: 'Silver', desc: '+8 chips when it scores.' },
  lucky: { name: 'Lucky', desc: '+0.5 odds when it scores.' },
  gold: { name: 'Gold', desc: '+$2 when you stand with it.' },
  wild: { name: 'Wild', desc: 'Never makes a pair.' },
};
const SPECIAL = {
  ward: { name: 'Insurance', glyph: '⚓︎', tag: null, desc: () => 'Cancels the next pair this hand.' },
  stack: { name: 'Chip Stack', glyph: c => '+' + c.val, tag: c => '+' + c.val, desc: c => `+${c.val} chips.` },
  double: { name: 'Double Down', glyph: '×2', tag: '×2', desc: () => '×2 odds.' },
  tip: { name: 'Tip Jar', glyph: c => '$' + c.val, tag: c => '$' + c.val, desc: c => `+$${c.val} when you stand.` },
  coin: { name: 'Coin Toss', glyph: '◐', tag: '×2 or ×½', desc: () => 'Flips when it lands: heads ×2 odds, tails ×½.' },
  ride: { name: 'Free Ride', glyph: '⇡', tag: '+1 ride', desc: () => 'One more Let It Ride at this table.' },
};
// what each special does when it lands, in a few words for its badge and its tint
const SP_FX = {
  ward: { col: '#9cc3ff', kind: 'ward' }, stack: { col: '#ffd060', kind: 'chips' }, double: { col: '#ff7a6a', kind: 'odds' },
  tip: { col: '#9fe3a6', kind: 'cash' }, coin: { col: '#ffe08a', kind: 'odds' }, ride: { col: '#ff9a5a', kind: 'odds' },
};
// pips sit in an oval ring around the numeral, each turned to face outwards like a roulette pocket
const ring = n => Array.from({ length: n }, (_, i) => {
  const a = -Math.PI / 2 + i * 2 * Math.PI / n;
  return [50 + 31.5 * Math.cos(a), 50 + 25 * Math.sin(a), a * 180 / Math.PI + 90];
});
// Suit art as images. Each suit (and each ring of pips) is an SVG file the browser rasterizes once
// and reuses for every card; an inline <svg><use> per pip cloned the whole symbol every time, and a
// deck view has about 700 pips.
const svgURL = body => URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" ${body}</svg>`], { type: 'image/svg+xml' }));
const SUIT_SYM = Object.fromEntries(SUITS.map(s => [s, document.getElementById('su-' + s).innerHTML]));
const suitSvg = s => `viewBox="-6 -6 112 112">${SUIT_SYM[s]}`;
const ringSvg = (r, s) => `viewBox="0 0 140 196">` + ring(r).map(([x, y, a]) =>
  `<g transform="translate(${(x * 1.4).toFixed(2)} ${(y * 1.96).toFixed(2)}) rotate(${a.toFixed(1)})"><svg x="-12.5" y="-12.5" width="25" height="25" viewBox="-6 -6 112 112" overflow="visible">${SUIT_SYM[s]}</svg></g>`).join('');
SUITS.forEach(s => document.documentElement.style.setProperty('--su-' + s, `url(${svgURL(suitSvg(s))})`));
const RING_URL = {};
const ringURL = (r, s) => RING_URL[r + s] || (RING_URL[r + s] = svgURL(ringSvg(r, s)));
// ...and then, while the title sits idle, each one is baked to a bitmap sized for this screen. An SVG
// image is a small document the browser parses and re-traces path by path the first time a card shows
// it, which is what made the deck view (a hundred cards at once) open at a crawl; a bitmap is one texture.
function bakeSvg(body, w, h, k) {
  return new Promise(res => {
    const W = Math.round(w * k), H = Math.round(h * k), src = svgURL(`width="${W}" height="${H}" ${body}`), img = new Image();
    const done = url => { URL.revokeObjectURL(src); res(url); };
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      cv.getContext('2d').drawImage(img, 0, 0, W, H);
      cv.toBlob(b => done(b ? URL.createObjectURL(b) : null), 'image/png');
    };
    img.onerror = () => done(null);
    img.src = src;
  });
}
function bakeSuits(idle) {
  const k = Math.min(3, Math.max(1.5, (window.devicePixelRatio || 1) * V.s * 1.15));
  const baked = [];
  const jobs = [...SUITS.map(s => async () => {
    // A new value on the root restyles the whole document, so set all four at once.
    baked.push([s, await bakeSvg(suitSvg(s), 100, 100, k)]);
    if (baked.length === SUITS.length) for (const [suit, url] of baked)
      if (url) document.documentElement.style.setProperty('--su-' + suit, `url(${url})`);
  }), ...SUITS.flatMap(s => [2, 3, 4, 5, 6, 7, 8, 9, 10].map(r => async () => {
    const url = await bakeSvg(ringSvg(r, s), 140, 196, k);
    if (url) RING_URL[r + s] = url;
  }))];
  // each job costs a few frames (SVG parse, raster, PNG encode, then every card on screen repaints),
  // so it waits for a calm moment: no hand in play, nothing finite animating, hands off the mouse
  const calm = () => !document.hidden && !Flow.covered && !busy && !scoring &&
    performance.now() - lastInput > 1000 && (S.screen==='title' || Flow.idle);
  const next = () => { if (jobs.length) idle(() => { if (!calm()) return setTimeout(next, 300); jobs.shift()().then(next); }); };
  next();
}
let lastInput = 0;
['pointermove', 'pointerdown', 'keydown', 'wheel'].forEach(t => addEventListener(t, () => { lastInput = performance.now(); }, { passive: true, capture: true }));
// a tattoo-flash numeral: hard black drop, black outline, flat suit ink
const numeralSvg = (r, cls = '') => {
  const two = String(r).length > 1, fs = two ? 70 : 96;
  const fit = two ? ' textLength="80" lengthAdjust="spacingAndGlyphs"' : '';
  return `<svg class="numeral ${cls}" viewBox="0 0 100 100"><text class="nm-drop" x="54" y="${two ? 76 : 84}" font-size="${fs}"${fit}>${r}</text><text class="nm-ink" x="50" y="${two ? 72 : 80}" font-size="${fs}"${fit}>${r}</text></svg>`;
};
// a banknote serial, stable for each card
const serial = c => `${SUIT_LETTER[c.suit]}${String(c.rank).padStart(2, '0')} ${String((c.id * 7919) % 10000).padStart(4, '0')}`;
const artURL = file => assetURL('art/' + file);

/* ---------------- charms ---------------- */
const CHARMS = [
  ...(globalThis.Orchestra?.defs || []),
  { id: 'tinderbox', name: 'House Money', icon: '⛁', rar: 'C', cost: 5, desc: () => '+12 chips on every hand.' },
  { id: 'oddwick', name: 'Odd Man Out', icon: '⚂', rar: 'C', cost: 5, desc: () => 'Odd cards give +4 chips.' },
  { id: 'evenkeel', name: 'Even Money', icon: '⚃', rar: 'C', cost: 5, desc: () => 'Even cards give +0.25 odds.' },
  { id: 'lowlamps', name: 'Low Roller', icon: '⚀', rar: 'C', cost: 5, desc: () => 'Cards 1 to 4 give +7 chips.' },
  { id: 'mothjar', name: 'First Deal', icon: '❶', rar: 'C', cost: 4, desc: () => 'The first card of each hand scores triple chips.' },
  { id: 'firstlight', name: 'Early Bird', icon: '☼', rar: 'C', cost: 5, desc: () => 'The first hand at each table gets +1.5 odds.' },
  { id: 'eleventh', name: 'Eleventh Hour', icon: '⌛', rar: 'C', cost: 5, desc: () => 'Each 11 gives +11 chips.' },
  { id: 'ash', name: 'Consolation Prize', icon: '✿', rar: 'C', cost: 4, desc: () => 'Earn $3 whenever you bust.' },
  { id: 'beacon', name: 'High Roller', icon: '♛', rar: 'U', cost: 6, desc: () => 'Cards 9 to 11 give +0.5 odds.' },
  { id: 'longfuse', name: 'Long Shot', icon: '➹', rar: 'U', cost: 6, desc: () => '+0.4 odds for each card past the third.' },
  { id: 'echo', name: 'Double Vision', icon: '◎', rar: 'U', cost: 6, desc: () => 'Your highest card scores its chips twice.' },
  { id: 'brinkman', name: 'Daredevil', icon: '☠', rar: 'U', cost: 7, desc: () => 'Hit with 3 or more cards on the felt and survive: +1 odds this hand.' },
  { id: 'lastcandle', name: 'Last Call', icon: '☾', rar: 'U', cost: 6, desc: () => 'Your last hand at each table gets ×2 odds.' },
  { id: 'runofthree', name: 'Straight Shooter', icon: '☰', rar: 'U', cost: 7, desc: () => 'Three values in a row, like 4 5 6, give ×1.5 odds.' },
  { id: 'kindling', name: 'Snowball', icon: '❄', rar: 'U', cost: 6, n: 0, desc: k => `Grows by +3 chips each time you stand with 5 or more cards.${k && k.n != null ? ` Now +${k.n} chips.` : ''}` },
  { id: 'bellows', name: 'Grudge', icon: '✠', rar: 'U', cost: 6, n: 0, desc: k => `Grows by +0.15 odds each time you bust.${k && k.n != null ? ` Now +${fmt(k.n)} odds.` : ''}` },
  { id: 'spareward', name: 'Safety Net', icon: '☂', rar: 'U', cost: 6, desc: () => 'Start each table with Insurance already on the felt.' },
  { id: 'purse', name: 'Savings Bond', icon: '¤', rar: 'U', cost: 6, desc: () => 'Interest can earn up to $10 instead of $5.' },
  { id: 'goldenhour', name: 'Fat Wallet', icon: '$', rar: 'U', cost: 7, desc: () => '+0.2 odds for every $5 you hold, up to +2.' },
  { id: 'ascetic', name: 'Lone Wolf', icon: '☆', rar: 'U', cost: 6, desc: () => '+0.75 odds for each empty charm slot.' },
  { id: 'heron', name: 'Card Counter', icon: '◉', rar: 'U', cost: 6, desc: () => 'Twice per table, peek at the top card of the shoe.' },
  { id: 'sparkwing', name: 'Showman', icon: '✦', rar: 'U', cost: 6, desc: () => 'Each special card dealt gives +0.5 odds this hand.' },
  { id: 'sevensong', name: 'Lucky Seven', icon: '❼', rar: 'R', cost: 8, desc: () => 'A Seven-card Charlie pays ×4 odds instead of ×2.' },
  { id: 'sixth', name: 'Short Deck', icon: '❻', rar: 'R', cost: 8, desc: () => 'A Charlie needs only six different values.' },
  { id: 'afterglow', name: "Rabbit's Foot", icon: '❦', rar: 'R', cost: 8, desc: () => 'A busted hand still pays half.' },
  { id: 'key', name: 'VIP Pass', icon: '♚', rar: 'R', cost: 8, desc: () => '+1 hand at every table.' },
  { id: 'twin', name: 'Horseshoe', icon: 'Ω', rar: 'R', cost: 9, desc: () => 'Once per hand, a pair is forgiven.' },
  // the gambler's charms
  { id: 'hotstreak', name: 'Hot Streak', icon: '♨', rar: 'U', cost: 6, n: 0, desc: k => `+0.3 odds per stand, up to +${fmt(.3 * (globalThis.Mastery?.cap(k) || 10))}. ${k?.path === 'embers' ? 'Keep half on bust.' : 'A bust resets it.'}${k?.n ? ` Now +${fmt(0.3 * Math.min(k.n,globalThis.Mastery?.cap(k) || 10))} odds.` : ''}` },
  { id: 'martingale', name: 'Martingale', icon: '⧉', rar: 'U', cost: 6, n: 0, desc: k => `Each bust in a row doubles your next stand's odds: ×2, ×4, ×8.${k && k.n ? ` Now ×${2 ** Math.min(3, k.n)}.` : ''}` },
  { id: 'roulette', name: 'Roulette Wheel', icon: '◍', rar: 'U', cost: 6, desc: () => `Each table picks a lucky value. A hand holding it gets ×2 odds.${S && S.lucky && S.screen === 'play' ? ` This table: ${S.lucky}.` : ''}` },
  { id: 'bookie', name: 'The Bookie', icon: '✍', rar: 'U', cost: 5, desc: () => 'Your side bets pay double.' },
  { id: 'compcard', name: 'Comp Card', icon: '★', rar: 'C', cost: 4, desc: () => 'Your first bandit pull in every lounge is free.' },
  { id: 'luckycoin', name: 'Lucky Coin', icon: '◉', rar: 'R', cost: 8, desc: () => 'Flip it every time you stand. Heads: ×2 odds.' },
  { id: 'bell', name: 'Jackpot Bell', icon: '♫', rar: 'R', cost: 8, desc: () => 'Ride pays ×3. Call for ×9, or ×4 on a revealed card.' },
];
const CHARM = Object.fromEntries([...CHARMS,...(globalThis.Myths?.defs || []),...(globalThis.Foundry?.defs || [])].map(k => [k.id,k]));
globalThis.Orchestra?.register?.([...(globalThis.Myths?.defs || []),...(globalThis.Foundry?.defs || [])]);
// Charm faces load when they appear in the lounge, case or daily invitation.
const RAR = { C: 'Common', U: 'Uncommon', R: 'Rare', L: 'Legendary', F: 'Fusion' };
const RAR_W = { C: 6, U: 4, R: 1.6 };
const MAX_CHARMS = 5;
// A weightless charm leaves a regular slot open. The rail can hold two
// extra physical cards, regardless of where the player puts them.
const rackLimit = (rack = S.charms) => Math.min(7, MAX_CHARMS + rack.filter(k => k.mod === 'weightless').length);
const fitsRack = rack => rack.length <= rackLimit(rack);
const protectedCharm = k => k?.mod === 'eternal';
const newCharm = it => ({id:it.def.id,n:it.def.n || 0,...(it.mod ? {mod:it.mod} : {})});
const canFit = it => fitsRack([...S.charms,newCharm(it)]);
const canReplace = (k,it) => !protectedCharm(k) && fitsRack(S.charms.map(c => c===k ? newCharm(it) : c));

const SERVICES = [
  { id: 'snuff', name: 'Shave the Deck', ic: '✂', cost: 3, w: 5, desc: 'Remove up to 2 cards from your deck.', pick: { max: 2, any: true }, apply: cs => { S.deck = S.deck.filter(c => !cs.includes(c)); } },
  { id: 'silver', name: 'Silver Plate', ic: '✧', cost: 3, w: 5, desc: 'Make up to 2 cards Silver: +8 chips.', pick: { max: 2 }, apply: cs => cs.forEach(c => c.enh = 'silver') },
  { id: 'lucky', name: 'Lucky Kiss', ic: '☘', cost: 4, w: 4, desc: 'Make up to 2 cards Lucky: +0.5 odds.', pick: { max: 2 }, apply: cs => cs.forEach(c => c.enh = 'lucky') },
  { id: 'gold', name: 'Gold Leaf', ic: '◆', cost: 3, w: 3, desc: 'Make up to 2 cards Gold: +$2 when you stand.', pick: { max: 2 }, apply: cs => cs.forEach(c => c.enh = 'gold') },
  { id: 'wild', name: 'Wild Card', ic: '✶', cost: 5, w: 2, desc: 'Make 1 card Wild: it never makes a pair.', pick: { max: 1 }, apply: cs => cs.forEach(c => c.enh = 'wild') },
  { id: 'ward', name: 'Insurance', ic: '◈', cost: 3, w: 4, desc: 'Add Insurance to your deck. It cancels one pair.', add: () => mkS('ward') },
  { id: 'stack', name: 'Chip Stack', ic: '+10', cost: 3, w: 4, desc: 'Add a Chip Stack to your deck: +10 chips.', add: () => mkS('stack', 10) },
  { id: 'double', name: 'Double Down', ic: '×2', cost: 6, w: 2, desc: 'Add a Double Down to your deck: ×2 odds.', add: () => mkS('double') },
  { id: 'tip', name: 'Tip Jar', ic: '$3', cost: 2, w: 3, desc: 'Add a Tip Jar to your deck: +$3 when you stand.', add: () => mkS('tip', 3) },
  { id: 'coin', name: 'Coin Toss', ic: '◐', cost: 4, w: 3, desc: 'Add a Coin Toss to your deck: heads ×2 odds, tails ×½.', add: () => mkS('coin') },
  { id: 'ride', name: 'Free Ride', ic: '⇡', cost: 4, w: 2, desc: 'Add a Free Ride: one more Let It Ride at that table.', add: () => mkS('ride') },
];

// Sleeve tricks: bought in the back room, carried up your sleeve, pulled mid-hand.
// Each adds heat; with heat on, the House may catch the next one (heat in 6), and voids your hand.
const TRICKS = {
  shiner: { name: 'Shiner', cost: 3, heat: 1, w: 4, desc: 'Catch the top card of the shoe in a mirror.' },
  second: { name: 'Second Deal', cost: 3, heat: 1, w: 4, desc: 'Deal the top card of the shoe straight to the discards, face up.' },
  colddeck: { name: 'Cold Deck', cost: 5, heat: 2, w: 3, desc: 'See the next three cards in the shoe and choose the one you get next.' },
  palm: { name: 'Palm', cost: 5, heat: 2, w: 3, desc: 'When a pair would bust you, palm the card and the pair never happened.' },
};
const SLEEVE = 2, HEAT_MAX = 5;

// Side bets, three offered on each table card. Each pays the moment it comes true; the odds were
// set against how often each happens (tools/balance-sim.mjs --bets=1), with a modest house edge.
const BETS = {
  charlie: { name: 'Charlie', pays: 20, desc: 'Deal a Charlie at this table.' },
  five: { name: 'Five-card hand', pays: 3, desc: 'Stand with five or more cards.' },
  suited: { name: 'Suited', pays: 3, desc: 'Stand with three cards of one suit.' },
  snake: { name: 'Snake Eyes', pays: 5, desc: "Bust on a hand's second card." },
  whole: { name: 'One and done', pays: 1, desc: 'One hand pays the whole target.' },
};
const betOdds = p => `${p * (C('bookie') ? 2 : 1)} to 1`;
const stakeFor = v => 2 + Math.floor(Math.min(v, 8) / 2);
const betWin = b => Math.floor(b.stake * BETS[b.id].pays * (C('bookie') ? 2 : 1));

// the one-armed bandit: three reels of 7s and the four suits
const REEL = ['7', 'coin', 'key', 'flame', 'eye'], REEL_W = [0.14, 0.215, 0.215, 0.215, 0.215];
const PULL = 2;

/* ---------------- card markup ---------------- */
function faceHTML(c) {
  if (c.kind === 'num') {
    const R = RANK[c.rank], idx = `<b>${R}</b><i class="pip"></i>`;
    const cls = `c-face c-front num s-${c.suit}${c.wildSeven ? ' wild-seven' : ''}${c.linked ? ' linked-card' : ''}${c.enh ? ' enh-' + c.enh : ''}`;
    const corners = `<div class="idx tl">${idx}</div><div class="idx br">${idx}</div>`;
    const stamp = c.enh ? `<div class="enh-stamp"><span>${ENH[c.enh].name}</span></div><div class="enh-tag">${ENH[c.enh].name}</div>` : '';
    if (c.rank === 11) return `<div class="${cls} house"><div class="art-img" style="background-image:url(${artURL(`house-${c.suit}.webp`)})"></div>${corners}${stamp}${window.Folio?.print(c) || ''}<div class="sheen"></div></div>`;
    const mid = c.rank === 1 ? `<div class="solo"></div>`
      : `<div class="ring" style="background-image:url(${ringURL(c.rank, c.suit)})"></div>${numeralSvg(R)}`;
    return `<div class="${cls} paper">${corners}${mid}<div class="serial a">${serial(c)}</div><div class="serial b">${serial(c)}</div>${stamp}${window.Folio?.print(c) || ''}<div class="sheen"></div></div>`;
  }
  if (c.kind === 'sp') {
    const s = SPECIAL[c.sp], tag = sv(s.tag, c);
    return `<div class="c-face c-front sp sp-${c.sp}"><div class="art-img" style="background-image:url(${artURL(`sp-${c.sp}.webp`)})"></div><div class="sp-band"><b>${s.name}</b>${tag ? `<span>${tag}</span>` : ''}</div><div class="sp-tag">${sv(s.glyph, c)}</div>${window.Folio?.print(c) || ''}<div class="sheen"></div></div>`;
  }
  if (c.kind === 'charm') {
    const d = CHARM[c.id];
    const mod = globalThis.Myths?.mods[c.mod];
    const gem = mod ? `<span class="ch-mod">${window.HouseEye.mark(mod.pupil, mod.tint)}</span>` : '<div class="ch-gem"></div>';
    return `<div class="c-face c-front charm rar-${d.rar}"><div class="ch-frame"><div class="ch-print"><div class="ch-art" style="background-image:url(${artURL(`plate/${d.id}.webp`)})"></div></div>${gem}<div class="ch-name">${d.name}</div></div><div class="sheen"></div></div>`;
  }
  if (c.kind === 'trick') {
    const t = TRICKS[c.id];
    return `<div class="c-face c-front trick"><div class="art-img" style="background-image:url(${artURL(`tr-${c.id}.webp`)})"></div><div class="sp-band"><b>${t.name}</b><span>Heat +${t.heat}</span></div><div class="sheen"></div></div>`;
  }
  // A service shows what it does to the deck: the card it adds, or the House's Eye in the metal it leaves.
  const d = c.def, art = d.add ? `<div class="art-img" style="background-image:url(${artURL(`sp-${d.id}.webp`)})"></div>` : HouseEye.figure(d.id);
  return `<div class="c-face c-front svc sp svc-${d.id}">${art}<div class="sp-band"><b>${d.name}</b></div><div class="sheen"></div></div>`;
}
function backHTML(c) {
  const flap = c.kind === 'num' ? `<b class="s-${c.suit}">${RANK[c.rank]}<i class="pip"></i></b>`
    : c.kind === 'sp' ? `<b class="spf">${sv(SPECIAL[c.sp].glyph, c)}</b>` : '';
  const cls = c.kind === 'charm' || c.kind === 'svc' || c.kind === 'trick' ? ' alt' : '';
  return `<div class="c-face c-back${cls}"><div class="art"></div><div class="flap">${flap}</div></div>`;
}
function cardTip(c) {
  if (c.kind === 'num') {
    const base = bossIs('toll') && c.rank <= 4 ? 0 : c.rank;
    return `<i>${c.enh ? ENH[c.enh].name + ' card' : 'Card'}</i><b>${cardName(c)}</b>+${base} chips.${c.enh ? ' ' + ENH[c.enh].desc : ''}${window.Passages?.tip(c) || ''}${c.linked ? ' Wild for this hand.' : ''}${window.Past?.tip(c) || ''}`;
  }
  const s = SPECIAL[c.sp];
  return `<i>Special card</i><b>${s.name}</b>${sv(s.desc, c)} Specials never make a pair.`;
}
function trickTip(id, extra = '') {
  const t = TRICKS[id];
  return `<i>Sleeve trick · heat +${t.heat}</i><b>${t.name}</b>${t.desc}${extra}`;
}
function charmTip(k, extra = '') {
  const d = CHARM[k.id];
  return `<i>${RAR[d.rar]} charm</i><b>${d.name}</b>${d.desc(k)}${window.Refinery?.tip(k) || ''}${window.Mastery?.tip(k) || ''}${window.Myths?.tip(k) || ''}${extra}`;
}

/* ---------------- state ---------------- */
let S = null, busy = false, scoring = false, hitHeld = false;
const C = id => S && S.charms.find(k => k.id === id && !globalThis.Croupiers?.disabled(S,k));
const absorbed = id => C('blackhole')?.entombed?.id === id;
const bossIs = id => S && S.boss && S.boss.id === id;
const Row = new Map();        // card id -> Body
const Rack = new Map();       // charm object -> Body
const Cuff = new Map();       // sleeve trick -> Body
let TitleBodies = [], ShopBodies = [], selCharm = null;

function newRun(duel = false, match = null, express = false) {
  // The case can change in the lounge. A run keeps the terms it started with.
  const setup = Campaign.state();
  const deckId = match || express ? 'house' : setup.deck;
  const loadout = Campaign.pack(deckId);
  const clause = duel || match || express ? null : Campaign.clauses.find(c => c.id === setup.clause);
  uid = 1;
  for (const b of Row.values()) b.destroy(); Row.clear();
  for (const b of Rack.values()) b.destroy(); Rack.clear();
  for (const b of Cuff.values()) b.destroy(); Cuff.clear();
  ShopBodies.forEach(x => x.b.destroy()); ShopBodies = [];
  S = {
    screen: 'title', venue: 0, table: 0, cash: match ? 0 : deckId === 'mint' ? 1 : 4,
    deck: starterDeck(deckId), charms: match ? [{ id:match.charm, n:0 }] : [],
    loadout, clause, duel, match, prestige: match || express ? 0 : setup.prestige[deckId] || 0,
    draw: [], discard: [], hand: null, handsLeft: 4, handsMax: 4, handNo: 0, take: 0, target: 40,
    boss: null, peeks: 0, peek: null, shop: null, endless: false,
    rideLeft: 0, sleeve: [], heat: 0, bet: null, bets: [], lucky: 0,
    stats: { express, calls: 0, hits: 0, best: 0, busts: 0, charlies: 0, tables: 0, hands: 0 },
  };
  if (!express) window.Notes?.start();
  $('#take').dataset.v = 0;
}

/* ---------------- scoring ---------------- */
function rideMultiplier(called, bell, known = false) {
  if (!called) return bell ? 3 : 2;
  return known ? (bell ? 4 : 3) : (bell ? 9 : 5);
}
function scoreHand(H, charlie = false, game = S, busted = false) {
  // Use a projected rack for this bank. Never take a disabled charm out
  // of the actual inventory or let an Echo read an inactive neighbor.
  if (H.stake || game.boss && globalThis.Croupiers) {
    game = {...game,charms:game.charms.filter(k => k.id!==H.stake && !globalThis.Croupiers?.disabled(game,k))};
  }
  const C = id => game.charms.find(k => k.id === id);
  const steps = [], hit = new Set();
  const push = st => {
    steps.push(st);
    if (st.charm) hit.add(st.charm);
    if (st.pair) for (const id of st.pair) hit.add(id);
  };
  const nums = H.nums;
  let maxI = -1;
  nums.forEach((c, i) => { if (maxI < 0 || c.rank > nums[maxI].rank) maxI = i; });
  nums.forEach((c, i) => {
    const b = (game.boss?.id === 'toll' && c.rank <= 4) ? 0 : c.rank;
    push({ card: c, type: 'chips', val: b });
    globalThis.Past?.score(game,c,push);
    if (game.loadout.id === 'torch' && c.suit === 'flame') push({ card: c, from: 'Hot Dice', type: 'chips', val: 4 });
    if (i === 0 && C('mothjar') && b) push({ card: c, charm: 'mothjar', type: 'chips', val: b * 2 });
    if (i === maxI && C('echo') && b) push({ card: c, charm: 'echo', type: 'chips', val: b });
    if (c.enh === 'royal') {
      push({ card:c, from:'Royal', type:'chips', val:15 });
      push({ card:c, from:'Royal', type:'odds', val:0.5 });
    }
    if (c.enh === 'silver') push({ card: c, from: 'Silver finish', type: 'chips', val: 8 });
    if (c.enh === 'lucky') push({ card: c, from: 'Lucky finish', type: 'odds', val: 0.5 });
    if (c.rank % 2 === 1 && C('oddwick')) push({ card: c, charm: 'oddwick', type: 'chips', val: 4 });
    if (c.rank % 2 === 0 && C('evenkeel')) push({ card: c, charm: 'evenkeel', type: 'odds', val: 0.25 });
    if (c.rank <= 4 && C('lowlamps')) push({ card: c, charm: 'lowlamps', type: 'chips', val: 7 });
    if (c.rank >= 9 && C('beacon')) push({ card: c, charm: 'beacon', type: 'odds', val: 0.5 });
    if (c.rank === 11 && C('eleventh')) push({ card: c, charm: 'eleventh', type: 'chips', val: 11 });
    if (i >= 3 && C('longfuse')) push({ card: c, charm: 'longfuse', type: 'odds', val: 0.4 });
  });
  H.specials.forEach(s => { if (s.sp === 'stack') push({ card: s, type: 'chips', val: s.val }); });
  if (H.specialCount && C('sparkwing')) push({ charm: 'sparkwing', type: 'odds', val: 0.5 * H.specialCount });
  if (nums.length) {
    let k;
    if (C('tinderbox')) push({ charm: 'tinderbox', type: 'chips', val: 12 });
    if ((k = C('kindling')) && k.n) push({ charm: 'kindling', type: 'chips', val: k.n });
    if ((k = C('bellows')) && k.n) push({ charm: 'bellows', type: 'odds', val: k.n });
    if (H.brink && C('brinkman')) push({ charm: 'brinkman', type: 'odds', val: H.brink });
    if (game.handNo === 0 && C('firstlight')) push({ charm: 'firstlight', type: 'odds', val: 1.5 });
    if (C('goldenhour') && game.cash >= 5) push({ charm: 'goldenhour', type: 'odds', val: Math.min(2, Math.floor(game.cash / 5) * 0.2) });
    const occupied = game.charms.filter(k => k.mod !== 'weightless').length;
    if (C('ascetic') && occupied < MAX_CHARMS) push({charm:'ascetic',type:'odds',val:.75*(MAX_CHARMS-occupied)});
    if ((k = C('hotstreak')) && k.n) push({ charm: 'hotstreak', type: 'odds', val: Math.round(3 * Math.min(globalThis.Mastery?.cap(k) || 10,k.n)) / 10 });
  }
  if (nums.length) globalThis.Bonds?.score(game, nums, push);
  if (charlie) push({ bonus: 'charlie', type: 'chips', val: 15 });
  if (nums.length) {
    globalThis.Refinery?.score(game, H, push);
    globalThis.Passages?.score(game, H, push);
    globalThis.Mastery?.score(game, H, push, busted);
  }
  // multipliers land last, so they multiply everything above
  H.specials.forEach(s => {
    if (s.sp === 'double') push({ card: s, type: 'xodds', val: 2 });
    if (s.sp === 'coin' && s.flip) push({ card: s, type: 'xodds', val: s.flip });
  });
  if (nums.length) {
    const rs = new Set(nums.map(c => c.rank));
    let k;
    if (C('runofthree') && [...rs].some(r => rs.has(r + 1) && rs.has(r + 2))) push({ charm: 'runofthree', type: 'xodds', val: 1.5 });
    if (game.handsLeft === 1 && C('lastcandle')) push({ charm: 'lastcandle', type: 'xodds', val: 2 });
    if ((k = C('martingale')) && k.n) push({ charm: 'martingale', type: 'xodds', val: 2 ** Math.min(3, k.n) });
    if (C('roulette') && rs.has(game.lucky)) push({ charm: 'roulette', type: 'xodds', val: 2 });
    if (game.round?.gambit === 'blitz' || (game.round?.gambit === 'steady' && nums.length >= 2 && nums.length <= 3)) {
      push({ from:'Boss deal', type:'xodds', val:1.5 });
    }
  }
  if (charlie) push({ bonus: 'charlie', charm: C('sevensong') ? 'sevensong' : null, type: 'xodds', val: C('sevensong') ? 4 : 2 });
  if (H.ride) push({ bonus: 'ride', charm: C('bell') ? 'bell' : null, type: 'xodds', val: rideMultiplier(H.call, C('bell'), H.knownCall) });
  if (!busted && nums.length) globalThis.Bonds?.multiply(game, push);
  for (const card of nums) if (card.enh === 'eclipse') push({ card, from:'Eclipse', type:'xodds', val:2 });
  if (game.loadout.id === 'wake' && H.fromPocket && nums.length) push({ from:'Undertow', type:'xodds', val:1.5 });
  if (game.venue === 5 && game.stats?.passage?.venue === 5 && game.stats.passage.deal &&
      [6,7,8].every(rank => nums.some(c => c.rank === rank))) push({ from:'Crooked straight', type:'xodds', val:3 });
  if (game.boss?.id === 'ferry' && !charlie && !H.ride && nums.length) push({ from:'Ferryman', type:'xodds', val:0.5 });
  if (H.coin && C('luckycoin')) push({ charm: 'luckycoin', type: 'xodds', val: H.coin, flip: true });
  if (nums.length && !game.match && !game.duel) {
    globalThis.Foundry?.score(game,H,steps,push,charlie,busted);
    globalThis.Orchestra?.score(game,H,steps,push,charlie,busted);
    if (!game.mythProbe) globalThis.Myths?.score(game,H,steps,push,charlie,busted,scoreHand);
  }
  globalThis.Nemeses?.score(game, H, steps, push);
  globalThis.HighHouse?.score(game, H, push);
  globalThis.Croupiers?.score(game,H,steps,push);
  globalThis.Beyond?.score(game,H,push,charlie,busted);
  if (game.stats?.express) globalThis.Express?.score(game, H, push, busted);
  let chips = 0, add = 0, mult = 1;
  for (const st of steps) { if (st.type === 'chips') chips += st.val; else if (st.type === 'odds') add += st.val; else mult *= st.val; }
  const odds = (1 + add) * mult;
  return { steps, chips, odds, total: Math.min(Number.MAX_SAFE_INTEGER, Math.floor(chips * odds + 1e-9)), hit };
}
// Only public information. Count the whole remaining pool without using
// its order, unless the player has already turned up the top card.
const isWild = c => c.enh === 'wild' || c.linked || c.wildSeven;
const pairRanks = (nums, game = S, beforeMask = false) => {
  const seen = new Set(), twice = new Set();
  for (const c of nums) if (!isWild(c)) {
    if (seen.has(c.rank)) twice.add(c.rank);
    seen.add(c.rank);
  }
  const danger = globalThis.Passages?.triples(game) ? twice : seen;
  for (const rank of globalThis.Croupiers?.danger(game,nums) || []) danger.add(rank);
  // An 11 can take the place of an unused 1. Risk, suit calls and
  // the deck ledger all need the same interpretation as the dealer.
  if (!beforeMask && danger.has(11) && !danger.has(1) && game.charms?.some(k => k.id === 'falseking' && !globalThis.Croupiers?.disabled(game,k))) danger.delete(11);
  return danger;
};
const makesPair = (c, ranks) => c.kind === 'num' && !isWild(c) && ranks.has(c.rank);
function readShoe(game = S, nums = game.hand.nums) {
  const known = game.peek || (globalThis.Croupiers?.known(game) && game.draw.at(-1));
  const pool = known ? [known] : game.draw.length ? game.draw : game.discard;
  const ranks = pairRanks(nums, game);
  let pairs = 0, specials = 0;
  const safe = {coin:0, key:0, flame:0, eye:0};
  for (const c of pool) {
    if (makesPair(c, ranks)) pairs++;
    else if (c.kind === 'num') safe[c.suit]++;
    else specials++;
  }
  const total = pool.length, risk = total ? pairs / total : 0;
  return { total, risk, pairs, specials, safe, known:!!known };
}
const shielded = H => !!H && (!!H.longGuard || H.wards.length > 0 || (!!C('twin') && !H.twinUsed));
const charlieNeed = () => C('sixth') ? 6 : 7;

/* ---------------- bodies ---------------- */
function cardBody(c, x, y, o = {}) {
  const w = o.w || CW, h = o.h || CH;
  const el = document.createElement('div');
  el.className = 'card ' + (o.cls || '');
  el.style.width = w + 'px'; el.style.height = h + 'px';
  el.style.setProperty('--u', (w / CW).toFixed(3));
  const face = c.kind === 'blank' ? '<div class="c-face c-front"></div>' : faceHTML(c);
  el.innerHTML = `<div class="c-shadow"></div><div class="c-tilt"><div class="c-flip">${face}${backHTML(c)}</div></div>`;
  $('#stage').appendChild(el);
  const b = new Body(el, { x, y, w, h, r: o.r || 0, s: o.s ?? 1, f: o.faceUp ? 1 : 0, z: o.z });
  b.card = c;
  if (c.kind === 'num' || c.kind === 'sp') b.tip = () => b.f > 0.5 ? cardTip(c) : null;
  b.onHover = () => Sound.hover();
  return b;
}
const posC = sel => posOf($(sel));
function shoeMouth() { const p = posC('#shoe'); return { x: p.x + 34, y: p.cy + 6 }; }

function layoutRow(anchor) {
  const H = S.hand; if (!H) return;
  const a = anchor || posC('#rowAnchor'), n = H.row.length;
  // Leave the corners of every face visible, including long hands with specials.
  const scale = Math.min(a.h / CH, a.w / (CW * (1 + Math.max(0,n - 1) * .78)));
  const arc = Math.min(1, 5 / Math.max(n, 1));
  const step = n > 1 ? Math.min(CW * scale * .96, (a.w - CW * scale) / (n - 1)) : 0;
  H.row.forEach((c, i) => {
    const b = Row.get(c.id); if (!b || b.mode !== 'spring' || b.parked) return;
    const off = i - (n - 1) / 2;
    b.to(a.cx + off * step, a.cy + (off * arc) ** 2 * 4, off * arc * 4, scale);
    b.z = 10 + i;
    if (c.kind === 'num') b.onDrop = () => window.Playcraft?.drop(b);
  });
}

function charmBody(k, x, y) {
  const b = cardBody({ kind: 'charm', id: k.id, mod:k.mod }, x, y, { w: KW, h: KH, faceUp: true, cls: 'charmcard' });
  wireCharm(b, k);
  return b;
}
function wireCharm(b, k) {
  if (k.mod) b.el.dataset.mod=k.mod;
  b.charm = k; b.draggable = true; b.hoverable = true;
  // Selected in the lounge, the ticket has its terms and the tip would cover its buttons.
  b.tip = () => S.screen === 'shop' && selCharm === k ? null : charmTip(k, S.screen === 'shop' ? '<u>Select to sell or engrave</u>' : '');
  b.onClick = () => onCharmClick(k);
  b.onDrop = () => {
    const slots = $$('#rack .slot').map(posOf);
    let best = 0; slots.forEach((p, i) => { if (Math.abs(p.cx - b.x) < Math.abs(slots[best].cx - b.x)) best = i; });
    best = Math.min(best, S.charms.length - 1);
    const from = S.charms.indexOf(k);
    if (!busy && !scoring && !pulling && !overlayOpen() && !globalThis.Croupiers?.locked() && from >= 0 && best !== from) {
      S.charms.splice(from, 1);
      S.charms.splice(best, 0, k);
      if (S.hand) { S.hand.hot = false; checkHot(); }
      render(); Sound.click();
    }
    layoutRack();
    if (!busy && !pulling) Seat.capture(S.screen);
  };
  Rack.set(k, b);
  window.Refinery?.mark(k);
}
function layoutRack() {
  const rack = $('#rack'), size = rackLimit();
  while (rack.children.length < size) rack.append(rack.firstElementChild.cloneNode(false));
  while (rack.children.length > size) rack.lastElementChild.remove();
  rack.dataset.count = size;
  rack.dataset.held = S.charms.length;
  rack.style.setProperty('--held', S.charms.length);
  const slots = $$('#rack .slot');
  S.charms.forEach((k, i) => {
    let b = Rack.get(k);
    const p = posOf(slots[i]);
    if (!b) b = charmBody(k, p.cx, p.cy - 60);
    b.k = 190; b.c = 19;
    b.to(p.cx, p.cy, 0, p.w / b.w * (selCharm === k ? 1.07 : 1));
    b.liftT = selCharm === k ? 0.55 : 0;
    b.z = 40 + i;
    window.Mastery?.mark(k);
  });
  $('#rackLabel').textContent = `Charms ${S.charms.length} of ${rackLimit()}`;
  window.Bonds?.refresh();
}
function fireCharm(id, label, kind = 'odds') {
  const k = C(id); if (!k) return;
  const b = Rack.get(k); if (!b) return;
  b.pop(0.24, 11); b.flash('fire');
  if (label) Pop.badge(label, b.x, b.y + (b.y > V.H - 155 ? -50 : 80), kind, { rise: 70 });
  Sound.charm();
}

/* ---------------- the House's eye: it reads the odds, and it has moods ---------------- */
// write a value only when it changes: every write to the eye's SVG repaints it
const attr = (el, k, v) => { const m = el._a || (el._a = {}); if (m[k] !== v) { m[k] = v; el.setAttribute(k, v); } };
let Eye = { risk() {}, look() {}, mood() {} };   // house-eye.js draws it and takes over once it has loaded

// The sun around the eye lights up ray by ray as the hand gathers different values: a full sun is a Charlie.
const Gauge = (() => {
  const ball = $('.eyeball');
  let shown = 0, target = 0, last = '', meter;
  Phys.on((dt, T, real) => {
    shown += (target - shown) * Math.min(1, real * 7);
    if (Math.abs(target - shown) < 0.001) shown = target;
    const v = shown.toFixed(3);
    if (v !== last) {
      last = v;
      // Only the thin progress ring reads this value. Inheriting it from
      // the eye used to restyle every path in the engraved iris.
      if (!meter?.isConnected) meter = ball.querySelector('.sun-meter');
      (meter || ball).style.setProperty('--fill', v);
    }
  });
  return { set(v) { target = clamp(v, 0, 1); } };
})();

// a rubber stamp across the field: PAID IN FULL, VOID
function stampNote(kind, ms = 1500) {
  const el = $('#stampMark');
  el.className = 'stampmark ' + kind; void el.offsetWidth; el.classList.add('on');
  clearTimeout(stampNote.t); stampNote.t = setTimeout(() => el.classList.add('out'), ms);
}
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
function renderCircuit() {
  if (S.stats?.express) return Express.circuit();
  const el = $('#circuit');
  if (S.match) {
    const key = 'match' + S.handNo + ':' + S.round.history.length;
    if (key === el.dataset.k) return;
    el.dataset.k = key;
    el.innerHTML = [0,1,2].map(i => {
      const entry = S.round.history[i];
      return `<li class="${i === S.handNo && !entry ? 'now' : ''}"><div class="tok">${entry ? entry.bust ? '×' : entry.points : ROMAN[i]}</div></li>`;
    }).join('');
    $('#circuitCap').textContent = 'Midnight · Three hands';
    return;
  }
  const tide = window.Hollows?.rival(S.venue);
  const key = `${S.duel}:${S.venue}:${!!S.endless}:${tide?.id}`;
  if (el.dataset.k === key) return;
  el.dataset.k = key;
  const items = S.duel
    ? Campaign.decks.map((d, i) => ({ name: d.rival, tok: ROMAN[i] }))
    : VENUES.map((v, i) => ({ name: v.name.replace(/^The /, ''), tok: ROMAN[i] }));
  if (S.venue >= 6 || S.endless) items.push({ name: 'After Hours', tok: '✶', after: true });
  const now = S.duel ? 6 : Math.min(S.venue, items.length - 1);
  el.innerHTML = items.map((it, i) => `<li class="${i < now ? 'done' : i === now ? 'now' : ''}${it.after ? ' after' : ''}"><div class="tok">${it.tok}</div></li>`).join('');
  [...el.children].forEach((li, i) => { li.tip = S.duel ? `<i>Signed</i><b>${items[i].name}</b>${Campaign.decks[i].name}` : `<i>The circuit</i><b>${items[i].name}</b>${i < now ? 'Beaten.' : i === now ? 'You are here.' : 'Further down the road.'}`; });
  $('#circuitCap').textContent = S.duel ? 'Six witnesses signed' : tide ? `Black Tide · House ${now + 1}` : now < 6 ? `House ${now + 1} of 6 on the circuit` : 'After hours';
}

function setBox(sel, v, silent) {
  const el = $(sel), s = v>=1000000 ? ticketScore(+v) : String(v);
  if (el.textContent !== s) { el.textContent = s; if (!silent) bump(el.parentElement); }
}
// write text or markup only when it changes: render() runs many times a hand
const txt = (sel, v) => { const el = typeof sel === 'string' ? $(sel) : sel, t = String(v); if (el._t !== t) { el._t = t; el.textContent = t; } return el; };
const html = (sel, v) => { const el = typeof sel === 'string' ? $(sel) : sel; if (el._h !== v) { el._h = v; el.innerHTML = v; } return el; };
function bump(el) {
  if (REDUCED) return;
  if (el.classList.contains('bump')) {
    // Restart the local pulse without a synchronous layout of the table.
    el.classList.remove('bump');
    requestAnimationFrame(() => { if (el.isConnected) el.classList.add('bump'); });
  } else el.classList.add('bump');
}
const countFrames = new WeakMap();
function countTo(el, to, ms = 650) {
  const from = +el.dataset.v || 0;
  const pending = countFrames.get(el);
  if (pending != null) { cancelAnimationFrame(pending); countFrames.delete(el); }
  el.dataset.v = to;
  const write = n => {
    const label = String(ticketScore(n));
    if (el.textContent !== label) el.textContent = label;
  };
  if (from === to) { write(to); return; }
  const t0 = performance.now();
  (function step(t) {
    countFrames.delete(el);
    if (+el.dataset.v !== to) return;
    const k = clamp((t - t0) / ms,0,1), e = 1 - Math.pow(1 - k, 3);
    write(Math.round(from + (to - from) * e));
    if (k < 1) countFrames.set(el,requestAnimationFrame(step));
  })(t0);
}
let toastT;
function toast(msg) {
  const t = $('#toast'), root = $('#root');
  t.textContent = msg; t.classList.add('on'); root.toggleAttribute('data-toast',true);
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.classList.remove('on'); root.removeAttribute('data-toast'); }, 2200);
}
// Mirror these few states at their source. A relational selector on the
// whole table made an unrelated scoring pop restyle hundreds of elements.
function hint(msg, up = false) {
  const h = $('#hint'), table = $('#table');
  txt(h, msg || ''); h.classList.toggle('on', !!msg); h.classList.toggle('up', !!up);
  table.toggleAttribute('data-high-hint', !!msg && up);
  table.toggleAttribute('data-low-hint', !!msg && !up);
}

function render() {
  if (!S) return;
  const v = S.match ? NIGHT : S.duel ? DUEL : venueOf(S.venue), H = S.hand;
  // Madame Smoke: the hand's chips, odds and payout stay hidden until you stand
  const smoke = scoreHidden() && !!H && S.screen === 'play';
  if (S.screen !== 'shop') txt('#vName', v.name);
  txt('#vStakes', S.match ? S.match.rival + ' · ' + S.match.par : S.duel ? 'Dealer’s duel' : STAKES[S.table]);
  renderCircuit();
  html('#vBoss', S.boss
    ? `<span class="bg">${window.Nemeses.badge()}</span><div><b>${S.boss.name}</b><p>${window.Nemeses?.rule() || S.boss.rule}</p></div>`
    : `<p class="flav">${S.match ? S.match.charmName + ' · ' + S.match.charmDesc : window.Passages?.terms() || window.Hollows?.terms() || v.blurb}</p>`).classList.toggle('is-boss', !!S.boss);
  txt('#target', S.target.toLocaleString());
  const need = charlieNeed(), distinct = H ? new Set(H.nums.map(c => c.rank)).size : 0;
  const charlie = distinct >= need, automatic = charlie || H?.riding;
  if (!H?.hot || automatic) $('#btnStand').classList.remove('ignite');
  if (!scoring) countTo($('#take'), S.take);
  const live = H && H.nums.length ? scoreHand(H, charlie) : null;
  if (!scoring) {
    setBox('#chips', live ? (smoke ? '?' : live.chips) : 0); setBox('#odds', live ? (smoke ? '?' : fmt(live.odds)) : '1');
    txt('#payout', live ? (smoke ? '?' : ticketScore(live.total)) : '0');
    txt('#payoutCap', charlie ? 'Charlie' : 'This hand');
    $('#payoutBox').classList.toggle('hot', !smoke && !!live && live.total >= S.target - S.take && canBankWin());
    $('#handbox').classList.toggle('smoked', smoke);
  }
  // the eye: its sun fills toward a Charlie; how wide it stares follows the dread of the hand
  const sh = !H?.beyond && shielded(H), triples = window.Passages?.triples();
  // While the card is face down, keep the previous reading. Recomputing
  // after draw.pop() would tell a player whether the card will pair.
  const hiddenDraw = H && H.row.length > H.all.length;
  if (H && !hiddenDraw) H.reading = readShoe();
  const reading = H?.reading;
  const d = sh ? 0 : reading?.risk || 0;
  Gauge.set(H ? Math.min(1,distinct / need) : 0); Eye.risk(d);
  html('#charlieN', H?.beyond ? Beyond.progress(distinct) : `${distinct}<small> of ${need}</small>`)
    .classList.toggle('beyond',!!H?.beyond);
  if (!hiddenDraw) {
    const counted = !!H?.nums.length && !automatic && reading?.total > 0;
    const label = !H ? '' : H.beyond ? 'Any repeat loses the hand' : charlie ? 'Charlie · Banking the hand' : H.riding ? 'Let it ride'
      : sh ? (triples ? 'One triple covered' : 'Insured against one pair') : !counted ? 'The first number is safe'
      : reading.known ? (reading.pairs ? triples ? 'Next card triples' : 'Next card pairs' : 'Next card safe')
      : reading.pairs ? Math.round(d * 100) + (triples ? '% triple risk' : '% pair risk') : triples ? 'No triple risk' : 'No pair possible';
    const readout = txt('#gSub', label);
    readout.classList.toggle('counted', counted);
    readout.dataset.level = !counted || sh ? '' : d >= .4 ? 'high' : d >= .25 ? 'mid' : 'low';
    readout.tip = counted ? `<b>${reading.pairs} of ${reading.total} would ${triples ? 'triple' : 'pair'}</b>${sh ? 'Your cover cancels the next match.' : 'High numbers have more copies.'} Open the deck to count the cards.` : '';
  }
  $('#gauge').classList.toggle('insured', sh);
  $('#gauge').classList.toggle('danger', S.screen === 'play' && d >= 0.45);
  txt('#legendR', `${need === 6 ? 'Six' : 'Seven'} different values make a Charlie`);
  Board.heat(S.screen === 'play' ? d : 0);
  Sound.setRisk(S.screen === 'play' ? d : 0);
  txt('#cash', '$' + S.cash);
  renderShoe();
  $('#btnHit').disabled = !H || automatic;
  $('#btnStand').disabled = !H || automatic || !H.nums.length || longLocked(H);
  const rd = $('#btnRide'), rx = C('bell') ? 3 : 2;
  rd.disabled = automatic || !rideReady(); rd.classList.toggle('spent', S.rideLeft <= 0);
  txt('#rideN', S.rideLeft > 1 ? `×${rx} · ${S.rideLeft} left` : S.rideLeft ? `×${rx}` : S.round?.gambit === 'steady' ? 'Locked' : 'Ridden');
  rd.classList.toggle('long-active', !!H?.long);
  txt('#btnRide b', H?.long ? 'Long' : 'Ride');
  if (H?.long) txt('#rideN', H.longGuard ? 'Guard' : 'Spent');
  rd.tip = H?.long ? '<b>Long Ride</b>Reach five distinct numbers to bank. ' +
    (H.longGuard ? 'Your guard cancels one match.' : 'Your guard is spent.') : `<i>${S.rideLeft > 0 ? `${S.rideLeft} left at this table` : 'Used at this table'}</i><b>Let It Ride (R)</b>One more card, then the hand stands. If the card lands, the hand pays ×${rx}. At three numbers, hold to call a suit for ×${rideMultiplier(true, C('bell'), S.peek)}.`;
  renderHeat(); renderSlip(); syncLucky();
  const pk = $('#btnPeek'); pk.hidden = (!C('heron') && S.loadout.id !== 'glass' && !window.Hollows?.borrowed() && !S.round?.bonusPeek) || S.screen !== 'play';
  txt(pk, `Peek (${S.peeks} left)`); pk.disabled = !S.peeks || !!S.peek || !H;
  if (H && !H.row.length && !busy) hint('Hit to deal your first card');
  else if (!H || H.row.length) hint('');
  const pocket = $('#btnPocket'), held = S.round?.hold;
  pocket.hidden = !H || automatic || (!held && !canPocket());
  pocket.disabled = pocket.hidden || busy || !canPocket();
  if (!pocket.hidden) {
    const card = held || H.nums.at(-1);
    txt('#btnPocket b', held ? 'In pocket' : 'Pocket ' + card.rank);
    txt('#btnPocket small', held ? 'In pocket · ' + card.rank + ' of ' + SUIT_NAME[card.suit] : 'Save for next hand');
  }
  const table = $('#table');
  table.toggleAttribute('data-peek', !!S.peek || !pk.hidden);
  table.toggleAttribute('data-peek-card', !!S.peek);
  table.toggleAttribute('data-pocket', !pocket.hidden);
  table.toggleAttribute('data-bet', !$('#betSlip').hidden);
  window.refreshTablePrint?.();
  window.Playcraft?.refresh(smoke ? null : live);
  window.Bonds?.pocketLabel(pocket);
  const holdLink = H && held && !S.match && !S.duel && !S.round.holdExtra && !canPocket();
  const wildNext = holdLink && neighbors(H, held);
  pocket.classList.toggle('linked', !!wildNext);
  if (holdLink && !pocket.hidden) {
    const need = [held.rank-1,held.rank+1].filter(n => n>0 && n<12).join(' or ');
    txt('#btnPocket b', wildNext ? 'Wild next hand' : 'End on ' + need);
    pocket.tip = '<b>Pocketed ' + held.rank + '</b>Bank with ' + need + ' last. Your saved card returns Wild for one hand.';
    pocket.setAttribute('aria-label','Pocketed '+held.rank+(wildNext ? ' returns Wild if you bank' : '. End on '+need+' to make it Wild'));
  } else pocket.removeAttribute('aria-label');
  if (C('bottomless') && H && !pocket.hidden) {
    const cards=pocketed();
    if (canPocket()) txt('#btnPocket b', 'Pocket '+H.nums.at(-1).rank);
    else if (cards.length>1) txt('#btnPocket b', 'Returning '+cards.length);
    if (cards.length || canPocket()) txt('#btnPocket small',cards.length ? 'Held · '+cards.map(c=>c.rank).join(' / ') : (3-(S.round.pockets||0))+' Pockets left');
    pocket.tip='<b>Bottomless Pocket</b>All held numbers return together. End on a neighbor to link.';
  }
  window.Seventh?.refresh(distinct === need - 1);
  window.Press?.refresh();
  if (S.screen === 'play') window.Salon?.refresh(smoke ? null : live, smoke, distinct, need);
  window.HighHouse?.render();
  window.Croupiers?.render();
  window.Past?.render();
  if (S.screen === 'play' && H && !busy && !scoring) {
    window.HandReel?.mark(H, smoke ? null : live);
    if (window.Seat?.capture('play')) window.Press?.issue();
  }
}
const neighbors = (h,c) => !!c && Math.abs(h.nums.at(-1)?.rank - c.rank) === 1;
const longLocked = (h = S.hand) => !!h?.long && new Set(h.nums.map(c => c.rank)).size < 5;
const canBankWin = () => !longLocked() && (window.HighHouse?.canFinish(S) ?? true);
const rideReady = () => !!S && S.screen === 'play' && !!S.hand && S.rideLeft > 0 && S.hand.nums.length >= 3 && !S.hand.riding && !S.hand.long;
const longReady = () => rideReady() && !S.duel && !S.match && !S.round.longUsed &&
  new Set(S.hand.nums.map(c => c.rank)).size === 3;
function actLongRide() {
  if (busy || scoring || overlayOpen() || !longReady()) return;
  window.Crossroads?.mark('Long Ride');
  S.rideLeft--;
  S.round.longUsed = S.hand.long = S.hand.longGuard = true;
  S.hand.hot = false;
  Sound.ride(); window.Cameos?.react('ride');
  window.Salon?.pulse([12, 20, 25]);
  toast('Long Ride · One guard · Hit until you have 5 different numbers');
  render();
}
// the House's eye reddens as it grows suspicious; five marks beside it show how hot you are
function renderHeat() {
  const h = S.heat;
  html('#heatPips', Array.from({ length: HEAT_MAX }, (_, i) => `<i class="${i < h ? 'on' : ''}"></i>`).join(''));
  const el = $('#heat'); el.classList.toggle('hot', h >= 3); el.classList.toggle('cold', !h);
  el.tip = `<i>The House is watching</i><b>Heat ${h} of ${HEAT_MAX}</b>Every sleeve trick adds heat. With any heat on, the House may catch your next trick, and the hotter it is, the likelier. Caught, and it voids your hand. Heat cools by 1 at every new table.`;
  attr($('#iris .ir'), 'fill', h >= 4 ? '#b8322a' : h >= 2 ? '#c4861c' : '#2f6fa8');
}
function renderSlip() {
  const el = $('#betSlip'), b = S.bet;
  if (S.round?.gambit) return Gambits.print(el, S.round.gambit);
  el.hidden = !b;
  if (!b) return;
  const d = BETS[b.id];
  html(el, `<span class="bs-cap">Side bet</span><b>${d.name}</b><span class="bs-odds">${betOdds(d.pays)} · $${b.stake}</span><div class="bs-stamp"><span>${b.done === 'won' ? 'Paid' : 'Lost'}</span></div>`);
  el.className = 'betslip' + (b.done ? ' ' + b.done : '');
  el.tip = `<i>Side bet · ${betOdds(d.pays)}</i><b>${d.name}</b>${d.desc} ${b.done === 'won' ? 'It paid out.' : b.done === 'lost' ? 'It lost.' : `Pays $${betWin(b) + b.stake} the moment it happens.`}`;
}
// the roulette charm wears tonight's lucky value
function syncLucky() {
  const k = C('roulette'), b = k && Rack.get(k); if (!b) return;
  let tag = b.el.querySelector('.ch-lucky');
  if (!tag) { tag = document.createElement('div'); tag.className = 'ch-lucky'; b.el.querySelector('.c-front').appendChild(tag); }
  const v = S.screen === 'play' && S.lucky ? String(S.lucky) : '';
  if (tag.textContent !== v) tag.textContent = v;
  tag.hidden = !v;
}
// The physical piles are a rough guide. Open the shoe for the exact count.
function pile(el, n, max) {
  const want = n ? Math.min(max, Math.ceil(n / 7)) : 0;
  if (el.childElementCount !== want) el.innerHTML = '<i></i>'.repeat(want);
}
function renderShoe() {
  pile($('#shoe .shoe-cards'), S.draw.length, 9);
  pile($('#tray .tray-cards'), S.discard.length, 7);
  const pk = $('#shoePeek');
  if (S.peek) { html(pk, `<div class="mini peekcard">${faceHTML(S.peek)}</div>`); pk.classList.add('on'); }
  else { pk.classList.remove('on'); html(pk, ''); }
}
function applyVenueLook() {
  const v = S.match ? NIGHT : S.duel ? DUEL : venueOf(S.venue);
  $('#root').style.setProperty('--felt', v.felt); $('#root').style.setProperty('--vink', v.felt);
  $('#root').classList.toggle('boss-table', !!S.boss || S.duel);
}

/* ---------------- modals & tips ---------------- */
function show(name) {
  S.screen = name;
  Flow.wake();
  if (name!=='title') {
    for (const img of document.querySelectorAll('#table img[data-art],#shop img[data-art]')) {
      if (name==='play' && img.closest('#shop')) continue;
      img.src = artURL(img.dataset.art);
      delete img.dataset.art;
    }
  }
  $('#root').dataset.screen = name;
  $('#title').inert = name !== 'title';
  $('#shelf').inert = $('#table').inert = name === 'title';
  $('#shop').inert = name !== 'shop';
  $('#root').classList.toggle('night-match', !!S.match);
  Board.note(name !== 'title');
  Sound.room?.({ index:S.venue, table:S.table, boss:S.boss?.id, duel:S.duel, midnight:!!S.match, screen:name });
  window.Croupiers?.render();
}
let modalEsc = null;
function modal(html, buttons, cls = '', esc) {
  return new Promise(res => {
    const p = $('#modalPanel'), origin = document.activeElement;
    p.className = 'panel ' + cls;
    p.innerHTML = html + '<div class="panel-btns"></div>';
    window.HandReel?.link(p);
    const caseButton = p.querySelector('#resultCase');
    if (caseButton) caseButton.onclick = () => visitCase();
    const done = val => {
      modalEsc = null;
      $('#modal').classList.remove('on');
      $('#cam').inert = false; Phys.block(false);
      if (origin?.isConnected) origin.focus({ preventScroll:true });
      res(val);
    };
    p.querySelectorAll('button[data-answer]').forEach(b => {
      b.onclick = () => { Sound.click(); done(b.dataset.answer); };
    });
    buttons.forEach(([label, val, bcls]) => {
      const b = document.createElement('button');
      b.className = 'btn ' + (bcls || ''); b.textContent = label;
      if (bcls === 'skip-lounge') b.title = 'Collect the full payout and go directly to the next table';
      b.onclick = () => { Sound.click(); done(val); };
      p.lastChild.appendChild(b);
    });
    modalEsc = esc === undefined ? null : () => { Sound.click(); done(esc); };
    window.Paper?.dress(p, cls);
    if (cls === 'table-card') window.Cameos?.ticket(p);
    window.Stationery?.dress(p, cls);
    $('#cam').inert = true; Phys.block(true); $('#tip').classList.remove('on');
    $('#modal').classList.add('on');
    p.querySelector('.btn.primary')?.focus({ preventScroll:true });
  });
}
const overlayOpen = () => !!document.querySelector('.overlay.on');
const Tip = (() => {
  const tip = $('#tip'); let curB = null, domN = null;
  function showAt(html, r) {
    if (!html) { tip.classList.remove('on'); return; }
    tip.innerHTML = html; tip.classList.add('on');
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let x = r.x + r.w / 2 - tw / 2, y = r.y - th - 12;
    if (y < 8) {                       // no room above: sit beside it so we never cover what's under the card
      if (r.x + r.w + 14 + tw < V.W - 8) { x = r.x + r.w + 14; y = r.y + 10; }
      else if (r.x - 14 - tw > 8) { x = r.x - 14 - tw; y = r.y + 10; }
      else y = r.y + r.h + 12;
    }
    tip.style.left = clamp(x, 8, V.W - tw - 8) + 'px';
    tip.style.top = clamp(y, 8, V.H - th - 8) + 'px';
  }
  Phys.on(() => {
    if (domN && (domN.disabled || domN.hidden || !domN.isConnected)) {
      domN = null; tip.classList.remove('on');
    }
    const b = Phys.drag ? null : Phys.hover;
    if (b !== curB) {
      curB = b;
      if (b && b.tip) { const w = b.w * b.s, h = b.h * b.s; showAt(b.tip(), { x: b.x - w / 2, y: b.y - h / 2 - 16, w, h: h + 16 }); }
      else if (!domN) tip.classList.remove('on');
    }
  });
  document.addEventListener('pointerdown', () => { domN = null; tip.classList.remove('on'); });
  document.addEventListener('mouseover', e => {
    if (e.sourceCapabilities?.firesTouchEvents) return;
    let n = e.target; while (n && n !== document.body && !n.tip) n = n.parentNode;
    domN = n && n.tip ? n : null;
    if (domN && !domN.disabled) showAt(domN.tip, stageRect(domN));
    else if (!curB) tip.classList.remove('on');
  });
  return {};
})();

/* ---------------- a table ---------------- */
const tableCard = (vi, table, boss, target, hands) => { const v = S.duel ? DUEL : venueOf(vi); return `<div class="tcard${boss ? ' boss' : ''}">
      <div class="tc-stakes">${S.duel ? "Dealer’s duel" : STAKES[table]}</div>
      <h2>${v.name}</h2>
      <p class="flav">${window.Passages?.terms() || window.Hollows?.terms() || v.blurb}</p>
      <div class="tc-target"><span>Beat the house</span><b>${target.toLocaleString()}</b><small>in ${hands} ${hands === 1 ? 'hand' : 'hands'}</small></div>
      ${boss ? `<div class="tc-boss"><div><b>${boss.name}</b><p>${boss.rule}</p></div></div>` : ''}
      <div class="tc-reward">${S.duel ? 'One table. Win it to clear your name.' : `Win to collect $${PAY[table]}, plus $1 per hand you don't need`}</div>
    </div>`; };
function betRow() {
  const stake = stakeFor(S.venue);
  return `<div class="tc-bets"><div class="tb-cap">Side bet? Put $${stake} on one, or don't</div><div class="tb-row">${S.bets.map(id => {
    const b = BETS[id];
    return `<button class="bet" data-id="${id}"><i class="bet-chip"></i><span class="bt-name">${b.name}</span><span class="bt-desc">${b.desc}</span><b class="bt-odds">${betOdds(b.pays)}</b><small class="bt-win">$${stake} wins $${betWin({ id, stake })}</small></button>`;
  }).join('')}</div></div>`;
}
function wireBets() {
  const stake = stakeFor(S.venue);
  S.pick = null;
  $$('#modalPanel .bet').forEach(el => {
    if (S.cash < stake) { el.disabled = true; el.querySelector('.bt-win').textContent = `You need $${stake}`; return; }
    el.onclick = () => {
      S.pick = S.pick === el.dataset.id ? null : el.dataset.id;
      Sound.chips(S.pick ? 4 : 1);
      $$('#modalPanel .bet').forEach(x => x.classList.toggle('on', x.dataset.id === S.pick));
      const btn = $('#modalPanel .btn.primary'); if (btn) btn.textContent = S.pick ? `Bet $${stake} and sit` : 'Take a seat';
    };
  });
}
function placeBet() {
  const id = S.pick, stake = stakeFor(S.venue); S.pick = null;
  if (!id || S.cash < stake) return;
  S.cash -= stake; S.bet = { id, stake, done: null };
  render();
  const sp = posC('#betSlip'), cp = posC('#cash');
  Pop.badge(`−$${stake}`, cp.cx, cp.y - 10, 'cash');
  FX.stream(cp.cx, cp.cy, sp.cx, sp.cy, { n: 8, color: '#ffd060' }, () => { bump($('#betSlip')); Sound.chips(4); });
}
// a side bet comes true: it pays on the spot
function betEvent(id) {
  const b = S.bet; if (!b || b.done || b.id !== id) return;
  b.done = 'won';
  const win = betWin(b) + b.stake; S.cash += win; window.Notes?.earn(win);
  setTimeout(() => {
    render(); bump($('#betSlip'));
    const sp = posC('#betSlip'), cp = posC('#cash');
    Pop.badge(`Side bet pays $${win}`, sp.cx, sp.y - 34, 'cash', { dur: 1600 });
    FX.burst(sp.cx, sp.cy, { n: 30, colors: ['#9fe3a6', '#ffd060', '#fff'] });
    FX.stream(sp.cx, sp.cy, cp.cx, cp.cy, { n: 12, color: '#ffd060' }, () => { bump($('#cash').parentElement); Sound.coin(4); });
    Sound.closeCall();
  }, 380);
}
function betLost() { const b = S.bet; if (!b || b.done) return; b.done = 'lost'; render(); }
async function spinRoulette() {
  const b = Rack.get(C('roulette')); if (!b) return;
  b.pop(0.3, 30); b.flash('fire'); Sound.reel(); Sound.ladder(4, true);
  Pop.badge(`Lucky ${S.lucky}`, b.x, b.y + KH * 0.62, 'xodds', { rise: 60, dur: 1700 });
  toast(`The wheel lands on ${S.lucky}: a hand with a ${S.lucky} in it gets ×2 odds.`);
  await sleep(450);
}
/* ---------------- the gambler's case ---------------- */
const NIGHT = { name:'Midnight Match', felt:'#102f55' };
const DUEL = { name: 'The Last Wager', felt: '#631628', blurb: 'Six signed slips. One last deal. The whole room goes quiet.' };
const scoreHidden = () => bossIs('fog') || S.clause?.id === 'blind';
function handsFor(boss, venue = S.venue) {
  if (S.stats?.express) return Express.hands(boss);
  if (S.match) return 3;
  return Math.max(venue === 5 && boss?.id === 'dark' ? 3 : 1, (S.duel ? 3 : 4) + Number(!!C('key')) - Number(boss?.id === 'miser')
    - Number(S.loadout.id === 'glass') - Number(S.clause?.id === 'short'));
}
function tableTarget(venue, table, boss) {
  if (S.stats?.express) return Express.target();
  if (S.match) return S.match.par + 1;
  if (S.duel) return 77;
  const base = Math.ceil(targetFor(venue, table, boss) * (S.clause?.id === 'climb' ? 1.25 : 1));
  return globalThis.Passages?.target(venue, table, base) ?? base;
}
function refreshRiver() {
  window.MatchUI?.refresh();
  const { scrip, chapter, deck, clause, owned, signed, stats } = Campaign.state();
  const page = Campaign.chapters[chapter];
  txt('#titleScrip', scrip ? scrip + ' Scrip' : '');
  txt('#chapterNo', 'Chapter ' + ROMAN[chapter]);
  txt('#chapterName', page.title);
  const selected = Campaign.pack(deck);
  const objective = chapter === 6 && !stats.duels && deck === 'glass' ? 'Bank 77 points in two hands with Spyglass.' : page.objective;
  txt('#chapterGoal', selected.secret || signed.includes(deck) ? objective : selected.rival + ' signs if you ' + selected.feat[0].toLowerCase() + selected.feat.slice(1) + '.');
  const hook = stats.duels ? 'Your name is back on the winners’ roll.' : 'Six signatures to clear your name.';
  const terms = [selected.name, Campaign.clauses.find(c => c.id === clause)?.name];
  txt('#riverHook', deck !== 'house' || clause ? terms.filter(Boolean).join('  ·  ') : hook);
  window.Seat?.refresh();
  const available = Campaign.decks.some(d => !owned.includes(d.id) && d.cost <= scrip);
  html('#signatures', Campaign.decks.filter(d => !d.secret).map(d => `<i class="${signed.includes(d.id) ? 'signed' : ''}"></i>`).join(''));
  $('#journey').setAttribute('aria-label', `Read the Black Ledger. Chapter ${chapter + 1}, ${page.title}. ${signed.length} of 6 signatures`);
  $('#titleCase').classList.toggle('available', available);
}
function visitCase(ledger = false) {
  if (CaseUI.isOpen() || pulling || (S.screen === 'shop' && busy)) return;
  Sound.start(); Sound.click();
  const prev = document.activeElement;
  $('#tip').classList.remove('on');
  Phys.block(true);
  $('#root').inert = true;
  CaseUI.open({
    ledger, readOnly: S.screen !== 'title', canRetire: S.screen === 'shop',
    returnLabel: S.screen === 'title' ? 'Back to title' : S.screen === 'shop' ? 'Return to lounge' : 'Run summary',
    onClose(action) {
      $('#root').inert = false;
      Phys.block(overlayOpen());
      refreshRiver();
      if (S.screen === 'shop') renderShop();
      if (prev?.isConnected) prev.focus({preventScroll:true});
      if (action === 'duel' && Campaign.state().chapter === 6) beginRun(true);
      if (action === 'retire' && S.screen === 'shop') retireRun();
    },
  });
}

async function retireRun() {
  const leave = await modal(
    `<div class="kicker-line">${S.screen === 'shop' ? 'The lounge' : S.duel ? DUEL.name : venueOf(S.venue).name}</div><h2>End this run?</h2>
     <p>Keep your Scrip, decks and signatures. Leave your cash, charms and tricks at the table.</p>${statsHtml()}`,
    [['Keep playing', false, 'primary'], ['End run', true, '']], 'end-panel', false);
  if (leave) { if (Seat.owns()) window.Notes?.finish('retired'); Seat.retire(); toTitle(); }
}

function showSignature() {
  const d = S.loadout, slip = $('#signatureGoal');
  if (S.stats?.express) return Express.signature(slip);
  if (S.match) {
    txt(slip, S.match.rival + ' banked ' + S.match.par + ' · Play all three hands');
    slip.classList.remove('signed');
    return;
  }
  if (d.secret && !S.duel) {
    slip.classList.remove('signed');
    txt(slip, d.name + '  ·  ' + d.feat + (S.clause ? '  ·  ' + S.clause.name : ''));
    return;
  }
  const signed = S.round.signed || S.round.feat;
  slip.classList.toggle('signed', signed);
  const progress = d.id === 'mint' ? ' (' + S.round.coins + '/3)' : '';
  txt(slip, S.duel ? 'The Last Wager  ·  Clear your name' :
    d.rival + '  ·  ' + (signed ? 'Signed' : d.feat + progress) + (S.clause ? '  ·  ' + S.clause.name : ''));
}
function bankWitness(H) {
  if (S.match || S.stats?.express) return 0;
  const { nums } = H;
  const coins = nums.filter(c => c.suit === 'coin').length;
  if (S.rehearsal) return S.loadout.id === 'mint' ? coins : 0;
  window.Hollows?.witness(H);
  S.round.coins += coins;
  const feats = {
    house: nums.length >= 3,
    torch: nums.filter(c => c.suit === 'flame').length >= 2,
    glass: new Set(nums.map(c => c.suit)).size === 4,
    mint: S.round.coins >= 3,
    wild: nums.length >= 5,
    highwire: H.ride && nums.length >= 4,
  };
  if (!S.round.signed && !S.round.feat && feats[S.loadout.id]) {
    S.round.feat = true;
    toast(S.loadout.rival + ' signs your slip!');
  }
  showSignature();
  return S.loadout.id === 'mint' ? coins : 0;
}
function settleLedger(won) {
  const reward = Campaign.settle({
    won, finds:window.Hollows?.proofs(won), venue: S.venue, table: S.table, clean: !S.round.broken, bet: S.bet?.done === 'won',
    charlie: S.round.charlie, ride: S.round.ride, best: S.round.best,
    deck: S.loadout.id, clause: S.clause?.id, feat: S.round.feat, duel: S.duel, gambit:S.round.gambit,
  });
  window.Press?.issue();
  window.Notes?.settle(won, reward);
  if (won) Seat.capture('cashier', reward);
  else Seat.retire();
  refreshRiver();
  return ledgerReceipt(reward);
}

function ledgerReceipt(reward) {
  const state = Campaign.state();
  const signature = reward.signature ? S.loadout.rival + ' signed · ' : '';
  return `<div class="river-pay">
    <b>+${reward.earned} Scrip</b><span>${reward.reason}</span>
    <small>${signature}${state.chapter}/6 signatures${state.persistent ? '' : ' · Session only'}</small>
    <div class="pay-goal">${window.Hollows?.receipt(reward) || payGoal(state)}</div>
  </div>`;
}

function printDeck() {
  showSignature();
  const print = txt('#deckPrint', S.match ? S.match.day : S.loadout.name + (S.prestige ? '  ✦ ' + S.prestige : ''));
  print.style.setProperty('--deck-ink', S.loadout.color);
  $('#stage').classList.toggle('gilt', !!S.prestige);
  print.tip = S.match ? 'Midnight Match · Same deal for both players.' : S.loadout.desc;
}

// The fan loads its own faces. Decode the rest on admission, while the
// ticket is open. Leave data-saving browsers to fetch only cards they see.
let facesReady = false;
function warmFaces() {
  if (facesReady || Flow.mobileApple || navigator.connection?.saveData) return;
  facesReady = true;
  for (const name of ['sp-ward','sp-stack','sp-double', ...SUITS.map(s => 'house-' + s)]) {
    const image = new Image();
    image.fetchPriority = 'low';
    image.src = artURL(name + '.webp');
    image.decode?.().catch(() => {});
  }
  if (document.documentElement.classList.contains('portrait')) new Image().src = assetURL('art/board/desk.webp');
}

function showTable() {
  warmFaces();
  window.Engraving?.venue({ index:S.venue, boss:S.boss?.id, duel:S.duel, midnight:!!S.match });
  window.Rooms?.set(S.match ? 6 : S.duel ? 5 : S.venue, S.boss?.id);
  applyVenueLook(); show('play'); window.Cameos?.venue(); layoutRack(); layoutSleeve(); render(); Sound.intro();
}

async function startTable() {
  busy = true;
  if (!S.venue && !S.table && !S.duel && !S.match && !S.stats.express) Seat.start();
  S.round = { history: [], broken: false, charlie: false, ride: false, best: 0, busts: 0, coins: 0,
    hold: null, pocketUsed: false, signed: Campaign.state().signed.includes(S.loadout.id), feat: false };
  if (S.match) S.round.moves = '';
  window.Passages?.prepare();
  printDeck();
  S.boss = S.stats.express ? Express.rival() : S.table === 2 ? (S.venue < 6 ? (window.Hollows?.rival(S.venue) || BOSSES[S.venue]) : (S.nextBoss || pick(BOSSES))) : null;
  window.Croupiers?.prepare();
  window.Hollows?.omen();
  window.Nemeses?.prepare();
  S.nextBoss = null;
  S.target = tableTarget(S.venue, S.table, S.boss);
  S.rideLeft = S.loadout.id === 'highwire' ? 2 : 1; S.bet = null; S.bets = shuffle(Object.keys(BETS)).slice(0, 3);
  S.lucky = C('roulette') || absorbed('roulette') ? 1 + (Math.random() * 11 | 0) : 0;
  S.heat = Math.max(0, S.heat - 1);   // the House forgets a little at every new table
  S.take = 0; $('#take').dataset.v = 0; $('#take').textContent = '0';
  S.handsMax = handsFor(S.boss);
  S.handsLeft = S.handsMax; S.handNo = -1; S.hand = null;
  S.peeks = (C('heron') ? 2 : 0) + (S.loadout.id === 'glass' ? 2 : 0); S.peek = null;
  if (window.Hollows?.borrowed()) S.peeks += 2;
  window.Croupiers?.peeks();
  S.draw = S.match ? S.match.order.map(i => S.deck[i]).reverse() : shuffle(S.deck.slice()); S.discard = [];
  { // every table deals on a freshly numbered note; the venue's number is part of the serial
    const L = 'ABCDEFGHJKLMNPRSTUVWXYZ', r = n => Math.random() * n | 0;
    const sn = `${L[r(23)]}${String(S.venue + 1).padStart(2, '0')} ${String(r(1e6)).padStart(6, '0')} ${L[r(23)]}`;
    document.querySelectorAll('.nserial').forEach(e => { e.textContent = sn; });
  }
  // a new house prints its own money: the old note is taken off the desk and a fresh one slid on
  const swap = startTable.venue !== undefined && startTable.venue !== S.venue && S.screen !== 'title';
  startTable.venue = S.venue;
  if (swap) { $('#root').classList.add('swap'); Board.note(false); Sound.slide(); await sleep(560); }
  showTable();
  if (swap) { $('#root').classList.remove('swap'); Sound.pack(); }
  Board.layout({ field: posOf($('#field')) }, S.venue + S.table ? 650 : 0);
  if (S.match) return newHand();
  if (S.stats.express) return Express.deal();
  Seat.capture('ticket');
  return takeSeat();
}

async function takeSeat() {
  const d = S.loadout, clause = S.clause;
  const note = S.duel ? 'Your deck rules still apply. No clauses.' : d.secret ? 'Drowned Register · No signature' : !S.round.signed ? d.rival + ' · ' + d.feat : d.rival + ' signed';
  const terms = `<div class="deck-line"><b>${d.name}</b> · ${d.id === 'house' ? window.Passages?.triples() ? 'Hit to draw. Stand to bank. A third match busts.' : 'Hit to draw. Stand to bank. A pair busts.' : d.desc}
      <div class="paper-request">${note}${clause ? ` · ${clause.name} (+${clause.bonus} Scrip on a win)` : ''}</div>${window.Passages?.deckLine() || ''}</div>`;
  const seat = modal(tableCard(S.venue, S.table, S.boss, S.target, S.handsMax) + terms + betRow(), [['Take a seat', 1, 'primary']], 'table-card');
  if (S.round.bell) $('#modalPanel').classList.add('h-omen');
  wireBets();
  const sign = S.boss && !S.duel ? Gambits.offer($('#modalPanel')) : null;
  window.HighHouse?.ticket();
  window.Croupiers?.ticket();
  await seat;
  window.HouseEye?.seated();
  sign?.();
  placeBet();
  window.HighHouse?.prepare();
  if (S.lucky) await spinRoulette();
  await newHand();
}

async function newHand() {
  S.handNo++;
  await window.Croupiers?.beginHand();
  await window.HighHouse?.beginHand();
  if (bossIs('widow') || bossIs('clock')) await Nemeses.beginHand();
  const H = S.hand = { row: [], nums: [], specials: [], wards: [], all: [], specialCount: 0, brink: 0, twinUsed: false };
  if (S.handNo === 0 && C('spareward') && (!bossIs('moth') || S.round.frozen)) {
    const w = mkS('ward'); w.temp = true;
    H.row.push(w); H.wards.push(w); H.all.push(w);
    const src = Rack.get(C('spareward'));
    const b = cardBody(w, src ? src.x : 800, src ? src.y : 100, { faceUp: true, s: 0.6 });
    Row.set(w.id, b);
    if (bossIs('moth')) { H.wards.pop(); H.all.pop(); window.HighHouse.freeze(b,w); }
    else fireCharm('spareward', 'Insured', 'ward');
    layoutRow();
  }
  if (S.round.hold) {
    if (S.round.holdExtra && !S.round.returnAll) await window.Bonds?.choose();
    const cards = pocketed(), src = posC('#btnPocket');
    S.round.hold = null; S.round.holdExtra = null;
    delete S.round.holdThird; delete S.round.returnAll;
    H.fromPocket = true;
    for (const c of cards) {
      if (S.round.links?.includes(c.id)) {
        H.linked = true; c.linked = true;
        (H.linkedIds ||= []).push(c.id);
        Sound.ward(); toast('Pocket link · ' + c.rank + ' is Wild this hand');
      }
      H.row.push(c); H.nums.push(c); H.all.push(c);
      window.Past?.returned(H,c);
      const b = cardBody(c, src.cx, src.cy, { faceUp: true, s: 0.5 });
      b.draggable = true;
      Row.set(c.id, b); window.HouseEye?.land(b);
    }
    delete S.round.links;
    layoutRow(); Sound.pocketReturn(); checkHot();
  }
  if (bossIs('gale')) {
    render();
    busy = true;
    for (let i = 0; i < 2; i++) {
      await sleep(320); if (S.hand !== H) return;
      await drawCard(true); if (S.hand !== H) return;
    }
  }
  busy = false; render();
}

/* ---------------- the deal, the squeeze, the turn ---------------- */
async function drawCard(auto = false, pulled = null) {
  const H = S.hand;
  if (!S.draw.length) {
    if (!S.discard.length) { pulled?.destroy(); if (H.nums.length) return stand(false); return; }
    S.draw = reshuffle(); S.discard = [];
    Sound.shuffle(); toast('The discards go back into the shoe.'); render(); await sleep(650);
  }
  const p = shielded(H) ? 0 : readShoe().risk, pre = H.nums.length;
  const finalDraw = !auto && window.Seventh?.ready();
  const c = S.draw.pop(); S.peek = null;
  H.row.push(c);
  // Read both landmarks before inserting or turning the physical card.
  const m = shoeMouth(), anchor = posC('#rowAnchor');
  const b = pulled || cardBody(c, m.x, m.y, { r: -28, s: 0.8 });
  if (pulled) {
    // Keep the exact pose and velocity of the anonymous back on release.
    b.flipEl.querySelector('.c-front').outerHTML = faceHTML(c);
    // A pulled back is anonymous until release, including its folded corner.
    const print = document.createElement('div');
    print.innerHTML = backHTML(c);
    b.flapEl.replaceChildren(...print.querySelector('.flap').childNodes);
    b.card = c;
    b.tip = () => b.f > .5 ? cardTip(c) : null;
    b.hoverable = true;
    b.el.classList.remove('shoe-card');
    b.vx = clamp(b.vx * .45,-450,450);
    b.vy = clamp(b.vy * .45,-450,450);
  }
  b.k = 250; b.c = 21; b.liftT = 1; b.draggable = !finalDraw;
  Row.set(c.id, b);
  layoutRow(anchor);
  b.kick((b.tx - b.x) * 4.2, (b.ty - b.y) * 4.2 - 300, pulled ? -b.r * 6 : -520);
  render(); hint('');
  if (!pulled) { Sound.slide(); FX.dust(m.x, m.y, 4); }
  await pace(pulled ? 135 : 182, 108);
  b.liftT = 0;
  await pace(55, 26);
  // it lands: squash, thump, dust
  b.s -= 0.09; b.vs = 0; Sound.land(0.8 + p);
  FX.dust(b.x, b.y + CH * 0.44, 7); Cam.shake(0.05 + p * 0.1);
  b.k = 190; b.c = 19;
  if (finalDraw) {
    const peeled = await window.Seventh.peel(b, !pulled && hitHeld);
    b.draggable = true;
    return turnOver(b, c, p, pre, peeled);
  }
  const squeeze = !auto && !pulled && hitHeld;
  if (squeeze) await squeezeUp(b, c, p);
  else await anticipate(b, H.riding ? Math.max(.44, p) : p);
  return turnOver(b, c, p, pre, squeeze, !auto);
}

async function anticipate(b, p) {
  if (quickDeal) return;
  if (p < .2) return;
  // Reserve the long suspension for a genuinely dangerous draw.
  const dur = p >= .45 ? 240 + p * 450 : 40 + p * 430;
  b.liftT = 0.25 + p * 0.55; b.trem = 0.6 + p * 4;
  Tension.to(0.25 + p * 0.75, b.x, b.y); Cam.zoom(1 + 0.045 * p, b.x, b.y);
  const beats = p >= 0.45 ? 2 : 1;
  for (let i = 0; i < beats; i++) { Sound.heartbeat(p); await sleep(dur / beats); }
  b.trem = 0; b.liftT = 0.1;
}

async function squeezeUp(b, c, p) {
  b.liftT = 0.4; Cam.zoom(1.04, b.x, b.y); Sound.duck(true); Tension.to(0.3 + p * 0.6, b.x, b.y);
  hint('Let go to turn it over', true);
  let last = performance.now(), beat = 0, full = 0;
  while ((hitHeld && full < 0.9) && S.hand) {
    await nextFrame();
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    b.peel = Math.min(1, b.peel + dt * 0.62);
    if (b.peel >= 1) full += dt;
    b.trem = 0.4 + p * 2.6 + b.peel * 1.4;
    Tension.to(0.3 + p * 0.6 + b.peel * 0.2);
    beat -= dt; if (beat <= 0) { Sound.heartbeat(Math.max(0.3, p)); beat = 0.95 - p * 0.45; }
    if (Math.random() < dt * 4) Sound.creak();
  }
  b.trem = 0; b.liftT = 0.2; Sound.duck(false); hint('');
}

async function turnOver(b, c, p, pre, squeezed, manual = false) {
  const H = S.hand;
  const dur = squeezed ? 0.2 : 0.16 + p * 0.1;
  if (!squeezed) await windUp(b);
  Sound.flip(p > 0.3 || squeezed);
  await b.flipTo(1, dur);   // resolves the instant the face comes round
  b.peel = 0; Tension.to(0); Cam.zoom(1);
  window.HouseEye?.land(b);
  window.Seventh?.leave();
  if (c.kind === 'sp') {
    if (H.call && !H.beyond) settleCall(H, false);
    return revealSpecial(b, c);
  }
  if (C('seventhseal')) {
    S.stats.sealCount = (S.stats.sealCount || 0)+1;
    if (!(S.stats.sealCount % 7)) {
      H.seal = (H.seal || 0)+1;
      fireCharm('seventhseal','All charms again','xodds');
    }
  }
  if (H.beyond && H.nums.some(x=>x.rank===c.rank)) return bust(b,c);
  const danger = pairRanks(H.nums, S, true);
  if (!H.beyond && c.rank===11 && !isWild(c) && C('falseking') && danger.has(11) && !danger.has(1)) {
    c.masked=11; c.rank=1;
    b.flipEl.querySelector('.c-front').outerHTML=faceHTML(c);
    fireCharm('falseking','11 becomes 1','chips');
  }
  if (!H.beyond && makesPair(c, danger)) {
    if (H.call) Sound.called(false);
    if (H.longGuard) return savedPair(b, c, null, false);
    const w = H.wards.pop(), twin = !w && C('twin') && !H.twinUsed;
    if (w || twin) return savedPair(b, c, w, twin);
    const palm = S.sleeve.find(t => t.id === 'palm');
    if (palm && await askPalm(b)) { return await pullTrick(palm, b) ? palmed(b, c) : voidHand(); }
    return bust(b, c);
  }
  H.nums.push(c); H.all.push(c);
  window.Croupiers?.landed(c);
  impact(b, c, p, squeezed);
  await window.HighHouse?.landed();
  if (H.call && !H.beyond) settleCall(H, c.suit === H.call);
  if (pre >= 3 && (C('brinkman') || absorbed('brinkman'))) { H.brink++; setTimeout(() => fireCharm('brinkman', '+1 odds', 'odds'), 200); }
  checkHot();
  render();
  const seven = !H.beyond && new Set(H.nums.map(x => x.rank)).size >= charlieNeed();
  // The face and its value are now visible. Let the next decision overlap
  // the rebound, keeping the full pause for automatic and decisive draws.
  if (manual && !seven && !H.riding && !H.beyond && !squeezed) await pace(p >= .35 ? 165 : 94, 64);
  else await pace(squeezed || p >= .35 ? 260 : 139, 85);
  if (seven) return charlie();
}

// cock it back: the card rises and swells for a beat, so the slam has somewhere to fall from
async function windUp(b) {
  const P = PUNCH, s0 = b.ts;
  b.liftT = Math.max(b.liftT, 0.45 + 0.25 * P); b.ts = s0 * (1 + 0.07 * P);
  b.vr += (Math.random() < 0.5 ? -1 : 1) * 45 * P; b.sq = -0.05 * P;   // a little stretch as it lifts
  await pace(46 + 22 * P, 25);
  b.ts = s0;
}

// everything physical about a card face hitting the felt; impact() adds the scoring on top
function slamFX(b, suit, { big = false, esc = 0, p = 0, sq = false } = {}) {
  const P = PUNCH, fx = SUIT_FX[suit];
  Phys.freeze(((big ? 140 : 80) + esc * 40) * Math.min(1.6, P));
  Sound.slam(big, P);
  b.s = 1 + ((big ? 0.42 : 0.3) + esc * 0.1) * P; b.vs = 0;
  // slam it flat: from its full height to the felt in one frame, and the flip's arc can't lift it again
  // and finish the turn on this frame, so the hit-stop holds the whole face, not a card seen edge-on
  b.liftT = 0; b.lift = 0; b.flipLift = 0; if (b.fa) { b.fa.grounded = true; b.fa.t = b.fa.dur; b.f = b.fa.to; }
  b.sq = Math.min(0.34, (0.15 + esc * 0.06 + (big ? 0.05 : 0)) * P); b.vsq = 0;   // splat
  b.vr += (Math.random() < 0.5 ? -1 : 1) * (big ? 420 : 260) * P;
  b.flash();
  FX.flash(fx.ray, ((big ? 0.3 : 0.17) + esc * 0.08) * Math.min(1.5, P));
  FX.glow(b.x, b.y, { r: (big ? 300 : 200) * (1 + esc * 0.35) * (0.7 + 0.3 * P) });
  FX.rays(b.x, b.y, { color: fx.ray, life: (big ? 0.9 : 0.5) + esc * 0.3, len: (big ? 460 : 280) * (1 + esc * 0.7) * (0.6 + 0.4 * P) });
  FX.ring(b.x, b.y, { r1: (big ? 230 : 150) * (1 + esc * 0.5) * (0.7 + 0.3 * P) });
  FX.burst(b.x, b.y, { n: ((big ? 50 : 28) + esc * 26) * P, speed: (big ? 950 : 640) * (1 + esc * 0.25), colors: fx.burst });
  // felt dust kicked out from under the card, mostly sideways
  const fy = b.y + CH * 0.42, dust = { kind: 'dust', g: -20, drag: 4, life: 0.7, size: 13, colors: ['#d9d2c0'], spread: 0.35, jit: 10 };
  FX.dust(b.x, fy, Math.round(6 * P));
  FX.burst(b.x - CW * 0.4, fy, { ...dust, n: 5 * P, speed: 300 * P, angle: Math.PI });
  FX.burst(b.x + CW * 0.4, fy, { ...dust, n: 5 * P, speed: 300 * P, angle: 0 });
  Cam.shake((0.13 + p * 0.45 + (sq ? 0.15 : 0) + esc * 0.12) * Math.min(1.5, P));
  Cam.kick((b.x - V.W / 2) * 0.006 * P, ((big ? 13 : 9) + esc * 6) * P);
  Board.ripple(b.x, b.y, ((big ? 1 : 0.7) + esc * 0.4) * Math.min(1.4, P)); Eye.look(b.x, b.y, 1100);   // the whole table takes the slap
  Cam.punch((0.012 + esc * 0.008 + (big ? 0.01 : 0)) * P, b.x, b.y);
  // the cards already down hop off the felt, nearest hardest
  for (const nb of Row.values()) {
    if (nb === b || nb.mode !== 'spring' || !nb.alive) continue;
    const f = Math.max(0.3, 1 - Math.abs(nb.x - b.x) / 700) * P;
    nb.vy -= 420 * f; nb.vr += rand(-60, 60) * f; nb.sq = -0.06 * f; nb.vsq = 0;
  }
}

function impact(b, c, p, sq) {
  const H = S.hand, big = p >= 0.35 || sq;
  // each card in a hand lands harder than the last: card 1 is the baseline, card 6 on is full escalation
  const esc = Math.min(1, (H.nums.length - 1) / 5);
  slamFX(b, c.suit, { big, esc, p, sq });
  Sound.ladder(H.nums.length, big);
  if (p >= .5 && Sound.closeShave) Sound.closeShave();
  else if (big) Sound.closeCall();
  const val = (bossIs('toll') && c.rank <= 4 ? 0 : c.rank) + (S.loadout.id === 'torch' && c.suit === 'flame' ? 4 : 0);
  Pop.badge('+' + val, b.x, b.y - CH * 0.62, 'chips').style.scale = (1 + esc * 0.45).toFixed(2);
  const cb = posC('#chipsBox');
  FX.stream(b.x, b.y, cb.cx, cb.cy, { n: 6, color: '#ffc24a' }, () => bump($('#chipsBox')));
  if (p >= 0.35) setTimeout(() => Pop.badge('Close call', b.x, b.y + CH * 0.5, 'callout', { dur: 1300 }), 90);
}

async function revealSpecial(b, c) {
  if (window.HighHouse?.freeze(b, c)) return;
  const H = S.hand, dead = bossIs('moth') || (H.beyond && c.sp==='ward');
  H.all.push(c);
  if (dead) {
    b.el.classList.add('dead'); b.s = 1.1;
    Pop.badge('Cooled', b.x, b.y - CH * 0.62, 'bad'); toast(H.beyond ? 'No insurance beyond seven' : 'The Cooler kills special cards at this table.'); Sound.deny();
  } else {
    H.specialCount++;
    (c.sp === 'ward' ? H.wards : H.specials).push(c);
    if (b.fa) { b.fa.grounded = true; b.fa.t = b.fa.dur; b.f = b.fa.to; }
    // the hero moment: the room dims, the card rises into the light and turns its foil to you,
    // then does its trick in front of everyone
    const col = SP_FX[c.sp].col, a = posC('#rowAnchor'), hx = a.cx, hy = a.cy - 24;
    Phys.freeze(90 * Math.min(1.6, PUNCH));
    spot(hx, hy, true); b.el.classList.add('hero');
    b.z = 900; b.k = 230; b.c = 21; b.to(hx, hy, 0, 1.42); b.liftT = 1; b.vr += 360 * PUNCH; b.flash();
    Sound.special(c.sp); Sound.reveal(); FX.flash(col, 0.22 * Math.min(1.5, PUNCH));
    setTimeout(() => {
      FX.rays(hx, hy, { color: col, life: 1.1, len: 520, n: 22 }); FX.ring(hx, hy, { color: col, r1: 260 });
      FX.burst(hx, hy, { n: 40, speed: 760, colors: [col, '#fff', '#ffe9a8'] });
      Cam.punch(0.016 * PUNCH, hx, hy); Cam.shake(0.25); Board.ripple(hx, hy, 1); Eye.look(hx, hy, 1600);
      Pop.badge(SPECIAL[c.sp].name, hx, hy - CH * 0.86, 'sptitle', { dur: 1500, rise: 40 });
    }, 160);
    await pace(465, 260);
    await specialAct(b, c, hx, hy);
    b.el.classList.remove('hero'); spot(0, 0, false);
    b.liftT = 0; b.k = 190; b.c = 19; b.ts = 1; layoutRow();
    if (C('sparkwing')) setTimeout(() => fireCharm('sparkwing', '+0.5 odds', 'odds'), 180);
  }
  render(); checkHot(); await pace(235, 110);
}
// the lights go down on everything but one spot
function spot(x, y, on) {
  const el = $('#spot');
  if (on) { el.style.setProperty('--sx', x + 'px'); el.style.setProperty('--sy', y + 'px'); }
  $('#root').classList.toggle('spotlight', !!on);
}
// what each special does once it has the room's attention
async function specialAct(b, c, x, y) {
  const H = S.hand, below = y + CH * 0.84;
  if (c.sp === 'ward') {
    Sound.ward(); FX.ring(x, y, { color: '#9cc3ff', r0: 40, r1: 560 });
    for (const n of H.nums) { const nb = Row.get(n.id); if (nb) { nb.el.classList.add('insured'); FX.zap(x, y, nb.x, nb.y, { color: '#7fb2ff' }); } }
    Pop.badge('Insured against one pair', x, below, 'ward', { dur: 1300 });
    await pace(575, 275);
  } else if (c.sp === 'stack') {
    const cb = posC('#chipsBox');
    FX.chipRain(x, y, 18); Sound.chips(8);
    FX.stream(x, y, cb.cx, cb.cy, { n: c.val + 6, color: '#ffc24a', size: 6 }, () => { bump($('#chipsBox')); Sound.chips(4); render(); });
    Pop.badge(`+${c.val} chips`, x, below, 'chips', { dur: 1200 });
    await pace(575, 275);
  } else if (c.sp === 'double') {
    const ob = posC('#oddsBox');
    FX.zap(x, y, ob.cx, ob.cy, { color: '#ff7a6a', life: 0.8 });
    await sleep(200);
    Pop.stamp('×2', ob.cx, ob.cy, 'xstamp', { dur: 1300, rot: -10 });
    Sound.xmult(); Sound.stamp(); Cam.shake(0.45); Cam.kick(0, 10 * PUNCH); Phys.freeze(80); bump($('#oddsBox')); render();
    FX.ring(ob.cx, ob.cy, { color: '#ff6b5a', r0: 20, r1: 170 });
    await pace(520, 265);
  } else if (c.sp === 'tip') {
    const cp = posC('#cash');
    FX.stream(x, y, cp.cx, cp.cy, { n: 10, color: '#ffd060', size: 6 }, () => { bump($('#cash').parentElement); Sound.coin(3); });
    Pop.badge(`+$${c.val} when you stand`, x, below, 'cash', { dur: 1300 });
    await pace(550, 265);
  } else if (c.sp === 'coin') {
    const heads = tableRoll('coin' + c.id) < 0.5; c.flip = heads ? 2 : 0.5;
    await tossCoin(x, y - CH * 0.98, heads);
    const tg = b.el.querySelector('.sp-band span'); if (tg) tg.textContent = heads ? 'Heads ×2' : 'Tails ×½';
    Pop.stamp(heads ? 'Heads ×2' : 'Tails ×½', x, y, heads ? 'xstamp' : 'void', { dur: 1100 });
    if (heads) { Sound.xmult(); FX.burst(x, y, { n: 40, colors: ['#ffe08a', '#fff', '#f2b632'] }); Cam.shake(0.45); bump($('#oddsBox')); }
    else { Sound.deny(); Cam.shake(0.2); Eye.mood('smug', 1400); }
    render(); await pace(480, 250);
  } else if (c.sp === 'ride') {
    if (S.round.gambit === 'steady') {
      b.el.classList.add('dead');
      Pop.badge('No Rides · Steady hand', x, below, 'bad');
      return pace(500, 240);
    }
    S.rideLeft++;
    const rb = posC('#btnRide');
    FX.stream(x, y, rb.cx, rb.cy, { n: 12, color: '#ff9a5a', size: 6 }, () => {
      bump($('#btnRide')); $('#btnRide').classList.add('flare'); setTimeout(() => $('#btnRide').classList.remove('flare'), 900); Sound.closeCall(); render();
    });
    Pop.badge('One more Let It Ride', x, below, 'odds', { dur: 1300 });
    await pace(550, 265);
  }
}
// a coin spun up into the air; it lands showing heads or tails
function tossCoin(x, y, heads) {
  const el = document.createElement('div');
  el.className = 'tosscoin'; el.innerHTML = '<i class="h"></i><i class="t"></i>';
  el.style.left = x + 'px'; el.style.top = y + 'px';
  $('#pops').appendChild(el); Sound.toss();
  const end = (heads ? 6 : 6.5) * 360;
  return el.animate([
    { transform: 'translate(-50%,-50%) translateY(110px) scale(.35) rotateX(0deg)' },
    { transform: `translate(-50%,-50%) translateY(-110px) scale(1.15) rotateX(${end / 2}deg)`, offset: 0.5 },
    { transform: `translate(-50%,-50%) translateY(0) scale(1) rotateX(${end}deg)` },
  ], { duration: 950, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'forwards' }).finished.then(() => {
    Sound.land(0.6); Cam.kick(0, 5);
    setTimeout(() => el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.3)' }], { duration: 380, fill: 'forwards' }).onfinish = () => el.remove(), 420);
  });
}

// the moment a hand would beat the house: Stand catches fire, once per hand
function checkHot() {
  const H = S.hand; if (!H || S.match || H.hot || !H.nums.length || scoreHidden() || !canBankWin()) return;   // the smoke hides it
  if (H.riding || new Set(H.nums.map(c => c.rank)).size >= charlieNeed()) return;
  if (scoreHand(H).total < S.target - S.take) return;
  H.hot = true;
  setTimeout(() => {
    if (S.hand !== H || !H.hot || H.riding || new Set(H.nums.map(c => c.rank)).size >= charlieNeed()) return;
    const st = $('#btnStand'), sb = posC('#btnStand'), pb = posC('#payoutBox');
    st.classList.add('ignite');
    Pop.badge('Stand to win', sb.cx, sb.cy - 92, 'callout', { dur: 1600 });
    FX.burst(sb.cx, sb.cy - 40, { n: 36, speed: 720, colors: ['#f2b632', '#d2342a', '#fff3c4'] });
    FX.burst(pb.cx, pb.cy, { n: 18, speed: 420, colors: ['#f2b632', '#d2342a'] });
    bump($('#payoutBox')); Cam.kick(0, 6); Sound.ignite(); Eye.mood('shock', 1300);
  }, 300);
}

async function savedPair(b, c, w, twin) {
  const H = S.hand; H.saved = (H.saved || 0) + 1;
  const long = !w && !twin;
  if (long) H.longGuard = false;
  if (w && !H.wards.length) for (const x of Row.values()) x.el.classList.remove('insured');
  const wb = w ? Row.get(w.id) : null;
  if (b.fa) { b.fa.grounded = true; b.fa.t = b.fa.dur; b.f = b.fa.to; }
  Phys.freeze(170); b.s = 1.25; b.trem = 2.5;
  if (wb) { wb.el.classList.add('spent'); wb.pop(0.3); FX.ring(wb.x, wb.y, { color: '#9cc3ff', r1: 200 }); FX.zap(wb.x, wb.y, b.x, b.y, { color: '#7fb2ff' }); }
  else if (twin) { H.twinUsed = true; fireCharm('twin', 'Forgiven', 'ward'); }
  else { bump($('#btnRide')); FX.ring(b.x, b.y, {color:'#9de0bb', r1:212}); }
  window.Cameos?.react('saved');
  Sound.ward(); Cam.shake(0.35);
  Pop.stamp(long ? 'Guard used' : w ? 'Insured' : 'Forgiven', b.x, b.y, 'void', { dur: 1100 });
  S.discard.push(c);
  await pace(730, 380);
  b.trem = 0;
  H.row = H.row.filter(x => x !== c); Row.delete(c.id);
  const t = posC('#tray');
  b.flipTo(0, 0.2); b.fly(t.cx, t.cy, 30, 0.4);
  layoutRow(); render(); await sleep(260);
}

async function bust(b, c) {
  const H = S.hand;
  if (C('resurrection') && !S.round.resurrected && !H.beyond) {
    S.round.resurrected = true;
    H.resurrected = true;
    H.ride = false;
    H.row = H.row.filter(card=>card!==c).reverse();
    H.nums.reverse(); H.all.reverse();
    S.discard.push(c); Row.delete(c.id); b.fall();
    layoutRow();
    fireCharm('resurrection','Reborn','cash');
    toast('The Resurrection · Bank the hand in reverse');
    Sound.ward();
    await pace(900,380);
    return stand(false);
  }
  window.Seventh?.bust(H);
  S.round.broken = true;
  const rode = H.riding;
  H.ride = false;
  const pre = scoreHand(H, false, S, true);
  const recovered = C('afterglow') && !H.beyond ? Math.floor(pre.total / 2) : 0;
  window.Past?.bust(H,c,pre.total - recovered);
  S.stats.busts++; S.hand = null; Sound.duck(false); Sound.setRisk(0);
  $('#btnHit').disabled = $('#btnStand').disabled = true;
  const matches = H.nums.filter(x => x.rank === c.rank).map(x => Row.get(x.id)).filter(Boolean);
  // finish the turn on this frame, so the hit-stop holds the pair face-up, not a card seen edge-on
  if (b.fa) { b.fa.grounded = true; b.fa.t = b.fa.dur; b.f = b.fa.to; }
  Phys.freeze(440);
  $('#root').classList.add('busting');
  b.s = 1.45; b.el.classList.add('danger'); b.trem = 1.5;
  matches.forEach(m => { m.el.classList.add('danger'); m.pop(0.28, 6); m.trem = 3; FX.zap(b.x, b.y, m.x, m.y, { life: 1 }); });
  window.Cameos?.react('bust');
  window.Salon?.pulse([15, 40, 36]); Sound.bust(); Cam.shake(1); Board.bust(); Board.ripple(b.x, b.y, 1.7); Eye.mood('smug', 2800);
  FX.burst(b.x, b.y, { n: 46, speed: 950, colors: ['#ff3b3b', '#ffb3a1', '#ffffff'] });
  FX.glow(b.x, b.y, { color: '255,60,50', r: 360, life: 0.8 });
  await pace(470, 275);
  const a = posC('#rowAnchor');
  if (!window.Triumph?.play('bust', {rank:c.rank,quick:quickDeal})) stampNote('void', 1100);
  Sound.stamp(); Cam.shake(0.75); Phys.freeze(90);
  FX.burst(a.cx, a.cy, { kind: 'ink', n: 26, speed: 700, g: 1200, size: 7, life: 0.8, colors: ['#9d1220', '#c01a2a'] });
  await pace(510, 300);
  for (const body of Row.values()) body.fall();
  Row.clear(); Sound.tumble();
  window.Seventh?.leave();
  const got = recovered;
  let k;
  if (got) fireCharm('afterglow', `+${got}`, 'chips');
  if (C('ash')) { S.cash += 3; window.Notes?.earn(3); fireCharm('ash', '+$3', 'cash'); Sound.coin(3); }
  if ((k = C('bellows'))) { k.n = Math.round((k.n + 0.15) * 100) / 100; fireCharm('bellows', '+0.15 for good', 'odds'); }
  if (!S.match && !S.duel) window.Orchestra?.settle(S, H, 'bust', pre);
  window.Mastery?.settle(S, H, pre, true);
  settleCurios(H,'bust',pre);
  if (!window.Mastery && (k = C('hotstreak')) && k.n) { k.n = 0; fireCharm('hotstreak', 'Put out', 'bad'); }
  if ((k = C('martingale'))) { k.n++; fireCharm('martingale', `×${2 ** Math.min(3, k.n)} on your next stand`, 'xodds'); }
  if (H.nums.length === 1) betEvent('snake');
  S.take = bankTotal(S.take,got);
  recordHand(H, { points:got, bust:true, ride:!!rode, pair:c.rank, call:H.call });
  S.discard.push(...H.row.filter(x => !x.temp));
  S.round.busts++;
  window.Bonds?.bust(c);
  const penalty = S.loadout.id === 'highwire' && S.round.busts === 1;
  if (penalty && S.handsLeft > 1) toast('High Wire · The first bust costs an extra hand');
  S.handsLeft = Math.max(0, S.handsLeft - (bossIs('dark') && !S.round.showdown ? 2 : 1) - Number(penalty));
  render();
  await pace(630, 415);
  $('#root').classList.remove('busting');
  return afterHand();
}

async function charlie() {
  if (window.Beyond && !await Beyond.offer()) return;
  window.Seventh?.gold();
  const H = S.hand; S.stats.charlies++; betEvent('charlie');
  Board.uv(true, 260); $('#root').classList.add('uv'); Eye.mood('shock', 3000);
  setTimeout(() => { Board.uv(false, 900); $('#root').classList.remove('uv'); }, 4200);
  $('#btnHit').disabled = $('#btnStand').disabled = true;
  Sound.jackpot();
  let i = 0;
  for (const c of H.nums) {
    const b = Row.get(c.id);
    if (b) { b.el.classList.add('golden'); b.pop(0.3, 8); FX.burst(b.x, b.y, { n: 14, colors: ['#ffe9a8', '#ffd060'] }); FX.ring(b.x, b.y, { r1: 120 }); }
    Sound.ladder(++i + 3, true);
    await sleep(85);
  }
  window.Cameos?.react('charlie');
  const odds = C('sevensong') ? 4 : 2;
  Cam.shake(0.55);
  if (!window.Triumph?.play('charlie', {ranks:H.nums.map(c=>c.rank), odds, quick:quickDeal,title:window.Beyond?.title(H),detail:window.Beyond?.detail(H,odds)})) {
    FX.coins(70);
    Pop.banner(charlieNeed() === 6 ? 'Six-card Charlie' : 'Seven-card Charlie', `+15 chips and ×${odds} odds`, 'gold', 1800);
  }
  await sleep(1300);
  return stand(true);
}

/* ---------------- standing: count it out loud ---------------- */
function settleCurios(hand, kind, result) {
  if (S.match || S.duel) return;
  window.Foundry?.settle(S,hand,kind,result);
  const broken = window.Myths?.settle(S,hand,kind,result);
  if (!broken?.length) return;
  for (const k of broken) { Rack.get(k)?.fall(); Rack.delete(k); }
  layoutRack();
}
async function stand(isCharlie) {
  const H = S.hand;
  if ((C('luckycoin') && H.stake!=='luckycoin') || (absorbed('luckycoin') && H.stake!=='blackhole')) H.coin = tableRoll('lucky' + S.handNo) < 0.5 ? 2 : 1;
  const r = scoreHand(H, isCharlie);
  window.Press?.bank(H, isCharlie);
  const mintCash = bankWitness(H);
  // Only a bank earns a link. If Magician saved two, test both against
  // the final number now and make just the one chosen next hand Wild.
  if (S.round.hold && !S.duel && !S.match) {
    const pocket = pocketed();
    S.round.links = pocket.filter(c => neighbors(H,c)).map(c => c.id);
  }
  window.Past?.bank(H);
  if (H.ride) S.round.ride = true;
  if (isCharlie) S.round.charlie = true;
  S.round.best = Math.max(S.round.best, r.total);
  S.hand = null; scoring = true;
  $('#btnPocket').hidden = true;
  $('#table').removeAttribute('data-pocket');
  window.Playcraft?.refresh(null);
  $('#btnHit').disabled = $('#btnStand').disabled = true;
  Sound.setRisk(0); Tension.to(0); hint('');
  let chips = 0, add = 0, mult = 1;
  setBox('#chips', 0, true); setBox('#odds', '1', true);
  txt('#payoutCap', 'This hand pays'); txt('#payout', '…');
  $('#payoutBox').classList.remove('hot');
  window.Salon?.openRegister();
  Flow.startCount();
  const fanfare = globalThis.Fanfare?.begin(S,quickDeal);
  await Flow.wait(quickDeal ? 55 : 110);
  const anchor = posC('#rowAnchor');
  let i = 0, nextBeat = performance.now();
  for (const st of r.steps) {
    // r is the settled score, including any coin outcome. Skipping the
    // remaining beats cannot skip any actual scoring or cash effects.
    if (Flow.rushing) break;
    const oddsBox = st.type === 'xodds' && !st.flip ? posC('#oddsBox') : null;
    const cardB = st.card ? Row.get(st.card.id) : null;
    const charmB = st.charm ? Rack.get(C(st.charm)) : null;
    if (st.flip) {   // the lucky coin goes up off its charm
      const fx = anchor.cx, fy = anchor.cy - 48;
      if (charmB) { charmB.pop(0.22, 10); charmB.flash('fire'); }
      await tossCoin(fx, fy, st.val > 1);
      mult *= st.val; setBox('#odds', fmt((1 + add) * mult));
      Pop.badge(st.val > 1 ? 'Heads ×2' : 'Tails', fx, fy + 40, st.val > 1 ? 'xodds' : 'bad', { rise: 70 });
      if (st.val > 1) { if (!fanfare) Sound.xmult(); Cam.shake(0.3); Phys.freeze(70); } else Sound.deny();
      window.Salon?.strike(st, chips, (1 + add) * mult, null, charmB);
      fanfare?.strike(st,chips,(1+add)*mult);
      i++; await Flow.wait(300); nextBeat = performance.now(); continue;
    }
    if (st.type === 'chips') chips += st.val; else if (st.type === 'odds') add += st.val; else mult *= st.val;
    const label = st.bonus === 'ride' ? `${H.call ? SUIT_NAME[H.call] : 'Let it ride'} ×${st.val}` : st.type === 'chips' ? `+${st.val}` : st.type === 'odds' ? `+${fmt(st.val)} odds` : `${st.from ? st.from + ' ' : ''}×${fmt(st.val)}`;
    const kind = st.type === 'chips' ? 'chips' : st.type === 'odds' ? 'odds' : 'xodds';
    if (cardB) { cardB.pop(st.type === 'xodds' ? 0.32 : 0.18, 7); Pop.badge(label, cardB.x, cardB.y - CH * 0.64, kind); }
    if (charmB) { charmB.pop(0.22, 10); charmB.flash('fire'); if (!cardB) Pop.badge(label, charmB.x, charmB.y + (charmB.y > V.H - 155 ? -50 : 80), kind, { rise: 70 }); }
    if (!cardB && !charmB) {
      const source = st.from && st.type !== 'xodds' ? st.from + ' ' : '';
      Pop.badge(source + label, anchor.cx, anchor.cy - 150, kind);
    }
    setBox('#chips', chips); setBox('#odds', fmt((1 + add) * mult));
    window.Salon?.strike(st, chips, (1 + add) * mult, cardB, charmB);
    fanfare?.strike(st,chips,(1+add)*mult);
    if (st.type === 'xodds') { if (!fanfare) Sound.xmult(); Cam.shake(0.3); Phys.freeze(70); FX.ring(oddsBox.cx, oddsBox.cy, { color: '#ff6b5a', r0: 20, r1: 110 }); }
    else if (!fanfare) Sound.tick(i, st.type);
    i++;
    const interval = fanfare ? fanfare.delay() : st.type === 'xodds' ? 235 : Math.max(75, 172 - i*10);
    // Long retrigger chains should build momentum, with each award still
    // visible. The reel holds the full ledger at the end of the table.
    const beat = Math.min(interval, 3200 / Math.max(1,r.steps.length));
    // Count against a clock so painting a long combo doesn't add its
    // entire cost to every beat. Rebase after a stall to avoid a burst.
    const now = performance.now();
    nextBeat = Math.max(nextBeat + beat, now + Math.min(16, beat / 2));
    await Flow.wait(nextBeat - now);
  }
  if (Flow.rushing) {
    setBox('#chips',r.chips,true);
    setBox('#odds',fmt(r.odds),true);
  }
  await Flow.wait(quickDeal ? 60 : 120);
  const total = r.total, remaining = S.target - S.take, hot = total >= remaining && (window.HighHouse?.canFinish(S) ?? true);
  window.Salon?.payout(total,hot); fanfare?.pay(total); bump($('#payoutBox'));
  $('#payoutBox').classList.toggle('hot', hot);
  Sound.register(Math.min(1, total / S.target));
  Cam.shake(hot ? 0.55 : 0.22); Phys.freeze(hot ? 120 : 40);
  if (!isCharlie) window.Cameos?.react('stand');
  if (!window.Triumph?.play('pay', {total, hot, jackpot:total >= S.target*2, quick:quickDeal || Flow.rushing})) {
    Pop.badge(total.toLocaleString(), anchor.cx, anchor.cy - 20, hot ? 'total hot' : 'total', { dur: 1300, rise: 70 });
    FX.rays(anchor.cx, anchor.cy - 20, { color: hot ? '#ffb030' : '#ffe7a3', len: hot ? 560 : 380, life: 0.9, n: 18 });
    if (hot) FX.chipRain(anchor.cx, anchor.cy, 30);
  }
  await Flow.wait(quickDeal ? 240 : 430);
  const fast = Flow.rushing;
  const tk = posC('#take');
  FX.stream(anchor.cx, anchor.cy - 20, tk.cx, tk.cy, { n: 10, color: hot ? '#ffb030' : '#ffd060', size: 6 }, () => { bump($('#take').parentElement); Sound.chips(5); });
  S.take = bankTotal(S.take,total);
  window.HouseEye?.paid(total, isCharlie);
  window.Notes?.hand(H, r, isCharlie);
  recordHand(H, { points:total, ride:!!H.ride, bust:false, call:H.call, charlie:isCharlie }, r);
  let countTimer;
  if (fast) countTo($('#take'), S.take, 140);
  else countTimer = setTimeout(() => countTo($('#take'), S.take, quickDeal ? 305 : 590), quickDeal ? 190 : 270);
  const cash = mintCash + H.nums.filter(c => c.enh === 'gold').length * 2 + H.specials.filter(s => s.sp === 'tip').reduce((a, s) => a + s.val, 0);
  if (isCharlie) window.Bonds?.reward();
  if (cash) {
    S.cash += cash; window.Notes?.earn(cash);
    setTimeout(() => { Sound.coin(cash); const cp = posC('#cash'); Pop.badge(`+$${cash}`, cp.cx, cp.y - 10, 'cash'); }, 500);
  }
  const k = C('kindling'); if (k && H.nums.length >= 5) { k.n += 3; setTimeout(() => fireCharm('kindling', '+3 for good', 'chips'), 300); }
  let q;
  if (!S.match && !S.duel) window.Orchestra?.settle(S, H, isCharlie ? 'charlie' : 'stand', r);
  window.Mastery?.settle(S, H, r, false);
  settleCurios(H,isCharlie ? 'charlie' : 'stand',r);
  if (!window.Mastery && (q = C('hotstreak')) && q.n < 10) {
    q.n++;
    const text = q.n === 10 ? 'Maximum · +3 odds' : '+0.3 odds';
    setTimeout(() => fireCharm('hotstreak', text, 'odds'), 360);
  }
  if ((q = C('martingale')) && q.n) q.n = 0;
  if (H.nums.length >= 5) betEvent('five');
  { const n = {}; H.nums.forEach(c => { n[c.suit] = (n[c.suit] || 0) + 1; }); if (Object.values(n).some(x => x >= 3)) betEvent('suited'); }
  if (total >= S.target) betEvent('whole');
  S.stats.best = Math.max(S.stats.best, total); S.stats.hands++;
  S.handsLeft--;
  S.discard.push(...H.row.filter(x => !x.temp));
  // sweep the felt into the discard tray
  const t = posC('#tray'), sweep = [...Row.values()];
  sweep.forEach((b, j) => setTimeout(() => {
    if (!b.alive) return;
    b.flipTo(0, fast ? .105 : .18); b.fly(t.cx + rand(-10, 10), t.cy, rand(-25, 25), 0.42, 'destroy', fast ? 230 : 560);
    if ((fast && !j) || (!fast && j % 2 === 0)) Sound.slide();
  }, fast ? j * 8 : quickDeal ? 70 + j * 22 : 230 + j * 47));
  Row.clear();
  if (fast) await sleep(290);
  else {
    await Flow.wait(quickDeal ? 540 : 890);
    clearTimeout(countTimer);
  }
  // Collect can land after the bank. A delayed frame can also put the
  // staggered fly timers behind the next deal. Retire these exact bodies
  // before input opens again, even if their individual timers are late.
  if (Flow.rushing) {
    for (const b of sweep) b.destroy();
    $('#take').dataset.v = S.take;
  }
  Flow.endCount();
  scoring = false;
  return afterHand();
}

async function afterHand() {
  for (const b of Row.values()) b.destroy(); Row.clear();
  render();
  if (S.match) return S.handsLeft > 0 ? newHand() : finishMatch();
  if ((window.HighHouse?.cleared() ?? true) && S.take >= S.target) return winTable();
  if (S.handsLeft <= 0 && await window.Nemeses?.lastChance()) return newHand();
  if (S.handsLeft <= 0 && await window.HighHouse?.escape()) return newHand();
  if (S.handsLeft <= 0) return loseRun();
  return newHand();
}

/* ---------------- input ---------------- */
// Reserve the last number, never a special. It stays out of the shoe and
// discard tray until the next hand, even when this hand busts.
function pocketed() {
  const r=S.round;
  return [r.hold,...[r.holdExtra,r.holdThird].filter(Boolean).map(id=>S.deck.find(c=>c.id===id))].filter(Boolean);
}
function canPocket() {
  return S.screen === 'play' && S.hand?.nums.length >= 2 && S.handsLeft > 1
    && (!S.round.pocketUsed || (C('bottomless') && (S.round.pockets || 0)<3) || window.Bonds?.extraPocket()) && !S.hand.riding && !S.hand.long;
}
function actPocket() {
  if (busy || overlayOpen() || !canPocket()) return;
  if (S.match) S.round.moves += 'B';
  if (S.rehearsal) Crossroads.mark('Pocket');
  const H = S.hand, c = H.nums.pop(), b = Row.get(c.id), dest = posC('#btnPocket');
  if (S.round.pocketUsed) S.round.extraUsed = true;
  S.round.pockets = (S.round.pockets || 0) + 1;
  if (S.round.holdExtra) S.round.holdThird = c.id;
  else if (S.round.hold) S.round.holdExtra = c.id;
  else S.round.hold = c;
  if (C('bottomless')) S.round.returnAll = true;
  // A saved False King returns next hand as its printed 11.
  if (c.masked) { c.rank = c.masked; delete c.masked; }
  window.Past?.pocket(H,c);
  S.round.pocketUsed = true;
  H.row = H.row.filter(x => x !== c);
  H.all = H.all.filter(x => x !== c);
  H.hot = false;
  Row.delete(c.id);
  b.hoverable = b.draggable = false;
  window.HouseEye?.pocket(b);
  b.fly(dest.cx, dest.cy, -12, 0.16, 'destroy', 400);
  window.Salon?.pulse(12); Sound.pocket(); layoutRow(); render(); checkHot();
}
async function actHit(pulled = null) {
  if (busy || !S || S.screen !== 'play' || !S.hand || overlayOpen()) return;
  if (S.match) S.round.moves += 'H';
  window.Crossroads?.mark('Hit'); window.Salon?.pulse(9);
  busy = true; const H = S.hand;
  await drawCard(false, pulled);
  if (S.hand === H) { busy = false; render(); }
}
async function actStand() {
  if (busy || !S || S.screen !== 'play' || !S.hand || !S.hand.nums.length || longLocked() || overlayOpen()) return;
  if (S.match) S.round.moves += 'S';
  window.Crossroads?.mark('Stand'); window.Salon?.pulse(16);
  busy = true; await stand(false);
}
// Let It Ride: one more card, then the hand stands; if the card lands, the hand pays double
function settleCall(H, landed) {
  H.ride = landed;
  if (landed) S.stats.hits++;
  Sound.called(landed);
  const a = posC('#rowAnchor');
  if (landed) {
    FX.coins(18);
    FX.ring(a.cx, a.cy, { r1: 340 });
  }
  Pop.badge(landed ? SUIT_NAME[H.call] + ' ×' + rideMultiplier(true, C('bell'), H.knownCall) : 'Miss · no Ride bonus',
    a.cx, a.cy + 132, landed ? 'xodds' : 'callout', { dur: 1700 });
}
async function actRide(call = null) {
  if (busy || overlayOpen() || !rideReady() || (call !== null && !SUITS.includes(call))) return;
  if (S.match) S.round.moves += call ? SUITS.indexOf(call) + 1 : 'R';
  window.Crossroads?.mark(call ? 'Call ' + SUIT_NAME[call] : 'Ride');
  const H = S.hand; busy = true;
  window.Salon?.pulse([10, 28, 12]);
  S.rideLeft--;
  // A call only earns the Ride multiplier when a matching number survives.
  H.knownCall = !!call && !!(S.peek || globalThis.Croupiers?.known(S));  // Freeze before the card leaves the shoe.
  H.call = call;
  H.riding = true;
  window.Cameos?.react('ride');
  H.ride = !call;
  if (call) { S.stats.calls++; Sound.call(call); }
  const rb = posC('#btnRide'), a = posC('#rowAnchor');
  bump($('#btnRide')); if (!call) Sound.ride(); Eye.mood('shock', 1400); Cam.punch(0.012 * PUNCH, a.cx, a.cy);
  FX.stream(rb.cx, rb.cy, a.cx, a.cy, { n: 10, color: '#ff6b5a', size: 6 });
  Pop.badge(call ? 'Called ' + SUIT_NAME[call] : 'Let it ride', a.cx, a.cy - 150, 'callout', { dur: 1200 });
  render(); await pace(355, 190);
  const saved = H.saved || 0;
  await drawCard();
  if (S.hand !== H) return;          // it bust, or a Charlie stood it up
  if ((H.saved || 0) > saved) {      // a saved pair is a push: the hand stands at even money
    H.ride = false;
    Pop.stamp('Push', a.cx, a.cy, 'void', { dur: 1100 }); toast('Saved pair. You bank the hand without the Ride bonus.');
    await sleep(700);
  }
  await stand(false);
}
// pulling a trick: it slides out of your sleeve, the House's eye swings over, and with heat on it may see
async function pullTrick(t, at) {
  const d = TRICKS[t.id], b = Cuff.get(t), risk = S.heat / 6;
  S.sleeve = S.sleeve.filter(x => x !== t); Cuff.delete(t);
  const x = at ? at.x : b ? b.x : V.W / 2, y = at ? at.y : b ? b.y : V.H / 2;
  if (b) {
    b.el.querySelector('.cuff-key')?.remove();
    b.hoverable = false; b.onClick = null; b.z = 960; b.to(b.x - 30, b.y - 90, -10, 1.2); b.flash();
  }
  Sound.sneak(); layoutSleeve();
  if (risk > 0) {   // a held breath while it decides
    Eye.look(x, y, 1400); Eye.mood('shock', 900); Sound.heartbeat(0.8);
    $('#gauge').classList.add('watching'); await sleep(850); $('#gauge').classList.remove('watching');
  } else await sleep(260);
  const caught = tableRoll('heat') < risk;
  if (b) { b.flipTo(0, 0.18); b.fly(x, y, 0, 0.2, 'destroy', 420); }
  if (caught) {
    S.heat = 0; render();
    Sound.caught(); Eye.mood('smug', 2600); Cam.shake(0.9); Board.bust(); Phys.freeze(160);
    if (!window.Triumph?.play('caught', {quick:quickDeal})) Pop.banner('Caught', 'The House voids this hand', 'red', 1700);
    await sleep(1300);
    return false;
  }
  S.heat = Math.min(HEAT_MAX, S.heat + d.heat);
  render(); bump($('#heat'));
  const hp = posC('#heat'); Pop.badge(`Heat +${d.heat}`, hp.cx, hp.cy + 40, 'bad', { rise: 60 });
  return true;
}
// caught cheating: the hand is torn up, like a bust without the consolations
async function voidHand() {
  S.round.broken = true;
  window.Mastery?.voidHand(S);
  recordHand(S.hand, { points:0, bust:true, void:true, ride:false });
  const H = S.hand; S.hand = null; Sound.duck(false); Sound.setRisk(0);
  $('#btnHit').disabled = $('#btnStand').disabled = true;
  stampNote('void', 1100); Sound.stamp(); await sleep(500);
  for (const body of Row.values()) body.fall();
  Row.clear(); Sound.tumble();
  S.discard.push(...H.row.filter(x => !x.temp));
  S.handsLeft = Math.max(0, S.handsLeft - 1);
  render(); await sleep(800);
  return afterHand();
}
async function useTrick(t) {
  if (busy || scoring || overlayOpen() || $('#root').inert || $('dialog[open]') || !S?.sleeve.includes(t)) return;
  if (t.id === 'palm') return toast('Palm comes out by itself, the moment a pair would bust you.');
  if (!S || S.screen !== 'play' || !S.hand) return toast('Tricks work at the table, during a hand.');
  if (t.id === 'shiner' && S.peek) return toast('You already know the top card.');
  if (!S.draw.length && !S.discard.length) return toast('The shoe is empty.');
  window.Crossroads?.mark(TRICKS[t.id].name);
  busy = true; const H = S.hand;
  if (!(await pullTrick(t))) return voidHand();
  if (t.id === 'shiner') { refill(); S.peek = S.draw[S.draw.length - 1]; const p = posC('#shoe'); FX.ring(p.cx, p.cy, { color: '#ffe08a' }); Sound.ward(); }
  else if (t.id === 'second') await burnTop();
  else if (t.id === 'colddeck') await coldDeck();
  if (S.hand === H) { busy = false; render(); }
}
// an empty shoe takes the discards back, shuffled
function refill() {
  if (S.draw.length || !S.discard.length) return;
  S.draw = reshuffle(); S.discard = []; Sound.shuffle(); toast('The discards go back into the shoe.'); render();
}
// Second Deal: the top card goes straight to the discards, turned up so you see what you dodged
async function burnTop() {
  refill(); if (!S.draw.length) return;
  const c = S.draw.pop(); S.peek = null; S.discard.push(c);
  const m = shoeMouth(), t = posC('#tray');
  const b = cardBody(c, m.x, m.y, { r: -24, s: 0.8 }); b.hoverable = false; b.z = 900;
  b.to(m.x - 200, m.y + 40, -6, 1); Sound.slide();
  await sleep(260); await b.flipTo(1, 0.2); Sound.flip(false); b.pop(0.14, 4);
  Pop.badge('Dealt to the discards', b.x, b.y - CH * 0.62, 'bad', { dur: 1200 });
  await sleep(750);
  b.fly(t.cx, t.cy, 18, 0.42, 'destroy', 560); Sound.slide(); render(); await sleep(300);
}
// Cold Deck: the next three cards, face up; the one you pick goes on top, and you know it's coming
async function coldDeck() {
  refill(); const n = Math.min(3, S.draw.length); if (!n) return;
  const top = S.draw.slice(-n).reverse(), m = shoeMouth(), a = posC('#rowAnchor');
  spot(a.cx, a.cy, true);
  const bs = top.map((c, i) => {
    const b = cardBody(c, m.x, m.y, { r: -20, s: 0.8 }); b.z = 950 + i; b.hoverable = false;
    setTimeout(() => { b.to(a.cx + (i - (n - 1) / 2) * 200, a.cy - 10, (i - (n - 1) / 2) * 4, 1.08); Sound.slide(); }, i * 90);
    return b;
  });
  await sleep(420 + n * 90);
  await Promise.all(bs.map((b, i) => sleep(i * 70).then(() => b.flipTo(1, 0.2))));
  const pickI = await chooseColdCard(bs);
  Sound.click();
  const chosen = top[pickI], rest = top.filter((_, i) => i !== pickI);
  S.draw.splice(S.draw.length - n, n);
  for (let i = rest.length - 1; i >= 0; i--) S.draw.push(rest[i]);
  S.draw.push(chosen); S.peek = chosen;
  bs.forEach((b, i) => { b.hoverable = false; b.onClick = null; if (i === pickI) { b.pop(0.25, 6); b.flash(); } });
  await sleep(480);
  const sh = posC('#shoe');
  bs.forEach((b, i) => setTimeout(() => { b.flipTo(0, 0.18); b.fly(sh.cx, sh.cy, -20, 0.5, 'destroy', 520); Sound.slide(); }, (i === pickI ? n : i) * 110));
  spot(0, 0, false);
  await sleep(560 + n * 110); render();
}
// Keep the spring bodies live, with a native button riding on each card.
function chooseColdCard(bs) {
  const stage = $('#stage'), origin = document.activeElement;
  const tray = document.createElement('div'), n = bs.length;
  tray.id = 'coldPick';
  tray.setAttribute('role', 'dialog');
  tray.setAttribute('aria-modal', 'true');
  tray.setAttribute('aria-labelledby', 'coldHead');
  tray.setAttribute('aria-describedby', 'coldHint');
  tray.innerHTML = `<h2 id="coldHead"><small>Cold Deck</small>Pick your next card</h2>
    <p id="coldHint">${n > 1 ? 'Press 1–' + n + ' or tap a card' : 'Press 1 or tap the card'} · Esc keeps the top card</p>
    <p id="coldReadout" aria-hidden="true"></p>`;
  const readout = tray.querySelector('#coldReadout');
  tray.onpointerdown = e => e.stopPropagation();
  stage.append(tray);
  $('#tip').classList.add('cold-picking');
  $('#shelf').inert = $('#table').inert = true;
  $('#tip').classList.remove('on');
  const layout = () => {
    const a = posC('#rowAnchor');
    spot(a.cx, a.cy, true);
    tray.style.setProperty('--cx', a.cx + 'px');
    tray.style.setProperty('--cy', a.cy + 'px');
    bs.forEach((b, i) => {
      const offset = i - (n - 1) / 2;
      b.to(a.cx + offset * 200, a.cy - 10, offset * 4, 1.08);
    });
  };
  layout();
  addEventListener('resize', layout);
  return new Promise(resolve => {
    const buttons = bs.map((b, i) => {
      const c = b.card, button = document.createElement('button');
      const name = c.kind === 'num' ? (c.enh ? ENH[c.enh].name + ' ' : '') + cardName(c)
        : SPECIAL[c.sp].name + '. ' + sv(SPECIAL[c.sp].desc, c);
      button.setAttribute('aria-label', `${i+1}. ${name}${i ? '' : ', current top card'}`);
      button.setAttribute('aria-keyshortcuts', i ? String(i+1) : '1 Escape');
      button.innerHTML = `<span><b>${i+1}</b>${i ? 'Take' : 'Keep top'}</span>`;
      button.onfocus = button.onpointerenter = () => { readout.innerHTML = cardTip(c); };
      button.onpointerleave = () => {
        const j = buttons.indexOf(document.activeElement);
        if (j >= 0) readout.innerHTML = cardTip(bs[j].card);
      };
      b.hoverable = true;
      b.onClick = button.onclick = () => finish(i);
      b.el.append(button);
      tray.append(b.el);
      return button;
    });
    function key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || $('#root').inert || $('dialog[open]') || overlayOpen()) return;
      e.stopPropagation();
      const here = Math.max(0, buttons.indexOf(document.activeElement));
      if (['Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        const back = e.shiftKey || e.key === 'ArrowLeft' || e.key === 'ArrowUp';
        buttons[(here + (back ? n-1 : 1)) % n].focus({preventScroll:true});
        return;
      }
      const digit = /^[1-3]$/.test(e.key);
      if (e.key === 'Escape' || digit || e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (e.repeat) return;
        const i = e.key === 'Escape' ? 0 : digit ? Number(e.key)-1 : here;
        if (i < n) finish(i);
      }
    }
    function finish(i) {
      removeEventListener('keydown', key, true);
      removeEventListener('resize', layout);
      bs.forEach((b, j) => {
        buttons[j].remove();
        stage.append(b.el);
      });
      tray.remove();
      $('#tip').classList.remove('cold-picking');
      $('#shelf').inert = $('#table').inert = false;
      (origin?.isConnected && origin !== document.body ? origin : $('#btnHit')).focus({preventScroll:true});
      resolve(i);
    }
    addEventListener('keydown', key, true);
    buttons[0].focus({preventScroll:true});
  });
}
// a pair is about to bust you and Palm is up your sleeve: everything holds while you decide
function askPalm(b) {
  return new Promise(res => {
    if (b.fa) { b.fa.grounded = true; b.fa.t = b.fa.dur; b.f = b.fa.to; }
    b.trem = 2.2; b.el.classList.add('danger'); b.s = 1.2; Sound.heartbeat(1); Eye.look(b.x, b.y, 6000);
    const el = $('#palmAsk');
    txt('#palmAsk b', window.Passages?.triples() ? 'A triple!' : 'A pair!');
    el.inert = false;
    el.style.left = clamp(b.x, 165, V.W - 165) + 'px'; el.style.top = (b.y - CH * 0.6) + 'px';
    el.classList.add('on'); txt('#palmRisk', S.heat ? 'The House is watching' : 'Nobody is looking');
    const key = e => {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); done(true); }
      else if (e.key === 'Escape' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); done(false); }
    };
    const done = v => { el.inert = true; el.classList.remove('on'); removeEventListener('keydown', key, true); b.trem = 0; Sound.click(); res(v); };
    addEventListener('keydown', key, true);
    $('#palmYes').onclick = () => done(true); $('#palmNo').onclick = () => done(false);
  });
}
async function palmed(b, c) {
  const H = S.hand, sl = posC('#sleeve');
  H.saved = (H.saved || 0) + 1;
  b.el.classList.remove('danger');
  Pop.stamp('Palmed', b.x, b.y, 'void', { dur: 1000 });
  Sound.sneak(); FX.burst(b.x, b.y, { n: 18, colors: ['#e8e0c8', '#fff'] });
  S.discard.push(c);
  H.row = H.row.filter(x => x !== c); Row.delete(c.id);
  b.flipTo(0, 0.18); b.fly(sl.cx, sl.cy, 40, 0.3, 'destroy', 520);
  layoutRow(); render(); await sleep(560);
}
// the sleeve: two tricks ride along at the foot of the note
function layoutSleeve(from) {
  const slots = $$('#sleeve .slot');
  S.sleeve.forEach((t, i) => {
    let b = Cuff.get(t); const p = posOf(slots[i]);
    if (!b) { b = cardBody({ kind: 'trick', id: t.id }, from ? from.x : p.cx, from ? from.y : p.cy + 90, { w: 72, h: 100, faceUp: true, cls: 'trickcard' }); wireTrick(b, t); }
    const button = b.el.querySelector('.cuff-key');
    if (button) {
      button.textContent = i + 1;
      button.setAttribute('aria-keyshortcuts', String(i + 1));
    }
    b.k = 190; b.c = 19; b.to(p.cx, p.cy, i ? 4 : -4, p.w / b.w); b.z = 60 + i;
  });
  $('#sleeve').classList.toggle('empty', !S.sleeve.length);
}
function wireTrick(b, t) {
  b.hoverable = true; b.draggable = false;
  b.tip = () => trickTip(t.id, t.id === 'palm' ? '<u>It comes out by itself when a pair would bust you</u>' : S.screen === 'play' ? '<u>Click or press ' + (S.sleeve.indexOf(t) + 1) + ' to pull it</u>' : '');
  b.onClick = () => useTrick(t);
  if (t.id !== 'palm') {
    const button = document.createElement('button'), d = TRICKS[t.id];
    button.className = 'cuff-key';
    button.setAttribute('aria-label', `Pull ${d.name}. ${d.desc} Heat +${d.heat}.`);
    button.onclick = b.onClick;
    button.onkeydown = e => {
      if (e.key === 'Enter' || e.code === 'Space') e.stopPropagation();
    };
    b.el.append(button);
  }
  Cuff.set(t, b);
}
document.addEventListener('keydown', e => {
  if (!/^[12]$/.test(e.key) || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  if (S?.screen !== 'play' || !S.hand || busy || scoring || Phys.drag || overlayOpen() || $('#root').inert || $('dialog[open]')) return;
  if (e.target.closest?.('input,textarea,select,[contenteditable]')) return;
  const t = S.sleeve[Number(e.key) - 1];
  if (t) { e.preventDefault(); Sound.start(); useTrick(t); }
});
function actPeek() {
  if (busy || !S.hand || !S.peeks || S.peek) return;
  if (S.rehearsal) Crossroads.mark('Peek');
  if (!S.draw.length) { if (!S.discard.length) return; S.draw = reshuffle(); S.discard = []; Sound.shuffle(); }
  S.peeks--; S.peek = S.draw[S.draw.length - 1];
  fireCharm('heron', 'Peeked', 'odds'); render();
  const p = posC('#shoe'); FX.ring(p.cx, p.cy, { color: '#9cc3ff' });
}

/* ---------------- between tables ---------------- */
function saveBest() {
  if (S.duel || S.match) return;
  try {
    const score = S.venue * 3 + S.table + (S.take >= S.target ? 1 : 0);
    const old = JSON.parse(localStorage.getItem('sevens.best') || 'null');
    if (!old || score > old.score) localStorage.setItem('sevens.best', JSON.stringify({ score, v: S.venue, t: S.table }));
  } catch (e) {}
}
function recordHand(hand, result, score) {
  window.Croupiers?.record(hand,result,score);
  if (hand.beyond) result.beyond = new Set(hand.nums.map(c=>c.rank)).size;
  if (hand.resurrected) result.resurrected = true;
  if (hand.long) result.long = true;
  if (window.Passages?.triples() && result.bust) result.triple = true;
  if (!S.match) window.HandReel?.finish(hand, result, score);
  // Preserve original finishes and never leak a temporary Wild to a
  // reshuffle or a later table. Replay frames already hold the card id.
  for (const c of hand.nums) {
    if (c.linked) delete c.linked;
    if (c.masked) { c.rank = c.masked; delete c.masked; }
  }
  S.round.history.push(result);
  window.Crossroads?.record(result);
}
const handHistory = () => {
  if (!S.round.history.length) return '';
  const entries = S.round.history.map((h, i) => {
    let label = (h.charlie ? '★ ' : h.long ? 'Long ' : h.ride ? 'Ride ' : '') + h.points;
    if (h.bust) label = h.points ? 'Bust +' + h.points : 'Bust ' + h.pair;
    if (h.void) label = 'Void';
    else if (h.resurrected) label = 'Reborn ' + h.points;
    else if (h.beyond && !h.bust) label = '★ ' + h.beyond + ' · ' + h.points;
    return `<span class="${h.bust ? 'bust' : h.ride ? 'rode' : ''}">${ROMAN[i]} · ${label}</span>`;
  });
  return `<div class="hand-history" aria-label="Hand payouts">${entries.join('')}</div>`;
};

// A paid table keeps its original receipt. Only the balance and next
// objective follow purchases made in the case from the run summary.
function payGoal({ deck, signed, owned, scrip, chapter }) {
  const chosen = Campaign.pack(deck);
  const next = Campaign.decks.find(d => !signed.includes(d.id) && owned.includes(d.id))
    || Campaign.decks.find(d => !owned.includes(d.id));
  let goal = Campaign.chapters[chapter].objective;
  if (!chosen.secret && !signed.includes(deck)) goal = `${chosen.feat} with ${chosen.name} for ${chosen.rival}’s signature.`;
  else if (next) {
    goal = owned.includes(next.id) ? `Try ${next.name} for ${next.rival}’s signature.`
      : `${scrip >= next.cost ? 'Unlock' : 'Save for'} ${next.name} in the case (${next.cost} Scrip).`;
  }
  return `<strong>${scrip.toLocaleString()} Scrip in the case</strong>${goal}`;
}

function payHeading(title) {
  const place = S.duel ? DUEL.name : venueOf(S.venue).name + ' · ' + STAKES[S.table];
  const margin = S.take - S.target;
  return `<header class="pay-heading">
    <div class="${S.take >= S.target ? 'slip-head' : 'kicker-line'}">${place}</div>
    <h2>${title}</h2>
    <div class="pay-score">Banked <b>${S.take.toLocaleString()}</b> of ${S.target.toLocaleString()} · ${margin === 0 ? 'Exact target' : Math.abs(margin).toLocaleString() + (margin > 0 ? ' over' : ' short')}</div>
  </header>`;
}

function payAdvice() {
  const last = S.round.history.at(-1);
  if (last?.void) return 'Let heat cool between tables before using another trick.';
  // Use only the last visible offer before a bust. Blind hands have no offer.
  let missed = 0, hand;
  S.round.history.forEach((h, i) => {
    if (!h.bust || h.void) return;
    const offer = h.film?.at(-2)?.value ?? 0;
    if (offer - h.points > missed) {
      missed = offer - h.points;
      hand = ROMAN[i];
    }
  });
  if (missed) return `Replay hand ${hand}. Standing before the pair was worth ${missed.toLocaleString()} more.`;
  if (last?.call && !last.ride && !last.bust) return 'Skip the suit call to earn a Ride bonus on any safe number.';
  if (S.round.broken) return 'High numbers have more copies. Stand sooner when several are showing.';
  if (S.rideLeft) return 'With three numbers, Ride draws once for a chance to double the hand.';
  return 'Pocket a high number to give your next hand a head start.';
}

const statsHtml = () => `<div class="ledger pay-stats" role="group" aria-label="Run totals">
  <div><span>Tables won</span><b>${S.stats.tables}</b></div>
  <div><span>Best hand</span><b>${S.stats.best.toLocaleString()}</b></div>
  <div><span>Charlies</span><b>${S.stats.charlies}</b></div>
  <div><span>Busts</span><b>${S.stats.busts}</b></div>
  ${S.stats.calls ? `<div><span>Calls hit</span><b>${S.stats.hits}/${S.stats.calls}</b></div>` : ''}</div>${handHistory()}`;

async function winTable() {
  busy = true;
  window.Nemeses?.reclaim();
  if (S.rehearsal) return Crossroads.finish();
  if (S.stats.express) return Express.win();
  const receipt = await Seat.settle(() => {
    S.stats.tables++; saveBest(); betLost();
    if (S.boss && !S.duel) window.Press?.boss();
    return settleLedger(true);
  });
  if (!receipt) return Seat.moved();
  window.Cameos?.react('win');
  Sound.win(); Cam.shake(0.45); Eye.mood('shut', 2600); Board.ripple(800, 520, 1.4);
  if (!window.Triumph?.play('win', {take:S.take, target:S.target, boss:!!S.boss || S.duel, quick:quickDeal})) {
    FX.coins(60); stampNote('paid', 2200);
    Pop.banner('House beaten', `${S.take.toLocaleString()} against ${S.target.toLocaleString()}`, 'gold', 1900);
  }
  await pace(S.boss || S.duel ? 1770 : 1160, 650);
  if (S.duel) {
    const go = await modal(
      `<div class="pay-note"><div>${payHeading('Cleared in full')}<p>${Campaign.epilogue}</p>${statsHtml()}</div>${receipt}</div>`,
      [['Back to title', 'title', 'primary'], ['Play again', 'again', '']], 'end-panel');
    busy = false;
    if (go === 'title') return toTitle();
    newRun(true); return startTable();
  }
  return cashier(receipt);
}

async function cashier(receipt) {
  if (bossIs('proprietor')) return Croupiers.victory(receipt);
  const bounty = S.round.gambit === 'bounty' ? Gambits.bountyCash : 0;
  const pay = PAY[S.table] + bounty, spare = S.handsLeft, cap = interestCap(), interest = interestOn(S.cash);
  const total = pay + spare + interest;
  [0, 1, 2, 3].forEach(i => setTimeout(() => Sound.chips(3 + i), 280 + i * 260));
  const last = S.venue === 5 && S.table === 2 && !S.endless;
  const options = [[last ? `Collect $${total}` : `Collect $${total} & visit lounge`, 'shop', 'primary']];
  if (!last) options.push([`Collect $${total} & skip lounge`, 'skip', 'skip-lounge']);
  const choice = modal(
    `<div class="pay-note"><div class="slip">${payHeading('Cashier’s slip')}
     <div class="ledger">
       <div style="--d:0"><span>Table payout${bounty ? ` (incl. $${bounty} bounty)` : ''}</span><b>$${pay}</b></div>
       <div style="--d:1"><span>Unused hands (${spare})</span><b>$${spare}</b></div>
       <div style="--d:2"><span>Interest · $1 per $5, up to $${cap}</span><b>$${interest}</b></div>
       <div class="tot" style="--d:3"><span>Total · purse $${S.cash} → $${S.cash + total}</span><b>$${total}</b></div>
     </div>${handHistory()}${S.bet ? `<p class="slip-bet">${BETS[S.bet.id].name} · ${S.bet.done === 'won' ? `$${betWin(S.bet) + S.bet.stake} already paid` : `$${S.bet.stake} stake lost`}</p>` : ''}</div>${receipt}</div>${window.Croupiers?.invitation() || ''}`,
    options, 'slip-panel');
  window.Hollows?.invite(total);
  const route = await choice;
  if (!Seat.owns()) return Seat.moved();
  if (route==='guest') return Croupiers.choose(receipt,total,Seat.reward());
  if (route==='owner') return Croupiers.accept(receipt,total);
  if (S.boss?.id === 'ferry' && !S.round.ending) {
    await Hollows.ending();
    if (!Seat.owns()) return Seat.moved();
  }
  const passageBonus = window.Passages?.depart() || 0;
  const fare = window.Hollows?.depart() || 0;
  const bonus = (S.round.ending === 'free' ? 7 : 0) + passageBonus;
  window.Notes?.earn(total + bonus);
  S.cash += total - fare + bonus; Sound.coin(5);
  const cp = posC('#cash'); Pop.badge(`+$${total - fare + bonus}`, cp.cx, cp.y - 10, 'cash'); render();
  if (route === 'skip') return advanceTable();
  if (last) {
    window.Notes?.finish('cleared');
    const go = await modal(
      `<div class="pay-note"><div>${payHeading('All six beaten')}
       <p>The Grand Salon’s bank is broken. Keep your deck and cash to play After Hours, or retire to the title.</p>${statsHtml()}${window.Notes?.stub() || ''}</div>${receipt}</div>`,
      [['Play after hours', 'go', 'primary'], ['Back to title', 'new', '']], 'end-panel');
    if (go === 'new') { busy = false; Seat.retire(); return toTitle(); }
    S.endless = true;
  }
  openShop();
}

async function loseRun() {
  busy = true;
  if (S.rehearsal) return Crossroads.finish();
  if (S.stats.express) return Express.loss();
  const receipt = await Seat.settle(() => {
    saveBest(); Sound.lose(); betLost();
    return settleLedger(false);
  });
  if (!receipt) return Seat.moved();
  $('#root').classList.add('lightsout'); Board.bust(); Eye.mood('smug', 6000);
  window.Cameos?.react('loss');
  if (!window.Triumph?.play('loss', {take:S.take, target:S.target, quick:quickDeal})) Pop.banner('The house wins', `${S.take.toLocaleString()} against ${S.target.toLocaleString()}`, 'red', 2100);
  await pace(1700, 1050);
  return showLoss(receipt);
}
async function showLoss(receipt) {
  const summary = modal(
    `<div class="pay-note"><div>${payHeading('Out of hands')}
     ${statsHtml()}${window.Notes?.stub() || ''}${window.Crossroads?.offer() || `<p class="pay-advice">${payAdvice()}</p>`}
     <button class="btn" id="resultCase">Open Gambler’s case ›</button></div>${receipt}</div>`,
    [[S.duel ? 'Retry the duel' : 'Deal me in again', 'again', 'primary'], ['Back to title', 'title', '']], 'end-panel');
  const goal = $('#modalPanel .pay-goal');
  $('#resultCase').addEventListener('click', () => {
    $('#gamblersCase')?.addEventListener('close', () => {
      if (goal.isConnected) goal.innerHTML = payGoal(Campaign.state());
    }, { once:true });
  });
  const go = await summary;
  $('#root').classList.remove('lightsout');
  if (go === 'crossroads') {
    const paid = $('#modalPanel .river-pay').outerHTML;
    return Crossroads.begin(() => showLoss(paid));
  }
  busy = false;
  if (go === 'title') return toTitle();
  if (!S.duel) { toTitle(); return Seat.fresh(); }
  newRun(true); startTable();
}

function toTitle() {
  window.Seat?.pause();
  if (S.shop) clearShopBodies('destroy');
  $('#tip').classList.remove('on');
  $('#btnStand').classList.remove('ignite');
  $('#stage').classList.remove('gilt');
  startTable.venue = undefined;
  newRun(); show('title');
  $('#root').classList.remove('boss-table');
  $('#root').style.setProperty('--felt', VENUES[0].felt);
  $('#root').style.setProperty('--vink', VENUES[0].felt);
  Sound.setRisk(0);
  buildTitle(); showBest(); refreshRiver();
}
function showBest() {
  try {
    const b = JSON.parse(localStorage.getItem('sevens.best') || 'null');
    $('#best').textContent = b ? `Your best run reached ${venueOf(b.v).name}, ${STAKES[b.t].toLowerCase()}.` : '';
  } catch (e) {}
}

/* ---------------- the lounge (shop) ---------------- */
function weighted(pool, wOf, n) {
  const out = [], p = pool.slice();
  while (out.length < n && p.length) {
    let t = Math.random() * p.reduce((a, x) => a + wOf(x), 0), i = 0;
    while ((t -= wOf(p[i])) > 0) i++;
    out.push(p.splice(i, 1)[0]);
  }
  return out;
}
function openShop(saved) {
  busy = false; S.hand = null; selCharm = null;
  S.shop = saved || { reroll: 2, items: [], tricks: null, room: 'front', comp: !!C('compcard') };
  $('#shop').dataset.room = S.shop.room;
  show('shop'); layoutRack(); layoutSleeve(); render(); Sound.setRisk(0); $('#root').classList.remove('boss-table');
  HouseEye.seat();
  Board.layout({ field: posOf($('#field')) }, 650); Sound.slide();
  $$('#bandit .reel').forEach(r => { if (!r._cur) { r._cur = rollReel(); r.firstChild.innerHTML = `<div class="cell">${symHTML(r._cur)}</div>`; } });
  if (saved) fillShelves(true);
  else stock();
}
function clearShopBodies(how = 'fall', room) {
  ShopBodies.forEach(x => {
    if (room && x.it.room !== room) return;
    if (!x.it.sold) { if (how === 'fall') x.b.fall(rand(-250, 250), rand(-700, -300)); else x.b.destroy(); }
  });
  ShopBodies = room ? ShopBodies.filter(x => x.it.room !== room) : [];
}
// the lounge has two rooms: the floor (charms and services) and the back room (sleeve tricks and the
// bandit), where the House keeps its Eye nearly shut
function setRoom(room) {
  if (!S.shop || busy || S.shop.room === room) return;
  S.shop.room = room; $('#shop').dataset.room = room;
  Sound.slide(); Sound.creak(); selCharm = null; layoutRack();
  ShopBodies.forEach(({ b, it }) => { const on = it.room === room; b.el.style.visibility = on ? '' : 'hidden'; b.hoverable = on && !!it.ready; });
  if (room === 'back' && !S.shop.tricks) stockTricks();
  renderShop();
}
function stockTricks() {
  const ids = weighted(Object.keys(TRICKS), id => TRICKS[id].w, 3);
  ids.forEach(id => { new Image().src = artURL('tr-' + id + '.webp'); });
  S.shop.tricks = ids.map(id => ({ type: 'trick', room: 'back', def: { id, ...TRICKS[id] }, sold: false }));
  fillTricks();
}
function fillTricks() {
  const box = $('#shelfTricks'); box.innerHTML = '';
  S.shop.tricks.forEach(it => box.appendChild(shelfItem(it)));
  renderShop(); dealShelf(S.shop.tricks);
}
function shelfItem(it) {
  const d = it.def, el = document.createElement('div');
  el.className = 'item ' + it.type;
  if (it.mod) el.dataset.mod = it.mod;
  if (it.type==='charm') el.dataset.tier = d.rar;
  if (it.type === 'charm') new Image().src = artURL('plate/' + d.id + '.webp');
  // The card carries its own name. Under it: what it does, and the price.
  el.innerHTML = `<div class="item-card"></div><div class="tag"><b class="nm">${d.name}</b><span class="rar" hidden></span><p class="ds">${it.type === 'charm' ? d.desc(null) : d.desc}</p>
    <button class="buy"></button></div>`;
  el.querySelector('.buy').onclick = () => buy(it);
  it.el = el;
  return el;
}
const faceOf = it => it.type === 'charm' ? { kind: 'charm', id: it.def.id, mod:it.mod } : it.type === 'trick' ? { kind: 'trick', id: it.def.id } : { kind: 'svc', def: it.def };
const stockScale = (b, p) => p.w / b.w;
// the house tosses each card onto its shelf from above, face down, and turns it up
async function dealShelf(items) {
  await nextFrame();
  items.forEach((it, i) => {
    if (it.sold || !it.el.isConnected || S.screen !== 'shop') return;
    let p = posOf(it.el.querySelector('.item-card'));
    const b = cardBody(faceOf(it), p.cx + rand(-160, 160), -170, { w: KW, h: KH, faceUp: false, r: rand(-50, 50), s: 0.8 * p.w / KW });
    b.hoverable = false; b.sway = 0.7;
    it.body = b; ShopBodies.push({ b, it });
    it.el.querySelector('.buy').disabled = pulling;
    if (S.shop && S.shop.room !== it.room) b.el.style.visibility = 'hidden';
    setTimeout(() => { if (!b.alive || it.sold || b.mode !== 'spring') return; p = posOf(it.el.querySelector('.item-card')); b.to(p.cx, p.cy, 0, stockScale(b, p)); b.kick(rand(-260, 260), 300, rand(-500, 500)); Sound.slide(); }, i * 90);
    setTimeout(async () => {
      if (!b.alive || it.sold) return;
      await b.flipTo(1, 0.18);
      if (!b.alive || it.sold || b.mode !== 'spring') return;
      Phys.freeze(30); b.s *= 1.18; Sound.flip(false); Sound.ladder(i + 2);
      if (S.shop && S.shop.room === it.room) { FX.burst(b.x, b.y, { n: 12, speed: 420 }); FX.ring(b.x, b.y, { r1: 110 }); }
      it.ready = true; b.hoverable = !!S.shop && S.shop.room === it.room;
      Lounge.wire(it);
    }, 420 + i * 120);
  });
}
// what the next table holds, so the lounge can be shopped with it in mind
function nextInfo() {
  let v = S.venue, t = S.table + 1;
  if (t > 2) { t = 0; v++; }
  const boss = t === 2 ? window.Croupiers?.preview() || (v < 6 ? (window.Hollows?.rival(v) || BOSSES[v]) : (S.nextBoss || (S.nextBoss = pick(BOSSES)))) : null;
  const hands = handsFor(boss, v);
  const preview = v === 5 && boss?.id === 'dark' ? {...boss, rule:'Play three phases. Bank the target in the final phase.'} : boss;
  return { v, t, boss:preview, hands, target: tableTarget(v, t, boss), newHouse: v !== S.venue };
}
const interestCap = () => C('purse') ? 10 : 5;
const interestOn = cash => Math.min(interestCap(), Math.floor(cash / 5));
function stock() {
  clearShopBodies('fall', 'front');
  const own = new Set(S.charms.map(k => k.id));
  const pool = CHARMS.filter(k => !own.has(k.id));
  const charms = window.Refinery?.offers(pool) || weighted(pool, k => RAR_W[k.rar], 3);
  // The third tag is the wildcard. A legendary offer must never displace
  // the reserved family in either of the first two positions.
  const legend = Myths.roll(S);
  if (legend) {
    charms[2] = CHARM[legend];
    S.stats.sawLegend = true;
    if (S.stats.seenCharms?.length) S.stats.seenCharms[S.stats.seenCharms.length-1] = legend;
  }
  const svcs = weighted(SERVICES, r => r.w, 3);
  S.shop.items = [...charms.map(def => ({ type: 'charm', room: 'front', def, sold: false, mod:def.rar!=='L' ? Myths.variant(S,Math.random,def.id) : null })), ...svcs.map(def => ({ type: 'svc', room: 'front', def, sold: false }))];
  fillShelves();
}
function fillShelves(restoring = false) {
  const hc = $('#shelfCharms'), hs = $('#shelfSvc'); hc.innerHTML = hs.innerHTML = '';
  S.shop.items.forEach(it => (it.type === 'charm' ? hc : hs).appendChild(shelfItem(it)));
  if (restoring && S.shop.tricks) fillTricks();
  else renderShop();
  dealShelf(S.shop.items);
}
function renderShop() {
  if (!S.shop) return;
  [...S.shop.items, ...(S.shop.tricks || [])].forEach(it => {
    const btn = it.el.querySelector('.buy'), d = it.def;
    const full = it.type === 'charm' ? !canFit(it) : it.type === 'trick' && S.sleeve.length >= SLEEVE, short = d.cost - S.cash;
    it.el.classList.toggle('sold', it.sold);
    btn.disabled = it.sold || !it.body || pulling;
    const trade = full && it.type === 'charm';
    const credit = trade ? Math.max(-Infinity,...S.charms.filter(k=>canReplace(k,it)).map(k => Math.floor(CHARM[k.id].cost / 2))) : 0;
    btn.classList.toggle('cant', !it.sold && (short > credit || (full && !trade)));
    html(btn, it.sold ? '<span>Sold</span>' : `<span>${full ? (it.type === 'trick' ? 'Sleeve full' : 'Trade') : 'Buy'}</span><b>$${d.cost}</b>`);
  });
  const back = S.shop.room === 'back';
  html('#btnBackRoom', back ? '<span>The floor</span><small>Charms and services</small>'
    : `<span>Back room</span><small>${S.shop.comp ? 'Free pull waiting' : 'Tricks and a bandit'}</small>`);
  txt('#bdCost', S.shop.comp ? 'Free' : `$${PULL}`);
  $('#btnNext').disabled = pulling;
  $('#btnPull').disabled = pulling || (!S.shop.comp && S.cash < PULL);
  const rr = $('#btnReroll');
  txt('#rerollCost', `New cards, $${S.shop.reroll}`);
  rr.disabled = pulling || S.cash < S.shop.reroll;
  const n = nextInfo(), nv = venueOf(n.v), nt = n.target.toLocaleString();
  txt('#nextTarget', nt).className = 'k' + nt.length;
  txt('#nextCap', n.boss ? 'Next, the boss' : n.newHouse ? 'Next, a new house' : 'Next table');
  txt('#nextName', n.boss ? n.boss.name : nv.name);
  txt('#nextLine', `Beat in ${n.hands} ${n.hands === 1 ? 'hand' : 'hands'}`);
  html('#nextBoss', n.boss ? window.HighHouse?.rule(n.boss, n.v) || n.boss.rule : window.Passages?.terms() || STAKES[n.t]);
  html('#shop .of-eye', n.boss ? HouseEye.figure(n.boss.id) : '');
  $('#offer').classList.toggle('is-boss', !!n.boss);
  txt('#interest', `+$${interestOn(S.cash)}`);
  render();
  Lounge.refresh();
  if (!pulling && !busy) Seat.capture('shop');
}
async function buy(it) {
  if (it.sold || !it.body || busy || pulling || overlayOpen() || S.screen !== 'shop') return;
  const d = it.def, b = it.body, cost = d.cost;
  const pay = () => {
    S.cash -= cost; it.sold = true;
    // A price tag can be clicked before the shelf finishes dealing.
    if (it.type !== 'svc' && !b.fa && !b.f) b.flipTo(1, 0.18);
  };
  let slot = S.charms.length;
  if (it.type === 'charm' && !canFit(it)) {
    if (!S.charms.some(k=>canReplace(k,it))) return toast('No open slot. Eternal charms stay on your rack.');
    const old = await Cabinet.trade(it);
    if (!old) return;
    slot = S.charms.indexOf(old);
    returnCharm(old);
  } else if (it.type === 'charm' && window.Refinery && (it.mod || window.Bonds?.preview(d.id))) {
    if (!await Refinery.confirmOffer(it)) return;
  }
  if (S.cash < cost) {
    Sound.deny(); if (b) { b.trem = 4; setTimeout(() => b.trem = 0, 260); }
    return toast(`You need $${cost - S.cash} more for ${d.name}.`);
  }
  if (it.type === 'trick') {
    if (S.sleeve.length >= SLEEVE) { Sound.deny(); return toast('Your sleeve is full. Pull a trick at the table first.'); }
    pay();
    const t = { id: d.id };
    S.sleeve.push(t);
    ShopBodies = ShopBodies.filter(x => x.b !== b);
    wireTrick(b, t); b.pop(0.3, 12);
    FX.burst(b.x, b.y, { n: 22, colors: ['#2a3a2a', '#ffd060', '#fff'] });
    Pop.badge(`−$${cost}`, b.x, b.y - b.h * b.s * 0.62, 'cash');
    Sound.sneak(); Sound.buy(); layoutSleeve(); renderShop();
    return;
  }
  if (it.type === 'charm') {
    if (!canFit(it)) { Sound.deny(); return toast('Your charm rack is full. Select a charm to sell it first.'); }
    pay();
    const k = newCharm(it);
    S.charms.splice(slot, 0, k);
    ShopBodies = ShopBodies.filter(x => x.b !== b);
    b.onClick = null; b.k = 150; b.c = 15;
    wireCharm(b, k); b.pop(0.3, 12);
    FX.burst(b.x, b.y, { n: 26 }); FX.ring(b.x, b.y);
    Pop.badge(`−$${cost}`, b.x, b.y - b.h * b.s * 0.62, 'cash');
    Sound.buy(); layoutRack(); renderShop();
    window.Bonds?.activate(k.id);
    window.Myths?.reveal(k);
    return;
  }
  let picked = null;
  if (!d.add) {
    picked = await showDeck({ title: d.name, sub: d.desc, max: d.pick.max, any: d.pick.any, same: ENH[d.id] ? d.id : null });
    if (!picked || !picked.length) return;
  }
  pay();
  const sh = posC('#btnDeck');
  if (d.add) {
    const c = d.add(); S.deck.push(c);
    const nb = cardBody(c, b.x, b.y, { faceUp: true });
    nb.hoverable = false; nb.pop(0.3);
    FX.rays(b.x, b.y, { len: 260 });
    setTimeout(() => { nb.flipTo(0, 0.2); nb.fly(sh.cx, sh.cy, -20, 0.5, 'destroy', 520); Sound.slide(); }, 650);
  } else {
    const before = new Map(picked.map(c => [c, c.enh]));
    d.apply(picked);
    if (d.id !== 'snuff') stampCards(picked, before, d.id);
    toast(d.id === 'snuff' ? `Removed ${picked.length} card${picked.length > 1 ? 's' : ''} from your deck.` : `${picked.length} card${picked.length > 1 ? 's' : ''} made ${ENH[d.id].name}.`);
  }
  b.hoverable = false; b.flipTo(0, 0.2);
  setTimeout(() => b.fly(sh.cx, sh.cy, 20, 0.4), 150);
  ShopBodies = ShopBodies.filter(x => x.b !== b);
  FX.burst(b.x, b.y, { n: 22 }); Sound.buy();
  Pop.badge(`−$${cost}`, b.x, b.y - b.h * b.s * 0.62, 'cash');
  renderShop();
}

/* ---------------- the one-armed bandit ---------------- */
const symHTML = s => s === '7' ? '<b class="s7">7</b>' : `<i class="bsym" style="background-image:var(--su-${s})"></i>`;
const rollReel = () => { let t = Math.random(), i = 0; while ((t -= REEL_W[i]) > 0 && i < REEL.length - 1) i++; return REEL[i]; };
const PAYTABLE = [
  [['7', '7', '7'], '$40'], [['coin', 'coin', 'coin'], '$12'], [['key', 'key', 'key'], 'A trick'],
  [['flame', 'flame', 'flame'], 'Chip Stack'], [['eye', 'eye', 'eye'], 'Heat gone'], [['7', '7'], '$6'], [['7'], '$3'],
];
html('#bdPay', PAYTABLE.map(([sy, prize]) => `<li><span>${sy.map(symHTML).join('')}</span><b>${prize}</b></li>`).join(''));
let pulling = false;
async function pullBandit() {
  if (!S || S.screen !== 'shop' || pulling || busy || overlayOpen()) return;
  const free = S.shop.comp;
  if (!free && S.cash < PULL) { Sound.deny(); return toast(`A pull costs $${PULL}.`); }
  pulling = true;
  const bp = posC('#btnPull');
  if (free) { S.shop.comp = false; fireCharm('compcard', 'On the house', 'cash'); }
  else { S.cash -= PULL; Pop.badge(`−$${PULL}`, bp.cx, bp.y + 20, 'cash'); }
  renderShop();
  const lv = $('#bdLever'); lv.classList.remove('pulled'); void lv.offsetWidth; lv.classList.add('pulled');
  Sound.lever(); await sleep(180);
  const res = [0, 1, 2].map(rollReel);
  $('#bandit').classList.add('spinning');
  await Promise.all(res.map((sym, i) => spinReel(i, sym, 760 + i * 420)));
  $('#bandit').classList.remove('spinning');
  await payBandit(res);
  pulling = false; renderShop();
}
function spinReel(i, sym, ms) {
  const reel = $$('#bandit .reel')[i], strip = reel.firstChild, N = 14 + i * 5, H = reel.clientHeight;
  const cells = [reel._cur || rollReel()];
  for (let k = 1; k < N; k++) cells.push(REEL[Math.random() * 5 | 0]);
  cells.push(sym); reel._cur = sym;
  strip.getAnimations().forEach(a => a.cancel());
  strip.innerHTML = cells.map(x => `<div class="cell">${symHTML(x)}</div>`).join('');
  const end = -N * H;
  const a = strip.animate([
    { transform: 'translateY(0)' },
    { transform: `translateY(${end * 0.12}px)`, offset: 0.12 },
    { transform: `translateY(${end - 9}px)`, offset: 0.9 },
    { transform: `translateY(${end + 3}px)`, offset: 0.96 },
    { transform: `translateY(${end}px)` },
  ], { duration: ms, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'forwards' });
  const tick = setInterval(() => Sound.reel(), 75);
  return a.finished.then(() => {
    clearInterval(tick); Sound.reelStop(i); bump(reel);
    strip.innerHTML = `<div class="cell">${symHTML(sym)}</div>`; a.cancel();
  });
}
async function payBandit(r) {
  const n7 = r.filter(x => x === '7').length, three = r[0] === r[1] && r[1] === r[2] ? r[0] : null;
  const bp = posC('#bandit .bd-window'), x = bp.cx, y = bp.cy, box = $('#bandit');
  let cash = 0, label = '', kind = 'chips';
  if (three === '7') cash = 40;
  else if (three === 'coin') cash = 12;
  else if (three === 'key') {
    if (S.sleeve.length < SLEEVE) { const id = pick(Object.keys(TRICKS)); S.sleeve.push({ id }); layoutSleeve({ x, y }); label = `${TRICKS[id].name}, up your sleeve`; kind = 'ward'; Sound.sneak(); }
    else cash = 4;
  } else if (three === 'flame') {
    const c = mkS('stack', 10); S.deck.push(c); label = 'A Chip Stack for your deck';
    const nb = cardBody(c, x, y, { faceUp: true, s: 0.7 }); nb.hoverable = false; nb.pop(0.3); nb.z = 900;
    const dk = posC('#btnDeck');
    setTimeout(() => { nb.flipTo(0, 0.2); nb.fly(dk.cx, dk.cy, -20, 0.4, 'destroy', 560); Sound.slide(); }, 900);
  } else if (three === 'eye') {
    if (S.heat) { S.heat = 0; label = 'The House looks away'; kind = 'ward'; Eye.mood('shut', 1800); render(); }
    else cash = 4;
  } else if (n7 === 2) cash = 6;
  else if (n7 === 1) cash = 3;
  if (!cash && !label) { Pop.badge('No luck', x, y, 'bad'); return sleep(250); }
  box.classList.remove('win'); void box.offsetWidth; box.classList.add('win');
  setTimeout(() => box.classList.remove('win'), three === '7' ? 2600 : 1300);
  if (cash) {
    S.cash += cash; window.Notes?.earn(cash);
    const cp = posC('#cash');
    FX.burst(x, y, { n: 10 + cash, speed: 520, colors: ['#ffd060', '#f2b632', '#fff3c4'] });
    FX.stream(x, y, cp.cx, cp.cy, { n: Math.min(24, 4 + cash), color: '#ffd060', size: 6 }, () => { bump($('#cash').parentElement); Sound.coin(Math.min(6, Math.ceil(cash / 3))); });
    Pop.badge(`+$${cash}`, x, y - 20, 'cash', { dur: 1300 });
  }
  if (label) Pop.badge(label, x - 60, y - 60, kind, { dur: 1700 });
  if (three === '7') {
    Sound.jackpot(); Pop.banner('Jackpot', 'The bandit pays $40', 'gold', 2200);
    FX.coins(90); Cam.shake(0.7); Board.ripple(x, y, 1.6); Eye.mood('shock', 2200); Phys.freeze(140);
  } else if (three) { Sound.closeCall(); Cam.shake(0.3); }
  render(); renderShop();
  await sleep(500);
}
$('#btnPull').onclick = pullBandit;
// drag the knob down to pull; let go above halfway and it springs back without a spin
$('#bdLever .knob').addEventListener('pointerdown', e => {
  if (e.button !== 0 || !e.isPrimary || $('#btnPull').disabled || overlayOpen()) return;
  e.preventDefault();
  const lv = $('#bdLever'), y0 = e.clientY, id = e.pointerId;
  let k = 0;
  lv.classList.add('held');
  const move = ev => {
    if (ev.pointerId !== id) return;
    k = clamp((ev.clientY - y0) / (96 * V.s), 0, 1);
    lv.style.setProperty('--pull', k.toFixed(3));
  };
  const up = ev => {
    if (ev.type !== 'blur' && ev.pointerId !== id) return;
    removeEventListener('pointermove', move);
    for (const type of ['pointerup', 'pointercancel', 'blur']) removeEventListener(type, up);
    lv.classList.remove('held'); lv.style.removeProperty('--pull');
    if (ev.type !== 'pointerup') return;
    if (k > 0.5) pullBandit(); else Sound.click();
  };
  addEventListener('pointermove', move);
  for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, up);
});
$('#btnBackRoom').onclick = () => { if (S && S.shop) setRoom(S.shop.room === 'front' ? 'back' : 'front'); };

// an enhancement is a rubber stamp: each card rises onto the felt, takes the stamp, and goes back in the shoe
const STAMP_INK = { silver: '#46566c', gold: '#a8740e', lucky: '#23703a', wild: '#7a3a9c' };
async function stampCards(cards, before, enh) {
  const t = posC('#table'), sh = posC('#shoe');
  const bodies = cards.map((c, i) => {
    const x = t.cx + (i - (cards.length - 1) / 2) * 200;
    const b = cardBody({ ...c, enh: before.get(c) }, x, V.H + 200, { faceUp: true, r: rand(-10, 10) });
    b.hoverable = false; b.tip = null; b.z = 820 + i;
    b.to(x, t.cy - 40, rand(-4, 4));
    return b;
  });
  Sound.slide();
  await sleep(560);
  for (const b of bodies) {
    const y = b.y + CH * 0.29;
    Pop.stamp(ENH[enh].name, b.x, y, 'enh enh-' + enh, { dur: 950, rot: -9 });
    await sleep(70);   // the stamp makes contact
    b.el.querySelector('.c-front').outerHTML = faceHTML({ ...b.card, enh });
    Phys.freeze(70); Sound.stamp(); Cam.shake(0.22); Cam.kick(0, 7); b.pop(0.22, 5); b.flash();
    FX.burst(b.x, y, { kind: 'ink', n: 16, speed: 460, g: 1000, size: 5, life: 0.6, colors: [STAMP_INK[enh]] });
    await sleep(300);
  }
  await sleep(500);
  bodies.forEach((b, i) => setTimeout(() => { b.flipTo(0, 0.2); b.fly(sh.cx, sh.cy, -20, 0.5, 'destroy', 520); Sound.slide(); }, i * 130));
}
function onCharmClick(k) {
  if (S?.screen === 'play') return window.Bonds?.inspect(k);
  if (!S || S.screen !== 'shop') return;
  selCharm = selCharm === k ? null : k;
  Sound.click(); layoutRack(); Lounge.idle();
}
Phys.on(() => {
  const acts = $('#charmAct'), b = S && S.screen === 'shop' && selCharm && Rack.get(selCharm);
  if (!b) { if (!acts.hidden) acts.hidden = true; return; }
  if (acts.hidden || acts.charm !== selCharm) {
    const fixed = protectedCharm(selCharm);
    acts.hidden = false; acts.charm = selCharm;
    Refinery.refresh();
    txt('#sellBtn', fixed ? 'Eternal' : `Sell for $${Math.floor(CHARM[selCharm.id].cost / 2)}`).disabled = fixed;
    acts.half = acts.offsetWidth / 2 + 24;
  }
  acts.style.left = clamp(b.x, acts.half, V.W - acts.half) + 'px'; acts.style.top = (b.y - b.h * b.s / 2 - 12) + 'px';
});
function returnCharm(k) {
  if (protectedCharm(k) || !S.charms.includes(k)) return;
  const v = Math.floor(CHARM[k.id].cost / 2), b = Rack.get(k);
  S.charms = S.charms.filter(x => x !== k); S.cash += v; window.Notes?.earn(v); selCharm = null;
  Rack.delete(k);
  if (b) { Pop.badge(`+$${v}`, b.x, b.y, 'cash'); FX.burst(b.x, b.y, { n: 20, colors: ['#9fe3a6', '#fff'] }); b.fall(rand(-200, 200), -700); }
}
function sellCharm() {
  if (!selCharm || protectedCharm(selCharm) || busy || pulling || overlayOpen() || S.screen !== 'shop') return;
  returnCharm(selCharm);
  Sound.sell(); layoutRack(); renderShop();
}
function nextTable() {
  if (busy || pulling || overlayOpen() || S.screen !== 'shop') return;
  clearShopBodies(); selCharm = null; layoutRack();
  advanceTable();
}
function advanceTable() {
  S.shop = null;
  if (++S.table > 2) { S.table = 0; S.venue++; }
  startTable();
}

/* ---------------- deck viewer / picker ---------------- */
// Sort a copy for the ledger. Neither the shoe's order nor the next card
// has any bearing on the display, even after a peek.
function showDeck(pick) {
  return new Promise(res => {
    const origin = document.activeElement, modal = $('#deckModal');
    const grid = $('#deckGrid'), btns = $('#deckBtns'), sel = new Set();
    const hand = !pick && S.screen === 'play' && S.hand;
    const ranks = pairRanks(hand ? hand.nums : []);
    const pairs = c => makesPair(c, ranks);
    const triples = window.Passages?.triples(), match = triples ? 'triple' : 'pair';
    const cover = hand && shielded(hand) && (hand.longGuard ? 'Long Ride' : hand.wards.length ? 'Insurance' : 'Horseshoe');
    const refill = hand && !S.draw.length && S.discard.length;
    const detail = document.createElement('div');
    detail.id = 'countDetail';
    detail.setAttribute('role', 'status');
    grid.before(detail);
    grid.classList.toggle('pick', !!pick);
    let shoe = !!hand, ok, toggle, resting, current;
    const selected = () => [...sel].map(c => c.rank ? c.rank + ' of ' + SUIT_NAME[c.suit] : SPECIAL[c.sp].name).join('  ·  ');
    const refresh = () => {
      if (ok) {
        ok.disabled = !sel.size;
        ok.textContent = sel.size ? `Confirm ${sel.size} of ${pick.max}` : 'Confirm';
        resting = sel.size ? 'Selected · ' + selected() : 'Choose a card to begin.';
      }
      detail.textContent = resting;
    };
    const inspect = (el, description) => {
      current?.classList.remove('reading');
      current = el;
      el.classList.add('reading');
      detail.textContent = description;
    };
    const drawLedger = () => {
      window.Folio?.close();
      const cards = (shoe ? (refill ? S.discard : S.draw) : S.deck).slice()
        .sort((a,b) => SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit) || a.id - b.id);
      const groups = RANK.map(() => []);
      cards.forEach(c => groups[c.rank || 0].push(c));
      const danger = shoe ? cards.filter(pairs).length : 0;
      const safe = cards.filter(c => c.rank && (!shoe || !pairs(c)));
      const specials = groups[0], wilds = safe.filter(isWild).length;
      txt('#deckTitle', pick ? pick.title : shoe ? (refill ? 'Next shuffle' : 'In the shoe') : 'Full deck');
      if (toggle) toggle.textContent = shoe ? 'Full deck' : 'Back to shoe';
      const summary = $('#deckSub');
      const tally = SUITS.map(s => `<span><i style="background-image:var(--su-${s})" role="img" aria-label="${SUIT_NAME[s]}"></i> ${safe.filter(c => c.suit === s).length}</span>`).join('');
      if (pick) summary.textContent = pick.sub;
      else summary.innerHTML = `<span>${cards.length} cards</span>
        ${shoe ? `<span class="count-pair">${danger} ${match}${danger === 1 ? '' : 's'}</span>` : ''}
        <span>${shoe ? triples ? 'Non-triples' : 'Non-pairs' : 'By suit'}</span>${tally}
        <span>${specials.length} special${specials.length === 1 ? '' : 's'}</span>`;
      const rule = cover && shoe ? cover + ' cancels the next ' + match + '.'
        : danger ? triples ? '× counts triples. Pairs pay 5 extra chips.' : '× counts pairs. Wilds and specials never pair.'
        : 'Select a card to inspect it. Specials never pair.';
      resting = refill && shoe ? 'Discards return next draw. ' + rule
        : wilds ? `${wilds} Wild${wilds === 1 ? '' : 's'} · ${rule}` : rule;
      refresh();
      let first = true;
      const columns = [...groups.slice(1), specials].map((group, index) => {
        const sp = index === 11, rank = index + 1;
        const paired = shoe && group.filter(pairs).length;
        const col = document.createElement('div');
        col.className = 'dcol' + (sp ? ' sp' : '') + (paired ? ' paired' : '');
        col.innerHTML = `<div class="dcol-head">${sp ? 'Specials' : rank}<small>${paired ? '× ' + paired : group.length}</small></div><div class="dcol-stack"></div>`;
        const stack = col.lastElementChild;
        group.forEach(c => {
          const el = document.createElement('div');
          const why = pick && (!pick.any && sp ? 'Specials cannot take this.' :
            pick.same && (c.enh === pick.same || pick.same === 'wild' && c.wildSeven) ? 'Already ' + ENH[pick.same].name + '.' : '');
          const name = sp ? SPECIAL[c.sp].name : (c.enh ? ENH[c.enh].name + ' · ' : '') + cardName(c);
          const effect = sp ? (hand && bossIs('moth') && (!hand.row.includes(c) || S.round.frozen?.includes(c.id)) ? 'Frozen until a safe number lands.' : hand && c.sp === 'ride' && S.round.gambit === 'steady' ? 'No effect at this table.' : sv(SPECIAL[c.sp].desc, c))
            : shoe && pairs(c) ? (cover ? cover + ' cancels this ' + match + '.' : triples ? 'Completes a triple.' : 'Pairs with your hand.')
            : c.enh ? ENH[c.enh].desc : (shoe ? 'Safe draw.' : rank + ' chips.');
          const description = name + ' · ' + (why || (pick && c.enh && !pick.any ? 'Replaces ' + ENH[c.enh].name + '.' : effect)) + (sp ? '' : (window.Passages?.tip(c) || '') + (window.Past?.tip(c) || ''));
          el.className = 'mini' + (why ? ' no' : '') + (shoe && pairs(c) ? ' pair' : '');
          el.innerHTML = sp ? name + (c.sp === 'stack' ? ' +' + c.val : '') :
            `<b>${rank}</b><i style="background-image:var(--su-${c.suit})"></i>${c.enh ? '<em>' + ENH[c.enh].name[0] + '</em>' : ''}`;
          el.setAttribute('role','button');
          el.setAttribute('aria-label',description);
          window.Folio?.lay(el, c);
          if (why) el.setAttribute('aria-disabled','true');
          else if (pick) el.setAttribute('aria-pressed','false');
          el.tabIndex = first && !why ? 0 : -1;
          if (el.tabIndex === 0) first = false;
          el.onpointerenter = e => { if (e.pointerType === 'mouse') inspect(el, description); };
          el.onfocus = () => {
            grid.querySelector('[tabindex="0"]')?.setAttribute('tabindex','-1');
            el.tabIndex = 0;
            inspect(el, description);
          };
          el.onclick = () => {
            inspect(el, description);
            if (!pick) return window.Folio?.open(el, c, description);
            if (why) return Sound.deny();
            if (sel.has(c)) sel.delete(c);
            else {
              if (pick.max === 1) {
                sel.clear();
                const old = grid.querySelector('.sel');
                old?.classList.remove('sel');
                old?.setAttribute('aria-pressed','false');
              } else if (sel.size >= pick.max) {
                detail.textContent = 'Deselect a card first · ' + selected();
                return Sound.deny();
              }
              sel.add(c);
            }
            el.classList.toggle('sel',sel.has(c));
            el.setAttribute('aria-pressed',String(sel.has(c)));
            Sound.click(); refresh();
          };
          stack.append(el);
        });
        return col;
      });
      grid.replaceChildren(...columns);
      grid.scrollTop = 0;
    };
    grid.onpointerleave = e => {
      if (grid.hidden || e.pointerType !== 'mouse') return;
      current?.classList.remove('reading');
      refresh();
    };
    grid.onkeydown = e => {
      const el = e.target;
      if (!el.matches('.mini')) return;
      if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) el.click();
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const portrait = document.documentElement.classList.contains('portrait');
        const horizontal = ['ArrowLeft','ArrowRight'].includes(e.key);
        const step = ['ArrowLeft','ArrowUp'].includes(e.key) ? -1 : 1;
        const rows = [...grid.querySelectorAll('.dcol-stack')].filter(r => r.childElementCount);
        const row = el.parentElement, i = [...row.children].indexOf(el);
        const within = row.closest('.sp') ? horizontal : horizontal === portrait;
        if (!portrait && e.key === 'ArrowDown' && !row.children[i + 1] && !row.closest('.sp')) {
          grid.querySelector('.sp .mini')?.focus();
          return;
        }
        const next = within ? row : rows[rows.indexOf(row) + step];
        next?.children[within ? i + step : Math.min(i,next.children.length - 1)]?.focus();
      }
    };
    btns.replaceChildren();
    const close = v => {
      window.Folio?.close();
      modal.classList.remove('on');
      $('#cam').inert = false; Phys.block(false);
      origin?.focus({preventScroll:true});
      $('#tip').classList.remove('on');
      deckClose = null;
      detail.remove();
      grid.onpointerleave = grid.onkeydown = null;
      grid.replaceChildren(); btns.replaceChildren();
      res(v);
    };
    const mk = (t, cls, fn) => {
      const b = document.createElement('button');
      b.className = 'btn ' + cls; b.textContent = t;
      b.onclick = () => { Sound.click(); fn(); };
      b.onkeydown = e => { if (e.key === 'Enter' || e.code === 'Space') e.stopPropagation(); };
      btns.append(b);
      return b;
    };
    if (hand) toggle = mk('Full deck','',() => { shoe = !shoe; drawLedger(); });
    const back = mk(pick ? 'Cancel' : 'Close', pick ? '' : 'primary', () => close(null));
    if (pick) ok = mk('Confirm', 'primary', () => close([...sel]));
    drawLedger();
    deckClose = () => close(null);
    $('#cam').inert = true; Phys.block(true); $('#tip').classList.remove('on');
    modal.classList.add('on');
    back.focus({preventScroll:true});
  });
}
let deckClose = null;

/* ---------------- the title: a toy to play with ---------------- */
// Five cards held at the foot of the pier. A tall screen has room for a full
// fan under the sign, a wide one shows the hand rising from its lower edge.
function titlePose(i, h) {
  const off = i - 2, tall = V.W < V.H;
  return tall ? { x: off * h * .5, y: h * (off * off * .03 - .13), r: off * 8 } : { x: off * h * .43, y: off * off * h * .04, r: off * 8 };
}
function buildTitle() {
  TitleBodies.forEach(b => b.destroy()); TitleBodies = [];
  const a = posOf($('#fanAnchor'));
  const cards = [mkN(2, 'coin'), mkN(5, 'key'), mkN(7, 'flame'), mkN(11, 'eye'), mkN(9, 'coin')];
  cards.forEach((c, i) => {
    const off = i - 2;
    const b = cardBody(c, a.cx + off * 35, REDUCED ? a.cy : V.H + 320, { w: a.h * 5/7, h: a.h, faceUp: Math.abs(off) < 2, r: off * 15 });
    b.z = 15 - Math.abs(off); b.draggable = true; b.tip = null;
    b.onClick = () => titleFlip(b);
    setTimeout(() => {
      if (!b.alive || S.screen !== 'title') return;
      const p = titlePose(i, a.h);
      b.to(a.cx + p.x, a.cy + p.y, p.r);
      Sound.slide();
    }, REDUCED ? 0 : 50 + i * 55);
    TitleBodies.push(b);
  });
}
async function titleFlip(b) {
  Sound.start();
  if (b.fa || b.busy) return;
  if (b.f > 0.5) { Sound.flip(false); return b.flipTo(0, 0.24); }
  b.busy = true;
  b.liftT = 0.5; b.trem = 2.5; Sound.heartbeat(0.5);
  await sleep(300);
  b.trem = 0; b.liftT = 0;
  Sound.flip(true);
  await b.flipTo(1, 0.2);
  Phys.freeze(90); Sound.slam(true); b.s = 1.4; b.vr += 380; b.flash();
  FX.glow(b.x, b.y, { r: 260 }); FX.rays(b.x, b.y, { len: 420, life: 0.8 }); FX.ring(b.x, b.y, { r1: 200 });
  FX.burst(b.x, b.y, { n: 40, speed: 850 });
  Cam.shake(0.35); Sound.ladder(TitleBodies.filter(x => x.f > 0.5).length + 2, true);
  b.busy = false;
}

/* ---------------- wiring ---------------- */
const RULES = (() => {
  // Printed examples use the same suit plates as the table. No live cards or RNG.
  function cards(...values) {
    return values.map(([n, suit]) => {
      return `<span class="guide-card">${n}<svg viewBox="-6 -6 112 112"><use href="#su-${suit}"/></svg></span>`;
    }).join('');
  }
  const chapters = [
    ['Hand', 'Hit or stand?', 'With 4 and 9', cards([4,'coin'],[9,'key']), 'Stand for 13', 'Draw another 9 and you bust for 0.',
      `<p>Reach the table’s target before you run out of hands.</p>
       <p><b>Hit</b> <kbd>Space</kbd> adds a card’s value to your chips. Repeat a number, even in another suit, and you <b>bust</b>. This hand pays nothing.</p>
       <p><b>Stand</b> <kbd>Enter</kbd> banks chips × odds. Tap your payout <kbd>I</kbd> to check the math.</p>
       <p>Seven different numbers make a <b>Charlie</b>. Add 15 chips, double the odds and choose whether to risk it.</p>`],
    ['Deck', 'Count the shoe', 'Three copies', cards([3,'eye'],[3,'coin'],[3,'key']), 'One 3 on the felt', 'Two more 3s could still bust you.',
      `<p>The House deck has one 1, two 2s, all the way up to eleven 11s. High numbers pay more and pair more often.</p>
       <p>Open <b>Deck</b> <kbd>D</kbd> to see what’s left. Dealt cards stay out until the shoe runs dry.</p>
       <p><b>Specials</b> have no number. A Chip Stack adds chips. Insurance can save you from a pair.</p>
       <p>Hold <b>Hit</b> to peek at the corner before the card turns over. <button data-answer="backs" class="guide-link" id="menuBacks" hidden>Card backs</button></p>`],
    ['Moves', 'One last draw', 'Ride on 4, 9 and 2', cards([4,'coin'],[9,'key'],[2,'flame'],[5,'eye']), 'Draw 5 for 40', '20 chips × 2 odds. A pair still busts.',
      `<p>With 2+ numbers, <b>Pocket</b> <kbd>B</kbd> the last for your next hand. Once per table, even if you bust.</p>
       <p>Bank on a neighbor to return it <b>Wild</b>. In Rack, pledge a charm to fire twice on that return.</p>
       <p>At three numbers, <b>Ride</b> <kbd>R</kbd> draws once and banks at ×2.</p>
       <p>At three ranks, <b>Long Ride</b> <kbd>L</kbd> trades ×2 for one guard. Hit to five ranks before banking. Circuit and Express only.</p>`],
    ['Call', 'Call a suit', 'Call Eyes blind', cards([4,'coin'],[9,'key'],[2,'flame'],[5,'eye']), '5 of Eyes pays 100', '20 chips × 5 odds for a match.',
      `<p>With three numbers, spend a Ride to <b>call a suit</b> <kbd>C</kbd>. Draw once and stand.</p>
       <p>Match the suit for <b>×5</b> blind or <b>×3</b> if Peek, Shiner or Cold Deck revealed the card.</p>
       <p>With <b>Jackpot Bell</b> the same call pays ×9 blind or ×4 revealed.</p>
       <p>A pair can still bust you. A miss, special or saved pair earns no call bonus.</p>`],
    ['Lounge', 'Spend your cash', 'The one-armed bandit', '<span class="guide-reels">7 7 7</span>', '$40 jackpot', 'A pull costs $2. Three Keys win a trick.',
      `<p>Buy charms and deck services. Check the third tag for a <b>Legendary</b>.</p>
       <p><b>Rack</b> <kbd>A</kbd> lets you reorder and evolve charms. Request a family in Index or fuse a pair in the <b>Foundry</b>.</p>
       <p>The <b>back room</b> sells tricks. Your sleeve holds two.</p>
       <p>Tricks add <b>heat</b>. The House may catch you and void your hand. Heat drops by one each table.</p>`],
    ['Run', 'Face the dealer', 'Every third table', `<img src="${artURL('house-eye.webp')}" alt="">`, 'Boss table', 'Read the boss’s rule before you sit.',
      `<p>Pick a <b>side bet</b> or pass. After High Stakes you can book a guest rival at the cashier.</p>
       <p>Bosses offer a <b>gambit</b> instead. Trade a hand for better odds, give up Rides to boost short hands, or raise the target for cash and Scrip.</p>
       <p>Earn at least <b>3 Scrip</b> per table. Buy decks and sign clauses in the Gambler’s case.</p>
       <p>Beat a boss to find a river crossing. Open the Drowned Register in your case. Six signatures earn a duel.</p>`]
  ];
  return `<h2 id="guideTitle">House rules</h2>
    <div class="guide-tabs" role="tablist" aria-label="Chapters">${chapters.map(([tab],i) =>
      `<button role="tab" id="guideTab${i}" aria-selected="${!i}" tabindex="${i ? -1 : 0}" aria-controls="leaf${i}">${tab}</button>`).join('')}</div>
    <div class="rules">${chapters.map(([,heading,label,art,result,note,copy],i) =>
      `<div class="guide-leaf" role="tabpanel" id="leaf${i}" aria-labelledby="guideTab${i}" ${i ? 'hidden' : ''}>
        <figure><figcaption>${label}</figcaption><div aria-hidden="true">${art}</div><strong>${result}</strong><em>${note}</em></figure>
        <div class="guide-copy"><h3>${heading}</h3>${copy}</div>
      </div>`).join('')}</div>`;
})();

for (const name of ['Sound', 'Music']) {
  const button = $('#title' + name);
  button.append($('#btn' + name + ' svg').cloneNode(true));
  button.onclick = () => $('#btn' + name).click();
}
$('#titleCase').onclick = () => visitCase();
$('#journey').onclick = () => visitCase(true);
function syncToggles() {
  for (const [name, on] of [['Sound', !Sound.muted], ['Music', Sound.musicOn]]) {
    const button = $('#title' + name);
    button.classList.toggle('off', !on);
    button.setAttribute('aria-pressed', String(on));
    $('#btn' + name).setAttribute('aria-pressed', String(on));
  }
  $('#btnSound').classList.toggle('off', Sound.muted);
  $('#btnMusic').classList.toggle('off', !Sound.musicOn);
}
function beginMatch(day) {
  if (S.screen !== 'title' || overlayOpen()) return;
  beginRun(false, Midnight.start(day));
}

async function finishMatch() {
  busy = true;
  const { day, par, ghost } = S.match;
  const award = ghost ? {} : { ...Campaign.recordMatch(day, S.take, par), ...Midnight.describe(day) };
  const score = S.take, hands = S.round.history;
  const win = score > par;
  const animated = window.Triumph?.play('match', {take:score, target:par, rival:S.match.rival, quick:quickDeal});
  if (win) {
    Sound.win(); Eye.mood('shut', 1500);
    if (!animated) { stampNote('paid', 1000); FX.coins(48); }
  } else {
    Sound.lose(); Eye.mood('smug', 1300);
  }
  if (!animated) Pop.banner(win ? 'Match won' : score === par ? 'Dead heat' : S.match.rival + ' wins',
    score + ' against ' + par, win ? 'gold' : 'red', 1400);
  await pace(1400, 900);
  Phys.block(true); $('#root').inert = true;
  const wire = Wire.write(day, S.round.moves);
  const action = await MatchUI.result({ ...S.match, ...award, score, hands, wire, moves:S.round.moves });
  $('#root').inert = false; Phys.block(false); busy = false;
  if (action === 'again' || action?.ghost) {
    newRun(false, action?.ghost ? action : ghost ? S.match : Midnight.start(day));
    return startTable();
  }
  toTitle();
}
function beginRun(duel = false, match = null, express = false) {
  if (S.screen !== 'title' || overlayOpen()) return;
  Sound.start(); Sound.click(); Sound.pack();   // a fresh deck, cellophane and all
  TitleBodies.forEach((b, i) => {
    b.hoverable = false;
    if (REDUCED || Flow.mobileApple) b.destroy();
    else {
      setTimeout(() => b.fall(rand(-300, 300), rand(-900, -500)), i * 40);
      setTimeout(() => b.destroy(), 1450);
    }
  });
  TitleBodies = [];
  newRun(duel, match, express);
  if (express) Express.open();
  else startTable();
}
$('#btnBegin').onclick = () => Seat.fresh();
async function showRules() {
  if (overlayOpen() || busy || pulling) return;
  Sound.click();
  const options = [[S.screen === 'title' ? 'Got it' : 'Resume', 'return', 'primary']];
  if (S.screen === 'shop') options.push(['Gambler’s case', 'case', 'go-home']);
  if (S.screen === 'play') options.push([S.rehearsal ? 'Exit replay' : S.match ? 'Leave match' : 'End run', 'leave', 'go-home']);
  const canSave = !S.match && !S.duel && !S.stats.express && S.screen !== 'title' && Seat.active;
  const hold = canSave ? `<button class="seat-save" data-answer="save" id="btnSaveSeat">${Seat.persistent ? 'Save &amp; leave' : 'Hold seat'}</button>` : '';
  const rules = modal(RULES + hold, options, 'rules-panel', 'return');
  const button = document.createElement('button');
  button.id = 'quickDeal';
  button.title = 'Shorter reveals and faster scoring';
  function update() {
    button.textContent = 'Quick deal · ' + (quickDeal ? 'On' : 'Off');
    button.setAttribute('aria-pressed', String(quickDeal));
  }
  update();
  button.onclick = () => {
    quickDeal = !quickDeal;
    try { localStorage.setItem('sevens.quick', quickDeal ? '1' : '0'); } catch {}
    Sound.click();
    update();
  };
  $('#modalPanel .panel-btns .primary').after(button);
  $('#menuBacks').hidden = !Press.ready();
  window.Practice?.offer();
  window.Settings?.offer();
  window.Beyond?.rules();
  const panel = $('#modalPanel');
  const tabs = [...panel.querySelectorAll('[role=tab]')];
  const pages = panel.querySelector('.rules');
  const dialog = $('#modal');
  dialog.setAttribute('aria-labelledby', 'guideTitle');
  if (S.screen !== 'title') $('#guideTitle').textContent = 'Paused';
  function select(tab) {
    tabs.forEach((t,i) => {
      t.tabIndex = t === tab ? 0 : -1;
      t.setAttribute('aria-selected', String(t === tab));
      pages.children[i].hidden = t !== tab;
    });
    pages.scrollTop = 0;
    tab.focus({ preventScroll:true });
    Sound.click();
  }
  tabs.forEach(tab => { tab.onclick = () => select(tab); });
  panel.onkeydown = e => {
    if (e.key === 'Tab' && !e.shiftKey && e.target === panel.lastElementChild) {
      e.preventDefault();
      tabs.find(t => t.tabIndex === 0).focus();
      return;
    }
    if (e.target.matches('button') && (e.key === 'Enter' || e.code === 'Space')) {
      e.stopPropagation();
      if (e.repeat) e.preventDefault();
    }
    const i = tabs.indexOf(e.target);
    if (i < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    // The shared modal trap counts even the inactive tabs as buttons.
    if (e.key === 'Tab' && e.shiftKey) {
      e.preventDefault();
      (panel.querySelector('.receiver-open') || panel.querySelector('.panel-btns :last-child')).focus();
      return;
    }
    const next = { ArrowLeft:i-1, ArrowRight:i+1, Home:0, End:tabs.length-1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    select(tabs[(next + tabs.length) % tabs.length]);
  };
  const action = await rules;
  panel.onkeydown = null;
  dialog.setAttribute('aria-labelledby', 'modalPanel');
  if (action === 'save') return Seat.leave();
  if (action === 'case') return visitCase();
  if (action === 'backs') return Press.open();
  if (action !== 'leave') return;
  if (S.rehearsal) return Crossroads.leave();
  if (!S.match && !S.stats.express) return retireRun();
  const leave = await modal(
    `<div class="kicker-line">${S.stats.express ? "Midnight Express" : "Midnight Match"}</div><h2>Leave the table?</h2>
      <p>Your unfinished score will be discarded. You can play this deal again for free.</p>`,
    [['Stay', false, 'primary'], ['Back to title', true, '']], 'end-panel', false);
  if (leave) toTitle();
}
$('#btnTitleRules').onclick = () => { Sound.start(); showRules(); };
$('#btnRules').onclick = showRules;
// Chromium may suppress a compatibility click on the first tap after a
// card drag. Stand on an in-bounds touch release. stand() disables the
// button immediately, so a later generated click cannot bank a second time.
const standButton = $('#btnStand');
standButton.onclick = e => { if (e.pointerType !== 'touch' || e.detail === 0) actStand(); };
standButton.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch' || !e.isPrimary || standButton.disabled) return;
  standButton.setPointerCapture(e.pointerId);
});
standButton.addEventListener('pointerup', e => {
  if (!standButton.hasPointerCapture(e.pointerId) || standButton.disabled) return;
  if (standButton.contains(document.elementFromPoint(e.clientX, e.clientY))) actStand();
});
$('#btnRide').onclick = () => actRide();
$('#btnHit').onclick = e => { if (e.detail === 0) actHit(); };
$('#btnHit').addEventListener('pointerdown', e => { if (busy || e.button !== 0 || !e.isPrimary) return; hitHeld = true; actHit(); });
addEventListener('pointerup', () => { hitHeld = false; });
addEventListener('pointercancel', () => { hitHeld = false; });
addEventListener('blur', () => { hitHeld = false; });
$('#btnPocket').onclick = actPocket;
$('#btnPeek').onclick = actPeek;
$('#btnDeck').onclick = () => { if (S && S.screen !== 'title' && !busy) { Sound.click(); showDeck(); } };
$('#shoe').onclick = () => { if (S && S.screen === 'play' && !busy) { Sound.click(); showDeck(); } };
$('#btnSound').onclick = () => { Sound.start(); Sound.toggle(); syncToggles(); };
$('#btnMusic').onclick = () => { Sound.start(); Sound.toggleMusic(); syncToggles(); };
$('#btnReroll').onclick = () => {
  if (pulling || busy || overlayOpen() || S.screen !== 'shop') return;
  if (S.cash < S.shop.reroll) return Sound.deny();
  S.cash -= S.shop.reroll++;
  Sound.shuffle();
  // restock re-deals whichever room you're standing in
  if (S.shop.room === 'back') { clearShopBodies('fall', 'back'); stockTricks(); } else stock();
};
$('#btnNext').onclick = () => { Sound.click(); nextTable(); };
$('#sellBtn').onclick = () => sellCharm();
document.addEventListener('pointerdown', () => Sound.start());
/* ---------------- punch dial: one knob for how hard every hit lands ---------------- */
const Dial = {
  sync() { $('#punchRange').value = PUNCH; $('#punchVal').textContent = PUNCH.toFixed(1) + '×'; },
  toggle() { const d = $('#punchDial'); d.hidden = !d.hidden; this.sync(); },
  async test(big) {
    Sound.start();
    const suit = pick(SUITS), rank = 1 + Math.floor(Math.random() * 10);
    const x = V.W / 2 + 160 + rand(-120, 120), y = V.H / 2 - 30;
    const b = cardBody({ id: uid++, kind: 'num', rank, suit }, x, y + 260, { r: rand(-8, 8), s: 0.85 });
    b.hoverable = false; b.z = 860; b.to(x, y, rand(-4, 4), 1);
    Sound.slide(); await sleep(330);
    if (big) { b.trem = 3; Sound.heartbeat(0.7); await sleep(420); b.trem = 0; }
    await windUp(b);
    Sound.flip(big); await b.flipTo(1, big ? 0.2 : 0.16);
    slamFX(b, suit, { big, esc: big ? 0.6 : 0, p: big ? 0.5 : 0 });
    Pop.badge('+' + rank, b.x, b.y - CH * 0.62, 'chips');
    await sleep(900); b.fall();
  },
};
$('#punchRange').oninput = e => { PUNCH = +e.target.value; try { localStorage.setItem('sevens.punch', PUNCH); } catch {} Dial.sync(); };
$('#punchTest').onclick = () => Dial.test(false);
$('#punchRisky').onclick = () => Dial.test(true);
Dial.sync();

// A pointer click leaves focus on Hit. Enter should still bank the hand.
let tabbing = false;
document.addEventListener('pointerdown', () => { tabbing = false; }, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Tab') tabbing = true;
  if ($('#root').inert || window.MatchUI?.isOpen() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.key === 'Enter' || e.code === 'Space') && tabbing && e.target.matches('button') && !e.repeat) return;
  if ((e.code === 'Backquote' || e.key === '`') && !e.repeat) { e.preventDefault(); Dial.toggle(); return; }
  Sound.start();
  if (e.code === 'Space' && e.repeat) { e.preventDefault(); return; }
  if (e.repeat) return;
  if (overlayOpen()) {
    if (e.key === 'Tab') {
      const focusable = [...document.querySelectorAll('.overlay.on :is(button:enabled,[tabindex="0"])')].filter(el => el.getClientRects().length);
      const i = focusable.indexOf(document.activeElement);
      if (i < 0 || (e.shiftKey ? i === 0 : i === focusable.length - 1)) {
        e.preventDefault();
        focusable.at(e.shiftKey ? -1 : 0)?.focus();
      }
      return;
    }
    if (e.key === 'Escape') {
      if ($('#deckModal').classList.contains('on') && deckClose) { e.preventDefault(); Sound.click(); deckClose(); }
      else if (modalEsc) { e.preventDefault(); modalEsc(); }
      return;
    }
    if (e.key === 'Enter' || e.code === 'Space') {
      const b = document.querySelector('.overlay.on .btn.primary:not(:disabled)');
      if (b) { e.preventDefault(); b.click(); }
    }
    return;
  }
  if (!S || S.screen !== 'play') return;
  if (e.code === 'Space') { e.preventDefault(); if (!busy) { hitHeld = true; actHit(); } }
  else if (e.key === 'Enter' || e.key === 's') { e.preventDefault(); actStand(); }
  else if (e.key === 'd') $('#btnDeck').click();
  else if (e.key === 'p') actPeek();
  else if (e.code === 'KeyB') actPocket();
  else if (e.code === 'KeyC') Playcraft.call();
  else if (e.code === 'KeyL' && longReady()) actLongRide();
  else if (e.code === 'KeyI') Playcraft.inspect();
  else if (e.key === 'Escape') showRules();
  else if (e.key === 'r' || e.key === 'R') actRide();
});
document.addEventListener('keyup', e => { if (e.code === 'Space') hitHeld = false; });
addEventListener('resize', () => {
  const oldWidth = V.W, oldHeight = V.H, oldScale = V.s;
  fitStage();
  if (!S || S.screen !== 'title' && (V.W === oldWidth && V.H === oldHeight &&
      (S.screen !== 'play' || V.s === oldScale))) return;
  if (S.screen === 'title') {
    if (V.W !== oldWidth || V.H !== oldHeight || !TitleBodies.length) buildTitle();
    else {
      const a = posOf($('#fanAnchor'));
      TitleBodies.forEach((b,i) => { const p = titlePose(i, a.h); b.to(a.cx + p.x, a.cy + p.y, p.r); });
    }
  }
  if (S.hand) layoutRow();
  layoutRack();
  layoutSleeve();
  for (const {it, b} of ShopBodies) {
    const p = posOf(it.el.querySelector('.item-card'));
    b.to(p.cx, p.cy, 0, stockScale(b, p));
  }
  Board.layout({ field: posC('#field') });
});

fitStage();
// While the title sits idle, wake the sound card and decode the first table's art, so dealing in is
// instant. (Waking the sound card blocks for half a second or more on some Macs; on the first click
// it used to land right as the table slid in.)
{
  const idle = fn => window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 100);
  setTimeout(() => idle(() => {
    // Keep the SVG pips lazy and unlock audio in the tap handler on iOS.
    if (Flow.mobileApple) return;
    idle(() => Sound.prepare());
    if (navigator.connection?.saveData || document.hidden) return;
    bakeSuits(idle);
  }), 1400);
}
newRun(); syncToggles(); showBest(); refreshRiver(); show('title'); startTable.venue = undefined;
document.fonts && document.fonts.ready.then(() => { if (S.screen === 'title') buildTitle(); });
setTimeout(() => { if (!TitleBodies.length && S.screen === 'title') buildTitle(); }, 1200);

;
// The case opens over any table. Campaign owns the save and the next run's terms.
'use strict';
window.CaseUI = (() => {
  const roman = ['I','II','III','IV','V','VI','VII'];
  const paths = {
    back: 'M28 16H4M14 6 4 16l10 10',
    ticket: 'M2 6h28v20H2zM5 12l3-3h16l3 3v8l-3 3H8l-3-3zM13 12h6l-4 8',
    check: 'M4 17l8 8L28 7',
    moon: 'M20 4a12.5 12.5 0 1 0 8 17A10.5 10.5 0 0 1 20 4z',
    lock: 'M6 14h20v14H6zM10 14V9a6 6 0 0 1 12 0v5M16 19v4',
    book: 'M3 5q8-2 13 2 5-4 13-2v20q-8-2-13 2-5-4-13-2zM16 7v20M7 11l5 1m-5 5 5 1m8-6 5-1m-5 7 5-1',
  };
  const icon = name => `<svg aria-hidden="true" class="gc-icon" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`;
  let dialog, options, selected, page, reading, timer;
  const find = selector => dialog.querySelector(selector);
  const action = name => find(`[data-action="${name}"]`);
  const deck = id => Campaign.pack(id);

  function create() {
    dialog = document.createElement('dialog');
    dialog.id = 'gamblersCase';
    dialog.setAttribute('aria-labelledby','gc-title');
    dialog.innerHTML = `<div class="gc-layout">
      <header class="gc-head">
        <button autofocus data-action="exit">${icon('back')}<span></span></button>
        <h1 id="gc-title"></h1><div class="gc-purse"></div>
      </header>
      <div class="gc-board">
        <div class="gc-side">
          <div class="gc-tray"></div>
          <div class="gc-hinge" aria-hidden="true"></div>
        </div>
        <div class="gc-side"><div class="gc-pocket">
          <article class="gc-folio" aria-live="polite"></article>
        </div></div>
      </div>
      <div class="gc-toast" role="status"></div>
    </div>`;
    document.body.append(dialog);
    dialog.addEventListener('click', click);
    dialog.addEventListener('keydown', keydown);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      Sound.click();
      if (reading) switchView(false);
      else close();
    });
  }

  function open(config = {}) {
    if (!dialog) create();
    if (dialog.open) return;
    options = config;
    action('exit').querySelector('span').textContent = options.returnLabel || 'Back';
    selected = Campaign.state().deck;
    switchView(!!options.ledger);
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function close(result) {
    notify('');
    dialog.close();
    options.onClose?.(result);
  }

  function notify(text) {
    clearTimeout(timer);
    find('.gc-toast').textContent = text;
    if (text) timer = setTimeout(() => notify(''), 2300);
  }

  function switchView(ledger) {
    reading = ledger;
    page = Campaign.state().chapter;
    find('#gc-title').textContent = ledger ? 'The Black Ledger' : 'Gambler’s Case';
    dialog.classList.toggle('gc-reading', ledger);
    notify('');
    render();
    dialog.scrollTop = 0;
    if (dialog.open) action(ledger ? 'decks' : 'ledger').focus({preventScroll:true});
  }

  function keydown(event) {
    event.stopPropagation();
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.repeat && ['Enter','Escape',' '].includes(event.key)) event.preventDefault();
    if (event.key === 'Tab') {
      const buttons = dialog.querySelectorAll('button:enabled');
      if (event.target === buttons[event.shiftKey ? 0 : buttons.length-1]) {
        event.preventDefault();
        buttons[event.shiftKey ? buttons.length-1 : 0].focus();
      }
    }
    const step = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-3, ArrowDown:3 }[event.key];
    if (!step) return;
    const set = event.target.hasAttribute('data-clause') ? '[data-clause]' : reading ? '[data-chapter]' : '[data-deck]';
    const list = [...dialog.querySelectorAll(set+':enabled')];
    if (!list.includes(event.target)) return;
    event.preventDefault();
    const delta = set === '[data-deck]' ? step : Math.sign(step);
    list[(list.indexOf(event.target)+list.length+delta)%list.length].click();
  }

  function click(event) {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const { action: cmd, deck: id, chapter, clause } = button.dataset;
    Sound.click();
    if (cmd === 'register') return Hollows.register(null, () => {
      selected = Campaign.state().deck;
      render();
    });
    if (cmd === 'exit') return close();
    if (cmd === 'ledger' || cmd === 'decks') return switchView(cmd === 'ledger');
    if (cmd === 'duel') return close('duel');
    if (cmd === 'retire' && options.canRetire) return close('retire');
    if (cmd === 'witness') {
      selected = button.value;
      switchView(false);
      find(`[data-deck="${selected}"]`).focus({preventScroll:true});
      return;
    }
    notify('');
    let focus;
    if (id) {
      selected = id;
      focus = `[data-deck="${id}"]`;
    } else if (clause) {
      Campaign.setClause(clause === 'none' ? null : clause);
      focus = `[data-clause="${clause}"]`;
    } else if (chapter != null) {
      page = Number(chapter);
      focus = `[data-chapter="${chapter}"]`;
    } else if (['buy','choose','prestige'].includes(cmd)) {
      const changed = Campaign[cmd](selected);
      if (changed) {
        if (cmd !== 'choose') Sound.buy();
        notify(deck(selected).name + (cmd === 'prestige' ? ' · Prestige raised' : ' · Ready for the next run'));
      } else notify('Your balance changed. Check the case again.');
      focus = `[data-deck="${selected}"]`;
    } else return;
    render();
    find(focus).focus({preventScroll:true});
  }

  function render() {
    const state = Campaign.state();
    find('.gc-purse').innerHTML = `${icon('ticket')}${state.scrip} Scrip${state.persistent === false ? '<small>Session only</small>' : ''}`;
    if (reading) return ledger(state);
    const d = deck(selected);
    const active = state.deck === selected;
    const owned = state.owned.includes(selected);
    const signed = state.signed.includes(selected);
    const ready = state.signed.length === Campaign.decks.length;
    const clause = Campaign.clauses.find(c => c.id === state.clause);
    const backs = ['coin','flame','eye','key','coin','flame'];
    // Keep cards mounted during inspection so the fan can settle under the pointer.
    const tray = find('.gc-tray');
    const key = [state.deck, state.finds.length, ...state.owned, '|', ...state.signed, ...Object.values(state.prestige)].join('/');
    if (tray.dataset.stock === key && find('.gc-packs')) {
      tray.querySelectorAll('[data-deck]').forEach(button =>
        button.setAttribute('aria-pressed', String(button.dataset.deck === selected)));
    } else {
      tray.dataset.stock = key;
      tray.innerHTML = `<div class="gc-packs" role="group" aria-label="Inspect a starting deck">
      ${Campaign.decks.map((item,i) => {
        const equipped = item.id === state.deck;
        const locked = !state.owned.includes(item.id);
        const mark = state.signed.includes(item.id);
        const badge = equipped ? 'Equipped' : locked ? item.cost + ' Scrip' : mark ? 'Signed' : 'Owned';
        return `<button class="gc-pack ${locked?'locked':''} ${equipped?'equipped':''}" data-deck="${item.id}"
          aria-pressed="${item.id === selected}" style="--gc-color:${item.color}">
          <span class="gc-assembly">
            <span class="gc-under" style="background-image:url(${assetURL('art/back.webp')})"></span>
            <span class="gc-under" style="background-image:url(${assetURL(`art/house-${backs[i]}.webp`)})"></span>
            <span class="gc-cover">
              <span class="gc-seal"><img src="${assetURL(item.art)}" draggable="false" alt=""></span>
              <span class="gc-pack-name">${item.name}</span>
            </span>
            <span class="gc-band">${icon(locked?'lock':'check')}${badge}</span>
            ${mark ? `<span class="gc-wax" aria-label="Signed, prestige ${state.prestige[item.id]}">${state.prestige[item.id] || '★'}</span>` : ''}
          </span>
        </button>`;
      }).join('')}
    </div>
    <div class="gc-logbooks"><button class="gc-turn" data-action="ledger">${icon('book')} Black Ledger
      <span>${state.signed.length} / 6</span><b>›</b></button>
    <button class="gc-turn" data-action="register">${icon('moon')} Drowned Register
      <span>${state.finds.length} / ${Hollows.count}</span><b>›</b></button></div>`;
    }
    const choose = owned
      ? active ? `<div class="gc-equipped">${icon('check')} Equipped for next run</div>` : '<button class="gc-main" data-action="choose">Equip deck</button>'
      : `<button class="gc-main" data-action="buy" ${state.scrip < d.cost ? 'disabled' : ''}>Buy &amp; equip · ${d.cost} Scrip</button>`;
    find('.gc-folio').innerHTML = `
      <div class="gc-entry">
        <div class="gc-kicker">${d.secret ? "Drowned Register" : "Deck " + roman[Campaign.decks.indexOf(d)]} · ${d.rival}</div>
        <h2>${d.name}</h2>
        <p class="gc-quote">${d.quote || '“One more passenger than the manifest shows.”'}</p>
        <p class="gc-desc">${d.desc}</p>
      </div>
      <div class="gc-feat">
        <h3>${d.secret ? 'Secret deck · No witness' : signed ? 'Marker signed' : 'Earn the signature with this deck'}</h3>
        <p>${signed ? d.rival + ' · ' : ''}${d.feat}</p>
      </div>
      <div class="gc-decision">${choose}
        ${!owned && state.scrip < d.cost ? '<small>Finish tables to earn Scrip.</small>' : ''}
        ${ready && !d.secret ? `<button data-action="prestige" title="Gild the cards and raise this deck’s wax seal number. Prestige is decorative." ${state.scrip < Campaign.prestigeCost ? 'disabled' : ''}>Prestige ${state.prestige[selected]} · Raise for ${Campaign.prestigeCost} Scrip</button>` : ''}
      </div>
      <div class="gc-terms">
        <h3>Optional clause · Next run</h3>
        <div class="gc-clauses">${[{id:'none',name:'None'},...Campaign.clauses].map(c =>
          `<button data-clause="${c.id}" title="${c.desc || 'Play without a handicap'}" aria-pressed="${(state.clause || 'none') === c.id}">${c.name}</button>`).join('')}</div>
        <p>${clause ? clause.desc + ' <strong>+' + clause.bonus + ' Scrip per win.</strong>' : 'Choose a handicap to earn extra Scrip per win.'}</p>
        ${options.canRetire ? '<small>Changes apply next run. <button data-action="retire">End run…</button></small>'
          : options.readOnly ? '<small>Changes take effect on your next run.</small>' : ''}
      </div>`;
  }

  function ledger(state) {
    const entry = Campaign.chapters[page];
    const stats = state.stats;
    find('.gc-tray').innerHTML = `
      <nav class="gc-index" aria-label="Chapters">${Campaign.chapters.map((ch,i) =>
        `<button data-chapter="${i}" aria-current="${page === i ? 'page' : 'false'}" ${i > state.chapter ? 'disabled' : ''}>
          <span>${roman[i]}</span>${i > state.chapter ? 'Sealed' : ch.title}
          ${i < state.chapter ? icon('check') : i === state.chapter ? '<em>Current</em>' : icon('lock')}
        </button>`).join('')}</nav>
      <div class="gc-witnesses" role="group" aria-label="Inspect a rival’s deck">
        ${Campaign.decks.map(d => `<button data-action="witness" value="${d.id}"
          aria-label="${d.rival}, ${state.signed.includes(d.id) ? 'signed' : 'unsigned'}. Inspect ${d.name}"
          class="${state.signed.includes(d.id) ? 'gc-signed' : ''}">${d.rival}</button>`).join('')}
      </div>
      <button class="gc-turn" data-action="decks">${icon('back')} Back to decks<span>${state.signed.length} / 6 signed</span></button>`;
    const last = page === Campaign.chapters.length-1;
    find('.gc-folio').innerHTML = `
      <div class="gc-entry">
        <div class="gc-kicker">Chapter ${roman[page]}</div>
        <h2>${entry.title}</h2>
        <p class="gc-story">${entry.text}</p>
      </div>
      <div class="gc-feat">
        <h3>${page < state.chapter ? 'Completed' : 'Objective'}</h3>
        <p>${last && !stats.duels && state.deck === 'glass' ? 'Bank 77 points. Spyglass leaves you two hands.' : entry.objective}</p>
      </div>
      ${last ? `<div class="gc-decision">
        <p>${deck(state.deck).name} · ${state.deck === 'glass' ? '2' : '3'} hands · No clauses</p>
        ${options.readOnly ? '<small>Play the Last Wager from the title screen.</small>' : '<button class="gc-main" data-action="duel">Last Wager</button>'}
      </div>` : ''}
      <div class="gc-record"><span>${stats.tables} tables</span><span>${stats.wins} wins</span>
        <span>${stats.duels} duels won</span></div>`;
  }

  return {open, isOpen: () => !!dialog?.open};
})();

;
'use strict';

// Short, contextual instructions on the felt. Read the same visible score
// as the player, including the question marks at Madame Smoke's table.
(() => {
  const add = (where, cls) => {
    const el = document.createElement('div');
    el.className = cls;
    document.querySelector(where).append(el);
    return el;
  };
  const decision = add('#playArea', 'deal-note');
  decision.setAttribute('role', 'status');
  const stand = $('#btnStand small');
  const bank = document.createElement('span');
  stand.replaceChildren(bank);
  $('#btnHit small').innerHTML = 'Draw one';
  $('#table .legend span').textContent = 'Hold Hit to lift a corner';
  const shoe = $('#shoe');
  shoe.title = 'Drag onto the felt to deal. Tap to count the deck.';
  shoe.setAttribute('role', 'button');
  shoe.setAttribute('aria-label', 'View your deck');
  shoe.tabIndex = 0;
  shoe.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.code !== 'Space') return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat && !overlayOpen()) shoe.click();
  });
  $('#btnStand').setAttribute('aria-keyshortcuts', 'Enter');
  $('#btnHit').setAttribute('aria-keyshortcuts', 'Space');
  $('#btnRide').setAttribute('aria-keyshortcuts', 'R');
  const fitNumber = (sel, max, width) => {
    const el = $(sel), text = el.textContent;
    const n = text.replace(/[.,]/g, '').length + (text.match(/[.,]/g) || []).length * .48;
    el.style.fontSize = Math.min(max, Math.floor(width / Math.max(1, n))) + 'px';
  };
  window.refreshTablePrint = () => {
    fitNumber('#cash', 44, 173);
    if (S.screen !== 'play') return;
    const hand = S.hand;
    const amount = $('#payout').textContent;
    const canStand = !!hand?.nums.length && !scoring;
    const shown = canStand && amount !== '?';
    const wins = shown && $('#payoutBox').classList.contains('hot');
    const opening = hand && !hand.row.length;
    txt('#table .legend span', opening ? 'Drag from the shoe to deal' : 'Hold Hit to lift a corner');
    const ratio = C('bell') ? 3 : 2;
    $('#btnRide').setAttribute('aria-label', 'Let it ride. ' + S.rideLeft + ' left. Draw once, then stand for ×' + ratio);
    let line = '';
    if (hand && !busy && !scoring && hand.row.length <= 7) {
      if (opening) line = window.Passages?.triples() ? 'Pairs pay +5. A third match busts.' : 'Stand to bank chips × odds. A pair busts the hand.';
      else if (wins) line = S.match ? 'Stand to build your lead' : 'Stand now to beat the house';
      else if (!canStand) line = 'Hit to draw a number card before you stand.';
      else if (new Set(hand.nums.map(n => n.rank)).size === charlieNeed() - 1) line = 'One new value for a Charlie';
      else if (S.round.gambit === 'steady' && hand.nums.length === 3) line = 'A fourth number loses ×1.5';
      else if (S.round.gambit === 'steady' && hand.nums.length <= 2) line = 'Two or three numbers pay ×1.5';
      else if (rideReady()) line = 'Ride ×' + ratio + ' or call the next suit';
      else if (hand.nums.length < 3 && S.rideLeft) line = 'Ride unlocks at three numbers.';
      else if (hand.nums.length && shielded(hand)) line = 'Insured against one pair.';
    }
    decision.classList.toggle('opening', !!opening);
    decision.classList.toggle('good', wins);
    txt(decision, line);
  };
})();

;
'use strict';

// The two printed faces and four cut edges turn on Body's existing hinge.
// Keep all motion on the spring clock so a freeze also arrests the reflection.
window.CardDepth = (() => {
  const rad = Math.PI / 180;
  const materials = new WeakMap();
  function layer(parent, cls) {
    const el = document.createElement('i');
    el.className = cls;
    el.setAttribute('aria-hidden', 'true');
    parent.appendChild(el);
    return el;
  }
  // The raised layer and its shadow share the original glyph outlines.
  // Keep the bevel still, and pan only the hot spot in the metallic ink.
  let plateId = 0;
  function gild(front) {
    const numeral = front.querySelector('.folio-plate .numeral') || front.querySelector('.numeral');
    if (!numeral) return null;
    const ink = numeral.querySelector('.nm-ink');
    if (!ink) return null;
    const id = 'plate-' + ++plateId;
    const rare = front.matches('[class*="enh-"]');
    numeral.insertAdjacentHTML('afterbegin', `<defs>
      <linearGradient id="${id}" x1="0" x2="1" y1="0" y2=".48">
        <stop offset=".18" stop-color="var(--sc)"/>
        <stop offset=".38" stop-color="var(--sc)"/>
        <stop offset=".45" stop-color="${rare ? '#fffde8' : 'color-mix(in srgb,var(--sc),white 53%)'}"/>
        <stop offset=".48" stop-color="var(--sc)"/>
        <stop offset=".65" stop-color="color-mix(in srgb,var(--sc),black 22%)"/>
        <stop offset=".85" stop-color="var(--sc)"/>
      </linearGradient>
    </defs>`);
    const bevel = ink.cloneNode(true);
    bevel.setAttribute('class','nm-bevel');
    bevel.setAttribute('aria-hidden','true');
    ink.after(bevel);
    ink.style.fill = 'url(#' + id + ')';
    return numeral.querySelector('linearGradient');
  }
  function mount(body) {
    const { flipEl, artEl, shEl } = body;
    const front = flipEl.querySelector('.c-front');
    const charm = front.classList.contains('charm');
    flipEl.classList.add('cut-stock');
    flipEl.classList.toggle('cut-stamp', charm);
    for (const side of ['left', 'right', 'top', 'bottom']) layer(flipEl, 'cut-edge cut-' + side);

    if (!charm) {
      for (const corner of ['nw', 'ne', 'se', 'sw']) layer(flipEl, 'cut-edge cut-corner cut-' + corner);
    }

    // The back art already clips to the fold as the corner peels up.
    layer(artEl, 'varnish');
    layer(front, 'varnish');

    // This wrapper carries the offset and opacity. Its child projects
    // the actual tilted rectangle onto the table before the blur is applied.
    const offset = document.createElement('div');
    offset.className = 'cast-offset';
    shEl.replaceWith(offset);
    offset.appendChild(shEl);
    const contact = layer(offset, 'cast-contact');
    // Curve the opening fan toward the player. Individual rotations add
    // to the spring's X tilt and Y flip without replacing its transforms.
    const index = TitleBodies.indexOf(body);
    const fan = !REDUCED && index >= 0;
    const pitch = fan ? 8 : 0;
    const yaw = fan ? (index - 2) * -5 : 0;
    if (fan) {
      body.tiltEl.style.rotate = 'x ' + pitch + 'deg';
      flipEl.style.rotate = 'y ' + yaw + 'deg';
    }
    const mat = { front, pigment:gild(front), offset, contact, shadow: shEl, stock: flipEl, pitch, yaw };
    materials.set(body, mat);
    return mat;
  }
  function render(body, hovered, pitch, yaw, rotation, height) {
    if (!body.flipEl || !body.artEl || !body.shEl) return;
    const m = materials.get(body) || mount(body);
    // A rubber stamp replaces the entire front, including its finish.
    if (!m.front.parentNode) {
      m.front = m.stock.querySelector('.c-front');
      layer(m.front, 'varnish');
      m.pigment = gild(m.front);
      m.x = m.shine = m.fixed = undefined;
    }
    // The hinge keeps its exact 3D rotation. Fewer samples are needed
    // for the softer shadows and reflected lamp than the printed face.
    const level = Flow.level;
    const quantum = level===0 ? .25 : level===1 ? 1 : 3;
    const x = Math.round((pitch + m.pitch) / quantum)*quantum;
    const y = Math.round((yaw + m.yaw) / quantum)*quantum;
    const turn = Math.round(rotation);
    const lift = level===2 ? Math.round(height/2)*2 : Math.round(height*2)/2;
    const folded = body.peel > .005;
    if (m.folded !== folded) {
      m.folded = folded;
      m.stock.classList.toggle('folded', folded);
      m.offset.classList.toggle('folded', folded);
    }
    const changed = m.level!==level || m.reduced!==REDUCED;
    if (!changed && m.x === x && m.y === y && m.turn === turn && m.lift === lift && m.hovered === hovered) return;
    m.level=level; m.reduced=REDUCED;
    m.x = x; m.y = y; m.turn = turn; m.lift = lift; m.hovered = hovered;
    const sx = Math.sin(x * rad), cx = Math.cos(x * rad);
    const sy = Math.sin(y * rad), cy = Math.cos(y * rad);
    const sin = Math.sin(turn * rad), cos = Math.cos(turn * rad);

    // A broad lamp above and left. Rotate the light into the card's frame,
    // then project the two local axes onto the table along its rays.
    const dx = .17 * cos + .42 * sin, dy = .42 * cos - .17 * sin;
    const axes = [cy - dx * cx * sy, (sx - dy * cx) * sy, dx * sx, cx + dy * sx];
    // Hold the lowest corner above the surface. The tight shadow fades
    // quickly as the card lifts, leaving the softer pool from the lamp.
    const clearance = Math.abs(cx * sy) * body.w / 2 + Math.abs(sx) * body.h / 2;
    const z = 3 + Math.max(lift, clearance);
    const projection = 'matrix(' + axes.map(n => n.toFixed(3)).join(',') + ',0,0)';
    m.offset.style.transform = 'translate(' + (dx*z).toFixed(1) + 'px,' + (dy*z).toFixed(1) + 'px)';
    m.shadow.style.transform = m.contact.style.transform = projection;
    // A tilted card stays dark along the edge that touches a lower leaf.
    // Pull the contact impression towards that edge as its opposite rises.
    const gap = Math.max(0, lift - clearance);
    m.contact.style.opacity = Math.exp(-gap / 12 - clearance / 50).toFixed(2);
    m.contact.style.translate = (sy * cy * 6).toFixed(1) + 'px ' + (-sx * 6).toFixed(1) + 'px';
    m.shadow.style.opacity = (.76 - Math.min(.45, z * .005)).toFixed(2);

    // Follow the normal of whichever side is visible. As the card goes
    // edge-on the reflection slips off the paper and the cut edge catches it.
    // Light mode keeps the lacquer in one position. Repainting an SVG
    // gradient and five inherited variables per frame costs more than the turn.
    if (level===2) {
      if (changed || !m.fixed) {
        m.pigment?.removeAttribute('gradientTransform');
        m.stock.style.setProperty('--edge-light','.45');
        m.stock.style.setProperty('--glint','42%');
        m.stock.style.setProperty('--gloss','.14');
        m.stock.style.setProperty('--shade','.035');
        m.stock.style.setProperty('--relief','0 0');
        m.fixed=true;
      }
      return;
    }
    m.fixed=false;
    // Relighting repaints the printed face, so a card in flight is relit about
    // twenty times a second. The pose above still follows every frame.
    const now = performance.now(), settled = !lift && x === Math.round(m.pitch / quantum)*quantum && y === Math.round(m.yaw / quantum)*quantum;
    if (!changed && !settled && !body.resting && now - m.lit < 48) { m.x = undefined; return; }
    m.lit = now;
    const facing = cy < 0 ? -1 : 1;
    const roll = sy * facing;
    const shine = REDUCED ? 42 : Math.round(33 + (roll - .45 * sx + dx * .34) * 144);
    if (m.pigment && cy > 0 && (changed || m.shine!==shine)) {
      m.shine=shine;
      m.pigment.setAttribute('gradientTransform', 'translate(' + ((shine-42)/80).toFixed(2) + ' 0)');
    }
    const gloss = REDUCED ? .13 : Math.min(.52, .13 + (hovered ? .06 : 0) + lift * .0037 + Math.abs(sy) * .34);
    const shade = .02 + Math.min(.32, .21 * (1 - Math.abs(cy * cx)) + Math.max(0, roll * dx - sx * dy) * .49);
    const style = m.stock.style;
    // The narrow cut catches light when the print turns away.
    style.setProperty('--edge-light', (.12 + Math.abs(sy) * .68).toFixed(2));
    style.setProperty('--glint', shine + '%');
    style.setProperty('--gloss', gloss.toFixed(2));
    style.setProperty('--shade', shade.toFixed(2));
    // Small relief shift on the high parts of the plate, opposite the depression.
    style.setProperty('--relief', REDUCED ? '0 0' : (roll * 3).toFixed(2) + 'px ' + (-sx * 3).toFixed(2) + 'px');
  }
  return { render };
})();

;
'use strict';

/* The dealer's tools. Orthographic projection in the same units as the
   stage, so the real, accessible DOM controls remain the hit targets. */
(() => {
  const root = $('#root'), cam = $('#cam');
  if (!window.loadThree || navigator.connection?.saveData || navigator.deviceMemory < 2) return;

  const quality = () => window.Flow?.level || 0;
  const levels = [
    {scale:1, max:1.4, pixels:2000000, cadence:1/36},
    {scale:.90, max:1.12, pixels:1050000, cadence:1/25},
    {scale:.78, max:.88, pixels:680000, cadence:1/18},
  ];

  async function setup() {
    const back = new Image();
    back.src = assetURL('art/back.webp');
    await Promise.all([window.loadThree(), back.decode(), document.fonts.ready]);
    const T = window.THREE;
    const canvas = document.createElement('canvas');
    canvas.id = 'tableDepth';
    canvas.setAttribute('aria-hidden', 'true');
    const antialias = quality() === 0;
    const gl = canvas.getContext('webgl2', { alpha:true, antialias, powerPreference:'low-power' });
    if (!gl) return;

    const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha:true, antialias });
    renderer.setClearColor(0, 0);
    // Yield between costly setup stages if they have already used most
    // of a frame. Keep the normal DOM shoe visible until the first paint.
    const yieldTask = () => window.scheduler?.yield?.() || new Promise(resolve=>setTimeout(resolve,0));
    let started = performance.now();
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(0, V.W, 0, -V.H, 1, 1500);
    camera.position.z = 900;
    const tau = Math.PI * 2, halfPi = Math.PI / 2;
    const key = new T.DirectionalLight(0xffefd2, 2.15);
    key.position.set(-3, 6, 7);
    const rim = new T.DirectionalLight(0xffe5bd, 1.8);
    rim.position.set(5, -2, 2);
    scene.add(key, rim, new T.HemisphereLight(0xfff5e4, 0xffe6d1, 1.45));

    function add(parent, obj, x, y, z) {
      parent.add(obj);
      obj.position.set(x, y, z);
      return obj;
    }
    const group = (parent, x = 0, y = 0, z = 0) => add(parent, new T.Group(), x, y, z);
    const mesh = (parent, geo, mat, x = 0, y = 0, z = 0) => add(parent, new T.Mesh(geo, mat), x, y, z);
    const finish = (color, specular = 0x14100c, shininess = 22, map = null) =>
      new T.MeshPhongMaterial({ color, specular, shininess, map });
    function painted(w, h, paint) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      paint(c.getContext('2d'), w, h);
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      return t;
    }
    // Make a bevelled solid, with UVs carried in the plane of the inlay.
    const blocks = new Map();
    function block(w, h, depth, radius, bevel) {
      const id = [w,h,depth,radius,bevel].join('/');
      if (blocks.has(id)) return blocks.get(id);
      const shape = new T.Shape();
      const l = w / 2 - bevel, b = h / 2 - bevel, r = Math.min(radius, b, l);
      shape.moveTo(-l + r, -b);
      shape.lineTo(l - r, -b); shape.quadraticCurveTo(l, -b, l, -b + r);
      shape.lineTo(l, b - r); shape.quadraticCurveTo(l, b, l - r, b);
      shape.lineTo(-l + r, b); shape.quadraticCurveTo(-l, b, -l, b - r);
      shape.lineTo(-l, -b + r); shape.quadraticCurveTo(-l, -b, -l + r, -b);
      const geo = new T.ExtrudeGeometry(shape, {
        depth: depth - 2 * bevel, bevelEnabled: !!bevel, bevelThickness: bevel,
        bevelSize: bevel, bevelSegments: 2, curveSegments: 4,
      });
      geo.translate(0, 0, bevel);
      const { position: pos, uv } = geo.attributes;
      for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + .5, pos.getY(i) / h + .5);
      blocks.set(id,geo);
      return geo;
    }
    // Contact prints are transparent gradients on the supporting surface.
    const shadowMap = painted(128, 128, ctx => {
      const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 64);
      g.addColorStop(0, '#140600ea'); g.addColorStop(.55, '#140600b4'); g.addColorStop(1, '#14060000');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    });
    const plane = new T.PlaneGeometry(1, 1);
    function shadow(parent, x, y, w, h, opacity = .8) {
      const m = new T.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity, depthWrite: false });
      const sh = mesh(parent, plane, m, x, y, -60);
      sh.scale.set(w, h, 1);
      return sh;
    }

    const brass = finish(0xd99a41, 0xffe78b, 24);
    const ebony = finish(0x22130e, 0x442413, 30);
    const paper = finish(0xf5eacb);
    const wood = finish(0xffffff, 0x61361c, 28, painted(512, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      ['#472114','#9c4622','#6a2a15','#381509'].forEach((v,i) => g.addColorStop(i / 3, v));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      for (let j = -20; j < h + 25; j++) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 8) {
          const y = j + 7 * Math.sin(x * .018 + j * .026) + 5 * Math.sin(x * .013 - j * .052);
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = j % 5 ? '#250f0050' : '#ffbc712f';
        ctx.lineWidth = 1 + .85 * Math.sin(j * 3);
        ctx.stroke();
      }
    }));
    if (performance.now()-started > 7) { await yieldTask(); started = performance.now(); }
    const cardStock = block(92, 129, 2.2, 6, .5);
    const cardFace = block(89, 126, .25, 6, 0);
    const art = new T.Texture(back);
    art.colorSpace = T.SRGBColorSpace;
    art.needsUpdate = true;
    const printed = finish(0xf9f9fa, 0x080909, 36, art);
    function card(parent) {
      const c = group(parent);
      mesh(c, cardStock, paper);
      mesh(c, cardFace, printed, 0, 0, 2.3);
      return c;
    }

    // A walnut shoe with screwed-on brass trim, a recessed card bed, and
    // separately sprung top card. Its height falls as the shoe empties.
    const shoe = group(scene);
    const casework = group(shoe, 0, -12);
    casework.rotation.x = -.57;
    casework.rotation.y = -.058;
    const panel = (w, h, d, r, b, mat, x, y, z) => mesh(casework, block(w, h, d, r, b), mat, x, y, z);
    shadow(shoe, 3, -28, 260, 153, .96);
    shadow(shoe, 15, -50, 232, 100, .7);
    panel(184, 152, 12, 9, 2, ebony, 0, 0, 0);
    panel(181, 150, 5, 8, 2, brass, 0, 0, 11);
    panel(178, 147, 7, 7, 2, wood, 0, 0, 15);
    panel(153, 119, 2, 6, .7, ebony, 0, 8, 22);
    panel(166, 12, 27, 4, 3, wood, 0, 67, 21);
    const bolt = new T.SphereGeometry(3, 10, 6);
    for (const sign of [-1, 1]) {
      const x = sign * 82;
      panel(17, 147, 35, 5, 2, wood, x, 0, 20);
      panel(11, 139, 3, 3, 1, ebony, x, 0, 55);
      panel(6, 132, 2, 2, .6, brass, x, 0, 58);
      for (const y of [-48, 48]) mesh(casework, bolt, brass, x, y, 60);
    }
    panel(157, 30, 31, 4, 2.5, wood, 0, -65, 22);
    panel(162, 3, 3, 1, .8, brass, 0, -77, 53);
    panel(162, 3, 3, 1, .8, brass, 0, -53, 53);
    panel(99, 27, 4, 3, 1.5, ebony, 0, -65, 53);
    const badge = painted(480, 128, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      ['#bf762a', '#ffec9e', '#bc792e', '#ffd278'].forEach((v, i) => g.addColorStop(i / 3, v));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#34180e'; ctx.textAlign = 'center'; ctx.font = '80px Ultra,serif';
      ctx.fillText('Shoe', 240, 94);
      for (const x of [34, 446]) {
        ctx.beginPath(); ctx.arc(x, 64, 10, 0, tau); ctx.fill();
      }
    });
    panel(94, 24, 2, 3, .6, finish(0xffffff, 0x3f2e15, 36, badge), 0, -65, 57);
    const stock = group(casework, 0, 11, 24);
    // A few textured solids represent the repeated edges of the pack.
    // Two thin strips of alternating stock render in at most two draws.
    const leafShape = block(138,98,3,5,.6);
    const leaves = [finish(0xaf966d),paper].map((material,offset) => {
      const layer = add(stock,new T.InstancedMesh(leafShape,material,5),0,0,0);
      const matrix = new T.Matrix4();
      for (let i=0; i<5; i++) layer.setMatrixAt(i,matrix.makeTranslation(0,0,3.1*(i*2+offset)));
      return layer;
    });
    const top = card(stock);
    top.scale.setScalar(1.085);
    top.rotation.z = halfPi;
    // Batch static parts by finish. The deck, glints and chip stacks keep
    // their own transforms so moving them doesn't rebuild any geometry.
    function batch(parent) {
      const merge = T.BufferGeometryUtils?.mergeGeometries;
      if (!merge) return;
      const materials = new Map();
      for (const m of parent.children) {
        if (!m.isMesh || m.material.transparent) continue;
        if (!materials.has(m.material)) materials.set(m.material, []);
        materials.get(m.material).push(m);
      }
      for (const [mat, list] of materials) {
        if (list.length < 2) continue;
        const geometry = merge(list.map(m => {
          m.updateMatrix();
          const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
          return g.applyMatrix4(m.matrix);
        }));
        parent.remove(...list);
        mesh(parent, geometry, mat);
      }
    }
    batch(casework);
    if (performance.now()-started > 7) await yieldTask();

    const fan = group(scene);
    shadow(fan, 3, -24, 325, 143, .78);
    const cards = [-1, 1, 0].map(() => card(fan));
    const overlapped = finish(0xdfd8c5, 0x090904, 24, art);
    for (const c of cards.slice(0, 2)) c.children[1].material = overlapped;

    // Turn a cross section around Z. Separate faces keep the ivory
    // inserts crisp through the rounded edge and into the side wall.
    function turned(color) {
      const shape = [[.91, 0], [.985, .13], [1, .29], [1, .77], [.985, .9], [.935, 1], [.825, 1], [.80, .93]];
      const seg = 48;
      const positions = [], colors = [], indices = [];
      const body = new T.Color(color), ivory = new T.Color(0xfff2ce);
      for (let i = 0; i < seg; i++) {
        const stripe = i % 6 < 2;
        for (let j = 0; j < shape.length - 1; j++) {
          const tint = stripe ? ivory : body;
          const l = j === 0 || j === 6 ? .32 : 1;
          const start = positions.length / 3;
          for (const corner of [0, 1, 3, 2]) {
            const [r, z] = shape[j + (corner >> 1)];
            const a = (i + (corner % 2)) * tau / seg;
            positions.push(r * Math.cos(a), r * Math.sin(a), z);
            colors.push(tint.r * l, tint.g * l, tint.b * l);
          }
          indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    function decorate(ctx, face, gold) {
      const circle = (r, color, w) => {
        ctx.beginPath(); ctx.arc(256, 256, r, 0, tau);
        ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke();
      };
      ctx.fillStyle = face; ctx.fillRect(0, 0, 512, 512);
      circle(242, '#422009', 27);
      circle(240, gold, 13);
      circle(217, gold, 3);
      for (let i = 0; i < 72; i++) {
        const angle = i * tau / 72;
        ctx.fillStyle = gold; ctx.beginPath();
        ctx.arc(256 + 204 * Math.cos(angle), 256 + 204 * Math.sin(angle), i % 3 ? 2.4 : 4, 0, tau);
        ctx.fill();
      }
    }
    const disc = new T.CircleGeometry(.814, 64);
    const plastic = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x422111, shininess: 32 });
    const redChip = turned(0xaf1322);
    const ride = group(scene);
    const rideBody = group(ride);
    shadow(ride, 3, -13, 149, 130, .98);
    const rideEdge = mesh(rideBody, redChip, plastic);
    rideEdge.scale.set(54, 54, 15);
    const rideFace = painted(320, 320, () => {});
    const faceMat = new T.MeshBasicMaterial({ map: rideFace });
    const inlay = mesh(rideBody, disc, faceMat, 0, 0, 14.6);
    inlay.scale.setScalar(54);
    const rideButton = $('#btnRide');
    const rideLabel = $('#rideN');
    function letterRide(available) {
      const detail = rideLabel.textContent;
      const ctx = rideFace.image.getContext('2d');
      ctx.setTransform(320/512,0,0,320/512,0,0);
      decorate(ctx, rideButton.classList.contains('long-active') ? '#136557' : available ? '#a61221' : '#55453d', available ? '#ffdd88' : '#ac9d86');
      ctx.font = '122px Ultra,serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#24100a'; ctx.fillText('Ride', 256, 257);
      ctx.fillStyle = '#ffefd0'; ctx.fillText('Ride', 256, 244);
      ctx.font = (detail.length > 5 ? '56px' : '82px') + ' Ultra,serif';
      ctx.fillStyle = available ? '#ffdd53' : '#ddd2b8';
      ctx.fillText(detail, 256, 353, 311);
      rideFace.needsUpdate = true;
    }

    // Fleeting specular highlights coincide with a sliding card, an
    // unlocked ride, or a stack landing. No idle loop is needed.
    const sparkle = painted(128, 128, ctx => {
      const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
      g.addColorStop(0, '#fffec0'); g.addColorStop(.45, '#ffdb6840'); g.addColorStop(1, '#ffb93000');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
      ctx.translate(64, 64);
      ctx.fillStyle = '#fffbd7'; ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.lineTo(64, 0); ctx.quadraticCurveTo(3, 3, 0, 64);
        ctx.rotate(halfPi);
      }
      ctx.fill();
    });
    function lightCatch(parent, x, y) {
      const mat = new T.MeshBasicMaterial({ map: sparkle, depthWrite: false, transparent: true });
      const star = mesh(parent, plane, mat, x, y, 240);
      return t => {
        star.visible = t > 0 && t < 1;
        if (!star.visible) return;
        const size = 45 * Math.sin(Math.PI * t);
        star.scale.set(size * .78, size, 1);
        star.rotation.z = t * .72;
      };
    }
    const shineShoe = lightCatch(shoe, 78, 39);
    const shineRide = lightCatch(ride, -32, 35);

    const shoeButton = $('#shoe');
    const hintEl = $('#hint');
    const actions = $('#actions');
    let dirty = true, labelDirty = true;
    // Keep the shoe, discard stack and held cards on the same print.
    // An SVG is rasterised before upload for WebGL implementations that
    // reject SVG image sources. Ignore stale decodes after a quick switch.
    async function updateStock() {
      const src = window.Press?.imageURL() || assetURL('art/back.webp');
      let image = back;
      if (src !== assetURL('art/back.webp')) {
        const svg = new Image();
        svg.src = src;
        try { await svg.decode(); } catch { return; }
        if (window.Press.imageURL() !== src) return;
        image = document.createElement('canvas');
        image.width = 320; image.height = 448;
        image.getContext('2d').drawImage(svg,0,0,image.width,image.height);
      }
      art.image = image;
      art.needsUpdate = dirty = true;
    }
    addEventListener('sevens-stock', updateStock);
    updateStock();
    let active = false;
    let lost = false;
    let drawCount, ready, hovering, hoveringRide, dealOpen, moving;
    let lastPaint = 0, drawTime = -1, rideTime = -1, fanTime = -1;
    let lookX = 0, lookY = 0, openAmount = 0, tilt = 0;

    // The transparent prop canvas used to cover the entire stage. Keep
    // orthographic stage coordinates but crop its empty top and left areas.
    // Bounds include the fan at full spread, shadows and the spring travel.
    function layout() {
      const hole = posOf(shoeButton), token = posOf(rideButton);
      const row = posOf($('#rowAnchor'));
      shoe.position.set(hole.cx, -hole.cy, 0);
      shoe.scale.setScalar(hole.w / 192);
      ride.position.set(posOf(actions).x, -token.cy, 0);
      ride.scale.setScalar(token.w / 104);
      fan.position.set(row.cx, -row.cy + 32, 0);
      fan.scale.setScalar(Math.min(1.45,row.h / 182));
      const x=Math.max(0,Math.floor(Math.min(hole.cx-144*shoe.scale.x,ride.position.x-86*ride.scale.x,row.cx-178*fan.scale.x)));
      const y=Math.max(0,Math.floor(Math.min(hole.cy-146*shoe.scale.x,token.cy-110*ride.scale.x,row.cy-32-132*fan.scale.x)));
      camera.left = x; camera.top = -y;
      camera.right = V.W; camera.bottom = -V.H; camera.updateProjectionMatrix();
      const q=levels[quality()], w=V.W-x, h=V.H-y;
      const scale=Math.min(q.max,Math.max(.55,devicePixelRatio*V.s*q.scale),Math.sqrt(q.pixels/(w*h)));
      const width=Math.round(w*scale), height=Math.round(h*scale);
      if (canvas.width !== width || canvas.height !== height) renderer.setSize(width,height,false);
      canvas.style.cssText = 'left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px';
    }
    function frame(seconds) {
      const screen = root.dataset.screen;
      if (lost || root.inert || document.hidden || screen !== 'play') {
        if (active) {
          dirty = true; active = false;
          if (!lost && screen === 'title') renderer.setSize(1,1,false);
        }
        return;
      }
      const changed = dirty || !active;
      if (changed) {
        layout(); dirty = false; active = true;
      }
      if (!changed && (cam.inert || window.Flow?.covered)) return;
      const count = S.draw.length;
      const canRide = !rideButton.disabled;
      const empty = hintEl.classList.contains('on') && !hintEl.classList.contains('up');
      const shoeHover = !REDUCED && shoeButton.matches(':hover,:focus-visible');
      const rideHover = !REDUCED && canRide && rideButton.matches(':hover,:focus-visible');
      const mx = REDUCED || Mouse.x < 0 ? 0 : clamp(2 * Mouse.x / V.W - 1, -1, 1);
      const my = REDUCED || Mouse.y < 0 ? 0 : clamp(2 * Mouse.y / V.H - 1, -1, 1);
      const moved = Math.abs(mx - lookX) + Math.abs(my - lookY) > .025;
      const update = changed || drawCount !== count || ready !== canRide ||
        hovering !== shoeHover || hoveringRide !== rideHover || empty !== dealOpen || labelDirty;
      if (!update) {
        if (!moving && !moved) return;
        const cadence = window.Flow?.idle && !moving ? .12 : levels[quality()].cadence;
        if (seconds-lastPaint < cadence || overlayOpen()) return;
      }
      const animate = !REDUCED && !changed;
      if (drawCount > count && animate) drawTime = seconds;
      if (canRide && !ready && animate) rideTime = seconds;
      if (empty && !dealOpen && animate) fanTime = seconds;
      if (ready !== canRide || labelDirty) {
        letterRide(canRide);
        labelDirty = false;
      }
      drawCount = count; ready = canRide; hovering = shoeHover;
      hoveringRide = rideHover; dealOpen = empty;
      const tween = animate ? Math.min(1, Math.max(.06, (seconds - lastPaint) * 9)) : 1;
      lastPaint = seconds;
      lookX += (mx - lookX) * tween;
      lookY += (my - lookY) * tween;
      tilt += ((+shoeHover) - tilt) * tween;
      openAmount += ((+rideHover) - openAmount) * tween;
      key.position.set(-3 + 3.7 * lookX, 6 - 3 * lookY, 7);
      const age = (start, duration) => REDUCED ? 1 : clamp((seconds - start) / duration, 0, 1);
      const arc = v => Math.sin(Math.PI * v);
      const pull = age(drawTime, .26);
      const unlock = age(rideTime, .54);
      const open = age(fanTime, .35);
      shineShoe(pull);
      shineRide(unlock);

      fan.visible = empty;
      const height = Math.min(10, Math.max(0, Math.ceil(count / 7)));
      leaves[0].count = Math.ceil(height/2);
      leaves[1].count = Math.floor(height/2);
      top.visible = count > 0;
      top.position.set(-arc(pull) * 14, 0, height * 3.1 + 1 + 6 * tilt + 7 * arc(pull));
      top.rotation.y = -.11 * tilt - .12 * arc(pull);
      casework.rotation.z = .018 * tilt;
      rideEdge.geometry = canRide ? redChip : inactive;
      rideBody.rotation.set(-.32 + .18 * openAmount, lookX * .07, -.055 + .09 * openAmount);
      rideBody.position.y = -3 + arc(unlock) * 13 + openAmount * 4;
      rideEdge.rotation.z = unlock * halfPi + openAmount * .45;
      if (empty) {
        const spread = 1 - (1 - open) ** 3;
        cards.forEach((c, i) => {
          const sign = [-1, 1, 0][i];
          c.position.set(sign * 58 * spread, (sign ? -10 : 5) + 9 * arc(open), i * 18);
          c.rotation.set(-.26 + .17 * lookY, .23 * lookX - .08 * sign, -.32 * sign * spread);
        });
      }
      moving = !REDUCED && (pull < 1 || unlock < 1 || (empty && open < 1) || moved ||
        Math.abs(tilt - shoeHover) > .025 || Math.abs(openAmount - rideHover) > .025);
      renderer.render(scene, camera);
      if (changed && !gl.isContextLost()) root.classList.add('has-props');
    }
    const inactive = turned(0x685149);
    $('#cam').insertBefore(canvas, $('#stage'));
    const labelChanges = new MutationObserver(() => { labelDirty = true; });
    labelChanges.observe(rideButton,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class']});
    const invalidate = () => { dirty = true; };
    addEventListener('resize',invalidate);
    addEventListener('sevens-quality',invalidate);
    addEventListener('sevens-motion',invalidate);
    addEventListener('sevens-cover',invalidate);
    document.addEventListener('visibilitychange',invalidate);
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      lost = true;
      root.classList.remove('has-props');
    });
    canvas.addEventListener('webglcontextrestored', () => { dirty = labelDirty = true; lost = false; });
    const stop = Phys.on((_, t) => {
      try { frame(t); } catch (err) {
        stop(); root.classList.remove('has-props');
        labelChanges.disconnect();
        removeEventListener('resize',invalidate);
        removeEventListener('sevens-quality',invalidate);
        removeEventListener('sevens-motion',invalidate);
        removeEventListener('sevens-cover',invalidate);
        document.removeEventListener('visibilitychange',invalidate);
        removeEventListener('sevens-stock',updateStock);
        renderer.dispose(); canvas.remove();
        console.warn('Using flat table props', err);
      }
    });
  }

  // Only allocate the extra GL surface on a visit to the tables.
  const watch = () => visit.observe(root,{attributes:true,attributeFilter:['data-screen']});
  const visit = new MutationObserver(() => {
    if (root.dataset.screen === 'title' || !Board.ok) return;
    visit.disconnect();
    setup().catch(err => {
      console.warn('Using flat table props',err);
      if (!window.THREE) watch(); // retry a failed bundle on the next visit
    });
  });
  watch();
})();

;
// Engraving plates for the House printer. Each is cut once, then reused by CSS.
(() => {
  'use strict';
  const repeat = (n, fn) => Array.from({length:n}, (_, i) => fn(i)).join('');
  function plate(name, w, h, drawing) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"
      fill="none" stroke="#f6dca1" stroke-linejoin="round" stroke-linecap="round">${drawing}</svg>`;
    document.documentElement.style.setProperty('--plate-' + name,
      'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")');
  }

  // The acanthus curls meet at a tiny punched rosette.
  const tendril = `
    <path d="M3 4H180M4 8H151M7 24Q57 5 103 14T165 12" stroke-width="1.5"/>
    <path d="M8 25C49 4 86 24 77 42C71 56 51 51 54 40C56 31 70 33 66 42
      M53 18C97 18 85 60 63 55Q52 53 46 48M81 23Q120 49 147 24"/>
    <path fill="#f6dca1" d="M32 21Q52 21 48 39Q51 22 63 28Q53 17 32 21
      M77 15Q105 15 125 25Q111 23 105 27Q89 18 77 15
      M99 32Q118 42 137 36Q110 51 99 32M160 8L166 6L172 8L166 10Z"/>
    <circle cx="151" cy="22" r="2"/><circle cx="94" cy="38" r="1.5"/>`;
  plate('corner', 184,184, tendril + `<g transform="matrix(0 1 1 0 0 0)">${tendril}</g>
    <g transform="translate(23 23)">${repeat(12, i => `<ellipse transform="rotate(${i*15})" rx="21" ry="6"/>`)}
      <circle r="8" fill="#f6dca1"/></g>
    <path d="M20 35Q33 28 35 20Q33 33 20 35M42 42Q60 50 64 64Q50 60 42 42" fill="#f6dca1"/>`);

  // A sternwheeler in profile, with her double stacks and promenade decks.
  plate('boat', 260,126, `
    <g stroke-width="1.2">
      <path d="M15 107Q65 111 93 108T203 108M42 114H108M91 118H143M179 113H222M11 103H252"/>
      <path d="M25 86H244L221 102H47Z" fill="#f6dca1"/>
      <path d="M35 93H232M43 99H221" stroke="#14382e"/>
      <path d="M56 86V49H200V86M75 49V35H104V49M69 34H109L89 28Z" stroke-width="2"/>
      ${repeat(2, j => `<g transform="translate(0 ${j*19})">
        <path d="M47 48H211M47 51H211" stroke-width="2"/>
        ${repeat(12,i=>`<path transform="translate(${56+i*12} 0)" d="M0 67V51L6 56L12 51V67M4 63V59Q6 55 8 59V63Z" fill="#f6dca1"/>`)}
        <path d="M53 64H204"/></g>`)}
      ${repeat(4, i=>`<path d="M${79+6*i} 38v7" stroke-width="3"/>`)}
      ${repeat(2, i=>`<g transform="translate(${123+34*i} 0)">
        <path d="M0 48V18L-3 14H10L7 18V48ZM-1 21H9M-1 39H9" fill="#f6dca1" stroke-width="2"/>
        <path d="M2 24V36M2 40V45" stroke="#14382e"/>
        <path d="M4 9Q3 4 12 6T33 7M10 10Q15 8 20 11"/></g>`)}
      <path d="M218 85V33L185 47M218 33L244 38L218 43Z" stroke-width="1.5"/>
      <g transform="translate(55 84)">
        <circle r="19" fill="#14382e" stroke-width="2"/><circle r="15"/>
        ${repeat(10,i=>`<path transform="rotate(${i*18})" d="M0 -18V18"/>`)}
        <circle r="5" fill="#f6dca1"/>
      </g>
    </g>`);

  // Ship's wheel with an anchor through the hub.
  plate('wheel', 132,132, `<g transform="translate(66 66)">
    ${repeat(12,i=>`<g transform="rotate(${30*i})">
      <path d="M0 20V58M-2 25V42M2 25V42" stroke-width="1.8"/>
      <path d="M0 64Q-5 60 0 53Q5 60 0 64" fill="#f6dca1"/>
      <path d="M-3 53H3M-3 39H3"/></g>`)}
    <circle r="48" stroke-width="3"/><circle r="43"/><circle r="24" stroke-width="2"/><circle r="21"/>
    <g stroke-width="2.8"><circle cy="-12" r="3"/><path d="M0 -9V15M-8 -5H8M-14 4Q0 23 14 4M-13 9L-14 3L-9 4M13 9L14 3L9 4"/></g>
  </g>`);

  // Each printer signs the admission with a different vignette and die.
  const foil = '#f6dca1';
  const etched = (name, paths) => plate(name,210,134,`<g stroke-width="2">${paths}
    <path d="M19 119H190M41 124H124M135 124H171M83 128H139" stroke-width="1.1"/></g>`);
  etched('piano',`
    <path d="M37 14H173L169 21H41ZM43 21V75M167 21V75M49 73V26H161V73M54 31H156V67H54Z"/>
    <path d="M42 73H168L182 85H28ZM28 86H182V92H28ZM45 92H165V112H45ZM51 96H159V108H51Z"/>
    ${repeat(27,i=>`<path d="M${43+i*4.77} 74L${33+i*5.5} 85" stroke-width="1.1"/>`)}
    ${repeat(25,i=>[2,6].includes(i%7)?'':`<path d="M${48+i*4.77} 74L${44+i*5} 80" stroke-width="3"/>`)}
    ${repeat(2,i=>`<g transform="translate(${i*134+38} 0)">
      <path d="M-4 92H4L2 97Q6 102 2 108L3 118H-3L-2 108Q-6 102-2 97Z" fill="${foil}"/>
      <path d="M-5 26H4L2 31V62L5 68H-5L-2 62V31Z"/></g>`)}
    <path d="M81 68L84 39Q95 37 105 42Q113 36 127 39L130 68Q117 66 105 70Q95 66 81 68ZM105 42V69"/>
    ${repeat(5,i=>`<path d="M89 ${45+i*4}h10m13 0h10" stroke-width="1"/>`)}
    <path d="M58 52q9-7 15 0-7 6-15 0M137 52q8-7 14 0-6 6-14 0"/>
    <path d="M13 53V33l13-5v20M13 37l13-5M184 34V14l9 6M98 118l3-5m11 5-3-5"/>
    <g fill="${foil}"><ellipse cx="10" cy="54" rx="4" ry="3"/><ellipse cx="23" cy="49" rx="4" ry="3"/>
      <ellipse cx="181" cy="35" rx="4" ry="3"/></g>`);
  etched('velvet',`
    <path d="M47 83V59C35 21 62 25 88 39C136 15 156 40 153 70V84M52 71Q44 29 87 45Q148 17 145 74"/>
    <path d="M44 82H154L160 74Q164 67 171 72Q178 83 168 87V104H33V88Q19 88 23 74Q28 66 36 76Z
      M30 78H31M167 78H168M42 91H159M41 97H160M41 104l-4 14h6l9-14M148 104l7 14h6l-2-14"/>
    ${repeat(7,i=>`<path d="M${56+i*12} 53l21 26m-12-26-13 23" stroke-width="1.1"/>`)}
    <path d="M168 114h22m-11 0V42M161 42l10-26h18l9 26ZM165 46h29M175 18l-6 21m16-21 6 21M180 16V8"/>
    <path d="M9 12q20 53 68 0Q60 40 41 42Q15 53 19 113H9Z" fill="${foil}"/>
    <path d="M12 39Q39 39 53 26M13 49v48" stroke="#76344d"/>`);
  etched('sapphire',`
    <path d="M38 57L64 27H145L171 57L105 113ZM38 57H171M64 27l14 30 27-30 28 30 12-30M78 57l27 56 28-56M38 57l47 3 20 53"/>
    <path d="M69 31H96L79 50ZM113 31H139L131 50ZM89 52L105 34L121 52ZM91 62H122L105 99Z" fill="${foil}"/>
    ${repeat(2,i=>`<g transform="translate(${210*i} 0) scale(${i?-1:1} 1)">
      <path d="M88 111Q33 117 19 53M22 63Q7 57 13 42Q26 47 22 63M34 85Q9 85 9 68Q26 72 34 85M49 99Q23 105 21 91ZM63 108Q45 123 36 108ZM31 77Q34 65 29 59Q21 66 31 77M55 99Q42 93 43 80Z" fill="${foil}"/>
      <path d="M39 8l3 12 12 3-12 3-3 11-3-11-10-3 10-3ZM68 8v11m-6-6h12"/></g>`)}`);
  etched('cage',`
    <circle cx="105" cy="9" r="6"/><path d="M58 108V64Q58 24 105 15Q152 24 152 64V108M53 108H157V115H53ZM57 101H152M54 58H156M54 40H156M90 20H120"/>
    <path d="M72 109V55Q72 29 99 17M138 109V55Q138 29 111 17M89 108V52Q89 31 102 16M121 108V52Q121 31 108 16M105 16V108M76 90H137"/>
    <path d="M78 92l16-19Q100 66 110 68Q119 50 129 64l9 2-8 3Q117 91 97 82Z" fill="${foil}"/>
    <path d="M98 79q8-11 19-7l-7 4-12 3M124 64h1" stroke="#4e2063"/>
    ${repeat(2,i=>`<g transform="translate(${210*i} 0) scale(${i?-1:1} 1)">
      <path d="M44 112Q5 98 26 72T35 51Q20 45 21 59Q23 67 29 58M45 106Q14 97 44 81L43 97Q23 76 50 63M22 96Q8 96 8 76Q19 79 22 96"/>
      <path d="M42 41Q23 43 24 22Q40 25 42 41M47 52Q38 25 72 20Q69 35 47 52" fill="${foil}"/></g>`)}`);
  etched('salon',`
    <path d="M105 4v92M96 17h18M98 22h14M88 90h34M85 95h40M105 102l4 8-4 7-4-7Z" fill="${foil}"/>
    ${repeat(2,i=>`<g transform="translate(${210*i} 0) scale(${i?-1:1} 1)">
      ${repeat(3,j=>`<g transform="translate(${20*j} ${9*j})">
        <path d="M${104-20*j} ${79-9*j}Q40 91 28 52C17 86 52 108 ${104-20*j} ${86-9*j}M16 51H40M20 55H36"/>
        <path d="M26 50V35H30V50ZM28 18Q18 34 28 32Q37 32 28 18M28 74l4 11-4 6-4-6Z" fill="${foil}"/>
      </g>`)}
      <path d="M28 51Q65 83 105 23M27 51Q78 42 105 15M90 98l1 11-5-5Z"/>
      ${repeat(9,k=>`<circle cx="${34+7.7*k}" cy="${50-k*1.1-k*k*.21}" r="2"/>`)}</g>`)}`);
  etched('midnight',`
    <circle cx="105" cy="65" r="50"/><circle cx="105" cy="65" r="45"/><circle cx="105" cy="65" r="5"/>
    <path d="M105 60V31M109 65L134 75M56 75H16M148 83H196M33 59H8M177 45h25" stroke-width="3"/>
    ${repeat(12,i=>`<path transform="rotate(${i*30} 105 65)" d="M105 23v7" stroke-width="4"/>`)}`);

  // A pressed circular seal opposite the illustration.
  const seals = {
    piano:'M-14 15v-30l28-6v28M-14-8l28-6M-15 14c-15-4-14 12-3 8q5-2 3-8M13 6C0 2-3 18 9 14q6-2 4-8',
    velvet:'M-21-20h42L0 2ZM0 2v18m-14 0h28M-12-12h24M8-8l14-19',
    sapphire:'M-24-6-13-19H13L24-6 0 21ZM-24-6h48M-13-19l6 13 7-13 7 13 6-13M-7-6l7 27 7-27',
    cage:'M0-5a10 10 0 1 0 0-20 10 10 0 1 0 0 20ZM0-5v30m0-4h12v-4M0 11h8',
    salon:'M-18 9l-6-25 16 12 8-18 8 18 16-12-6 25ZM-17 15h34M-14 21h28',
    midnight:'M10-20A22 22 0 1 0 20 11Q-9 9 10-20ZM12-14V0M5-7h14',
  };
  for (const [id, drawing] of Object.entries(seals)) {
    plate(id+'-seal',132,132,`<g transform="translate(66 66)">
      ${repeat(32,i=>`<ellipse transform="rotate(${i*5.625})" rx="61" ry="44"/>`)}
      <circle r="39" stroke-width="3"/><circle r="35"/><path d="${drawing}" stroke-width="3.2"/></g>`);
  }

  const prints = [
    ['piano','#124939'], ['boat','#12475b'], ['velvet','#77223d'],
    ['sapphire','#23447a'], ['cage','#552c65'], ['salon','#312b33'], ['midnight','#24314a'],
  ];

  function dress(panel, cls) {
    panel.scrollTop = 0;
    if (cls === 'rules-panel') {
      const chapters = panel.querySelector('.rules');
      chapters.tabIndex = 0;
      chapters.setAttribute('role','region');
      chapters.setAttribute('aria-label','House rules');
      return;
    }
    if (cls !== 'table-card' && cls !== 'end-panel' && cls !== 'slip-panel') return;
    if (quickDeal) panel.classList.add('hp-quick');
    if (cls !== 'table-card') return;
    const [plateName, ink] = prints[S.duel ? 5 : Math.min(S.venue,6)];
    panel.classList.add('hp-ticket');
    panel.style.setProperty('--hp-ink',ink);
    panel.style.setProperty('--hp-picture',`var(--plate-${plateName})`);
    panel.style.setProperty('--hp-seal',`var(--plate-${plateName === 'boat' ? 'wheel' : plateName+'-seal'})`);

    const admission = document.createElement('div');
    const stub = document.createElement('div');
    admission.className = 'hp-admit';
    stub.className = 'hp-stub';
    const card = panel.querySelector('.tcard');
    const deck = panel.querySelector('.deck-line');
    const bets = panel.querySelector('.tc-bets');
    const stakes = card.querySelector('.tc-stakes');
    if (!S.duel && S.venue < 6) stakes.prepend(`House ${ROMAN[S.venue]} · `);
    card.querySelector('.tc-target span').textContent = 'Target score';
    const goal = card.querySelector('.tc-target b');
    if (goal.textContent.length >= 6) {
      goal.style.fontSize = Math.min(2,12 / goal.textContent.length) + 'em';
    }
    const caption = document.createElement('div');
    caption.className = 'hp-status';
    caption.setAttribute('role','status');
    admission.append(card, deck);
    stub.append(bets, caption, panel.querySelector('.panel-btns'));
    panel.append(admission,stub);

    // wireBets owns the choice. Listen on the parent after the ticket has
    // toggled so odds, payout and pressed state reflect that exact choice.
    const stake = stakeFor(S.venue);
    const tickets = [...bets.querySelectorAll('.bet')];
    bets.querySelector('.tb-cap').innerHTML = `<strong>Side bets</strong><span>Optional · $${stake} stake · $${S.cash} in hand</span>`;
    for (const ticket of tickets) {
      const profit = betWin({id:ticket.dataset.id,stake});
      ticket.querySelector('.bt-win').textContent = `+$${profit} profit`;
      ticket.querySelector('.bet-chip').setAttribute('aria-hidden','true');
    }
    function describe() {
      const chosen = tickets.find(t => t.classList.contains('on'));
      for (const t of tickets) t.setAttribute('aria-pressed',String(chosen === t));
      caption.textContent = chosen
        ? `Returns $${stake + betWin({id:chosen.dataset.id,stake})} with stake · Tap again to clear`
        : S.cash < stake ? `You need $${stake} for a side bet` : 'No bet selected';
    }
    describe();
    bets.addEventListener('click',describe);
  }

  window.Paper = {dress};
})();

;
'use strict';

// The same printing plate is struck in relief on the felt and in a single
// colour on the paper. All dimensions below are in the plate's 200-unit square.
window.Engraving = (() => {
  const repeat = (count, fn) => Array.from({length: count}, (_, i) => fn(i)).join('');
  const group = (transform, art) => `<g transform="${transform}">${art}</g>`;
  const mirror = art => art + group('scale(-1 1)', art);
  const path = (d, fill = 'none', width = 1.5) =>
    `<path d="${d}" fill="${fill}" stroke-width="${width}"/>`;
  const disk = (x, y, r, fill = 'none', width = 1.5) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke-width="${width}"/>`;
  const gold = 'currentColor', enamel = 'var(--lacquer)', ink = 'var(--ground)';
  const star = (x, y, scale = 1) => group(`translate(${x} ${y}) scale(${scale})`,
    path('M0 -9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9Z', gold));
  const leaf = path('M0 0Q-21 -18 1 -40Q18 -17 0 0Z', ink, 2) +
    path('M1 -36 Q-6 -15 0 -4 Q-1 -13 1 -36Z', gold, .7) +
    path('M0 -9L5 -17M1 -15L6 -22M2 -22L5 -27', 'none', 1);
  const spray = mirror(
    path('M18 65Q80 55 83 0C86 -23 69 -22 70 -10Q73 -4 77 -10', 'none', 2) +
    repeat(4, i => group(`rotate(${-i * 17} 0 -9) translate(77 18) rotate(43) scale(.57)`, leaf)) +
    repeat(3, i => group(`rotate(${-i * 17} 0 -9) translate(75 19) rotate(-27) scale(.45)`, leaf)) +
    path('M44 57Q100 48 97 12Q92 17 92 25Q84 46 44 57', gold, .6)
  );
  const clover = repeat(4, i => group(`rotate(${90*i})`,
    path('M0 0C-31 -12 -10 -34 0 -22C10 -34 31 -12 0 0Z', enamel, 2.3) +
    path('M0 -3V-18M-5 -15L0 -10L5 -15')));
  const horseshoe = () =>
    path('M-55 -42L-26 -52L-22 -36L-31 -33C-71 65 71 65 31 -33L22 -36L26 -52L55 -42L50 -31C103 102 -103 102 -50 -31Z', ink, 3.5) +
    mirror(path('M37 -35C55 3 43 39 9 42M49 -29Q71 32 26 54M25 -43L49 -36', 'none', 2) +
      repeat(5, i => {
        const x = [47,52,51,44,29][i], y = [-22,-4,14,30,44][i];
        return group(`translate(${x} ${y}) rotate(${i * 19-10})`, path('M-2 -3H2V3H-2Z', gold));
      })) +
    group('translate(0 -4) rotate(32) scale(1.08)',clover) + star(0, -48) + star(0, 51, .8);
  const riverboat = () =>
    path('M-63 13L69 8L50 28L-54 29Z', ink, 2.5) +
    path('M-50 13V-4H51V9ZM-40 -4V-19H43V-4ZM-14 -20V-32H12V-20Z', ink, 2) +
    path('M-45 -19H49M-55 -4H56M-18 -32L-2 -39L17 -32ZM0 -37V-55L18 -50L0 -46M-8 -26H7M-52 21L55 18', 'none', 2.5) +
    repeat(11, i => path(`M${-45+i*9} 10v-9h4v9`, gold, 1)) +
    repeat(9, i => path(`M${-36+i*9} -6v-9h4v9`, gold, 1)) +
    mirror(path('M25 -20V-47H35V-20ZM24 -47H36V-53H24Z', ink, 2.2) +
      path('M29 -22V-44M29 -57C19 -67 48 -60 45 -71C52 -63 36 -62 29 -57', gold)) +
    disk(-28,16,21,ink,2) + disk(-28,16,17) +
    repeat(8,i => group(`translate(-28 16) rotate(${i*22.5})`, path('M0 -17V17','none',2))) +
    disk(-28,16,5,enamel,2) +
    repeat(3,i => group(`translate(0 ${39+i*8}) scale(${1-i*.15} 1)`, path('M-63 0q9 -6 18 0t18 0t18 0t18 0t18 0t18 0t18 0','none',2.2)));
  const rose = () =>
    mirror(group('translate(20 32) rotate(68) scale(1.28)',leaf) +
           group('translate(12 33) rotate(122) scale(1.32)',leaf)) +
    path('M-47 -15Q-60 -43 -29 -46Q-3 -77 17 -49Q50 -50 48 -24C75 -13 48 30 31 32Q26 53 -5 43Q-48 45 -47 14Q-64 2 -47 -15Z', enamel, 3) +
    path('M-33 -24Q-46 -40 -12 -43Q27 -52 35 -23L35 -2Q7 33 -26 10Z',ink,2.5) +
    path('M-33 -23Q-14 -44 16 -30C38 -16 -5 4 -18 -16C-25 -28 11 -32 10 -19Q8 -14 -6 -17',enamel,2) +
    path('M-45 -14Q-56 1 -45 18C-15 30 -2 10 35 0Q-17 0 -43 -34Z',enamel,2.5) +
    path('M-30 33Q8 12 17 11C29 5 45 -11 47 -29Q62 -4 36 23Q9 47 -30 33Z',enamel,2.5) +
    path('M-40 6Q-31 15 -19 10M-43 0L-33 6M4 26Q29 23 42 -5M18 25Q31 20 38 10M26 -31Q31 -23 27 -16', 'none',1.3);
  const sapphire = () =>
    repeat(11, i => group(`rotate(${(i-5)*14} 0 6)`,
      path('M0 0L-7 -58L0 -70L7 -58Z', ink, 1.6) +
      path('M0 -61L-2 -48L0 -33L2 -48Z',gold))) +
    path('M-60 -10L-36 -37H36L60 -10L0 57Z',enamel,3.2) +
    path('M-57 -10H57M-36 -37L-25 -10L0 -37L25 -10L36 -37M-25 -10L0 55L25 -10','none',2.5) +
    path('M-53 -6L-10 40L-30 -6ZM6 -33L28 -15L32 -33Z',gold,.7) +
    path('M8 22L39 -5M12 11L30 -5M16 -1L21 -5','none',1.2) + star(-38,-29,1.5);
  const cage = () =>
    disk(0,-61,7,ink,2.3) +
    path('M-45 39V-8C-45 -67 45 -67 45 -8V39Z',ink,3) +
    mirror(path('M12 39V-9Q12 -49 0 -52M29 39V-12Q29 -45 0 -52M1 -51V38','none',1.5)) +
    path('M-43 23H43M-51 -13H51V-7H-51ZM-51 38H51L44 47H-44ZM-12 -51L0 -57L12 -51ZM-38 52H38',ink,2.4) +
    path('M-36 34L-21 13C-20 -2 -5 7 4 -10Q14 -23 22 -8L30 -4L20 -3Q15 22 -8 18Z',enamel,2.3) +
    path('M-23 21Q-15 3 5 2Q0 12 -23 21M2 17L0 23M8 16L9 23',ink,1.8) +
    disk(14,-8,1.8,gold);
  const crown = () =>
    mirror(path('M0 -35C36 -61 73 -20 38 21H0Z',enamel,2.6) +
      path('M0 -35Q41 -42 22 18M5 -26Q28 -30 12 11', 'none',2.5)) +
    group('translate(0 -49) scale(.54)',clover) +
    path('M-41 27L-61 -14L-28 7L-23 -17L-10 2L0 -32L10 2L23 -17L28 7L61 -14L41 27Z',ink,3) +
    mirror(disk(60,-15,4,gold) + disk(24,-19,3,gold) +
      path('M46 -1L35 20L28 14Z', gold)) +
    path('M-43 26Q0 12 43 26V42Q0 30 -43 42ZM-42 48Q0 36 42 48',ink,2.7) +
    repeat(7,i => disk((i-3)*11,27+(i-3)**2*.53,2.3,gold)) +
    path('M-7 1L0 -13L7 1L0 11Z', enamel,2);
  const moon = () =>
    path('M22 -53C-9 -20 -8 16 48 26A56 56 0 1 1 22 -53Z', ink,3) +
    path('M4 -49Q-48 -39 -48 0Q-45 46 21 45M-3 -38Q-31 -29 -32 -3Q-33 28 8 39','none',1.6) +
    repeat(16, i=>group(`rotate(${-i*12+5})`,path('M0 -50L-5 -42H5Z',gold,.8))) +
    group('translate(29 -15)',repeat(8,i=> group(`rotate(${i*45})`,path('M-3 -17L0 -31L3 -17Z',gold))) +
      disk(0,0,16,enamel,2) + star(0,0,1.3)) + star(56,9,.7) + star(6,8,.56);
  const nib = () => group('rotate(32)',
    path('M-24 -38L-34 -75H34L24 -38ZM-29 -30H29L38 11L0 74L-38 11Z',ink,3) +
    path('M-26 -46H26M-21 -72V-47M21 -72V-47M0 7V74M-25 -19L-30 9L-10 43M25 -19L30 9L10 43','none',2.2) +
    path('M-17 -18Q0 3 17 -18L0 -9Z',gold) + disk(0,6,5,enamel,2.2));
  const hourglass = () =>
    path('M-45 -52H45V-44H-45ZM-45 44H45V52H-45ZM-34 -44Q-34 -12 -6 0Q-34 12 -34 44H34Q34 12 6 0Q34 -12 34 -44Z',ink,3) +
    path('M-24 -29L0 -4L24 -29ZM-26 38Q0 8 26 38Z', gold) +
    path('M0 1V20M-42 -41V42M42 -41V42','none',2.5);

  // A second die belongs to the dealer, stamped in sealing wax on boss tables.
  const seals = {
    fog: () => path('M-56 7Q-54 -17 -34 -12A34 34 0 0 1 32 -19A26 26 0 0 1 34 32H-45Q-58 32 -58 17M-63 3H19M-26 17H57M-33 47H23', 'none', 5),
    toll: () => path('M0 -46V45M-23 49H23M-48 -25H48', 'none', 6) + disk(0,-26,9,ink,4) +
      mirror(path('M43 -24L23 14H63ZM23 14Q43 48 63 14Z', 'none',4)),
    miser: () => path('M-53 -44H-10L0 -34L10 -44H53V37H10L0 47L-10 37H-53ZM0 -30V37', 'none',4) +
      mirror(repeat(4,i => path(`M14 ${i*14-22}h26`, 'none', 3))),
    gale: () => path('M0 -54H35L4 -10H37L-27 57L-7 10H-37Z',gold,4),
    moth: () => repeat(6,i => group(`rotate(${i*60})`,path('M0 0V-60M-16 -44L0 -31L16 -44M-11 -20L0 -9L11 -20', 'none',4.5))),
    dark: () => path('M-44 -47H-25V-29H-10V-47H10V-29H25V-47H44V-12L30 -2V34H41V48H-41V34H-30V-2L-44 -12ZM-28 -6H28M-27 32H27M0 6V18', 'none',4.8)
  };
  // Hue, enamel, deep shadow and house device.
  const houses = [
    ['#ffc079','#37b576','#062419', horseshoe],
    ['#ffdb87','#33a0b2','#06232b', riverboat],
    ['#ffcd8a','#dc353f','#280614', rose],
    ['#b2e1ff','#336ef9','#07152f', sapphire],
    ['#ffce69','#db8427','#230d2c', cage],
    ['#ffdf81','#bd242e','#16110c', crown],
    ['#f3b96d','#ce4f1e','#210709', hourglass],
    ['#ffce86','#de9418','#28090f', nib],
    ['#acd9ff','#efa92c','#071234', moon]
  ];
  const rays = repeat(48,i => group(`rotate(${7.5*i})`,path(
    `M0 -39V-${i%2 ? 65 : 76}`, 'none', i%2 ? .9 : 1.7)));
  const scroll = mirror(
    path('M2 72C43 52 62 92 86 65C95 51 70 49 71 61Q73 67 79 62M14 74Q47 65 61 88Q45 77 14 74', ink,1.7) +
    path('M13 77Q25 77 35 88Q20 90 13 77M57 60Q67 46 78 45Q64 53 57 60',gold,1.3) +
    disk(48,85,2.1,gold)
  );
  const lightning = mirror(
    path('M84 -24L74 -65L66 -54L40 -86L55 -48L68 -41L72 -49Z',enamel,2) +
    path('M78 -65L89 -71L93 -89L98 -72L109 -70L98 -64L99 -52L91 -60Z',enamel,1.5)
  );
  const sprigs = mirror(
    path('M38 -65Q81 -47 84 -14Q82 -45 59 -49',ink,1.5) +
    star(63,-59,.7) + star(37,-76,.54) + disk(50,-68,1.6,gold)
  );
  const arch = mirror(
    path('M13 0H70Q99 0 112 16Q86 -1 68 7C51 13 60 28 70 20Q74 13 66 14',ink,1.6) +
    path('M45 5Q37 6 29 16Q43 12 45 5M84 6Q108 11 117 31Q112 13 84 6',gold,.8) +
    disk(22,6,2,gold) + star(92,18,.65)
  ) + star(0,1,1.25);
  const heavens = path('M-110 15L-64 2L-35 16L0 0L35 16L64 2L110 15', 'none', 1.4) +
    mirror(star(110,15,.75) + star(64,2) + disk(35,16,2.8,gold) + disk(81,23,1.6,gold)) +
    disk(0,0,10) + star(0,0,.8);
  const chisel = () => svg('0 0 180 62',
    path('M4 3V27Q4 52 28 52H172M5 9Q13 40 27 40T36 26Q28 21 26 30Q28 35 32 31M29 52C58 50 69 21 89 33C98 42 84 47 83 39', 'none', 1.8) +
    path('M15 14Q18 30 25 17Q20 27 15 14M40 47Q75 42 64 20Q54 38 40 47M58 50Q78 43 87 49Q80 42 58 50M95 48Q121 42 151 49Z', gold) +
    star(14,42,.65) + star(109,35,.78) + disk(122,40,1.4,gold), 'chisel');
  const wreath = repeat(36,i => group(`rotate(${i*10})`,
    path('M-7 -79Q0 -115 7 -79Q0 -53 -7 -79Z', 'none',1.7)));
  const svg = (view, art, cls) =>
    `<svg class="${cls}" viewBox="${view}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`;
  const plate = (art, hostile) =>
    '<g opacity=".39">' + rays + disk(0,0,63) + '</g>' +
    (hostile ? lightning : sprigs) +
    star(0,-83,1.03) + spray + scroll + star(0,77,.9) + art;
  const devices = (motif, boss) => {
    const seal = seals[boss]?.() || motif;
    const rim = disk(0,0,92,ink,3) + wreath + disk(0,0,72,ink,2.5) + disk(0,0,67);
    return svg('-105 -105 210 210', rim + group('scale(.9)', seal), 'impression');
  };

  function layer(parent, name) {
    const el = document.createElement('div');
    el.className = name;
    el.setAttribute('aria-hidden','true');
    document.getElementById(parent).prepend(el);
    return el;
  }
  const felt = layer('field', 'damask');
  const paper = layer('table', 'watermark');
  function venue({index, boss, midnight, duel}) {
    const number = midnight ? 8 : duel ? 7 : Math.min(6, index);
    const [colour, lacquer, ground, draw] = houses[number] || houses[0];
    const hostile = !!(boss || duel);
    const motif = draw();
    for (const el of [felt, paper]) {
      el.classList.toggle('hostile', hostile);
      el.classList.toggle('midnight', !!midnight);
    }
    felt.style.setProperty('--foil',colour);
    felt.style.setProperty('--lacquer', hostile ? '#d53428' : lacquer);
    felt.style.setProperty('--ground',ground);
    const emblem = svg('-110 -100 220 200', plate(motif,hostile),'device');
    const ornament = svg('-120 -12 240 45', midnight ? heavens : arch,'crest');
    felt.innerHTML = emblem + emblem + ornament + ornament + chisel() + chisel();
    paper.innerHTML = devices(motif, boss);
  }
  return {venue};
})();

;
// The midnight ticket and its facing score slips. All game state lives in Midnight.
'use strict';
window.MatchUI = (() => {
  const root = document.getElementById('root');
  const ticket = document.createElement('button');
  const dialog = document.createElement('dialog');
  const isOpen = () => dialog.open;
  const date = (day, month = 'long') => new Date(day + 'T00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric', month, timeZone: 'UTC', ...(month === 'long' && { year: 'numeric' }),
  });
  const moon = `<svg class="mm-moon" viewBox="0 0 100 100" aria-hidden="true" fill="currentColor">
    <path d="M66 5C11 20 32 88 93 60A44 44 0 1 1 66 5Z"/>
    <path stroke="#603920" stroke-width="1.5" fill="none" d="M49 11Q-6 59 57 88M39 16Q2 53 39 83M24 29Q10 53 28 75M14 44Q12 54 17 64"/>
    <path d="M67 14Q68 35 86 37Q68 39 67 59Q65 39 48 37Q64 35 67 14M87 8l2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM47 44l2 6 5 2-5 2-2 6-2-6-5-2 5-2Z"/>
  </svg>`;
  const swash = `<svg viewBox="0 0 130 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="M129 19C75 4 54 40 18 25C2 18 13 3 24 10Q34 19 22 19M129 16Q84 -2 52 15T8 14M128 22Q115 21 81 30T49 26"/>
    <path fill="currentColor" d="M66 20Q94 9 113 15Q90 13 66 20M122 27Q106 28 102 34Q115 33 122 27"/>
  </svg>`;
  const arrow = `<svg viewBox="0 0 40 40" aria-hidden="true" fill="currentColor">
    <path d="M3 20Q16 14 22 7L18 18L36 17V23L18 22L22 33Q16 26 3 20"/>
  </svg>`;
  const find = s => dialog.querySelector(s);
  let days, index, recap, resolveResult, rollover;
  let panel = '', invite = null, handIndex = 0;
  const coronet = `<svg viewBox="0 0 62 46" aria-hidden="true" fill="#edb944" stroke="#4a2911" stroke-width="2" stroke-linejoin="round">
    <path d="M10 32L4 11 20 22 31 5 42 22 58 11 52 32Z M10 35H52V42H10Z"/>
    <circle cx="31" cy="5" r="4"/><circle cx="5" cy="11" r="3.5"/><circle cx="57" cy="11" r="3.5"/>
    <path d="M31 14L36 22 31 30 26 22Z" fill="#c22a12"/>
    <path d="M12 37H50M20 27L13 23 15 28M42 27L49 23 47 28" stroke="#fff1b7"/>
  </svg>`;
  const perfect = d => !d.ghost && d.won && d.best === Midnight.crown(d.day).total;
  function crownText(d) {
    return `<span class="mm-crown">${coronet}${perfect(d) ? 'Crowned' : 'Perfect score'} · ${Midnight.crown(d.day).total}</span>`;
  }

  // Cut-paper profiles facing the table, each with a different hat or coiffure.
  const plates = {
    'Kit Vale': `<path d="M88 100L103 55Q124 37 174 49L191 89Q239 71 231 88Q187 118 77 119Q49 118 88 100Z"/>
      <path fill="var(--mm-rival)" d="M93 87Q142 95 186 77L191 89Q132 107 90 98Z"/>
      <path d="M103 75L86 47L109 61L108 39Q129 68 108 99Z"/>
      <path class="mm-cut" d="M67 113Q171 115 228 84M105 64Q127 52 172 53M110 69Q129 57 158 57M94 98Q149 106 192 89M103 83L92 55"/>
      <path d="M183 161Q231 153 219 143Q243 169 183 168L181 184L152 176L170 158Z"/>
      <path class="mm-cut" d="M174 165Q218 168 222 155"/> `,
    'Ruby Ash': `<path d="M180 98Q196 77 173 72C165 42 139 46 130 59C109 39 81 65 94 82C75 77 58 103 82 114C49 120 73 150 86 144C108 173 68 166 79 185Q80 177 89 178Q79 184 85 191Q99 172 124 173Q108 154 123 146L135 119Q158 120 180 98Z"/>
      <path class="mm-cut" d="M188 94Q174 105 159 95Q154 90 162 87Q173 87 168 94M184 77Q165 62 136 94Q116 116 94 109Q74 95 96 86M177 73Q162 59 131 89Q107 115 90 100M92 114Q112 124 139 98Q122 123 123 136M83 135Q74 119 98 121T114 150Q124 132 99 126Q82 122 83 135M95 77Q97 48 125 64Q102 61 106 79M128 66Q149 43 163 64M96 171Q106 163 99 151"/>
      <g fill="#bc4026" stroke="#f1c27b" stroke-width="2"><path d="M127 98Q96 112 110 85Q101 61 123 69Q144 60 139 84Q150 102 127 98Z"/><path d="M127 92Q101 84 120 77Q133 72 132 87L119 83"/></g>`,
    'Iris Venn': `<path d="M123 168Q66 162 79 105Q61 67 104 61Q142 56 180 103L135 123Z"/>
      <path d="M94 86L83 59L143 38L169 69Q236 61 227 82C203 80 104 123 68 114Q43 102 94 86Z"/>
      <path class="mm-cut" d="M65 110Q123 113 203 80M74 105Q159 74 204 75M93 85L159 60M95 90L164 65M90 64L145 44M85 127Q88 147 111 155M91 127Q96 145 117 150"/>
      <path fill="#e6a952" d="M105 94Q50 -1 35 53L62 65L48 65L68 79L66 72Z"/>
      <path d="M52 48Q91 60 110 97L105 96Z"/>
      <circle cx="180" cy="132" r="16" fill="#221e18" stroke="#e8b364" stroke-width="3"/>
      <path class="mm-cut" d="M185 121L172 141M189 126L178 142M163 128L138 122M170 144Q158 217 190 224"/> `,
    'Ned Brass': `<path d="M82 94L61 25L166 17L176 85Q212 73 222 89Q217 108 86 117Q30 110 82 94Z"/>
      <path fill="#8f511c" d="M78 80L174 70L176 88L82 99Z"/>
      <path class="mm-cut" d="M83 99L182 87M69 110Q171 107 211 88M75 38L158 31M78 42L139 36M78 48L121 41"/>
      <path d="M140 129Q144 160 178 161Q230 176 222 134Q215 163 192 153Q179 147 167 151Q181 166 198 167Q215 200 172 227L177 212L151 216L158 206Q115 208 128 140Z"/>
      <path class="mm-cut" d="M179 156Q217 177 223 147M183 175Q199 175 189 191M155 160Q145 180 172 190M149 161Q142 181 165 198M160 177Q171 183 175 204M155 126L184 120"/>
      <path d="M189 164L246 147L241 156L189 167Z"/> `,
    'Bea Fox': `<path d="M186 106C194 61 158 47 125 54C85 58 82 84 70 94Q42 117 72 130Q80 130 75 119Q115 126 88 175Q76 179 66 170Q71 191 110 188Q174 174 150 117Z"/>
      <path class="mm-cut" d="M187 96Q154 117 127 83Q114 65 98 89M184 85Q170 106 134 77Q114 59 96 85M178 78Q163 87 150 76Q129 54 114 66M114 88Q64 94 110 127Q126 149 109 171M126 99Q77 86 116 123Q143 152 105 182M124 108Q161 149 120 170M82 96Q53 116 86 118"/>
      <path fill="var(--mm-rival)" stroke="#eec475" stroke-width="2" d="M90 95L177 70L187 82L92 106Z"/>
      <path d="M110 88Q55 28 100 15Q122 42 110 88Q82 29 56 61Q71 89 110 88Z"/>
      <path class="mm-cut" d="M97 31L106 81L71 60M85 62L85 71L74 71"/>
      <path fill="#ffefba" d="M110 74L121 90L110 105L97 91Z"/> `,
    'Jules Kite': `<path d="M179 104Q205 78 166 57L181 55Q144 39 120 61Q111 47 80 48L104 69L67 67L87 80Q42 95 60 83Q46 108 92 101Q55 125 89 138Q67 155 95 167L98 146L128 149L133 113Z"/>
      <path class="mm-cut" d="M180 92Q187 73 154 63L167 62Q148 50 124 73Q104 93 92 86M180 99Q179 67 148 73Q135 74 118 94Q80 117 76 126M180 101Q154 105 156 89Q143 79 120 102Q93 120 90 128M88 94Q110 96 125 77M119 111Q85 136 112 147M133 106Q111 117 115 127"/>
      <path fill="#982813" stroke="#dd9f49" stroke-width="2" d="M105 170Q52 132 26 162L54 165L36 184L112 179Q80 172 55 208L95 190Z"/>
      <path class="mm-cut" d="M128 116Q109 114 124 133M158 150L181 145"/> `,
  };

  function cameo(rival) {
    const soft = ['Ruby Ash', 'Iris Venn', 'Bea Fox'].includes(rival);
    const sprays = Array.from({length: 48}, (_, i) => `<g transform="rotate(${i*7.5} 150 150)">
      <path d="M148 42L150 ${i%2 ? 32 : 26}L152 42Z" fill="#f6d178"/>
      <ellipse cx="150" cy="41" rx="11" ry="17" stroke-width="1" fill="none" stroke="#c49951"/>
    </g>`).join('');
    return `<svg class="mm-cameo" viewBox="0 0 300 300" aria-hidden="true">
      <defs>
        <clipPath id="mmCoin"><circle cx="150" cy="150" r="102"/></clipPath>
        <pattern id="mmEtch" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 2H3" stroke="#8d4f20" stroke-width=".65"/></pattern>
        <linearGradient id="mmFoil" x2=".4" y2="1"><stop stop-color="#b6722c"/><stop offset=".48" stop-color="#fff1b6"/><stop offset=".78" stop-color="#efbb61"/><stop offset="1" stop-color="#c68938"/></linearGradient>
      </defs>
      <circle cx="150" cy="150" r="119" fill="#0d191b" stroke="#916730" stroke-width="6"/>
      ${sprays}
      <circle cx="150" cy="150" r="105" fill="url(#mmFoil)" stroke="#ffdb87" stroke-width="3"/>
      <g clip-path="url(#mmCoin)" fill="#151619">
        <circle cx="150" cy="150" r="102" fill="url(#mmEtch)"/>
        <circle cx="150" cy="150" r="99" fill="none" stroke="#502f1a" stroke-dasharray="2 4" stroke-width="2"/>
        <path d="M41 213L109 183L119 143Q66 94 129 75Q183 65 186 115L189 120L186 128
          ${soft ? 'L195 124L188 133L198 145Q199 148 190 148L189 154L194 157L188 160L192 163L187 166Q191 182 175 180L156 177L153 193L196 215' :
            'L207 147Q207 150 193 149L193 155L196 158L191 161L196 164L195 168Q207 188 177 184L160 181L166 200L197 218'}L216 266H45Z"/>
        <path class="mm-cut" d="M163 123Q177 114 186 122M164 126L183 127L175 132M134 119Q119 110 125 131T136 136M132 132Q121 118 134 124M194 161L182 160"/>
        <path fill="var(--mm-rival)" d="M104 171L173 213L195 260L36 244L56 208L98 188Z"/>
        <path d="M97 175L123 192L107 198L157 258H133L84 207H95L81 197Z"/>
        <path fill="#ffe19b" d="M110 169L173 200L185 241Z"/>
        <path class="mm-cut" d="M98 179L83 197L99 205L88 208L134 250M94 213L124 241M94 221L112 240M60 212L81 202"/>
        ${plates[rival] || plates['Kit Vale']}
        ${soft ? '<path fill="#ffc877" stroke="#321808" stroke-width="2" d="M134 138Q150 164 134 166Q121 166 134 138"/>' :
          '<path d="M161 198L180 212L193 203L199 225L179 220L168 229Z"/><path class="mm-cut" d="M166 209L178 216L188 213"/>'}
      </g>
    </svg>`;
  }

  ticket.id = 'btnMidnight';
  ticket.setAttribute('aria-haspopup', 'dialog');
  ticket.innerHTML = `<span class="mm-stock">${moon}<span><b>Midnight Match</b><small></small></span></span>`;
  document.querySelector('.modes').append(ticket);
  dialog.id = 'midnightMatch';
  dialog.setAttribute('aria-labelledby', 'mm-title');
  document.body.append(dialog);

  function refresh() {
    const data = Midnight.describe(Midnight.days()[0]);
    const crowned = perfect(data);
    ticket.querySelector('small').textContent = crowned ? 'Crowned, ' + date(data.day,'short') : data.won ? 'Won, ' + date(data.day,'short') : 'Today’s three hands';
    ticket.classList.toggle('crowned', crowned);
    ticket.setAttribute('aria-label', `Midnight Match · Daily challenge or play a friend · ${date(data.day)}${crowned ? ' · Crowned' : data.won ? ' · Won' : ''}`);
    // Keep the title current if left open overnight. An invitation already
    // in hand stays on the date its holder picked.
    clearTimeout(rollover);
    rollover = setTimeout(refresh, 86400000 - Date.now() % 86400000);
  }

  function preview(d) {
    return `<h2>Beat <span class="mm-target">${d.par}</span> in 3 hands</h2>
      <p class="mm-terms">You both play the same 70 cards in the same order.<br>House Rules · One Pocket · One Ride</p>
      <div class="mm-charm">
        <img alt="" ${d.charm ? 'class="mm-plate"' : ''} src="${assetURL(d.charm ? 'art/plate/' + d.charm + '.webp' : d.art)}">
        <div><small>Shared charm</small><b>${d.charmName}</b><p>${d.charmDesc}</p></div>
      </div>
      <p class="mm-prize">${d.ghost ? 'Friendly · No stakes' : d.won ? crownText(d) : `First win earns ${d.reward} Scrip`}</p>
      <button data-action="start" class="mm-play" autofocus>${d.ghost ? 'Accept challenge' : d.attempts ? 'Play again' : 'Take a seat'}</button>`;
  }

  function scorecard(d) {
    const high = d.score > d.par;
    const cell = h => `<td>${h.points}${h.ride ? '<span>Ride</span>' : ''}${h.bust ? '<span class="mm-red">Bust</span>' : ''}</td>`;
    return `<h2 class="${high ? '' : 'mm-red'}">${high ? 'You won' : d.score === d.par ? d.ghost ? 'Dead heat' : 'Tie goes to the House' : d.ghost ? 'Your friend won' : d.rival + ' won'}</h2>
      <table class="mm-score">
        <thead><tr><th>Hand</th><th>You</th><th>${d.rival}</th></tr></thead>
        <tbody>${d.hands.map((h,i) => `<tr><th>${['I','II','III'][i]}</th>${cell(h)}${cell(d.rivalHands[i])}</tr>`).join('')}</tbody>
        <tfoot><tr><th>Total</th><td>${d.score}</td><td class="mm-target">${d.par}</td></tr></tfoot>
      </table>
      <p class="mm-prize">${d.ghost ? 'Friendly match' : d.earned ? `+${d.earned} Scrip earned` : d.won ? 'Prize already collected' : `Beat ${d.par} for ${d.reward} Scrip`}</p>
      <div class="mm-actions"><button data-action="copy">Copy score</button><button class="mm-play" data-action="again" autofocus>Play again</button></div>
      <textarea hidden readonly aria-label="Score to copy"></textarea>`;
  }

  function render() {
    const guest = panel === 'guest', result = recap && !guest;
    const d = guest ? invite : recap || Midnight.describe(days[index]);
    const record = d.ghost ? 'Daily record stays separate' : d.best == null ? 'Free replays' : `${d.newBest ? 'New best' : 'Best'} · ${d.best} &nbsp; / &nbsp; ${d.attempts} ${d.attempts === 1 ? 'try' : 'tries'}`;
    const pageButton = (name, label, blocked) => recap || guest ? '' : `<button aria-label="${label} match" data-action="${name}" ${blocked ? 'disabled' : ''}>${arrow}</button>`;
    const sheet = find('.mm-sheet');
    sheet.dataset.page = panel;
    sheet.classList.toggle('crowned',perfect(d));
    find('[data-action="title"]').setAttribute('aria-label', panel ? 'Go back' : 'Back to title');
    const title = panel === 'desk' ? 'The Wire' : panel === 'review' ? 'Hand by hand' : 'Midnight Match';
    find('h1').innerHTML = swash + ' ' + title + ' ' + swash;
    if (panel === 'desk') {
      sheet.style.setProperty('--mm-rival','#953716');
      sheet.innerHTML = WireDesk.telegram(d,!!recap,date(d.day,'short'));
      if (!recap && invite) find('input').value = invite.code;
      return;
    }
    sheet.style.setProperty('--mm-rival', d.color);
    sheet.innerHTML = `
      <div class="mm-profile">
        <div class="mm-caption">${d.ghost ? 'By telegram' : perfect(d) ? 'Perfect deal' : 'Your rival'}</div>
        ${d.ghost ? WireDesk.seal : cameo(d.rival)}
        ${perfect(d) ? `<div class="mm-medal">${coronet}</div>` : ''}
        <div class="mm-name"><h3>${d.ghost ? 'Your friend' : d.rival}</h3><blockquote>${d.quote}</blockquote></div>
        ${guest || panel === 'review' || (recap && !d.wire) ? '' :
          `<button class="wire-ticket" data-action="desk">${WireDesk.symbol}${recap ? 'Challenge a friend' : 'Play a friend'}</button>`}
      </div>
      <div class="mm-slip">
        <div class="mm-date" data-day="${d.day}">
          ${pageButton('previous','Previous',index === days?.length - 1)}
          <div><small>${result ? 'Scorecard' : guest ? 'Challenge' : index === 0 ? 'Today' : 'Archive'} · UTC</small><time datetime="${d.day}">${date(d.day)}</time></div>
          ${pageButton('next','Next',index === 0)}
        </div>
        ${result ? scorecard(d) : preview(d)}
        <p class="mm-history">${record}${d.persistent || d.ghost ? '' : ' · Session only'}</p>
        ${result ? `<button data-action="review" class="wire-link">${d.won && !d.ghost ? crownText(d) : ''}Review hands ›</button>` : ''}
      </div>`;
    if (panel === 'review') find('.mm-slip').outerHTML = WireDesk.review(d,handIndex);
    if (!matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches) return;
    const profile = find('.mm-profile');
    const portrait = find('.mm-cameo');
    profile.onpointermove = e => {
      const box = profile.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width - .5;
      const y = (e.clientY - box.top) / box.height - .5;
      portrait.style.transform = `perspective(35em) rotateX(${y * -18}deg) rotateY(${x * 23}deg) scale(1.04)`;
    };
    profile.onpointerleave = () => { portrait.style.transform = ''; };
  }

  function show() {
    panel = ''; invite = null; handIndex = 0;
    dialog.innerHTML = `<div class="mm-layout">
      <header class="mm-head">
        <button data-action="title" aria-label="Back to title">${arrow} Back</button>
        <h1 id="mm-title"></h1>
      </header>
      <div class="mm-sheet" aria-live="polite"></div>
    </div>`;
    render();
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  ticket.onclick = () => {
    if (isOpen() || root.inert || root.dataset.screen !== 'title' || overlayOpen()) return;
    Sound.start();
    Sound.slide();
    days = Midnight.days();
    index = 0;
    root.inert = true;
    Phys.block(true);
    show();
  };

  function close(action) {
    if (action === 'title' && panel) return back();
    if (action === 'start' && panel === 'guest') action = invite;
    Sound.click();
    dialog.close();
    dialog.replaceChildren();
    if (recap) {
      recap = null;
      resolveResult(action);
      resolveResult = null;
      return;
    }
    root.inert = false;
    Phys.block(false);
    if (action?.ghost) beginRun(false, action);
    else if (action === 'start') beginMatch(days[index]);
    else {
      refresh();
      ticket.focus({preventScroll:true});
    }
  }

  function changeDay(delta) {
    if (recap || panel || !days[index + delta]) return;
    index += delta;
    Sound.slide();
    render();
    const side = delta === 1 ? 'previous' : 'next';
    const target = find(`[data-action="${side}"]:enabled`) || find('.mm-date button:enabled');
    target.focus({preventScroll:true});
  }

  async function copyScore(button) {
    const d = recap;
    const summary = d.hands.map(h => `${h.points}${h.ride ? ' Ride' : ''}${h.bust ? ' Bust' : ''}`).join(' · ');
    const text = `House of Sevens · Midnight Match · ${d.day}\nMe ${d.score} vs ${d.rival} ${d.par}\n${summary}`;
    Sound.click();
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Copied!';
    } catch {
      if (d !== recap || !button.isConnected) return;
      const area = find('textarea');
      area.hidden = false;
      area.value = text;
      area.focus();
      area.select();
      button.textContent = 'Select score';
    }
  }

  function turn(name, focus = '[autofocus]') {
    panel = name;
    render();
    dialog.scrollTop = 0;
    const control = find(focus);
    control.focus({preventScroll:true});
    if (name === 'guest') Sound.stamp();
    else Sound.slide();
  }
  function back() {
    if (panel === 'guest') turn('desk');
    else turn('', `[data-action="${panel}"]`);
  }
  function receive() {
    const field = find('.wire-code');
    invite = Wire.read(field.value);
    if (invite) return turn('guest');
    field.setAttribute('aria-invalid','true');
    const error = find('#wire-status');
    error.textContent = 'Check the H7 code and try again.';
    error.hidden = false;
    field.focus();
    field.select();
    Sound.deny();
  }
  function selectHand(i) {
    handIndex = i;
    find('.wire-log').outerHTML = WireDesk.review(recap, i);
    find('[aria-pressed="true"]').focus({preventScroll:true});
    Sound.slide();
  }
  async function copyCode(button) {
    const field = find('.wire-code');
    try {
      await navigator.clipboard.writeText(field.value);
      if (!button.isConnected) return;
      Sound.stamp();
      button.textContent = 'Code copied';
    } catch {
      if (!field.isConnected) return;
      field.focus();
      field.select();
      button.textContent = 'Copy selected text';
    }
  }

  dialog.addEventListener('click', event => {
    event.stopPropagation();
    if (event.target.matches('.wire-code[readonly]')) event.target.select();
    const button = event.target.closest('button:enabled');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'previous') changeDay(1);
    else if (action === 'next') changeDay(-1);
    else if (action === 'copy') copyScore(button);
    else if (action === 'desk') turn('desk');
    else if (action === 'read' || action === 'pass') receive();
    else if (action === 'send') copyCode(button);
    else if (action === 'review') turn('review','[aria-pressed="true"]');
    else if (action === 'hand') selectHand(Number(button.dataset.index));
    else if (action === 'clue') {
      Sound.slide();
      button.hidden = true;
      const clue = find('.wire-hint');
      clue.hidden = false;
      clue.focus({preventScroll:true});
    }
    else if (action === 'return') back();
    else close(action);
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (event.cancelable) close('title');
  });
  // Native back gestures can forcibly close a dialog after cancellation.
  // Release the underlying table or a pending scorecard even in that case.
  dialog.addEventListener('close', () => {
    if (!isOpen() && dialog.firstElementChild) {
      panel = '';
      close('title');
    }
  });
  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!event.repeat) close('title');
      return;
    }
    if (event.repeat && ['Enter',' ','Escape'].includes(event.key)) event.preventDefault();
    if (panel === 'desk' && !recap && event.target.matches('.wire-code') && event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat && !event.isComposing) receive();
    }
    if (panel === 'review' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      selectHand((handIndex + (event.key === 'ArrowLeft' ? 2 : 1)) % 3);
    }
    if (!panel && !recap && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      changeDay(event.key === 'ArrowLeft' ? 1 : -1);
    }
    if (event.key === 'Tab') {
      const list = dialog.querySelectorAll('button:enabled,input,textarea:not([hidden])');
      if (event.target === list[event.shiftKey ? 0 : list.length - 1]) {
        event.preventDefault();
        list[event.shiftKey ? list.length - 1 : 0].focus();
      }
    }
  });
  dialog.addEventListener('keyup', event => event.stopPropagation());

  function result(data) {
    return new Promise(resolve => {
      resolveResult = resolve;
      recap = data;
      show();
    });
  }

  refresh();
  return { refresh, isOpen, result };
})();

;
'use strict';

// Table interactions. All routes (touch, mouse, hotkey) use the game's own
// action functions. This layer sees face-up cards and the public score only.
window.Playcraft = (() => {
  const button = $('#btnCall'), ride = $('#btnRide'), pocket = $('#btnPocket'), payout = $('#payoutBox');
  const counter = $('#gSub');
  counter.onclick = () => {
    if (counter.classList.contains('counted') && enabled()) $('#btnDeck').click();
  };
  const suits = s => `<svg aria-hidden="true" viewBox="-6 -6 112 112"><use href="#su-${s}"/></svg>`;
  const ledger = document.createElement('div');
  ledger.className = 'rival-tally';
  $('#table .foot').append(ledger);
  button.innerHTML = '<span>' + SUITS.map(s => `<i>${suits(s)}</i>`).join('') + '</span><b></b>';
  const bonus = () => rideMultiplier(true, C('bell'), S.peek || globalThis.Croupiers?.known(S));
  const enabled = () => S.screen === 'play' && !busy && !scoring && !overlayOpen();
  function refresh(live) {
    const open = S.screen === 'play' && !busy && !scoring;
    button.hidden = !open || !rideReady();
    if (!button.hidden) {
      const long = longReady();
      button.classList.toggle('can-long', long);
      button.querySelector('b').innerHTML = long ? 'Call ×' + bonus() + ' <em>or Long Ride</em>' : 'Call a suit ×' + bonus();
      button.tip = `<b>Call a suit (C)</b>Use one Ride. Match the next number’s suit for ×${bonus()}. A miss or a special stands without the Ride bonus.${long ? '<u>Or spend a Ride to guard the climb to five.</u>' : ''}`;
    }
    const inspectable = open && !!live;
    payout.tabIndex = inspectable ? 0 : -1;
    payout.setAttribute('aria-disabled', String(!inspectable));
    payout.tip = inspectable ? '<b>See your score (I)</b>Trace each chip and every change in the odds.' : null;
    for (const [charm, body] of Rack) {
      body.el.classList.toggle('charm-lit', !!live?.hit.has(charm.id) && open);
    }
    const held = S.round?.hold;
    $('#pocketTab')?.remove();
    if (held) {
      pocket.insertAdjacentHTML('beforeend', `<span id="pocketTab" aria-hidden="true">${held.rank}${suits(held.suit)}</span>`);
    } else if (!pocket.hidden) {
      pocket.tip = '<b>Pocket (B)</b>Drag your last number here, or tap to tuck it away for the next hand.';
    }
    if (S.match && S.round) {
      const gap = S.take - S.match.par;
      ledger.innerHTML = `<div><b>${S.match.rival}</b><b>You</b></div>` +
        S.match.rivalHands.map((r,i) => `<div class="${i === S.handNo ? 'up' : ''}">
          <b>${r.bust ? 'Bust' : r.points}</b><b>${S.round.history[i]?.points ?? '·'}</b></div>`).join('') +
        `<div><b>${S.match.par}</b><b>${S.take}</b></div>`;
      const goal = S.match.ghost ? 'Set the score to beat' : S.match.won ? 'Perfect score · ' + Midnight.crown(S.match.day).total : 'Keep playing for a personal best';
      txt('#signatureGoal', gap > 0 ? `Ahead by ${gap} · ${goal}` :
        gap === 0 ? 'Dead heat · One more point wins' : 'Beat ' + S.match.rival + ' · All three hands count');
    }
  }

  async function call() {
    if (!enabled() || !rideReady()) return;
    Sound.click();
    const {safe, total, pairs, known, specials} = readShoe();
    const safeLabel = s => known ? safe[s] ? 'Match' : 'No match' : `${safe[s]} of ${total}`;
    const heads = SUITS.map((s,i) => `<button data-answer="${s}" data-suit="${s}" aria-keyshortcuts="${i+1}">
      <i>${suits(s)}</i><span><kbd>${i+1}</kbd>${SUIT_NAME[s]}</span><small>${safeLabel(s)}</small></button>`).join('');
    const triples = window.Passages?.triples();
    const pairNote = shielded(S.hand) ? 'A saved match pays no bonus.' : triples ? 'A triple still busts.' : 'A pair still busts.';
    const long = longReady() ? `<button data-answer="long" id="btnLongRide">
      <b>Long Ride <kbd>L</kbd></b><span>Guard one ${triples ? 'triple' : 'pair'}. Hit to 5 distinct numbers before banking. No Ride multiplier.</span>
    </button>` : '';
    const order = modal(`<div id="callDial">
      <div class="dealer-heading">✦ &nbsp; ${known ? 'Top card revealed' : 'One Ride'} &nbsp; ✦</div>
      <h2>Call your suit</h2>
      <p>Draw one card, then stand. Match the suit for <strong>×${bonus()}</strong>.</p>
      <div class="call-chips">${heads}</div>
      <div class="call-tally">${known
        ? pairs ? triples ? 'The next card triples' : 'The next card pairs' : specials ? 'The next card is a special' : 'The next suit is known'
        : `Safe matches · ${pairs} ${triples ? 'triple' : 'pair'}${pairs === 1 ? '' : 's'} and ${specials} special${specials === 1 ? '' : 's'} excluded`}</div>
      <p>A miss or a special pays no Ride bonus. ${pairNote}</p>${long}
    </div>`, [['Keep playing', null, 'primary']], 'call-panel', null);
    const dial = $('#callDial');
    dial.querySelector('button').focus({preventScroll:true});
    const suit = await order;
    if (suit === 'long') actLongRide();
    else if (suit) actRide(suit);
  }
  button.onclick = call;
  let hold;
  function cancelHold() {
    clearTimeout(hold);
    ride.classList.remove('calling');
  }
  ride.addEventListener('pointerdown', e => {
    if (e.button || !e.isPrimary || !enabled() || !rideReady()) return;
    cancelHold();
    ride.classList.add('calling');
    hold = setTimeout(() => { cancelHold(); call(); }, 460);
  });
  ride.addEventListener('pointerleave', cancelHold);
  ride.addEventListener('contextmenu', e => e.preventDefault());
  for (const type of ['blur','pointercancel','pointerup']) addEventListener(type, cancelHold);
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || $('#root').inert) return;
    const dial = document.querySelector('.overlay.on #callDial');
    if (!dial) return;
    const keys = [...dial.querySelectorAll('button')];
    if (e.code === 'KeyL' && $('#btnLongRide')) {
      e.preventDefault(); $('#btnLongRide').click();
    } else if (/^[1-4]$/.test(e.key)) {
      e.preventDefault();
      keys[Number(e.key) - 1].click();
    } else if (/^Arrow/.test(e.key)) {
      e.preventDefault();
      const next = /Right|Down/.test(e.key) ? 1 : -1;
      keys[(keys.indexOf(document.activeElement) + next + keys.length) % keys.length].focus();
    } else if ((e.key === 'Enter' || e.code === 'Space') && keys.includes(e.target)) {
      e.preventDefault();
      e.target.click();
    }
  }, true);

  function eligible(b) {
    return b && canPocket() && !busy && b.card === S.hand.nums.at(-1) && Row.get(b.card.id) === b;
  }
  function overPocket() {
    const r = stageRect(pocket);
    return Mouse.x >= r.x - 21 && Mouse.x <= r.x + r.w + 21 &&
      Mouse.y >= r.y - 18 && Mouse.y <= r.y + r.h + 18;
  }
  let following = false;
  Phys.on(() => {
    const active = !!eligible(Phys.drag);
    if (!active && !following) return;
    following = active;
    const over = active && overPocket();
    pocket.classList.toggle('catching', active);
    pocket.classList.toggle('take-card', over);
  });
  function drop(b) {
    if (eligible(b) && overPocket()) actPocket();
  }

  function inspect() {
    if (!enabled() || !S.hand?.nums.length || scoreHidden()) return;
    Sound.click();
    const r = scoreHand(S.hand);
    const rows = new Map();
    // Keep the game's score order. Stack equal effects for long or enhanced hands.
    for (const type of ['chips', 'odds', 'xodds']) {
      for (const st of r.steps) {
        if (st.type !== type) continue;
        const label = st.evolution ? st.from : st.from === 'Gilt' ? CHARM[st.charm].name + ' · Inlay' :
          st.charm ? CHARM[st.charm].name : st.card?.sp ? SPECIAL[st.card.sp].name :
          st.from || 'Cards on the felt';
        const key = type + label;
        const row = rows.get(key) || {type, label, value:type === 'xodds' ? 1 : 0};
        row.value = type === 'xodds' ? row.value * st.val : row.value + st.val;
        rows.set(key,row);
      }
    }
    const list = [...rows.values()].map(({type,label,value}) =>
      `<li><span>${label}</span><b>${type === 'xodds' ? '×' : '+'}${fmt(value)} ${type === 'chips' ? 'chips' : 'odds'}</b></li>`).join('');
    const cards = S.hand.nums.map(c => `<span>${c.rank}${suits(c.suit)}</span>`).join('');
    const extra = C('luckycoin') ? 'Lucky Coin may still double your odds on Stand.' :
      bossIs('toll') ? 'A straight of three refunds the Tollkeeper’s fee on cards 1 to 4.' : 'Start at 1 odds. Add bonuses before multiplying.';
    modal(`<div class="dealer-heading">Hand ${ROMAN[S.handNo]} &nbsp; ✦ &nbsp; The counting room</div>
      <h2>Stand for ${r.total.toLocaleString()}</h2>
      <div class="score-cards">${cards}</div><ol class="score-lines">${list}</ol>
      <div class="score-sum">${r.chips} chips × ${fmt(r.odds)} odds</div><p>${extra}</p>`,
      [['Back to hand', 1, 'primary']], 'tally-panel', 1);
  }
  payout.onclick = inspect;
  payout.onkeydown = e => {
    if (e.key === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) inspect();
    }
  };
  return {refresh, drop, call, inspect};
})();
// Deal by hand. No card is looked up, moved or reserved while the back
// is in flight. Only a deliberate drop on the felt commits a normal Hit.
(() => {
  const shoe = $('#shoe'), field = $('#field'), table = $('#table');
  let grip = null, suppress = false;
  const ready = () => !busy && !scoring && S?.screen === 'play' && S.hand && !overlayOpen();
  const inside = e => {
    // The shoe and controls now sit on the felt too. Only the open
    // centre of the baize takes a deal, so a return to the shoe cancels.
    const r = $('#rowAnchor').getBoundingClientRect(), f = field.getBoundingClientRect();
    const padding = V.s * 48;
    return e.clientX >= r.left - padding && e.clientX <= r.right + padding &&
      e.clientY >= Math.max(f.top, r.top - padding) && e.clientY <= Math.min(f.bottom, r.bottom + padding);
  };
  function move(e) {
    if (!grip || grip.id !== e.pointerId) return;
    const dx = e.clientX - grip.x, dy = e.clientY - grip.y;
    if (!grip.card) {
      if (Math.hypot(dx,dy) < (e.pointerType === 'mouse' ? 7 : 12)) return;
      suppress = true;
      if (!ready() || grip.hand !== S.hand) return cancel();
      const p = shoeMouth();
      const card = grip.card = cardBody({kind:'blank'},p.x,p.y,{cls:'shoe-card',r:-18,s:.76,z:950});
      card.hoverable = false;
      card.k = 1050; card.c = 54; card.liftT = .91;
      busy = true;
      table.classList.add('dealing');
      Sound.slide();
      FX.dust(p.x,p.y,5);
    }
    const over = inside(e);
    if (over !== grip.over) {
      table.classList.toggle('deal-ready',over);
      hint(over ? 'Release to deal' : 'Drag onto the felt',true);
      if (over) Sound.click();
      grip.over = over;
    }
    const x = (e.clientX - V.ox) / V.s, y = (e.clientY - V.oy) / V.s;
    const turn = REDUCED ? 0 : clamp(dx*.038 - dy*.02,-18,18);
    grip.card.to(x, y - (e.pointerType === 'touch' ? 62 : 14), turn, over ? 1.07 : .91);
  }
  function finish(e) {
    if (!grip || (e && grip.id !== e.pointerId)) return;
    const {card, hand, id} = grip;
    grip = null;
    if (shoe.hasPointerCapture(id)) shoe.releasePointerCapture(id);
    if (!card) return;
    table.classList.remove('dealing','deal-ready');
    hint('');
    busy = false;
    if (e && inside(e) && ready() && S.hand === hand) {
      // The shoe's keyboard action is deck inspection. Return the focus to
      // Hit so the next Space/Enter can draw or bank after a successful pull.
      if (document.activeElement === shoe) $('#btnHit').focus({preventScroll:true});
      return actHit(card);
    }
    const p = shoeMouth();
    card.liftT = 0;
    if (REDUCED || document.hidden) card.destroy();
    else {
      card.fly(p.x,p.y,-20,.4,'destroy',255);
      card.el.animate([{opacity:1},{offset:.6,opacity:1},{opacity:0}],{duration:245,fill:'forwards'});
    }
    if (ready()) render();
  }
  function cancel() { finish(null); }
  shoe.addEventListener('pointerdown',e => {
    if (grip || e.button !== 0 || !e.isPrimary) return;
    suppress = false;
    if (!ready() || Phys.drag) return;
    grip = {id:e.pointerId, x:e.clientX, y:e.clientY, hand:S.hand};
    shoe.setPointerCapture(e.pointerId);
  });
  shoe.addEventListener('pointermove', move);
  shoe.addEventListener('pointerup',e => { move(e); finish(e); });
  shoe.addEventListener('click',e => {
    if (suppress && e.detail) { e.preventDefault(); e.stopImmediatePropagation(); }
  },true);
  for (const type of ['pointercancel','lostpointercapture']) {
    shoe.addEventListener(type,e => { if (grip?.id === e.pointerId) cancel(); });
  }
  addEventListener('keydown',e => {
    if (grip && e.key === 'Escape') { e.preventDefault(); cancel(); }
  },true);
  addEventListener('blur',cancel);
  addEventListener('resize',cancel);
  document.addEventListener('visibilitychange',cancel);
})();

;
// Small moving details on the riverboat engraving. Coordinates are on the 1600 × 900 plate.
(() => {
  'use strict';
  // The riverboat plate itself remains in CSS. Avoid allocating the four
  // transparent layers and their stamp canvases for the iOS title.
  if (Flow.mobileApple) return;
  const root = document.getElementById('root');
  const title = document.getElementById('title');
  const cam = document.getElementById('cam');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const plate = document.createElement('div');
  plate.className = 'river-plate';
  // Each strip has its own backing store. Moving the narrow band of water
  // does not invalidate the sky, the ship, or the empty middle of the plate.
  function strip(name,x,y,w,h) {
    const canvas = document.createElement('canvas');
    canvas.className = 'river-' + name;
    canvas.style.cssText = `left:${x/16}%;top:${y/9}%;width:${w/16}%;height:${h/9}%`;
    plate.append(canvas);
    const ctx = canvas.getContext('2d');
    return {ctx, fit(scale) {
      const width = Math.max(1, Math.ceil(w*scale));
      const height = Math.max(1, Math.ceil(h*scale));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      ctx.setTransform(width/w,0,0,height/h,-x*width/w,-y*height/h);
    }, clear() { ctx.clearRect(x-1,y-1,w+2,h+2); }};
  }
  const sky = strip('sky',826,0,720,177);
  const stack = strip('stack',1230,329,370,217);
  const deck = strip('deck',504,546,1096,180);
  const water = strip('wake',504,738,1096,162);
  if (!sky.ctx || !stack.ctx || !deck.ctx || !water.ctx) return;
  title.querySelector('.river-scene').append(plate);
  const modes = [
    {density:1, fps:20, resting:12, trails:10, waves:225},
    {density:.78, fps:16, resting:10, trails:8, waves:157},
    {density:.58, fps:12, resting:8, trails:6, waves:103}
  ];
  let mode, portrait;
  function fitPlate() {
    mode = modes[window.Flow?.level || 0];
    portrait = document.documentElement.classList.contains('portrait');
    const height = plate.offsetHeight || 900;
    const scale = Math.min(1,V.s * (window.devicePixelRatio || 1) * height/900) * mode.density;
    sky.fit(scale);
    stack.fit(scale);
    deck.fit(scale);
    water.fit(portrait ? 0 : scale);
  }

  const sign = title.querySelector('h1 svg');
  sign.querySelector('defs').insertAdjacentHTML('beforeend', `
    <linearGradient id="river-gilt" gradientUnits="userSpaceOnUse" x1="-135" x2="0" y1="0" y2="41">
      <stop stop-color="#fff5bd" stop-opacity="0"/>
      <stop offset=".55" stop-color="#fffbd3" stop-opacity=".54"/>
      <stop offset=".64" stop-color="#fffde2" stop-opacity=".84"/>
      <stop offset=".68" stop-color="#fff8c0" stop-opacity=".36"/>
      <stop offset="1" stop-color="#ffef9b" stop-opacity="0"/>
    </linearGradient>`);
  // Keep the moving ink separate from the heavy shadow on the printed type.
  sign.insertAdjacentHTML('afterend', '<svg id="river-foil" aria-hidden="true" viewBox="0 0 680 240"><use href="#type" fill="url(#river-gilt)"/></svg>');
  const gilt = sign.querySelector('#river-gilt');

  // Keep the decorative marks independent of the shuffle and gameplay random streams.
  let seed = 1890;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  const { sin, cos, PI } = Math;
  const tau = PI * 2;
  const lamps = [[521,646],[633,638],[797,652],[823,611],[940,629],[992,635],[1013,649],
    [1559,654],[1579,626],[1193,598],[1245,604],[1298,619],[1390,633],[1368,583],
    [1215,665],[1267,669],[1327,675],[1387,682],[1426,686],[1464,386],[1516,375],[1549,371]];
  const upperLamps = lamps.splice(-3);
  const stars = [[847,155],[943,139],[958,83],[1296,19],[1331,36],[1382,141],[1526,81]];
  const reflections = [522,571,669,687,800,824,899,937,973,1012,1014,1084,1086,1183,
    1213,1245,1258,1269,1298,1333,1380,1426,1478,1528,1580];
  const ripples = Array.from({length:225}, () => {
    const x = reflections[Math.floor(random() * reflections.length)];
    const depth = random() ** 1.5;
    const red = x === 1084 || x === 1086 || x === 1478;
    return {x:x + (random()-.5)*(14+depth*45), y:744+depth*148, depth,
      speed:.27+random()*.48, phase:random(), length:5+random()*(11+depth*26),
      ink:red ? 0 : random()<.32 ? 1 : 2};
  });

  // Pre-engrave several little spirals with broken parallel lines and a lit upper rim.
  function curl() {
    const stamp = document.createElement('canvas');
    stamp.width = stamp.height = 120;
    const ink = stamp.getContext('2d');
    ink.translate(60,60);
    const shading = ink.createRadialGradient(-7,-10,3,0,0,53);
    shading.addColorStop(0,'#172729dd');
    shading.addColorStop(.74,'#293835ad');
    shading.addColorStop(1,'#29383500');
    ink.fillStyle = shading;
    ink.fillRect(-60,-60,120,120);
    const phase = random()*tau;
    for (let i=0; i<13; i++) {
      const start = 1.45 + random()*1.9, end = 5.4 + random()*1.95;
      ink.beginPath();
      for (let a=start; a<end; a+=.08) {
        const r = 7 + i*3 + (a-start)*1.6 + sin(3*a+phase)*2 + random();
        ink.lineTo(r*cos(a),r*sin(a));
      }
      ink.lineWidth = 1+random();
      ink.strokeStyle = i>8 ? '#ffe5a4' : i%2 ? '#d9c391' : '#82918a';
      ink.stroke();
    }
    return stamp;
  }
  let curls;
  function steam(t,x,y,reach,rise,phase) {
    const ctx = stack.ctx;
    for (let i=0; i<mode.trails; i++) {
      const age = (t*.22 + phase + i/mode.trails)%1;
      const r = 9 + (35 + 8*cos(i*3))*age;
      const cx = x + reach*age**1.28;
      const cy = y - rise*Math.sqrt(age) + age*(10*sin(age*12+phase)+6*cos(i*2));
      ctx.save();
      ctx.translate(cx,cy);
      ctx.rotate(age*1.3-.65 + sin(i)*.4);
      ctx.globalAlpha = .69*Math.min(1,age*20)*(1-age);
      ctx.drawImage(curls[i%5],-r,-r,2*r,2*r);
      ctx.restore();
    }
  }
  function spark(ctx,x,y,r) {
    ctx.beginPath();
    ctx.moveTo(x-r,y);
    ctx.lineTo(x-.11*r,y-.11*r);
    ctx.lineTo(x,y-r*1.35);
    ctx.lineTo(x+.11*r,y-.11*r);
    ctx.lineTo(x+r,y);
    ctx.lineTo(x+.11*r,y+.11*r);
    ctx.lineTo(x,y+r*1.35);
    ctx.lineTo(x-.11*r,y+.11*r);
    ctx.fill();
  }
  // Bake the halo and the tiny glints once. Rescaling the same source
  // avoids rebuilding hundreds of paths and gradients every water frame.
  function stamp(w,h,paint) {
    const c = document.createElement('canvas');
    c.width=w; c.height=h;
    paint(c.getContext('2d'));
    return c;
  }
  const glow = stamp(72,72,ctx => {
    const halo=ctx.createRadialGradient(36,36,0,36,36,36);
    halo.addColorStop(0,'#ffde72');
    halo.addColorStop(1,'#ed711300');
    ctx.fillStyle=halo;
    ctx.fillRect(0,0,72,72);
  });
  const shimmer = stamp(32,42,ctx => {
    ctx.fillStyle='#fff6ce';
    spark(ctx,16,21,15);
  });
  const bands = ['#ff6a37','#0a1a1a','#ffe295'].map(color=>stamp(48,8,ctx=>{
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.moveTo(0,5); ctx.lineTo(26,0); ctx.lineTo(48,3); ctx.lineTo(34,8);
    ctx.fill();
  }));
  function light(ctx,list,t,offset) {
    for (let n=0;n<list.length;n++) {
      const [x,y]=list[n], i=n+offset;
      const k=.58+.2*sin(3*t+i*5)+.13*sin(8*t+i)+.09*cos(13*t+i*3);
      const r=23+k*14;
      ctx.globalAlpha=k*.44;
      ctx.drawImage(glow,x-r,y-r,r*2,r*2);
      ctx.globalAlpha=k*.83;
      ctx.drawImage(shimmer,x-k*10,y-k*14,k*20,k*28);
    }
  }
  // A short flight across the clear quarter of the moon, then a long quiet interval.
  function flight(t) {
    const ctx=sky.ctx;
    ctx.fillStyle = '#0c191a';
    for (let i=0; i<3; i++) {
      const a = ((t+23)%26 - i*.67)/5;
      if (a<0 || a>1) continue;
      const x = 1160-196*a, y = 127-19*a+i*18+8*sin(6*a+i);
      const wing = 2+5*sin(14*t+i)*Math.max(0,cos(3*t+i));
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(.15*sin(t+i));
      ctx.globalAlpha = Math.min(1,10*a,6*(1-a));
      ctx.beginPath();
      ctx.moveTo(-6,0);
      ctx.lineTo(-3,-1.3);
      ctx.quadraticCurveTo(-6,-wing,-10,-wing+1);
      ctx.quadraticCurveTo(-5,-wing-2,-1,-1);
      ctx.quadraticCurveTo(3,-wing-2,10,-wing-1);
      ctx.quadraticCurveTo(6,-wing,2,-.4);
      ctx.lineTo(6,1.3);
      ctx.lineTo(-2,1.3);
      ctx.fill();
      ctx.restore();
    }
  }
  function paintWater(t) {
    water.clear();
    const ctx=water.ctx;
    for (let i=0; i<mode.waves; i++) {
      const p = ripples[i], a = (p.phase + t*p.speed)%1, light = sin(a*PI);
      if (light<.16) continue;
      const x = p.x + (a-.5)*(12+30*p.depth), y = p.y + a*4;
      const w = p.length*light;
      ctx.globalAlpha = .8*light*light*(1-.81*p.depth);
      ctx.drawImage(bands[p.ink],x-w*.66,y-1-p.depth,w*1.21,1.7+p.depth);
      if (light>.94 && p.phase<.08 && p.ink===2) {
        const r=95*(light-.94);
        ctx.drawImage(shimmer,x-r,y-r*1.4,r*2,r*2.8);
      }
    }
  }
  function paintSky(t) {
    sky.clear();
    flight(t);
    const ctx=sky.ctx;
    for (let i=0; i<stars.length; i++) {
      const [x,y]=stars[i], r=7+i%4;
      ctx.globalAlpha=(.5+.5*cos(t*(1.1+.09*i)+i*4))**5;
      ctx.drawImage(shimmer,x-r,y-r*1.4,r*2,r*2.8);
    }
  }
  function paintSteam(t) {
    stack.clear();
    curls ||= Array.from({length:5},curl);
    steam(t,1268,471,132,38,0);
    steam(t,1314,468,164,37,.33);
    steam(t,1387,519,165,34,.67);
    light(stack.ctx,upperLamps,t,lamps.length);
  }
  let frame=0, timer=0, fitted=false, last=0, elapsed=0, painted=-1, lastSky=-1, lastSteam=-1;
  function animate(now) {
    frame=0;
    // Measure here, where the browser is about to lay the page out anyway.
    if (!fitted) { fitPlate(); fitted=true; }
    if (last) elapsed+=Math.min(250,now-last)*.001;
    last=now;
    const t=elapsed, fps=window.Flow?.idle ? mode.resting : mode.fps;
    // Cap the opening glint independently. Only the type needs the faster
    // cadence. A sleeping timer avoids an idle callback on every refresh.
    if (t>.37 && t<1.8) gilt.setAttribute('gradientTransform','translate('+ (t-.37)*720 +' 0)');
    if (t>=1.65 || t-painted >= .91/fps) {
      painted=t;
      if (t-lastSky>.22 || (t+23)%26<6.5) { paintSky(t); lastSky=t; }
      if (t-lastSteam>.09) { paintSteam(t); lastSteam=t; }
      deck.clear();
      light(deck.ctx,lamps,t,0);
      if (!portrait) paintWater(t);
    }
    const rate=t<1.65 ? Math.max(fps,30-6*(window.Flow?.level || 0)) : fps;
    timer=setTimeout(()=>{ timer=0; frame=requestAnimationFrame(animate); },Math.max(1,1000/rate-9));
  }
  function sync() {
    const onTitle=root.dataset.screen==='title';
    const run=onTitle && !root.inert && !cam.inert && !title.inert && !document.hidden &&
      !window.Flow?.covered && !reduced.matches && !document.documentElement.classList.contains('sevens-reduced');
    title.classList.toggle('river-running',run);
    if (!onTitle) elapsed=0;
    if (run && !frame && !timer) {
      fitted=false;
      painted=lastSky=lastSteam=-1;
      frame=requestAnimationFrame(animate);
    } else if (!run && (frame || timer)) {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      frame=timer=last=0;
    }
  }
  const observer=new MutationObserver(sync);
  for (const node of [root,cam,title]) observer.observe(node,{attributeFilter:['data-screen','inert']});
  function refit() {
    if (frame || timer) {
      fitPlate(); fitted=true;
      painted=lastSky=lastSteam=-1;
    }
  }
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('resize',refit);
  window.addEventListener('sevens-quality',refit);
  window.addEventListener('sevens-cover',sync);
  window.addEventListener('sevens-motion',sync);
  reduced.addEventListener('change',sync);
  sync();
})();

;
// What the Eye says in each of its tempers, and the ticket and table lines that
// carry it. The drawings live in house-eye.js.
(() => {
  'use strict';
  // First meeting, rematch after a player win or loss, then the table
  // reactions. Only the most recent final score is kept for each sitter.
  const voices = {
    widow:{
      hello:'I always wear black on a first date.',
      won:'I wore black for your #. Did you notice?', lost:'I kept your # under my pillow.',
      ride:'For me, darling?', bust:'Such sweet sorrow.', win:'Keep the ring.', loss:'Till debt do us part.',
      charlie:'Seven red roses!', saved:'You lucky thing.', stand:'A kiss for luck.',
      pitch:56, vowel:620, tune:[72,69,65,67,64], beat:.16,
    },
    clock:{
      hello:'I’ll wind the clock. You mind the hands.',
      won:'#. My watch ran slow that night.', lost:'You stopped at #. Shall I reset you?',
      ride:'On the count of three.', bust:'Past the hour!', win:'A second too late.', loss:'Time’s up.',
      charlie:'An extra hour?', saved:'Spare parts!', tick:'New hour, new rule.',
      pitch:50, vowel:350, tune:[74,67,74,67,79], beat:.115,
    },
    baron:{
      hello:'I shall have what you’re having.',
      won:'Your # was exquisite. I want one.', lost:'Only #? My tailor did better.',
      ride:'I’ll match that.', bust:'Quite beneath us.', win:'Keep your receipt.', loss:'A tidy commission.',
      charlie:'I must have it!', saved:'A perfect double.', stand:'How very civil.',
      pitch:42, vowel:520, tune:[65,69,72,69,65], beat:.145,
    },
    vault:{
      hello:'Everything has a price. Even luck.',
      won:'You took # off me. Time for collateral.', lost:'I’ve still got your # in the vault.',
      ride:'Put it on account.', bust:'Mine for keeps.', win:'Here’s your key.', loss:'Lock it up.',
      charlie:'A master key!', saved:'Spare key, eh?', stand:'The lock turns.',
      pitch:39, vowel:690, tune:[53,60,58,57,48], beat:.12,
    },
    devil:{
      hello:'My door opens both ways. Once.',
      won:'You left with #. I left the door open.', lost:'#. I knew you’d be back for the rest.',
      ride:'Now we’re talking.', bust:'It’s warm down here.', win:'We’ll meet again.', loss:'Welcome home.',
      charlie:'Angels on the felt!', saved:'Divine mercy?', stand:'Still breathing?',
      pitch:34, vowel:470, tune:[50,56,57,56,44], beat:.19,
    },
    ferry:{
      hello:'The fare is paid on the far bank.',
      won:'#. You know the river better than I.', lost:'I dredged up your # at dawn.',
      ride:'All aboard.', bust:'Overboard!', win:'Dry land at last.', loss:'Down we go.',
      charlie:'The water parts.', saved:'Still afloat.', stand:'Mind the current.',
      pitch:40, vowel:325, tune:[62,69,70,65,62], beat:.21,
    },
    fog:{
      hello:'Try counting in a room full of smoke.',
      won:'You saw through me for # last time.', lost:'I can still see your # through the haze.',
      ride:'Take a deep breath.', bust:'Up in smoke.', win:'The fog lifts.', loss:'Lights out.',
      charlie:'Clear as day!', saved:'A little air.', stand:'Now you see it.',
      pitch:54, vowel:380, tune:[69,76,72,67], beat:.155,
    },
    toll:{
      hello:'Small change goes straight in my pocket.',
      won:'I owe you #. Mind paying the toll?', lost:'I remember you. # in small change.',
      ride:'Double toll.', bust:'Exact change!', win:'Paid in full.', loss:'Next in line!',
      charlie:'A royal sum!', saved:'Keep the change.', stand:'Count it twice.',
      pitch:39, vowel:690, tune:[53,60,58,57], beat:.12,
    },
    miser:{
      hello:'I’ve crossed one hand off your bill.',
      won:'#. I’ve checked the figures twice.', lost:'Last entry, #. Same again?',
      ride:'In ink, please.', bust:'Write it off.', win:'A clerical error.', loss:'Books balanced.',
      charlie:'Carry the seven!', saved:'A rounding error.', stand:'Duly noted.',
      pitch:53, vowel:815, tune:[72,71,69,64], beat:.095,
    },
    gale:{
      hello:'Two cards down before you blink.',
      won:'You swept me for #. Race you again.', lost:'# last time. Try to keep up.',
      ride:'Faster!', bust:'Too quick for you?', win:'You caught me.', loss:'Gone in a flash.',
      charlie:'Seven in a flash!', saved:'Nice catch.', stand:'On your marks.',
      pitch:48, vowel:720, tune:[65,67,69,72,77], beat:.075,
    },
    moth:{
      hello:'I’ve put your specials on ice.',
      won:'# melted the ice last time.', lost:'Your # is still frozen solid.',
      ride:'A cold gamble.', bust:'Shattered.', win:'Spring already?', loss:'Sleep till spring.',
      charlie:'A sudden thaw!', saved:'Thin ice.', stand:'Cold feet?',
      pitch:58, vowel:335, tune:[81,76,79,74], beat:.17,
    },
    dark:{
      hello:'You owe me two hands for every pair.',
      won:'#. This time I collect.', lost:'# buys you the same seat as before.',
      ride:'Stake it all.', bust:'A double debt.', win:'The crown is yours.', loss:'The House stands.',
      charlie:'Seven crowns!', saved:'A royal pardon.', stand:'Pay tribute.',
      pitch:36, vowel:590, tune:[53,48,50,46], beat:.195,
    },
    dealer:{
      hello:'Six signatures. One last wager.',
      won:'You cleared #. Here by choice this time?', lost:'Last time you left # on my table.',
      ride:'Call it.', bust:'Pay the dealer.', win:'We’re square.', loss:'Name your stake.',
      charlie:'All seven!', saved:'One more draw.', stand:'Cards down.',
      pitch:43, vowel:400, tune:[62,66,69,74], beat:.165,
    },
  };
  const memoryKey = id => 'sevens.rival.' + id;
  const current=()=>S.duel?'dealer':S.boss?.id;
  function greeting(id) {
    const voice=voices[id];
    try {
      const prior=JSON.parse(localStorage.getItem(memoryKey(id)));
      if (Number.isSafeInteger(prior?.take)) return (prior.won ? voice.won : voice.lost).replace('#',prior.take.toLocaleString());
    } catch {}
    return voice.hello;
  }

  // Voiced syllables use the effects bus, like the card sounds. The short
  // entrance motif answers in the house band's vibraphone register.
  function speak(id,event='hello') {
    const { pitch, vowel, beat, tune }=voices[id];
    const surprise=event==='win' || event==='charlie' || event==='saved';
    const syllables=surprise ? [3,9] : event==='bust' ? [4,1,-3] : [0,4,-1];
    syllables.forEach((n,i) => Sound.rivalNote(pitch+n,i*beat,.095+beat*.35,i===1?vowel*.78:vowel));
    if(event==='hello' && Sound.musicOn && Sound.volume('music')) {
      tune.forEach((n,i) => Sound.rivalNote(n,.32+i*beat,i===tune.length-1 ? .91 : .38));
    }
  }
  function ticket(panel) {
    const target=panel.querySelector('.tc-target'), id=current();
    if(!target || !voices[id] || target.querySelector('.house-eye')) return;
    target.insertAdjacentHTML('beforeend',HouseEye.figure(id));
    const line = panel.querySelector('.flav');
    line.textContent='“'+greeting(id)+'”';
    line.classList.add('sit-greeting');
    if (S.boss) panel.querySelector('.tc-boss p').textContent=Nemeses.rule(true);
    speak(id);
  }
  function venue() {
    HouseEye.seat(current());
    document.querySelector('.sit-remark')?.remove();
  }
  function remark(id,event) {
    const line=voices[id][event];
    if(!line) return;
    if (!S.rehearsal && (event==='win' || event==='loss')) {
      try { localStorage.setItem(memoryKey(id),JSON.stringify({take:S.take,won:event==='win'})); } catch {}
    }
    if(event!=='stand' && event!=='tick') speak(id,event);
    const ribbon=document.querySelector('#table .salon-title') || document.querySelector('#table .venue .ribbon');
    ribbon.querySelector('.sit-remark')?.remove();
    const note=document.createElement('span');
    note.className='sit-remark';
    note.textContent='“'+line+'”';
    note.setAttribute('role','status');
    ribbon.append(note);
    setTimeout(()=>note.remove(),1800);
  }

  function react(event) {
    if(!current()) return;
    if(voices[current()]) remark(current(),event);
    HouseEye.tell(event);
  }
  window.Cameos={ticket,venue,react,speak};
})();

;
// House of Sevens · The cashier's press. All dimensions in stage pixels.
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const repeat = (n, f) => Array.from({length:n}, (_,i) => f(i)).join('');
  const mirror = shape => shape + '<g transform="scale(-1 1)">' + shape + '</g>';
  const gold = 'url(#tr-brass)', paper = 'url(#tr-stock)', red = 'url(#tr-velvet)';
  const ink = '#281508';
  const gradient = (id, colors, vertical = false) =>
    `<linearGradient id="tr-${id}" ${vertical ? 'x2="0" y2="1"' : ''}>
      ${colors.map((c,i) => `<stop offset="${i/(colors.length-1)}" stop-color="#${c}"/>`).join('')}
    </linearGradient>`;

  const defs = `<defs>
    ${gradient('stock',['bd7d31','ffe695','fff9dd','fff5c4','ffc459','fff2c0','ad691b'])}
    ${gradient('velvet',['5b0805','b81709','df2714','980e06','6f0906'],true)}
    ${gradient('brass',['d89530','ffffc0','fdc949','b86717','ffe572','fee593'],true)}
    <pattern id="tr-hatch" patternUnits="userSpaceOnUse" width="5" height="5">
      <path d="M-1 1L1 -1M0 5L5 0M4 6L6 4" stroke="#421600" opacity=".48"/>
    </pattern>
    <path id="tr-diamond" d="M0-18Q2-2 13 0Q2 2 0 18Q-2 2-13 0Q-2-2 0-18Z"/>
    <path id="tr-line" d="M-340 42 Q0-49 340 42"/>
    <path id="tr-cloth" d="M-344-48Q0-138 344-48L325 68Q0-6-325 68Z"/>
    <clipPath id="tr-fold"><use href="#tr-cloth"/></clipPath>
    <clipPath id="tr-horizon"><rect x="-500" y="-340" width="1000" height="360"/></clipPath>
  </defs>`;

  // Fine lathe work beneath the award, printed in opposing directions.
  const engine = `<g class="tr-engine" fill="none" stroke="#fff1a7">
    ${repeat(30,i => `<ellipse rx="222" ry="79" transform="rotate(${i*6})"/>`)}
    <circle r="224" stroke-dasharray="2 10" stroke-width="9"/>
    <circle r="235" stroke-width="2"/>
  </g>`;
  function light(n, radius) {
    return `<g class="tr-light" fill="${gold}">${repeat(n,i =>
      `<path transform="rotate(${360*i/n})" d="M-9-40L0-${radius-(i%2)*53}L9-40Z"/>`)}</g>`;
  }
  const stars = (x,y) => mirror(`<g transform="translate(${x} ${y})" fill="#fffcc0" stroke="#b47521">
      <use class="tr-spark" href="#tr-diamond"/>
      <use class="tr-spark" href="#tr-diamond" x="-30" y="-24" />
    </g>`);

  // Three lobes on the crown share the same centre as the sun over the felt.
  const crown = `<g class="tr-crown" stroke="${ink}" stroke-linejoin="round" stroke-width="4" fill="${gold}">
    <path d="M-95-87L-127-182Q-35-107 0-223Q35-107 127-182L95-87Z"/>
    <path d="M-116-161L-89-96Q0-118 89-96L116-161Q30-101 0-192Q-30-101-116-161" fill="url(#tr-hatch)" stroke-width="2"/>
    ${mirror(`<circle cx="127" cy="-185" r="11"/><path d="M62-121l12-15 6 16-12 12Z" fill="#096053" stroke-width="2"/>`)}
    <circle cy="-224" r="12"/>
    <path d="M-101-103Q0-127 101-103L99-80Q0-105-99-80Z"/>
    <path d="M0-179L19-148 0-122-19-148Z" fill="${red}"/><path d="M0-171L0-133-12-148Z" fill="#ff9481" stroke="none"/>
  </g>`;
  function fan(ranks) {
    return ranks.map((n,i) => {
      const angle = (i - (ranks.length - 1) / 2) * Math.min(18, 110 / Math.max(1, ranks.length - 1));
      return `<g class="tr-card" transform="rotate(${angle})" data-angle="${angle}">
        <rect x="-39" y="-232" width="78" height="128" rx="8" fill="${paper}" stroke="${ink}" stroke-width="4"/>
        <rect x="-32" y="-225" width="64" height="115" rx="5" fill="none" stroke="#a76629" stroke-width="2"/>
        <g fill="${i%2 ? '#0e483f' : '#a9120c'}"><text y="-184" font-size="34">${Number(n)}</text><use href="#tr-diamond" y="-162"/></g>
      </g>`;
    }).join('');
  }
  const ends = mirror(`<g class="tr-end" stroke="${ink}" stroke-width="5" stroke-linejoin="round">
    <path d="M293-12Q411 44 466-3L422 55L459 114Q360 82 286 97Z" fill="${red}"/>
    <path d="M347 25Q383 44 434 23L410 54L436 96Q390 82 324 82" fill="none" stroke="#ffce75" stroke-width="3"/>
    <path d="M286 97L325 68L334 7L292-4Z" fill="#55110d"/>
    <path d="M321 67L366 74L345 16L330 12Z" fill="url(#tr-hatch)" stroke="none"/>
  </g>`);
  function award(d, charlie) {
    const ornate = d.boss || charlie;
    const size = charlie ? 48 : 60;
    return `<g clip-path="${charlie ? 'url(#tr-horizon)' : 'none'}">
        ${ornate ? engine : ''}${light(32,ornate ? 296 : 235)}
      </g>
      ${charlie ? fan(d.ranks) : d.boss ? crown : ''}
      ${ends}
      <g class="tr-band">
        <use href="#tr-cloth" fill="#6a2808" y="6" stroke="${ink}" stroke-width="6"/>
        <use href="#tr-cloth" fill="${paper}" stroke="${ink}" stroke-width="5"/>
        <path d="M-339-36Q0-124 339-36M-325 56Q0-19 325 56" fill="none" stroke="#a26b24" stroke-width="3"/>
        <path d="M-336-29Q0-117 336-29M-323 49Q0-26 323 49" fill="none" stroke="#a26b24" stroke-dasharray="2 4" stroke-width="2"/>
        <g clip-path="url(#tr-fold)"><path class="tr-sheen" d="M-110 90L-16-100H62L-33 90ZM-15 90L81-100H93L-3 90Z" fill="#fff" opacity=".64"/></g>
        <text font-size="${size}" fill="${ink}" stroke="#fff4b0" stroke-width="2" paint-order="stroke"><textPath class="tr-title" startOffset="50%" href="#tr-line"></textPath></text>
      </g>
      <g class="tr-tab">
        <path d="M-244 37H244L218 73L244 109H-244L-218 73Z" fill="${red}" stroke="${ink}" stroke-width="5"/>
        <path d="M-226 46H226L206 73L226 100H-226L-206 73Z" fill="none" stroke="#ffcf74" stroke-width="2"/>
        <text class="tr-small tr-detail" y="84" fill="#fff6d1"/>
      </g>
      ${stars(330,-45)}${ornate ? stars(194,-164) : ''}`;
  }

  function stamp(compact) {
    const width = compact ? 216 : 338;
    return `<g transform="rotate(-6)"><g class="tr-die">
      <rect x="-${width}" y="-85" width="${width*2}" height="170" rx="13" fill="#fff0c7" stroke="${ink}" stroke-width="4"/>
      <rect x="-${width-9}" y="-76" width="${width*2-18}" height="152" rx="7" fill="none" stroke="#a3140f" stroke-width="6"/>
      <rect x="-${width-17}" y="-68" width="${width*2-34}" height="136" fill="none" stroke="#a3140f" stroke-width="2"/>
      <rect x="-${width-17}" y="14" width="${width*2-34}" height="54" fill="#921710"/>
      <text y="-4" class="tr-title" font-size="${compact ? 66 : 56}" fill="#941008"/>
      <text y="53" class="tr-small tr-detail" fill="#fff2cc"/>
      ${mirror(`<use x="${width-55}" y="40" href="#tr-diamond" fill="#ffdf99"/>`)}
      <rect x="-${width}" y="-85" width="${width*2}" height="170" rx="13" fill="url(#tr-hatch)" opacity=".28"/>
    </g></g>`;
  }

  function payout(d) {
    const radius = d.jackpot ? 129 : d.hot ? 110 : 90;
    return `${d.jackpot ? engine + crown : ''}${light(d.jackpot ? 36 : 24, radius + 68)}
      <g class="tr-coin">
        <circle r="${radius}" cy="7" fill="#974115" stroke="${ink}" stroke-width="5"/>
        <circle r="${radius}" fill="${gold}" stroke="${ink}" stroke-width="4"/>
        <circle r="${radius-9}" fill="none" stroke="#8b3d15" stroke-dasharray="3 5" stroke-width="8"/>
        <circle r="${radius-17}" fill="${d.jackpot ? '#382058' : d.hot ? red : '#164536'}" stroke="${ink}" stroke-width="3"/>
        <circle r="${radius-22}" fill="none" stroke="#f1c261" stroke-width="2"/>
        <text class="tr-title" font-size="70" fill="#fff5c7" y="23"/>
        <path d="M-30-43H-6L0-49L6-43H30L6-40L0-35L-6-40ZM-30 43H-6L0 49L6 43H30L6 40L0 35L-6 40Z" fill="${gold}"/>
      </g>${d.jackpot ? stars(129,-52) + stars(104,86) : d.hot ? stars(94,-68) : ''}`;
  }

  const times = {
    win:[1740,625], loss:[1640,990], charlie:[1300,1200], match:[1340,850],
    caught:[1230,990], bust:[980,620], pay:[1100,630]
  };
  function play(type, d={}) {
    const host = document.getElementById('pops');
    if (!host || !Object.hasOwn(times,type)) return false;
    if (type === 'charlie' && !Array.isArray(d.ranks)) return false;
    const charlie = type === 'charlie', pay = type === 'pay';
    const compact = type === 'bust' || type === 'caught';
    const won = type === 'win' || charlie || (type === 'match' && d.take>d.target);
    const title = {
      win:'House beaten', loss:'The house wins', caught:'Caught', bust:'BUST',
      charlie: d.title ?? (d.ranks?.length === 6 ? 'Six-card Charlie' : 'Seven-card Charlie'),
      match: won ? 'Match won' : d.take === d.target ? 'Dead heat' : d.rival + ' wins',
      pay: d.total == null ? null : ticketScore(d.total)
    }[type];
    const detail = {
      charlie:d.detail ?? `+15 chips and ×${d.odds} odds`,
      bust:`Pair of ${d.rank}s`, caught:'The House voids this hand'
    }[type] || `${d.take?.toLocaleString()} against ${d.target?.toLocaleString()}`;
    const el = document.createElementNS('http://www.w3.org/2000/svg','svg');
    el.setAttribute('class','triumph tr-'+type);
    el.setAttribute('viewBox','-500 -325 1000 650');
    el.setAttribute('aria-hidden','true');
    el.innerHTML = defs + (pay ? payout(d) : won ? award(d,charlie) : stamp(compact));
    el.querySelector('.tr-title').textContent = title;
    if (!pay) el.querySelector('.tr-detail').textContent = detail;
    host.querySelector('.triumph')?.remove();
    host.appendChild(el);
    function fit(selector,width) {
      const text = el.querySelector(selector);
      if (text.getComputedTextLength() > width) {
        text.setAttribute('textLength',width);
        text.setAttribute('lengthAdjust','spacingAndGlyphs');
      }
    }
    fit('.tr-title', pay ? (d.hot ? 157 : 124) : compact ? 362 : 591);
    if (!pay) fit('.tr-detail',compact ? 255 : 380);
    const ms = type === 'win' && !d.boss && !d.quick ? 1120 : times[type][d.quick ? 1 : 0];
    const still = REDUCED || reduced.matches;
    // Use a single clock for the exit, even if the game is in hit-stop.
    const exit = el.animate([
      {opacity:still ? 1 : 0}, {opacity:1,offset:.06}, {opacity:1,offset:.82}, {opacity:0}
    ],{duration:ms,fill:'both'});
    exit.onfinish = () => el.remove();
    if (d.jackpot && !still && !d.quick) FX.chipRain(V.W/2, posC('#rowAnchor').cy, 24);
    if (still) {
      el.querySelectorAll('.tr-sheen,.tr-light,.tr-engine').forEach(node => node.remove());
      return true;
    }
    const animate = (selector,frames,duration,delay=0,easing='cubic-bezier(.2,.75,.25,1)') =>
      el.querySelectorAll(selector).forEach((node,i) => {
        node.animate(typeof frames === 'function' ? frames(node,i) : frames, {
          duration:duration*ms, delay:delay*ms, easing, fill:'both'
        });
      });
    const turn = deg => `rotate(${deg}deg)`;
    animate('.tr-engine',{transform:[turn(-21),turn(13)],opacity:[0,.78,.08]},1,0,'linear');
    animate('.tr-light',{transform:['scale(.32)','scale(1)','scale(1.1)'],opacity:[0,.87,0]},.96,0,'ease-out');
    animate('.tr-card', node => {
      const a = +node.dataset.angle;
      return {transform:['translateY(150px)',turn(a*1.075),turn(a)]};
    },.43);
    animate('.tr-crown',{transform:['translateY(154px)','translateY(-10px)','translateY(0)']},.37);
    animate('.tr-end',{transform:['translateX(-213px) rotate(-9deg)','translateX(12px) rotate(2deg)','translateX(0)']},.32);
    animate('.tr-band',{transform:['translateY(80px) scale(.76)','translateY(-6px) scale(1.02)','translateY(0)']},.28);
    animate('.tr-sheen',{transform:['translateX(-465px)','translateX(465px)']},.47,.12,'ease-in-out');
    animate('.tr-tab',{transform:['translateY(-52px)','translateY(5px)','translateY(0)'],opacity:[0,1,1]},.21,.06);
    animate('.tr-spark',(_,i)=>({transform:['scale(0)',`scale(${i%2 ? 1 : 1.65})`,'scale(0)']}),.46,.24,'ease-in-out');
    animate('.tr-coin',{transform:['translateY(74px) rotate(-18deg) scale(.6)','translateY(-7px) rotate(3deg) scale(1.07)','translateY(0)']},.31);
    animate('.tr-die',{transform:['scale(1.54)','scale(.97)','scale(1)']},.18);
    return true;
  }
  window.Triumph = {play};
})();

;
// The Drowned Register and the river crossings between houses.
'use strict';
window.Hollows = (() => {
  const bosses = [{ id:'ferry', name:'The Ferryman', k:0.9,
    rule:'A Ride or Charlie pays in full. All other hands pay half.' }];
  const marks = ['widow', 'clock', 'baron', 'vault', 'devil'];
  const entries = [
    ['ebb', 'Eclipse', 'Secret deck', 'Beat a rival on the Black Tide.', 'The Widow lays a black veil across two sevens. Both carry an Eclipse mark.', true],
    ['wake', 'Undertow', 'Secret deck', 'Tuck a seven in your pocket. Bring it back safely.', 'A seven came back from the river. Another card followed it home.', true],
    ['eclipse', 'The dark sun', 'Legendary card', 'Spend an evening with the Widow. Bank what she leaves you.', 'An Eclipse on the face doubles the odds for that hand. The mark stays with the card for the run.', true],
    ['royal', 'The drowned king', 'Legendary card', 'Buy a royal seal from the Baron. Cash it on the felt.', 'A Royal card scores 15 extra chips and adds 0.5 odds. No one knows who wears the crown beneath the water.', true],
    ['omen', 'The phantom bell', 'Rare omen', 'Sometimes the bell rings at a high-stakes table. Nobody is pulling the rope.', 'The river called out a seven by name and gave it an Eclipse mark. It will keep the mark for this run.', true],
    ['pair', 'A double life', 'Charm bond', 'Bring a pair of kindred charms to the table.', 'The backs of two charms fit together. Open Pairs at the table to see how to bring the others to life.', true],
    ['widow', 'The Widow', 'The Riverboat Belle', 'A black veil flutters at the first crossing.', 'There are three prices for a broken heart. The closer you get, the more of it she offers.'],
    ['clock', 'The Clockmaker', 'The Velvet Lounge', 'Take the skiff after leaving the Belle.', 'His watch struck thirteen. By the time I counted, the hour had changed the rules again.'],
    ['baron', 'The Baron', 'The Sapphire Club', 'Look for a second reflection on the way to the club.', 'He stole the reflection of my charm. At dawn I saw it hanging from his waistcoat.'],
    ['vault', 'The Collector', 'The Gilded Cage', 'A locked box travels to the Cage by skiff.', 'The last thing on my rack was locked in the vault. He gave it back with a little dust on it.'],
    ['devil', 'The Devil', 'The Grand Salon', 'The skiff makes its last stop at the Salon.', 'He offered me one more hand. I still have his receipt. The paper is warm.'],
    ['ferry', 'The Ferryman', 'Secret rival', 'Beat all five skiff rivals across runs. Or bank an Eclipse and beat two in one run. Ask for the third passage.', 'The fare was a hand cut in half. He laid the oar at my feet. I left him my cards.'],
    ['light', 'Keep the lantern', 'Ending I', 'Beat the Ferryman and listen to the light.', 'The light knows every name ever scratched out of the ledger. I read them at night. When the fog lifts, I row.', true],
    ['free', 'Cut the line', 'Ending II', 'Beat the Ferryman and listen to the water.', 'I cut the line. A hundred passengers stepped onto the bank, dry as Sunday morning. The boat went down empty.', true],
  ].map(([id,name,kind,hint,story,art]) => ({id,name,kind,hint,story,art}));
  const find = id => entries.find(e => e.id === id);
  const offers = [
    { title:'A veil of ink', text:'“Two sevens. One for me and one for the man who never came home.”',
      cost:5, seal:'eclipse', ranks:[7,7], line:'Mark up to two plain sevens with Eclipse. Each doubles the odds.' },
    { title:'Borrowed time', text:'He takes two minutes from the end of your life. You can spend them at the tables.',
      cost:7, line:'Get two extra Peeks at each of the next three tables.' },
    { title:'The stolen seal', text:'“A perfect forgery,” says the Baron. “Even the king believed it.”',
      cost:6, seal:'royal', ranks:[10,11], line:'Crown a plain 10 and 11 if available. Each adds 15 chips and 0.5 odds.' },
    { title:'An empty drawer', text:'The Collector takes out four drawers. Each one is exactly the size of a playing card.',
      cost:7, remove:true, ranks:[11,11,11,11], line:'Remove up to four unmarked 11s from your deck for this run.' },
    { title:'The crooked straight', text:'“Six to tempt you. Seven to keep you. Eight to tie the knot.”',
      cost:8, line:'Six, seven and eight in one hand pay ×3 odds throughout the Grand Salon.' },
  ];
  function rival(venue) {
    const route = S?.stats?.passage;
    if (!route || S.duel || S.match || route.venue !== venue || venue < 1 || venue > 5) return null;
    return route.ferry ? bosses[0] : Nemeses.bosses[venue - 1];
  }
  function terms() {
    if (S?.round?.bell && !S.shop) return 'The phantom bell rang. A seven gained Eclipse for this run.';
    const guest = rival(S?.venue);
    if (guest && !S.boss) {
      if (S.stats.passage.deal && S.venue === 2) return 'Two borrowed Peeks per table. The Clockmaker waits.';
      if (S.stats.passage.deal && S.venue === 5) return 'Bank 6, 7 and 8 for ×3 here. The Devil waits.';
      return 'Black Tide  ·  ' + guest.name + ' waits at the boss table.';
    }
    return '';
  }
  function borrowed() {
    return S.venue === 2 && S.stats.passage?.venue === 2 && S.stats.passage.deal;
  }
  // A visit from the bell is rolled only when opening a new high table.
  // No reroll on resume, no order change, and no effect on daily deals.
  function omen() {
    if (window.Bonds?.active().length) S.round.found = ['pair'];
    if (S.duel || S.match || S.table !== 1 || S.venue < 1 || S.rehearsal || Math.random() >= 1/77) return;
    const seven = S.deck.find(c => c.rank === 7 && !c.enh);
    if (seven) { seven.enh = 'eclipse'; S.round.bell = true; Sound.ladder(7, true); }
  }
  function witness(h) {
    if (S.duel || S.rehearsal || S.match) return;
    const got = new Set(S.round.found);
    if (h.fromPocket && h.nums[0]?.rank === 7) got.add('wake');
    for (const card of h.nums) {
      if (card.enh === 'eclipse') { got.add('eclipse'); S.stats.bankedEclipse = true; }
      if (card.enh === 'royal') got.add('royal');
    }
    S.round.found = [...got];
  }
  function proofs(won) {
    if (S.duel || S.rehearsal || S.match) return [];
    const got = [...(S.round.found || [])];
    if (window.Bonds?.active().length) got.push('pair');
    if (S.round.bell) got.push('omen');
    if (won && S.boss && marks.includes(S.boss.id)) {
      got.push('ebb', S.boss.id);
      S.stats.skiffs = (S.stats.skiffs || 0) + 1;
    }
    if (won && S.boss?.id === 'ferry') got.push('ferry');
    return got;
  }
  function ferryUnlocked() {
    const known = Campaign.state().finds;
    return marks.every(id => known.includes(id)) || (S.stats.skiffs >= 2 && S.stats.bankedEclipse);
  }
  function port() { return S.table === 2 && S.venue < 5 && S.take >= S.target && !S.duel && !S.match; }
  function cardsFor(offer) {
    const cards = [];
    for (const rank of offer.ranks || []) {
      const plain = S.deck.find(c => c.rank === rank && !c.enh && !cards.includes(c));
      if (plain) cards.push(plain);
    }
    return cards;
  }
  function depart() {
    if (!port()) return 0;
    const pick = S.round.passage;
    S.stats.passage = null;
    if (pick !== 'tide' && pick !== 'deal' && pick !== 'ferry') return 0;
    const offer = offers[S.venue];
    S.stats.passage = {venue:S.venue + 1, ferry:pick === 'ferry', deal:pick === 'deal'};
    if (pick !== 'deal') return 0;
    const cards = cardsFor(offer);
    if (offer.remove) S.deck = S.deck.filter(c => !cards.includes(c));
    else for (const c of cards) c.enh = offer.seal;
    return offer.cost;
  }
  function discovery(reward) {
    const names = reward?.discoveries?.map(id => find(id)).filter(Boolean) || [];
    if (!names.length) return '';
    const d = names[0], extra = names.length > 1 ? ' +' + (names.length - 1) : '';
    return `<button class="h-found" data-discovery="${d.id}">${d.kind} · ${d.name}${extra} ›</button>`;
  }
  const payments = new WeakMap();
  function receipt(reward) {
    if (S.duel || S.match || !S.round) return '';
    payments.set(S.round, reward);
    const line = discovery(reward);
    return port() ? line + '<button class="h-invite" type="button"></button>' : line + (window.Passages?.receipt() || '');
  }

  function sheet(type, cancel) {
    const book = document.createElement('dialog');
    book.className = 'h-sheet h-' + type;
    book.setAttribute('aria-labelledby','h-heading');
    document.body.append(book);
    book.addEventListener('keydown', e => { e.stopPropagation(); });
    book.addEventListener('cancel', e => { e.preventDefault(); cancel(); });
    book.addEventListener('close', () => book.remove(), {once:true});
    Sound.start(); Sound.slide();
    return book;
  }
  const closeTag = '<button data-dismiss type="button" class="h-close" aria-label="Close">×</button>';
  function scene() {
    return `<div class="h-scene" aria-hidden="true"><i></i><b></b><span></span></div>`;
  }
  const knot = '<div class="h-knot" aria-hidden="true">◆</div>';
  const lead = (top,title) => `<div class="h-kicker">${top}</div><h2 id="h-heading">${title}</h2>`;
  function card(id,name,what,sign,kind='',disabled=false) {
    return `<button class="h-route ${kind}" data-course="${id}" ${disabled?'disabled':''}>
        <b>${name}</b><span>${what}</span><em>${sign} <i>›</i></em></button>`;
  }
  function invite(total) {
    window.Passages?.invite(total, payments.get(S.round), {sheet, card, lead, closeTag});
    const letter = $('#modalPanel .h-invite');
    if (!letter || !port()) return;
    const cost = offers[S.venue].cost;
    const purse = S.cash + total;
    const guest = Nemeses.bosses[S.venue], standard = BOSSES[S.venue+1];
    const update = () => {
      const pick = S.round.passage;
      const taken = ['deal','tide','ferry'].includes(pick);
      const fare = pick === 'deal' ? ' · −$' + cost : '';
      letter.classList.toggle('accepted', taken);
      letter.innerHTML = taken ? `<strong>Black Tide${fare}</strong>${pick==='ferry' ? 'The Ferryman' : guest.name} · Change ›` :
        '<strong>Sealed invitation</strong>Choose your crossing ›';
      const tabs = $('#modalPanel .panel-btns');
      tabs.children[0].textContent = pick === 'deal' ? 'Pay fare & visit lounge' : 'Collect $' + total + ' & visit lounge';
      tabs.children[1].textContent = pick === 'deal' ? 'Pay fare & skip lounge' : 'Collect $' + total + ' & skip lounge';
      const payout = $('#modalPanel .ledger .tot span');
      if (payout) payout.textContent = pick === 'deal' ? `Purse $${purse} − $${cost} fare → $${purse-cost}` : `Total · purse $${S.cash} → $${purse}`;
    };
    update();
    letter.onclick = () => {
      const page = sheet('passage', () => page.close());
      const destination = VENUES[S.venue+1].name;
      const offer = offers[S.venue];
      const sceneHead = `<div class="h-body">${scene()}${closeTag}`;
      function main() {
        page.innerHTML = sceneHead + `<div class="h-copy">
          ${lead('Passage to ' + destination, 'The river forks')}
          <p>Two boats leave at midnight. Your passage decides who deals the last table.</p>
          <div class="h-routes">
          ${card('main', 'The steamboat', standard.name + ' · ' + standard.rule,'Usual passage')}
          ${card('offer', 'The Black Tide', guest.name + ' · ' + guest.rule, 'Board the skiff', 'night')}
          </div>
          ${ferryUnlocked() ? '<button class="h-ferry" data-course="ferry">A third passage · Challenge the Ferryman ›</button>' : ''}
          </div></div>`;
      }
      function pact() {
        const number = cardsFor(offer).length;
        const canPay = purse >= cost && (!offer.ranks || number > 0);
        const sign = !canPay ? purse < cost ? 'Too little cash' : 'No plain cards left' :
          `Pay $${cost}${number?' · '+number+' card'+(number===1?'':'s'):''}`;
        page.innerHTML = sceneHead + `<div class="h-copy">${lead(guest.name + ' · $' + purse + ' after collection', offer.title)}
          <p>${offer.text}</p><div class="h-routes">
          ${card('tide','Sail for free',`Face ${guest.name} at ${destination}. Keep the whole payout.`,'Decline the bargain')}
          ${card('deal','Strike a bargain',offer.line,sign,'night',!canPay)}
          </div><button data-course="back" class="h-ferry">‹ Return to the landing</button></div></div>`;
      }
      page.onclick = e => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const act = btn.dataset.course;
        if (!act) return page.close();
        Sound.click();
        if (act === 'offer' || act === 'back') {
          if (act === 'offer') pact(); else main();
          page.querySelector('.h-route').focus({preventScroll:true}); return;
        }
        if (!Seat.owns()) { page.close(); return; }
        S.round.passage = act;
        if (Seat.capture('cashier',payments.get(S.round))) {
          Sound.stamp(); update();
        }
        page.close();
      };
      main();
      page.showModal();
      page.querySelector('.h-route').focus({preventScroll:true});
    };
  }

  async function ending() {
    const option = await new Promise(resolve => {
      const page = sheet('passage', () => {});
      page.innerHTML = `<div class="h-body">${scene()}<div class="h-copy">
        ${lead('A debt of seven souls', 'The last crossing')}
        <p>He lays his oar at your feet. The passengers are waiting. So is the river.</p>
        <div class="h-routes">
        ${card('free','Cut the line','Set the passengers free. Take the last $7 from the till.','Release them')}
        ${card('light','Keep the lantern','Take his place. Every unmarked seven gains Eclipse for this run.','Light the river','night')}
        </div></div></div>`;
      page.onclick = e => {
        const btn = e.target.closest('[data-course]');
        if (!btn || !Seat.owns()) { if(btn) {page.close(); resolve(null);} return; }
        const key = btn.dataset.course;
        Sound.win();
        page.querySelector('.h-copy').innerHTML = `${lead(find(key).kind,find(key).name)}
          <p class="h-finale">${find(key).story}</p>
          <button class="h-commit" data-accept>Sign the register ›</button>`;
        const sign = page.querySelector('[data-accept]');
        sign.onclick = () => { Sound.stamp(); page.close(); resolve(key); };
        sign.focus();
      };
      page.showModal();
    });
    if (!option || !Seat.owns()) return;
    // Store the choice on the paid slip before moving on. The run benefit
    // and the signed page can each be recovered after a refresh.
    S.round.ending = option;
    if (option === 'light') S.deck.forEach(c => { if (c.rank === 7 && !c.enh) c.enh = 'eclipse'; });
    if (Seat.capture('cashier', payments.get(S.round))) Campaign.ending(option);
  }
  // Clues, pictures and decisions live together, separate from the six
  // signatures. An undiscovered page shows only a silhouette and a clue.
  function register(id, onChoose) {
    const book = sheet('register', () => book.close());
    book.id = 'collection';
    const state = () => Campaign.state();
    const art = entry => entry.art ? `<img draggable="false" alt="" src="${artURL('board/tide-'+entry.id+'.svg')}">` : HouseEye.figure(entry.id);
    const cards = entries.map((e,i) => {
      const seen = state().finds.includes(e.id);
      return `<button data-find="${e.id}" class="h-token ${seen?'revealed':'sealed'}"
        aria-label="${seen?e.name:'Unidentified entry '+(i+1)}"><i>${art(e)}</i><em>${i+1}</em></button>`;
    }).join('');
    book.innerHTML = `<div class="h-body">
      <header>${lead('Gambler’s case  ·  ' + state().finds.length + ' / ' + entries.length, 'The Drowned Register')}${closeTag}</header>
      <section class="h-scraps">
        <div class="h-album"><div class="h-kicker">Packs, plates &amp; omens</div>
          <div class="h-grid">${cards}</div>
          <div class="h-instructions">Look for a sealed invitation on the cashier’s slip after a boss.</div>
        </div>
        <article aria-live="polite"></article>
      </section>
    </div>`;
    function read(id) {
      const entry = find(id), seen = state().finds.includes(id);
      const deck = Campaign.secretDecks.find(d => d.id === id);
      const isUsed = id === state().deck;
      const selected = book.querySelector(`[data-find="${id}"]`);
      for (const button of book.querySelectorAll('[data-find]')) {
        button.setAttribute('aria-pressed', String(selected === button));
        button.tabIndex = selected === button ? 0 : -1;
      }
      book.querySelector('article').innerHTML = `
        <i class="h-portrait ${seen?'revealed':'sealed'}">${art(entry)}</i>
        <div class="h-kicker">${seen || deck ? entry.kind : 'Plate ' + (entries.indexOf(entry)+1)}</div>
        <h3>${seen ? entry.name : 'Still in shadow'}</h3>${knot}
        <p>${seen ? entry.story : entry.hint}</p>
        ${!seen || !deck ? '' : `<p class="h-decktext">${deck.desc}</p>
          <button class="h-commit" data-equip="${id}" ${isUsed?'disabled':''}>${isUsed?'Equipped for next run':'Equip for next run'}</button>`}`;
      return selected;
    }
    book.addEventListener('keydown', e => {
      const buttons = [...book.querySelectorAll('[data-find]')];
      if (!buttons.includes(e.target)) return;
      const n = buttons.indexOf(e.target);
      const columns = getComputedStyle(book.querySelector('.h-grid')).gridTemplateColumns.split(' ').length;
      const step = {ArrowUp:-columns,ArrowDown:columns,ArrowLeft:-1,ArrowRight:1}[e.key];
      if (step) {
        e.preventDefault(); Sound.click();
        read(entries[(n+step+entries.length)%entries.length].id).focus({preventScroll:true});
      }
    });
    book.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      Sound.click();
      if (btn.hasAttribute('data-dismiss')) return book.close();
      if (btn.dataset.find) read(btn.dataset.find);
      if (btn.dataset.equip && Campaign.choose(btn.dataset.equip)) {
        Sound.pack();
        onChoose?.(); refreshRiver();
        read(btn.dataset.equip).focus({preventScroll:true});
      }
    };
    const current = find(id) || find(state().deck) || find(state().finds.at(-1)) || entries[0];
    const first = read(current.id);
    book.showModal();
    first.focus({preventScroll:true});
  }
  document.addEventListener('click', e => {
    const button = e.target.closest?.('#modal.on [data-discovery]');
    if (button && find(button.dataset.discovery)) register(button.dataset.discovery);
  });
  return { bosses, rival, terms, borrowed, omen, witness, proofs, invite, receipt, depart, ending, register, count:entries.length };
})();

;
'use strict';

// The ticket office. One local circuit checkpoint, independent of the case
// and Midnight Match. Only write at a decision, never halfway through a flip.
window.Seat = (() => {
  const key = 'sevens.seat.v1';
  const phases = ['ticket','play','cashier','shop'];
  const resume = document.createElement('button');
  resume.id = 'btnResume';
  resume.innerHTML = '<i aria-hidden="true">✦</i><span>Continue</span><i aria-hidden="true">✦</i>';
  resume.hidden = true;
  const begin = $('#btnBegin');
  begin.before(resume);
  const caption = document.createElement('div');
  caption.id = 'seatCaption';
  caption.hidden = true;
  begin.parentElement.before(caption);
  let active = false, persistent = true, raw = null, cached = null;

  const ids = cards => cards.map(c => c.id);
  // Only stable choice fields belong to the ticket. Keep animations and
  // transient dealer callbacks out of the checkpoint.
  const savedMoves = h => ({
    beyond:h.beyond,offerPaused:h.offerPaused,ride:h.ride,riding:h.riding,call:h.call,knownCall:h.knownCall,
    pledge:h.pledge,stake:h.stake,stakedCard:h.stakedCard,boost:h.boost,seal:h.seal,linkedIds:h.linkedIds
  });
  function pack(phase, reward) {
    const { hand, deck, round, shop } = S;
    const shelf = items => items?.map(it => [it.type, it.def.id, it.sold, ...(it.mod ? [it.mod] : [])]) || null;
    // All card lists are references to the same deck. A temporary ward
    // from Safety Net is the only hand card that isn't part of that deck.
    return JSON.stringify({
      phase, reward, serial:$('.nserial').textContent, venue:S.venue, table:S.table,
      handNo:S.handNo, handsLeft:S.handsLeft, handsMax:S.handsMax, take:S.take,
      target:S.target, cash:S.cash, prestige:S.prestige, loadout:S.loadout.id,
      clause:S.clause?.id, endless:S.endless, boss:S.boss?.id, nextBoss:S.nextBoss?.id,
      rideLeft:S.rideLeft, heat:S.heat, stats:S.stats, lucky:S.lucky,
      peeks:S.peeks, peek:shop ? null : S.peek?.id, deck, charms:S.charms, sleeve:S.sleeve,
      bet:S.bet, bets:S.bets, round:{...round,hold:shop ? null : round.hold?.id,holdExtra:shop ? null : round.holdExtra,holdThird:shop ? null : round.holdThird},
      draw:shop ? [] : ids(S.draw), discard:shop ? [] : ids(S.discard),
      hand:hand && {
        ...savedMoves(hand), row:ids(hand.row), film:hand.film, fromPocket:!!hand.fromPocket,
        long:!!hand.long, longGuard:!!hand.longGuard, linked:!!hand.linked, temp:hand.row.find(c=>c.temp)?.id, wards:ids(hand.wards),
        specials:ids(hand.specials), twinUsed:hand.twinUsed, specialCount:hand.specialCount,
        brink:hand.brink, saved:hand.saved || 0, hot:!!hand.hot
      },
      shop:shop && {
        room:shop.room, comp:shop.comp, reroll:shop.reroll,
        items:shelf(shop.items), tricks:shelf(shop.tricks),
        reels:$$('#bandit .reel').map(r => r._cur)
      }
    });
  }

  function unpack(source) {
    if (!source) return null;
    const data = JSON.parse(source);
    const valid = condition => { if (!condition) throw Error('Incomplete ticket'); };
    const count = n => Number.isSafeInteger(n) && n >= 0;
    const own = (o,k) => typeof k === 'string' && Object.hasOwn(o,k);
    const lookup = (list, id) => {
      const found = list.find(d => d.id === id);
      valid(found);
      return found;
    };
    const { phase, serial, hand, round, shop, reward } = data;
    valid(phases.includes(phase) && typeof serial === 'string');
    valid(['venue','table','handsLeft','handsMax','take','cash','prestige','target','heat','rideLeft','peeks','lucky']
      .every(k => count(data[k])) && data.table <= 2 && data.handsMax <= 7 && data.handsLeft <= data.handsMax);
    valid(Number.isInteger(data.handNo) && data.handNo >= -1 && data.handNo < data.handsMax);
    valid(['calls','hits','tables','hands','best','busts','charlies'].every(k => count(data.stats[k])));
    valid(['blood','buried','sins','skiffs'].every(k => data.stats[k] === undefined || count(data.stats[k])));
    valid(data.stats.request == null || Orchestra.families.includes(data.stats.request));
    valid(data.stats.seenCharms == null || (Array.isArray(data.stats.seenCharms) &&
      data.stats.seenCharms.length <= 18 && data.stats.seenCharms.every(id => own(CHARM,id))));
    const passage = data.stats.passage;
    valid(passage == null || (count(passage.venue) && passage.venue >= 1 && passage.venue <= 5 &&
      typeof passage.deal === 'boolean' && typeof passage.ferry === 'boolean' && !(passage.deal && passage.ferry)));
    valid(!round.passage || ['main','tide','deal','ferry'].includes(round.passage));
    valid(!round.ending || (data.boss === 'ferry' && ['light','free'].includes(round.ending)));
    valid(!round.found || Array.isArray(round.found) && round.found.every(k => ['pair','royal','eclipse','wake'].includes(k)));
    valid(data.bets.length === 3 && data.bets.every(id => own(BETS,id)));
    valid(!data.bet || own(BETS,data.bet.id) && count(data.bet.stake));
    valid(!round.gambit || (data.table === 2 && !data.bet && Gambits.valid(round.gambit)));
    valid(round.history.length <= 7 && round.history.every(h => count(h.points) && (h.pair == null || count(h.pair))));
    valid(window.HighHouse?.valid(data) ?? true);
    valid(window.Croupiers?.valid(data) ?? true);
    valid(!data.stats.express && (window.Passages?.valid(data) ?? true));
    valid(count(round.coins) && count(round.busts) && count(round.best));
    valid(['extraUsed','borrowed'].every(k => round[k] === undefined || typeof round[k] === 'boolean'));
    valid(round.mirror == null || own(CHARM,round.mirror));
    const charm = k => own(CHARM,k.id) && Number.isFinite(k.n) && (window.Mastery?.valid(k) ?? true) && (window.Myths?.valid(k) ?? true) &&
      (!k.inlay || ['silver','gold'].includes(k.inlay));
    valid(data.charms.filter(k => k.inlay).length + Number(!!round.hostage?.inlay) <= 1);
    valid(round.hostage == null || (data.boss === 'vault' && charm(round.hostage)));
    const owned = [...data.charms, ...(round.hostage ? [round.hostage] : [])];
    valid(owned.every(charm) && fitsRack(owned) && new Set(owned.map(k=>k.id)).size===owned.length);
    valid(data.stats.sealCount == null || count(data.stats.sealCount));
    valid(round.pockets == null || count(round.pockets) && round.pockets<=3);
    if (hand) {
      for (const id of [hand.pledge,hand.stake,hand.boost]) valid(id == null || own(CHARM,id));
      valid(hand.call == null || SUITS.includes(hand.call));
      valid(hand.seal == null || count(hand.seal));
      valid(hand.stakedCard == null || count(hand.stakedCard));
      valid(!hand.beyond || !data.duel && !data.stats.express);
      valid(hand.offerPaused == null || typeof hand.offerPaused==='boolean');
    }
    valid(data.sleeve.length <= SLEEVE && data.sleeve.every(t => own(TRICKS,t.id)));
    const card = c => count(c.id) && (c.kind === 'num' ?
      count(c.rank) && c.rank >= 1 && c.rank <= 11 && SUITS.includes(c.suit) && (!c.enh || own(ENH,c.enh)) :
      c.kind === 'sp' && own(SPECIAL,c.sp) && count(c.val) && (c.flip == null || [2,.5].includes(c.flip)));
    valid(data.deck.length && data.deck.every(c=>card(c) &&
      (c.wins==null || count(c.wins)) && (c.debt==null || count(c.debt)) &&
      (c.masked==null || (c.masked===11 && c.rank===1 && hand?.row.includes(c.id)))));
    const cards = new Map(data.deck.map(c => [c.id,c]));
    valid(cards.size === data.deck.length);
    const linked = data.deck.filter(c => c.linked);
    valid(hand?.linked ? hand.fromPocket && linked.length>=1 && linked.length<=3 &&
      linked.every(c=>hand.row.includes(c.id)) : !linked.length);
    valid(!hand?.linkedIds || Array.isArray(hand.linkedIds) && hand.linkedIds.length===linked.length &&
      linked.every(c=>hand.linkedIds.includes(c.id)));
    valid(!hand?.longGuard || hand.long);
    valid(!hand?.long || round.longUsed);
    const graves = round.graves ?? [];
    valid(Array.isArray(graves) && graves.length <= 7 && graves.every(c => c.kind === 'num' && card(c)));
    // Film uses only exposed card IDs and point totals. Zero stands for
    // the temporary Insurance dealt by Safety Net.
    function checkFilm(film) {
      if (film == null) return;
      valid(Array.isArray(film) && film.length <= (data.deck.length + graves.length) * 3 + 10);
      for (const frame of film) {
        valid(Array.isArray(frame.row) && frame.row.length <= data.deck.length + graves.length + 1 && frame.row.every(count));
        valid(frame.value == null || count(frame.value));
        valid(frame.saved == null || count(frame.saved));
        valid(frame.pocket == null || count(frame.pocket));
        valid(frame.linked == null || (count(frame.linked) && frame.row.includes(frame.linked)));
      }
    }
    checkFilm(hand?.film);
    round.history.forEach(item => checkFilm(item.film));
    const get = id => { valid(cards.has(id)); return cards.get(id); };
    const bosses = [...BOSSES,...(window.Nemeses?.bosses || []),...(window.Hollows?.bosses || []),...(window.Croupiers?.bosses || [])];
    const run = {
      ...data, screen:'title', match:null, duel:false, rehearsal:false, pick:null, hand:null, shop:null,
      loadout:lookup([...Campaign.decks,...(Campaign.secretDecks || [])], data.loadout),
      clause:data.clause ? lookup(Campaign.clauses,data.clause) : null,
      boss:data.boss ? lookup(bosses,data.boss) : null,
      nextBoss:data.nextBoss ? lookup(bosses,data.nextBoss) : null,
      draw:data.draw.map(get), discard:data.discard.map(get),
      peek:data.peek ? get(data.peek) : null,
      round:{ ...round, hold:round.hold ? get(round.hold) : null }
    };
    delete run.phase; delete run.reward; delete run.serial;
    valid((phase === 'play') === !!hand && (phase === 'shop') === !!shop);
    if (hand) {
      if (hand.temp) {
        valid(count(hand.temp) && !cards.has(hand.temp));
        cards.set(hand.temp, {id:hand.temp, kind:'sp', sp:'ward', val:0, temp:true});
      }
      const row = hand.row.map(get);
      const special = hand.specials.map(get), wards = hand.wards.map(get);
      valid([...special,...wards].every(c => row.includes(c) && c.kind === 'sp'));
      valid(count(hand.specialCount) && count(hand.brink) && count(hand.saved));
      if (hand.beyond) valid(new Set(row.filter(c=>c.kind==='num').map(c=>c.rank)).size>=7);
      run.hand = { ...savedMoves(hand), row, film:hand.film, all:[...row], nums:row.filter(c => c.kind === 'num'), specials:special,
        wards, specialCount:hand.specialCount, brink:hand.brink, saved:hand.saved,
        hot:!!hand.hot, fromPocket:!!hand.fromPocket, twinUsed:!!hand.twinUsed,
        long:!!hand.long, longGuard:!!hand.longGuard, linked:!!hand.linked };
    }
    if (phase === 'ticket' || phase === 'play') {
      const places = [...run.draw,...run.discard,...(run.hand?.row || [])];
      if (run.round.hold) places.push(run.round.hold);
      if (run.round.holdExtra != null) {
        valid(run.round.hold && run.round.extraUsed && get(run.round.holdExtra).kind === 'num');
        places.push(get(run.round.holdExtra));
      }
      if (run.round.holdThird != null) {
        valid(run.round.holdExtra && run.round.returnAll && get(run.round.holdThird).kind==='num');
        places.push(get(run.round.holdThird));
      }
      valid(places.length === cards.size && new Set(places).size === places.length);
      valid(!run.peek || run.peek === run.draw.at(-1));
    }
    if (phase === 'cashier') {
      valid(reward.discoveries == null || Array.isArray(reward.discoveries));
      valid(count(reward.earned) && typeof reward.reason === 'string' && /^[a-zA-Z0-9 ·’+.-]+$/.test(reward.reason));
    }
    if (shop) {
      valid(['front','back'].includes(shop.room) && count(shop.reroll) && shop.items.length === 6);
      valid(shop.reels.length === 3 && shop.reels.every(r => REEL.includes(r)));
      function item([type,id,sold,mod]) {
        valid(['svc','charm','trick'].includes(type));
        let def;
        if (type === 'trick') { valid(own(TRICKS,id)); def = {id,...TRICKS[id]}; }
        else if (type==='charm') {
          valid(own(CHARM,id) && CHARM[id].rar!=='F');
          def = CHARM[id];
        } else def=lookup(SERVICES,id);
        valid(!mod || type==='charm' && own(Myths.mods,mod));
        return {type, def, room:type === 'trick' ? 'back' : 'front', sold:!!sold, ...(mod ? {mod} : {})};
      }
      const items = shop.items.map(item), tricks = shop.tricks?.map(item) || null;
      valid(items.every((it,i) => it.type === (i<3 ? 'charm' : 'svc')));
      valid((!tricks && shop.room === 'front') || (tricks?.length === 3 && tricks.every(t=>t.type==='trick')));
      run.shop = {items, tricks, room:shop.room, comp:!!shop.comp, reroll:shop.reroll};
    }
    return {phase, run, reward, serial, reels:shop?.reels, nextId:Math.max(...cards.keys(), ...ids(graves)) + 1};
  }

  function read() {
    if (!persistent) return raw;
    try { return localStorage.getItem(key); }
    catch { persistent = false; return raw; }
  }
  function write(next) {
    // An older tab cannot overwrite or clear a more recent seat.
    if (raw !== read()) {
      active = false;
      toast('Your seat changed in another tab. This table is no longer saving.');
      return false;
    }
    if (raw === next) return true;
    raw = next;
    if (persistent) {
      try {
        if (raw === null) localStorage.removeItem(key);
        else localStorage.setItem(key, raw);
      } catch { persistent = false; }
    }
    return true;
  }
  function refresh() {
    if (active || S.screen !== 'title') return;
    raw = read();
    try { cached = unpack(raw); } catch { cached = null; }
    $('#title').classList.toggle('has-seat', !!cached);
    resume.hidden = caption.hidden = !cached;
    begin.childNodes[1].textContent = cached ? 'New run' : 'Deal me in';
    if (!cached) return;
    const {run, phase} = cached;
    const where = phase === 'shop' ? 'Lounge' : phase === 'cashier' ? 'Cashier' :
      phase === 'ticket' ? STAKES[run.table] : 'Hand ' + (run.handNo + 1) + ' of ' + run.handsMax;
    caption.textContent = venueOf(run.venue).name + ' · ' + where + ' · $' + run.cash;
    resume.setAttribute('aria-label', 'Continue ' + run.loadout.name + ' at ' + caption.textContent);
    resume.title = run.loadout.name + (run.clause ? ' · ' + run.clause.name : '') + (persistent ? '' : ' · Session only');
  }
  // The first offer is a decision too. Only later draws carry the
  // no-saves rule, so reconstruct the prompt separately from hand.beyond.
  const atOffer = hand => hand.nums.length>=7 && new Set(hand.nums.map(c=>c.rank)).size>=7;
  function capture(phase, reward, offered = false) {
    if (!active || S.rehearsal || S.duel || S.match || S.stats?.express || S.screen === 'title') return false;
    if (phase === 'play' && (!S.hand || (busy && !(offered && atOffer(S.hand))) || scoring)) return false;
    if (phase === 'shop' && (!S.shop || pulling || S.shop.items.length !== 6)) return false;
    return write(pack(phase, reward));
  }
  function owns() {
    return active && raw === read();
  }
  async function settle(pay) {
    if (S.duel) return pay();
    // Two tabs might have resumed the same final hand. Check the last
    // decision *before* paying Scrip, and serialise simultaneous finishes
    // on browsers that support Web Locks. pay() checkpoints synchronously.
    const attempt = () => owns() ? pay() : null;
    if (persistent && navigator.locks) return navigator.locks.request(key, attempt);
    return attempt();
  }
  async function moved() {
    active = false;
    await modal(
      `<div class="kicker-line">Seat reserved</div><h2>Seat moved</h2>
       <p>Another tab changed this run. This hand has no effect on your Scrip or saved seat.</p>`,
      [['Back to title',true,'primary']], 'end-panel seat-moved', true);
    busy = false;
    toTitle();
  }
  function retire() {
    if (active && !S.duel && !S.match && !S.stats?.express) write(null);
    active = false;
  }
  async function fresh() {
    if (S.screen !== 'title' || overlayOpen()) return;
    refresh();
    if (cached) {
      const prior = raw;
      const replace = await modal(
        `<div class="kicker-line">Seat reserved</div><h2>Start over?</h2>
         <p>Your place at ${venueOf(cached.run.venue).name} will be lost. You keep your Scrip, decks and signatures.</p>`,
        [['Keep my seat',false,'primary'],['Start new run',true,'replace-seat']], 'end-panel', false);
      if (!replace || prior !== read()) { refresh(); return; }
      window.Notes?.finish('retired', cached.run);
    }
    beginRun();
  }
  function leave() {
    if (!capture(S.screen)) return;
    toTitle();
    if (!persistent) toast('Seat held in this tab only. Closing or refreshing will end the run.');
  }
  function returnToSeat() {
    if (S.screen !== 'title' || overlayOpen()) return;
    refresh();
    if (!cached) return;
    Sound.start(); Sound.pack();
    TitleBodies.forEach(b => b.destroy()); TitleBodies = [];
    const {phase, run, reward, serial, nextId, reels} = cached;
    cached = null;
    active = true; busy = true; hitHeld = scoring = false;
    S = run; window.Notes?.start(); uid = nextId; startTable.venue = S.venue;
    $$('.nserial').forEach(el => el.textContent = serial);
    const take = $('#take');
    take.dataset.v = S.take; take.textContent = ticketScore(S.take);
    printDeck();
    if (phase === 'shop') {
      applyVenueLook();
      $$('#bandit .reel').forEach((el,i) => {
        el._cur = reels[i];
        el.firstChild.innerHTML = '<div class="cell">' + symHTML(reels[i]) + '</div>';
      });
      openShop(S.shop);
      return;
    }
    showTable();
    Board.layout({field:posOf($('#field'))});
    if (phase === 'ticket') return takeSeat();
    if (phase === 'cashier') return cashier(ledgerReceipt(reward));
    restoreRow();
  }
  function restoreRow() {
    const h = S.hand, a = posC('#rowAnchor');
    h.row.forEach((c,i) => {
      const b = cardBody(c, a.cx + (i - h.row.length/2)*45, a.cy - 80, {faceUp:true});
      b.draggable = true; Row.set(c.id,b);
      if (c.kind === 'num' && h.wards.length) b.el.classList.add('insured');
      if (c.kind === 'sp') {
        if ((bossIs('moth') && (S.round.frozen?.includes(c.id) ?? true)) || c.sp === 'ride' && S.round.gambit === 'steady') b.el.classList.add('dead');
        else if (c.sp === 'ward' && !h.wards.includes(c)) b.el.classList.add('spent');
        else if (c.sp === 'coin') b.el.querySelector('.sp-band span').textContent = c.flip === 2 ? 'Heads ×2' : 'Tails ×½';
      }
    });
    layoutRow();
    if (atOffer(h)) { busy = true; render(); return charlie(); }
    busy = false; render();
    $('#btnStand').classList.toggle('ignite',h.hot);
  }
  resume.onclick = returnToSeat;
  addEventListener('storage', e => {
    if (e.key === key && S.screen === 'title' && !overlayOpen()) refresh();
  });
  // Wait for any additional boss definitions before validating the saved seat.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh, {once:true});
  else refresh();
  return {reward:()=>raw && JSON.parse(raw).reward, capture, retire, fresh, leave, refresh, owns, settle, moved, restoreRow, start(){ raw=read(); active=true; }, pause(){ active=false; },
    get active(){ return active; }, get persistent(){ return persistent; }};
})();

;
// Six colour separations for the card printer. All paint servers live
// inside the image so each plate can also be decoded from a Blob URL.
(() => {
  'use strict';
  const colours={
    fox:     ['#300f10','#883019','#dd571d','#ffac42'],
    heron:   ['#041f2b','#07535b','#149491','#8eeed6'],
    rose:    ['#310719','#77112d','#bf1331','#ff5551'],
    serpent: ['#061439','#112e73','#1853bf','#60bafa'],
    lark:    ['#22113b','#542171','#923b98','#f983aa'],
    crown:   ['#100f14','#30232a','#9b551f','#efa833']
  };
  const dark='#1b0f16', white='#fff3bd', leaf='#f3bd60', foil='url(#foil)', silk='url(#silk)';
  const run=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const g=(tf,body)=>`<g transform="${tf}">${body}</g>`;
  const spin=(a,body,x=0,y=0)=>g(`rotate(${a} ${x} ${y})`,body);
  const pair=body=>body+g('scale(-1 1)',body);
  const ends=body=>body+spin(180,body);
  const wheel=(n,body)=>run(n,i=>spin(360*i/n,body));
  const path=(d,f=foil,s='none',w=1)=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
  const line=(d,s=leaf,w=1)=>path(d,'none',s,w);
  const dot=(x,y,r,f=leaf,s='none',w=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
  const star=(x,y,r,f=white)=>g(`translate(${x} ${y})scale(${r/10})`,path('M0-10Q1-1 8 0Q1 1 0 10Q-1 1-8 0Q-1-1 0-10',f));
  const lines=(n,d,dx,dy,s=dark,w=1)=>line(run(n,i=>`M${d[0]+dx*i} ${d[1]+dy*i}${d[2]}`),s,w);

  function fox([ink,,copper,honey]) {
    return pair(path('M0-53L-28-48Q-45-78-87-94Q-88-43-66-16L-84 7L-66 4L-89 33Q-46 32 0 93',silk,ink,10)
      +path('M0-53L-28-48Q-45-78-87-94Q-88-43-66-16L-84 7L-66 4L-89 33Q-46 32 0 93',silk,white,3)
      +path('M-80-83Q-52-68-37-40L-54-48L-46-32L-63-41L-60-25Q-74-46-80-83',ink)
      +lines(5,[-73,-70,'q4 17 9 22'],4,4,honey,1.4)
      +path('M-68 6Q-38-14-17 28L-10 57L0 71V90L-46 47L-35 48L-79 30L-48 23Z',white)
      +path('M-72-6L-38-21Q-21-18-8 32Q-41 28-72-6',dark)
      +path('M-53-3Q-22-4-18 22Q-40 21-53-3',foil)
      +path('M-39-5Q-25 2-29 20Q-40 11-39-5',dark)
      +dot(-32,5,2.4,white)
      +path('M-64-12L-32-32L-17-20L-34-25Z',honey)
      +lines(6,[-63,16,'q17 1 33 15'],4,4,copper,1.1)
      +line('M-27 37L-53 32M-25 40L-48 42M-23 45L-40 50',ink,1.6)
      +lines(5,[-24,-42,'l13 23'],4,-1,ink,1.3))
      +line('M0 58V83',white,3)
      +path('M0-55L25-47Q0-20 0 13Q-1-20-25-47',copper)
      +path('M0-54L13-38L0-11L-13-38Z',foil,ink,2)+star(0,-36,10,ink)
      +path('M0 79Q-25 58-14 55Q0 49 14 55Q25 58 0 79',dark)+line('M-8 58Q0 55 8 58',white,2);
  }

  function heron([ink,,sea,mint]) {
    return path('M25-95A91 91 0 1 0 59 76A81 81 0 0 1 25-95',foil,white,1.5)
      +line('M-52-67A82 82 0 0 0-64 43',ink,1.8)
      +star(-73,-22,8,ink)+star(49,-85,12)+star(73,-59,6)
      +path('M27 56Q-14 40-25 15C-45-28 19-19 31-40Q5-64-49-45Q-25-68 20-62Q-9-84-55-66Q-2-97 46-67Q67-54 48-30C31-10-26-9 7 15Q51 38 68 79Q0 113-63 62Q-20 32 27 56',white,ink,6)
      +path('M38-36C42-14-35-17-4 14Q28 34 41 54L26 45Q-11 27-15 6Q-21-18 9-21Z',sea)
      +path('M46-59L96-21L40-43L29-55Z',foil,ink,2)
      +line('M41-51L95-21M-33-66Q-1-73 18-62',ink,1.8)
      +path('M-23-62Q0-62 31-57L42-52L16-51Z',ink)
      +dot(29,-56,6,leaf,ink,2)+dot(30,-56,3,ink)
      +path('M67 76C4-8-37 42-78 26Q-65 48-45 49L-79 47Q-16 112 67 76',silk,ink,4)
      +run(7,i=>spin(-6*i,path('M55 73Q-14 6-66 33Q-13 51 55 73',i%2?sea:mint,ink,2)+line('M43 67Q-10 36-52 35',white),52,73))
      +line('M60 67C41 27-17 20-20 2',leaf,2.3);
  }

  function rose([ink,,ruby,scarlet]) {
    const briar='M-20 120C-119 73-117-50-14-105Q-56-63-18-46C25-29 31-86 0-78Q-12-75-4-63';
    return ends(line(briar,ink,12)+line(briar,foil,6)+line(briar,ink,1)
      +path('M-66 78L-95 45L-76 51M-90 9L-99-17L-83-5M-69-61L-64-88L-51-81'))
      +wheel(4,path('M-36-16Q-72-22-87-83L-57-73L-60-81Q-16-64-22-29Z',ink,leaf,2)
        +line('M-84-81L-29-30M-76-67L-69-67L-69-75M-63-49L-54-52L-56-65',leaf,2.3))
      +wheel(5,path('M0-43C-91-5-78-63-49-70C-18-79-12-103 15-80Q55-43 0-43',silk,ink,5)
        +line('M-67-51Q-24-95 12-76',leaf,2))
      +spin(20,wheel(5,path('M-52-43Q-29-78 16-59Q47-51 54-22Q26-55-20-23Z',ruby,ink,3)
        +path('M-45-46Q-20-69 21-54Q-6-59-32-39Z',scarlet)+line('M-43-49Q-22-67 4-58',leaf,2)))
      +dot(0,0,37,ink)
      +wheel(3,path('M-42-12C-25-75 36-36 40 3Q20-30-22-6Z',silk,ink,3)
        +line('M-37-20Q-24-40-9-39',leaf,1.8))
      +path('M-25-8C-20-37 32-22 24 6Q11 31-16 18C-37 8-5-21 9-7Q-7-10-7 2Q4 13 12 4Q17-14-25-8',scarlet,ink,2)
      +line('M-24-10Q-12-28 11-16M-17 18Q-1 26 15 15',leaf,2.4);
  }

  function serpent([ink,,blue,sky]) {
    // Break the coils at their crossings and overprint alternating ribbons.
    const coil=(d,f)=>line(d,dark,32)+line(d,leaf,26)+line(d,ink,22)+line(d,f,17)
      +`<path d="${d}" fill="none" stroke="${white}" stroke-width="5" stroke-dasharray=".1 8"/>`;
    const body=(f)=>coil('M-32-52C-84-64-89-9 0 11C84 30 64 77 22 73',f)
      +path('M25 60Q5 60-13 112Q7 86 26 86',f,leaf,2);
    const head=(f)=>path('M-51-49Q-42-89-19-78L-1-58L-7-41L-34-33Z',f,dark,5)
      +path('M-48-57Q-35-81-19-76L-5-59L-24-69L-34-65Z',leaf)
      +path('M-45-60L-8-52L-32-43Z',ink)+dot(-24,-53,6,white)+path('M-27-59Q-20-53-21-47Q-28-52-27-59',dark)
      +line('M-29-36L-4-51',dark,2)+path('M-13-45L-9-31L-6-48',white)
      +line('M-7-47Q-2-31-20-28L-30-21M-20-28L-19-20','#ff7065',2.5);
    return body(blue)+g('scale(-1 1)',body(sky))
      +head(blue)+g('scale(-1 1)',head(sky))
      +pair(star(-57,-74,7))
      +path('M0-119L13-100L0-81L-13-100Z',foil,ink,3)+star(0,-100,11,white)
      +path('M0 32L13 49L0 66L-13 49Z',foil,ink,3)+star(0,49,11,white);
  }

  function lark([ink,,plum,blush]) {
    const wing=run(8,i=>spin(-7*i,
      path('M-5 28Q-72-18-30-108Q-29-53 12 23Z',foil,ink,3)
      +path('M-8 19Q-53-38-32-91Q-39-36-8 19',plum)
      +line('M-18-8Q-38-37-35-69',white,1.5),0,20));
    return spin(44,wing)
      +run(5,i=>spin(-6*i,path('M2 15Q28 44 3 112Q-13 101 2 15',foil,ink,3)
        +path('M5 46L8 83L2 101Z',plum),0,14))
      +path('M-19 62Q-4 31-19 11Q-26-7 0-27Q4-52 37-45L32-55L50-39L83-29L49-22Q38-11 36 17Q22 53-19 62',foil,ink,4)
      +path('M-6 53Q29 33 27 2Q31-18 47-22Q36 36-6 53',white)
      +path('M48-39L78-29L46-28Z',ink)
      +path('M0-31Q17-42 48-33Q16-16 0-31',ink)
      +dot(31,-33,4,white)+dot(32,-33,2,dark)
      +lines(6,[12,-16,'q6 5 14 3'],-2,5,plum,1.5)
      +spin(-10,wing)
      +path('M2 31Q-62 12-45-34Q-12-17 2 31',plum,ink,3)
      +lines(5,[-41,-25,'q-1 18 21 34'],5,6,leaf,1.7)
      +star(61,-54,10,blush)+star(78,-67,6);
  }

  function crown([ink,velvet,,amber]) {
    const band='M-67 44Q0 19 67 44L64 72Q0 51-64 72Z';
    return path('M-79-8Q-76-48-27-40L0-58L27-40Q76-48 79-8L61 50H-61Z',velvet,leaf,3)
      +pair(line('M-78-5Q-82-50-13-55L-6-30Q-37-44-33 13',foil,10)
        +line('M-76-6Q-79-46-14-53L-11-36Q-42-47-34 8',dark,2)
        +run(6,i=>dot(-77+10*i,-29-21*Math.sin(i*.35),3,white,ink))
        +path('M-68 55L-91-24Q-51 17-43 15L-44-16Q-16 19 0-29V44Z',foil,ink,3)
        +path('M-69 36L-77 0L-54 23Z',ink)
        +path('M-44 35L-52 24L-40 11L-29 19Z',ink)
        +dot(-90,-23,6,white,dark,2)+dot(-44,-14,6,white,dark,2))
      +path('M-10-57L0-67L10-57L0 20Z',foil,ink,3)
      +path('M0-102L9-86L6-76L15-80L23-71L16-62L4-68L0-55L-4-68L-16-62L-23-71L-15-80L-6-76L-9-86Z',foil,ink,3)
      +dot(0,-73,6,white,ink,2)
      +path(band,foil,ink,4)
      +line('M-62 51Q0 31 62 51M-62 64Q0 44 62 64',ink,2)
      +pair(run(4,i=>dot(20+12*i,47+Math.pow(i+2,2)*.38,5,white,ink,1.7)))
      +path('M0 67L-17 47L0 24L17 47Z',dark,leaf,2)
      +star(0,46,14,amber)
      +path('M-20 1Q0-47 20 1L0 23Z',foil,ink,3)+star(0,0,11,white);
  }

  const art={fox,heron,rose,serpent,lark,crown};
  const flourish=path('M-105-96Q-112-153-51-154Q-79-151-76-139Q-82-144-96-132Q-91-136-80-126Q-96-130-105-96')
    +line('M-107-137C-90-161-43-153-66-132C-79-121-94-145-75-144Q-68-143-74-139M-100-92C-113-129-67-125-83-102Q-95-93-94-109Q-92-115-88-109',leaf,1.5)
    +line('M-107-76Q-106-119-54-133T-8-146M-102-70Q-104-114-53-128T-4-141')
    +path('M-60-134Q-51-135-40-153Q-62-148-60-134M-85-108Q-79-128-60-128Q-60-119-85-108')
    +dot(-98,-148,5,foil)+dot(-98,-148,2,dark)+star(-101,-126,6);
  const borders=ends(pair(flourish
    +path('M-111-78Q-110-26-97-21Q-104-38-99-43Q-102-60-111-78')
    +line('M-106 0Q-78-90-50-108L0-128M-109 0Q-75-105-43-116L0-134',leaf,1.4)
    +path('M0-121L-26-144L0-159Z',foil,dark,2)
    +path('M0-128L-16-144L0-154Z',dark))
    +line('M0-156V-126',dark,3)+star(0,-142,12)
    +path('M-106-25L-94 0L-106 25L-116 0Z',foil,dark,2)+star(-105,0,14,dark));
  function svg(id) {
    if(!Object.hasOwn(art,id)) return '';
    const palette=colours[id], [ink,mid,high,light]=palette;
    const rays=['lark','crown'].includes(id);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="250" height="350" viewBox="0 0 250 350" stroke-linejoin="round" stroke-linecap="round">
      <defs>
        <linearGradient id="foil" x1="0" y1="0" x2=".45" y2="1">
          <stop stop-color="#b97529"/><stop offset=".28" stop-color="#ffedac"/><stop offset=".61" stop-color="#e3a84b"/><stop offset="1" stop-color="#ffe09a"/>
        </linearGradient>
        <linearGradient id="silk" x2=".35" y2="1">
          <stop stop-color="${light}"/><stop offset=".55" stop-color="${high}"/><stop offset="1" stop-color="${mid}"/>
        </linearGradient>
        <radialGradient id="ground">
          <stop stop-color="${mid}"/><stop offset=".7" stop-color="${ink}"/><stop offset="1" stop-color="${mid}"/>
        </radialGradient>
        <pattern id="weave" width="16" height="20" patternUnits="userSpaceOnUse">
          ${line('M0 0L16 20M16 0L0 20',light,.7)+dot(8,10,2,light)}
        </pattern>
      </defs>
      <rect width="250" height="350" fill="${ink}"/>
      <rect x="6" y="6" width="238" height="338" rx="12" fill="url(#ground)" stroke="${foil}" stroke-width="3"/>
      <rect x="10" y="10" width="230" height="330" rx="9" fill="url(#weave)" fill-opacity=".23" stroke="${leaf}"/>
      <rect x="14" y="14" width="222" height="322" rx="7" fill="none" stroke="${leaf}" stroke-width="2" stroke-dasharray="1 5"/>
      <g transform="translate(125 175)">
        ${g('scale(.84 1.08)',wheel(rays?48:24,path(rays?'M0-21L-3-102L0-110L3-102Z':'M0-34Q-1-98-4-104L0-112L4-104Z',rays?(id==='lark'?'#bc6094':'#ae7036'):high)))}
        ${ends(pair(star(-76,-71,7)+star(-66,-88,4)+star(-88,-51,4)))}
        ${art[id](palette)}
        ${borders}
      </g>
    </svg>`;
  }
  window.StockArt={svg};
})();

;
'use strict';

// The Print Room. A local collection of cosmetic backs, independent of
// loadouts, the shoe and the Midnight Match seed.
window.Press = (() => {
  const key = 'sevens.press.v1';
  const plates = [
    { id:'fox', name:'Copper Fox', goal:'Bank a number you pocketed on the previous hand.',
      hint:h => h?.fromPocket ? 'Bank it' : S.round?.hold ? 'In pocket' : 'Card backs',
      earns:h => h.fromPocket },
    { id:'heron', name:'Moon Heron', goal:'Bank all four suits together in a single hand.',
      hint:h => new Set(h?.nums.map(c => c.suit)).size + ' / 4 suits',
      earns:h => new Set(h.nums.map(c => c.suit)).size === 4 },
    { id:'rose', name:'Ruby Rose', goal:'Bank numbers adding up to exactly 21. Ignore bonuses and odds.',
      hint:h => sum(h) + ' / 21',
      earns:h => sum(h) === 21 },
    { id:'serpent', name:'Twin Serpents', goal:'Call the right suit on a Ride. Hold Ride or press C to call.',
      hint:h => h?.nums.length >= 3 && S.rideLeft ? 'Call now' : 'Call a suit',
      earns:h => h.call && h.ride },
    { id:'lark', name:'Golden Lark', goal:'Make a Charlie. Draw seven different values, or six with Short Deck.',
      hint:h => new Set(h?.nums.map(c => c.rank)).size + ' / ' + charlieNeed(),
      earns:(_, charlie) => charlie },
    { id:'crown', name:'House Crown', goal:'Beat a boss at the third table of any house.',
      hint:() => S.boss ? 'Boss' : 'Table ' + (S.table + 1) }
  ];
  const original = { id:'house', name:'House Standard', goal:'The house edition. Yours from the first deal.' };
  const all = [original,...plates];
  const sum = h => h?.nums.reduce((n,c) => n + c.rank,0) || 0;
  const find = id => all.find(p => p.id === id);
  const urls = new Map([[original.id, assetURL('art/back.webp')]]);
  function url(id) {
    if (!urls.has(id)) urls.set(id, URL.createObjectURL(new Blob([StockArt.svg(id)], {type:'image/svg+xml'})));
    return urls.get(id);
  }
  let earned = new Set(), using = original.id, pinned = null, fresh = new Set(), persistent = true;
  const owned = p => p === original || earned.has(p.id);
  const goal = () => find(pinned) || plates.find(p => !owned(p));
  function read() {
    let data;
    try { data = JSON.parse(localStorage.getItem(key)); }
    catch (err) { if (err.name !== 'SyntaxError') persistent = false; }
    if (!data) return;
    earned = new Set(plates.filter(p => Array.isArray(data.earned) && data.earned.includes(p.id)).map(p => p.id));
    fresh = new Set([...earned].filter(id => Array.isArray(data.fresh) && data.fresh.includes(id)));
    using = find(data.using) && owned(find(data.using)) ? data.using : original.id;
    pinned = find(data.pinned) && !owned(find(data.pinned)) ? data.pinned : null;
  }
  function save() {
    if (!persistent) return;
    try { localStorage.setItem(key, JSON.stringify({earned:[...earned],using,pinned,fresh:[...fresh]})); }
    catch { persistent = false; }
  }
  function apply() {
    const style = document.documentElement.style;
    if (using === original.id) style.removeProperty('--stock-print');
    else style.setProperty('--stock-print', 'url("' + url(using) + '")');
    document.documentElement.classList.toggle('custom-stock', using !== original.id);
    dispatchEvent(new Event('sevens-stock'));
  }

  const launch = document.createElement('button');
  launch.id = 'titlePress';
  launch.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 9l11-4 7 18-11 5zM17 5l11 2-3 18-5 1M13 12l3 5-1 5-3-5z"/></svg><span>Card backs</span> <b></b>`;
  $('.river-links').append(launch);
  const room = document.createElement('dialog');
  room.id = 'printRoom';
  room.setAttribute('aria-labelledby','pressName');
  document.body.append(room);
  const count = () => earned.size + ' / ' + plates.length;
  const notice = () => find(fresh.values().next().value);
  let selected, origin;
  function refresh() {
    const pending = notice();
    launch.querySelector('b').textContent = pending ? 'New' : count();
    launch.classList.toggle('new', !!pending);
    launch.setAttribute('aria-label','Card backs, ' + earned.size + ' of 6 earned' + (pending ? ', new edition' : ''));
  }
  function collect(list) {
    if (S.duel || S.match || S.stats?.express || S.rehearsal || !list.length || !Seat.owns()) return;
    for (const p of list) {
      earned.add(p.id);
      fresh.add(p.id);
      if (pinned === p.id) pinned = null;
    }
    save(); refresh();
    toast(`New card back: ${list[0].name}. Find it in Menu, under Deck.`);
  }

  function build() {
    const ornament = '<svg viewBox="0 0 160 30" aria-hidden="true"><path d="M0 15h112q41 0 32-12t-22 10-48 9q-22-9-12-16t19 10 45 6q19-9 25-7M20 12h27m-19 6h25"/><path d="m154 9 6 6-6 6-6-6Z" fill="currentColor"/></svg>';
    room.innerHTML = `
      <div class="press-frame">
        <button class="press-close" aria-label="Close Print Room">×</button>
        <header><small>House of Sevens</small><h1 id="pressName">${ornament}The Print Room${ornament}</h1></header>
        <div class="press-layout">
          <div class="press-proof"><div class="press-preview"><img alt="" draggable="false"><i></i></div></div>
          <div class="press-collection">
            <div class="press-rule"><span>Card backs</span><b></b></div>
            <div class="press-grid">${plates.map(p => `<button data-plate="${p.id}"><img alt="" src="${url(p.id)}" draggable="false"><i></i></button>`).join('')}</div>
            <div class="press-footer">
              <button data-plate="house"><img alt="" src="${url(original.id)}">House Standard</button>
              <small></small>
            </div>
          </div>
          <section class="press-slip" aria-live="polite">
            <small></small><h2></h2><p></p>
            <button class="press-choose"></button>
          </section>
        </div>
      </div>`;
    room.querySelector('.press-close').onclick = () => room.close();
    room.querySelectorAll('[data-plate]').forEach(b => {
      b.onclick = () => { Sound.slide(); select(find(b.dataset.plate)); };
    });
    room.querySelector('.press-choose').onclick = () => {
      if (owned(selected)) {
        using = selected.id;
        apply(); Sound.pack();
      } else {
        pinned = pinned === selected.id ? null : selected.id;
        Sound.click();
      }
      save(); refresh(); select(selected);
    };
    const proof = room.querySelector('.press-preview');
    const area = room.querySelector('.press-proof');
    area.onpointermove = e => {
      if (REDUCED || e.pointerType === 'touch') return;
      const r = area.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      proof.style.transform = 'rotateY(' + (x-.5)*32 + 'deg) rotateX(' + (.5-y)*29 + 'deg)';
      proof.style.setProperty('--glint', (x*.65+y*.35)*100 + '%');
    };
    area.onpointerleave = () => { proof.removeAttribute('style'); };
  }
  function select(p) {
    const changed = selected !== p;
    selected = p;
    if (fresh.delete(p.id)) { save(); refresh(); }
    const preview = room.querySelector('.press-preview');
    if (changed) {
      preview.querySelector('img').src = url(p.id);
      if (!REDUCED) preview.animate([{transform:'translateY(-20px) rotateZ(7deg) rotateY(60deg)'},{transform:'rotateZ(-5deg)'}],{duration:380,easing:'cubic-bezier(.15,.74,.3,1)'});
    }
    room.querySelector('.press-rule b').textContent = count() + ' earned';
    room.querySelector('.press-footer small').textContent = persistent ? 'Earned on the circuit' : 'This tab only';
    room.querySelectorAll('[data-plate]').forEach(b => {
      const plate = find(b.dataset.plate), equipped = plate.id === using;
      const state = equipped ? 'In use' : fresh.has(plate.id) ? 'New' : pinned === plate.id ? 'Pinned' : owned(plate) ? 'Earned' : 'Locked';
      b.title = plate.name + ' · ' + state;
      b.setAttribute('aria-label', b.title);
      b.setAttribute('aria-pressed', String(p === plate));
      b.classList.toggle('available',owned(plate));
      b.classList.toggle('equipped',equipped);
      const badge = b.querySelector('i');
      if (badge) badge.textContent = state === 'Earned' || state === 'Locked' ? '' : state;
    });
    const slip = room.querySelector('.press-slip');
    slip.querySelector('small').textContent = 'Plate 0' + all.indexOf(p) + '  ✦  ' + (p === original ? 'Original' : owned(p) ? 'Earned' : 'To unlock');
    slip.querySelector('h2').textContent = p.name;
    slip.querySelector('p').textContent = p.goal;
    const choose = slip.querySelector('button');
    choose.textContent = using === p.id ? '✓  In use' : owned(p) ? 'Use this back' : pinned === p.id ? 'Unpin goal' : 'Pin to table';
    choose.disabled = using === p.id;
  }
  function open(button) {
    if (room.open || $('#root').inert || overlayOpen() || busy || !['play','title'].includes(S.screen)) return;
    Sound.start(); Sound.click();
    if (!room.firstChild) build();
    origin = button;
    const initial = notice() || goal() || find(using);
    selected = null;
    select(initial);
    $('#tip').classList.remove('on');
    Phys.block(true); $('#root').inert = true;
    room.showModal();
    room.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    room.scrollTop = 0;
  }
  room.onclose = () => {
    $('#root').inert = false; Phys.block(false); Sound.click();
    origin?.focus({preventScroll:true});
  };
  room.onclick = e => {
    if (e.target !== room) return;
    const r = room.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) room.close();
  };
  launch.setAttribute('aria-haspopup','dialog');
  launch.onclick = () => open(launch);
  // At a table the backs are in the Menu’s Deck page, or press K.
  const ready = () => S?.screen === 'play' && !S.match && !S.duel && !S.rehearsal && !S.stats?.express;
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
    if (e.code === 'KeyK' && ready()) open($('#btnRules'));
    if (!room.open || !['ArrowRight','ArrowLeft'].includes(e.key)) return;
    const i = (all.indexOf(selected) + (e.key === 'ArrowLeft' ? -1 : 1) + all.length) % all.length;
    const button = room.querySelector('[data-plate=' + all[i].id + ']');
    e.preventDefault(); button.click(); button.focus();
  });
  read(); apply(); refresh();
  addEventListener('storage', e => {
    if (e.key === key && persistent) {
      read(); apply(); refresh();
      if (room.open) select(selected);
    }
  });
  // A refresh in the middle of scoring returns to the preceding choice.
  // Issue the edition with the next checkpoint, never ahead of the hand.
  const queue = new WeakMap();
  return {refresh, ready, open:() => open($('#btnRules')),
    bank(h,charlie){
      if (S.duel || S.match || S.stats?.express || S.rehearsal) return;
      const pending = queue.get(S) || new Set();
      for (const p of plates) if (!owned(p) && p.earns?.(h,charlie)) pending.add(p);
      if (pending.size) queue.set(S,pending);
    },
    issue(){
      if (!queue.has(S)) return;
      collect([...queue.get(S)].filter(p => !owned(p)));
      queue.delete(S);
    },
    boss(){ collect(plates.filter(p => p.id === 'crown' && !owned(p))); },
    imageURL(){ return url(using); }};
})();

;
'use strict';

// Record the public decisions of one table. Replays never run the dealer,
// consume random numbers, or remove a card from the live shoe.
window.HandReel = (() => {
  const dialog = document.createElement('dialog');
  dialog.id = 'handReel';
  dialog.setAttribute('aria-labelledby','reelTitle');
  document.body.append(dialog);
  const get = selector => dialog.querySelector(selector);
  const same = (a,b) => a.length === b.length && a.every((id,i) => b[i] === id);
  function frame(hand, score) {
    // Recall only what the player saw on the felt. Do not retroactively
    // award a fifth bank, a later bust mark or a temporary Wild.
    const stamps = {};
    for (const c of hand.row) if (c.wins || c.debt || c.linked || c.masked || hand.linkedIds?.includes(c.id)) {
      stamps[c.id] = [c.wins || 0,c.debt || 0,!!c.linked || !!hand.linkedIds?.includes(c.id), !!c.masked];
    }
    return {stamps, imprint:hand.imprint, stake:hand.stake, boost:hand.boost, third:S.round.holdThird, allBack:!!S.round.returnAll,
      row:hand.row.map(c => c.temp ? 0 : c.id), value:score?.total ?? null,
      saved:hand.saved || 0, pocket:S.round.hold?.id, extra:S.round.holdExtra, returned:!!hand.fromPocket, linked:hand.linkedIds?.[0] ?? (hand.linked ? hand.nums[0]?.id : null), long:!!hand.long};
  }
  function mark(hand, score) {
    if (!hand.row.length || S.match) return;
    const tape = hand.film ||= [];
    const next = frame(hand, score);
    const prior = tape.at(-1);
    // Reordering charms updates the projected bank, not the number of draws.
    if (prior && same(prior.row,next.row) && prior.saved === next.saved && prior.long === next.long &&
        prior.pocket === next.pocket && prior.extra === next.extra && prior.third === next.third && prior.linked === next.linked) {
      prior.value = next.value;
      return;
    }
    tape.push(next);
  }
  function finish(hand, result, score) {
    const film = hand.film || [];
    const last = frame(hand, score);
    last.value = result.points;
    film.push(last);
    result.film = film;
    // Only a settled hand gets a receipt. Keep the dealer's actual values
    // and printed names even if a charm later breaks or a card changes.
    if (score?.steps?.length && score.total === result.points && !result.bust && !result.void) {
      const rows = score.steps.slice(0, maxLines).map(st => {
        const names = new Set();
        if (st.card) names.add(label(st.card));
        if (st.bonus === 'charlie') names.add('Charlie');
        if (st.bonus === 'ride') names.add(hand.call ? 'Called ' + SUIT_NAME[hand.call] : 'Let it ride');
        if (st.charm) names.add(CHARM[st.charm]?.name || st.charm);
        if (st.from) names.add(st.from);
        if (st.retrigger && st.retrigger !== st.charm) names.add(CHARM[st.retrigger]?.name || st.retrigger);
        if (st.repeat > 1) names.add(st.repeat + ' repeats');
        if (st.flip) names.add(st.val > 1 ? 'Heads' : 'Tails');
        return [([...names].join(' · ') || 'House').slice(0, maxName), types.indexOf(st.type), st.val];
      });
      result.receipt = {chips:score.chips, odds:score.odds, rows, omitted:score.steps.length - rows.length};
    }
  }
  const types = ['chips','odds','xodds'], maxLines = 512, maxName = 112;
  // Older seats have only frames. A damaged optional receipt must never
  // prevent those frames from playing.
  function readable(r) {
    return r && Number.isFinite(r.chips) && Number.isFinite(r.odds) &&
      Number.isSafeInteger(r.omitted) && r.omitted >= 0 &&
      Array.isArray(r.rows) && r.rows.length > 0 && r.rows.length <= maxLines &&
      r.rows.every(row => Array.isArray(row) && row.length === 3 &&
        typeof row[0] === 'string' && row[0].length <= maxName &&
        Number.isInteger(row[1]) && !!types[row[1]] && Number.isFinite(row[2]));
  }
  function link(panel) {
    const row = panel.querySelector('.hand-history');
    if (!row || !S.round?.history.some(h => h.film?.length)) return;
    row.classList.add('with-film');
    row.setAttribute('aria-label', 'Replay a hand');
    row.querySelectorAll('span').forEach((el,i) => {
      if (!S.round.history[i]?.film?.length) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label','Replay hand ' + (i+1) + ', ' + el.textContent.split('·').at(-1).trim());
      button.setAttribute('aria-haspopup','dialog');
      el.before(button); button.append(el);
      button.onclick = () => open(i,button);
    });
  }
  let origin, index, cards, frames, outcome, timer, cursor, scaleWatch;
  function build() {
    dialog.innerHTML = `
      <div class="reel-case">
        <header><small></small><h2 id="reelTitle">Hand replay</h2>
          <button aria-label="Back to slip" class="reel-exit">×</button>
        </header>
        <div class="reel-hands" role="group" aria-label="Choose a hand"></div>
        <div class="reel-window">
          <div class="reel-cue" aria-live="polite"><small></small><b></b></div>
          <div class="reel-cards" role="img"></div>
          <div class="reel-reading"><span></span><b></b><button class="reel-breakdown" hidden>How it paid</button></div>
        </div>
        <div class="reel-drive">
          <div role="group" aria-label="Playback">
            <button class="reel-prev" aria-label="Previous step">‹</button>
            <button class="reel-play">Play</button>
            <button class="reel-next" aria-label="Next step">›</button>
          </div>
          <input type="range" aria-label="Step in hand" min="0" step="1">
          <output></output>
        </div>
      </div>
      <section class="reel-paper" hidden>
        <header><small></small><h2 id="receiptTitle">How it paid</h2></header>
        <ol tabindex="0" aria-label="Scoring steps in order"></ol>
        <footer><p></p><strong></strong><button>Back to replay</button></footer>
      </section>`;
    get('.reel-exit').onclick = () => dialog.close();
    get('.reel-play').onclick = toggle;
    get('.reel-prev').onclick = () => step(-1);
    get('.reel-next').onclick = () => step(1);
    get('.reel-breakdown').onclick = showReceipt;
    get('.reel-paper button').onclick = hideReceipt;
    dialog.oncancel = e => {
      if (!get('.reel-paper').hidden) { e.preventDefault(); hideReceipt(); }
    };
    get('input').oninput = e => { pause(); paint(+e.target.value,false); };
    dialog.onkeydown = e => {
      if (e.altKey || e.ctrlKey || e.metaKey || !get('.reel-paper').hidden) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1);
      } else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
        e.preventDefault(); if (!e.repeat) toggle();
      }
    };
    dialog.onclose = () => {
      pause(); scaleWatch.disconnect();
      hideReceipt();
      get('.reel-cards').replaceChildren();
      $('#root').inert = false;
      if (origin?.isConnected) origin.focus({preventScroll:true});
    };
    dialog.onclick = e => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    };
    get('.reel-paper ol').onscroll = scrollHint;
    scaleWatch = new ResizeObserver(() => {
      if (!dialog.open) return;
      if (get('.reel-paper').hidden) layout();
      else scrollHint();
    });
  }
  function scrollHint() {
    const list = get('.reel-paper ol');
    const top = list.scrollTop > 1, bottom = list.scrollTop + list.clientHeight < list.scrollHeight - 1;
    get('.reel-paper small').dataset.hint = bottom ? ' · Scroll ↓' : top ? ' · Scroll ↑' : '';
  }
  function showReceipt() {
    if (cursor !== frames.length-1 || !readable(outcome.receipt)) return;
    pause();
    const {rows, chips, odds, omitted} = outcome.receipt;
    const format = new Intl.NumberFormat(undefined, {maximumSignificantDigits:14});
    const number = n => format.format(n);
    const paper = get('.reel-paper'), list = get('.reel-paper ol');
    get('.reel-paper small').textContent = 'Hand ' + (index+1) + '  ·  ' + (rows.length + omitted) + (rows.length + omitted === 1 ? ' scoring step' : ' scoring steps');
    const lines = document.createDocumentFragment();
    function line(name, value, kind) {
      const item = document.createElement('li');
      const source = document.createElement('span'), amount = document.createElement('b');
      source.textContent = name;
      amount.textContent = value;
      item.className = kind;
      item.append(source, amount);
      lines.append(item);
    }
    line('Starting odds', '1', 'base');
    for (const [name, kind, value] of rows) {
      const sign = kind === 2 ? '×' : value < 0 ? '' : '+';
      line(name, sign + number(value) + (kind === 0 ? ' chips' : ' odds'), types[kind]);
    }
    if (omitted) line('Additional steps included in total', omitted.toLocaleString(), 'base');
    list.replaceChildren(lines);
    get('.reel-paper p').textContent = number(chips) + ' chips × ' + number(odds) + ' odds';
    get('.reel-paper strong').textContent = 'Banked ' + outcome.points.toLocaleString();
    dialog.setAttribute('aria-labelledby','receiptTitle');
    get('.reel-case').hidden = true;
    paper.hidden = false;
    dialog.scrollTop = list.scrollTop = 0;
    scrollHint();
    list.focus({preventScroll:true});
  }
  function hideReceipt() {
    const paper = get('.reel-paper');
    if (paper.hidden) return;
    paper.hidden = true;
    get('.reel-paper ol').replaceChildren();
    for (const el of paper.querySelectorAll('small, p, strong')) el.textContent = '';
    get('.reel-case').hidden = false;
    dialog.setAttribute('aria-labelledby','reelTitle');
    if (dialog.open) {
      layout();
      get('.reel-breakdown').focus({preventScroll:true});
    }
  }
  function open(i,button) {
    if (dialog.open) return;
    if (!dialog.firstChild) build();
    origin = button;
    cards = new Map(S.deck.map(c => [c.id,c]));
    for (const c of S.round.graves || []) cards.set(c.id,c);
    cards.set(0,{ id:0, kind:'sp', sp:'ward', val:0, temp:true });
    const hands = get('.reel-hands');
    hands.replaceChildren();
    S.round.history.forEach((h,n) => {
      if (!h.film?.length) return;
      const tab = document.createElement('button');
      tab.textContent = 'Hand ' + (n+1);
      tab.dataset.hand = n;
      tab.onclick = () => select(n);
      hands.append(tab);
    });
    get('header small').textContent = S.duel ? DUEL.name : venueOf(S.venue).name + '  ·  ' + STAKES[S.table];
    $('#root').inert = true;
    dialog.showModal();
    select(i);
    get('.reel-play').focus({preventScroll:true});
    scaleWatch.observe(get('.reel-cards'));
    scaleWatch.observe(get('.reel-paper ol'));
  }
  function select(i) {
    pause();
    index = i; outcome = S.round.history[index];
    frames = outcome.film;
    get('input').max = frames.length - 1;
    get('input').disabled = frames.length < 2;
    get('.reel-play').disabled = frames.length < 2;
    dialog.querySelectorAll('[data-hand]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.hand === i)));
    get('.reel-cards').replaceChildren();
    paint(REDUCED ? frames.length-1 : 0, true);
    if (!REDUCED && frames.length > 1) play();
  }
  function step(direction) {
    pause(); paint(clamp(cursor + direction,0,frames.length-1), true);
  }
  function pause() {
    clearInterval(timer); timer = null;
    get('.reel-play').textContent = 'Play';
  }
  function play() {
    if (frames.length < 2) return;
    if (cursor >= frames.length - 1) paint(0,true);
    get('.reel-play').textContent = 'Pause';
    timer = setInterval(() => {
      if (!document.hidden && dialog.open) paint(cursor + 1, true);
    }, 1150);
  }
  function toggle() { if (timer) pause(); else play(); }
  function label(c) {
    return c.kind === 'sp' ? SPECIAL[c.sp].name : c.rank + ' of ' + SUIT_NAME[c.suit];
  }
  function describe(frame, prior, end, list) {
    const card = list.at(-1);
    const last = prior?.value;
    const saved = frame.saved > (prior?.saved || 0);
    const landed = outcome.call && outcome.ride && !outcome.bust;
    if (!end && frame.long && !prior?.long) return ['Long Ride','Reach 5 different numbers'];
    if (!end && frame.linked && !prior?.linked) return ['Pocket link','Returns Wild'];
    if (end) {
      if (outcome.void) return ['Caught by the house','Hand voided'];
      if (outcome.bust) return [(outcome.triple ? 'Triple ' : 'Pair of ') + outcome.pair + 's',
        outcome.points ? 'Rabbit’s Foot' : last == null ? 'Bust' : last.toLocaleString() + ' before the bust'];
      const suit = SUIT_NAME[outcome.call];
      const title = outcome.charlie ? 'Charlie' : saved ? 'Pair saved' : outcome.ride ? 'Ride' : outcome.long ? 'Long Ride' : 'Stand';
      const detail = saved ? 'No Ride bonus' : suit ? (landed ? 'Called ' + suit : 'Missed ' + suit) :
        outcome.ride ? 'Let it ride' : 'Banked';
      if (last != null && last !== outcome.points) {
        const action = outcome.charlie ? 'Charlie' : saved ? 'Pair saved' : suit ? detail : title;
        return [last.toLocaleString() + ' → ' + outcome.points.toLocaleString(), action];
      }
      return [title, detail];
    }
    if (saved) return ['Pair saved','Still in play'];
    if (cards.has(frame.third) && prior?.third !== frame.third) return ['Pocket','Third Pocket · ' + cards.get(frame.third).rank];
    if (cards.has(frame.extra) && prior?.extra !== frame.extra) return [frame.allBack?'Bottomless':'Magician','Second Pocket · ' + cards.get(frame.extra).rank];
    if (cards.has(frame.pocket) && prior?.pocket !== frame.pocket) return ['Pocket','Reserved ' + cards.get(frame.pocket).rank];
    if (!prior && frame.returned) return ['From your pocket', 'Back on the felt'];
    if (!prior && list.length > 1) return ['Opening deal','On the felt'];
    if (card?.temp) return ['Safety Net','Insured'];
    return [card ? label(card) : 'Deal',card?.kind === 'sp' ? 'Special' : 'Hit'];
  }
  function paint(n, animate) {
    cursor = n;
    const row = get('.reel-cards'), frame = frames[n], prior = frames[n-1], end = n === frames.length-1;
    if (end) pause();
    const list = frame.row.map(id => {
      const card = cards.get(id);
      if (!card) return;
      const snapshot = frame.stamps?.[id];
      const [wins,debt,linked,masked] = Array.isArray(snapshot) ? snapshot : [];
      return {...card, wins, debt, linked:linked || id === frame.linked,
        rank:masked ? 1 : card.masked || card.rank, masked:masked ? 11 : undefined};
    }).filter(Boolean);
    get('input').value = n;
    get('input').style.setProperty('--w',(n / Math.max(1,frames.length-1))*100 + '%');
    get('output').textContent = (n+1) + ' / ' + frames.length;
    get('.reel-prev').disabled = n === 0;
    get('.reel-next').disabled = end;
    const [event,detail] = describe(frame, prior, end, list);
    get('.reel-cue small').textContent = detail;
    get('.reel-cue b').textContent = event;
    const cue = get('.reel-cue');
    cue.querySelector('.reel-past')?.remove();
    const note = frame.imprint || (frame.stake && CHARM[frame.stake]?.name + ' sits out') ||
      (frame.boost && CHARM[frame.boost]?.name + ' ×2');
    if (note) {
      const extra = document.createElement('span');
      extra.className = 'reel-past';
      extra.textContent = note;
      cue.append(extra);
    }
    get('.reel-reading span').textContent = end ? 'Banked' : frame.value == null ? 'Stand' : 'Stand for';
    get('.reel-reading b').textContent = frame.value == null ? '—' : frame.value.toLocaleString();
    const receipt = get('.reel-breakdown');
    if (!end && document.activeElement === receipt) get('input').focus({preventScroll:true});
    receipt.hidden = !(end && !outcome.bust && !outcome.void && readable(outcome.receipt));
    get('.reel-window').classList.toggle('bad',end && outcome.bust);
    row.setAttribute('aria-label',list.map(c => label(c) + (window.Past?.tip(c) || '')).join(', ') || 'No cards');
    const previous = new Map([...row.children].map(el => [Number(el.dataset.id),el]));
    row.replaceChildren(...list.map(c => {
      const el = previous.get(c.id) || document.createElement('div');
      const state = [c.wins,c.debt,c.linked,c.masked].join('/');
      if (el.dataset.state !== state) {
        el.dataset.state = state;
        el.innerHTML = faceHTML(c) + backHTML(c);
      }
      if (!previous.has(c.id)) {
        el.dataset.id = c.id;
        el.className = 'reel-card';
        if (!REDUCED && animate) el.animate([
          {transform:'translate(130%, -24%) rotateZ(23deg) rotateY(174deg)'},
          {transform:'translate(26%, -13%) rotateZ(5deg) rotateY(70deg)',offset:.46},
          {transform:'translate(0, 0) rotateZ(0) rotateY(0)'}
        ],{duration:465,easing:'cubic-bezier(.19,.6,.24,1)'});
      }
      el.classList.toggle('pair',end && !outcome.void && outcome.bust && c.rank === outcome.pair && !isWild(c));
      return el;
    }));
    layout();
    if (animate) {
      if (end) Sound.stamp();
      else Sound.slide();
    }
  }
  function layout() {
    const tray = get('.reel-cards'), list = [...tray.children], n = list.length;
    const w = Math.min(tray.clientHeight * .64, tray.clientWidth / Math.max(2,n*.56));
    const gap = Math.min(w*1.06,(tray.clientWidth - w)/Math.max(n-1,1));
    tray.style.setProperty('--u',w/CW);
    for (const [i,card] of list.entries()) {
      const f = i - (n-1)/2;
      card.style.left = 'calc(50% + ' + (gap*f - w/2) + 'px)';
      card.style.top = 'calc(50% - ' + (w*.7 - Math.abs(f)*w*.019) + 'px)';
      card.style.transform = 'rotateZ(' + f*Math.min(4,16/n) + 'deg)';
    }
  }
  return {mark,finish,link};
})();

;
// A private pair of shoes. No run cards, random draws, or campaign rewards.
window.Practice = (() => {
  const shoes = [
    [[4,'coin'], [9,'key'], [9,'flame'], [4,'eye']],
    [[6,'flame'], [3,'key'], [11,'eye'], [11,'coin']]
  ];
  const game = { charms:[], loadout:{ id:'house' } };

  // The guided crossing and the free-play book deal the same private shoes.
  function shoe(hand) {
    return shoes[hand].map(([rank, suit], i) => ({ id:hand * 10 + i + 1, kind:'num', rank, suit }));
  }

  function payout(nums, ride = false, call = null) {
    return scoreHand({ nums, specials:[], ride, call }, false, game);
  }

  function offer() {
    const quick = document.querySelector('.rules-panel #quickDeal');
    if (!quick || document.getElementById('practiceOffer')) return;
    const launch = document.createElement('button');
    launch.id = 'practiceOffer';
    launch.textContent = 'Learn by dealing';
    launch.setAttribute('aria-haspopup', 'dialog');
    launch.onkeydown = e => {
      if (e.key === 'Enter' || e.code === 'Space') e.stopPropagation();
    };
    launch.onclick = () => openBook(launch);
    quick.before(launch);
  }

  function openBook(launch) {
    const root = document.getElementById('root'), inert = root.inert;
    const book = document.createElement('dialog');
    book.id = 'practice';
    book.setAttribute('aria-labelledby', 'practiceTitle');
    book.innerHTML = `
      <aside>
        <div class="pr-caption">House of Sevens</div>
        <h2 id="practiceTitle">The Night Boat</h2>
        <div class="pr-print"></div>
        <p>Two hands. Bank 70 to sail.<br>Can you take all 158?</p>
        <div class="pr-ledger"></div>
      </aside>
      <section>
        <div class="pr-read" role="status" aria-atomic="true"></div>
        <div class="pr-actions"></div>
        <footer>
          <button data-move="back">‹ Back to rules</button>
          <button data-move="reset">Restart deal</button>
        </footer>
      </section>`;
    const read = book.querySelector('.pr-read'), actions = book.querySelector('.pr-actions');
    let hand, deck, cursor, bank, held, cards, busted, settled, ride, call, choosing, advice;

    function start(second = false) {
      if (!second) { bank = 0; held = null; }
      hand = second ? 1 : 0;
      book.classList.toggle('pr-second', second);
      deck = shoe(hand);
      cursor = 0;
      cards = held ? [held] : [];
      held = call = null;
      settled = busted = ride = choosing = false;
      if (!cards.length) draw();
      if (!second) advice = 'Hit adds a card. Stand banks your chips. A repeated number busts the hand, even in a different suit.';
      else advice = (cursor ? 'A fresh shoe.' : 'Your pocket nine is back.') + ' Hit until you have three numbers to unlock Ride.';
      Sound.slide();
    }

    function draw() {
      const card = deck[cursor++], { rank, suit } = card;
      busted = cards.some(c => c.rank === rank);
      cards.push(card);
      if (call) ride = suit === call;
      if (busted) return settle();
      if (!hand) {
        advice = held
          ? 'That nine is safe. The one in your pocket can’t make a pair. Stand before the four comes round again.'
          : 'Another nine is coming. Pocket your latest card to start the next hand with it, or Stand to bank both cards.';
      } else if (cards.length < 3) {
        advice = 'One more number unlocks Ride. You can still Stand and bank what you have.';
      } else if (rank === 11) {
        advice = cards.length === 3
          ? 'Ride draws once and stands, but another eleven would bust you. Next time, Pocket a nine to unlock Ride one draw earlier.'
          : 'Another eleven would bust you. Stand now. Next time, try Ride before the first eleven.';
      } else {
        advice = 'Ride draws once and stands for ×2. Call the suit instead for ×5. The dealer whispers, “I see you.”';
      }
    }

    function score() {
      return payout(cards, ride, call);
    }

    function settle() {
      settled = true;
      const last = cards.at(-1);
      if (busted) {
        Sound.deny();
        advice = `A pair of ${RANK_NAME[last.rank].toLowerCase()}s. This hand pays nothing.` + (held ? ' Your pocket card survives.' : '');
      } else {
        const { total } = score();
        bank += total;
        const result = call ? (ride ? 'Correct call! ×5.' : `You called ${SUIT_NAME[call]}. Drew ${SUIT_NAME[last.suit]}. No bonus.`)
          : ride ? 'Safe Ride! ×2.' : 'You stood.';
        advice = result + ` Banked ${total}.` + (held ? ' Your pocket card comes back next hand.' : '');
        Sound.stamp();
      }
      if (hand) {
        advice += bank === 158 ? ' A perfect passage!' : bank >= 70 ? ' You sail! Try for 158.' :
          ' Try Pocket on the first nine, then call Eyes on hand two.';
      }
    }

    const button = (move, label) => `<button data-move="${move}">${label}</button>`;
    function render(dealing = false) {
      const { chips, odds, total } = score();
      const caption = settled && hand ? (bank === 158 ? 'Perfect passage' : bank >= 70 ? 'Paid in full' : 'Short fare')
        : `Hand ${hand + 1} of 2`;
      book.querySelector('.pr-ledger').innerHTML = `Bank <b>${bank}</b> / 70`;
      read.innerHTML = `
        <h3>${caption}</h3>
        <div class="pr-felt" role="img" aria-label="${cards.map(c => c.rank + ' of ' + SUIT_NAME[c.suit]).join(', ')}">
          ${cards.map((c, i) => `<div class="pr-card ${dealing && i === cards.length-1 ? 'pr-new' : ''}"
            style="--angle:${(i - (cards.length-1)/2)*4}deg">${faceHTML(c)}</div>`).join('')}
          ${busted ? '<span class="pr-bust">Bust</span>' : ''}
        </div>
        <div class="pr-sum">${busted ? 'Bust · 0' : chips + ' chips × ' + odds + ' = ' + total}
          ${held ? ' · Pocket ' + held.rank : ''}</div>
        <p>${choosing ? 'Which suit comes next? A match pays ×5. A miss pays ×1. A pair still busts.' : advice}</p>
        <span class="pr-sr">Banked ${bank} of 70</span>`;

      let html;
      if (settled) {
        html = hand ? button('reset', 'Play again') : button('next', 'Second hand');
      } else if (choosing) {
        html = SUITS.map(s => button(s, `<span class="s-${s}"><i class="pip"></i>${SUIT_NAME[s]}</span>`)).join('')
          + button('cancel', 'Cancel');
      } else {
        html = button('hit', 'Hit') + button('stand', 'Stand');
        if (!hand && !held && cards.length >= 2) html += button('pocket', 'Pocket ' + cards.at(-1).rank);
        if (cards.length >= 3) html += button('ride', 'Ride ×2') + button('call', 'Call ×5');
      }
      actions.innerHTML = html;
      actions.firstElementChild.focus({ preventScroll:true });
      book.querySelector('footer [data-move=reset]').hidden = settled && hand;
    }

    function close() {
      root.inert = inert;
      book.close();
      book.remove();
      launch.focus({ preventScroll:true });
    }
    book.addEventListener('cancel', e => { e.preventDefault(); close(); });
    book.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.repeat && (e.key === 'Enter' || e.code === 'Space')) e.preventDefault();
    });
    book.onclick = e => {
      const move = e.target.closest('button')?.dataset.move;
      if (!move) return;
      if (move === 'back') return close();
      if (move === 'reset' || move === 'next') start(move === 'next');
      else if (move === 'pocket') {
        held = cards.pop();
        advice = 'Nine saved for the next hand, even if you bust. You can use Pocket once per table. Try Hit now.';
        Sound.pocket();
      } else if (move === 'stand') settle();
      else if (move === 'call' || move === 'cancel') {
        choosing = move === 'call';
        Sound.click();
      } else {
        choosing = false;
        call = SUITS.includes(move) ? move : null;
        ride = move === 'ride';
        Sound.flip(false);
        draw();
        if (!busted && (ride || call)) settle();
      }
      render(move === 'hit' || move === 'ride' || !!call);
    };
    document.body.appendChild(book);
    root.inert = true;
    start();
    render(true);
    book.showModal();
  }
  return { offer, shoe, payout };
})();

;
'use strict';
window.Settings = (() => {
  const root = document.getElementById('root');
  const cabinet = document.createElement('dialog');
  cabinet.id = 'receiver';
  cabinet.setAttribute('aria-labelledby', 'receiverName');
  document.body.append(cabinet);
  function saved(key) {
    try { return localStorage.getItem('sevens.' + key) === '1'; } catch { return false; }
  }
  let contrast = saved('contrast'), leftHanded = saved('leftHanded'), vibration = saved('vibration');
  const apply = () => {
    document.documentElement.classList.toggle('sevens-left-handed', leftHanded);
    document.documentElement.classList.toggle('sevens-reduced', REDUCED);
    document.documentElement.classList.toggle('sevens-contrast', contrast);
  };
  apply();

  function launcher() {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'receiver-open';
    button.title = 'Table settings';
    button.setAttribute('aria-label', 'Table settings');
    button.setAttribute('aria-haspopup', 'dialog');
    button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="5"/>
      <path d="M13 3h6l.8 3.5 3 1.7 3.5-.9 3 5.1-2.6 2.6v2l2.6 2.6-3 5.1-3.5-.9-3 1.7L19 29h-6l-.8-3.5-3-1.7-3.5.9-3-5.1L5.3 17v-2l-2.6-2.6 3-5.1 3.5.9 3-1.7z"/></svg>`;
    button.onclick = () => open(button);
    button.onkeydown = e => {
      if (e.key === 'Enter' || e.code === 'Space') e.stopPropagation();
    };
    return button;
  }
  document.querySelector('.title-audio').append(launcher());

  function offer() {
    const panel = document.querySelector('#modalPanel.rules-panel');
    if (!panel || panel.querySelector('.receiver-open')) return;
    const button = launcher();
    button.append('Settings');
    panel.append(button);
  }

  // Rotating the marks about the hidden pivot keeps the dial aligned as it scales.
  function dial() {
    const labels = ['−40', '30', '20', '10', '5', '0', '+3'];
    let ticks = '';
    for (let i = 0; i <= 30; i++) {
      const angle = (i - 15) * 2.5;
      ticks += `<g transform="rotate(${angle} 120 157)" fill="${i >= 25 ? '#aa2a14' : '#362113'}">
        <rect x="119" y="40" width="${i%5 ? 1 : 2}" height="${i%5 ? 6 : 12}"/>
        ${i%5 ? '' : '<text x="120" y="35">' + labels[i/5] + '</text>'}
      </g>`;
    }
    return `<div class="rx-speaker" aria-hidden="true"><i></i>
      <div class="rx-glass"><svg viewBox="0 0 240 112" text-anchor="middle">
        ${ticks}
        <path d="M49 65 Q120 14 191 65" fill="none" stroke="#583318" stroke-width="1.4"/>
        <path d="M171 53 Q183 59 191 65" fill="none" stroke="#a42d15" stroke-width="4"/>
        <text x="120" y="79" font-size="19">VU</text>
        <text x="120" y="96" font-size="11" letter-spacing="2">HOUSE № 7</text>
        <path class="rx-needle" d="M118 160 L119 31 H121 L122 160 Z" fill="#ac2a0d"/>
        <path d="M84 113 Q120 99 156 113" fill="#3c2016"/>
      </svg></div><i></i></div>`;
  }

  function lever(key, label) {
    return `<label class="rx-fader">${label}
      <input aria-label="${label} volume" type="range" min="0" max="100" data-channel="${key}" value="${Sound.volume(key)}">
      <span aria-hidden="true">${Sound.volume(key)}%</span></label>`;
  }
  function button(key, name, on) {
    return `<button data-pref="${key}" aria-label="${name}" aria-pressed="${on}">
      ${name}<span aria-hidden="true">${on ? 'On' : 'Off'}</span></button>`;
  }

  let origin, meter, frame;
  function stopMeter() {
    cancelAnimationFrame(frame);
    meter?.close();
    meter = null;
  }
  function startMeter() {
    if (REDUCED) return;
    meter = Sound.meter();
    if (!meter) return;
    const needle = cabinet.querySelector('.rx-needle');
    let pos = 0, last = 0;
    function read(now) {
      frame = requestAnimationFrame(read);
      if (now - last < 32) return;
      last = now;
      // 0 VU at -20 dBFS, with a compressed scale below -10 VU.
      const db = 20 * Math.log10(meter.read() * 10);
      const notch = db < -10 ? (db+40)/10 : db < 0 ? 5+db/5 : 5+db/3;
      const level = Math.max(0, Math.min(1, notch/6));
      pos += (level - pos) * (level > pos ? .46 : .155);
      needle.style.transform = 'rotate(' + (pos * 75 - 37.5).toFixed(1) + 'deg)';
    }
    frame = requestAnimationFrame(read);
  }
  function open(trigger) {
    if (cabinet.open || root.inert) return;
    origin = trigger;
    Sound.start();
    Sound.land(.55);
    cabinet.innerHTML = `<div class="rx-frame">
      <h2 id="receiverName">Table settings</h2>
      ${dial()}
      <div class="rx-bank">
        <div class="rx-switches">
          ${button('sound', 'All sound', !Sound.muted)}
          ${button('band', 'Music', Sound.musicOn)}
        </div>
        ${lever('music', 'Music')}
        ${lever('effects', 'Effects')}
        <div class="rx-switches rx-table">
          ${button('quick', 'Quick deal', quickDeal)}
          ${button('reduced', 'Reduce motion', REDUCED)}
          ${button('contrast', 'High contrast', contrast)}
        </div>
        <div class="rx-switches rx-controls">
          ${button('leftHanded', 'Left-handed controls', leftHanded)}
          ${button('vibration', 'Vibration', vibration)}
        </div>
        <div class="rx-switches rx-quality" role="group" aria-label="Graphics quality">
          <b>Graphics</b>
          ${[['auto','Auto','Adapt effects to frame rate'],['full','Full','Keep full detail'],['lean','Light','Use fewer effects and save power']].map(([v,name,tip])=>
            `<button type="button" data-quality-mode="${v}" title="${tip}" aria-pressed="${Flow.mode===v}">${name}</button>`).join('')}
        </div>
        ${navigator.vibrate ? '' : '<small class="rx-support">Vibration unavailable on this device</small>'}
      </div>
      <button class="rx-done" autofocus>Done</button>
    </div>`;
    root.inert = true;
    cabinet.showModal();
    cabinet.scrollTop = 0;
    startMeter();
  }

  cabinet.addEventListener('keydown', e => e.stopPropagation());
  cabinet.onclose = () => {
    stopMeter();
    Sound.pack();
    root.inert = false;
    origin?.focus({ preventScroll: true });
  };
  cabinet.oninput = ({target}) => {
    Sound.setVolume(target.dataset.channel, target.valueAsNumber);
    target.nextElementSibling.textContent = target.value + '%';
  };
  cabinet.onchange = ({target}) => {
    if (target.dataset.channel === 'effects') Sound.land();
  };
  cabinet.onclick = e => {
    if (e.target === cabinet) {
      const r = cabinet.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
    }
    if (e.target === cabinet || e.target.closest('.rx-done')) {
      Sound.click();
      cabinet.close();
      return;
    }
    const quality = e.target.closest('[data-quality-mode]');
    if (quality) {
      Flow.choose(quality.dataset.qualityMode);
      for (const el of cabinet.querySelectorAll('[data-quality-mode]')) {
        el.setAttribute('aria-pressed',String(el===quality));
      }
      Sound.click();
      return;
    }
    const btn = e.target.closest('[data-pref]');
    if (!btn) return;
    const key = btn.dataset.pref, on = btn.getAttribute('aria-pressed') !== 'true';
    if (key === 'sound' || key === 'band') {
      if (key === 'sound') Sound.toggle();
      else Sound.toggleMusic();
      syncToggles();
    } else {
      try { localStorage.setItem('sevens.' + key, on ? '1' : '0'); } catch {}
      if (key === 'quick') {
        quickDeal = on;
        const quick = document.getElementById('quickDeal');
        if (quick) {
          quick.setAttribute('aria-pressed', String(on));
          quick.textContent = 'Quick deal · ' + (on ? 'On' : 'Off');
        }
      }
      if (key === 'leftHanded') leftHanded = on;
      if (key === 'vibration') {
        vibration = on;
        try { navigator.vibrate?.(on ? 16 : 0); } catch {} // Embedded play can deny vibration.
      }
      if (key === 'contrast') contrast = on;
      if (key === 'reduced') {
        REDUCED = on;
        if (on) stopMeter();
        else startMeter();
      }
      apply();
      if (key === 'leftHanded' || key === 'vibration') window.dispatchEvent(new Event('sevens-controls'));
      if (key === 'reduced') window.dispatchEvent(new Event('sevens-motion'));
    }
    btn.setAttribute('aria-pressed', String(on));
    btn.querySelector('span').textContent = on ? 'On' : 'Off';
    Sound.click();
  };
  return {
    offer,
    get leftHanded() { return leftHanded; },
    get vibration() { return vibration; }
  };
})();

;
'use strict';

// Two charms on the same rack always form a pair, in either order. Derive
// membership at the decision, including after a sale or a boss takes a charm.
window.Bonds = (() => {
  const pairs = [
    { id:'blood', name:'Blood Money', ids:['ash','bellows'],
      desc:'Each bust adds 0.25 odds for the rest of this run, even if you sell the pair.' },
    { id:'undertaker', name:'Undertaker', ids:['afterglow','lastcandle'],
      desc:'Remove the card that busts you from your deck for the rest of this run.' },
    { id:'midas', name:'Midas Touch', ids:['goldenhour','purse'],
      desc:'Each Coin on the felt adds 3 chips to every number after it.' },
    { id:'magician', name:'Magician', ids:['heron','echo'],
      desc:'Pocket twice per table. Save two in one hand and choose which returns.' },
    { id:'sins', name:'Seven Deadly Sins', ids:['sixth','sevensong'],
      desc:'Charlies pay extra cash this run. First $7, then $14, then $21 each.' },
    { id:'devil', name:'Devil’s Bargain', ids:['brinkman','martingale'],
      desc:'Stand for double points. Bust and lose your priciest charm. Leftmost breaks ties.' }
  ];
  const byId = Object.fromEntries(pairs.map(p => [p.id,p]));
  const allowed = game => !!game && !game.match && !game.duel;
  const owns = (game,id) => game.charms.some(k => k.id === id && !globalThis.Croupiers?.disabled(game,k));
  const paired = (pair,game) => pair.ids.every(id => owns(game,id));
  const active = (game = S) => allowed(game) ? pairs.filter(p => paired(p,game)) : [];
  function preview(id, game = S) {
    if (!allowed(game)) return null;
    return pairs.find(p => p.ids.includes(id) && p.ids.every(i => i === id || owns(game,i))) || null;
  }

  const prize = game => Math.min(3, (game.stats?.sins || 0) + 1) * 7;
  const stake = game => game.charms.reduce((a,b) => b.mod !== 'eternal' && !globalThis.Croupiers?.disabled(game,b) && (!a || CHARM[b.id].cost > CHARM[a.id].cost) ? b : a, null);
  function midas(nums) {
    let next = 0, chips = 0;
    for (const c of nums) {
      chips += next;
      if (c.suit === 'coin') next += 3;
    }
    return {chips,next};
  }
  function progress(pair, game = S) {
    if (!allowed(game)) return '';
    const live = paired(pair,game);
    const stats = game.stats || {};
    if (pair.id === 'blood' && (live || stats.blood)) return '+' + (stats.blood || 0) / 4 + ' odds this run';
    if (pair.id === 'undertaker' && (live || stats.buried)) return (stats.buried || 0) + ' retired this run';
    if (pair.id === 'sins' && live) return 'Next Charlie · $' + prize(game);
    if (!live) return '';
    if (pair.id === 'devil') return !stake(game) ? 'All charms protected' : 'At risk · ' + CHARM[stake(game).id].name;
    if (pair.id === 'magician') {
      const r = game.screen === 'shop' ? null : game.round;
      return r?.extraUsed ? 'Both Pockets used' : r?.pocketUsed ? '1 Pocket left' : '2 Pockets left';
    }
    const {chips,next} = midas(game.hand?.nums || []);
    return '+' + chips + ' chips · +' + next + ' on next number';
  }

  // Pure scoring hooks. Midnight and practice projections supply their own
  // game objects, without a live run or its earned bonuses.
  function score(game, nums, push) {
    if (!allowed(game)) return;
    if (game.stats?.blood) push({from:byId.blood.name, pair:paired(byId.blood,game) ? byId.blood.ids : null,
      type:'odds', val:game.stats.blood / 4});
    if (paired(byId.midas,game)) {
      const {chips} = midas(nums);
      if (chips) push({from:byId.midas.name, pair:byId.midas.ids, type:'chips', val:chips});
    }
  }
  function multiply(game, push) {
    if (allowed(game) && paired(byId.devil,game)) push({from:byId.devil.name, pair:byId.devil.ids, type:'xodds', val:2});
  }
  function reward() {
    if (!allowed(S) || !paired(byId.sins,S)) return;
    const cash = prize(S);
    S.stats.sins = (S.stats.sins || 0) + 1;
    S.cash += cash; window.Notes?.earn(cash);
    fireCharm('sevensong', '+$' + cash, 'cash');
    toast(byId.sins.name + ' · Charlie ' + S.stats.sins + ' pays $' + cash);
  }
  function bust(c) {
    const live = active(), notices = [];
    if (live.includes(byId.blood)) {
      S.stats.blood = (S.stats.blood || 0) + 1;
      notices.push('Blood Money · +' + S.stats.blood / 4 + ' odds this run');
    }
    if (live.includes(byId.undertaker)) {
      // Keep the exposed face available to the reel until this table ends.
      (S.round.graves ||= []).push(c);
      S.deck = S.deck.filter(card => card !== c);
      S.discard = S.discard.filter(card => card !== c);
      S.stats.buried = (S.stats.buried || 0) + 1;
      notices.push('Undertaker · ' + c.rank + ' of ' + SUIT_NAME[c.suit] + ' retired');
    }
    if (live.includes(byId.devil) && stake(S)) {
      const lost = stake(S), body = Rack.get(lost);
      S.charms.splice(S.charms.indexOf(lost), 1);
      Rack.delete(lost);
      body?.fall();
      layoutRack();
      notices.push('Devil’s Bargain · Lost ' + CHARM[lost.id].name);
    }
    if (notices.length) toast(notices.join('  ✦  '));
  }

  const extraPocket = () => allowed(S) && !S.round.extraUsed && paired(byId.magician,S);
  function pocketLabel(button) {
    if (button.hidden || !allowed(S) || !paired(byId.magician,S)) return;
    const {hold,holdExtra,pocketUsed} = S.round;
    if (holdExtra) {
      txt('#btnPocket b', hold.rank + ' or ' + S.deck.find(c => c.id === holdExtra).rank);
      txt('#btnPocket small', 'Choose next hand');
    } else if (hold && canPocket()) {
      txt('#btnPocket b', 'Pocket ' + S.hand.nums.at(-1).rank);
      txt('#btnPocket small', 'Keep one of two');
    } else if (!hold) txt('#btnPocket small', pocketUsed ? 'Last Pocket' : 'Two Pockets left');
    button.tip = '<b>Magician · Pocket (B)</b>' + byId.magician.desc;
  }
  async function choose() {
    const r = S.round, cards = [r.hold, S.deck.find(c => c.id === r.holdExtra)];
    const choices = cards.map((c,i) =>
      `<button data-answer="${i}"><span aria-hidden="true">${faceHTML(c)}</span>
       <b>${c.rank} of ${SUIT_NAME[c.suit]}</b>${r.links?.includes(c.id) ? 'Returns Wild' : c.enh ? ENH[c.enh].name : ''}${window.Past?.choice(c) || ''}</button>`).join('');
    const answer = modal(`<div class="kicker-line">Magician</div><h2>Which card returns?</h2>
      <p>Open your hand with one card. The other goes to the discards.</p>
      <div class="bond-choices">${choices}</div>`, [], 'bond-pocket');
    const first = $('.bond-choices button');
    first.focus({preventScroll:true});
    for (const b of $$('.bond-choices button')) {
      b.onkeydown = e => {
        if (e.key === 'Enter' || e.code === 'Space') e.stopPropagation();
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') (b.nextElementSibling || first).focus();
      };
    }
    const idx = Number(await answer);
    r.hold = cards[idx];
    S.discard.push(cards[1-idx]);
    r.holdExtra = null;
  }

  const button = document.createElement('button');
  button.id = 'btnBonds';
  button.hidden = true;
  button.setAttribute('aria-haspopup','dialog');
  button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 40 40">
    <circle cx="13" cy="20" r="10"/><circle cx="27" cy="20" r="10"/>
    <path d="M20 3v6M20 31v6"/></svg><span>Pairs</span>`;
  $('#shelf .tools').prepend(button);
  button.onclick = () => inspect();

  function refresh() {
    button.hidden = !allowed(S);
    const live = active();
    button.classList.toggle('bond-live',!!live.length);
    button.title = live.length ? live.map(p => p.name).join(' · ') : 'Look up charm pairs';
    button.setAttribute('aria-label','Charm pairs · ' + live.length + ' active');
    window.Cabinet?.refresh(button);
    for (const [k,b] of Rack) {
      const pair = live.find(p => p.ids.includes(k.id));
      b.el.classList.toggle('bonded', !!pair);
      b.el.classList.toggle('bond-stake', live.includes(byId.devil) && k === stake(S));
    }
  }
  function activate(id) {
    const pair = preview(id);
    if (!pair) return;
    toast(pair.name + ' · ' + (pair.id === 'devil' ? progress(pair) : 'Pair active'));
    pair.ids.forEach(i => fireCharm(i));
    bump(button);
  }
  function inspect(k) {
    if (!allowed(S) || busy || scoring || pulling || overlayOpen() || $('#root').inert) return;
    Sound.click();
    const count = p => p.ids.filter(i => owns(S,i)).length;
    const priority = p => p.ids.includes(k?.id) ? 3 : count(p);
    const entries = pairs.slice().sort((a,b) => priority(b) - priority(a)).map(p => {
      const n = count(p);
      const names = p.ids.map(id => `<span class="${owns(S,id) ? 'owned' : ''}">${CHARM[id].name}</span>`).join(' + ');
      const stamps = p.ids.map(id => `<img src="${artURL('plate/'+id+'.webp')}" alt="">`).join('');
      return `<li class="${n === 2 ? 'active' : ''}"><div class="bond-stamps">${stamps}</div>
        <div><header>${p.name}<small>${n === 2 ? 'Active' : n + ' / 2'}</small></header>
        <div class="bond-names">${names}</div>${p.desc}
        <strong>${progress(p)}</strong></div></li>`;
    }).join('');
    if (window.Cabinet) return Cabinet.show(k,entries);
    const detail = k ? `<b>${CHARM[k.id].name}</b> · ${CHARM[k.id].desc(k)} ${window.Refinery?.note(k) || ''}` :
      'Keep both charms on your rack to activate a pair.';
    modal(`<h2>Charm pairs</h2><p>${detail}</p><ol class="bond-list" tabindex="0">${entries}</ol>`,
      [[S.screen === 'shop' ? 'Back to lounge' : 'Back to hand',1,'primary']], 'bond-book', 1);
  }
  return {pairs, active, preview, progress, score, multiply, bust, reward, extraPocket, pocketLabel, choose, refresh, activate, inspect};
})();

;
'use strict';

// One inlay travels with its charm. The silver cut is safe. Gold pays for
// building around the charm, but missing its condition taxes the whole hand.
window.Refinery = (() => {
  const PRICE = 5;
  const cuts = [
    ['oddwick', 'an odd number', h => h.nums.some(c => c.rank % 2), 7],
    ['evenkeel', 'an even number', h => h.nums.some(c => !(c.rank % 2)), 7],
    ['lowlamps', 'a number from 1 to 4', h => h.nums.some(c => c.rank <= 4), 12],
    ['eleventh', 'an 11', h => h.nums.some(c => c.rank === 11), 13],
    ['beacon echo mothjar', 'a 9, 10 or 11', h => h.nums.some(c => c.rank >= 9), 7],
    ['sparkwing spareward', 'a special dealt', h => h.specialCount > 0, 18],
    ['purse goldenhour bookie compcard', 'at least $15 in hand', (_, g) => g.cash >= 15, 7],
    ['lastcandle martingale bellows ash afterglow', 'a prior bust this table', (_, g) => g.round?.busts > 0, 16],
    ['brinkman longfuse kindling sevensong sixth twin runofthree', '4 or more numbers', h => h.nums.length >= 4, 14],
  ];
  const gold = new Map();
  for (const [group, condition, matches, bonus] of cuts) {
    const cut = {condition, matches, bonus};
    for (const id of group.split(' ')) gold.set(id, cut);
  }
  const short = {condition:'1 to 3 numbers', matches:h => h.nums.length <= 3, bonus:8};
  // Give every new family a fitting gold cut. Preserve all existing engravings.
  const familyCuts = {
    Suit:['a repeated suit', h => new Set(h.nums.map(c => c.suit)).size < h.nums.length, 10],
    Pocket:['a number returned from Pocket', h => h.fromPocket, 22],
    Ride:['a Ride or a Long Ride', h => h.ride || h.long, 22],
    Guard:['cover held or spent', h => h.wards?.length || h.saved || h.longGuard, 14],
    Echo:['at least three other charms', (_,g) => g.charms.length >= 4, 7],
    Craft:['a marked card or a special', h => h.nums.some(c => c.enh) || h.specialCount, 14]
  };
  for (const d of window.Orchestra?.defs || []) {
    const family = d.tags[0], cut = familyCuts[family];
    if (cut) {
      const [condition,matches,bonus] = cut;
      gold.set(d.id, {condition,matches,bonus});
    } else {
      gold.set(d.id, gold.get({Rank:'beacon', Grit:'longfuse', Cash:'purse', Growth:'evenkeel'}[family]));
    }
  }
  const cutFor = k => gold.get(k.id) || short;
  const goldWarning = cut => {
    if (cut === short) return 'At 4+ numbers, even on a Ride, ×0.8 odds.';
    if (cut === gold.get('ash')) return 'Until your first bust each table, ×0.8 odds.';
    if (cut === gold.get('purse')) return 'Below $15 after shopping? ×0.8 odds.';
    return 'Miss it and lose 20% of the hand’s odds.';
  };
  const campaign = g => !g.duel && !g.match;
  const inlaid = k => k.inlay === 'silver' || k.inlay === 'gold';

  function score(game, hand, push) {
    if (!campaign(game)) return;
    const k = game.charms.find(inlaid);
    if (!k) return;
    const {matches, bonus} = cutFor(k);
    const value = k.inlay === 'silver' ? 4 : matches(hand, game) ? bonus : 0;
    push({charm:k.id, from:'Gilt', type:value ? 'chips' : 'xodds', val:value || .8});
  }

  // Keep one wild draw. Balance a chip-heavy rack with odds (or vice
  // versa), then favour live pairs without guaranteeing a specific rare.
  const chips = new Set(['tinderbox','oddwick','lowlamps','mothjar','eleventh','echo','kindling']);
  const odds = new Set(['evenkeel','firstlight','beacon','longfuse','brinkman','lastcandle',
    'runofthree','bellows','goldenhour','ascetic','sparkwing','hotstreak','martingale','roulette']);
  function offers(pool) {
    if (!campaign(S)) return;
    const draw = (items, weight = () => 1) => weighted(items, d => RAR_W[d.rar] * weight(d), 1)[0];
    if (window.Orchestra) return window.Orchestra.shelf(pool, S, draw, window.Bonds.preview);
    // The standalone 34-charm balance model retains its original shelves.
    const last = new Set(S.shop.items.map(it => it.def.id));
    const fresh = pool.filter(d => !last.has(d.id));
    const first = draw(fresh);
    const count = group => S.charms.filter(k => group.has(k.id)).length;
    const need = count(chips) + chips.has(first.id) > count(odds) + odds.has(first.id) ? odds : chips;
    const second = draw(fresh.filter(d => d !== first && need.has(d.id))) || draw(fresh.filter(d => d !== first));
    const third = draw(fresh.filter(d => d !== first && d !== second), d => window.Bonds?.preview(d.id) ? 6 : 1);
    return [first, second, third];
  }

  const art = id => `<img alt="" src="${artURL('plate/' + id + '.webp')}">`;
  const pairOf = id => window.Bonds?.preview(id);
  function shelfPair(id) {
    const sale = S.shop?.items.filter(it => !it.sold && it.type === 'charm');
    return sale && window.Bonds?.pairs.find(p =>
      p.ids.includes(id) && p.ids.every(i => sale.some(it => it.def.id === i)));
  }
  const bondText = (pair, id) => `<strong>${pair.name}</strong> with ${CHARM[pair.ids.find(x => x !== id)].name}. ${pair.desc}`;
  function note(k) {
    if (!inlaid(k)) return '';
    const {condition, bonus} = cutFor(k);
    return k.inlay === 'silver' ? '<strong>Silver inlay</strong> · +4 chips every hand.'
      : `<strong>Gold inlay</strong> · +${bonus} chips with ${condition}. Otherwise ×0.8 odds.`;
  }
  function tip(k) {
    if (!S || !campaign(S)) return '';
    const pair = pairOf(k.id) || shelfPair(k.id);
    return (inlaid(k) ? `<u>${note(k)}</u>` : '') + (pair ? `<u>${bondText(pair,k.id)}</u>` : '');
  }
  function mark(k) {
    if (inlaid(k)) Rack.get(k).el.dataset.inlay = k.inlay;
  }

  function quote(price, buyingPurse = false) {
    const left = S.cash - price;
    const next = buyingPurse ? Math.min(10, Math.floor(left / 5)) : interestOn(left);
    return left < 0 ? `Short by $${-left} · You have $${S.cash}` :
      `$${S.cash} → $${left} left &nbsp; · &nbsp; Interest +$${interestOn(S.cash)} → +$${next}`;
  }
  function ready() {
    return S?.screen === 'shop' && campaign(S) && !busy && !pulling && !overlayOpen();
  }

  async function confirmOffer(it) {
    if (!ready() || it.sold) return false;
    const d = it.def, pair = pairOf(d.id);
    if (!pair && !it.mod) return false;
    const full = !canFit(it);
    const projected = {...S, charms:[...S.charms,newCharm(it)]};
    const progress = full || !pair ? '' : Bonds.progress(pair, projected);
    const buttons = [['Back',false]];
    if (!full && S.cash >= d.cost && it.body) buttons.push([`Buy · $${d.cost}`, true, 'primary']);
    // Price tags can be tapped without hovering, especially on touch screens.
    const detail = !pair ? `
      <div class="kicker-line">Modified charm · ${RAR[d.rar]}</div>
      <h2>${d.name}</h2>
      <div class="rf-row">${art(d.id)}</div>
      <p class="rf-effect"><b>${Myths.mods[it.mod].name}</b> · ${Myths.mods[it.mod].desc}</p>
      <p>${d.desc(null)}</p>` : `
      <div class="kicker-line">Charm pair · Active while you hold both</div>
      <h2>${pair.name}</h2>
      <div class="rf-row">${pair.ids.map(id => `<div>${art(id)}<b>${CHARM[id].name}</b>${id === d.id ? 'For sale' : 'On rack'}</div>`).join('<i>+</i>')}</div>
      <p class="rf-effect">${pair.desc}${progress ? `<strong class="rf-progress">${progress}</strong>` : ''}</p>
      <p>${d.name} · ${d.desc(null)}${it.mod?' '+Myths.mods[it.mod].name+' · '+Myths.mods[it.mod].desc:''}</p>`;
    const response = modal(detail+`<p class="rf-quote">${full ? 'Rack full · Sell another charm to make room' : quote(d.cost,d.id === 'purse')}</p>`,
      buttons, 'rf-panel', false);
    if (buttons.length === 1) $('#modalPanel .btn').focus();
    return await response && ready() && S.shop.items.includes(it) && !it.sold && S.cash >= d.cost &&
      canFit(it) && (!pair || !!pairOf(d.id));
  }

  const desk = document.createElement('button');
  desk.id = 'btnEngrave';
  desk.setAttribute('aria-haspopup','dialog');
  desk.className = 'chipbtn';
  desk.hidden = true;
  // It rides beside Sell, over whichever charm you pick up from the rack.
  $('#charmAct').append(desk);
  function refresh() {
    // One inlay per rack, so the offer goes once a charm wears it.
    const worn = S.charms.find(inlaid);
    desk.hidden = !campaign(S) || !S.charms.length || !!worn && worn !== selCharm;
    desk.disabled = pulling;
    desk.textContent = worn ? 'View inlay' : `Engrave for $${PRICE}`;
  }
  desk.onclick = async () => {
    if (!ready() || !S.charms.length) return;
    Sound.click();
    const worn = S.charms.find(inlaid);
    let k = worn || selCharm || S.charms[0], choice;
    const buttons = [['Back',false]];
    if (!worn && S.cash >= PRICE) buttons.push([`Engrave · $${PRICE}`, true, 'rf-apply']);
    const answer = modal(`
      <div class="kicker-line">The Engraver · One inlay per rack</div>
      <h2>${worn ? 'Your inlay' : 'Choose a charm'}</h2>
      <div class="rf-row">${(worn ? [k] : S.charms).map(c =>
        `<button aria-label="${CHARM[c.id].name}" aria-pressed="false">${art(c.id)}</button>`).join('')}</div>
      <div class="rf-owner" aria-live="polite"></div>
      ${worn ? `<p class="rf-effect">${note(k)}</p>` : `
        <div class="rf-cuts">
          <button aria-pressed="false" data-cut="silver"><b>Silver</b>+4 chips every hand.<small>No penalty</small></button>
          <button aria-pressed="false" data-cut="gold"><b>Gold</b><span></span><small></small></button>
        </div>`}
      <p>Keep the original effect. Selling removes the inlay and pays the usual price.</p>
      ${worn ? '' : `<p class="rf-quote">${quote(PRICE)}</p>`}`, buttons, 'rf-panel', false);
    const panel = $('#modalPanel'), submit = panel.querySelector('.rf-apply');
    const tabs = [...panel.querySelectorAll('.rf-row button')], options = panel.querySelectorAll('[data-cut]');
    function select(charm) {
      k = charm;
      const d = CHARM[k.id], pair = pairOf(k.id);
      tabs.forEach((btn,i) => btn.setAttribute('aria-pressed', String(!!worn || S.charms[i] === k)));
      panel.querySelector('.rf-owner').innerHTML = `<b>${d.name}</b> ${d.desc(k)}` +
        (pair ? `<small>${bondText(pair,k.id)}</small>` : '');
      if (worn) return;
      const {condition, bonus} = cutFor(k);
      options[1].querySelector('span').textContent = `+${bonus} chips with ${condition}.`;
      options[1].querySelector('small').textContent = goldWarning(cutFor(k));
      choose(null);
    }
    function choose(cut) {
      choice = cut;
      panel.dataset.alloy = cut || '';
      options.forEach(b => b.setAttribute('aria-pressed',String(b.dataset.cut === cut)));
      if (submit) {
        submit.disabled = !cut;
        submit.classList.toggle('primary',!!cut);
        submit.textContent = cut ? `Strike ${cut} · $${PRICE}` : 'Pick an inlay';
      }
    }
    if (!worn) tabs.forEach((btn,i) => btn.onclick = () => { Sound.click(); select(S.charms[i]); });
    else tabs[0].disabled = true;
    options.forEach(b => b.onclick = () => { Sound.click(); choose(b.dataset.cut); });
    select(k);
    panel.querySelector(worn ? '.btn' : '.rf-row [aria-pressed=true]').focus({preventScroll:true});
    if (!await answer || !choice || !ready() || S.charms.some(inlaid) || !S.charms.includes(k) || S.cash < PRICE) return;
    k.inlay = choice;
    S.cash -= PRICE;
    mark(k);
    selCharm = null;
    layoutRack();
    renderShop();
    Sound.buy();
    fireCharm(k.id, choice === 'silver' ? 'Silver' : 'Gold', 'cash');
  };

  return {score, offers, tip, note, mark, refresh, confirmOffer, shelfPair};
})();

;
'use strict';

// A single turning point, held only for the lifetime of its table. The
// settlement, including the paid receipt, stays on the other side of play.
window.Crossroads = (() => {
  const tables = new WeakMap();
  let session;
  const number = n => n.toLocaleString();
  function table() {
    if (!tables.has(S.round)) tables.set(S.round, {rolls:{}, cursor:{}});
    return tables.get(S.round);
  }
  // Keep game rolls separate from animation noise. Each replay reads the
  // same values from the decision onwards, extending the tape as needed.
  function roll(key) {
    if (S.duel || S.match) return Math.random();
    const {rolls, cursor} = table();
    const list = rolls[key] ||= [];
    const i = cursor[key] || 0;
    cursor[key] = i + 1;
    return list[i] ??= Math.random();
  }
  function mark(action) {
    if (S.duel || S.match) return;
    if (S.rehearsal) {
      session.first ||= action;
      return;
    }
    // Drawing from an empty row is usually a forced move.
    if (!S.hand.nums.length && action === 'Hit') return;
    const t = table();
    t.pending = {
      run:structuredClone(S), action, cursor:{...t.cursor},
      offer:S.hand.film?.at(-1)?.value, index:S.round.history.length
    };
  }
  function record(result) {
    const t = tables.get(S.round);
    if (!t?.pending) return;
    const point = t.pending;
    t.pending = null;
    // Prefer the largest visible bank left behind. When scoring is
    // hidden use only the public result. Break ties toward the last hand.
    point.missed = Math.max(0, (point.offer || 0) - result.points);
    point.weight = point.missed || (result.bust ? .5 : 0);
    if (!t.best || point.weight >= t.best.weight) t.best = point;
  }
  const seal = `<span class="fork-seal" aria-hidden="true">
    <svg viewBox="-60 -60 120 120" fill="none" stroke="currentColor">
      ${Array.from({length:24},(_,i)=>`<ellipse rx="55" ry="33" transform="rotate(${i*7.5})"/>`).join('')}
      <circle r="40" stroke-width="2" fill="#34131b"/><circle r="36" stroke-dasharray="1 3" stroke-width="3"/>
    </svg></span>`;
  const wing = `<svg class="fork-wing" aria-hidden="true" viewBox="0 0 235 64" fill="none" stroke="currentColor">
    <path d="M7 33H231M28 29H220M28 37H220" stroke-width="1.5"/>
    <path d="M1 33L19 27 15 33 19 39ZM221 33L228 26 235 33 228 40Z" fill="currentColor"/>
    <path d="M62 33C135 32 178 2 199 10C220 17 193 35 186 22C183 15 193 11 196 19
      M46 33C118 32 189-8 206 11Q220 25 203 32
      M47 33C128 34 142 62 168 54C190 48 177 30 163 39Q155 47 166 47" stroke-width="2"/>
    <path d="M193 43Q212 38 215 51Q223 59 226 55L221 47Q224 48 234 58Q218 62 211 60L220 56Q206 42 193 43
      M77 28Q108 24 134 12Q115 24 77 28M43 24Q80 29 104 18Q88 21 43 24
      M49 41Q102 41 124 54Q94 44 49 41M116 39Q140 58 160 58Q148 56 116 39" fill="currentColor"/>
    <circle cx="57" cy="20" r="2"/><circle cx="109" cy="16" r="1.5"/><circle cx="133" cy="56" r="1.5"/>
  </svg>`;
  const exit = document.createElement('button');
  exit.id = 'exitReplay';
  exit.hidden = true;
  exit.innerHTML = seal + '<span>Exit replay</span>';
  exit.setAttribute('aria-label','Exit the Devil’s Replay');
  exit.onclick = () => {
    if (!S.rehearsal || busy || scoring || overlayOpen() || Phys.drag || $('#root').inert) return;
    Sound.click(); leave();
  };
  $('#shelf').append(exit);
  function outcome(h) {
    if (h.void) return 'Caught';
    if (h.bust) return 'Bust' + (h.points ? ' +' + number(h.points) : '');
    return number(h.points) + ' banked';
  }
  // Reflect the row at the original decision. No new cards or game rolls.
  function mirror(point) {
    const row = point.run.hand.row;
    if (!row.length) return seal;
    const labels = row.map(c => c.rank ? RANK[c.rank] + ' of ' + c.suit : SPECIAL[c.sp].name);
    const cards = row.map((c,i) => {
      const offset = i - (row.length - 1) / 2;
      const sweep = offset * Math.min(15, 56 / Math.max(1,row.length - 1));
      const face = c.rank ? RANK[c.rank] + '<i class="pip"></i>' : sv(SPECIAL[c.sp].glyph,c);
      return `<span class="s-${c.suit || 'special'}" style="--angle:${sweep}deg">${face}</span>`;
    }).join('');
    return `<span class="fork-mirror" role="img" aria-label="Original hand before ${point.action}, ${labels.join(', ')}">${cards}</span>`;
  }
  function offer() {
    const p = tables.get(S.round)?.best;
    if (!p || S.rehearsal) return '';
    const h = S.round.history[p.index];
    const choice = p.missed ? 'Stand was worth ' + number(p.offer) : 'Play it differently';
    return `<button id="devilsReplay" data-answer="crossroads">
      ${mirror(p)}<span><strong>The Devil’s Replay</strong>
      <span>Hand ${ROMAN[p.index]} · ${p.action} → ${outcome(h)}</span>
      <small>${choice} · Practice only</small></span><i aria-hidden="true">›</i></button>`;
  }
  function clearBoard() {
    busy = true;
    hitHeld = scoring = false;
    for (const bodies of [Row,Rack,Cuff]) {
      for (const body of bodies.values()) body.destroy();
      bodies.clear();
    }
    $('#tip').classList.remove('on');
    $('#toast').classList.remove('on');
  }
  function redraw() {
    const take = $('#take');
    take.dataset.v = S.take;
    take.textContent = number(S.take);
    printDeck(); layoutRack(); layoutSleeve();
  }
  function begin(back) {
    const {best,rolls} = table();
    session = {original:S, id:uid, best, rolls, back};
    $('#root').classList.add('rehearsal');
    exit.hidden = false;
    retry();
  }
  function retry() {
    const {best,rolls,original} = session;
    session.first = null;
    clearBoard();
    S = structuredClone(best.run);
    S.rehearsal = true;
    tables.set(S.round, {cursor:{...best.cursor}, rolls});
    redraw();
    txt('#signatureGoal', 'Hand ' + ROMAN[best.index] + ' · Originally ' + best.action + ' → ' +
      outcome(original.round.history[best.index]) + ' · No rewards');
    Seat.restoreRow();
    Sound.pack();
    $('#btnHit').focus({preventScroll:true});
  }
  function leave() {
    const {original,id,back} = session;
    session = null;
    clearBoard();
    S = original; uid = id;
    exit.hidden = true;
    $('#root').classList.remove('rehearsal');
    $('#root').classList.add('lightsout');
    redraw(); render();
    back();
  }
  function line(run, name, action) {
    const result = run.round.history[session.best.index];
    const margin = run.take - run.target;
    return `<div class="fork-line">
      <strong>${name}</strong><b>${number(run.take)}</b>
      <span>${margin === 0 ? 'Exact target' : number(Math.abs(margin)) + (margin > 0 ? ' over' : ' short')}</span>
      <small>${action} → ${outcome(result)}</small>
    </div>`;
  }
  async function finish() {
    const {original,best,first} = session;
    const change = S.take - original.take;
    const delta = change ? number(Math.abs(change)) + (change > 0 ? ' more' : ' fewer') + (Math.abs(change) === 1 ? ' point' : ' points') : 'Same score';
    const won = S.take >= S.target;
    if (won) Sound.win(); else Sound.stamp();
    const answer = await modal(`
      <div class="fork-head">${wing}${mirror(best)}${wing}</div>
      <div class="fork-cap">The Devil’s Replay · Hand ${ROMAN[best.index]}</div>
      <h2>${won ? 'Table beaten' : 'Out of hands'}</h2>
      <div class="fork-lines">
        ${line(original,'Original',best.action)}
        ${line(S,'Practice',first)}
      </div>
      <div class="fork-change">${delta} · Target ${S.target === original.target ? '' : number(original.target) + ' → '}${number(S.target)}</div>
      ${handHistory()}
      <p>Your original result and rewards stand.</p>`,
      [['Try another line','retry','primary'],['Back to result','exit','']], 'fork-panel', 'exit');
    if (answer === 'retry') retry();
    else leave();
  }
  return {roll,mark,record,offer,begin,finish,leave};
})();

;
'use strict';

// One distinct value short of a Charlie. All the suspense belongs to the
// hand, not the shoe. Nothing here asks what card is about to come out.
window.Seventh = (() => {
  const root = $('#root'), lamp = document.createElement('div');
  lamp.id = 'lastLamp';
  $('#cam').append(lamp);
  const legend = document.createElement('div');
  legend.id = 'lastPrint';
  legend.setAttribute('role','status');
  const wing = `<svg aria-hidden="true" viewBox="0 0 200 30" fill="currentColor">
    <path d="M0 15L118 13 157 15 118 17Z M175 1Q176 14 192 15Q176 16 175 29Q173 16 158 15Q173 14 175 1Z"/>
    <path fill="none" stroke="currentColor" stroke-width="1.5"
      d="M42 11C116 11 140-4 150 5S133 13 137 7Q139 4 142 7M42 19C116 19 140 34 150 25S133 17 137 23Q139 26 142 23"/>
  </svg>`;
  legend.innerHTML = wing + '<span></span>' + wing;
  $('#playArea').append(legend);
  const title = legend.querySelector('span'), hit = $('#btnHit small').firstChild;
  const original = hit.nodeValue;
  const decision = $('#playArea .deal-note');
  let hand, card, grip, bonus, nextBeat = 0, space = false;
  const ready = () => !!hand && hand === S?.hand && S.screen === 'play';
  function leave() {
    if (!hand) return;
    hand = card = grip = null;
    space = false;
    Sound.hush(false);
    delete root.dataset.seventh;
    title.textContent = '';
    hit.nodeValue = original;
    if (decision.textContent === bonus) decision.textContent = '';
    bonus = null;
  }

  function refresh(oneShort) {
    if (S.screen !== 'play' || !oneShort || scoring) return leave();
    // A Ride that just drew the sixth value is already banking.
    if (S.hand.riding && !ready()) return;
    if (!ready()) {
      hand = S.hand;
      root.dataset.seventh = 'ready';
      Sound.hush(true);
      Eye.mood('shock', 1400);
      nextBeat = performance.now() + 480;
    }
    if (!card) {
      title.textContent = 'One new value for a Charlie';
      hit.nodeValue = 'Hold to peel';
      if (!busy && !decision.classList.contains('good')) {
        bonus = scoreHidden() ? '' : '+15 chips and ×' + (C('sevensong') ? 4 : 2) + ' odds';
        decision.textContent = bonus;
      }
    }
  }

  // Use the table clock. No pending beats can escape into the next hand
  // or replay themselves when a sleeping tab comes to the foreground.
  Phys.on(() => {
    if (!hand || root.dataset.seventh === 'still') return;
    if (!ready()) return leave();
    const now = performance.now();
    if (now < nextBeat || root.inert || overlayOpen() || $('dialog[open]')) return;
    Sound.pulse(card ? 1 + card.peel * .55 : .83);
    nextBeat = now + (card ? 780 - card.peel * 230 : 1050);
    if (!REDUCED) $('#gSub').animate(
      [{filter:'brightness(1)'},{filter:'brightness(1.24)',offset:.13},
       {filter:'brightness(1)',offset:.36},{filter:'brightness(1.14)',offset:.54},{filter:'brightness(1)'}],
      {duration:470});
  });

  // A press on Hit can turn into a drag, or the player can catch the
  // actual dealt card as it lifts. Only the initiating finger owns it.
  addEventListener('keydown', e => {
    if (e.code === 'Space' && !e.repeat && !busy && ready() && !overlayOpen()) space = true;
  },true);
  addEventListener('keyup', e => { if (e.code === 'Space') space = false; });
  addEventListener('pointerdown', e => {
    if (!ready() || grip || !e.isPrimary || e.button || root.inert || overlayOpen()) return;
    if (!busy && e.target.closest('#btnHit')) {
      grip = {id:e.pointerId,x:e.clientX,y:e.clientY,start:0};
    } else if (card && !e.target.closest('button')) {
      const r = card.artEl.getBoundingClientRect();
      if (e.clientX < r.left - 9 || e.clientX > r.right + 9 ||
          e.clientY < r.top - 9 || e.clientY > r.bottom + 9) return;
      grip = {id:e.pointerId,x:e.clientX,y:e.clientY,start:card.peel};
      e.preventDefault();
      e.stopPropagation();
    }
  },true);
  addEventListener('pointermove', e => {
    if (grip?.id !== e.pointerId) return;
    const distance = (grip.y - e.clientY + (grip.x - e.clientX) * .55) / V.s;
    if (grip.amount != null || distance > 16) {
      grip.amount = clamp(grip.start + distance / 172, 0, 1);
      grip.moved = true;
    }
  });
  function release(e) {
    if (e.pointerId == null) space = false;
    if (e.pointerId == null || grip?.id === e.pointerId) grip = null;
  }
  for (const type of ['pointerup','pointercancel','blur','resize']) addEventListener(type,release);
  document.addEventListener('visibilitychange', release);

  async function peel(b, held) {
    if ((quickDeal || REDUCED) && !grip && !held) return false;
    card = b;
    root.dataset.seventh = 'peel';
    const row = posC('#rowAnchor');
    b.hoverable = false;
    b.el.classList.add('last-card');
    b.z = 900;
    if (!REDUCED) {
      b.liftT = .88;
      const upright = V.W === 880;
      if (upright) {
        // Tuck the fan in toward its first corner. Even on short phones
        // all the old indices should remain visible past the raised back.
        for (const face of Row.values()) {
          if (face !== b && !face.parked) face.tx = lerp(face.tx, row.x + CW / 2, .095);
        }
      }
      const scale = upright ? Math.min(1.68, 1.5 + V.extra / 1000) : 1.39;
      b.to(row.cx + row.w * (upright ? .38 : .42), row.cy + 25, -5, scale);
      Cam.zoom(upright ? 1.028 : 1.045, row.cx, 245);
    }
    Eye.look(b.tx, b.ty, 2200);
    const start = performance.now();
    let last = start, bending = false, manual = held;
    let revealed = 0, idle = 0;
    nextBeat = Math.min(nextBeat, start + 165);
    while (ready() && b.alive) {
      const now = performance.now();
      const dt = Math.min(.25,(now - last) / 1000);
      last = now;
      const pressing = !!grip || held && (space || hitHeld);
      manual ||= pressing;
      // Let the printed corner spend at least one beat in view even if
      // the device dropped frames during the lift.
      // A lost release mustn't strand the hand. Active dragging resets
      // this fallback, even on a slow renderer.
      idle = grip?.moved ? 0 : idle + dt;
      if (grip) grip.moved = false;
      if (manual ? !pressing || idle > 8 : revealed && now - revealed >= 225) break;
      const caption = grip ? 'Slide up · Release to turn' :
        held ? 'Release to turn' : 'Hold the card to peel';
      if (title.textContent !== caption) title.textContent = caption;
      const target = grip?.amount ?? Math.min(1, b.peel + dt * (pressing ? .66 : .98));
      b.peel = REDUCED ? 1 : b.peel + clamp(target - b.peel, -dt * 4, dt * 4);
      if (b.peel >= .98 && !revealed) revealed = now;
      if (b.peel > .34 && !bending) { Sound.creak(); bending = true; }
      if (!REDUCED) b.trem = .28 + .64 * b.peel;
      await nextFrame();
    }
    grip = card = null;
    b.trem = 0; b.liftT = .12; b.hoverable = true;
    b.el.classList.remove('last-card');
    layoutRow();
    return true;
  }

  function bust(h) {
    if (new Set(h.nums.map(c => c.rank)).size !== charlieNeed() - 1) return;
    hand = h;
    root.dataset.seventh = 'still';
    Sound.hush(true,true);
  }
  function gold() {
    if (quickDeal || REDUCED) return;
    const eye = posC('.eyeball');
    FX.rays(eye.cx,eye.cy,{color:'#ffcf55',life:1.7,len:430,n:28});
    FX.burst(eye.cx,eye.cy,{n:32,speed:560,colors:['#ffe29e','#fff8dc','#ffbf32']});
  }
  return {refresh, ready, peel, leave, bust, gold};
})();

;
'use strict';

// The crossing only belongs to the title's first Deal me in. Seat owns
// replacements, saved runs and every real deal, including after a skip.
(() => {
  const flag = 'sevens.maiden';
  let crossed = false;

  function returning() {
    if (crossed || !$('#btnResume').hidden) return true;
    try {
      return localStorage.getItem(flag) === '1' || !!localStorage.getItem('sevens.best')
        || !!localStorage.getItem('sevens.ledger.v1');
    } catch { return false; }
  }

  function remember() {
    crossed = true;
    try { localStorage.setItem(flag, '1'); } catch {}
  }

  $('#btnBegin').onclick = () => {
    if (S.screen !== 'title' || overlayOpen() || $('dialog[open]')) return;
    if (returning()) return Seat.fresh();
    crossing();
  };

  function crossing() {
    const [four, nine, flame] = Practice.shoe(0);
    const [six, three, house] = Practice.shoe(1);
    const first = [four, flame], last = [nine, six, three];
    const fare = 70, bank = Practice.payout(first).total;
    const win = Practice.payout([...last, house], true);
    // Each fork can be replayed without advancing either shoe. A real bust
    // cannot be undone, so both retries explicitly belong to practice.
    const scenes = {
      board: {
        cards:[], title:'All aboard',
        line:'“Two hands to pay your fare. Bank 70 points and I’ll get you a seat upstairs.”',
        moves:{hit:'four'}
      },
      four: {
        cards:[four], title:'Four on the felt',
        line:'Hit draws a card. Add its number to your four. Draw another four and you bust.',
        moves:{hit:'risk'}
      },
      risk: {
        cards:[four, nine], title:'A flash of red',
        line:'The dealer tips the next card. Another nine! Pocket your nine for the next hand or risk the pair.',
        moves:{pocket:'saved', hit:'bust'}
      },
      bust: {
        cards:[four, nine, flame], title:'Two nines. Bust!',
        line:'Same number, different suits. You lose the whole hand. This is practice, so try that draw again.',
        moves:{retry:'risk'}
      },
      saved: {
        cards:[four], held:true, title:'Nine in your pocket',
        line:'Once per table, save your last number. It’s out of this hand, so the next nine is safe.',
        moves:{hit:'safe'}
      },
      safe: {
        cards:first, held:true, title:'Thirteen to keep',
        line:'A four or a nine would bust you now. Stand to bank these points and start your next hand.',
        moves:{stand:'back'}
      },
      back: {
        cards:[nine], second:true, title:'Your nine is back',
        line:'Thirteen banked. Your pocket card starts hand two. Collect three different numbers to unlock Ride.',
        moves:{hit:'six'}
      },
      six: {
        cards:[nine, six], second:true, title:'One more number',
        line:'Nine and six make fifteen. You still need 57 points. Keep going for the double.',
        moves:{hit:'ride'}
      },
      ride: {
        cards:last, second:true, title:'Let it ride?',
        line:'Stand for 18 or Ride. Ride draws one last card and stands for double. A pair still busts.',
        moves:{ride:'invite', stand:'short'}
      },
      short: {
        cards:last, second:true, title:'Short of the fare',
        line:'You kept 18, but 31 won’t pay for the crossing. Try the last decision again in practice.',
        moves:{retry:'ride'}
      },
      invite: {
        cards:[...last, house], second:true, title:'The Copper Room',
        line:'“An eleven! Your Ride paid 58. That’s 71 in the bank. The seat by the window is yours.”',
        moves:{enter:'ashore'}
      }
    };
    const labels = {
      hit:'Hit', pocket:'Pocket 9', retry:'Try again', stand:'Stand',
      ride:'Ride ×2', enter:'Accept invitation'
    };
    const root = $('#root'), inert = root.inert;
    const boat = document.createElement('dialog');
    boat.id = 'maiden';
    boat.setAttribute('aria-labelledby', 'maidenTitle');
    boat.setAttribute('aria-describedby', 'maidenLine');
    boat.innerHTML = `
      <div class="ma-river" aria-hidden="true"></div>
      <div class="ma-rail" aria-hidden="true"></div>
      <section class="ma-stage">
        <header>
          <div class="ma-kicker">House of Sevens</div>
          <h2 id="maidenTitle">The Night Boat</h2>
        </header>
        <div class="ma-cards"></div>
        <div class="ma-points"></div>
        <article class="ma-ticket">
          <div class="ma-caption"></div>
          <h3></h3>
          <p id="maidenLine"></p>
          <div class="ma-moves"></div>
        </article>
      </section>
      <button class="ma-skip" data-move="skip">Skip lesson <span aria-hidden="true">»</span></button>
      <div class="pr-sr" role="status" aria-atomic="true"></div>`;
    const find = selector => boat.querySelector(selector);
    const actions = find('.ma-moves');
    let scene;

    const card = (c, angle, fresh) => `<div data-card="${c.id}" class="ma-card${fresh ? ' ma-turn' : ''}"
      style="--angle:${angle}deg">${faceHTML(c)}</div>`;

    function render(name, move) {
      const previous = new Map();
      if (!REDUCED) {
        for (const el of boat.querySelectorAll('[data-card]')) {
          previous.set(el.dataset.card, el.getBoundingClientRect());
        }
      }
      scene = scenes[name];
      const {cards, second, held, title, line, moves} = scene;
      const invited = name === 'invite', busted = name === 'bust', short = name === 'short';
      const score = invited ? win : Practice.payout(cards);
      const paid = (second ? bank : 0) + (invited || short ? score.total : 0);
      const names = cards.map(c => c.rank + ' of ' + SUIT_NAME[c.suit]).join(', ') || 'Deck face down';
      const extra = held ? 'In pocket' : name === 'risk' ? 'Up next' : '';
      const hand = invited ? 'Private invitation' : 'Practice · Hand ' + (second ? 2 : 1) + ' of 2';
      const sum = invited ? `${score.chips} × ${score.odds} = ${score.total}`
        : busted ? 'Bust · 0' : cards.length ? `${score.total} points` : 'Draw a card';
      boat.dataset.scene = name;
      find('.ma-skip').hidden = invited;
      find('.ma-cards').innerHTML = `
        ${cards.length ? cards.map((c,i) => card(c, (i-(cards.length-1)/2)*6 - 2,
          i === cards.length-1 && ['hit','stand','ride'].includes(move))).join('')
          : '<label class="ma-card ma-pack" for="maidenHit"></label>'}
        ${extra ? `<div class="ma-spare">${card(held ? nine : flame, 6, false)}<span>${extra}</span></div>` : ''}
        ${busted ? '<strong class="ma-bust">Bust</strong>' : ''}`;
      find('.ma-cards').setAttribute('role', 'img');
      find('.ma-cards').setAttribute('aria-label', names + (extra ? ', ' + extra + ' 9 of ' + (held ? 'Keys' : 'Flames') : ''));
      find('.ma-points').innerHTML = `<span>${sum}</span><span>Bank <b>${paid}</b> / ${fare}</span>`;
      find('.ma-caption').textContent = hand;
      find('h3').textContent = title;
      find('p').textContent = line;
      actions.innerHTML = Object.keys(moves).map(m =>
        `<button data-move="${m}">${labels[m]}</button>`).join('');
      if (!cards.length) actions.firstElementChild.id = 'maidenHit';
      actions.firstElementChild.focus({preventScroll:true});
      find('.pr-sr').textContent = `${hand}. ${names}. ${sum}. Banked ${paid} of ${fare}. ${title}. ${line}`;
      // Follow the same card into the pocket and back onto the felt.
      for (const el of boat.querySelectorAll('[data-card]')) {
        const before = previous.get(el.dataset.card);
        if (!before) continue;
        el.classList.remove('ma-turn');
        const after = el.getBoundingClientRect();
        const x = before.x - after.x + (before.width - after.width)/2;
        const y = before.y - after.y + (before.height - after.height)/2;
        el.animate([{translate:x + 'px ' + y + 'px', scale:String(before.width / after.width)},
          {translate:'0px 0px', scale:'1'}], {duration:310, easing:'cubic-bezier(.18,.86,.19,1)'});
      }
      if (invited) remember();
    }

    function finish() {
      remember();
      root.inert = inert;
      boat.close();
      boat.remove();
      Seat.fresh();
    }

    boat.addEventListener('cancel', e => { e.preventDefault(); finish(); });
    boat.addEventListener('animationend', e => {
      if (e.animationName === 'ma-deal') Sound.land(.65);
      if (e.animationName === 'ma-stamp') Sound.stamp();
    });
    boat.onkeydown = e => {
      e.stopPropagation();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Tab') {
        const buttons = [...boat.querySelectorAll('button:not([hidden])')];
        const index = buttons.indexOf(document.activeElement);
        buttons[(index + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
        e.preventDefault();
        return;
      }
      if (e.repeat) { e.preventDefault(); return; }
      const move = {KeyB:'pocket', KeyR:'ride', KeyS:'stand'}[e.code];
      if (move && scene.moves[move]) {
        e.preventDefault();
        find(`[data-move="${move}"]`).click();
      }
    };
    boat.onclick = e => {
      const move = e.target.closest('button')?.dataset.move;
      if (!move) return;
      if (move === 'skip' || move === 'enter') return finish();
      const next = scene.moves[move];
      if (next === 'bust' || next === 'short') Sound.deny();
      else if (move === 'ride') Sound.ride();
      else if (move === 'pocket') Sound.pocket();
      else if (move === 'stand') Sound.stamp();
      else if (move === 'hit') Sound.flip(false);
      else Sound.slide();
      render(next, move);
    };
    document.body.appendChild(boat);
    root.inert = true;
    Sound.start();
    Sound.slide();
    render('board');
    boat.showModal();
  }
})();

;
'use strict';
/* The horizon is a 1600 × 280 painting. Keep lighting and hanging props in
   its coordinates so a tall viewport can crop the wings without moving them. */
window.Rooms = (() => {
  const palettes = [
    // panorama, felt, overhead light, trim
    ['copper',   '#0c4537', '#28745a', '#e2a361'],
    ['belle',    '#08424d', '#227b81', '#f3c271'],
    ['velvet',   '#561328', '#942942', '#f4b383'],
    ['sapphire', '#122e5b', '#275c96', '#cee4f3'],
    ['gilded',   '#3e1a47', '#773673', '#ffda77'],
    ['salon',    '#21191e', '#58313b', '#efb674'],
    ['after',    '#241a25', '#54333c', '#a6caca']
  ];

  const root = document.getElementById('root');

  function layer(parent, name) {
    const div = document.createElement('div');
    div.className = name;
    div.setAttribute('aria-hidden', 'true');
    parent.append(div);
    return div;
  }

  function set(venue, bossId) {
    const [room, felt, glow, trim] = palettes[Math.min(venue, 6)] || palettes[0];
    const fog = bossId === 'fog';
    const sameScene = root.dataset.scene === room && root.hasAttribute('data-room-fog') === fog;
    root.toggleAttribute('data-room-fog', fog);
    if (sameScene) return;
    root.dataset.scene = room;
    root.style.setProperty('--room-felt', felt);
    root.style.setProperty('--room-glow', glow);
    root.style.setProperty('--room-trim', trim);

    let scene = document.getElementById('room');
    if (!scene) {
      scene = layer(document.getElementById('cam'), 'room-stage');
      scene.id = 'room';
      scene.parentNode.prepend(scene); // behind the shelf and the table
      const field = document.getElementById('field');
      layer(field, 'room-glints');
      field.after(layer(field, 'room-wash'));
    }
    scene.replaceChildren();
    const wall = layer(scene, 'room-horizon');
    const art = new Image();
    art.alt = '';
    art.decoding = 'async';
    art.src = assetURL(`art/board/room-${room}.webp`);
    wall.append(art);
    for (const side of ['left', 'right']) {
      layer(wall, 'room-light ' + side);
      if (room === 'belle') layer(wall, 'room-chandelier ' + side);
      if (room === 'after') layer(wall, 'room-ghost ' + side);
    }
    if (room === 'copper' || room === 'velvet' || room === 'after' || fog) {
      layer(wall, 'room-smoke');
    }
    if (room === 'belle') layer(wall, 'room-ripples');
  }

  /* A paused animation still keeps a layer of its own, and splits everything
     painted over it into more. While cards move, print the room in the exact
     pose it has reached. Each loop then resumes from the same moment. */
  let held = null;
  function hold(on) {
    if (on === !!held) return;
    if (!on) {
      const poses = held;
      held = null;
      for (const p of poses) {
        p.el.classList.remove('held');
        p.el.style.removeProperty('--pose-opacity');
        p.el.style.removeProperty('--pose-transform');
      }
      for (const p of poses) {
        const next = loops().find(q => q.el === p.el);
        if (next && p.time != null) next.animation.currentTime = p.time;
      }
      return;
    }
    held = loops().map(({el, pseudo, animation}) => {
      const now = getComputedStyle(el, pseudo);
      return {el, time:animation.currentTime, opacity:now.opacity, transform:now.transform};
    });
    for (const p of held) {
      p.el.style.setProperty('--pose-opacity', p.opacity);
      p.el.style.setProperty('--pose-transform', p.transform);
      p.el.classList.add('held');
    }
  }
  function loops() {
    return ['#room .room-horizon', '#table .room-wash'].flatMap(q => {
      const el = document.querySelector(q);
      return el ? el.getAnimations({subtree:true}) : [];
    }).filter(a => a.effect.getTiming().iterations === Infinity)
      .map(animation => ({animation, el:animation.effect.target, pseudo:animation.effect.pseudoElement}));
  }

  return { set, hold };
})();

;
// One character runs this place: the House's Eye. It deals, it sells, it takes
// your bet, and at a boss table it turns up in a different temper. This file
// holds the drawing (live over the table, still on tickets and letters) and the
// way the live Eye follows play.
'use strict';
window.HouseEye = (() => {
  const ink='#1b1117', brass='#e8ab4e', ivory='#ffedbc', ruby='#a3242c';
  const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const path=(d,f='none',s=ink,w=4)=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
  const dot=(x,y,r,f,s=ink,w=4)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
  const group=(c,b)=>`<g class="${c}">${b}</g>`;
  const at=(t,b)=>`<g transform="${t}">${b}</g>`;
  const root=$('#root'), ball=$('.eyeball');
  const motion=matchMedia('(prefers-reduced-motion:reduce)');
  const reduced=()=>REDUCED || motion.matches;

  // Every pupil is cut inside a circle of radius 30, so the same tell works
  // on the big Eye and on a stamp-sized one.
  const dark=d=>path(d,ink,'none');
  const pupils={
    round:dot(0,0,28,ink,'none'),
    heart:dark('M0 31C-46 2-35-28-16-27C-7-27-1-20 0-13C1-20 7-27 16-27C35-28 46 2 0 31Z'),
    clock:dot(0,0,31,ink,'none')+repeat(12,i=>at(`rotate(${i*30})`,path('M0-29V-24','none',brass,3)))
      +path('M0 0L13 9','none',ivory,5)+group('watch-second',path('M0 5V-21','none',ivory,4))+dot(0,0,4,ivory,'none'),
    twin:dot(-17,0,18,ink,'none')+dot(17,0,18,ink,'none'),
    keyhole:dark('M0-33A17 17 0 0 1 10-3L18 32H-18L-10-3A17 17 0 0 1 0-33Z'),
    slit:dark('M0-54Q15 0 0 54Q-15 0 0-54Z'),
    anchor:path('M0-17V29M-12-9H12M-27 9Q-23 30 0 31Q23 30 27 9','none',ink,8)+dot(0,-26,7,'none',ink,6)
      +dark('M-35 13L-27-1L-17 14ZM35 13L27-1L17 14Z'),
    smoke:path('M4 2A6 6 0 1 0-6 7C5 18 22 6 17-8C11-26-16-26-24-6C-32 18-10 35 12 31','none',ink,9),
    coin:`<path fill-rule="evenodd" fill="${ink}" d="M0-32A32 32 0 1 1 0 32A32 32 0 1 1 0-32ZM-12-12V12H12V-12Z"/>`,
    drop:dark('M0-36Q25-1 25 9A25 24 0 0 1-25 9Q-25-1 0-36Z'),
    bolt:dark('M12-39L-23 7H-4L-12 39L23-9H4Z'),
    frost:repeat(6,i=>at(`rotate(${i*60})`,path('M0 0V-32M-9-29L0-20L9-29','none',ink,6))),
    crown:dark('M-29 24L-35-17L-15 0L0-32L15 0L35-17L29 24Z')+path('M-24 15H24','none',brass,4),
    gem:dark('M0-40Q4-6 29 0Q4 6 0 40Q-4 6-29 0Q-4-6 0-40Z'),
    wheel:dot(0,0,31,ink,'none')+group('eye-wheel',repeat(4,i=>at(`rotate(${i*90})`,path('M0 0L0-26A26 26 0 0 1 18-18Z',ivory,'none')))+dot(0,0,6,brass,'none')),
    cat:dark('M0-46Q30 0 0 46Q-30 0 0-46Z'),
    gavel:at('rotate(-38)',dark('M-22-29H22V-5H-22Z')+dark('M-5-4H5V37H-5Z')+path('M-13-28V-6M13-28V-6','none',brass,3)),
    wave:path('M-34-8Q-28 17-17 17T0-6Q7 17 17 17T34-8','none',ink,14),
    key:dot(0,-19,11,'none',ink,8)+path('M0-7V32M2 28H15M2 15H12','none',ink,8),
    star:dark('M0-42Q5-7 33 0Q5 7 0 42Q-5 7-33 0Q-5-7 0-42Z'),
    seven:dark('M-25-32H26V-15Q7 4 5 33H-14Q-12 6 6-14H-11L-15-5H-25Z'),
    clover:repeat(4,i=>at(`rotate(${i*90+45})`,dark('M0 1C-21-10-20-36-7-35Q-1-34 0-28Q1-34 7-35C20-36 21-10 0 1Z'))),
    loop:path('M0 0C-12-22-36-20-36 0S-12 22 0 0S36-20 36 0S12 22 0 0Z','none',ink,10),
    ghost:`<path fill-rule="evenodd" fill="${ink}" d="M-24 33V-9A24 25 0 0 1 24-9V33L12 23L0 33L-12 23ZM-13-9A6 7 0 1 0-1-9A6 7 0 1 0-13-9ZM1-9A6 7 0 1 0 13-9A6 7 0 1 0 1-9Z"/>`,
    feather:dark('M-20 35C-27 1-5-31 28-37C31-6 12 20-11 23Z')+path('M-20 36L13-19','none',brass,4),
    stone:dark('M-24 33V-8A24 25 0 0 1 24-8V33Z')+path('M0-19V11M-10-9H10','none',brass,5)
  };

  // iris, opening, pupil, speed of the gaze, enamel behind the lids
  const tempers={
    house:['#2f6fa8',.93,'round',1,ruby],
    widow:['#f0508a',.72,'heart',.76,'#5b1838'], clock:['#2ec7ae',.94,'clock',1.55,'#0d4447'],
    baron:['#c08bef',.8,'twin',1,'#3b2167'], vault:['#e39a35',.86,'keyhole',.75,'#4a2a14'],
    devil:['#ff5a24',1,'slit',1.22,'#560c10'], ferry:['#48d9ab',.95,'anchor',.64,'#0b4340'],
    fog:['#a585d6',.72,'smoke',.85,'#3c3353'], toll:['#efb032',.94,'coin',1.2,'#6b2c12'],
    miser:['#cf6b2a',.84,'drop',.9,'#3a2418'], gale:['#33c4f2',1,'bolt',1.9,'#0f3a68'],
    moth:['#b7ecf4',.96,'frost',.66,'#1d4f72'], dark:['#ec3a34',.86,'crown',.82,'#23131b'],
    dealer:['#ffc65e',.92,'gem',1.21,'#5c1220'],
    carousel:['#f0573f',.96,'wheel',1.3,'#1b4c5a'], copycat:['#b6dc4a',.96,'cat',1.4,'#3f2463'],
    auctioneer:['#e8a13a',.88,'gavel',1,'#5a2012'], undertow:['#3cbfc0',.85,'wave',.7,'#0d3549'],
    locksmith:['#d8a052',.86,'key',.9,'#38261a'], oracle:['#a795ff',.92,'star',.8,'#231f56'],
    proprietor:['#f7d98f',.9,'seven',.75,'#160f15']
  };

  // What a lounge service leaves on your cards. Shave the Deck shuts the Eye.
  const metals={
    silver:['#dfe9f5',.92,'gem',1,'#33445f'], gold:['#ffc93f',.92,'coin',1,'#6d3410'],
    lucky:['#58c96c',.94,'clover',1,'#123f2b'], wild:['#c77bff',.96,'star',1,'#35175c'],
    snuff:['#e6dcc4',.1,'slit',1,'#2a1a1c']
  };

  // Shared inks. A sheet of its own keeps them alive while the table is away.
  document.body.insertAdjacentHTML('afterbegin',`<svg class="eye-inks" width="0" height="0" aria-hidden="true"><defs>
    <linearGradient id="sunGold" x2=".7" y2="1">
      <stop stop-color="#ffeda1"/><stop offset=".38" stop-color="#e39a32"/>
      <stop offset=".56" stop-color="#ffdb75"/><stop offset="1" stop-color="#a3471c"/>
    </linearGradient>
    <radialGradient id="vitreous"><stop stop-color="#fffde7"/><stop offset=".75" stop-color="#ffedba"/><stop offset="1" stop-color="#db9864"/></radialGradient>
    <clipPath id="almond"><path d="M-118 0Q0-122 118 0Q0 122-118 0Z"/></clipPath>
  </defs></svg>`);
  const lids=h=>{
    const y=Math.round(122*h);
    return [`M-120 0Q0 ${-y} 120 0V-80H-120Z`,`M-120 0Q0 ${y} 120 0V80H-120Z`];
  };
  const rays=repeat(24,i=>at(`rotate(${i*15})`,path('M-14-94L0-'+(i%2?127:152)+'L14-94Z','url(#sunGold)',ink,5)
    +path('M0-97L0-'+(i%2?122:145)+'L9-96Z','#96501f','none')));
  const cracks=repeat(7,i=>at(`rotate(${i*360/7})`,path('M0-52L-15-78L-6-87L-20-127L-12-91L5-85L-5-77Z','#fff6bb','#47221d',2)));
  function draw(id,live=false) {
    const [iris,open,pupil,,well]=tempers[id] || metals[id] || tempers.house;
    const name=s=>live?` id="${s}"`:'';
    const [top,bottom]=lids(open);
    return `${group('sun-rays',rays)+dot(0,0,108,'url(#sunGold)',ink,6)+dot(0,0,98,'#351817')}
      <circle class="sun-well" r="86" fill="${well}" stroke="${brass}" stroke-width="3"/>
      ${live?`<circle class="sun-meter" r="92" fill="none" stroke="#ffda72" stroke-width="8" pathLength="1" transform="rotate(-90)"/>
        ${group('sun-runes',repeat(18,i=>at(`rotate(${i*20})`,path('M-6-66L0-79L6-66L0-60Z',ivory,ink,2))))}`:''}
      ${path('M-130 0Q0-146 130 0Q0 146-130 0Z','url(#sunGold)',ink,5)}
      <g clip-path="url(#almond)">
        <rect x="-122" y="-70" width="244" height="140" fill="url(#vitreous)"/>
        <g${name('iris')}>
          <circle class="ir" r="60" fill="${iris}" stroke="#1c1221" stroke-width="6"/>
          ${repeat(28,i=>at(`rotate(${i*360/28})`,path('M-1-32L1-54L4-46Z',i%2?'#fffdaf88':'#1c122155','none')))}
          <g${name('pupil')} class="eye-pupil">${pupils[pupil]}</g>
          ${dot(-29,-29,9,'white','none')+dot(26,27,4,ivory,'none')}
        </g>
        <path${name('lidT')} class="eye-lid" d="${top}" fill="url(#sunGold)" stroke="#28141a" stroke-width="7"/>
        <path${name('lidB')} class="eye-lid under" d="${bottom}" fill="url(#sunGold)" stroke="#28141a" stroke-width="7"/>
      </g>
      ${path('M-118 0Q0-122 118 0Q0 122-118 0Z','none',ink,5)+(live?group('sun-cracks',cracks):'')}`;
  }
  // The still, for tickets, letters and the Register.
  // A pupil on its own, sized like a coat button: boss notes, charm finishes, pairs.
  const mark=(pupil,tint)=>`<svg class="eye-mark" viewBox="-66 -66 132 132" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${
    dot(0,0,60,'url(#sunGold)',ink,6)+dot(0,0,49,tint,ink,4)+pupils[pupil]+dot(-25,-27,7,'white','none')}</svg>`;
  const badge=id=>mark((tempers[id] || tempers.house)[2],(tempers[id] || tempers.house)[0]);
  const figure=id=>`<svg class="house-eye eye-${id}" viewBox="-160 -160 320 320" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${draw(id)}</svg>`;

  ball.innerHTML=`<svg viewBox="-160 -160 320 320" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${draw('house',true)}</svg>`;
  const iris=$('#iris'), pupil=$('#pupil'), top=$('#lidT'), bottom=$('#lidB'), well=ball.querySelector('.sun-well');
  let rest=.93, aspect=1, speed=1, centre, gaze, mood, moodEnd, risk=0, gx=0, gy=0, open=.92, size=1;
  let blink=3, flare=0, split=false;
  const hit=$('#btnHit'), ride=$('#btnRide');
  const poised=button=>!button.disabled && button.matches(':hover,:focus-visible');
  function look(x,y,ms=900) {
    // The impact camera sends a second cue on the same frame. Keep the
    // physical target whilst it settles into its place in the row.
    if(gaze?.body && gaze.body.x===x && gaze.body.y===y && performance.now()<gaze.end) return;
    gaze={x,y,end:performance.now()+ms};
  }
  function track(body,ms) {
    gaze={body,end:performance.now()+ms};
  }
  Eye={
    risk(v){ risk=clamp(v,0,1); },
    look,
    mood(m,ms=1600){ mood=m; moodEnd=performance.now()+ms; }
  };
  addEventListener('resize',()=>{ centre=null; });
  function reactEye(dt,t,real) {
    const screen=S?.screen;
    if(screen!=='play' && screen!=='shop') return;
    const now=performance.now();
    if(now>moodEnd) mood=null;
    if(gaze && now>gaze.end) gaze=null;
    if(split && now>flare) {
      ball.classList.remove('split-sun');
      split=false;
    }
    const still=reduced();
    centre ||= stageRect(ball);
    const target=gaze?.body || gaze || (Mouse.x>-999?Mouse:null);
    const dx=target?target.x-centre.x-centre.w/2:0, dy=target?target.y-centre.y-centre.h/2:0;
    const turn=still?1:Math.min(1,real*15*speed);
    gx+=(Math.tanh(dx/(V.W*.22))*54-gx)*turn;
    gy+=(Math.tanh(dy/390)*17-gy)*turn;
    // Never inspect cards here. render() supplies a public reading that stays
    // fixed through a face-down draw and honours wards and known peeks.
    const playing=screen==='play';
    const riding=playing && (S.hand?.riding || poised(ride));
    const suspicion=playing?clamp(risk*(poised(hit)?2.35:1.85)+(riding ? .38 : 0),0,1):0;
    blink-=real;
    if(blink<-.12) blink=3.7+.9*Math.sin(t);
    let want=rest*(1-.63*suspicion);
    if(split) want=1;
    else if(mood==='shut') want=0;
    else if(mood==='smug') want=.29;
    else if(mood==='shock' && !riding) want=1;
    else if(!still && blink<0) want=0;
    open+=(want-open)*(still?1:Math.min(1,real*(want===0?40:12)));
    size+=((split?.5:mood==='smug'?1.25:mood==='shock'?.68:1-suspicion*.3)-size)*turn;
    attr(iris,'transform',`translate(${gx.toFixed(1)} ${gy.toFixed(1)})`);
    attr(pupil,'transform',`scale(${(size*aspect).toFixed(2)} ${size.toFixed(2)})`);
    const [a,b]=lids(open);
    attr(top,'d',a);
    attr(bottom,'d',b);
  }
  Phys.on(reactEye);

  // Transforms inside an SVG run on the main thread. Left to the browser, the
  // sun rays restyle, lay out and repaint the drawing on every refresh. Hold the
  // loops and step them together at an inked cadence. One-shot gestures keep
  // running at full rate.
  const loops=new Map();
  let ticking=0, beat=0;
  const onstage=()=>['play','shop'].includes(root.dataset.screen) && !Flow.covered && !document.hidden;
  function hold(event) {
    for(const a of event.target.getAnimations()) {
      if(a.animationName!==event.animationName || a.playState!=='running' ||
         a.effect.getTiming().iterations!==Infinity) continue;
      a.pause();
      loops.set(a,a.currentTime || 0);
    }
    turn();
  }
  function step(now) {
    ticking=0;
    if(!onstage() || !loops.size) { beat=0; return; }
    const dt=beat?Math.min(250,now-beat):0;
    beat=now;
    // Keep our own times. Reading one back after a write would flush styles.
    for(const [a,time] of loops) {
      if(!a.effect?.target?.isConnected) { loops.delete(a); continue; }
      loops.set(a,time+dt);
      a.currentTime=time+dt;
    }
    turn();
  }
  function turn() {
    if(ticking || !loops.size || !onstage()) return;
    const fps=Flow.level>1 || document.documentElement.hasAttribute('data-moving')?8:Flow.idle?12:20;
    ticking=setTimeout(()=>requestAnimationFrame(step),1000/fps-8);
  }
  ball.addEventListener('animationstart',hold);
  ball.addEventListener('animationcancel',event=>{
    for(const a of loops.keys()) {
      if(a.effect?.target===event.target && a.animationName===event.animationName) loops.delete(a);
    }
  });
  addEventListener('sevens-cover',turn);
  new MutationObserver(turn).observe(root,{attributeFilter:['data-screen']});

  // A boss takes over the Eye: colour, pupil and temper. Between bosses the
  // House narrows and warms its own pupil as you climb the circuit.
  function seat(id) {
    const rival=Object.hasOwn(tempers,id) && id!=='house';
    const depth=S.duel?6:Math.min(6,S.venue);
    const tint=[null,null,'#3288be','#15bfb8','#a384ff','#d53c67','#ffb33a'][depth];
    const temper=tempers[rival?id:'house'];
    [,rest,,speed]=temper;
    aspect=rival?1:1-depth*.096;
    const iris=rival?temper[0]:tint;
    ball.style.setProperty('--host-iris',iris || '');
    ball.classList.toggle('tinted',!!iris);
    ball.dataset.depth=depth;
    ball.dataset.rival=rival?id:'';
    ball.classList.remove('split-sun');
    pupil.innerHTML=pupils[temper[2]];
    well.setAttribute('fill',temper[4]);
    centre=gaze=mood=null;
    split=false;
    risk=0;
  }
  // Up front the House watches you shop. In the back room it is nearly asleep,
  // and every bit of Heat opens the lid a little further.
  function lounge(back,heat) {
    rest=back ? .16+.17*heat : .93;
  }
  const middle=()=>{ const p=stageRect(ball); return {x:p.x+p.w/2,y:p.y+p.h/2}; };

  // The Collector takes a charm as collateral. It leaves the rack, the Eye
  // swallows it, and it comes back out when the table is won.
  function seated() {
    if(ball.dataset.rival!=='vault' || !S.round.hostage || reduced()) return;
    const k=S.round.hostage;
    const slot=$$('#rack .slot')[S.charms.length];
    if(!slot) return;
    const from=stageRect(slot), to=middle();
    if(!from.w) return;
    const pledge=new Image();
    pledge.className='eye-pledge';
    pledge.alt='';
    pledge.src=artURL('plate/'+k.id+'.webp');
    pledge.style.cssText=`left:${from.x+from.w/2-46}px;top:${from.y+from.h/2-46}px`;
    $('#cam').append(pledge);
    Eye.mood('shock',1150);
    look(from.x+from.w/2,from.y+from.h/2,700);
    const dx=to.x-from.x-from.w/2, dy=to.y-from.y-from.h/2;
    pledge.animate([
      {transform:'none'},{offset:.2,transform:'translateY(-34px) rotate(-7deg) scale(1.25)'},
      {offset:.8,transform:`translate(${dx}px,${dy-22}px) rotate(18deg) scale(.7)`},
      {transform:`translate(${dx}px,${dy}px) rotate(40deg) scale(.08)`}
    ],{duration:1250,easing:'ease-in-out',fill:'forwards'}).onfinish=()=>{
      pledge.remove();
      if(ball.dataset.rival==='vault') Eye.mood('shut',420);
    };
  }
  function release(k) {
    if(ball.dataset.rival!=='vault') return;
    document.querySelector('.eye-pledge')?.remove();
    const b=Rack.get(k);
    if(!b || reduced()) return;
    const from=middle();
    b.x=from.x; b.y=from.y; b.s=.2;
    Eye.mood('shock',700);
    track(b,680);
  }
  // The Eye flinches as a big hand counts up.
  function flinch(tier,quick) {
    look(V.W/2,V.H*.3,600);
    if(tier>=2) Eye.mood('shock',800);
    if(reduced()) return;
    ball.animate([{rotate:'0deg'},{rotate:-tier*3+'deg',scale:1-tier*.02,offset:.26},
      {rotate:tier*2+'deg',offset:.6},{rotate:'0deg'}],{duration:quick?320:630});
  }
  // What the boss makes of it, told with one lid.
  function tell(event) {
    const cue={tick:['shut',160],ride:['shock',500],saved:['shock',800],win:['shock',1500],
      charlie:['shock',1900],bust:['smug',1900],loss:['smug',4000]}[event];
    if(cue) Eye.mood(...cue);
  }
  function paid(total,isCharlie) {
    const p=stageRect($('#take'));
    look(p.x+p.w/2,p.y+p.h/2,950);
    const exceptional=total>=S.target || (total>=50 && total>=S.target*.7);
    if(!isCharlie && !exceptional) return;
    split=true;
    flare=performance.now()+1650;
    ball.classList.add('split-sun');
  }
  // On the title it is the moon. It is inked onto the plate with a multiply
  // blend, so the spire and the clouds stay in front. Nothing here can be
  // lighter than the moon: the white of the eye is the moon left bare.
  (() => {
    const scene=$('#title .river-scene');
    const almond='M-134 6Q0-104 134 6Q0 112-134 6Z';
    const moon=document.createElement('div');
    moon.className='moon-eye';
    moon.innerHTML=`<svg viewBox="-155 -155 310 310" stroke-linejoin="round" stroke-linecap="round">
      <defs><radialGradient id="moonLid" gradientUnits="userSpaceOnUse" r="154"><stop offset=".45" stop-color="#e9b354"/><stop offset=".9" stop-color="#d28f3a"/><stop offset="1" stop-color="#e8c48a"/></radialGradient>
        <clipPath id="moonAlmond"><path d="${almond}"/></clipPath></defs>
      <path fill="url(#moonLid)" fill-rule="evenodd" d="M0-154A154 154 0 1 1 0 154A154 154 0 1 1 0-154Z${almond}"/>
      ${repeat(5,i=>path(`M${-132+i*3} ${-4-i*7}Q0 ${-126-i*24} ${132-i*3} ${-4-i*7}`,'none','#5d3112',i?1.6:3.4))}
      ${repeat(4,i=>path(`M${-128+i*5} ${20+i*8}Q0 ${130+i*21} ${128-i*5} ${20+i*8}`,'none','#5d3112',i?1.4:2.6))}
      <g class="moon-open" clip-path="url(#moonAlmond)">
        ${path('M-134 6Q0-104 134 6Q0-66-134 6Z','#c98d4c','none')}
        <g class="moon-iris">
          <circle r="50" fill="#4887d6" stroke="${ink}" stroke-width="7"/>
          ${repeat(30,i=>at(`rotate(${i*12})`,path('M0-31V-45','none','#143a5c',2.4)))}
          <path fill="${ink}" fill-rule="evenodd" d="M0-24A24 24 0 1 1 0 24A24 24 0 1 1 0-24ZM-9-16A7.5 7.5 0 1 0-9-1A7.5 7.5 0 1 0-9-16Z"/>
        </g>
      </g>
      <g class="moon-shut">${path(almond,'#dfa348','none')+path('M-134 6Q0 84 134 6','none',ink,8)
        +repeat(7,i=>path(`M${(i-3)*32} ${43-Math.abs(i-3)**2*3}l${(i-3)*5} 15`,'none',ink,4))}</g>
      ${path(almond,'none',ink,7)}
    </svg>`;
    scene.append(moon);
    const pupil=moon.querySelector('.moon-iris');
    const still=()=>root.dataset.screen!=='title' || document.hidden || reduced();
    let due=0;
    // It mostly minds the player's side of the screen, clear of the spire.
    addEventListener('pointermove',event=>{
      if(due || still()) return;
      due=requestAnimationFrame(()=>{
        due=0;
        const r=moon.getBoundingClientRect();
        const dx=clamp((event.clientX-r.left-r.width/2)/innerWidth,-1,1), dy=clamp((event.clientY-r.top-r.height/2)/innerHeight,-1,1);
        pupil.style.transform=`translate(${(-50+dx*26).toFixed(1)}px,${(8+dy*15).toFixed(1)}px)`;
      });
    },{passive:true});
    (function doze() {
      setTimeout(()=>{
        if(!still()) {
          moon.classList.add('shut');
          setTimeout(()=>moon.classList.remove('shut'),150);
        }
        doze();
      },3600+Math.random()*5200);
    })();
  })();

  return {figure,mark,badge,seat,seated,release,flinch,tell,lounge,paid,
    land:body=>track(body,1250),pocket:body=>track(body,1450)};
})();

;
'use strict';

// A print is a pure function of the card. No marks on the backs and no
// relation between wear, the draw pile's order or gameplay random numbers.
window.Folio = (() => {
  const marks = [
    'M1 18Q24 -8 16 10T22 10Q25 2 26 12T45 6M5 19L47 10',
    'M4 16C30 -8 20 21 10 15Q3 11 33 4L26 16L40 6M1 21L45 13',
    'M1 18Q16 10 14 4T9 19L25 4Q18 23 29 12T41 11M5 20L48 9',
    'M1 14C-2 9 31 -2 23 8S4 22 14 7L21 18Q32 5 33 12T46 8'
  ];
  function print(c) {
    const n = Math.abs(c.id * 7919) % 10000 || 0;
    const sign = c.enh || n % 5 === 0;
    const royal = c.enh === 'royal';
    const plate = royal || c.enh === 'eclipse' ? '<div class="folio-plate" aria-hidden="true">' +
      (royal ? numeralSvg(c.rank) : '') + '</div>' : '';
    return (window.Past?.stamp(c) || '') + plate + `<svg class="foxing" aria-hidden="true" viewBox="0 0 140 196">
      <path fill="#925320" opacity=".53" d="M0 ${n%112+28}l3 6-2 1 2 7-3 7M${n%80+16} 196l4-3 2 2 9-1 4 2M140 ${n%133+10}l-3 4 2 1-2 11 3-4"/>
      <path fill="#fff7d1" opacity=".82" d="M${n%94+12} 0l6 3 2-2 12 1 6-2M140 ${n%111+36}l-5 7 4-3-2 7 3-3M0 176l5 11 3-1 8 10H0Z"/>
      ${sign ? `<path transform="translate(${44+n%10} ${c.enh ? 175 : 170}) rotate(-${n%9}) scale(.8)" d="${marks[n%4]}" fill="none" stroke="currentColor" stroke-width="1.3" opacity=".75"/>` : ''}
    </svg>`;
  }

  // Retain the ledger's large index and draw a full stock leaf behind it.
  function lay(el, c) {
    el.style.setProperty('--cant', ((c.id * 17) % 9 - 4) * .35 + 'deg');
    if (c.enh) el.dataset.finish = c.enh;
    const leaf = document.createElement('span');
    leaf.className = 'folio-leaf';
    leaf.setAttribute('aria-hidden', 'true');
    if (c.rank && c.rank !== 11 && !['royal','eclipse'].includes(c.enh)) {
      leaf.classList.add('s-' + c.suit);
      leaf.innerHTML = '<span class="pip"></span>' + numeralSvg(c.rank);
    } else if (!['royal','eclipse'].includes(c.enh)) {
      leaf.style.backgroundImage = 'url(' + artURL(c.rank ? 'house-' + c.suit + '.webp' : 'sp-' + c.sp + '.webp') + ')';
    }
    el.prepend(leaf);
    if (window.Past) el.insertAdjacentHTML('beforeend', Past.stamp(c,true));
  }

  let session;
  function close(restore = false) {
    if (!session) return;
    const { el, grid, tray, frame } = session;
    session = null;
    cancelAnimationFrame(frame);
    tray.remove();
    grid.inert = false;
    grid.hidden = false;
    if (restore) el.focus();
  }

  function open(el, c, description) {
    close();
    const grid = el.closest('#deckGrid');
    const tray = document.createElement('section');
    tray.className = 'folio';
    tray.setAttribute('aria-label', 'Card inspection · ' + description);
    tray.innerHTML = `<div class="folio-turn" tabindex="0" role="group" aria-label="Rotate with arrow keys. Enter flips the card.">
      <div class="folio-stock"><div class="c-shadow"></div>
        <div class="c-tilt"><div class="c-flip">${faceHTML(c)}${backHTML(c)}</div></div>
      </div>
      </div><div class="folio-caption">
      <span class="folio-no"></span><strong></strong>
      <div class="folio-help">Drag or use arrow keys to rotate</div>
      <div class="folio-buttons"><button aria-label="Previous card">‹</button>
        <button>Flip</button><button aria-label="Next card">›</button></div>
      <button class="folio-return">Return to spread</button></div>`;
    tray.querySelector('strong').textContent = c.rank ? cardName(c) : SPECIAL[c.sp].name;
    tray.querySelector('.folio-no').textContent = 'Nº ' + (c.rank ? serial(c) : 'SP ' + (c.id * 7919) % 10000);
    const history = window.Past?.inspect(c);
    if (history) {
      const detail = document.createElement('div');
      detail.className = 'folio-past';
      detail.textContent = history;
      tray.querySelector('strong').after(detail);
    }
    const turn = tray.firstElementChild;
    const body = {
      tiltEl:tray.querySelector('.c-tilt'), flipEl:tray.querySelector('.c-flip'),
      artEl:tray.querySelector('.art'), shEl:tray.querySelector('.c-shadow'),
      w:280, h:392, peel:0
    };
    grid.hidden = grid.inert = true;
    grid.after(tray);
    const state = session = { grid, el, tray };
    let x = 0, y = 0, start, turning;
    function paint(now) {
      state.frame = 0;
      if (turning) {
        const t = Math.min(1, (now - turning.at) / 360);
        const blend = t * t * (3 - 2 * t);
        x = turning.pitch * (1 - blend) - 6 * Math.sin(Math.PI * t);
        y = turning.yaw + (turning.goal - turning.yaw) * blend;
        if (t < 1) state.frame = requestAnimationFrame(paint);
        else { x = 0; y = turning.goal; turning = null; }
      }
      body.tiltEl.style.transform = 'rotateX(' + x + 'deg)';
      body.flipEl.style.transform = 'rotateY(' + y + 'deg)';
      CardDepth.render(body, true, x, y, 0, 12);
    }
    function rotate(pitch, yaw) {
      turning = null;
      x = Math.max(-55, Math.min(55, pitch));
      y = yaw;
      if (!state.frame) state.frame = requestAnimationFrame(paint);
    }
    function flip() {
      const goal = Math.round(y / 180) * 180 + 180;
      if (REDUCED) return rotate(0, goal);
      turning = { goal, pitch:x, yaw:y, at:performance.now() };
      if (!state.frame) state.frame = requestAnimationFrame(paint);
    }
    turn.onpointerdown = e => {
      if (!e.isPrimary) return;
      turning = null;
      turn.setPointerCapture(e.pointerId);
      start = { x, y, px:e.clientX, py:e.clientY, scale:180/turn.getBoundingClientRect().width };
    };
    turn.onpointermove = e => {
      if (start && e.isPrimary) rotate(start.x - (e.clientY-start.py)*start.scale*.6, start.y + (e.clientX-start.px)*start.scale);
    };
    turn.onlostpointercapture = () => { start = null; };
    const [prev, reverse, next, back] = tray.querySelectorAll('button');
    function browse(step) {
      const cards = [...grid.querySelectorAll('.mini')];
      cards[(cards.indexOf(el) + step + cards.length) % cards.length].click();
      session.tray.querySelector(step > 0 ? '[aria-label="Next card"]' : 'button').focus();
    }
    prev.onclick = () => browse(-1);
    next.onclick = () => browse(1);
    reverse.onclick = flip;
    back.onclick = () => close(true);
    tray.onkeydown = e => {
      if (e.key === 'Escape') close(true);
      else if (e.key === 'ArrowUp') rotate(x+8, y);
      else if (e.key === 'ArrowDown') rotate(x-8, y);
      else if (e.key === 'ArrowLeft') rotate(x, y-12);
      else if (e.key === 'ArrowRight') rotate(x, y+12);
      else if (e.key === 'Enter' || e.code === 'Space') {
        e.stopPropagation();
        if (e.target !== turn) return;
        if (!e.repeat) flip();
      } else return;
      e.preventDefault();
    };
    body.w = body.tiltEl.offsetWidth;
    body.h = body.tiltEl.offsetHeight;
    paint();
    turn.focus({preventScroll:true});
  }
  return { print, lay, open, close };
})();

;
'use strict';

// The lounge is the same table between games. One ticket under the Eye does all
// the talking: the next table while you look around, the terms of a card while
// you hold it up, and a receipt when you pay. Cash, interest and stock stay in
// game.js. Everything here is presentation.
window.Lounge = (() => {
  const shop = $('#shop'), ticket = $('#offer'), register = $('#register');
  const bandit = $('#bandit'), lever = $('#bdLever'), pull = $('#btnPull span');
  const goods = new WeakMap();
  const stock = () => [...S.shop.items, ...(S.shop.tricks || [])];
  const money = n => (n < 0 ? '−' : n > 0 ? '+' : '') + '$' + Math.abs(n);
  const gain = n => (n > 0 ? '+' : '') + n;
  let held = null, picked = null, visit, last, journal = [], reply = null, replyTimer;

  /* ---------------- the ticket ---------------- */
  // Two faces on one slip. renderShop() keeps the next table on the first.
  function print({cap, name, line, sumCap = '', sum = '', sumLine = '', loss = false, short = false}) {
    txt('#offerCap', cap); txt('#offerName', name); txt('#offerLine', line);
    txt('#offerSumCap', sumCap); txt('#offerSum', sum); txt('#offerSumLine', sumLine);
    ticket.classList.toggle('loss', loss);
    ticket.classList.toggle('short', short);
    ticket.dataset.face = 'quote';
    fitLine();
  }
  // A long rule steps down in size before it can crowd the edge of the slip.
  function fitLine() {
    const copy = ticket.querySelector(`.of-${ticket.dataset.face} .of-copy`), line = copy.querySelector('p');
    if (copy.fitted === line.textContent + ticket.clientHeight) return;
    for (const size of [1, .92, .85, .78]) {
      line.style.setProperty('--fit', size);
      if (copy.offsetHeight < ticket.clientHeight - 21) break;
    }
    copy.fitted = line.textContent + ticket.clientHeight;
  }
  function idle() {
    if (pulling) return print({cap:'The bandit', name:'The reels are turning', line:'Line up three to win.', sumCap:'Purse', sum:'$' + S.cash});
    if (selCharm) {
      const d = CHARM[selCharm.id], fixed = protectedCharm(selCharm);
      return print({
        cap:`${RAR[d.rar]} charm · ${Orchestra.tags(d.id)[0]}`, name:d.name, line:d.desc(selCharm),
        sumCap:fixed ? 'Eternal' : 'Sells for', sum:fixed ? 'Keep' : '$' + Math.floor(d.cost / 2), sumLine:fixed ? 'it can’t be sold' : ''
      });
    }
    if (reply) return print(reply);
    if (S.shop.room === 'front') { ticket.dataset.face = 'next'; return fitLine(); }
    const heat = Math.max(0, S.heat - 1);
    print({
      cap:'The back room', name:'Up your sleeve',
      line:'Carry two tricks to the table. Each one adds heat. If the Eye catches you, the hand is void.',
      sumCap:'First trick', sum:heat ? heat + ' in 6' : 'Safe', sumLine:heat ? 'to be caught' : 'next table', short:!!heat
    });
  }
  const fit = {
    oddwick: c => c.rank % 2 === 1,
    evenkeel: c => c.rank % 2 === 0,
    lowlamps: c => c.rank <= 4,
    eleventh: c => c.rank === 11,
    beacon: c => c.rank >= 9,
    sparkwing: c => c.kind === 'sp'
  };
  // How this card would sit with the deck and rack you already have.
  function detail(it, left) {
    const d = it.def, count = test => S.deck.filter(test).length;
    if (it.type === 'charm') {
      const pair = Bonds.preview(d.id), near = Refinery.shelfPair(d.id);
      const partner = p => CHARM[p.ids.find(id => id !== d.id)];
      if (pair) return `${pair.name} with ${partner(pair).name}. ${pair.desc}`;
      if (near) return `Pairs with ${partner(near).name} beside it. $${partner(near).cost + d.cost} for both.`;
      if (it.mod) return Myths.mods[it.mod].desc;
      const example = sample(it);
      if (example) return example;
      if (fit[d.id]) return `${count(fit[d.id])} of your ${S.deck.length} cards match this charm.`;
      if (d.id === 'ascetic') return `Your empty slots would give +${fmt(.75 * Math.max(0, MAX_CHARMS - S.charms.filter(k => k.mod !== 'weightless').length - 1))} odds.`;
      if (d.id === 'goldenhour') return `At $${left} it gives +${fmt(.2 * Math.min(10, Math.floor(left / 5)))} odds.`;
      if (d.id === 'compcard') return 'Your free pulls start at the next lounge.';
      if (C('ascetic')) return 'Filling a slot costs you 0.75 odds from Lone Wolf.';
      return `Yours for the run. Sells back for $${Math.floor(d.cost / 2)}.`;
    }
    if (it.type === 'trick') {
      const heat = Math.max(0, S.heat - 1);
      return `Play it first at the next table and heat goes from ${heat} to ${Math.min(HEAT_MAX, heat + d.heat)}.`;
    }
    if (d.add) {
      if (nextInfo().boss?.id === 'moth') return 'A safe number thaws the Cooler’s frozen specials.';
      if (C('sparkwing')) return 'Showman adds 0.5 odds when this special lands.';
      return `Your deck grows from ${S.deck.length} to ${S.deck.length + 1} cards. Specials never make a pair.`;
    }
    if (d.id === 'snuff') return `Your deck goes from ${S.deck.length} to ${Math.max(0, S.deck.length - 2)} if you remove two. You can still cancel.`;
    return `${count(c => c.kind === 'num' && !c.enh)} of your numbers are unmarked. You choose the cards.`;
  }
  // A worked example from this deck under the next table's rules. Nothing is
  // drawn or rolled. Silent when the charm would not change it.
  function sample(it) {
    if (!canFit(it)) return '';
    const d = it.def, id = d.id;
    const ranks = id === 'sixth' ? [1,2,3,4,5,6] : id === 'sevensong' ? [1,2,3,4,5,6,7] : [2,3,4,11];
    const nums = ranks.map(n => S.deck.find(c => c.rank === n)).filter(Boolean);
    if (!nums.length) return '';
    const n = nextInfo();
    if (id === 'key') return `Next table: ${n.hands + 1} hands instead of ${n.hands} to beat ${n.target.toLocaleString()}.`;
    if (id === 'purse') return 'Interest can reach $10 instead of $5. Hold $50 for all of it.';
    function points(charms, cash) {
      const owns = key => charms.some(k => k.id === key);
      const game = {...S, charms, cash, handNo:0, handsLeft:n.hands, handsMax:n.hands, venue:n.v, table:n.t,
        boss:n.boss, round:{busts:0}, lucky:null, take:0, target:n.target, rideLeft:S.loadout.id === 'highwire' ? 2 : 1};
      const hand = {nums, row:nums, specials:[], specialCount:0, wards:owns('spareward') && n.boss?.id !== 'moth' ? [{}] : [],
        brink:owns('brinkman') ? Math.max(0, nums.length - 3) : 0};
      return scoreHand(hand, nums.length >= (owns('sixth') ? 6 : 7), game).total;
    }
    const now = points(S.charms, S.cash), after = points([...S.charms, newCharm(it)], S.cash - d.cost);
    return now === after ? '' : `Opening ${nums.map(c => c.rank).join(', ')} would score ${after}, not ${now} (${gain(after - now)}).`;
  }
  function quote(it) {
    const d = it.def, left = S.cash - d.cost, mod = Myths.mods[it.mod];
    const card = {
      cap:mod ? `${mod.name} charm` : it.type === 'charm' ? `${RAR[d.rar]} charm · ${Orchestra.tags(d.id)[0]}`
        : it.type === 'trick' ? `Sleeve trick, heat +${d.heat}` : 'Service',
      name:d.name, line:detail(it, left)
    };
    if (it.type === 'trick' && S.sleeve.length >= SLEEVE) return {...card, line:'Your sleeve is full. Use a trick at the table to make room.', sumCap:'Sleeve', sum:'Full', short:true};
    if (it.type === 'charm' && !canFit(it)) return {...card, line:'Your rack is full. Choose a charm to trade and compare the scores first.', sumCap:'Rack full', sum:'Trade', sumLine:'for $' + d.cost};
    if (left < 0) return {...card, sumCap:'Short by', sum:'$' + -left, sumLine:'you have $' + S.cash, short:true};
    const now = interestOn(S.cash), then = d.id === 'purse' ? Math.min(10, Math.floor(left / 5)) : interestOn(left);
    return {...card, sumCap:'You keep', sum:'$' + left, sumLine:now === then ? `interest stays +$${now}` : `interest +$${now} → +$${then}`, loss:then < now};
  }
  function inspect(it) {
    if (held) {
      held.el.classList.remove('held');
      if (held.body && held.body.liftT === .36) held.body.liftT = 0;
    }
    held = it && !it.sold && !pulling ? it : null;
    if (held !== picked) picked = null;
    if (!S.shop || S.screen !== 'shop') return;
    if (!held) return idle();
    held.el.classList.add('held');
    if (held.ready && !REDUCED) held.body.liftT = .36;
    print(quote(held));
  }

  /* ---------------- the goods ---------------- */
  function wire(it) {
    // The ticket has the details. A tooltip over the row would cover it on touch.
    it.body.tip = null;
    // Its name is printed large on the felt below, so the shelf shows only art.
    it.body.el.classList.add('shelved');
    it.body.onClick = () => examine(it);
  }
  // A few rules run long. Step the type down until the words fit their space.
  function fitWords(it) {
    const words = it.el.querySelector('.ds'), name = it.el.querySelector('.nm');
    name.classList.toggle('long', name.textContent.length > 15);
    if (!words.clientHeight) return;
    for (const size of [1, .92, .85, .78, .71]) {
      words.style.setProperty('--fit', size);
      if (words.scrollHeight - words.clientHeight < 4) break;
    }
    words.fitted = words.textContent + it.el.querySelector('.rar').hidden;
  }
  new ResizeObserver(() => { if (S?.shop) stock().forEach(fitWords); }).observe($('#shop .goods.front'));
  // First tap shows the terms, second tap buys. The price button buys at once.
  function examine(it) {
    if (picked === it) { picked = null; buy(it); return; }
    inspect(it);
    picked = it;
    Sound.click();
  }
  // A closing dialog can uncover a card under a stationary pointer. Wait for
  // movement, so it can't replace the receipt.
  shop.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const it = goods.get(e.target.closest('.item')) || null;
    if (it !== held) inspect(it);
  });
  shop.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && held) inspect(null); });
  shop.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') inspect(goods.get(e.target.closest('.item')) || null);
  });
  shop.addEventListener('focusin', e => {
    if (e.target.matches(':focus-visible')) inspect(goods.get(e.target.closest('.item')) || null);
  });
  shop.addEventListener('focusout', () => { if (held) inspect(null); });

  /* ---------------- the bandit ---------------- */
  // Read the game's drag distance so the light and latch agree on when to spin.
  const knob = lever.querySelector('.knob');
  knob.addEventListener('pointerdown', e => {
    if (e.button !== 0 || $('#btnPull').disabled) return;
    knob.setPointerCapture(e.pointerId);
    pull.textContent = 'Drag down';
    // The game processes pointermove on window, before this temporary listener.
    addEventListener('pointermove', latch);
  });
  function latch() {
    const latched = Number(lever.style.getPropertyValue('--pull')) > .5;
    if (latched !== bandit.classList.contains('latched')) {
      bandit.classList.toggle('latched', latched);
      pull.textContent = latched ? 'Let go' : 'Drag down';
      Sound.click();
    }
  }
  knob.addEventListener('lostpointercapture', () => {
    removeEventListener('pointermove', latch);
    bandit.classList.remove('latched');
    pull.textContent = pulling ? 'Spinning' : 'Pull';
  });
  // Light the winning line. Keep the prize printed when the lever was pulled,
  // since the award itself can fill the sleeve or clear the heat.
  const prizes = $$('#bdPay li > b');
  function lightPayout() {
    const hit = bandit.classList.contains('win') && !bandit.classList.contains('spinning');
    const symbols = $$('#bandit .reel').map(r => r._cur);
    const line = hit ? PAYTABLE.findIndex(([pattern]) =>
      symbols.filter(s => s === pattern[0]).length === pattern.length) : -1;
    prizes.forEach((p, i) => p.parentNode.classList.toggle('paid', line === i));
    if (!hit) {
      prizes[2].textContent = S.sleeve.length >= SLEEVE ? '$4' : 'A trick';
      prizes[4].textContent = S.heat ? 'Heat gone' : '$4';
    }
  }
  new MutationObserver(() => {
    if (S.screen === 'shop') lightPayout();
  }).observe(bandit, {attributes:true, attributeFilter:['class']});

  /* ---------------- the receipt ---------------- */
  // Compare the lounge before and after a finished transaction, never on a
  // click: a deck service can still be cancelled, and a bet can pay out.
  const pairLines = {
    devil:'The House collects in charms. Stand while you still own them.',
    magician:'Two pockets, and no one saw the second one.',
    sins:'Seven reasons to draw one more.',
    blood:'Every bust leaves a little red on the scales.',
    midas:'Even the dust in your pocket shines.',
    undertaker:'A plot for every last duplicate.'
  };
  const pairSeals = {devil:['slit','#ff5a24'], magician:['star','#c77bff'], sins:['seven','#58c96c'],
    blood:['drop','#f0463c'], midas:['coin','#ffc93f'], undertaker:['stone','#beb3f3']};
  function settle() {
    const state = {
      cash:S.cash, interest:interestOn(S.cash), room:S.shop.room, reroll:S.shop.reroll,
      stock:new Set(stock().filter(it => !it.sold)), charms:S.charms.slice(), inlay:S.charms.find(c => c.inlay)
    };
    if (visit !== S.shop) {
      visit = S.shop;
      last = state;
      reply = null;
      journal = [];
      layoutSleeve();
    }
    const sold = stock().find(it => last.stock.has(it) && it.sold);
    const returned = last.charms.find(c => !S.charms.includes(c));
    const made = returned && state.charms.find(c => !last.charms.includes(c) && CHARM[c.id].rar === 'F');
    const fed = returned && state.charms.some(c => c.id === 'blackhole' && c.entombed?.id === returned.id);
    const pair = sold?.type === 'charm' && Bonds.preview(sold.def.id);
    const engraved = state.inlay && state.inlay !== last.inlay && state.inlay;
    const amount = state.cash - last.cash;
    let entry;
    if (sold) entry = [returned ? 'Traded' : 'Bought', sold.def.name, pair ? pairLines[pair.id]
      : returned ? `${CHARM[returned.id].name} went back to the House.`
      : sold.type === 'svc' ? 'Your deck is changed for the rest of the run.'
      : sold.type === 'trick' ? 'It’s up your sleeve. Pull it at the next table.'
      : last.charms.length ? 'It’s on your rack for the rest of the run.'
      : 'It’s on your rack. Select it there to sell or engrave it.'];
    else if (engraved) entry = ['Engraved', CHARM[engraved.id].name, `${engraved.inlay === 'gold' ? 'Gold' : 'Silver'} inlay, struck for the rest of the run.`];
    else if (made) entry = ['Fused', CHARM[made.id].name, 'Two charms made one.'];
    else if (fed && !amount) entry = ['Absorbed', CHARM[returned.id].name, 'The Hole remembers half its power.'];
    else if (returned) entry = ['Sold', CHARM[returned.id].name, 'There’s a free slot on your rack.'];
    else if (state.reroll !== last.reroll) entry = ['Restocked', 'Fresh cards', `The next restock costs $${state.reroll}.`];
    else if (amount) entry = ['The bandit', amount < 0 ? 'One pull' : 'Pays out', amount < 0 ? 'The reels are turning.' : 'Take it and walk, or pull again.'];
    if (last.room !== state.room) reply = null;
    if (entry) {
      const [cap, name, line] = entry;
      if (sold || engraved) Sound.register(.1);
      journal.push({name:engraved ? `${engraved.inlay === 'gold' ? 'Gold' : 'Silver'} inlay, ${name}` : returned && sold ? `${CHARM[returned.id].name} → ${name}` : `${cap} ${name}`, amount, balance:S.cash, delta:state.interest - last.interest});
      reply = {cap, name:pair ? pair.name : name, line, sumCap:'Purse', sum:'$' + S.cash, sumLine:amount ? money(amount) : ''};
      clearTimeout(replyTimer);
      replyTimer = setTimeout(() => { reply = null; if (S?.shop && S.screen === 'shop' && !held) idle(); }, 5200);
      if (!REDUCED) ticket.animate([{transform:'translateY(-5px)'}, {transform:'translateY(3px)'}, {transform:'none'}], {duration:260, easing:'ease-out'});
      if (pair) bindPair(pair);
      if (engraved) strike(engraved);
    }
    last = state;
  }
  register.onclick = async () => {
    if (pulling || busy || overlayOpen()) return;
    Sound.coin(1);
    const available = S.charms.filter(k => !protectedCharm(k));
    const sale = available.length ? `<div class="bq-sell">${available.map((k, i) => {
      const charm = CHARM[k.id];
      return `<button data-answer="${i}">Sell ${charm.name} for $${Math.floor(charm.cost / 2)}</button>`;
    }).join('')}</div>` : '';
    const answer = await modal(`<h2>Your purse</h2>
      <p>$${S.cash} in hand. You earn $1 for every $5 you hold, up to $${interestCap()}, after the next table.</p>
      <div class="bq-journal" tabindex="0">
      ${journal.length ? '<div><b>This visit</b><b>Cash</b><b>Interest</b><b>Balance</b></div>' : ''}
      ${journal.map(e => `<div><span>${e.name}</span><span>${money(e.amount)}</span><span>${money(e.delta)}</span><span>$${e.balance}</span></div>`).join('') || '<p>Nothing bought yet.</p>'}
      </div>${sale}`, [['Close', false, 'primary']], 'bq-slip', false);
    if (answer === false || !S.shop || !S.charms.includes(available[answer]) || busy || pulling) return;
    selCharm = available[answer];
    sellCharm();
  };

  // The charms leave their slots only in the illustration. The rack is usable
  // at once, and saving or changing rooms can never defer a debit.
  function vignette(cls, content, hit, sources) {
    if (REDUCED) return;
    $('.bq-scene')?.remove();
    const scene = document.createElement('div');
    scene.className = 'bq-scene ' + cls;
    scene.setAttribute('aria-hidden', 'true');
    scene.innerHTML = content;
    $('#cam').appendChild(scene);
    const scale = parseFloat(getComputedStyle(scene).scale) || 1;
    scene.querySelectorAll('img').forEach((img, i) => {
      const body = sources[i];
      const at = (x, y) => `translate(${(x - V.W / 2) / scale}px,${(y - V.H / 2) / scale}px) scale(${.7 / scale})`;
      img.style.setProperty('--start', at(body.x, body.y));
      img.style.setProperty('--home', at(body.tx, body.ty));
    });
    setTimeout(() => {
      if (!scene.isConnected || S?.screen !== 'shop' || overlayOpen()) return;
      hit();
      const {cx, cy} = posOf(scene);
      FX.ring(cx, cy, {r1:160});
      FX.burst(cx, cy, {n:32, speed:610, colors:['#fff8b9','#ffa243','#fff']});
    }, 450);
    setTimeout(() => scene.remove(), 1600);
  }
  const picture = id => `<img alt="" src="${artURL('plate/' + id + '.webp')}">`;
  function bindPair(pair) {
    const [a, b] = pair.ids.map(id => Rack.get(C(id)));
    if (!a || !b) return;
    vignette('bq-bound bq-' + pair.id, picture(pair.ids[0]) + picture(pair.ids[1]) +
      `<i>${HouseEye.mark(...pairSeals[pair.id])}</i><b>${pair.name}</b>`, () => {
      Sound.xmult();
      for (const body of [a, b]) if (body.alive) body.flash();
    }, [a, b]);
  }
  function strike(k) {
    vignette('bq-press bq-' + k.inlay, `<div class="bq-anvil"></div>${picture(k.id)}
      <i>✦</i><div class="bq-die"><span>VII</span></div><b>${k.inlay} inlay</b>`, () => {
      Sound.stamp();
      Sound.ward();
      Rack.get(k)?.flash();
    }, [Rack.get(k)]);
  }

  /* ---------------- redraw ---------------- */
  function refresh() {
    if (!S.shop || S.screen !== 'shop') return;
    const back = S.shop.room === 'back';
    txt('#vName', back ? 'The Back Room' : 'The Lounge');
    txt('.salon-title small', S.venue < 6 ? `House ${ROMAN[S.venue]} of VI` : 'After hours');
    HouseEye.lounge(back, S.heat);
    settle();
    inspect(null);
    Refinery.refresh();
    for (const it of stock()) {
      goods.set(it.el, it);
      if (it.sold) it.body?.el.classList.remove('shelved');
      const button = it.el.querySelector('.buy'), rarity = it.el.querySelector('.rar');
      const rule = it.el.querySelector('.ds');
      let words = rule.textContent;
      // One line above the text, and only for a card that is more than it looks.
      if (it.type === 'charm') {
        const match = !it.sold && (Bonds.preview(it.def.id) || Refinery.shelfPair(it.def.id)), mod = Myths.mods[it.mod];
        rarity.textContent = mod ? mod.name : match ? match.name : it.def.rar === 'L' ? 'Legendary' : '';
        rarity.hidden = !rarity.textContent;
        rarity.classList.toggle('rf-match', !!match);
        if (mod) words += ` ${mod.name}. ${mod.desc}`;
        if (match) words += ` ${match.name}. ${match.desc}`;
      }
      if (rule.fitted !== rule.textContent + rarity.hidden) fitWords(it);
      const short = !it.sold && it.def.cost - S.cash;
      button.setAttribute('aria-label', `${it.def.name}. ${words} ${button.firstChild.textContent} ${button.querySelector('b')?.textContent || ''}${short > 0 ? `. You need $${short} more` : ''}`);
    }
    register.disabled = pulling;
    if (!pulling) lightPayout();
    pull.textContent = pulling ? 'Spinning' : 'Pull';
    bandit.classList.toggle('comp', S.shop.comp);
    bandit.classList.toggle('locked', $('#btnPull').disabled);
  }
  return {refresh, inspect, wire, idle};
})();

;
'use strict';

// One serial travels with a circuit, including its saved seat. The cashier
// can reprint the Salon issue and After Hours can endorse that same note.
window.Notes = (() => {
  const prefix = 'sevens.note.v1.';
  const unsaved = new Map();
  const circuit = run => run && !run.match && !run.duel && !run.rehearsal && !run.stats.express;
  const valid = m => m && typeof m.id === 'string' && /^[a-f0-9]{16}$/.test(m.id) && Number.isFinite(m.earned)
    && Array.isArray(m.bosses) && Array.isArray(m.finds) && (!m.high || Array.isArray(m.high.cards));
  function start(run = S) {
    if (!circuit(run)) return;
    if (!valid(run.stats.note)) {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2,'0')).join('');
      run.stats.note = {id, earned:0, bosses:[], finds:[], partial:!!(run.stats.tables || run.handNo > 0 || run.stats.hands || run.stats.busts)};
    }
    return run.stats.note;
  }
  function earn(amount) {
    const m = start();
    if (m && amount > 0) m.earned += amount;
  }
  const names = ids => ids.map(id => CHARM[id]?.name).filter(Boolean);
  const charmLine = ids => names(ids).join(' + ');
  function hand(h, score, charlie) {
    const m = start();
    if (!m || score.total < S.stats.best || (m.high && score.total <= m.high.points)) return;
    const pair = Bonds.active()[0];
    const hits = [...score.hit];
    const rack = S.charms.map(k => k.id);
    const combo = pair ? pair.name + ' · ' + charmLine(pair.ids) : charmLine(hits.length ? hits : rack);
    m.high = {
      cards:h.row.map(({rank,suit,enh,sp,val}) => ({rank,suit,enh,sp,val})),
      points:score.total, chips:score.chips, odds:score.odds, combo,
      play:charlie ? 'Charlie' : h.call ? 'Called Ride' : h.ride ? 'Ride' : 'Stand',
      venue:venueOf(S.venue).name,
    };
  }
  function settle(won, reward) {
    const m = start();
    if (!m) return;
    if (won && S.boss) m.bosses.push(S.boss.name);
    if (reward.signature) m.signature = S.loadout.rival;
    m.finds = [...new Set([...m.finds,...(reward.discoveries || [])])];
    if (!won) finish('lost');
  }

  // Different circuits never rewrite a shared list. A damaged entry is
  // skipped independently and a full/blocked store still allows export.
  function read(id) {
    if (unsaved.has(id)) return unsaved.get(id);
    try {
      const n = JSON.parse(localStorage.getItem(prefix + id));
      if (valid(n) && n.id === id && Number.isFinite(n.date) && Number.isFinite(n.best)) return n;
    } catch {}
  }
  function issues() {
    const all = new Map(unsaved);
    try {
      for (let i=0; i<localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith(prefix)) continue;
        const n = read(key.slice(prefix.length));
        if (n) all.set(n.id,n);
      }
    } catch {}
    return [...all.values()].sort((a,b) => b.date - a.date);
  }
  function finish(outcome, run = S) {
    const m = start(run);
    if (!m) return;
    if (run.round?.ending) m.ending = run.round.ending;
    const old = read(m.id);
    if (old && (old.outcome !== 'cleared' || !run.endless)) return;
    const {tables,best,busts,charlies,hands} = run.stats;
    const n = {...m, date:Date.now(), outcome, tables, best, busts, charlies, hands,
      venue:venueOf(run.venue).name, stake:STAKES[run.table], boss:run.boss?.name,
      deck:run.loadout.name, clause:run.clause?.name, endless:run.endless,
      ending:m.ending || run.round?.ending || old?.ending, take:run.take, target:run.target,
      purse:run.cash, combo:m.high?.combo || charmLine(run.charms.map(k => k.id)) };
    try {
      localStorage.setItem(prefix + m.id, JSON.stringify(n));
      unsaved.delete(m.id);
    } catch { unsaved.set(m.id, structuredClone(n)); }
  }

  const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const number = v => Number(v).toLocaleString('en-US');
  const date = n => new Date(n.date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
  const serial = n => 'Nº ' + n.id.slice(0,4).toUpperCase() + ' ' + n.id.slice(4,10).toUpperCase();
  const fate = n => n.outcome === 'lost' ? 'Out of hands' : n.outcome === 'cleared' ? 'All six beaten' : 'Retired';
  const bosses = n => [...new Set(n.bosses)].map(b => {
    const count = n.bosses.filter(name => name === b).length;
    return b + (count > 1 ? ' ×' + count : '');
  }).join(' · ') || 'None';
  const finds = n => [
    ...(n.signature ? [n.signature + ' signed'] : []),
    ...n.finds.map(id => ({ebb:'Eclipse',wake:'Undertow',eclipse:'Dark sun',royal:'Drowned king',omen:'Phantom bell',
      pair:'A double life',widow:'Widow',clock:'Clockmaker',baron:'Baron',vault:'Collector',devil:'Devil',ferry:'Ferryman'})[id]),
    ...(n.ending ? [n.ending === 'free' ? 'Cut the line' : 'Kept the lantern'] : []),
  ].join(' · ') || 'None';
  const describe = c => c?.rank ? [ENH[c.enh]?.name,cardName(c)].filter(Boolean).join(' ') :
    SPECIAL[c?.sp]?.name + (c?.val ? ' +' + Number(c.val) : '');
  const cards = n => n.high?.cards.map(describe).join(', ') || (n.best ? 'Hand predates the ledger' : 'No hand banked');
  const headline = n => (n.endless ? 'After Hours · ' : '') + fate(n);
  const repeat = (count, fn) => Array.from({length:count},(_,i) => fn(i)).join('');
  // Engraved security scrolls, central eye and the player's actual cards.
  // Everything on the face is self-contained so the download works offline.
  function face(n) {
    const ink = ['#174d41','#593057','#204667','#742f28'][parseInt(n.id[0],16)%4];
    const gold = '#e9aa35', paper = '#f8ebc9', red = '#ab3024';
    const label = (x,y,size,value,width=0,style='') => {
      const fit = width && String(value).length * size * .56 > width ? 'textLength="'+width+'" lengthAdjust="spacingAndGlyphs"' : '';
      return '<text x="'+x+'" y="'+y+'" font-size="'+size+'" '+fit+' '+style+'>'+escape(value)+'</text>';
    };
    const spread = n.high?.cards || [];
    const gap = Math.min(64,538/Math.max(1,spread.length));
    const fan = spread.map((c,i) => {
      const x = i - (spread.length-1)/2;
      const suit = SUITS.includes(c?.suit) && c.suit;
      const symbol = suit ? '<g transform="translate(-12,6) scale(.24)">'+SUIT_SYM[suit]+'</g>' : '';
      const mark = suit ? c.rank : ({ward:'INS',tip:'$'+Number(c?.val),double:'×2',stack:'+'+Number(c?.val),coin:'½',ride:'↑'})[c?.sp];
      return `<g transform="translate(${620 + x*gap} ${181+Math.abs(x)*2}) rotate(${x*1.6})">
        <title>${escape(describe(c))}</title>
        <rect x="-26" y="-37" width="55" height="78" rx="5" opacity=".5"/>
        <rect x="-28" y="-40" width="55" height="78" rx="5" fill="${c?.enh ? '#ffe198' : '#fff9e9'}" stroke="#231d19" stroke-width="2.6"/>
        ${label(0,suit?0:8,34,mark,44,'fill="#241912" font-weight="bold"')}${symbol}</g>`;
    }).join('');
    const orbit = 14 + parseInt(n.id[1],16);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 454" width="960" height="454" font-family="Georgia,serif" text-anchor="middle" fill="${ink}">
      <title>${escape(n.deck+' · '+headline(n)+' · '+n.best+' points · '+cards(n))}</title>
      <defs>
        <pattern id="lace" patternUnits="userSpaceOnUse" width="48" height="20">
          <path d="M-12 10Q0 -8 12 10T36 10T60 10 M-12 10Q0 28 12 10T36 10T60 10" fill="none" stroke="${paper}" stroke-width="1.4"/>
          <circle cx="24" cy="10" r="3" fill="${paper}"/>
        </pattern>
        <linearGradient id="crease"><stop stop-color="#a87c37" stop-opacity=".24"/><stop offset=".47" stop-color="#ffffed" stop-opacity="0"/><stop offset=".5" stop-color="#603713" stop-opacity=".12"/><stop offset=".505" stop-color="#fff" stop-opacity=".46"/><stop offset=".53" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#bc9c61" stop-opacity=".25"/></linearGradient>
      </defs>
      <rect width="960" height="454" fill="${paper}"/>
      <rect x="10" y="10" width="940" height="434"/><rect x="10" y="10" width="940" height="434" fill="url(#lace)"/>
      <rect x="27" y="27" width="906" height="400" rx="22" fill="${paper}" stroke="${ink}" stroke-width="4"/>
      <rect x="33" y="33" width="894" height="388" rx="19" fill="none" stroke="${ink}" stroke-width="2"/>
      <g transform="translate(180 192)">
        ${repeat(orbit*2,i => `<ellipse rx="139" ry="68" transform="rotate(${180*i/(orbit*2)})" fill="none" stroke="${ink}" stroke-width="1.3"/>`)}
        <circle r="109" stroke="${paper}" stroke-width="4"/>
        ${repeat(40,i=>`<path d="M-5 -98L0 -39L5 -98Z" transform="rotate(${i*9})" fill="${gold}"/>`)}
        <path d="M-74 0Q0 -91 74 0Q0 99 -74 0Z" fill="${paper}"/>
        <g transform="translate(-70,-77) scale(1.4)">${SUIT_SYM.eye}</g>
        <path d="M-27 53Q0 73 27 53L0 88Z" fill="${paper}"/>
        ${label(0,-49,26,'VII',0,'fill="'+paper+'" font-weight="bold"')}
      </g>
      ${label(180,365,34,'$'+number(n.earned)+(n.partial?'+':''),245,'font-weight="bold"')}
      ${label(180,392,17,'CASH EARNED',0,'letter-spacing="3"')}
      ${label(620,77,38,'HOUSE OF SEVENS',0,'font-weight="bold" letter-spacing="4"')}
      <path d="M350 89H890M350 93H890M350 288H890" stroke="${ink}"/>
      ${label(620,125,24,n.deck+(n.clause?' · '+n.clause:'')+'  /  '+n.best+' points',530,'font-weight="bold"')}
      ${fan || label(620,194,27,cards(n),520,'font-style="italic"')}
      ${label(620,270,24,n.combo || 'No charms',535,'font-style="italic"')}
      ${label(620,313,19,'Beaten  /  '+bosses(n),560)}
      ${label(620,337,19,'Found  /  '+finds(n),560)}
      ${label(620,370,24,headline(n)+(n.endless?'':' · '+n.venue),550,'fill="'+red+'" font-weight="bold"')}
      ${label(446,400,17,serial(n),208,'font-family="monospace" fill="'+red+'"')}
      ${label(625,400,17,n.tables+' won',118)}
      ${label(804,400,17,date(n),180)}
      <rect width="960" height="454" fill="url(#crease)"/>
    </svg>`;
  }

  const picture = n => '<img alt="" src="data:image/svg+xml;charset=utf-8,' + encodeURIComponent(face(n)) + '">';
  function stub() {
    const issue = circuit(S) && S.stats.note && read(S.stats.note.id);
    return issue ? `<button type="button" class="note-stub" data-issue="${issue.id}">${picture(issue)}
      <span>View banknote ›<small>${escape(issue.deck)} · $${number(issue.earned)} earned</small></span></button>` : '';
  }
  document.addEventListener('click', e => {
    const button = e.target.closest?.('.note-stub');
    if (button) open(button.dataset.issue);
  });

  function download(n) {
    const a = document.createElement('a');
    a.download = 'House-of-Sevens-' + n.id + '.svg';
    a.href = URL.createObjectURL(new Blob([face(n)],{type:'image/svg+xml'}));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }

  function open(id) {
    if (document.querySelector('#noteBook')) return;
    const book = document.createElement('dialog');
    book.id = 'noteBook';
    book.setAttribute('aria-label','Banknotes');
    document.body.append(book);
    const all = issues();
    let index = Math.max(0,all.findIndex(n => n.id === id));
    book.innerHTML = `<header><h2>Banknotes</h2><button autofocus data-close>Close ×</button></header>
      ${all.length ? `<nav><button data-prev>‹ Newer</button>
      <select aria-label="Choose a run">${all.map((n,i) => `<option value="${i}">№ ${all.length-i} · ${escape(n.deck)} · ${number(n.best)} pts · ${escape(date(n))}</option>`).join('')}</select>
      <button data-next>Older ›</button></nav>
      <article aria-live="polite"></article><footer><div class="note-stack"></div><button data-save>Save banknote ↓</button></footer>` :
      `<div class="note-empty">${HouseEye.figure('house')}<p>The first page is yours.</p>
      Finish a circuit by winning, losing or retiring. The cashier will file your banknote here on this device.</div>`}`;
    const get = q => book.querySelector(q);
    function turn(to) {
      const n = all[to];
      if (!n) return;
      index = to;
      get('select').value = to;
      get('[data-prev]').disabled = to === 0;
      get('[data-next]').disabled = to === all.length-1;
      if (all.length > 1) {
        const first = Math.min(Math.max(0,to-2),Math.max(0,all.length-5));
        get('.note-stack').innerHTML = all.slice(first,first+5).map((item,i) =>
          `<button data-jump="${first+i}" aria-label="Banknote ${all.length-first-i}" aria-pressed="${first+i===to}">${picture(item)}</button>`
        ).join('');
      }
      const high = n.high;
      const entries = [
        ['Best hand', number(n.best)+' points'+(high?' · '+high.play+' at '+high.venue+' · '+number(high.chips)+' × '+fmt(Number(high.odds)):'')],
        ['Cards',cards(n)],['Charms',n.combo || 'None'],['Bosses beaten',bosses(n)],['Discoveries',finds(n)],
        ['Cash', '$'+number(n.earned)+' earned'+(n.partial?' since the ledger opened':'')+' · $'+number(n.purse)+' left'],
        ['Tally',number(n.tables)+' tables won · '+number(n.hands)+' banked · '+number(n.charlies)+' Charlies · '+number(n.busts)+' busts'],
      ];
      get('article').innerHTML = `<figure>${picture(n)}</figure>
        <h3>${escape(headline(n))}</h3><p>${escape([n.deck,n.clause,n.endless?'Salon beaten':n.venue,n.boss || n.stake].filter(Boolean).join(' · '))}
        ${n.outcome==='lost'?' · '+number(n.take)+' / '+number(n.target):''}</p>
        <dl>${entries.map(([title,value])=>`<dt>${title}</dt><dd>${escape(value)}</dd>`).join('')}</dl>
        ${unsaved.has(n.id)?'<p>Storage full or unavailable. Save this note before closing the tab.</p>':''}`;
    }
    if (all.length) {
      turn(index);
      get('select').onchange = e => turn(Number(e.target.value));
      get('[data-next]').onclick = () => turn(index+1);
      get('[data-prev]').onclick = () => turn(index-1);
      get('.note-stack').onclick = e => {
        const picked = e.target.closest('button');
        if (!picked) return;
        turn(Number(picked.dataset.jump));
        get('[aria-pressed=true]').focus({preventScroll:true});
      };
      get('[data-save]').onclick = () => download(all[index]);
    }
    get('[data-close]').onclick = () => book.close();
    book.onkeydown = e => {
      e.stopPropagation();
      if (e.target.tagName !== 'SELECT' && ['ArrowRight','ArrowLeft'].includes(e.key)) {
        e.preventDefault();
        turn(index+(e.key === 'ArrowRight'?1:-1));
        get('[aria-pressed=true]')?.focus({preventScroll:true});
      }
    };
    book.onclose = () => book.remove();
    book.showModal();
  }
  return {start, earn, hand, settle, finish, stub, open};
})();

;
'use strict';

window.Stationery = (() => {
  const links = document.querySelector('.river-links');
  const history = document.createElement('button');
  history.id = 'titleNotes';
  history.setAttribute('aria-haspopup', 'dialog');
  history.innerHTML = `<svg viewBox="0 0 36 32" aria-hidden="true">
    <path d="M1 7h34v19H1zM1 11q5 0 5-4m24 0q0 4 5 4M1 22q5 0 5 4m24 0q0-4 5-4M6 16h3m18 0h3"/>
    <ellipse cx="18" cy="16.5" rx="5" ry="6.5"/></svg>Banknotes`;
  history.onclick = () => window.Notes?.open();
  links.append(history);

  const eye = `<svg aria-hidden="true" viewBox="-32 -32 64 64" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round">
    <path d="M-28 0Q0-27 28 0Q0 27-28 0ZM0-21V-29M-13-18L-18-25M13-18L18-25M0 21V29M-13 18L-18 25M13 18L18 25"/>
    <path fill="currentColor" stroke="none" fill-rule="evenodd" d="M0-10A10 10 0 1 1 0 10A10 10 0 1 1 0-10ZM-3-6A3 3 0 1 0-3 0A3 3 0 1 0-3-6Z"/>
  </svg>`;
  const [port, starboard] = document.querySelectorAll('#btnBegin i');
  port.innerHTML = eye;
  starboard.innerHTML = '<span>Admit one</span>';
  for (const stub of [port, starboard]) stub.setAttribute('aria-hidden','true');

  function dress(panel, cls) {
    if (cls === 'table-card' && panel.querySelector('.tc-boss')) {
      panel.classList.add('sealed-letter');
      Sound.slide();
    }
    if (cls === 'end-panel' && panel.querySelector('#resultCase')) {
      panel.classList.add('torn-slip');
      Sound.pack();
    }
    if (cls === 'fork-panel') Sound.charm();
  }

  const album = document.getElementById('printRoom');
  new MutationObserver(() => {
    if (album.open) {
      album.querySelector('header small').textContent = 'Collector’s album';
      Sound.flip(true);
    } else Sound.land(.8);
  }).observe(album, {attributes:true, attributeFilter:['open']});
  const modal = document.getElementById('modal');
  new MutationObserver(() => {
    if (modal.classList.contains('on')) return;
    if (modal.querySelector('.sealed-letter')) Sound.pack();
    else if (modal.querySelector('.fork-panel')) Sound.flip(true);
    else if (modal.querySelector('.torn-slip')) Sound.slide();
  }).observe(modal, {attributes:true, attributeFilter:['class']});
  const title = document.getElementById('title');
  new MutationObserver(([change]) => {
    if (title.inert === (change.oldValue !== null)) return;
    if (title.inert) Sound.slide();
    else Sound.fan();
  }).observe(title, {attributeOldValue:true, attributeFilter:['inert']});

  return {dress};
})();

;
'use strict';

// The felt, the ticket and the cashier share one public view of the hand.
// No inspection of the shoe here. Even the count is frozen during a peel.
window.Salon = (() => {
  const root = $('#root'), ticket = $('#handbox'), total = $('#payout');
  const diamonds = $('#diamonds'), hit = $('#btnHit small').firstChild;
  const sub = $('.salon-title small');
  const letters = n => ticketScore(n);
  const button = $('#btnRules');
  button.insertAdjacentHTML('beforeend', '<span class="menu-label">Menu</span>');
  button.title = 'Rules, settings and your seat';
  $('#btnDeck').setAttribute('aria-label','Deck');
  $('#btnSound').setAttribute('aria-label','Toggle sound');
  $('#btnRide b').innerHTML = 'Ride';
  button.setAttribute('aria-label','Menu, rules and settings');
  const drums = document.createElement('div');
  drums.id = 'scoreDrums';
  drums.setAttribute('aria-hidden','true');
  total.after(drums);
  const frame = document.createElement('div');
  frame.className = 'salon-frame';
  $('#cam').append(frame);
  function pulse(pattern) {
    if (window.Settings?.vibration && !document.hidden && navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch {} // A framed game may lack permission.
    }
  }
  // Keep keys, card corners and coin sides in sync with the live physical layout.
  function handed() {
    $('#actions').classList.toggle('reversed', !!window.Settings?.leftHanded);
  }
  window.addEventListener('sevens-controls', handed);
  handed();

  function refresh(live, smoke, n, need) {
    const house = S.stats.express ? 'Express ' + (S.stats.tables + 1) + '/7' : S.match || S.duel ? '' : S.venue < 6 ? 'House ' + ROMAN[S.venue] : 'After hours';
    if (S.screen !== 'shop') txt(sub, [house, $('#vStakes').textContent].filter(Boolean).join('   ✦   '));
    const current = clamp(S.handNo + 1,1,S.handsMax);
    txt('.hands .cap', 'Hand ' + current + ' of ' + S.handsMax);
    html('#handPips', Array.from({length:S.handsMax},(_,i)=>{
      const state = i < current-1 ? 'spent' : i === current-1 ? 'now' : '';
      return `<i class="${state}">${ROMAN[i] || i + 1}</i>`;
    }).join(''));
    const capacity = S.hand?.beyond ? 11 : need;
    if (diamonds.children.length !== capacity) diamonds.innerHTML = '<i></i>'.repeat(capacity);
    Array.from(diamonds.children).forEach((el,i) => el.classList.toggle('on', i < n));
    if (!S.hand || S.hand.row.length <= S.hand.all.length) {
      txt('#remainingCards', S.draw.length + ' in shoe');
    }
    if (scoring) return;
    ticket.classList.remove('register','paid');
    delete root.dataset.win;
    const projected = smoke ? '?' : bankTotal(S.take,live?.total || 0);
    const short = smoke ? null : S.target - projected;
    const wins = !!live && !smoke && short <= 0 && canBankWin();
    ticket.classList.toggle('reached', wins);
    ticket.classList.toggle('has-hand', !!live);
    txt('#predicted', smoke ? '?' : letters(projected));
    txt('#projection .cap', longLocked() ? 'In play' : S.hand?.riding || n >= need ? 'Total' : 'If you stand');
    sizes(Math.max(S.take,live?.total || 0,smoke ? 0 : projected,S.target));
    const target = $('#target').textContent;
    $('#projection').setAttribute('aria-label', 'Projected ' + projected + ' of ' + target);
    const stand = longLocked() ? 'Reach 5 ranks' : !n ? 'Draw a number' : smoke ? 'Reveal hand' :
      short > 999 ? 'Need ' + letters(short) : short > 0 ? letters(short) + (short === 1 ? ' point short' : ' points short') :
      S.match || !canBankWin() ? 'Bank ' + letters(live.total) : 'Win the table';
    txt('#btnStand small span',stand);
    if (!root.dataset.seventh) {
      const label = $('#gSub').textContent;
      hit.nodeValue = !S.hand ? 'Draw one' : S.hand.riding ? 'Riding' :
        n >= need ? 'Charlie' : S.hand.longGuard ? 'Guard ready' : shielded(S.hand) ? 'Insured' :
        !n ? 'First value safe' : label === 'No pair possible' ? 'No pair risk' : label;
    }
    $('#btnHit').setAttribute('aria-label','Hit · ' + hit.nodeValue);
    $('#btnStand').setAttribute('aria-label','Stand · ' + stand);
    if (!busy && S.hand) {
      const newest = S.hand.all.at(-1);
      const name = !newest ? '' : newest.kind === 'num' ? cardName(newest) : SPECIAL[newest.sp]?.name;
      const score = longLocked() ? 'Long Ride, reach five distinct numbers before banking' : smoke ? 'Hand hidden until Stand' : 'Hand pays ' + (live?.total || 0) + '. Projected ' + projected + ' of ' + target;
      txt('#tableReader', ['Hand ' + current + ' of ' + S.handsMax, name, S.hand.beyond ? Beyond.progress(n) : n + ' of ' + need + ' for a Charlie',
        score, $('#gSub').textContent].filter(Boolean).join('. '));
    }
    root.classList.toggle('carrying', !!S.charms.length);
    root.classList.toggle('equipped', !!S.sleeve.length);
    root.classList.toggle('table-terms', !!(S.boss || S.match || window.Passages?.terms() || window.Hollows?.terms()));
    $('#handbox').title = smoke ? 'Score concealed until you stand' : 'Banked score + this hand = your total if you stand. Select This hand for the breakdown.';
  }

  // On a stand the forecast gives way to chips × odds. Move the real
  // bodies with their springs so light and shadows follow every lift.
  let lifted = new Set(), last = 0;
  function lower() {
    for (const b of lifted) {
      b.liftT = 0;
      b.el.classList.remove('counted-card');
    }
    lifted.clear();
  }
  function sizes(peak) {
    ticket.classList.toggle('large', peak >= 10000);
    ticket.classList.toggle('huge', peak >= 1000000);
  }
  // The numbers used for inspection remain plain text. Only spin the
  // wheels whose values changed, rolling through at most three detents.
  function roll(value, duration) {
    const digits = String(value), previous = String(last).padStart(digits.length,'0');
    const wheels = Array.from(drums.children);
    while (wheels.length < digits.length) wheels.unshift(document.createElement('div'));
    while (wheels.length > digits.length) wheels.shift();
    if (drums.childElementCount !== digits.length) drums.replaceChildren(...wheels);
    wheels.forEach((wheel,i) => {
      const end = +digits[i], start = +previous[i];
      if (end === start && wheel.firstChild) return;
      const steps = Math.min(3,(end-start+10)%10);
      const strip = document.createElement('span');
      for (let k=steps;k>=0;k--) {
        const cell = document.createElement('i');
        cell.textContent = (end-k+10)%10;
        strip.append(cell);
      }
      wheel.replaceChildren(strip);
      strip.style.transform = 'translateY(-' + steps + 'em)';
      if (steps && duration) strip.animate([{transform:'translateY(0)'},{transform:strip.style.transform}],
        {duration,easing:'cubic-bezier(.26,.56,.38,1.11)'});
    });
  }
  function openRegister() {
    lower(); last = 0;
    ticket.classList.remove('smoked','reached');
    ticket.classList.add('register');
    txt('#payoutCap','Pays');
    total.dataset.v = 0;
    txt(total,'0');
    drums.replaceChildren();
    if (!quickDeal && !REDUCED) roll(0,0);
  }
  function strike(st, chips, odds, card, charm) {
    lower();
    const pair = st.pair?.map(id => Rack.get(C(id))) || [];
    for (const b of [card,charm,...pair]) {
      if (!b || lifted.has(b)) continue;
      lifted.add(b);
      b.liftT = quickDeal ? .66 : 1.28;
      b.el.classList.add('counted-card');
      if (b !== card && b !== charm) { b.pop(.16,8); b.flash('fire'); }
    }
    const times = st.type === 'xodds';
    const value = Math.min(Number.MAX_SAFE_INTEGER, Math.floor(chips * odds + 1e-9));
    sizes(Math.max(value,chips,odds*10));
    const duration = quickDeal ? 42 : times ? 190 : 90;
    if (!REDUCED && !quickDeal && times) {
      $('#oddsBox').animate([{scale:'1.55',rotate:'-5deg'},{scale:'.91',offset:.52},{scale:'1'}], {duration:230});
    }
    txt(total,letters(value));
    if (value >= 1000000) drums.replaceChildren();
    else if (!quickDeal && !REDUCED) roll(value,duration);
    if (S.take + value >= S.target && S.take + last < S.target) {
      ticket.classList.add('reached');
      root.dataset.win = 'crossed';
      pulse(12);
    } else if (S.take + value < S.target) {
      ticket.classList.remove('reached');
      delete root.dataset.win;
    }
    last = value;
  }
  function payout(value, hot) {
    lower();
    // The register stops showing chips before the chips stream to the bank.
    // The left cell is the destination of the chip stream.
    total.dataset.v = value;
    total.textContent = letters(value);
    delete total._t;
    drums.replaceChildren();
    ticket.classList.remove('register');
    ticket.classList.add('paid');
    sizes(Math.max(bankTotal(S.take,value),S.target));
    txt('#payoutCap','Paid');
    txt('#projection .cap', 'New total');
    txt('#predicted',letters(bankTotal(S.take,value)));
    ticket.classList.toggle('reached',hot);
    root.dataset.win = hot ? value >= S.target * 2 ? 'jackpot' : 'clear' : 'bank';
    if (hot) pulse(value >= S.target * 2 ? [18,38,28,38,32] : [14,32,24]);
  }
  return {refresh, pulse, openRegister, strike, payout};
})();

;
// Side channels run between the first two tables. The boss crossing and
// its bargain stay independent. Only collection commits a reservation.
'use strict';
window.Passages = (() => {
  const legends = {
    star: ['Seven Stars', 'All sevens become Wild. They never pair and keep every finish.'],
    flood: ['High Water', 'Lose every 11, even marked ones. Each number pays +2 chips.'],
    mirror: ['Looking Glass', 'Pairs pay +5 chips each. A third match busts. Wilds never match.'],
    wick: ['Short Wick', 'Each table burns your highest plain number for +0.15 odds permanently. Stops after 10 burns or at 30 cards.']
  };
  const names = { quay:'The quay', mask:'The Mask', rapids:'The rapids' };
  const eligible = g => !!g?.stats && !g.match && !g.duel && !g.stats.express;
  const legend = g => eligible(g) && g.stats.legend;
  const triples = (game = S) => legend(game) === 'mirror';
  const isLegend = id => typeof id === 'string' && Object.hasOwn(legends, id);
  const path = id => isLegend(id) ? 'rapids' : id;
  const channel = (g, venue = g.venue, table = g.table) =>
    eligible(g) && table === 1 && g.stats.channel?.venue === venue ? g.stats.channel.pick : null;
  const goal = (pick, base) => Math.ceil(base * ({rapids:140, mask:115}[path(pick)] || 100) / 100);
  const target = (venue, table, base) => goal(channel(S,venue,table), base);
  const odds = g => (g.stats.burns || 0) * 15 / 100;

  function prepare() {
    if (legend(S) !== 'wick' || S.round.burn || S.stats.burns >= 10 || S.deck.length <= 30) return;
    let card;
    for (const c of S.deck) {
      if (c.rank && !c.enh && (!card || c.rank > card.rank)) card = c;
    }
    if (!card) return;
    S.round.burn = card.rank;
    S.deck.splice(S.deck.indexOf(card), 1);
    S.stats.burns = (S.stats.burns || 0) + 1;
  }
  function score(game, hand, push) {
    const nums = hand.nums;
    if (!nums.length || !eligible(game)) return;
    const id = legend(game);
    if (id === 'mirror') {
      const seen = new Set();
      for (const c of nums) {
        if (isWild(c)) continue;
        if (seen.has(c.rank)) push({from:legends[id][0], card:c, type:'chips', val:5});
        seen.add(c.rank);
      }
    }
    if (id === 'flood') push({from:legends[id][0], type:'chips', val:nums.length * 2});
    if (id === 'wick' && odds(game)) push({from:legends[id][0], type:'odds', val:odds(game)});
    if (channel(game) === 'mask') push({from:names.mask, type:'xodds', val:nums.length === 3 ? 2 : .5});
  }
  function tip(c) {
    if (c.wildSeven) return ' Wild seven. Never pairs.';
    if (legend(S) === 'flood') return ' High Water adds 2 chips.';
    if (triples() && !isWild(c)) return ' Pair +5 chips. Triples bust.';
    return '';
  }
  function deckLine() {
    const id = legend(S);
    if (!id) return '';
    const rule = id === 'wick' ? (S.round.burn ? 'Burned a ' + S.round.burn + ' · ' : '') + '+' + odds(S) + ' odds so far.'
      : legends[id][1];
    return `<div class="passage-line"><b>${legends[id][0]}</b> · ${rule}</div>`;
  }
  function terms() {
    const pick = channel(S, S.venue, S.shop ? S.table + 1 : S.table);
    if (!pick) return '';
    const line = pick === 'mask' ? 'Mask · 3 numbers ×2, else ×½. Win +$5.' :
      pick === 'quay' ? 'Quay · $2 paid. Usual rules.' :
      'Rapids · Win ' + (isLegend(pick) ? legends[pick][0] + ' for this run.' : '+$8.');
    return S.shop ? `<span class="p-preview">${line}</span>` : line;
  }

  const fork = () => !S.rehearsal && eligible(S) && !S.endless && S.venue < 6 && S.table === 0 && S.take >= S.target;
  const prize = () => !S.rehearsal && S.take >= S.target && channel(S);
  function receipt() {
    if (fork()) return '<button class="h-invite p-invite" type="button"></button>';
    const id = prize();
    if (!id || id === 'quay') return '';
    if (isLegend(id)) return `<strong>Legendary · ${legends[id][0]}</strong>On collection, for this run. ${legends[id][1]}`;
    return `<strong>${names[id]} cleared</strong>Bonus included in your total.`;
  }
  function cash() {
    if (fork() && S.round.channel === 'quay') return 2;
    const id = prize();
    return id === 'mask' ? 5 : id === 'rapids' ? 8 : 0;
  }
  function depart() {
    if (S.rehearsal || !eligible(S)) return 0;
    const extra = cash();
    if (fork() && S.round.channel) S.stats.channel = { venue:S.venue, pick:S.round.channel };
    const id = prize();
    if (id) {
      if (isLegend(id)) {
        S.stats.legend = id;
        if (id === 'star') for (const c of S.deck) { if (c.rank === 7) c.wildSeven = true; }
        if (id === 'flood') S.deck = S.deck.filter(c => c.rank !== 11);
      }
      delete S.stats.channel;
    }
    return extra;
  }

  function invite(total, reward, {sheet, card, lead, closeTag}) {
    if (!fork() && !prize()) return;
    const button = $('#modalPanel .p-invite');
    function update() {
      const pick = S.round.channel, extra = cash(), amount = total + extra;
      if (button) {
        button.classList.toggle('accepted', !!pick);
        button.innerHTML = !pick ? '<strong>Choose a detour</strong>Cash, a masked dealer or the rapids ›'
          : `<strong>${names[path(pick)]}</strong>${isLegend(pick) ? legends[pick][0] : termsFor(pick)} · Change ›`;
      }
      const tabs = $('#modalPanel .panel-btns').children;
      tabs[0].textContent = 'Collect $' + amount + ' & visit lounge';
      tabs[1].textContent = 'Collect $' + amount + ' & skip lounge';
      $('#modalPanel .ledger .tot b').textContent = '$' + amount;
      $('#modalPanel .ledger .tot span').textContent = (extra ? 'Incl. $' + extra + ' bonus' : 'Total') + ' · purse $' + S.cash + ' → $' + (S.cash + amount);
    }
    const termsFor = id => id === 'quay' ? '+$2 now' : id === 'mask' ? 'Win +$5' : 'Win +$8';
    update();
    if (!button) return;
    button.onclick = () => {
      const page = sheet('channel', () => page.close());
      const base = tableTarget(S.venue, 1, null);
      function show(prizes) {
        const route = (id,text,sign,kind) => card(id, names[id], 'Beat ' + goal(id,base) + '. ' + text, sign, kind);
        const tickets = prizes ? Object.entries(legends).map(([id,[name,rule]]) => {
          const n = S.deck.filter(c => c.rank === (id === 'star' ? 7 : 11)).length;
          const sign = id === 'star' ? n + ' sevens' : id === 'flood' ? n + ' elevens lost' : id === 'mirror' ? 'Triples bust' : 'Up to +1.5 odds';
          return card(id,name,rule,sign,'',id === 'star' && !n);
        }).join('') :
          route('quay','Keep the usual rules.',termsFor('quay')) +
          route('mask','Exactly 3 numbers pay ×2 odds. All other hands pay half.',termsFor('mask'),'masked') +
          route('rapids','Usual rules, 40% higher target.',legend(S) ? termsFor('rapids') : 'Pick a legendary deck','night');
        page.innerHTML = `<div class="h-body">${closeTag}<div class="h-copy">
          ${prizes ? lead('The rapids · Beat ' + goal('rapids',base), 'Choose your prize') :
            lead('High stakes · ' + VENUES[S.venue].name,'Three ways upriver')}
          <p>${prizes ? 'Win the next table to transform your deck for the rest of this run. One transformation per run.' :
            'Free passage for the next table only. You can change course until you collect.'}</p>
          <div class="h-routes ${prizes ? 'p-prizes' : ''}">${tickets}</div>
          <button class="h-ferry" data-course="${prizes ? 'back' : 'none'}">${prizes ? '‹ Back to the river' : 'No detour · Beat ' + base + ' · No bonus'}</button>
          </div></div>`;
        page.scrollTop = 0;
        page.querySelector('.h-route:enabled').focus({preventScroll:true});
      }
      page.onclick = e => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const act = btn.dataset.course;
        if (!act || !Seat.owns()) return page.close();
        if (act === 'back' || (act === 'rapids' && !legend(S))) {
          Sound.click(); return show(act === 'rapids');
        }
        if (act === 'none') delete S.round.channel;
        else S.round.channel = act;
        if (Seat.capture('cashier',reward)) { Sound.stamp(); update(); }
        page.close();
      };
      show(false);
      page.showModal();
    };
  }
  function valid({stats,round,deck,venue,table}) {
    const ok = id => typeof id === 'string' && (isLegend(id) ? !stats.legend : id === 'mask' || id === 'quay' || (id === 'rapids' && stats.legend));
    if (stats.legend != null && !isLegend(stats.legend)) return false;
    if (stats.burns != null && !(stats.legend === 'wick' && Number.isInteger(stats.burns) && stats.burns >= 0 && stats.burns <= 10)) return false;
    if (round.burn != null && !(stats.legend === 'wick' && Number.isInteger(round.burn) && round.burn >= 1 && round.burn <= 11)) return false;
    if (round.channel != null && (table !== 0 || !ok(round.channel))) return false;
    if (stats.channel && (table > 1 || stats.channel.venue !== venue || !ok(stats.channel.pick))) return false;
    return deck.every(c => !!c.wildSeven === (stats.legend === 'star' && c.rank === 7));
  }
  return { valid, triples, score, prepare, target, terms, tip, deckLine, receipt, invite, depart };
})();

;
'use strict';

// Round terms belong to the seat. In particular a reload must not deal the
// opposing hand twice or resolve an Insurance card before it thaws.
window.HighHouse = (() => {
  const circuit = g => !g.duel && !g.match && !g.stats?.express;
  const salon = () => S.venue === 5 && bossIs('dark') && !S.endless;
  const sum = cards => cards.reduce((value, card) => value + card.rank, 0);
  const straight = nums => {
    const ranks = new Set(nums.map(c => c.rank));
    return nums.some(c => ranks.has(c.rank + 1) && ranks.has(c.rank + 2));
  };
  const toll = nums => sum(nums.filter(c => c.rank <= 4));
  const phase = g => Math.min(g.handNo, 2);
  const canFinish = g => !g.round?.showdown || phase(g) === 2;
  const lockOpen = (nums, pick) => nums.length >= 3 && nums.at(-1).rank % 2 === pick;
  const rules = {
    toll:'1–4 lose face value. Three consecutive ranks in any order refund it.',
    moth:'Specials freeze until you draw a safe number.',
    miser:'One fewer hand. Bank three odd numbers for ×1.5.',
  };
  function rule(boss,venue) {
    return boss.id === 'dark' && venue === 5 ?
      'Three phases. Face the dealer, break the lock, then bank the target in phase III.' : rules[boss.id];
  }
  function valid({round,stats,handNo,boss,venue,hand}) {
    if (stats.reprieve != null && !['cash','charm','deck'].includes(stats.reprieve)) return false;
    const {showdown:d,frozen} = round;
    if (frozen != null && (boss !== 'moth' || !Array.isArray(frozen) ||
        new Set(frozen).size !== frozen.length || hand && !frozen.every(id => hand.row.includes(id) &&
          !hand.specials.includes(id) && !hand.wards.includes(id)))) return false;
    return !d || (boss === 'dark' && venue === 5 && Array.isArray(d.dealer) &&
      d.dealer.length === (handNo < 2 ? 3 : 4) && (handNo < 1 || [0,1].includes(d.pick)) &&
      d.dealer.every(c => Number.isInteger(c.rank) && c.rank >= 4 && c.rank <= 11 && SUITS.includes(c.suit)));
  }

  // One new condition each house. Once all three are live, their
  // multipliers keep growing in rotation as the targets climb.
  const watches = [
    ['Four deep', '4+ numbers', n => n.length >= 4],
    ['Last light', 'End odd', n => n.at(-1).rank % 2 === 1],
    ['Staircase', 'Straight of 3', straight],
  ];
  function watchesAt(venue) {
    return watches.slice(0,venue - 5).map(([from,label,test],i) => ({
      from, label, test, val:2 ** Math.ceil((venue - 5 - i) / 3)
    }));
  }
  function score(g, H, push) {
    const nums = H.nums;
    if (!circuit(g) || !nums.length) return;
    const multiply = (from,val) => push({from,type:'xodds',val});
    if (g.boss?.id === 'toll' && toll(nums) && straight(nums)) {
      push({from:'Toll refund',type:'chips',val:toll(nums)});
    }
    if (g.boss?.id === 'miser' && nums.filter(c => c.rank % 2).length >= 3) multiply('Balanced books',1.5);
    const showdown = g.round?.showdown;
    if (showdown) {
      if (phase(g) === 1) {
        if (!lockOpen(nums,showdown.pick)) multiply('House cut',.5);
      } else if (sum(nums) > sum(showdown.dealer)) multiply('Beat the House',phase(g) ? 2 : 1.5);
    }
    if (g.endless && g.venue >= 6) {
      for (const w of watchesAt(g.venue)) if (w.test(nums)) multiply(w.from,w.val);
    }
  }

  function ticket() {
    if (!circuit(S)) return;
    const panel = $('#modalPanel');
    if (S.boss && rule(S.boss,S.venue)) panel.querySelector('.tc-boss p').textContent = rule(S.boss,S.venue);
    if (salon()) {
      const blitz = panel.querySelector('[data-gambit="blitz"]');
      if (blitz && S.handsMax <= 3) {
        blitz.disabled = true;
        blitz.querySelector('span').textContent = 'Needs four hands';
      }
    }
    if (S.endless && S.venue >= 6) {
      panel.querySelector('.flav').textContent = 'Stack odds · ' + watchesAt(S.venue).map(w => w.label+' ×'+w.val).join(' · ');
    }
  }
  function prepare() {
    if (!circuit(S) || S.rehearsal || !salon()) return;
    S.round.showdown = {dealer:[]};
    S.handsMax = S.handsLeft = Math.max(S.handsMax,3);
  }
  // A separate pack of unique ranks leaves the player's shoe and Peek intact.
  function deal(count) {
    return shuffle([4,5,6,7,8,9,10,11], n => Math.floor(tableRoll('salon') * n))
      .slice(0,count).map((rank,i) => ({rank,suit:SUITS[(rank+i)%4]}));
  }
  function face(cards) {
    return '<div class="hh-cards">' + cards.map((c,i) =>
      `<span class="s-${c.suit}" style="--i:${i}">${c.rank}<i class="pip"></i></span>`
    ).join('')+'</div>';
  }
  async function beginHand() {
    if (!circuit(S)) return;
    if (bossIs('moth')) S.round.frozen = [];
    const d = S.round.showdown;
    if (!d || S.handNo > 2) return;
    const n = phase(S), lock = n === 1;
    if (!lock) d.dealer = deal(n ? 4 : 3);
    const remaining = Math.max(0,S.target-S.take);
    const reminder = n === 0 ? 'All three phases count toward the target.' :
      n === 1 ? 'The lock lasts one hand. Choose your key.' :
      remaining ? 'Bank '+remaining.toLocaleString()+' more points to win. Spare hands still count.' :
      'Target reached. Bank a hand to finish.';
    const terms = lock ? 'Keep three or more numbers. End on an odd or even number as chosen below to reclaim your odds.' :
      'Beat '+sum(d.dealer)+' in face values alone for ×'+(n ? 2 : 1.5)+' odds. A tie or lower pays normally.';
    const title = ['The House draws','The House takes half','The final draw'][n];
    Sound.heartbeat();
    const choice = await modal(`<div class="nm-caption">The Grand Salon · ${ROMAN[n]} of III</div>
      <h2>${title}</h2><div class="nm-terms">${lock ? '<div class="hh-key"><svg '+suitSvg('key')+'</svg></div><strong>Half odds this hand</strong>' :
        face(d.dealer)+'<strong>Dealer stands on '+sum(d.dealer)+'</strong>'}
      <span>${terms}</span></div><p>${reminder}</p>`,
      lock ? [['End odd',1,'primary'],['End even',0,'']] : [['Play the hand',true,'primary']],
      'nm-bargain hh-phase');
    if (lock) d.pick = choice;
    Sound.slide();
  }
  function cleared() {
    if (!S.round?.showdown) return true;
    // High Wire can charge a second hand for a bust. It can consume a
    // spare, but never remove a required phase from a three-hand ticket.
    if (!canFinish(S)) {
      S.handsLeft = Math.max(S.handsLeft,2 - S.handNo);
      return false;
    }
    return !S.round.history.at(-1)?.bust;
  }

  function freeze(b,c) {
    if (!bossIs('moth') || !circuit(S)) return false;
    S.hand.all.push(c);
    (S.round.frozen ||= []).push(c.id);
    b.el.classList.add('dead');
    Pop.badge('Frozen',b.x,b.y - CH*.62,'ward');
    Sound.deny();
    render();
    return true;
  }
  async function landed() {
    if (!circuit(S)) return;
    const H = S.hand, nums = H.nums;
    if (bossIs('toll') && toll(nums) && straight(nums) &&
        (nums.at(-1).rank <= 4 || !straight(nums.slice(0,-1)))) {
      Sound.chips(3);
      toast('Toll refunded · +'+toll(nums)+' chips');
    }
    if (!bossIs('moth') || !S.round.frozen?.length) return;
    for (const id of S.round.frozen.splice(0)) {
      const c = H.row.find(x => x.id === id), b = Row.get(id);
      if (!c || !b) continue;
      b.el.classList.remove('dead','hh-ice');
      b.pop(.2,5); b.flash(); Sound.special(c.sp);
      H.specialCount++;
      (c.sp === 'ward' ? H.wards : H.specials).push(c);
      await specialAct(b,c,b.x,b.y);
      if (C('sparkwing')) fireCharm('sparkwing','+0.5 odds','odds');
    }
  }

  function render() {
    if (!circuit(S) || S.screen !== 'play' || !S.round || S.rehearsal) return;
    // The base renderer caches the printed rule. Invalidate its copy
    // when replacing text so later Express stops never inherit an edit.
    if (!S.endless && !S.round.showdown && !rules[S.boss?.id]) return;
    const box = $('#vBoss'), nums = S.hand?.nums || [], d = S.round.showdown;
    box._h = null;
    if (S.boss && rules[S.boss.id]) box.querySelector('p').textContent = rules[S.boss.id];
    if (d && S.handNo >= 0) {
      const n = phase(S);
      box.querySelector('b').textContent = ['I · Opening draw','II · The lock','III · Final draw'][n];
      box.querySelector('p').textContent = n === 1 ?
        (lockOpen(nums,d.pick) ? 'Full odds' : 'Half odds')+' · 3+ numbers ending '+(d.pick ? 'odd' : 'even') :
        'You '+sum(nums)+' vs '+sum(d.dealer)+(sum(nums) > sum(d.dealer) ? ' · Won ×' : ' · Beat it for ×')+(n ? 2 : 1.5);
    } else if (bossIs('moth') && S.round.frozen?.length) {
      for (const id of S.round.frozen) Row.get(id)?.el.classList.add('hh-ice');
      box.querySelector('p').textContent = S.round.frozen.length+' frozen · Draw a safe number to thaw.';
    } else if (bossIs('toll') && toll(nums)) {
      box.querySelector('p').textContent = straight(nums) ? 'Straight · +'+toll(nums)+' chips returned' :
        toll(nums)+' chips held · Make a straight of three.';
    }
    if (S.endless && S.venue >= 6) {
      $('#root').classList.add('table-terms');
      const list = watchesAt(S.venue).map(w => (nums.length && w.test(nums) ? '✓ ' : '')+w.label+' ×'+w.val);
      if (!S.boss) box.replaceChildren();
      const badge = document.createElement('span');
      badge.className = 'hh-watch';
      badge.textContent = list.join(' · ');
      (box.querySelector('div') || box).append(badge);
    }
  }

  async function escape() {
    if (!circuit(S) || S.rehearsal || bossIs('devil') || S.stats.reprieve || S.handsMax >= 7 || S.handsLeft > 0 ||
        S.venue < 3 || !S.table || S.take < S.target*.75) return false;
    const value = k => CHARM[k.id].cost + (k.inlay ? 12 : 0);
    const prize = S.charms.filter(k=>!protectedCharm(k)).sort((a,b) => value(b)-value(a))[0];
    const buttons = [];
    if (prize) buttons.push(['Lose '+CHARM[prize.id].name,'charm','']);
    if (S.cash >= 5) buttons.push(['Pay all $'+S.cash,'cash','']);
    buttons.push(['Add four 1s to deck','deck',''],['Accept defeat',null,'hh-pass']);
    const left = S.target - S.take;
    Sound.heartbeat();
    const offer = modal(`<div class="nm-caption">Once per run</div><h2>One more hand</h2>
      <div class="nm-terms"><strong>${left > 0 ? left.toLocaleString()+' points short' : 'Bank a hand to win'}</strong>
      ${S.take.toLocaleString()} banked · Target ${S.target.toLocaleString()}</div>
      <p>Choose one price to stay. The cost is permanent, even if you win. Added 1s go into the discards now.</p>`,
      buttons,'nm-bargain hh-escape');
    // A lingering Enter press from Stand must never sign away a run.
    const heading = $('#modalPanel h2');
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
    const price = await offer;
    if (!price) return false;
    S.stats.reprieve = price;
    if (price === 'charm') {
      S.charms.splice(S.charms.indexOf(prize),1);
      Rack.get(prize)?.fall(); Rack.delete(prize);
      layoutRack();
      if (prize.id === 'heron') S.peeks = Math.max(0,S.peeks-2);
    } else if (price === 'cash') S.cash = 0;
    else for (const suit of SUITS) {
      const c = mkN(1,suit);
      S.deck.push(c); S.discard.push(c);
    }
    S.handsMax++;
    S.handsLeft = 1;
    Sound.stamp();
    return true;
  }
  return {rule,valid,score,ticket,prepare,beginHand,canFinish,cleared,freeze,landed,render,escape};
})();

;
'use strict';

// Each stamp earns one permanent choice while it remains on this rack.
// A score preview must never advance a goal or spend a streak.
window.Mastery = (() => {
  const campaign = g => g && !g.duel && !g.match;
  const canChoose = g => g.screen === 'shop' || (g.screen === 'play' && g.stats?.express && g.hand);
  const cap = k => k?.path === 'inferno' ? 16 : 10;
  const branch = (name, desc, type, value) => ({name, id:name.toLowerCase().replaceAll(' ', '-'), desc, type, value});
  const chips = (name, desc, value) => branch(name, desc, 'chips', value);
  const odds = (name, desc, value) => branch(name, desc, 'odds', value);
  const mult = (name, desc, value) => branch(name, desc, 'xodds', value);
  const count = (h, test) => h.nums.filter(test).length;
  const same = h => h.nums.length - new Set(h.nums.map(c => c.suit)).size;
  const craft = h => count(h,c => c.enh) + (h.specialCount || 0);
  const run = h => {
    const ranks = new Set(h.nums.map(c => c.rank));
    return [...ranks].some(r => ranks.has(r+1) && ranks.has(r+2));
  };

  const families = {
    Suit:[
      chips('Livery', '+5 chips per repeated suit, after the first of each.', h => same(h)*5),
      odds('Prism', '+1.25 odds with at least three suits.', h => new Set(h.nums.map(c => c.suit)).size >= 3 && 1.25)
    ],
    Rank:[
      chips('Small Change', '+4 chips per number from 1 to 5.', h => count(h,c => c.rank <= 5)*4),
      odds('Crown', '+0.4 odds per number from 8 to 11.', h => count(h,c => c.rank >= 8)*.4)
    ],
    Pocket:[
      chips('Keepsake', '+12 chips on a hand started from the pocket.', h => h.fromPocket && 12),
      mult('Dead Drop', '×1.5 on a pocket start with 4+ numbers.', h => h.fromPocket && h.nums.length >= 4 && 1.5)
    ],
    Ride:[
      chips('Saddle', '+9 chips with 3 or more numbers.', h => h.nums.length >= 3 && 9),
      mult('Gallop', '×1.4 on a successful Ride or Call.', h => h.ride && 1.4)
    ],
    Guard:[
      odds('Sentinel', '+0.65 odds while holding Insurance.', h => h.wards?.length && .65),
      chips('Reprieve', '+18 chips after saving a pair this hand.', h => h.saved && 18)
    ],
    Cash:[
      odds('Dividend', '+0.25 odds per $10 held, up to +1.', (_,g) => Math.min(4, Math.floor(g.cash/10))*.25),
      chips('Pawnshop', '+10 chips with less than $10.', (_,g) => g.cash < 10 && 10)
    ],
    Grit:[
      chips('Bruiser', '+8 chips per earlier bust this table, up to +24.', (_,g) => Math.min(g.round?.busts || 0,3)*8),
      mult('Showdown', '×1.5 on your last hand.', (_,g) => g.handsLeft === 1 && 1.5)
    ],
    Growth:[
      chips('Sapling', '+2 chips per number, up to +10.', h => Math.min(h.nums.length,5)*2),
      mult('Giant', '×1.5 with at least 5 numbers.', h => h.nums.length >= 5 && 1.5)
    ],
    Echo:[
      chips('Refrain', 'Add the first number’s value again in chips.', h => h.nums[0].rank),
      odds('Arpeggio', '+1.5 odds with three consecutive values.', h => run(h) && 1.5)
    ],
    Craft:[
      chips('Filigree', '+6 chips per enhanced number.', h => count(h,c => c.enh)*6),
      odds('Stagecraft', '+0.6 odds per special dealt.', h => (h.specialCount || 0)*.6)
    ],
    Streak:[
      branch('Inferno', 'Raise the cap to 16 stands for +4.8 odds. A bust still clears it.'),
      branch('Embers', 'Keep half your streak on a bust, rounded up.'),
      mult('Wildfire', 'Spend 3+ stands for ×2 this hand. Keep the bonus through payout, then reset.',
        (_,g,k) => k.burn && k.n >= 3 && 2)
    ],
    Short:[
      odds('Quick Draw', '+0.6 odds with one or two numbers.', h => h.nums.length <= 2 && .6),
      chips('Long Game', '+12 chips with four or more numbers.', h => h.nums.length >= 4 && 12)
    ],
    Time:[
      chips('Overture', '+14 chips on the first hand of each table.', (_,g) => g.handNo === 0 && 14),
      odds('Curtain', '+1 odds with two or fewer hands left.', (_,g) => g.handsLeft <= 2 && 1)
    ],
  };

  // Ordinary scoring charms advance once per hand in which they contribute.
  // Utility charms instead train on the plays their family encourages.
  const goals = new Map();
  function goal(ids, family, target, text, test) {
    const spec = {family,target,text,test};
    for (const id of ids.split(' ')) goals.set(id,spec);
    return spec;
  }
  const trigger = (h,g,k,r,bust) => !bust && r.steps.some(s =>
    s.charm === k.id && !s.evolution && s.from !== 'Gilt' && !s.pair && s.val > (s.type === 'xodds' ? 1 : 0));
  const bank = test => (h,g,k,r,bust) => !bust && test(h,g);
  const active = 'Bank hands that trigger this charm';
  goal('hotstreak','Streak',10,'Stand ten times in total',bank(() => true));
  goal('ash bellows martingale afterglow','Grit',3,'Bust three times',(_,g,k,r,bust) => bust);
  goal('spareward twin','Guard',2,'Save a pair in two hands',h => h.saved);
  goal('firstlight','Time',3,active,trigger);
  goal('lastcandle key','Time',3,'Bank with two or fewer hands left',bank((h,g) => g.handsLeft <= 2));
  goal('runofthree','Echo',2,active,trigger);
  goal('roulette eleventh','Rank',3,active,trigger);
  goal('echo mothjar','Echo',6,active,trigger);
  goal('oddwick evenkeel lowlamps beacon','Rank',5,active,trigger);
  goal('ascetic tinderbox','Short',6,active,trigger);
  goal('luckycoin','Short',3,'Land Heads three times',trigger);
  goal('sparkwing','Craft',3,active,trigger);
  goal('bell','Ride',2,'Win two Rides or Calls',bank(h => h.ride));
  goal('heron','Pocket',3,'Bank a pocket start or 4+ numbers',bank(h => h.fromPocket || h.nums.length >= 4));
  goal('purse compcard bookie goldenhour','Cash',4,'Bank with $10 or more',bank((h,g) => g.cash >= 10));
  goal('brinkman longfuse sevensong sixth kindling','Growth',4,'Bank at least four numbers',bank(h => h.nums.length >= 4));

  const fallback = {
    Suit:['two cards of a suit',h => same(h)],
    Rank:['three consecutive values',run],
    Pocket:['a pocket start',h => h.fromPocket],
    Ride:['a successful Ride or Call',h => h.ride],
    Guard:['a saved pair',h => h.saved],
    Cash:['$15 or more',(_,g) => g.cash >= 15],
    Grit:['a prior bust this table',(_,g) => g.round?.busts],
    Growth:['four or more numbers',h => h.nums.length >= 4],
    Echo:['four or more numbers',h => h.nums.length >= 4],
    Craft:['a special or enhanced number',craft],
  };
  function spec(k) {
    if (goals.has(k.id)) return goals.get(k.id);
    const family = window.Orchestra?.tags(k.id)?.[0] || 'Rank';
    const [text, test] = fallback[family] || fallback.Rank;
    return goal(k.id, families[family] ? family : 'Rank', 4, 'Bank with this charm scoring or with ' + text,
      (h,g,k,r,bust) => !bust && (trigger(h,g,k,r,bust) || test(h,g)));
  }
  const choices = k => families[spec(k).family];
  const chosen = k => k.path && choices(k).find(p => p.id === k.path);
  const level = k => k.mastery ?? (k.id === 'hotstreak' ? k.n || 0 : 0);
  const earned = k => level(k) >= spec(k).target;
  const ready = k => !k.path && earned(k);
  const valid = k => (k.mastery === undefined || (Number.isInteger(k.mastery) && k.mastery >= 0 && k.mastery <= spec(k).target)) &&
    (k.path === undefined || (earned(k) && !!chosen(k))) &&
    (k.burn === undefined || (k.path === 'wildfire' && k.n >= 3 && k.burn === true));

  function score(g,h,push,busted) {
    if (!campaign(g) || busted || !h.nums.length) return;
    for (const k of g.charms) {
      const path = chosen(k);
      if (!path?.value) continue;
      const val = path.value(h,g,k);
      if (val > 0) push({charm:k.id, from:path.name, evolution:true, type:path.type, val});
    }
  }

  function streak(k,bust) {
    let text, kind = 'odds';
    if (k.burn) {
      k.n = 0;
      delete k.burn;
      text = 'Wildfire spent';
    } else if (bust && k.n) {
      k.n = k.path === 'embers' ? Math.ceil(k.n/2) : 0;
      text = k.n ? 'Embers · +' + fmt(.3*k.n) : 'Put out';
      if (!k.n) kind = 'bad';
    } else if (!bust && k.n < cap(k)) {
      k.n++;
      text = k.n === cap(k) ? 'Maximum · +' + fmt(.3*k.n) + ' odds' : '+0.3 odds';
    }
    return text && {text,kind};
  }
  function settle(g,h,r,bust) {
    for (const k of g.charms) {
      if (globalThis.Croupiers?.disabled(g,k)) continue;
      let unlocked = false;
      if (campaign(g) && !k.path) {
        const plan = spec(k);
        const n = level(k);
        k.mastery = Math.min(plan.target, n + Number(!!plan.test(h,g,k,r,bust)));
        unlocked = n < plan.target && ready(k);
      }
      const change = k.id === 'hotstreak' && streak(k,bust);
      if (g === S) {
        mark(k);
        if (unlocked) fireCharm(k.id,g.stats?.express ? 'Evolve in rack' : 'Evolve in lounge','cash');
        else if (change) fireCharm(k.id, change.text, change.kind);
      }
    }
  }
  function voidHand(g) {
    const k = g.charms.find(k => k.burn);
    if (k) { streak(k,true); mark(k); }
  }

  function label(k) {
    if (!campaign(S)) return '';
    const path = chosen(k);
    if (path) return k.burn ? 'Wildfire ×2' : path.name;
    return ready(k) ? 'Evolve' : level(k) + '/' + spec(k).target;
  }
  function tip(k) {
    if (!campaign(S) || !S.charms.includes(k)) return '';
    const path = chosen(k);
    return '<u><strong>' + label(k) + '</strong> · ' + (path ? path.desc :
      ready(k) ? (S.stats?.express ? 'Choose a path in your rack.' : 'Choose a path in the lounge rack.') : spec(k).text + '.') + '</u>';
  }
  function mark(k) {
    const el = Rack.get(k)?.el;
    if (!el || !campaign(S)) return;
    if (k.path || ready(k)) el.dataset.mastery = k.burn ? 'burn' : k.path ? 'grown' : 'ready';
    else delete el.dataset.mastery;
  }

  function panel(k) {
    if (!campaign(S) || !S.charms.includes(k)) return '';
    const path = chosen(k);
    if (path) {
      const burn = path.id === 'wildfire' && S.screen === 'play';
      return `<div class="ms-panel"><div class="ms-line">✦ ${label(k)}</div>${path.desc}
        ${burn ? `<button class="ms-commit" data-burn aria-pressed="${!!k.burn}" ${k.n < 3 ? 'disabled' : ''}>
          ${k.burn ? 'Cancel Wildfire' : k.n < 3 ? 'Build a streak · ' + k.n + '/3' : 'Spend ' + k.n + ' stands · ×2'}</button>` : ''}
        </div>`;
    }
    const plan = spec(k), open = ready(k) && canChoose(S);
    const title = open ? 'Choose one path · Free' : ready(k) ? 'Evolve in the lounge' : 'Mastery · ' + label(k);
    const paths = choices(k).map(p => {
      const body = `<strong>${p.name}</strong> ${p.desc}`;
      return open ? `<button data-path="${p.id}" aria-pressed="false">${body}</button>` : `<div>${body}</div>`;
    }).join('');
    return `<div class="ms-panel">
      <div class="ms-line">${title}</div>
      ${ready(k) ? 'The choice stays with this charm.' : `${plan.text}.
      <div class="ms-meter" aria-hidden="true">${Array.from({length:plan.target}, (_,i) => i < level(k) ? '<i class="earned"></i>' : '<i></i>').join('')}</div>`}
      <div class="ms-paths">${paths}</div>
      ${open ? '<button class="ms-commit" disabled>Pick a path</button>' : ''}
    </div>`;
  }
  function wire(container,k,refresh) {
    const apply = container.querySelector('.ms-commit');
    if (!apply) return;
    const buttons = container.querySelectorAll('[data-path]');
    let pick;
    buttons.forEach(btn => {
      btn.onclick = () => {
        pick = choices(k).find(p => p.id === btn.dataset.path);
        buttons.forEach(b => b.setAttribute('aria-pressed',String(b === btn)));
        apply.disabled = false;
        apply.textContent = 'Evolve · ' + pick.name;
        Sound.click();
      };
    });
    apply.onclick = () => {
      if (!campaign(S) || busy || pulling || scoring || !S.charms.includes(k)) return;
      if (pick && canChoose(S) && ready(k)) {
        // Older saved racks can qualify from their current streak alone.
        k.mastery = spec(k).target;
        k.path = pick.id;
      } else if (S.screen === 'play' && S.hand && k.path === 'wildfire' && k.n >= 3) {
        if (k.burn) delete k.burn;
        else k.burn = true;
      } else return;
      Sound.charm();
      refresh();
      Seat.capture(S.screen);
      container.querySelector('[data-burn]')?.focus({preventScroll:true});
    };
  }
  return {score, settle, voidHand, valid, cap, ready, panel, wire, label, tip, mark};
})();

;
'use strict';

// A single ticket lasts seven stops. Keep the itinerary on the run so a
// preview and the score count always use the same conductor and multiplier.
window.Express = (() => {
  const key = 'sevens.express.v1';
  let best = 0;
  function records() {
    try {
      const saved = Number(localStorage.getItem(key));
      if (Number.isSafeInteger(saved)) best = Math.max(best,saved);
      if (localStorage.getItem(key + '.won')) ticket.classList.add('xp-gilt');
    } catch {}
    ticket.title = best ? 'Express best · ' + number(best) : 'Seven tables · One sitting';
  }
  const fares = [70, 105, 145, 180, 230, 310, 410];
  const factor = i => 2 ** (i + 1);
  const number = n => n.toLocaleString();
  const stamps = [
    ['Short hop','1–3 numbers', h => h.nums.length <= 3],
    ['Long haul','4+ numbers', h => h.nums.length >= 4],
    ['Signal fire','Any Flame', h => h.nums.some(c => c.suit === 'flame')],
    ['Toll gate','Any Coin', h => h.nums.some(c => c.suit === 'coin')],
    ['Full steam','Any Ride', h => h.ride],
    ['First class','A 10 or 11', h => h.nums.some(c => c.rank >= 10)],
    ['Observation car','Any Eye', h => h.nums.some(c => c.suit === 'eye')],
    ['Private cabin','Any Key', h => h.nums.some(c => c.suit === 'key')],
    ['Mail train','Any special', h => h.specialCount > 0],
  ];
  const engine = `<svg aria-hidden="true" viewBox="0 0 104 72" fill="currentColor">
    <path d="M4 22H47V27H44V38H71L68 22H83L80 38H87V50H91L100 63H85Q85 45 74 46L34 45Q20 44 18 56H7V49H13V27H4ZM19 27V39H35V27Z" fill-rule="evenodd"/>
    <path d="M76 16C65 4 43 23 27 6Q38 12 53 7Q73 1 76 16M1 39H11M0 33H8M5 67H101" fill="none" stroke="currentColor" stroke-width="3"/>
    <g fill="none" stroke="currentColor" stroke-width="4"><circle cx="31" cy="56" r="7"/><circle cx="52" cy="56" r="7"/><circle cx="73" cy="56" r="7"/></g>
  </svg>`;
  const ticket = document.createElement('button');
  ticket.id = 'btnExpress';
  ticket.setAttribute('aria-haspopup','dialog');
  ticket.innerHTML = `<span class="mm-stock">${engine}<span><b>Midnight Express</b><small>Seven stops, 15 minutes</small></span></span>`;
  $('#btnMidnight').before(ticket);
  ticket.onclick = () => beginRun(false, null, true);
  records();

  function score(game, h, push) {
    if (!h.nums.length) return;
    push({from:'Express', type:'xodds', val:factor(game.stats.tables)});
    for (const i of game.stats.stamps) {
      const [from,,matches] = stamps[i];
      if (matches(h)) push({from, type:'xodds', val:2});
    }
  }
  const hands = boss => 4 + Number(!!C('key')) - Number(boss?.id === 'miser');
  const rival = () => S.stats.line[S.stats.tables];
  function target() {
    const i = S.stats.tables;
    return Math.round(fares[i] * (rival()?.k || 1)) * factor(i);
  }
  function signature(slip) {
    slip.classList.remove('signed');
    slip.textContent = ['Express ×' + factor(S.stats.tables), ...S.stats.stamps.map(i => stamps[i][1] + ' ×2')].join(' · ');
  }
  function circuit() {
    const el = $('#circuit'), n = S.stats.tables;
    // The portrait table uses the signature area for the rival's rule.
    // Keep the fare in the venue line even when that happens.
    txt('#vStakes','×' + factor(n) + ' odds');
    if (el.dataset.k === 'express' + n) return;
    el.dataset.k = 'express' + n;
    el.innerHTML = fares.map((_, i) => `<li class="${i < n ? 'done' : i === n ? 'now' : ''}"><div class="tok">${ROMAN[i]}</div></li>`).join('');
    [...el.children].forEach((li,i) => {
      li.tip = `<i>Midnight Express</i><b>${S.stats.line[i]?.name || venueOf(Math.min(i,5)).name}</b>×${factor(i)} on every hand`;
    });
    $('#circuitCap').textContent = `Express · ${n+1}/7 · ×${factor(n)}`;
  }

  const tags = id => window.Orchestra?.tags(id) || [];
  function draft() {
    // The coach has no side bets or shop. Reserve a rare in each opening
    // pair, then favor complementary cards without repeating a choice.
    const unavailable = ['bookie','compcard','purse','broker','mask','glaze','chisel','roulettepin'];
    const pool = shuffle(CHARMS.filter(c => !C(c.id) && !unavailable.includes(c.id)
      && (S.stats.tables || !tags(c.id).includes('Echo'))));
    function take(test) {
      return pool.splice(Math.max(0,pool.findIndex(test)),1)[0];
    }
    function related(ids) {
      const wanted = new Set(ids.flatMap(id => [...tags(id)]));
      return take(c => [...tags(c.id)].some(t => wanted.has(t)));
    }
    if (!S.stats.tables) {
      const rare = [0,1,2].map(() => take(c => c.rar === 'R'));
      return rare.map(c => [c,related([c.id])]);
    }
    return [[related(S.charms.map(c => c.id))],[take(c => c.rar === 'R')],[pool.pop()]];
  }
  function charm(c) {
    const pair = Bonds.preview(c.id);
    const family = S.stats.tables ? '<small>' + tags(c.id).join(' · ') + '</small>' : '';
    return `<span class="xp-charm"><img alt="" src="${artURL('plate/'+c.id+'.webp')}"><span>${family}<b>${c.name}</b>${c.desc()}${pair ? '<em>Pairs for ' + pair.name + '</em>' : ''}</span></span>`;
  }
  function header(n) {
    return `<div class="xp-line">${engine} Midnight Express <span>${fares.map((_,i) => `<i class="${i<n?'paid':i===n?'next':''}">${i+1}</i>`).join('')}</span></div>`;
  }
  async function choose() {
    const n = S.stats.tables, full = S.charms.length === MAX_CHARMS;
    const prompt = !n ? 'Pick a pair to board' : full ? 'Punch your ticket' : 'Take a free charm';
    for (;;) {
      const choices = full ? shuffle(stamps.map((_,i) => i).filter(i => !S.stats.stamps.includes(i))).slice(0,3) : draft();
      const options = choices.map((choice,i) => {
        const body = full ? `<span class="xp-stamp"><strong>×2</strong><b>${stamps[choice][0]}</b>${stamps[choice][1]}</span>` : choice.map(charm).join('');
        return `<button data-answer="${i}" class="xp-choice">${body}</button>`;
      }).join('');
      const active = S.stats.stamps.map(i => stamps[i][1]).join(' · ');
      const info = !n ? 'Seven tables in one sitting. Odds double at every stop. Your saved seat stays put.' :
        full ? active ? 'Already punched for ×2 each · ' + active : 'Matching hands pay double for the rest of the ride. Punches stack.' :
        'Keep it for the rest of the ride. Your rack holds five charms.';
      const receipt = n ? `<div class="xp-receipt">Banked ${number(S.take)} · Won $4 · Total ${number(S.stats.total)}</div>` : '';
      const boss = rival();
      const buttons = n ? [] : [['Back to title','exit','']];
      if (S.cash >= 5) buttons.push(['Redraw for $5 · $' + S.cash + ' held','redraw','']);
      const answer = modal(`${header(n)}${receipt}<h2>${prompt}</h2><p>${info}</p>
        <div class="xp-options">${options}</div>
        <div class="xp-stop">Table ${n+1} · ${boss?.name || venueOf(S.venue).name} · Bank ${number(target())} · ×${factor(n)} odds</div>
        ${boss ? '<p>' + boss.rule + '</p>' : ''}`,
        buttons, 'xp-panel', n ? undefined : 'exit');
      $('#modalPanel .xp-choice').focus({preventScroll:true});
      const action = await answer;
      if (action === 'exit') { busy = false; return toTitle(); }
      if (action === 'redraw') { S.cash -= 5; Sound.chips(3); continue; }
      if (full) S.stats.stamps.push(choices[action]);
      else for (const c of choices[action]) S.charms.push({id:c.id,n:0});
      // A resize or a late font load can rebuild the title fan while
      // the boarding ticket is open. Clear it before dealing the shoe.
      if (!n) TitleBodies.splice(0).forEach(body => body.destroy());
      Sound.charm();
      return startTable();
    }
  }
  function open() {
    busy = true;
    const [a,b,c,d] = shuffle([...BOSSES, ...Nemeses.bosses]);
    Object.assign(S.stats,{line:[null,a,null,b,null,c,d], stamps:[], total:0});
    return choose();
  }
  async function deal() {
    window.HouseEye?.seated();
    if (S.lucky) await spinRoulette();
    return newHand();
  }
  async function win() {
    S.stats.total += S.take;
    Sound.win();
    stampNote('paid',1000);
    FX.coins(35);
    await pace(980,550);
    if (++S.stats.tables === fares.length) return end(true);
    S.cash += 4;
    S.venue = Math.min(5,S.stats.tables);
    S.table = rival() ? 2 : 1;
    return choose();
  }
  function loss() {
    Sound.lose();
    S.stats.total += S.take;
    return end(false);
  }
  async function end(won) {
    const {total, tables, hands, busts} = S.stats;
    records();
    const record = total > best;
    if (record) {
      best = total;
      try { localStorage.setItem(key,String(best)); } catch {}
    }
    if (won) {
      ticket.classList.add('xp-gilt');
      try { localStorage.setItem(key + '.won','1'); } catch {}
      Sound.jackpot(); FX.coins(100);
    }
    records();
    const text = won ? 'The conductor clips the seventh hole. Your ticket now bears a gold seven.' :
      `At table ${tables+1}, you banked ${number(S.take)} of ${number(S.target)}. The whistle blows.`;
    const again = await modal(`${header(tables)}<h2>${won ? 'First class all the way' : 'End of the line'}</h2><p>${text}</p>
      <div class="xp-total">${number(total)}<small>${record ? 'New Express record' : 'Express best · ' + number(best)}</small></div>
      <div class="xp-stop">${tables}/7 cleared · ${hands} banked · ${busts} busts · Best hand ${number(S.stats.best)}</div>`,
      [['Ride again',true,'primary'],['Back to title',false,'']], 'xp-panel', false);
    busy = false;
    if (!again) return toTitle();
    newRun(false,null,true);
    return open();
  }
  return {open,score,signature,circuit,hands,target,rival,deal,win,loss};
})();

;
'use strict';

// A note carries its own history through discards and shuffles. Rehearsals
// use Crossroads' private deck copy. Projections and inspection are read-only.
globalThis.Past = (() => {
  const allowed = game => game && !game.match && !game.duel;
  const veteran = 5, bonus = 8, threshold = 100;
  const passive = new Set(['ash','spareward','purse','heron','sixth','afterglow','key','twin','bookie','compcard','firstlight',
    'resurrection','bottomless','falseking','seventhseal']);
  const eligible = k => !passive.has(k.id);
  const name = id => CHARM[id]?.name;
  const earned = c => c.wins >= veteran;
  function tip(c) {
    if (!c.rank || !allowed(S)) return '';
    return (earned(c) ? ' Veteran · +' + bonus + ' chips every hand.' :
      ' ' + (c.wins || 0) + '/5 banks to Veteran.') +
      (c.debt ? ' Black mark · +' + c.debt + ' chips on the next bank.' : '');
  }
  function inspect(c) {
    if (!c.rank || !allowed(S)) return '';
    const count = c.wins || 0;
    const progress = earned(c) ? count + ' banks · Veteran.' :
      'Five banks earn +' + bonus + ' chips on future hands.';
    return progress + (c.debt ? ' Black mark · Bank this exact card to clear it.' :
      ' The card that costs you ' + threshold + '+ points gets a black mark.');
  }
  function stamp(c, mini=false) {
    if (!c.rank) return '';
    if (mini) return c.debt || earned(c) ? '<span aria-hidden="true" class="past-mini '+(c.debt?'black':'')+'">'+(c.debt?'✕':'★')+'</span>' : '';
    const seal = (black,letter,amount) => '<span aria-hidden="true" class="past-seal '+(black?'black':'gold')+'">' +
      '<svg viewBox="0 0 60 63"><circle cx="30" cy="30" r="27"/><circle cx="30" cy="30" r="23" stroke-dasharray="1.9 2.1"/>'+
      '<text x="30" y="36">'+letter+'</text><path d="M2 39H58L54 56H6Z"/><text class="past-amount" x="30" y="52">+'+Number(amount)+'</text></svg></span>';
    return (earned(c) ? seal(false,'★',bonus) : '') + (c.debt ? seal(true,'✕',c.debt) : '');
  }
  function score(game,c,push) {
    if (!allowed(game)) return;
    if (earned(c)) push({card:c,from:'Veteran',type:'chips',val:bonus});
    if (c.debt) push({card:c,from:'Black mark',type:'chips',val:c.debt});
  }
  function impress(c) {
    const face = Row.get(c.id)?.el.querySelector('.c-front');
    if (!face) return;
    face.querySelectorAll('.past-seal').forEach(s => s.remove());
    face.insertAdjacentHTML('beforeend',stamp(c));
    if (!REDUCED) for (const s of face.querySelectorAll('.past-seal')) {
      s.animate([{scale:2,opacity:.1},{scale:.88,offset:.7},{scale:1}],{duration:210});
    }
  }
  function bust(H,c,lost) {
    if (!allowed(S) || !c.rank || lost < threshold) return;
    // Never expose the size of a concealed payout through the seal.
    c.debt = Math.max(c.debt || 0, Math.floor((scoreHidden() ? threshold : lost) / 4));
    H.imprint = 'Black mark · +' + c.debt + ' chips next bank';
    impress(c);
    toast(c.rank + ' of ' + SUIT_NAME[c.suit] + ' · ' + H.imprint);
  }
  function bank(H) {
    if (!allowed(S)) return;
    const events = [];
    for (const c of H.nums) {
      c.wins = (c.wins || 0) + 1;
      if (c.wins === veteran) {
        impress(c);
        events.push('Veteran ' + c.rank + ' · +' + bonus + ' chips from now on');
      }
      if (c.debt) {
        events.push('Recovered +' + c.debt + ' chips');
        delete c.debt;
      }
    }
    if (H.stake && S.round.links?.includes(H.stakedCard)) {
      S.round.prize = {id:H.stake,card:H.stakedCard,hand:S.handNo+1};
      events.push(name(H.stake) + ' ×2 on return');
    }
    if (events.length) {
      H.imprint = events.join(' · ');
      toast(H.imprint);
    }
  }

  function pocket(H,c) {
    if (!allowed(S) || H.stake || !H.pledge || !S.charms.some(k => k.id === H.pledge && eligible(k))) return;
    H.stake = H.pledge;
    H.stakedCard = c.id;
    delete H.pledge;
    toast(name(H.stake) + ' sits out · Bank on ' + needs(c) + ' for a double trigger');
  }
  function needs(c) {
    return [c.rank-1,c.rank+1].filter(n => n >= 1 && n <= 11).join(' or ');
  }
  function choice(c) {
    const p = S.round.prize;
    return allowed(S) && p?.card === c.id && name(p.id) ? ' · ' + name(p.id) + ' ×2' : '';
  }
  function returned(H,c) {
    const p = S.round.prize;
    if (!allowed(S) || !p) return;
    if (p.hand !== S.handNo) { delete S.round.prize; return; }
    if (p.card !== c.id) {
      // Magician returns only one, even if both saved cards linked.
      if (!C('bottomless')) delete S.round.prize;
      return;
    }
    delete S.round.prize;
    if (S.charms.some(k => k.id === p.id)) {
      H.boost = p.id;
      toast('Pocket link · ' + name(p.id) + ' triggers twice');
    }
  }
  function wire(work,k,draw) {
    const H = S.hand, cue = work.querySelector('.cab-cue');
    if (!cue || !allowed(S) || !H || S.screen !== 'play') return;
    if (H.stake) {
      const c = S.deck.find(c => c.id === H.stakedCard);
      if (c) cue.textContent = name(H.stake) + ' sits out with ' + c.rank + '. Bank on ' + needs(c) + ' to trigger twice on return.';
      return;
    }
    if (!canPocket() || !eligible(k)) {
      if (H.boost === k.id) cue.textContent = 'Pocket link · This charm triggers twice this hand.';
      return;
    }
    const selected = H.pledge === k.id;
    cue.innerHTML = '<button type="button" class="past-pledge" aria-pressed="'+selected+'">'+(selected?'Cancel pledge':'Pocket with charm')+'</button>' +
      '<span>Next Pocket silences '+name(k.id)+'. Bank on a neighbor to trigger it twice on return.</span>';
    cue.querySelector('button').onclick = () => {
      if (S.hand !== H || H.stake || !canPocket()) return;
      if (selected) delete H.pledge;
      else H.pledge = k.id;
      Sound.click(); render(); draw();
      work.querySelector('.past-pledge')?.focus({preventScroll:true});
    };
  }
  function refresh() {
    const H = allowed(S) && S.screen === 'play' && S.hand;
    for (const [k,b] of Rack) {
      const status = !H ? '' : H.stake === k.id ? 'Out' : H.pledge === k.id ? 'Pocket' : H.boost === k.id ? '×2' : '';
      const face = b.el.querySelector('.c-front');
      if (!face) continue;
      if (status) face.dataset.pledge = status;
      else delete face.dataset.pledge;
    }
    const button = $('#btnPocket');
    delete button.dataset.pledge;
    if (!H || button.hidden) return;
    if (H.stake) {
      const c = S.deck.find(c => c.id === H.stakedCard);
      if (!c) return;
      const goal = neighbors(H,c) ? 'Bank for ×2' : 'End on ' + needs(c);
      const multiple = !!S.round.holdExtra;
      if (!canPocket() && !multiple) txt('#btnPocket b',goal);
      else button.dataset.pledge = goal;
      button.classList.toggle('linked',neighbors(H,c));
      button.tip = '<b>'+name(H.stake)+' sits out</b>Bank on '+needs(c)+' to trigger it twice when '+c.rank+' returns.';
      button.setAttribute('aria-label',button.textContent+' · '+name(H.stake)+' sits out · '+goal);
    } else if (canPocket() && S.charms.some(eligible)) {
      button.dataset.pledge = H.pledge ? name(H.pledge) : 'Add a charm in Rack';
      const label = H.pledge ? 'With '+name(H.pledge) : 'Choose a charm in Rack (A) to sit out and try for a double trigger.';
      button.tip = '<b>Pocket '+H.nums.at(-1).rank+'</b>'+label;
      button.setAttribute('aria-label',button.textContent+' · '+label);
      if (H.pledge) txt('#btnPocket b','Pocket '+H.nums.at(-1).rank+' + ✦');
    }
  }
  return {tip,inspect,stamp,score,bust,bank,pocket,choice,returned,wire,render:refresh};
})();

;
'use strict';

// The travelling company. Pending bookings belong to the run. Terms already
// accepted belong to the round, so they survive a seat change without a reroll.
globalThis.Croupiers = (() => {
  const bosses = [
    ['carousel','The Carousel',1,'Each safe number turns your rack one place. Bank with your chosen charm first for ×1.5.'],
    ['copycat','The Copycat',.95,'Last hand’s best charm pays her half your hand if it scores again. Four numbers break the spell.'],
    ['auctioneer','The Auctioneer',1,'Each hand brings a higher cash bid. Accept to silence a charm until you leave the table.'],
    ['undertow','The Undertow',.85,'After the first number, the last two ranks banked on the previous hand also bust.'],
    ['locksmith','The Locksmith',.9,'Seal one occupied slot. Bank 20 points in a hand to open it and earn a Peek.'],
    ['oracle','The Oracle',1,'She names the fourth card. Bank it for ×1.5 or leave it for ×0.75.'],
    ['proprietor','The Proprietor',.78,'He turns your rack and silences the first charm. A new wager each hand pays double or half.']
  ].map(([id,name,k,rule])=>({id,name,k,rule}));
  const guests = bosses.slice(0,-1);
  const guest = id => guests.find(b=>b.id===id);
  const circuit = g => g && !g.duel && !g.match && !g.stats?.express && !g.rehearsal;
  const eligible = () => circuit(S) && S.table===1 && S.venue!==5 && !window.Hollows?.rival(S.venue);
  const preview = () => eligible() && guest(S.stats.guest);
  const seal = 'sevens.privy-key.v1';
  let remembered = false;
  function unlocked() {
    try { return localStorage.getItem(seal)==='brass' || remembered; } catch { return remembered; }
  }
  function peeks() {
    if (circuit(S) && S.boss && unlocked()) { S.round.bonusPeek=true; S.peeks++; }
  }
  function prepare() {
    if (!circuit(S) || S.table!==2) return;
    if (S.stats.proprietor) {
      S.boss=bosses.at(-1);
      delete S.stats.proprietor;
    } else if (S.stats.guest) {
      if (S.venue!==5 && !window.Hollows?.rival(S.venue)) S.boss=guest(S.stats.guest) || S.boss;
      delete S.stats.guest;
    }
    if (S.venue===5 && bossIs('dark') && !S.endless && Math.random()<.25) S.round.invitation=true;
  }
  function invitation() {
    if (eligible()) return '<button class="cq-stub" data-answer="guest">✦ '+(preview()?preview().name+' · Change guest':'Book a guest rival')+' ›</button>';
    if (S.round.invitation) return '<button class="cq-stub cq-secret" data-answer="owner">✧ &nbsp; A folded note beneath the slip &nbsp; ✧</button>';
    return '';
  }
  async function choose(receipt,total,reward) {
    const list = guests.map(b=>`<button data-answer="${b.id}" class="cq-admit">
        ${HouseEye.figure(b.id)}<div><b>${b.name}</b><small>Target ${tableTarget(S.venue,2,b)}</small><span>${b.rule}</span></div></button>`).join('');
    const pick = await modal(`<div class="nm-caption">Next boss table · ${venueOf(S.venue).name}</div><h2>Guest list</h2>
      <div class="cq-list">${list}</div>`, [['Keep the house dealer','house','primary'],['Back',null,'']], 'cq-listing',null);
    if (!Seat.owns()) return Seat.moved();
    if (pick==='house') delete S.stats.guest;
    else if (guest(pick)) S.stats.guest=pick;
    if (pick) { Sound.stamp(); Seat.capture('cashier',reward); }
    return cashier(receipt);
  }
  async function accept(receipt,total) {
    const yes = await modal(`<div class="nm-caption">Admit one · No witnesses</div><h2>The Proprietor</h2>
      ${HouseEye.figure('proprietor')}<p>“There’s still one chair upstairs. Bring your rack.”</p>
      <p>Stake your $${total} payout and this run on one final table. Win the Brass Key for an extra Peek at every future boss. Lose and your banknote records a defeat.</p>
      <p>Your House clear, signatures and Scrip are already safe. Either way, the night ends here.</p>`,
      [['Keep my win',false,'primary'],['Stake my run',true,'']], 'cq-letter',false);
    if (!Seat.owns()) return Seat.moved();
    if (!yes) return cashier(receipt);
    S.stats.proprietor=true;
    S.stats.stake=total;
    S.venue=6;
    return startTable();
  }
  async function victory(receipt) {
    remembered=true;
    let saved=true;
    try { localStorage.setItem(seal,'brass'); } catch { saved=false; }
    const pay = (S.stats.stake || 0)+PAY[2]+S.handsLeft+(S.round.gambit==='bounty'?Gambits.bountyCash:0);
    S.cash+=pay;
    window.Notes?.earn(pay);
    window.Notes?.finish('cleared');
    await modal(`<div class="nm-caption">The candle goes out · +$${pay}</div><h2>The Brass Key</h2>
      <div class="cq-key">${HouseEye.badge('locksmith')}</div><p>He leaves his key on the felt. You get one extra Peek at every circuit boss${saved?' from now on':' in this session only'}.</p>
      ${window.Notes?.stub() || ''}${receipt}`, [['Back to title',true,'primary']], 'cq-letter',true);
    Seat.retire(); busy=false; return toTitle();
  }

  const contracts = [
    ['End on an odd number',n=>n.at(-1).rank%2===1],
    ['Bank 4+ numbers',n=>n.length>=4],
    ['Bank at least 20 face chips',n=>n.reduce((a,c)=>a+c.rank,0)>=20],
    ['Bank exactly 3 numbers',n=>n.length===3],
    ['End on an even number',n=>n.at(-1).rank%2===0]
  ];
  const contract=g=>contracts[Math.max(0,g.handNo || 0)%contracts.length];
  const name=k=>CHARM[k]?.name;
  const rotate=()=>{
    if (S.charms.length<2) return;
    S.charms.unshift(S.charms.pop()); layoutRack();
  };
  const disabled=(g,k)=>!!(g?.round && !g.shop && (
    (g.boss?.id==='auctioneer' && g.round.silent?.includes(k.id)) ||
    (g.boss?.id==='locksmith' && g.round.bolt===k.id && !g.round.opened) ||
    (g.boss?.id==='proprietor' && g.round.hush===k.id)
  ));
  const locked=()=>S.screen==='play' && !!S.hand && (bossIs('carousel') || bossIs('proprietor') || bossIs('locksmith') && !S.round.opened);
  const danger=(g,nums=g.hand?.nums || [])=>g.boss?.id==='undertow' && nums.length ? g.round?.swell || [] : [];
  const known=g=>g.boss?.id==='oracle' && !!g.round?.vision && g.round.vision===g.draw?.at(-1)?.id;
  function ticket() {
    const panel=$('#modalPanel');
    if (S.round.bonusPeek && S.boss) panel.querySelector('.tc-reward').textContent+=' · Brass Key +1 Peek';
    if (!bosses.some(b=>bossIs(b.id))) return;
    panel.querySelector('.tc-target').insertAdjacentHTML('beforeend',HouseEye.figure(S.boss.id));
    if (bossIs('proprietor')) {
      panel.querySelector('h2').textContent='The Private Room';
      panel.querySelector('.flav').textContent='“I give the rack a turn. You give me your word.”';
    }
  }
  async function ask(line,detail,options,esc) {
    return modal(`<div class="nm-caption">Hand ${S.handNo+1} · ${S.boss.name}</div><h2>${line}</h2>
        ${HouseEye.figure(S.boss.id)}<p>${detail}</p>`, options,'cq-letter',esc);
  }
  const choices=items=>items.map(k=>[name(k.id),k.id,'']);
  async function beginHand() {
    if (!circuit(S)) return;
    const r=S.round, rack=S.charms;
    if (bossIs('carousel')) {
      if (rack.length>1) {
        r.star=await ask('Pick a favourite','Each safe number moves the last charm to the front. Bank with your favourite first for ×1.5. The rack stays in this order until the next turn.',choices(rack));
      } else {
        delete r.star;
        r.parity=await ask('Pick a count','A short rack spins by count. Pick odd or even for ×1.5. Count number cards only.',[['Odd',1,'primary'],['Even',0,'']]);
      }
    } else if (bossIs('auctioneer')) {
      const available=rack.filter(k=>!disabled(S,k)), price=3+S.handNo*2;
      if (!rack.length && !r.loanSold) {
        r.loanSold=await ask('A bid of $'+price,'You came empty-handed. Borrow a charm worth +5 chips per hand or sell it back now. Bids rise $2 per hand.',[['Keep the charm',false,'primary'],['Take $'+price,true,'']],false);
        if (r.loanSold) { S.cash+=price; window.Notes?.earn(price); Sound.coin(price); }
        return;
      }
      if (!available.length) return;
      const pick=await ask('A bid of $'+price,'Choose a charm to silence for this table. Keep the cash. The next bid rises by $2.',[['Pass',null,'primary'],...choices(available)],null);
      if (pick) {
        (r.silent ||= []).push(pick);
        S.cash+=price; window.Notes?.earn(price); Sound.coin(price);
      }
    } else if (bossIs('locksmith') && S.handNo===0 && rack.length) {
      r.bolt=await ask('Choose a lock','Seal one charm. Bank 20 points in a single hand to get it back and earn a Peek.',choices(rack));
      Sound.stamp();
    } else if (bossIs('oracle')) {
      r.vision=S.draw.length ? S.draw.at(-Math.min(4,S.draw.length)).id : null;
    } else if (bossIs('proprietor')) {
      rotate();
      r.hush=rack[0]?.id || null;
      await ask(contract(S)[0],(r.hush?name(r.hush)+' falls silent. ':'')+'Meet the wager for ×2 odds. Miss for half.',[['Take the wager',true,'primary']],true);
    }
  }
  function landed() {
    if (bossIs('carousel')) { rotate(); Sound.reelStop(S.hand.nums.length%3); }
  }
  const starWins=(g,h)=>g.round.star?g.charms[0]?.id===g.round.star:h.nums.length%2===g.round.parity;
  const foretold=(g,h)=>(h.all || h.row || h.nums).some(c=>c.id===g.round.vision);
  const fires=(s,id)=>(s.charm===id || s.pair?.includes(id)) && s.val>(s.type==='xodds'?1:0);
  function score(g,h,steps,push) {
    if (!g.boss || !g.round || !h?.nums?.length) return;
    const x=(from,val)=>push({from,type:'xodds',val});
    switch (g.boss.id) {
      case 'auctioneer': if (!g.charms.length && g.round.loanSold===false) push({from:'Loan',type:'chips',val:5}); break;
      case 'carousel': if (starWins(g,h)) x('Carousel',1.5); break;
      case 'copycat': if (h.nums.length<4 && (g.round.copy?steps.some(s=>fires(s,g.round.copy)):h.nums.some(c=>c.rank===g.round.copyRank))) x('Copycat',.5); break;
      case 'oracle': if (g.round.vision) x('Oracle',foretold(g,h)?1.5:.75); break;
      case 'proprietor': x('Wager',contract(g)[1](h.nums)?2:.5); break;
    }
  }
  // Marginal value in actual points, including additive odds before the
  // multipliers. Shared bond steps count for both partners, ties go left.
  function strongest(score) {
    let best=0, id=null;
    for (const k of S.charms) {
      let chips=0, odds=1, mult=1;
      for (const s of score.steps) {
        if (fires(s,k.id)) continue;
        if (s.type==='chips') chips+=s.val;
        else if (s.type==='odds') odds+=s.val;
        else mult*=s.val;
      }
      const value=score.total-Math.floor(chips*odds*mult+1e-9);
      if (value>best) {id=k.id; best=value;}
    }
    return id;
  }
  function record(h,result,score) {
    const r=S.round;
    if (bossIs('copycat')) {
      r.copy=result.bust || !score?null:strongest(score);
      r.copyRank=r.copy || result.bust || !h.nums.length?null:Math.max(...h.nums.map(c=>c.rank));
    }
    if (bossIs('undertow')) r.swell=result.bust?[]:[...new Set(h.nums.slice(-2).map(c=>c.rank))];
    if (bossIs('locksmith') && !r.opened && !result.bust && result.points>=20) {
      r.opened=r.bonusPeek=true; S.peeks++; Sound.ward(); toast('Lock open · +1 Peek');
    }
  }
  function valid({round:r,stats,boss,venue,table}) {
    const charm=id=>typeof id==='string' && Object.hasOwn(CHARM,id);
    return (!stats.guest || guest(stats.guest) && table===1 && venue!==5)
      && (!r.invitation || boss==='dark' && venue===5)
      && (boss!=='proprietor' || venue===6 && table===2 && Number.isSafeInteger(stats.stake) && stats.stake>=0)
      && [r.hush,r.bolt,r.star,r.copy].every(id=>id==null || charm(id))
      && (r.silent==null || Array.isArray(r.silent) && r.silent.length<=7 && r.silent.every(charm))
      && (r.swell==null || Array.isArray(r.swell) && r.swell.length<=2 && r.swell.every(n=>Number.isInteger(n)&&n>=1&&n<=11))
      && (r.vision==null || Number.isSafeInteger(r.vision))
      && (r.copyRank==null || Number.isInteger(r.copyRank) && r.copyRank>=1 && r.copyRank<=11);
  }

  function reminder() {
    const h=S.hand, r=S.round;
    if (!h) return S.boss.rule;
    switch (S.boss.id) {
      case 'carousel': return (r.star?name(r.star)+' first':(r.parity?'Odd':'Even')+' count')+' ×1.5'+(h.nums.length && starWins(S,h)?' ✓':'');
      case 'copycat': return !r.copy && !r.copyRank?'Watching your best charm or rank.':h.nums.length>=4?'Copy broken ✓':(name(r.copy) || 'Rank '+r.copyRank)+' pays half · 4 numbers break it';
      case 'auctioneer': if (!S.charms.length) return r.loanSold?'Loan sold':'Borrowed charm · +5 chips';
        return (r.silent?.length || 0)+' silent'+(S.handsLeft>1 && S.charms.some(k=>!disabled(S,k))?' · Next bid $'+(5+S.handNo*2):' · Bidding closed');
      case 'undertow': return r.swell?.length?'After one number, avoid '+r.swell.join(' & '):'Last 2 banked ranks haunt the next hand.';
      case 'locksmith': return r.opened?'Lock open · Peek earned':(name(r.bolt) || 'Peek')+' locked · Bank 20 in one hand';
      case 'oracle': {
        if (foretold(S,h)) return 'Prophecy fulfilled · ×1.5';
        const card=S.deck.find(c=>c.id===r.vision);
        const place=S.draw.length-S.draw.indexOf(card);
        if (!card) return 'No prophecy';
        if (!S.draw.includes(card)) return 'Prophecy missed · ×0.75';
        return (place===1?'Next':place+' away')+' · '+(card.rank?card.rank+' of '+SUIT_NAME[card.suit]:SPECIAL[card.sp].name)+' · ×1.5';
      }
      case 'proprietor': return contract(S)[0]+(h.nums.length && contract(S)[1](h.nums)?' ✓ ×2':' · ×½');
    }
  }
  let quiet=false;
  function render() {
    const active=S?.screen==='play' && bosses.some(b=>bossIs(b.id));
    const candle=active && bossIs('proprietor');
    if (quiet!==candle) {
      quiet=candle;
      Sound.silenceBand?.('proprietor',candle);
      $('#root').classList.toggle('cq-candle',candle);
    }
    for (const [k,b] of Rack) {
      b.el.classList.toggle('cq-muted',active && disabled(S,k));
      b.el.classList.toggle('cq-star',active && (S.round.star===k.id || S.round.copy===k.id));
    }
    if (!active) return;
    const box=$('#vBoss');
    if (box.querySelector('p')) {
      box._h=null; box.querySelector('p').textContent=reminder();
    }
    if (!busy && S.hand) {
      const reader=$('#tableReader');
      if (reader && !reader.textContent.endsWith(reminder())) txt(reader,reader.textContent+' · '+S.boss.name+' · '+reminder());
    }
    if (candle) {
      txt('#vName','The Private Room');
      txt('.salon-title small','One final wager');
    }
  }
  return {bosses,preview,prepare,peeks,invitation,choose,accept,victory,disabled,locked,danger,known,
    ticket,beginHand,landed,score,record,valid,render};
})();

;
'use strict';

// A score is a performance of the ledger. No lookahead, random draws or
// mutations of the run. Layout and audio work stop at the end of each bank.
globalThis.Fanfare = (() => {
  const scale = [53,55,57,60,62,65,67,69,72,74,77,79,81,84,86,89,91,93];
  const voices = {
    Rank:'wood', Pocket:'strings', Ride:'brass', Guard:'reed', Suit:'vibes',
    Cash:'glass', Growth:'strings', Grit:'brass', Craft:'wood', Echo:'vibes'
  };
  const thresholds = [.5,1,2,5,10];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => REDUCED || motion.matches;
  const rushing = () => !!globalThis.Flow?.rushing;
  const load = () => globalThis.Flow?.level ?? 0;
  const clamp = n => Math.min(1,Math.max(0,n));
  let active;

  // Each slot plays from its own chair. An Echo answers the player to
  // its left, even when a different award intervened in the ledger.
  function begin(game,quick = false) {
    active?.remove();
    const seats = game.charms.map(k => k.id);
    const notes = new Map();
    const stage = active = show(quick);
    let last, count = 0, climb = 0, tier = 0, interval = 0;
    function advance(value) {
      const prev = tier;
      while (tier < thresholds.length && value >= thresholds[tier]*game.target) tier++;
      if (prev === tier) return;
      HouseEye.flinch(tier,quick || rushing());
      stage.raise(tier);
    }
    function strike(st,chips,odds) {
      if (rushing()) { interval = 0; return; }
      const accent = st.type === 'xodds' && st.val > 1;
      if (accent) climb += Math.max(1,Math.log2(st.val));
      const speed = 1/(1+climb*.23);
      interval = Math.round(quick ? Math.max(35,(accent ? 107 : 51)*speed) :
        Math.max(accent ? 92 : 67,(accent ? 270 : Math.max(108,190-count*10))*speed));
      const ids = st.pair?.length ? st.pair : [st.charm];
      ids.forEach((id,i) => {
        const seat = seats.indexOf(id);
        const family = globalThis.Orchestra?.tags(id)[0] || (id && CHARM[id]?.tags?.[0]);
        const echo = id === 'echo' || family === 'Echo' || st.echo;
        const source = notes.get(st.retrigger) || (echo && (notes.get(seats[seat-1]) || last));
        // Small variations within each family give individual charms
        // their pitches. Reserve the upper register for multipliers.
        const colour = id ? [...id].reduce((a,c)=>a*31+c.charCodeAt(0) >>> 0,0)%5 : 0;
        const degree = id ? 2+seat+colour : 2+Math.min(7,Math.floor(count*.75));
        const lift = Math.ceil(1.5*climb);
        const floor = accent && last ? scale.indexOf(last.midi)+1 : 0;
        const midi = source ? source.midi : scale[Math.min(scale.length-1,Math.max(floor,degree+lift))];
        const voice = source?.voice || voices[family] || (st.type === 'chips' ? 'wood' : 'vibes');
        const pan = seat < 0 ? 0 : (seat-(seats.length-1)/2)*1.32/Math.max(4,seats.length-1);
        last = {voice,midi,pan,repeat:!!source,accent,quick,t:i*.034};
        if (id) notes.set(id,last);
        Sound.scoreNote(last);
        if (id) stage.note(game.charms[seat],!!source);
      });
      count++;
      advance(Math.floor(chips*odds + 1e-9));
    }
    function pay(total) {
      advance(total);
      if (rushing()) {
        // Skipped steps never queue voices. Let the rack resolve once on
        // the last instrument heard, just ahead of the cashier's short bell.
        Sound.scoreNote({voice:last?.voice || 'wood', midi:[65,69,72,77,81,84][tier],pan:last?.pan || 0,quick:true,accent:tier>=2});
      } else if (tier >= 2) Sound.spill(tier,quick);
      stage.finish();
    }
    return {strike,pay,delay:()=>interval};
  }

  // Ivory edge inserts and a foil-stamped face. Cache the three masters
  // at double resolution so in-flight chips need only a pair of blits.
  const dies = [];
  function die(index) {
    if (dies[index]) return dies[index];
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const c = canvas.getContext('2d');
    c.translate(64,64);
    const [base,light] = [['#941b13','#fa5c41'],['#103448','#27889a'],['#b57724','#ffe88d']][index];
    function coin(r,fill,stroke,width = 2) {
      c.beginPath(); c.arc(0,0,r,0,Math.PI*2);
      c.fillStyle = fill; c.fill();
      c.strokeStyle = stroke; c.lineWidth = width; c.stroke();
    }
    const face = c.createLinearGradient(-30,-60,30,60);
    face.addColorStop(0,light); face.addColorStop(.5,base); face.addColorStop(1,light);
    coin(62,face,'#32150f',4);
    for (let i=0;i<8;i++) {
      c.rotate(Math.PI/4); c.fillStyle='#fff0bc'; c.fillRect(-10,-60,20,22);
      c.fillStyle='#68280b'; c.fillRect(0,-59,2,17);
    }
    coin(44,base,'#341613',4);
    coin(39,face,'#f8d784',3);
    c.fillStyle='#fff3ba'; c.font='bold 69px Georgia,serif'; c.textAlign='center';
    c.fillText('7',0,23);
    dies[index] = canvas;
    return canvas;
  }

  // A pair of patrons at the rail. A toast from either side of the room.
  const toast = `<svg viewBox="0 0 310 280" fill="#120e17" stroke="#dda958" stroke-width="2" stroke-linejoin="round">
    <path d="M0 280V99Q59 81 89 161L136 170 192 105 219 135 160 229 115 226 136 280"/>
    <path d="M15 156Q78 152 81 93L91 86 85 69 103 71 90 42 82 15Q19 -6 7 57Z"/>
    <path d="M-30 109L9 25 48 6 85 7 92 41 129 27Q131 47 35 96Z"/>
    <path d="M6 46L90 26 92 38 4 72Z" fill="#922f23"/>
    <path d="M93 154L84 192 50 160 96 231 107 174ZM166 132L184 107 214 136 200 153Z" fill="#f8d98d"/>
    <path d="M202 120L184 97 189 75 202 71 212 83 229 76 228 94 213 111Z"/>
    <path d="M197 26L281 54Q267 79 237 65L222 108 238 120 197 105 217 106 231 63Q199 58 197 26Z" fill="#936135"/>
    <path d="M208 40L269 58Q252 68 233 58Q215 55 208 40Z" fill="#ffdf72"/>
    <path d="M212 16l11 11M257 0l-7 20M295 25l-19 7" fill="none" stroke-width="4"/>
  </svg>`;

  function show(quick) {
    const field = document.querySelector('#field');
    const host = document.createElement('div');
    host.className = 'fan-show';
    host.setAttribute('aria-hidden','true');
    const chips = [];
    let tier = 0, frame, timeout, until = 0, ctx, w, h, top, bottom;
    let lastDraw = -Infinity;
    function remove() {
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      host.remove();
      if (active === api) active = null;
    }
    function mount() {
      if (host.parentNode) return;
      host.dataset.load = load();
      field.append(host);
      timeout = setTimeout(remove,15000);
    }
    function draw() {
      const now = performance.now();
      if (still() || !host.isConnected) return remove();
      // Hold the physical clock at every quality. On a busy display
      // sample the same trajectory less often and always draw the landing.
      const cadence = [1000/60,1000/40,1000/30][load()];
      if (now < until && now-lastDraw < cadence-.8) {
        frame = requestAnimationFrame(draw);
        return;
      }
      lastDraw = now;
      ctx.clearRect(0,top,w,bottom-top);
      for (const chip of chips) {
        const t = clamp((now-chip.at)/chip.span);
        if (!t) continue;
        const travel = 1-(1-t)**2;
        const x = w*(chip.side ? 1 : 0) + (chip.side ? -1 : 1)*w*travel*chip.x;
        const y = h*(.47+travel*chip.y);
        // Parabolic flight, two short hops and a final wobble on the baize.
        const u = t<.61 ? t/.61 : t<.87 ? (t-.61)/.26 : (t-.87)/.13;
        const height = chip.arc*4*u*(1-u)*(t<.61 ? 1 : t<.87 ? .18 : .04);
        const r = chip.r;
        ctx.fillStyle = '#000505';
        ctx.globalAlpha = .56/(1+height*.03);
        ctx.beginPath(); ctx.ellipse(x+4,y+6,r*1.04,r*.76,0,0,Math.PI*2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.translate(x,y-height);
        const tilt = .75*Math.cos((1-travel)*chip.spin);
        ctx.fillStyle = '#491f12';
        ctx.beginPath(); ctx.roundRect(-r,-r*Math.abs(tilt),r*2,r*2*Math.abs(tilt)+6,r); ctx.fill();
        ctx.scale(1,tilt);
        ctx.rotate(chip.spin*travel);
        ctx.drawImage(die(chip.face),-r,-r,2*r,2*r);
        ctx.restore();
      }
      if (now < until) frame = requestAnimationFrame(draw);
    }
    function spill() {
      const short = quick || rushing(), mix = load();
      const amount = (short ? [0,0,4,8,12,17] : [0,0,9,18,32,52])[tier];
      const count = Math.round(amount*(rushing() ? .48 : [1,.8,.56][mix]));

      // The chips never reach the top rail. Clip the backing surface to
      // the arc plus the chip radius and keep world-space physics unchanged.
      w = field.clientWidth; h = field.clientHeight;
      if (!w || !h) return;
      top = Math.max(0, Math.floor(.47*h)-174);
      bottom = Math.min(h, Math.ceil(.85*h)+38);
      const display = V.s*(devicePixelRatio || 1);
      const resolution = Math.min([1,.8,.64][mix],Math.max(.58, display));
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(w*resolution);
      canvas.height = Math.ceil((bottom-top)*resolution);
      canvas.style.top = top/h*100+'%';
      canvas.style.height = (bottom-top)/h*100+'%';
      ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.scale(canvas.width/w,canvas.height/(bottom-top));
      ctx.translate(0,-top);
      host.append(canvas);
      const now = performance.now();
      for (let i=0;i<count;i++) {
        const chip = {side:i%2, x:.09+.46*((i*.618+.11)%1),
          y:h>w ? .13+.18*((i*.339+.2)%1) : .135+.243*((i*.339+.2)%1),
          face:i%3, arc:62+i%7*13, spin:(i%2?-1:1)*(5+i%11),
          r:19+i%6*1.67, span:(short ? 280 : 530)+i%6*30, at:now+i%13*(short ? 7 : 21)};
        chips.push(chip);
        until = Math.max(until,chip.at+chip.span);
      }
      frame = requestAnimationFrame(draw);
    }
    function raise(next) {
      if (still() || next < 2) return;
      if (next < 3) { tier = next; return; }
      mount();
      if (tier < 3 && next >= 3) {
        host.insertAdjacentHTML('beforeend','<i class="fan-marquee"></i>');
      }
      if (tier < 4 && next >= 4 && !quick && !rushing()) {
        host.insertAdjacentHTML('beforeend','<i class="fan-beam"></i><i class="fan-beam right"></i>');
      }
      if (tier < 5 && next >= 5 && !quick && !rushing()) {
        host.insertAdjacentHTML('beforeend','<i class="fan-guest">'+toast+'</i><i class="fan-guest right">'+toast+'</i>');
      }
      tier = next;
    }
    function note(k,echo) {
      const body = Rack.get(k);
      if (!body || still() || quick) return;
      const mark = document.createElement('i');
      mark.setAttribute('aria-hidden','true');
      mark.className = 'fan-mark';
      mark.style.left = body.x+'px';
      mark.style.top = body.y+(body.y<V.H/2 ? 48 : -54)+'px';
      mark.style.setProperty('--travel',body.y<V.H/2 ? '85px' : '-85px');
      mark.innerHTML = '<svg viewBox="-25 -25 50 50" fill="#fff0a6" stroke="#582613" stroke-width="2.5">'+
        (echo ? '<path d="M-12 8V-14L17-20V7C17 17 0 19 0 11Q0 3 12 3V-10L-7-6V12C-7 22-24 25-24 16Q-24 7-12 8Z"/>' :
          '<path d="M-2 5V-21Q20-10 15 4Q12-4 4-6V9C4 23-16 25-18 16Q-20 5-2 5Z"/>')+'</svg>';
      document.querySelector('#cam').append(mark);
      setTimeout(()=>mark.remove(),560);
    }
    function finish() {
      if (tier < 2 || still()) return remove();
      mount();
      spill();
      const ms = rushing() ? 465 : quick ? 590 : 1180;
      host.animate([{opacity:1},{opacity:1,offset:.73},{opacity:0}],{duration:ms,fill:'forwards'}).onfinish = remove;
      clearTimeout(timeout);
      timeout = setTimeout(remove,ms+1600);
    }
    const api = {raise,note,finish,remove};
    return api;
  }
  return {begin};
})();

;
'use strict';

// The dealer holds out an anonymous back. No card leaves the shoe until
// the player accepts. Each acceptance authorizes exactly one real draw.
globalThis.Beyond = (() => {
  const stakes = {8:3, 9:7, 10:15, 11:77};
  const names = {7:'Seven', 8:'Eight', 9:'Nine', 10:'Ten', 11:'Eleven'};
  const count = hand => new Set(hand.nums.map(c => c.rank)).size;
  const allowed = game => !game.duel && !game.match && !game.stats?.express;
  const key = 'sevens.untimedCharlie';
  let untimed = false;
  try { untimed = localStorage.getItem(key) === '1'; } catch {}

  function score(game, hand, push, charlie, busted) {
    if (!hand.beyond || !charlie || busted || !allowed(game)) return;
    const n = count(hand);
    if (stakes[n]) push({from:n === 11 ? 'All eleven' : names[n], type:'xodds', val:stakes[n]});
  }

  function rules() {
    const copy = document.querySelector('#leaf0 .guide-copy');
    if (!copy || copy.querySelector('.beyond-time')) return;
    const p = document.createElement('p');
    p.innerHTML = '<b>The impossible eighth.</b> In a full run, risk it for 8 (×3), 9 (×7), 10 (×15) or 11 (×77). Any repeat loses. <button class="beyond-time"></button>';
    const option = p.querySelector('button');
    function update() {
      option.textContent = 'Untimed offer · ' + (untimed ? 'On' : 'Off');
      option.setAttribute('aria-pressed', String(untimed));
    }
    option.onclick = () => {
      untimed = !untimed;
      try { localStorage.setItem(key, untimed ? '1' : '0'); } catch {}
      update();
    };
    update();
    copy.append(p);
  }

  function ask(hand, n) {
    const next = n + 1;
    const timed = !hand.beyond && !hand.offerPaused && !untimed;
    const total = scoreHidden() ? null : scoreHand(hand, true).total;
    const payout = total == null ? 'Charlie' : ticketScore(total);
    const dialog = document.createElement('dialog');
    dialog.id = 'beyond';
    dialog.setAttribute('aria-labelledby','beyondTitle');
    dialog.setAttribute('aria-describedby','beyondRisk');
    const ladder = Object.entries(stakes).map(([rank, val]) =>
      `<li class="${+rank === next ? 'next' : +rank <= n ? 'past' : ''}">${names[rank]} <strong>×${val}</strong></li>`).join('');
    const question = next === 11 ? 'One last card for all eleven?' : `Care to make it ${names[next].toLowerCase()}?`;
    const held = new Set(hand.nums.map(c => c.rank));
    const pool = S.draw.length ? S.draw : S.discard;
    const repeats = pool.filter(c => c.kind === 'num' && held.has(c.rank)).length;
    dialog.innerHTML = `<section>
      <div class="by-art" aria-hidden="true"><div class="by-back"></div></div>
      <div class="by-kicker">✦ &nbsp; ${names[n]}-card Charlie${stakes[n] ? ' ×'+stakes[n] : ''} &nbsp; ✦</div>
      <h2 id="beyondTitle">${question}</h2>
      <ol>${ladder}</ol>
      <p id="beyondRisk">Any repeat loses the hand. No saves.<br>${repeats} of ${pool.length} cards repeat a number.</p>
      <div class="by-choice">
        <button autofocus id="byBank"${total>=1000000?' aria-label="Bank '+total.toLocaleString()+'" title="'+total.toLocaleString()+'"':''}>Bank ${payout}</button>
        <button id="byDraw">Draw for ×${stakes[next]}</button>
      </div>
      ${timed ? '<button class="by-timer">Banking in <span></span>s · Pause</button>' : ''}
    </section>`;
    document.body.append(dialog);
    Sound.silenceRoom?.('eighth', true);
    dialog.showModal();
    const back = dialog.querySelector('.by-back');
    const shoe = document.querySelector('#shoe').getBoundingClientRect();
    const target = back.getBoundingClientRect();
    if (!REDUCED) back.animate([
      {transform:`translate(${shoe.x+shoe.width/2-target.x-target.width/2}px,${shoe.y+shoe.height/2-target.y-target.height/2}px) rotate(-32deg) scale(.58)`},
      {transform:'rotate(-6deg)'}
    ], {duration:quickDeal ? 430 : 1050, easing:'cubic-bezier(.2,.7,.2,1)'});

    return new Promise(resolve => {
      let timer;
      const bank = dialog.querySelector('#byBank'), draw = dialog.querySelector('#byDraw');
      function finish(take) {
        clearInterval(timer);
        const r = stageRect(back);
        dialog.close();
        dialog.remove();
        Sound.silenceRoom?.('eighth', false);
        resolve(take ? cardBody({kind:'blank'}, r.x+r.w/2, r.y+r.h/2, {r:-6, s:r.h/CH}) : null);
      }
      bank.onclick = () => finish(false);
      draw.onclick = () => finish(true);
      dialog.oncancel = e => { e.preventDefault(); finish(false); };
      dialog.onkeydown = e => {
        e.stopPropagation();
        if (e.repeat) e.preventDefault();
        if (e.key === 'Tab') {
          const buttons = [...dialog.querySelectorAll('button:enabled')];
          e.preventDefault();
          buttons[(buttons.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
        }
      };
      if (timed) {
        const pause = dialog.querySelector('.by-timer');
        const left = pause.querySelector('span');
        const duration = quickDeal ? 4000 : 6500;
        const end = performance.now() + duration;
        left.textContent = Math.ceil(duration / 1000);
        timer = setInterval(() => {
          const remaining = end - performance.now();
          if (remaining <= 0) return finish(false);
          left.textContent = Math.ceil(remaining / 1000);
          pause.style.setProperty('--left', remaining/duration);
        }, 80);
        pause.onclick = () => {
          clearInterval(timer);
          hand.offerPaused = true;
          Seat.capture('play', undefined, true);
          pause.remove();
          bank.focus();
        };
      }
    });
  }

  async function offer() {
    const hand = S.hand;
    if (!allowed(S) || charlieNeed() !== 7) return true;
    while (S.hand === hand && count(hand) < 11 && (S.draw.length || S.discard.length)) {
      HandReel.mark(hand, scoreHidden() ? null : scoreHand(hand, true));
      Seat.capture('play', undefined, true);
      const back = await ask(hand, count(hand));
      if (!back) break;
      hand.beyond = true;
      Sound.slide();
      await drawCard(true, back);
    }
    return S.hand === hand;
  }

  return {
    offer, score, rules,
    progress(n) { return n + ' ranks · ' + (stakes[n] ? '×' + stakes[n] : 'Charlie'); },
    title(hand) { if (hand.beyond) return count(hand) === 11 ? 'All eleven!' : names[count(hand)] + '-card Charlie'; },
    detail(hand, odds) {
      const bonus = stakes[count(hand)];
      if (hand.beyond && bonus) return `+15 chips · ×${odds} odds · ×${bonus} bonus`;
    }
  };
})();

;
'use strict';

// The charm cabinet. All totals use the production scorer. The sample
// at the counter never draws a card, rolls a coin, or advances mastery.
window.Cabinet = (() => {
  const { tags, families } = Orchestra;
  const picture = id => '<img alt="" src="' + artURL('plate/' + id + '.webp') + '">';
  function plate(id) {
    const name = CHARM[id].name;
    const long = name.split(' ').some(word => word.length >= 9);
    return picture(id)+'<span class="'+(long ? 'cab-long' : '')+'">'+name+'</span>';
  }
  const numerals = ['I','II','III','IV','V','VI','VII'];
  const legend = k => CHARM[k.id].rar === 'L';
  const isFused = k => CHARM[k.id].rar === 'F';
  const label = k => k.mod ? Myths.mods[k.mod].name : legend(k) ? 'Legendary' : isFused(k) ? 'Fusion' : '';
  const active = k => !Croupiers.disabled(S,k) && S.hand?.stake!==k.id;
  const lore = {
    Suit:'Build around the suits you collect. A second family on a charm counts too.',
    Rank:'Watch the order, gaps and printed values of the numbers you bank.',
    Pocket:'Carry a number between hands. End on its neighbor to make it Wild.',
    Ride:'Use your Ride for a final draw, call a suit or commit to a Long Ride.',
    Guard:'Insurance, forgiven pairs and close escapes power these charms.',
    Cash:'Turn the size of your purse and the price of the rack into points.',
    Grit:'Long hands and last chances reward a little extra nerve.',
    Growth:'These bonuses can change with each bank or bust.',
    Echo:'Other charms score first. Then Echo charms play once each, from left to right.',
    Craft:'Look for marked numbers, special cards and the Engraver’s inlays.'
  };
  const suits = ['coin','flame','key','eye'];
  const tests = [
    [[6,7,8], [0,1,2]], [[11,9,5,2], [0,0,0,3]], [[2,3,4,5,6,7,8], [1,0,2,3,1,0,2]]
  ];
  function forecast(test, charms = S.charms, cash = S.cash) {
    if (S.screen !== 'shop') {
      if (!S.hand?.nums.length || scoreHidden()) return null;
      return {label:'On the felt', ...scoreHand(S.hand,false,{...S,charms})};
    }
    const [ranks,colors] = tests[test];
    const nums = ranks.map((rank,i) => ({kind:'num',rank,suit:suits[colors[i]]}));
    const sample = {nums, row:nums, specials:[], specialCount:0, wards:[], brink:0};
    const game = {...S, charms, cash, boss:null, venue:0,table:0, stats:{}, round:{busts:0}, handNo:0,
      loadout:{id:'house'}, take:0, handsLeft:4, handsMax:4, lucky:0, rideLeft:1, endless:false};
    const count = charms.some(k => k.id === 'sixth') ? 6 : 7;
    if (nums.length > count) nums.pop();
    if (charms.some(k => k.id === 'brinkman')) sample.brink = Math.max(0, nums.length - 3);
    if (charms.some(k => k.id === 'spareward')) sample.wards.push({kind:'sp',sp:'ward'});
    return {label:'Sample bank', ...scoreHand(sample, nums.length === count, game), nums};
  }
  function show(initial,entries) {
    const owned = () => S.charms;
    const shop = S.screen === 'shop';
    let tab = initial || owned().length ? 'rack' : 'index', test = 0, group = 'All';
    let k = initial || owned().find(Mastery.ready) || owned()[0];
    let focusId = k?.id || 'gramophone';
    const original = owned().slice();
    const foundry = !S.stats.express && !S.rehearsal;
    const pages = [['rack','Rack'],['index','Index'],['pairs','Pairs · '+Bonds.pairs.length]];
    if (foundry) pages.push(['foundry',Foundry.ready()?'Fuse now':'Foundry']);
    let next, audition;
    const body = '<header class="cabinet-head"><h2>Charm Cabinet</h2><nav>' +
      pages.map(([value,label]) =>
        '<button data-page="'+value+'">'+label+'</button>').join('') + '</nav></header>' +
      '<div id="cabinetWork"></div><ol class="bond-list" tabindex="0" hidden>'+entries+'</ol>';
    const dialog = modal(body, [[shop?'Back to lounge':'Back to hand',1,'primary']], 'bond-book cabinet',1);
    const parent = $('#modalPanel'), work = $('#cabinetWork'), book = parent.querySelector('.bond-list');
    const press = (sel,fn) => parent.querySelectorAll(sel).forEach(el => el.onclick = () => {
      Sound.click(); fn(el);
    });
    function draw() {
      for (const t of parent.querySelectorAll('[data-page]')) t.setAttribute('aria-pressed',String(t.dataset.page === tab));
      book.hidden = tab !== 'pairs';
      work.hidden = !book.hidden;
      const scroll = audition && work.querySelector('.cab-work')?.scrollTop;
      work.innerHTML = '';
      if (tab === 'pairs') return;
      if (tab === 'index') return index();
      if (!k) {
        work.innerHTML = '<div class="cabinet-empty">Your rack has five regular spaces and room for two Weightless charms. Buy a charm in the lounge to begin.<button data-browse>Browse the index</button></div>';
        press('[data-browse]',() => { tab='index'; draw(); });
        return;
      }
      const slot = owned().indexOf(k), d = CHARM[k.id], locked = Croupiers.locked();
      const canTry = () => owned().length > 1 && !Croupiers.locked() && active(k) &&
        (shop || (S.hand?.nums.length && !scoreHidden()));
      if (!canTry()) audition = null;
      const preview = audition?.scores[slot] || forecast(test);
      const before = audition?.before || (original.every((c,i) => c === owned()[i]) ? preview : preview && forecast(test,original));
      const delta = preview && preview.total - before.total;
      const track = preview ? preview.steps.filter(x => x.charm === k.id && !x.flip)
        .map(st => st.type === 'chips' ? '+'+fmt(st.val)+' chips' : st.type === 'odds' ? '+'+fmt(st.val)+' odds' : '×'+fmt(st.val)).join(' · ') : '';
      const sampleCards = preview?.nums?.map(c => '<i class="s-'+c.suit+'">'+c.rank+'<em class="pip"></em></i>').join('') || '';
      const step = shop ? '<button class="cab-sample" data-sample>'+sampleCards+' <span>↻</span></button>' : '';
      const status = preview ?
        '<b>'+preview.label+'</b>'+step+'<strong aria-live="polite">'+preview.chips+' × '+fmt(preview.odds)+' = '+preview.total.toLocaleString()+
        (delta ? ' <small class="'+(delta > 0?'more':'less')+'">'+(delta>0?'+':'')+delta.toLocaleString()+'</small>' : '')+'</strong>' :
        '<b>'+(scoreHidden() ? 'Scoring stays hidden' : 'Deal a number for a live reading')+'</b>';

      const canFeed = shop && Myths.canConsume(S,k);
      const types = [label(k),tags(k.id).join(' · '),'Slot '+(slot+1)].filter(Boolean);
      const rack = numerals.slice(0,rackLimit()).map((n,i) => {
        const q = owned()[i];
        if (!q) return '<div><span>'+n+'</span></div>';
        return '<button data-k="'+q.id+'" data-tier="'+CHARM[q.id].rar+'" aria-pressed="'+(k===q)+'" class="'+(preview?.hit.has(q.id)?'sounding':'')+
          '">'+plate(q.id)+'<small>'+(!active(q)?'Silent':Mastery.label(q))+'</small></button>';
      }).join('');
      work.innerHTML = '<div class="cab-work"><section><div class="cabinet-rack" data-count="'+rackLimit()+'">'+rack+'</div>'+
        '<div class="cab-move"><button data-shift="-1" aria-label="Move left" '+(locked||!slot?'disabled':'')+'>←</button>'+
        '<div><b>'+d.name+'</b><small>'+types.join(' · ')+'</small></div>'+
        '<button data-shift="1" aria-label="Move right" '+(locked||slot===owned().length-1?'disabled':'')+'>→</button></div>'+
        '<p>'+d.desc(k)+' '+(Refinery.note(k)||'')+'</p>'+
        '<div class="cab-track">'+(!active(k)?'Silent this hand':track || (preview?'No direct points on this hand':'Each Echo plays once, left to right'))+'</div>'+
        '<div class="cab-total">'+status+'</div>'+
        '</section><aside id="cabinetMastery">'+
        (audition ? choices() :
        (canTry()?'<button class="cab-try" data-try>⇄ &nbsp; Try slots</button>':'')+
        (k.mod?'<div class="cab-mod">'+Myths.tip(k)+'</div>':'')+
        (canFeed?'<button class="cab-order" data-feed>Feed to Black Hole</button>':'')+
        '<div class="cab-cue">'+(shop?'Tap cards to cycle sample opening hands with House Rules.':locked?'The dealer controls your rack this hand.':'Use the arrows to move a charm. Echoes play left to right.')+'</div>'+
        Mastery.panel(k))+'</aside></div>';
      if (scroll) work.querySelector('.cab-work').scrollTop=scroll;
      if (!audition) {
        Mastery.wire($('#cabinetMastery'),k,() => { update(); draw(); });
        if (active(k)) window.Past?.wire(work,k,draw);
      }
      // Only the selected charm moves, so these scores stay valid until the
      // player leaves this comparison, changes charm or cycles the sample.
      press('[data-try]',() => {
        if (!canTry()) return;
        const rest = owned().filter(c => c !== k);
        const scores = owned().map((_,i) => {
          if (i === slot) return preview;
          const candidate = rest.slice();
          candidate.splice(i,0,k);
          return forecast(test,candidate);
        });
        audition = {scores,before};
        draw();
        focus('[data-slot][aria-pressed=true]');
      });
      function choices() {
        const rows = audition.scores.map(({total},i) => {
          const diff = total-preview.total;
          const mark = i===slot ? 'Current' : !diff ? 'Even' : (diff>0?'+':'')+diff.toLocaleString();
          return '<button data-slot="'+i+'" aria-pressed="'+(i===slot)+'"><span>Slot '+(i+1)+'</span>'+
            '<small class="'+(diff>0?'gain':diff<0?'loss':'')+'">'+mark+'</small><b>'+total.toLocaleString()+'</b></button>';
        }).join('');
        return '<div class="cab-audition"><b>'+preview.label+' · Try slots</b>'+
          '<div>Tap a slot to move '+d.name+'.</div><div class="cab-positions">'+rows+'</div>'+
          '<footer><button data-undo '+(audition.undo==null?'disabled':'')+'>↶ Undo</button>'+
          '<button data-done>Done</button></footer></div>';
      }
      press('[data-done]',() => { audition=null; draw(); focus('[data-try]'); });
      press('[data-slot]',b => move(Number(b.dataset.slot)));
      press('[data-undo]',() => move(audition.undo,true));
      press('[data-feed]',()=>{ next='feed'; parent.querySelector('.panel-btns .primary').click(); });
      press('[data-k]',b => { audition=null; k=owned().find(c=>c.id===b.dataset.k); focusId=k.id; draw(); focus('[data-k="'+k.id+'"]'); });
      press('[data-shift]',b => move(slot + Number(b.dataset.shift)));
      function move(to,undo=false) {
        if (Croupiers.locked() || to === slot || !owned()[to] || owned()[slot] !== k) return;
        if (audition) {
          if (!canTry()) return;
          audition.undo = undo ? null : slot;
        }
        const offset = to - slot;
        const position = new Map([...work.querySelectorAll('[data-k]')].map(node => [node.dataset.k,node.offsetLeft]));
        owned().splice(slot,1); owned().splice(to,0,k);
        update(); draw();
        if (!REDUCED) {
          for (const card of work.querySelectorAll('[data-k]')) {
            const travel = position.get(card.dataset.k) - card.offsetLeft;
            if (travel) card.animate([{translate:travel+'px 0'},{translate:'0 0'}],
              {duration:220, easing:'cubic-bezier(.25,.7,.24,1)'});
          }
          work.querySelector('.cab-total strong')?.animate([{opacity:.55,scale:1.1},{opacity:1,scale:1}],{duration:240});
        }
        if (audition) focus('[data-slot][aria-pressed=true]');
        else focus('[data-k="'+k.id+'"]', offset);
      }
      press('[data-sample]',() => { audition=null; test=(test+1)%tests.length; draw(); focus('[data-sample]'); });
    }
    function focus(sel, offset) {
      (offset && parent.querySelector('[data-shift="'+offset+'"]:not(:disabled)') || parent.querySelector(sel))?.focus({preventScroll:true});
    }
    function update() {
      layoutRack();
      if (shop) renderShop();
      else if (S.hand) { S.hand.hot=false; render(); }
    }
    function index() {
      const list = group==='Legends' ? Myths.defs : CHARMS.filter(d => group==='All' || tags(d.id).includes(group)).sort((a,b) =>
        Number(!!C(b.id))-Number(!!C(a.id)) || a.name.localeCompare(b.name));
      if (!list.some(d => d.id === focusId)) focusId = list[0].id;
      const tabs = ['All', ...families, 'Legends'].map(g => '<button data-family="'+g+'" aria-pressed="'+(g===group)+'">'+(g==='All'?'Base':g)+'</button>').join('');
      const cards = list.map(d => '<button data-find="'+d.id+'" aria-pressed="'+(d.id===focusId)+'" class="rar-'+d.rar+'">'+
        plate(d.id)+(C(d.id)?'<small>On rack</small>':'')+'</button>').join('');
      work.innerHTML = '<div class="cab-filter">'+tabs+'</div><div class="cab-index"><div class="cab-plates">'+cards+
        '</div><section class="cab-entry"></section></div>';
      function detail() {
        const d = CHARM[focusId];
        const mark = C(d.id), [family] = tags(focusId);
        const pair = Bonds.pairs.find(p => p.ids.includes(focusId));
        const mate = pair && CHARM[pair.ids.find(id => id!==focusId)];
        $('.cab-entry').innerHTML = picture(d.id)+'<div><small>'+RAR[d.rar]+' · $'+d.cost+' · '+tags(d.id).join(' / ')+'</small>'+
          '<b>'+d.name+'</b><p>'+d.desc(mark)+'</p><em>'+(mate?'Pair with '+mate.name+' for '+pair.name+'.':lore[family])+'</em></div>';
        if (d.rar==='L') {
          const hint = work.querySelector('.cab-entry em');
          hint.textContent='A rare find on the third shelf tag. No family request needed.';
        } else if (!S.stats.express && !S.rehearsal) {
          const wanted = group === 'All' ? family : group;
          const selected = wanted === S.stats.request;
          const order = document.createElement('button');
          order.className = 'cab-order';
          order.setAttribute('aria-pressed', String(selected));
          order.textContent = selected ? '✓ ' + wanted + ' · Cancel' : 'Request ' + wanted;
          order.title = 'Reserve one family for the next shelf. No extra charge.';
          const notice = document.createElement('small');
          notice.className = 'cab-notice';
          notice.setAttribute('aria-live','polite');
          notice.textContent = S.stats.request ? S.stats.request + ' on next shelf' : 'Next shelf · Free';
          order.onclick = () => {
            if (selected) delete S.stats.request;
            else S.stats.request = wanted;
            Sound.click();
            Seat.capture(S.screen);
            detail();
            focus('.cab-order');
          };
          $('.cab-entry > div').append(order,notice);
        }
        work.querySelectorAll('[data-find]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.find===focusId)));
      }
      press('[data-family]',b => { group=b.dataset.family; index(); focus('[data-family="'+group+'"]'); });
      press('[data-find]',b => { focusId=b.dataset.find; detail(); });
      detail();
      const active = work.querySelector('[data-find][aria-pressed=true]');
      const shelf = work.querySelector('.cab-plates');
      shelf.scrollTop = Math.max(0,active.offsetTop - shelf.offsetTop - 10);
    }
    function handle(e) {
      if (e.target.matches('button') && (e.key==='Enter' || e.code==='Space')) e.stopPropagation();
    }
    parent.addEventListener('keydown',handle);
    if (Foundry.ready()) parent.querySelector('[data-page=foundry]')?.classList.add('can-fuse');
    press('[data-page]',b => {
      if (b.dataset.page==='foundry') {
        next='foundry'; parent.querySelector('.panel-btns .primary').click(); return;
      }
      audition=null; tab=b.dataset.page; draw();
    });
    draw();
    dialog.then(async () => {
      parent.removeEventListener('keydown',handle);
      if (next==='foundry') await Foundry.open();
      if (next==='feed' && Myths.canConsume(S,k) && await Myths.openHole(k)) {
        Rack.get(k)?.fall(); Rack.delete(k); selCharm=null;
        layoutRack(); renderShop();
      }
      if (!shop && S?.hand && !S.hand.hot) checkHot();
    });
  }
  // Buying with a full rack is a single exchange. Preview the same opening
  // hand with each option, including cash-based effects and broken pairs.
  async function trade(item) {
    const d = item.def, rack = S.charms.slice(), cash = S.cash;
    const stillHere = () => S.screen === 'shop' && S.shop.items.includes(item) && !item.sold &&
      !busy && !pulling && !overlayOpen() && cash === S.cash && rack.every((k,i) => S.charms[i] === k);
    if (!stillHere()) return null;
    const current = forecast(0);
    const credit = k => Math.floor(CHARM[k.id].cost/2);
    const offers = rack.map((k,i) =>
      '<button data-swap="'+i+'" aria-pressed="false" '+(canReplace(k,item)?'':'disabled')+'>'+plate(k.id)+
      '<small>'+(protectedCharm(k)?'Eternal':!canReplace(k,item)?'No slot':'+$'+credit(k))+'</small></button>').join('');
    const deal = modal('<div class="cab-trade"><div class="cab-trade-title">'+picture(d.id)+
      '<div><small>Trade for · $'+d.cost+'</small><h2>'+d.name+'</h2><p>'+d.desc(null)+(item.mod?' '+Myths.mods[item.mod].name+' · '+Myths.mods[item.mod].desc:'')+'</p></div></div>'+
      '<div class="cabinet-rack" data-count="'+rack.length+'">'+offers+'</div><div class="cab-quote" aria-live="polite">'+
      'Pick a charm to sell. Its replacement takes the same slot.</div></div>',
      [['Cancel',false],['Trade',true,'primary']], 'bond-book cabinet exchange', false);
    const panel = $('#modalPanel'), submit = panel.querySelector('.btn.primary');
    submit.disabled = true;
    panel.querySelector('.btn').focus({preventScroll:true});
    let selected;
    const keys = e => { if (e.key==='Enter' || e.code==='Space') e.stopPropagation(); };
    panel.addEventListener('keydown',keys);
    const buttons = [...panel.querySelectorAll('[data-swap]')];
    buttons.forEach((button,i) => { button.onclick = () => {
      Sound.click();
      const k = selected = rack[i];
      const balance = cash + credit(k) - d.cost;
      const charms = rack.map(c => c === k ? newCharm(item) : c);
      const now = Bonds.active(), after = Bonds.active({...S,charms});
      const changes = [
        ...now.filter(p => !after.includes(p)).map(p => 'Lose '+p.name+'.'),
        ...after.filter(p => !now.includes(p)).map(p => p.name+' · '+p.desc),
        ...(k.inlay || k.path || k.mastery || k.n || k.entombed || k.mod ? ['Selling removes this charm’s upgrades and progress.'] : [])
      ];
      const sample = forecast(0, charms, balance);
      buttons.forEach(b => b.setAttribute('aria-pressed',String(b===button)));
      submit.disabled = balance < 0;
      submit.textContent = balance < 0 ? 'Short by $'+(-balance) : 'Trade · $'+balance+' left';
      panel.querySelector('.cab-quote').innerHTML = '<b>Sell '+CHARM[k.id].name+' for $'+credit(k)+
        ' · Buy '+d.name+' for $'+d.cost+'</b>'+(balance < 0 ? '' :
        '<div>Sample bank on 6, 7, 8 &nbsp; '+current.total+' → '+sample.total+'</div>')+
        '<div>'+changes.join(' ')+'</div>';
    }; });
    const confirmed = await deal;
    panel.removeEventListener('keydown',keys);
    return confirmed && selected && stillHere() && canReplace(selected,item) && cash+credit(selected) >= d.cost ? selected : null;
  }
  function refresh(button) {
    if (!S?.charms || button.hidden) return;
    const ready = (S.screen === 'shop' || S.stats.express) && S.charms.filter(Mastery.ready).length;
    const label = Foundry.ready() ? 'Fuse' : ready ? 'Evolve' : 'Rack';
    button.querySelector('span').textContent=label;
    button.classList.toggle('has-path',!!ready || Foundry.ready());
    button.title = (Foundry.ready()?'Fusion ready · ':'')+(ready?ready+' ready to evolve · ':'')+'Arrange charms, find pairs and browse the index (A)';
    button.setAttribute('aria-label',button.title);
  }
  document.addEventListener('keydown',e => {
    if (e.code!=='KeyA' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || $('#root').inert || $('dialog[open]')) return;
    if (S?.screen==='play'|| S?.screen==='shop') Bonds.inspect();
  });
  return {show,refresh,forecast,trade};
})();
