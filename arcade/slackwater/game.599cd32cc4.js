// The rules of a day: the clock, the tide, your pack, your money, your garden and what you owe. Nothing here touches the page, so tests can live a year in it.
import { F, FLOORS, MW, SHORE } from 'slackwater/defs.js';
import { World, tideLevel, tideOf, DOOR, BED, HOUSES, PLACES } from 'slackwater/world.js';
import { ITEMS, OBJ, MACH, RECIPES, CROPS, WRACK, LOOT, CHESTS, PLANS } from 'slackwater/items.js';
import { add, room, count, can, spend, take, worth } from 'slackwater/bag.js';
import { NODES, statsOf, openNode, levelOf, ARMS } from 'slackwater/skills.js';
import { Works, UPGRADE, MASTER, SPEED, has, topOf, xz } from 'slackwater/works.js';
import { extendInvent, newInv, inventStats } from 'slackwater/invent.js';
import { Deep, newBook, deepStats } from 'slackwater/deep.js';
import { extendShopLife } from 'slackwater/shoplife.js';
import { Shop, rankOf, RANK } from 'slackwater/shop.js';
import { FOLK, SELLS, BUILD, BAGS, TOOLS, TLEV, TCOST, tankCost, heartOf, giftFor, THANKS, PERK } from 'slackwater/folk.js';
import { goalFrom1, goalFrom2, goalFrom3, goalFrom4, goalFrom5, goalFrom6, goalFrom7, goalFrom8, goalFrom9, goalFrom10, DEBT, PROJECTS, GOALS, LETTERS, ORDERPOOL, ASK, PLACE_XP } from 'slackwater/story.js';
import { extendEvenings, EVENINGS } from 'slackwater/evenings.js';
import { PAGES, OFF, pageAt, faded } from 'slackwater/pages.js';
import { spread } from 'slackwater/spread.js';
import { Pets, fond } from 'slackwater/pets.js';
import { newPlayer, updatePlayer } from 'slackwater/player.js';
import { Townsfolk } from 'slackwater/town.js';
import { path } from 'slackwater/path.js';
import { Auction, LOTMIN } from 'slackwater/auction.js';
import { FX } from 'slackwater/fx.js';
import { RNG, clamp, rand, pick, hash } from 'slackwater/math.js';
import { Customs, startCustoms } from 'slackwater/customs.js';
import { extendGame } from 'slackwater/decorate.js';
import { SECRETS } from 'slackwater/items.js';
import { extendLeaf } from 'slackwater/leaf.js';
import { extendYield, FORAGE, TIDINGS } from 'slackwater/yield.js';
import { Sky } from 'slackwater/sky.js';
import { Fest } from 'slackwater/fest.js';
import { Lives, taleStats, taleSlack } from 'slackwater/lives.js';
import { Trade, newTrade, jobStats, jobSlack } from 'slackwater/trade.js';
import { Ever, newEver, everStats, everSlack, arrive } from 'slackwater/ever.js';
import { Life } from 'slackwater/life.js';
import { Play, newToys } from 'slackwater/play.js';
import { Voyage, newSail, sailStats } from 'slackwater/voyage.js';
import { BASE } from 'slackwater/isles.js';
import { Packet, newFreight } from 'slackwater/freight.js';
import { Crew, newCrew } from 'slackwater/crew.js';
import { Snap, newAlbum } from 'slackwater/snap.js';
import { Wake } from 'slackwater/wake.js';
import { extendEnding } from 'slackwater/ending.js';
import { Opening, extendOpening } from 'slackwater/opening.js';
import { extendStrain, newSeeds } from 'slackwater/strain.js';
import { extendWares, newWares } from 'slackwater/wares.js';
import { extendBriefs, newAsks } from 'slackwater/briefs.js';
import { extendCopies } from 'slackwater/copier.js';
import { extendJobs } from 'slackwater/jobs.js';
import { extendKeepsake } from 'slackwater/keepsake.js';
import { extendShow, newShow } from 'slackwater/judging.js';
import { extendBoxes, newBoxes } from 'slackwater/boxes.js';
import { extendCrafts } from 'slackwater/craftplay.js';
import { extendNotions } from 'slackwater/notions.js';
import { extendGreat } from 'slackwater/greatworks.js';
import { extendHafts } from 'slackwater/hafts.js';
import { extendAbroad } from 'slackwater/abroad.js';
import { rekey, wordsFor } from 'slackwater/rekey.js';
import { Somebodies, extendSome, newSome } from 'slackwater/somebody.js';
import { Days, newDays, extendDays } from 'slackwater/days.js';

export const MINUTE = 0.7, AIR = [45, 90, 150, 240], RAW = new Set(['plank', 'rope']);
import { S as seasonS, seasonOf, dayIn, yearOf, festDay } from 'slackwater/season.js';
export const weatherOf = (seed, day) => { if (day < 3) return 'clear'; if (festDay(day)) return seasonOf(day) === 3 ? 'snow' : 'clear'; if (day === 5) return 'storm'; let r = hash(day, 77, seed) * 100; for (const [w, p] of seasonS(day).sky) if ((r -= p) < 0) return w; return 'clear'; };
export const clock = h => { const m = Math.floor(h * 6) * 10, H = Math.floor(m / 60) % 24; return `${(H + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')}${H < 12 ? 'am' : 'pm'}`; };
export const KEEP = new Set(); for (const [x, z] of [[DOOR.x, DOOR.z], [DOOR.x, DOOR.z - 1], [DOOR.x, DOOR.z + 1], [68, 44], [68, 43], [68, 42], [68, 38], [68, 37], [68, 36], [64, 40], [65, 40], [66, 40]]) KEEP.add(z * MW + x); // never furnish a doorway

export class Game {
  constructor(view = null, snd = null) { this.view = view; this.snd = snd; this.fx = new FX(); this.ui = null; }
  start(seed = 7, save = null, legacy = null) {
    this.fx.clear(); this.seed = seed; this.world = new World(seed); this.world.gone = new Map(); this.time = 0; this.asleep = false; this.ledger = null; this.drops = []; this.tick = 0; this.bellT = -99; this.tillT = -9; this.signT = 0; this.doorT = 0; this.doorA = 0; this.notes = [];
    Object.assign(this, { day: 1, hour: 6.4, coin: 25, inv: new Array(24).fill(null), sel: 0, tools: { hatchet: 0, pick: 0, spade: 0, crowbar: 0, net: 0, can: 0, rod: 0, tank: 0 }, water: 0, waterKind: 'sweet', plans: new Set(), skills: {}, sxp: { keeper: 0, salvor: 0, sounder: 0, maker: 0, grower: 0 }, sp: 0, stage: 0, goal: 0, did: {}, met: {}, hearts: {}, talked: {}, gifted: {}, said: {}, perks: {}, places: {}, opened: {}, finds: {}, built: {}, letters: [], orders: [], pets: [], bag: 0, mlv: {}, ended: 0, weather: 'clear', boost: 0 });
    Object.assign(this, { evenings: { queue: [], live: null, past: {} }, first9: null, page9: null, cal9: newDays(), seeds9: newSeeds(), wares9: newWares(), asks9: newAsks(), copy9: [], jobs9: [], read9: {}, heard: {}, disc9: null, worn9: null, show9: newShow(), some9: newSome(), box9: newBoxes(), attic: {}, customs: startCustoms(), regs: {}, papers: {}, front: { board: 0, awn: 0, door: 0, name: 'SALVAGE' }, imp: {}, win: [], lampsHad: 0, rankHad: 0, styl: {}, tried: {}, auct: 0, hand: null, _mood: null, blends: [], gad: {}, crossed: {}, knack: {}, cup: null, roast: null, gullT: -1, lineT: -1, fests: { won: {} }, tales: {}, trade: newTrade(), ever: newEver(), inv9: newInv(), book: newBook(), sail: newSail(), freight: newFreight(), crew: newCrew(), album: newAlbum(), beds9: {}, figs: { t: {}, h: [] }, pins: [] }); this.house = new Customs(this); this.shop = new Shop(this); this.works = new Works(this); this.zoo = new Pets(this); this.st = statsOf({}); this.player = newPlayer(DOOR.x + 0.5, 54.2); this.town = new Townsfolk(this); this.toys = newToys(); this.life = null; this.play = null;
    if (save) this.load(save); else { this.setBlends(); this.furnish(); this.refresh(); this.attic = { producecrate: 1, lifering: 1, wallshelf: 1, ropecoil: 1 }; this.world.strew(new RNG(seed + 1), WRACK, 1.25); this.shop.roll(new RNG(seed + 11)); this.shop.next = null; if (legacy) { arrive(this, legacy); this.refresh(); } this.air = this.airMax(); }
    this.tide = tideLevel(this.day, this.hour, this.slack()); this.depth = this.depthAt(this.player.x, this.player.z); this.under = 0; this.life = new Life(this); this.play = new Play(this); this.packet = new Packet(this); this.hands = new Crew(this); this.somes = new Somebodies(this); this.snap = new Snap(this); this.wake = new Wake(this); this.first = new Opening(this); this.sky = new Sky(this); this.fest = new Fest(this); this.lives = new Lives(this); this.deals = new Trade(this); this.ever8 = new Ever(this); this.deep = new Deep(this); this.voy = new Voyage(this); this.days9 = new Days(this); this.tide = this.tideNow(); this.depth = this.depthAt(this.player.x, this.player.z); if (this.view) { this.view.setWorld(this.world); this.view.eye = this.player; }
    return this;
  }
  furnish() { const W = this.world, put = (x, z, id, o = {}) => W.objs.set(z * MW + x, { id, ...o }); put(71, 46, 'till'); put(66, 45, 'shelf', { w: [{ id: 'seaglass', n: 2 }, null, null] }); put(66, 47, 'barreltop', { w: [null] }); put(72, 44, 'oillamp'); put(70, 38, 'bench'); put(71, 38, 'chest', { s: new Array(24).fill(null) }); put(BED.x, BED.z, 'bedframe'); }

  // ---- what you are made of today ----
  refresh() {
    const s = this.st = statsOf(this.skills), h = w => heartOf(this.hearts[w] || 0) >= PERK[w][0], pet = k => { const p = this.pets.find(p => p.k === k && (!p.home || ['cat', 'octo', 'hermit'].includes(k))); return p ? fond(p) : 0; };
    const market = this.evenings.past[12]; if (market?.pick != null) s[market.pick ? 'lamp' : 'air'] += market.good ? 0.2 : 0.1;
    if (h('odile')) s.foot += 0.15; if (h('ivo')) s.mach += 0.1; if (h('pell')) s.air += 0.15; s.patience += pet('cat') * 0.4; s.mach += pet('octo') * 0.25; s.air += pet('jelly') * 0.3; s.fish += pet('otter') * 0.3; if (this.world?.lv.home) s.speed += 0.04 * this.world.lv.home;
    if (this.toys?.wish === this.day) { s.fineFind += 0.05; s.foot += 0.05; } taleStats(this.tales, s); jobStats(this.trade, s); everStats(this.ever, s); inventStats(this.inv9, s); deepStats(this.book, s); sailStats(this.sail, s, this.day); this.hands?.stats(s); this.cupStats(s); const cap = 24 + this.bag * 8 + s.slots; while (this.inv.length < cap) this.inv.push(null); return s;
  }
  slack() { return (heartOf(this.hearts.quill || 0) >= 2 ? 0.25 : 0) + (this.built.bell ? 0.5 : 0) + taleSlack(this.tales) + jobSlack(this.trade) + everSlack(this.ever); }
  tideNow(h = this.hour) { return tideLevel(this.day, h, this.slack()); }
  dial() { const t = tideOf(this.day), w = t.hold + this.slack() + t.run * 0.5; return [t.centre - w, w * 2]; } // the hours the sea is out, for the clock in the square
  airMax() { return AIR[this.tools.tank] * (1 + this.st.air); }
  cost(c, off = 0) { const k = (1 - this.st.cheap) * (1 - off), o = {}; for (const i in c) o[i] = i === 'coin' ? Math.round(c[i] * k) : c[i]; return o; }
  // Pays in coin from the purse and goods from the pack and the chests at home.
  reach() { const b = [this.inv]; for (const [i, o] of this.world.objs) if (Array.isArray(o.s)) b.push(o.s); return b; }
  afford(c) { const { coin = 0, ...ins } = c; return this.coin >= coin && can(this.reach(), ins); }
  pay(c) { if (!this.afford(c)) return false; const { coin = 0, ...ins } = c; spend(this.reach(), ins); this.coin -= coin; this.shop.day.spent += coin; if (coin) this.sound('pay'); return true; }
  earn(n, from) { n = Math.round(n); this.coin += n; if (from !== 'shop' && n) { const d = this.shop.day, book = d.income ||= {}; d.other += n; book[from] = (book[from] || 0) + n; } }
  xp(arm, n) { const a = levelOf(this.sxp[arm])[0]; this.sxp[arm] += n; const b = levelOf(this.sxp[arm])[0]; if (b > a) { this.sp += b - a; this.ui?.level(ARMS[arm].name, b); this.sound('level'); } }
  learn(id) { const n = NODES[id]; if (!openNode(this.skills, id) || this.sp < n.cost) return false; this.sp -= n.cost; this.skills[id] = 1; const air = this.airMax(); this.refresh(); this.air += this.airMax() - air; return true; }

  // ---- things ----
  sound(name, x, z, vol = 1, o) { if (x === undefined) this.snd?.play(name, { vol, ...o }); else this.snd?.at(name, x, z, vol, o); }
  hint(t, key) { this.ui?.hint(t, key); }
  give(id, n = 1, q = 0, from = '') {
    const left = add(this.inv, id, n, q), got = n - left; if (got) { if (!this.finds[id]) { this.finds[id] = this.day; if (from !== 'shop' && from !== 'craft') this.xp('salvor', 2); this.ui?.first(id); } if (from !== 'quiet') this.ui?.toast?.(id, got, q); this.ui?.dirty(); }
    if (left) { this.spill(id, left, q, this.player.x, this.player.z); this.hint('Your pack is full.', 'full'); } return got;
  }
  spill(id, n, q, x, z, up = 2.4) { const a = rand(6.28), s = rand(0.5, 1.5); this.drops.push({ id, n, q: q || 0, x: x + (Number.isInteger(x) ? 0.5 : 0), y: 0.35, z: z + (Number.isInteger(z) ? 0.5 : 0), vx: Math.cos(a) * s, vy: up + rand(1), vz: Math.sin(a) * s, t: 0, r: rand(6) }); }
  held() { return this.inv[this.sel]; }
  select(i) { if (i !== this.sel) { this.sel = i; this.player.link = null; this.sound('tick', undefined, undefined, 0.35); this.ui?.dirty(); } }
  finish(id) { return ITEMS[id].tags.length && Math.random() < this.st.fineFind ? (Math.random() < 0.2 ? 2 : 1) : 0; }
  roll(table) { let s = table.reduce((a, e) => a + e[1], 0) * Math.random(); for (const e of table) if ((s -= e[1]) <= 0) return [e[0], e[2] + Math.floor(Math.random() * (e[3] - e[2] + 1))]; return [table[0][0], 1]; }

  // ---- working on what is in front of you ----
  // Each tool has four levels; lv on a thing is the least that will mark it.
  toolFor(o) { const d = OBJ[o.id]; return d.tool === 'hand' ? null : d.tool; }
  tooHard(o) { const d = OBJ[o.id], need = (o.lock || d.lv || 1) - 1, t = this.toolFor(o); return t && this.tools[t] < need ? `${TLEV[need]} ${TOOLS[t].name.toLowerCase()}` : null; }
  damage(t) { return [14, 21, 32, 50][this.tools[t]] * (1 + this.st.hit); }
  hitNode(x, z, o, dx = 0, dz = 0) {
    const d = OBJ[o.id], t = this.toolFor(o), hard = this.tooHard(o); this.view?.shake(x, z, this.time); if (hard) { this.fx.sparks(x + 0.5, 0.5, z + 0.5, 0xffe0a0, 5, 0.6); this.sound('clang', x, z, 0.7); this.hint(`That wants a ${hard}.`, 'hard'); return false; }
    const pry = d.tool === 'crowbar' ? 1 + this.st.pry : 1; o.hp = (o.hp ?? d.hp) - this.damage(t) * pry * rand(0.92, 1.08); const C = { hatchet: [0xf0c890, 0x8fb06a], pick: [0xc8c4d4, 0x8a86a0], spade: [0xe8d0a8, 0xb89c88], crowbar: [0xc89868, 0x8a6048] }[t] || [0xf0e0c0, 0xc0a080]; this.fx.chips(x + 0.5, 0.45, z + 0.5, pick(C), 7, dx, dz, 0.9); if (d.tree) this.fx.chips(x + 0.5, 1.4, z + 0.5, 0x8fb06a, 4, 0, 0, 0.5);
    this.sound(t === 'hatchet' ? (o.id === 'kelpstalk' ? 'leaf' : 'chop') : t === 'spade' ? 'dig' : t === 'crowbar' ? 'pry' : 'mine', x, z, 0.8); if (o.hp <= 0) { this.breakNode(x, z, o); return true; } return false;
  }
  breakNode(x, z, o) {
    const d = OBJ[o.id], st = this.st, W = this.world, i = z * MW + x, away = i >= BASE, land = z < SHORE || (away && W.isle !== 'mine'), arm = (land && !d.loot && d.tool !== 'pick') || (z < SHORE && !d.loot) ? 'grower' : 'salvor'; if (o.id === 'wreckchest') return this.openChest(x, z, o);
    if (o.fixed) W.gone.set(i, { id: o.id, d: this.day + (d.back || 99999) }); W.setObj(x, z, null); const out = [], mul = (land && (d.tool === 'hand' || d.tree) && st.forage ? 2 : 1) * (Math.random() < st.twice ? 2 : 1) * (/lode$/.test(o.id) && this.sail.table ? 1.5 : 1);
    for (const [id, a, b] of d.drops || []) { const n = Math.round((a + Math.floor(Math.random() * (b - a + 1))) * mul); if (n) out.push([id, n]); } if (d.bonus && Math.random() < d.bonus[1]) out.push([d.bonus[0], 1]);
    if (d.loot === 'dig') { out.push(this.roll(LOOT.dig)); if (st.dig || Math.random() < 0.15) out.push(this.roll(LOOT.dig)); this.count('dug'); if (o.rich) this.play.rich(x, z); } else if (d.loot === 'crate' || d.loot === 'iron') { const k = (d.loot === 'iron' ? 3 : 2) + (Math.random() < st.crate ? 1 : 0); for (let j = 0; j < k; j++) out.push(this.roll(LOOT[d.loot])); this.count('crates'); } else if (d.loot === 'lode' || d.loot === 'cart') { const L = this.voy.lodes(d.loot); for (let j = 0; j < 2; j++) { const e = L[Math.max(0, L.findIndex(((s) => q => (s -= q[1]) <= 0)(Math.random() * L.reduce((a, q) => a + q[1], 0))))]; out.push([e[0], Math.max(1, Math.round((1 + Math.random() * (e[2] - 0.5)) * (d.loot === 'lode' && this.sail.table ? 1.5 : 1)))]); } this.count(d.loot === 'lode' ? 'knocked' : 'crates'); if (d.loot === 'lode') { this.punch = 1; this.sound('discover', x, z, 0.6); this.fx.ring(x + 0.5, z + 0.5, 0xffe0a0, 2.4, 0.7); } }
    for (const [id, n] of out) for (let k = n; k > 0;) { const m = Math.min(k, n > 6 ? 3 : 1); this.spill(id, m, this.finish(id), x, z, 3); k -= m; }
    this.xp(arm, 1.2 + (d.hp || 1) * 0.055 + (d.loot ? 2.5 : 0)); this.fx.dust(x + 0.5, z + 0.5, land ? 0xc8b0a0 : 0xd8c8b8, 6); this.sound(d.tree ? 'fell' : d.loot === 'dig' ? 'popdig' : d.loot ? 'crack' : d.tool === 'pick' ? 'rubble' : 'leaf', x, z, 0.9); if (d.tree || d.loot === 'iron') this.view && (this.punch = 0.6);
  }
  openChest(x, z, o) {
    if (this.opened[o.loot]) return; const c = CHESTS[o.loot]; o.open = 1; this.opened[o.loot] = this.day; this.earn(c.coin, 'find'); for (const id in c.items) this.spill(id, c.items[id], 0, x, z, 3.4); if (c.plan) this.plans.add(c.plan); this.xp('salvor', 30); this.count('chests'); if (o.loot === 'perdita') this.did.perdita = 1;
    this.fx.ring(x + 0.5, z + 0.5, 0xffe27a, 2.4, 0.6); this.fx.sparks(x + 0.5, 0.6, z + 0.5, 0xffe27a, 26, 1); this.sound('chest', x, z); this.punch = 1; let pet = null; if (c.pet) pet = this.zoo.add(c.pet, x + 0.5, z + 1.4);
    this.ui?.found({ coin: c.coin, plan: c.plan && PLANS[c.plan], text: c.text, pet }); this.ui?.dirty();
  }
  gather(x, z, o) { // things you take with your hands
    const d = OBJ[o.id]; if (d.pick) { const id = d.pick, n = Math.random() < this.st.twice ? 2 : 1, q = this.finish(id); if (!room(this.inv, id, q)) { this.hint('Your pack is full.', 'full'); return false; } this.world.setObj(x, z, null); this.give(id, n, q); this.count('picked'); this.xp(z < SHORE || (z * MW >= BASE && this.world.isle !== 'mine') ? 'grower' : 'salvor', 0.8 + Math.sqrt(ITEMS[id].value) * 0.22); this.sound(q ? 'fine' : 'pickup', x, z, 0.7, { pitch: 1 + Math.min(0.5, (this.chain = this.time - (this.chT || 0) < 1.6 ? (this.chain || 0) + 0.04 : 0)) }); this.chT = this.time; this.fx.text(x + 0.5, 0.5, z + 0.5, '+' + n, { c: q ? '#ffe27a' : '#fff6e0', size: 14, life: 0.6 }); return true; }
    if (d.critter) { this.world.setObj(x, z, null); const n = 1 + (Math.random() < this.tools.net * 0.3 ? 1 : 0); this.give(d.drops[0][0], n, this.finish(d.drops[0][0])); this.count('picked'); this.xp('salvor', 2.5); this.sound('snatch', x, z, 0.8); return true; } this.breakNode(x, z, o); this.count('picked'); if (o.id === 'gannetnest') this.voy.robbed(x + 0.5, z + 0.5); return true;
  }
  count(k, n = 1) { this.did[k] = (this.did[k] || 0) + n; }

  // ---- the garden ----
  bed(x, z) { return FLOORS[this.world.floor(x, z)].bed ? this.world.floor(x, z) : 0; }
  plant(x, z, seed) { if (!this.bed(x, z) || this.world.obj(x, z)) return false; const c = ITEMS[seed].seed; if (!take([this.inv], seed, 1)) return false; this.world.setObj(x, z, { id: 'crop', c, g: 0, lk: 0, nt: 0, dry: this.world.floor(x, z) === F.tilled ? 1 : 0 }); this.count('planted'); this.xp('grower', 1.5); this.sound('plant', x, z, 0.8); this.fx.dust(x + 0.5, z + 0.5, 0x8f5a52, 4); this.ui?.dirty(); return true; }
  wet(x, z, kind) { if (!this.bed(x, z)) return false; const f = kind === 'brine' ? F.brined : F.wet; if (this.world.floor(x, z) === f) return false; this.world.setFloor(x, z, f); const o = this.world.obj(x, z); if (o?.id === 'crop') o.dry = 0; return true; }
  canHolds() { return [20, 32, 50, 90][this.tools.can]; }
  pour(x, z) { if (this.water <= 0) { this.hint('The can is empty. The pump in the square has sweet water and the sea has the other kind.', 'dry'); this.sound('deny'); return false; } let n = 0; for (const dx of this.st.wide ? [0, -1, 1] : [0]) if (this.wet(x + dx, z, this.waterKind)) { n++; for (let i = 0; i < 7; i++) this.fx.add({ x: x + dx + rand(0.15, 0.85), y: 0.5, z: z + rand(0.2, 0.8), vx: 0, vy: -0.6, vz: 0, g: 9, life: 0.3, s: 2, c: this.waterKind === 'brine' ? 0xc8f4e8 : 0x8ad0f0, k: 1 }); } if (!n) return false; this.water--; this.count('watered', n); this.xp('grower', 0.6 * n); this.sound('pour', x, z, 0.7); this.ui?.dirty(); return true; }
  fill(kind) { const full = this.canHolds(); if (this.water >= full && this.waterKind === kind) return false; this.water = full; this.waterKind = kind; this.sound('fill'); this.hint(kind === 'brine' ? 'The can is full of sea water.' : 'The can is full of sweet water.', 'fill'); this.ui?.dirty(); return true; }
  ripe(o) { return o.id === 'crop' && o.g >= CROPS[o.c].days; }
  cropDone(x, z, o) { const c = CROPS[o.c]; if (c.again) o.g = c.days - c.again; else { this.world.setObj(x, z, null); if (o.cl) this.spill('cloche', 1, 0, x, z); } }
  harvest(x, z, o, alone) {
    const c = CROPS[o.c], st = this.st; if (!this.ripe(o)) return false; this.count('h_' + o.c); const { n, q } = this.reap(o); this.cropDone(x, z, o); this.spill(o.c, n, q, x, z, 2.8); if (o.c === 'pearlonion' && Math.random() < 0.05) this.spill('pearl', 1, 0, x, z, 3); if (Math.random() < st.seed) this.spill('s_' + o.c, 1, 0, x, z); this.count('harvest'); this.xp('grower', 4 + Math.sqrt(ITEMS[o.c].value) * 0.9); this.sound('harvest', x, z); this.fx.chips(x + 0.5, 0.4, z + 0.5, 0x8fb06a, 9); if (q) this.fx.sparks(x + 0.5, 0.5, z + 0.5, 0xffe27a, 12, 0.7); if (this.gad.g_shears && !alone) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const p = (dx || dz) && this.world.obj(x + dx, z + dz); if (p && this.ripe(p)) this.harvest(x + dx, z + dz, p, 1); } return true;
  }

  // ---- your furniture ----
  canPlace(id, x, z) {
    const it = ITEMS[id], W = this.world; if (it.part) return 'That goes in a machine.'; if (!it.floor) return this.fits(it.obj, x, z); if (!W.lot(x, z) || W.wall(x, z)) return 'Only inside your own fence.'; if (it.floor) { const f = F[it.floor]; if (W.floor(x, z) === f || (it.floor === 'tilled' && (this.bed(x, z) || W.roofed(x, z) || W.obj(x, z)))) return 'Not there.'; if (this.bed(x, z) && W.obj(x, z)) return 'Something is growing there.'; return null; } return null;
  }
  place(x, z) {
    const s = this.held(); if (!s) return false; const it = ITEMS[s.id]; if (!(it.obj || it.floor)) return false; const no = this.canPlace(s.id, x, z); if (no) return no; take1(this.inv, this.sel); if (it.floor) { this.world.setFloor(x, z, F[it.floor]); if (it.floor === 'tilled') this.count('beds'); } else { const o = this.makeObj(it.obj); this.world.setObj(x, z, o); if (MACH[it.obj]) this.count('placed_' + it.obj); }
    this.fresh(); this.view?.shake(x, z, this.time); this.fx.dust(x + 0.5, z + 0.8, 0xd8c8b0, 5); this.sound('place', x, z); this.ui?.dirty(); return true;
  }
  lift(x, z) { // take one of your own things up again
    const o = this.world.obj(x, z), d = o && OBJ[o.id]; if (!d?.mine || !this.world.lot(x, z)) return false; if (o.id === 'bedframe') return 'You will want that later.'; if (o.s?.some(Boolean)) return 'Empty it first.'; if (o.q?.length) return 'It is in the middle of something.'; if (o.egg > 0) return 'There is somebody in there.'; if (o.tray) return 'There are leaves in it.'; if (o.br?.n >= 8) this.give(o.br.id, Math.floor(o.br.n / 8), o.br.q, 'quiet'); if (o.cl) this.give('cloche', 1, 0, 'quiet'); if (o.ck) this.give(o.ck.id, o.ck.n, o.ck.q || 0, 'quiet');
    if (o.w) for (const s of o.w) if (s) this.give(s.id, s.n, s.q || 0, 'quiet'); if (o.out) for (const s of o.out) this.give(s.id, s.n, s.q || 0, 'quiet'); if (o.lv) (this.mlv[o.id] ||= []).push(o.lv); for (const p of o.pt || []) this.give(p, 1, 0, 'quiet'); const back = this.works.drop(z * MW + x); if (back) this.give('tube', back, 0, 'quiet'); this.world.setObj(x, z, null); this.give(o.id === 'crop' ? 's_' + o.c : o.id, 1, 0, 'quiet'); this.fresh(); this.sound('lift', x, z); this.ui?.dirty(); return true;
  }
  collect(x, z, o) { if (!o.out?.length) return false; let n = 0; for (const s of o.out.splice(0)) { const got = add(this.inv, s.id, s.n, s.q || 0); n += s.n - got; if (got) o.out.push({ ...s, n: got }); if (s.n - got) { if (!this.finds[s.id]) { this.finds[s.id] = this.day; this.ui?.first(s.id); } this.ui?.toast(s.id, s.n - got, s.q); if (s.q) this.fx.sparks(x + 0.5, 1, z + 0.5, 0xffe27a, 10, 0.7); } } o.stuck = 0; o.fresh = 0; if (n) { this.sound('collect', x, z); this.view?.shake(x, z, this.time); this.fx.text(x + 0.5, 1.2, z + 0.5, '+' + n, { c: '#ffe27a', size: 17 }); this.ui?.dirty(); } else this.hint('Your pack is full.', 'full'); return n > 0; }
  // Puts what you are holding on a shelf. Returns how many went.
  stock(o, k, s, n) { const cap = this.shop.shelfMax(), it = ITEMS[s.id]; if (!it.value || it.seed) return 0; const w = o.w[k]; if (w && (w.id !== s.id || (w.q || 0) !== (s.q || 0))) return 0; const m = Math.min(n, s.n, cap - (w?.n || 0)); if (m <= 0) return 0; if (w) w.n += m; else o.w[k] = s.q ? { id: s.id, n: m, q: s.q } : { id: s.id, n: m }; s.n -= m; (o._j ||= [])[k] = this.time; this.count('shelved'); this.sound('shelve'); this.ui?.dirty(); return m; }
  stockHeld(x, z, o) { const s = this.held(); if (!s) return false; let k = o.w.findIndex(w => w && w.id === s.id && (w.q || 0) === (s.q || 0) && w.n < this.shop.shelfMax()); if (k < 0) k = o.w.findIndex(w => !w); if (k < 0) return false; const m = this.stock(o, k, s, s.n); if (!s.n) this.inv[this.sel] = null; return m > 0; }

  // ---- making ----
  need(r) { if (!this.st.joiner || !ITEMS[r.out].furniture) return r.in; const o = {}; for (const k in r.in) o[k] = Math.max(1, Math.ceil(r.in[k] * 0.67)); return o; }
  craft(r, x, z, times = 1) { let n = 0; for (; n < times; n++) { if (!spend(this.works.bags(x, z), this.need(r))) break; const q = ITEMS[r.out].tags.length && !ITEMS[r.out].furniture ? this.works.quality(null) : 0; this.give(r.out, r.n * (Math.random() < this.st.twin && !ITEMS[r.out].furniture ? 2 : 1), q, 'craft'); this.made(r, null, x, z, true); } const o = n && this.world.obj(x, z); if (o) o._c = [this.time, r.out]; return n; }
  // Three things on the bench and see what happens. Nothing ventured.
  tinker(ids) {
    ids = ids.filter(Boolean); if (ids.length < 2) return null; const key = [...ids].sort().join('+'), p = this.player, bags = this.works.bags(Math.floor(p.x), Math.floor(p.z)), need = {}; for (const id of ids) need[id] = (need[id] || 0) + 1; if (!can(bags, need)) return null; const S = SECRETS.find(s => Object.keys(s.ins).length === ids.length && Object.keys(s.ins).every(k => ids.includes(k)));
    this.hour = Math.min(25.9, this.hour + 1 / 6); this.count('tinkered'); if (S) { spend(bags, need); const fresh = !this.plans.has('x_' + S.out); this.plans.add('x_' + S.out); if (fresh) { this.count('secrets'); this.xp('maker', 45); } this.give(S.out, 1, 0, 'craft'); this.tried[key] = 3; this.sound('discover'); this.punch = 1; return { hit: S, fresh }; }
    const heat = Math.max(0, ...SECRETS.filter(s => !this.plans.has('x_' + s.out)).map(s => ids.filter(id => s.ins[id]).length)); this.tried[key] = Math.min(2, heat); let lost = null; if (heat < 2) { lost = pick(ids); take(bags, lost, 1); } this.sound(heat > 1 ? 'warm' : 'cold'); return { heat: Math.min(2, heat), lost };
  }
  made(r, o, x, z, live) { const id = r.out, it = ITEMS[id]; const before = this.did['m_' + id] || 0; this.count((it.obj ? 'b_' : 'm_') + id, it.obj ? 1 : r.n); if (!it.obj && it.tags.length) { const M = MASTER.findLast(m => before < m && before + r.n >= m); if (M) { this.xp('maker', 12 + MASTER.indexOf(M) * 20); this.ui?.mastered?.(id, MASTER.indexOf(M)); this.sound('fine'); } } if (it.tags.length && !RAW.has(id) && !it.furniture) this.count('goods', r.n); this.xp('maker', 1.6 + Math.sqrt(it.value * r.n) * 0.5); if (o && live && this.near(x, z, 12)) { this.snd?.ready?.(o, x, z); this.fx.text(x + 0.5, 1.5, z + 0.5, it.name, { c: '#ffe27a', size: 13, life: 1.1 }); } }
  near(x, z, r) { return Math.abs(this.player.x - x) < r && Math.abs(this.player.z - z) < r; }
  machines() { let n = 0; for (const o of this.world.objs.values()) if (MACH[o.id]) n++; return n; }
  upMachine(o) { const lv = o.lv || 0; if (lv >= topOf(this)) return false; if (!this.pay(this.cost(UPGRADE[lv]))) return false; o.lv = lv + 1; this.count('levelled'); this.xp('maker', 20); return true; }

  // ---- the town ----
  hearts2(w, n) { const a = heartOf(this.hearts[w] || 0); this.hearts[w] = (this.hearts[w] || 0) + n; const b = heartOf(this.hearts[w]); if (b > a) { this.refresh(); if (b === PERK[w][0]) { this.ui?.note(PERK[w][1]); } } return b > a; }
  talk(w) { const f = FOLK[w], h = heartOf(this.hearts[w] || 0), pool = f.say.slice(0, h + 1).flat(), seen = this.said[w] ||= []; this.lives.fresh = this.talked[w] !== this.day; if (this.lives.fresh) { this.talked[w] = this.day; this.hearts2(w, 5); this.met[w] = 1; } const fs = this.fest?.say(w); if (fs) return fs; const ls = this.lives.line(w); if (ls) return ls; let k = pool.findIndex((_, i) => !seen.includes(i)); if (k < 0) { k = Math.floor(Math.random() * pool.length); } else seen.push(k); return pool[k]; }
  gift(w, i) { const s = this.inv[i]; if (!s || this.gifted[w] === this.day || ITEMS[s.id].furniture || ITEMS[s.id].seed) return null; const n = giftFor(w, s.id) + (s.q || 0) * 5, tier = [40, 20, 14, 8, 3].find(t => giftFor(w, s.id) >= t); take1(this.inv, i); this.gifted[w] = this.day; this.hearts2(w, n); this.count('gifts'); this.sound(tier >= 20 ? 'heart' : 'click'); this.ui?.dirty(); return [pick(THANKS[tier]), tier]; }
  buyPlan(w, id) { const e = SELLS[w].plans.find(p => p[0] === id); if (this.plans.has(id) || !this.pay(this.cost({ coin: e[1] }))) return false; this.plans.add(id); this.count('plans'); this.sound('plan'); return true; }
  buy(w, id, price, n = 1) { if (this.coin < price * n || room(this.inv, id) < n) return false; this.coin -= price * n; this.shop.day.spent += price * n; this.give(id, n, 0, 'craft'); this.sound('pay'); return true; }
  sellRate() { return heartOf(this.hearts.fenwick || 0) >= 2 ? 0.67 : 0.5; }
  pawn(i, all) { /* a seed goes for next to nothing: he has nowhere to plant it */ const s = this.inv[i]; if (!s || !ITEMS[s.id].value) return 0; const n = all ? s.n : 1, c = Math.max(1, Math.floor(worth(s.id, s.q) * this.sellRate() * (ITEMS[s.id].seed ? 0.2 : 1) * n)); s.n -= n; if (!s.n) this.inv[i] = null; this.earn(c, 'pawn'); this.sound('coin'); this.ui?.dirty(); return c; }
  upTool(t) { const lv = this.tools[t], C = t === 'tank' ? tankCost : TCOST; if (lv >= 3 || !this.pay(this.cost(C[lv]))) return false; this.tools[t]++; this.count('tooled'); this.air = this.airMax(); this.sound('anvil'); this.ui?.dirty(); return true; }
  buildCost(k) { return this.world.lv[k] < BUILD[k].cost.length ? this.cost(BUILD[k].cost[this.world.lv[k]], heartOf(this.hearts.bettany || 0) >= 2 ? 0.1 : 0) : null; }
  build(k) { const c = this.buildCost(k); if (!c || !this.pay(c)) return false; const lv = { ...this.world.lv }; lv[k]++; this.world.layShop(lv); this.rehome(); this.refresh(); this.fresh(); this.count('built'); this.xp('keeper', 40); this.sound('build'); this.punch = 1; return true; }
  buyBag() { if (this.bag > 1 || !this.pay(this.cost(BAGS[this.bag]))) return false; this.bag++; this.refresh(); this.sound('buy'); this.ui?.dirty(); return true; }
// ---- the bill ----
  bill() { return this.ever.towns.length ? DEBT.map((d, i) => ({ ...d, to: i + 1, sum: this.ever8.owed(d) })) : PAGES; }
  page() { return pageAt(this.bill(), this.stage); }
  // Things to be done, on the page that is open: how many of each, counted from when it was turned to.
  deeds(d = this.bill()[this.page()]) { if (!d?.do) return []; const i = this.page(), P = this.page9?.i === i ? this.page9 : this.page9 = { i, d: this.day, b: d.do.map(e => e.from0 ? 0 : e.c(this) || 0) }; return d.do.map((e, k) => ({ t: e.t, n: e.n, c: Math.max(0, Math.min(e.n, (e.c(this) || 0) - (P.b[k] || 0))) })); }
  debt(i = this.page()) { const d = this.bill()[i]; if (!d || !d.do || i !== this.page()) return d; const L = this.deeds(d), got = L.filter(e => e.c >= e.n).length, off = Math.max(0, got - d.need) * OFF, ink = faded(d, this.day - (this.page9.d ?? this.day)); return { ...d, full: d.sum, sum: Math.round(d.sum * (1 - off) * (1 - ink) / 10) * 10, ink, deeds: L, got, short: Math.max(0, d.need - got) }; }
  goalD(G) { if (G === this.first.step) return this.first.directions(G, clock); const d = G.page == null || !this.ever.towns.length ? null : this.debt(); return d ? `${d.sum.toLocaleString('en-GB')}, for "${d.title.toLowerCase()}". The Harbour Office, in the building with the clock.` : G.d; }
  payDebt() { const d = this.debt(); if (!d || d.short || this.coin < d.sum) return null; const was = this.stage; this.coin -= d.sum; this.shop.day.spent += d.sum; this.stage = d.to; if (d.do && EVENINGS[this.page()]) this.evenings.queue.push(this.page()); this.world.stage = this.stage; this.page9 = null; this.deeds(); this.sound('stamp'); this.punch = 1; this.xp('keeper', 40 + 24 * this.page()); this.hearts2('quill', d.do ? 9 : 25); while (this.orders.length < 2) this.order(new RNG(this.seed + this.day * 31 + this.orders.length)); return { ...d, was }; }
  fund(id) { const p = PROJECTS.find(p => p.id === id); if (this.built[id] || (p.stage || 0) > this.stage || !this.pay(this.cost(p.cost))) return false; this.built[id] = this.day; for (const w in FOLK) this.hearts2(w, 12); this.shop.standing += 12; this.xp('keeper', 80); this.sound('build'); return true; }
  order(rng) { const pool = ORDERPOOL.filter(o => (o[2] || 0) <= this.stage && !this.orders.some(q => q.id === o[0])); if (!pool.length || this.orders.length >= 3 + this.st.orders) return; const top = pool.filter(o => (o[2] || 0) >= this.stage - 1), [id, n0] = rng.pick(top.length && rng.next() < 0.75 ? top : pool), n = Math.max(1, Math.round(n0 * rng.range(0.7, 1.15))), who = rng.pick(Object.keys(FOLK)), by = this.day + rng.int(3, 6); this.orders.push({ who, id, n, by, pay: Math.round(ITEMS[id].value * n * rng.range(1.55, 1.9)), t: rng.int(0, ASK.length - 1) }); }
  orderPay(o) { return Math.round(o.pay * (1 + this.st.order)); }
  fillOrder(i) { const o = this.orders[i]; if (!o || !take(this.reach(), o.id, o.n)) return 0; const c = this.orderPay(o); this.orders.splice(i, 1); this.earn(c, 'order'); this.hearts2(o.who, 14); this.shop.standing += 2.5; this.xp('keeper', 8 + Math.sqrt(c)); this.count('orders'); this.sound('orderdone'); this.ui?.dirty(); return c; }
  read() { const s = this.held(); if (s?.id !== 'letter') return null; const k = LETTERS.findIndex((_, i) => !this.letters.includes(i)); take1(this.inv, this.sel); this.ui?.dirty(); if (k < 0) return ['Blank', 'The paper is quite dry. It has not been written yet.']; this.letters.push(k); this.xp('sounder', 10); return LETTERS[k]; }
  drink() { const s = this.held(); if (s?.id !== 'tonic') return false; take1(this.inv, this.sel); this.boost = 60; this.air = this.airMax() + 60; this.sound('drink'); this.hint('It tastes like being shouted at. You could hold your breath for a week.', 'tonic'); this.ui?.dirty(); return true; }

  // ---- the sea ----
  depthAt(x, z) { return z < SHORE - 0.2 ? 0 : Math.max(0, this.tide - this.world.bedSmooth(x, z)); }
  drown() { const at = this.voy.safe(), lost = []; if (!this.st.safe && !this.did.lifeboat) { const loose = this.inv.map((s, i) => [s, i]).filter(([s]) => s && !ITEMS[s.id].furniture && !ITEMS[s.id].seed && !ITEMS[s.id].tube); loose.sort(() => Math.random() - 0.5); for (const [s, i] of loose.slice(0, 3)) { const n = Math.ceil(s.n / 2); lost.push([s.id, n]); s.n -= n; if (!s.n) this.inv[i] = null; } } const p = this.player; [p.x, p.z] = at || [84.5, 56.4]; p.vx = p.vz = 0; p.fish = null; p.goto = null; this.hour = Math.min(25.4, this.hour + 1); this.air = this.airMax(); this.boost = 0; this.under = 0; this.critters = []; this.sound('rescue'); this.count('rescued'); this.ui?.rescued(lost); this.ui?.dirty(); }

  // ---- the clock ----
  update(dt, I) {
    if (this.asleep) return; this.time += dt; const min = dt / MINUTE / (this.pace || 1) * this.play.rate, was = this.hour, tw = this.tide; this.hour += min / 60 * this.first.rate(); this.tide = this.tideNow(); this.market = !!this.built.market && tideOf(this.day).spring;
    updatePlayer(this, dt, I); this.shop.update(dt); this.town.update(dt); this.first.update(dt); this.zoo.update(dt); if (this.cup && (this.cup.t -= dt) <= 0) { this.cup = null; this.refresh(); this.ui?.dirty(); } this.seaLife(dt); this.deep.update(dt); this.loose(dt); this.life.update(dt); this.play.update(dt); this.packet.update(dt); this.hands.update(dt); this.somes.update(dt); this.wake.home(); this.sky.update(dt); this.fest.update(dt); this.days9.update(dt); this.lives.update(dt); this.deals.update(dt); this.ever8.update(dt); this.voy.update(dt);
    this.works.porter(dt, (x, z, X, Z) => path(this.shop.blocked, x, z, X, Z)); if ((this.mt = (this.mt || 0) + min) > 0.4) { this.works.tick(this.mt); this.mt = 0; } this.works.fly(dt); this.fx.update(dt); this.doorT -= dt; const p = this.player, by = Math.hypot(p.x - DOOR.x - 0.5, p.z - DOOR.z - 0.6) < 1.15; this.doorA += ((this.doorT > 0 || by ? -1.35 : 0) - this.doorA) * Math.min(1, dt * 9); this.signT = Math.max(0, this.signT - dt); this.punch = Math.max(0, (this.punch || 0) - dt * 3.2);
    if (tideOf(this.day).centre + tideOf(this.day).hold + this.slack() - (this.built.bell ? 0.35 : 0) > was && tideOf(this.day).centre + tideOf(this.day).hold + this.slack() - (this.built.bell ? 0.35 : 0) <= this.hour && !this.days9.D?.sea) { this.bellT = this.time; this.sound('tidebell'); this.life.scare(52, 46, 15); if (p.z > SHORE - 4) this.hint('The Tide Bell. The sea has turned.', 'bell'); }
    if ((this.tick += dt) > 0.4) { this.tick = 0; this.slow(); } if (this.weather === 'storm' && Math.random() < dt * 0.06) { this.flash = 1; this.sound('thunder', undefined, undefined, 0.6); } this.flash = Math.max(0, (this.flash || 0) - dt * 2.6);
    if (this.hour >= 26) this.sleep(true);
  }
  slow() {
    const p = this.player, W = this.world; this.paper = this.shop.wares().some(w => w.s.id === 'broadside') ? 1 : 0; if (p.z > SHORE + 0.6 && p.z < 200) this.did.sand = 1; if (this.under > 0.5) this.did.dived = 1;
    for (const q of PLACES) if (!this.places[q.id] && Math.hypot(p.x - q.x, p.z - q.z) < q.r) { this.places[q.id] = this.day; this.xp(q.z > 90 ? 'sounder' : 'salvor', PLACE_XP); this.ui?.banner(q.name, q.sub, 3.6); this.sound('place_found'); }
    for (const [i, o] of W.objs) if (o.hatch) { o.hatch = 0; o.egg = undefined; delete o.egg; this.hatch(...xz(i)); }
    const on9 = this.onward9(); if (!on9) { const j = GOALS.findIndex((q, i) => i >= this.goal && q.page != null); if (j > this.goal && GOALS[j].c(this)) { for (; this.goal < j; this.goal++) { const q = GOALS[this.goal]; if (q.coin && (q.c(this) || 0) >= q.n) this.earn(q.coin, 'goal'); } } } /* a page turned early takes its errands with it */ const G = on9 ? null : GOALS[this.goal]; if (G && (G.c(this) || 0) >= G.n) { this.goal++; if (G.coin) this.earn(G.coin, 'goal'); this.ui?.goalDone(G); this.sound('goal'); }
    this.ladder(); if (this.imp.bell > 1 && Math.floor(this.hour * 4) !== this.bellQ) { this.bellQ = Math.floor(this.hour * 4); this.collectAll(); }
  }
  hatch(x, z) { const pool = ['gull', 'hermit', 'otter', 'octo', 'jelly'].filter(k => !this.pets.some(p => p.k === k)); if (!pool.length) { this.give('gem1', 1); this.hint('No one in there. Only an opal, and a note saying sorry.', 'egg'); return; } const p = this.zoo.add(pick(pool), x + 0.5, z + 1.2); this.fx.ring(x + 0.5, z + 0.5, 0xffe27a, 2, 0.6); this.fx.chips(x + 0.5, 0.4, z + 0.5, 0xf0e8d8, 16); this.sound('hatch', x, z); this.ui?.found({ pet: p, text: 'The egg has changed its mind.' }); }
  loose(dt) { const p = this.player, R = (this.first.on ? 3.6 : 1.35) + this.st.magnet; for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i]; d.t += dt; d.vy -= 12 * dt; d.y += d.vy * dt; if (d.y < 0.06) { if (d.rain9 === 1) { d.rain9 = 2; if (Math.hypot(d.x - p.x, d.z - p.z) < 8) this.sound('squelch', d.x, d.z, 0.35, { pitch: 0.9 + d.r / 15 }); } d.y = 0.06; d.vy = d.vy < -1.2 ? -d.vy * 0.35 : 0; d.vx *= 0.5; d.vz *= 0.5; } const nx = d.x + d.vx * dt, nz = d.z + d.vz * dt; if (!this.world.wall(Math.floor(nx), Math.floor(nz))) { d.x = nx; d.z = nz; } if (d.t < 0.38) continue; const dx = p.x - d.x, dz = p.z - d.z, l = Math.hypot(dx, dz); if (l < R && room(this.inv, d.id, d.q)) { d.vx = dx / l * 7.5; d.vz = dz / l * 7.5; if (d.y < 0.1) d.vy = 1.5; if (l < 0.36) { this.drops.splice(i, 1); this.give(d.id, d.n, d.q); this.chain = this.time - (this.chT || 0) < 1.2 ? Math.min(0.7, (this.chain || 0) + 0.05) : 0; this.chT = this.time; this.sound(d.q ? 'fine' : 'pickup', undefined, undefined, 0.6, { pitch: 1 + this.chain }); } } else { d.vx *= 0.9; d.vz *= 0.9; } } }
  // What drifts about down there once the water is over your head.
  seaLife(dt) {
    const p = this.player, L = this.critters ||= []; if (this.under < 0.5) { if (L.length) L.length = 0; return; } this.lifeT = (this.lifeT || 0) - dt; const zn = this.world.zone(Math.floor(p.x), Math.floor(p.z)), cap = { strand: 0, kelp: 3, wrecks: 4, parish: 5, rift: 6 }[zn] || 0;
    if (this.lifeT <= 0) { this.lifeT = 1.4; if (!this.deep.beast() && L.reduce((n, c) => n + (c.k !== 'fish'), 0) < cap) { const a = rand(6.28), x = p.x + Math.cos(a) * 11, z = p.z + Math.sin(a) * 8, deep = zn === 'rift' || zn === 'parish'; if (this.depthAt(x, z) > 0.1 && !this.world.wall(Math.floor(x), Math.floor(z))) L.push({ k: deep && Math.random() < 0.35 && !L.some(c => c.k === 'angler') ? 'angler' : 'stinger', x, z, a: rand(6.28), t: rand(9), y: rand(0.5, 0.9), st: 0 }); } }
    for (let i = L.length - 1; i >= 0; i--) { const c = L[i]; if (c.k === 'fish' || c.k === 'beast') continue; c.t += dt; c.cd = (c.cd || 0) - dt; const dx = p.x - c.x, dz = p.z - c.z, l = Math.hypot(dx, dz); if (l > 17) { L.splice(i, 1); continue; } const calm = 1 - this.st.calm;
      if (c.k === 'stinger') { c.a += Math.sin(c.t * 0.7) * dt * 0.8; const pull = l < 4.5 * calm && c.cd <= 0 ? 0.55 : 0, pulse = 0.35 + 0.65 * Math.max(0, Math.sin(c.t * 2.4)); c.x += (Math.cos(c.a) * 0.5 + (l ? dx / l : 0) * pull * 1.6) * pulse * dt; c.z += (Math.sin(c.a) * 0.4 + (l ? dz / l : 0) * pull * 1.6) * pulse * dt; if (l < 0.55 && c.cd <= 0 && p.iv <= 0) { c.cd = 3; this.stung(12, dx, dz, 'It stings. That was air.'); } }
      else { if (c.st === 0 && l < 5 * calm + 0.5) { c.st = 1; c.w = 0.9; this.sound('growl', c.x, c.z, 0.8); } if (c.st === 1 && (c.w -= dt) <= 0) { c.st = 2; c.w = 0.7; c.lx = l ? dx / l : 1; c.lz = l ? dz / l : 0; } if (c.st === 2) { c.x += c.lx * 7.5 * dt; c.z += c.lz * 7.5 * dt; if (l < 0.8 && p.iv <= 0) this.stung(20, dx, dz, 'It has a very good lamp and very bad manners.'); if ((c.w -= dt) <= 0) { c.st = 3; c.w = 3; } } if (c.st === 3) { c.x -= dx / (l || 1) * 0.8 * dt; c.z -= dz / (l || 1) * 0.8 * dt; if ((c.w -= dt) <= 0) c.st = 0; } c.a = c.st === 2 ? Math.atan2(c.lx, c.lz) : Math.atan2(dx, dz); }
    }
  }
  stung(n, dx, dz, t) { const p = this.player, l = Math.hypot(dx, dz) || 1; this.air -= n * (1 - this.st.sting); p.kx = dx / l * 6; p.kz = dz / l * 6; p.iv = 1; p.flash = 1; this.hurt = 1; this.punch = 0.8; this.sound('sting'); this.hint(t, 'sting'); for (let i = 0; i < 14; i++) this.fx.add({ x: p.x, y: 0.7, z: p.z, vx: rand(-1, 1), vy: rand(1, 3), vz: rand(-1, 1), g: -1, life: 0.9, s: rand(2, 4), c: 0xd8f8ff, k: 1 }); }

  // ---- night and morning ----
  sleep(nodded) { if (this.asleep) return; this.asleep = true; const S = this.shop, before = this.rank0 ?? 0; S.shut(); S.clear(); const d = S.day; this.tales.took = d.coin; this.deals.night(d.coin); this.ledger = { day: this.day, ...d, items: { ...d.items }, net: d.coin + d.other - d.spent, rank: rankOf(S.standing), rose: rankOf(S.standing) > before ? RANK[rankOf(S.standing)] : null, nodded: !!nodded, coinNow: this.coin }; this.count('slept'); this.sound('sleep'); this.ui?.night(this.ledger); }
  outlook(n = 0) { return weatherOf(this.seed, this.day + n); }
  dawn() {
    const h0 = this.hour, wake = this.ledger?.nodded ? 7.5 : 6, stormed = this.weather === 'storm', notes = this.notes = [], note = (text, icon) => notes.push({ text, icon }), W = this.world; this.voy.turnIn(note); this.hands.evening(); this.somes.evening(); this.works.flush(); let left = (24 - h0 + wake) * 60, h = h0; while (left > 0) { const s = Math.min(10, left); h += s / 60; this.tide = tideLevel(this.day, h, this.slack()); this.works.tick(s, false); left -= s; }
    this.day++; this.hour = wake; this.weather = this.sky9 || this.days9.jar() || (this.wares9.fine === this.day && !['clear', 'snow'].includes(weatherOf(this.seed, this.day)) ? 'clear' : weatherOf(this.seed, this.day)); this.asleep = false; this.ledger = null; this.rank0 = rankOf(this.shop.standing); const rng = new RNG(this.seed * 13 + this.day * 7919), st = this.st, spring = tideOf(this.day).spring; this.tide = tideLevel(this.day, this.hour, this.slack());
    // crops, then the beds dry out
    const rain = this.weather === 'rain' || this.weather === 'storm' || this.weather === 'snow'; this.gardenMap(); for (let z = 30; z <= 51; z++) for (let x = 62; x <= 90; x++) { const f = this.bed(x, z), o = W.obj(x, z); if (!f) continue; if (o?.id === 'crop') this.grow(o, CROPS[o.c], f, x, z); const next = this.spray.get(z * MW + x) ?? (rain || Math.random() < st.dew ? F.wet : F.tilled); W.setFloor(x, z, next); if (o?.id === 'crop') o.dry = next === F.tilled && !o.cl ? 1 : 0; } this.crossing(note);
    for (const [i, g] of W.gone) if (g.d <= this.day) { W.gone.delete(i); if (!W.objs.has(i)) W.setObj(...xz(i), { id: g.id, fixed: 1 }); }
    W.strew(rng, { ...WRACK, strand: [...WRACK.strand, ...TIDINGS[seasonOf(this.day)]], kelp: [...WRACK.kelp, ...TIDINGS[seasonOf(this.day)]] }, (1 + st.wrack) * (stormed ? 1.45 + st.storm : 1) * (spring ? 1.25 + st.storm * 0.5 : 1), FORAGE[seasonOf(this.day)]); this.shop.roll(rng); this.orders = this.orders.filter(o => { if (o.by >= this.day) return true; note(`${FOLK[o.who].name} gave up waiting for the ${ITEMS[o.id].name.toLowerCase()}.`, o.id); return false; }); if (this.day > 3 && (rng.next() < 0.7 || !this.orders.length)) { const n = this.orders.length; this.order(rng); if (this.orders.length > n) note('There is something new on the notice board.', 'paper'); }
    this.first.dawn(note); this.life.reset(); this.play.stop(); this.play.dawn(note); this.fest.dawn(note); this.days9.dawn(note); this.lives.dawn(note); this.deals.dawn(note); this.ever8.dawn(note); this.voy.dawn(note); this.packet.dawn(note); this.hands.dawn(note); this.seedDawn(note); this.wareDawn(note); this.somes.dawn(note); this.figure(); this.ordering(note); this.works.porterAll(); this.postOut(note); this.works.porterAll(); this.zoo.dawn(note); if (heartOf(this.hearts.sorrel || 0) >= 2 && rng.next() < 0.3) { const id = rng.pick(['s_samphire', 's_seakale', 's_pearlonion', 's_gourd']); this.give(id, 3, 0, 'quiet'); note('Sorrel has left seed on the step.', id); } if (heartOf(this.hearts.wren || 0) >= 2 && rng.next() < 0.35) { const id = rng.pick(['seaglass', 'starfish', 'coin', 'nautilus', 'amber', 'cork']); this.give(id, 1, 0, 'quiet'); note('Wren found you something. It was sticky, but it is clean now.', id); }
    if (this.stage >= 1 && this.day >= 7 && !this.pets.some(p => p.k === 'dog')) { const p = this.zoo.add('dog', DOOR.x + 1.5, 52.5); note(`There is a dog on the step. It has a stick. Its name is ${p.name}. It told you.`, 'driftwood'); }
    if (this.gad.g_glass) note(`The weatherglass says ${{ clear: 'fair', grey: 'grey, and nothing in particular', rain: 'rain', fog: 'fog', storm: 'a storm', snow: 'snow' }[weatherOf(this.seed, this.day + 1)]} tomorrow${tideOf(this.day + 1).spring ? ', and a spring tide' : ''}.`, 'g_glass');
    if (stormed) note('Last night\'s storm has thrown half the sea floor up the beach.', 'driftwood'); if (spring) note('Spring tide today. The sea goes out further than it should.', 'nautilus'); if (this.built.market && spring) note('Market day. The street will be full.', 'pie');
    const p = this.player; p.x = BED.x + 1.5; p.z = BED.z + 1.2; p.vx = p.vz = 0; p.a = 0; p.goto = p.fish = p.act = null; this.air = this.airMax(); this.boost = 0; this.critters = []; this.under = 0; this.depth = 0; for (const d of this.drops.splice(0)) if (!d.rain9) add(this.inv, d.id, d.n, d.q); this.town.dawn(); this.eveningDawn(notes); this.refresh(); this.ui?.morning(notes); this.ui?.dirty(); this.ui?.saveSoon(); this.sound('morning');
  }
  // ---- auctions ----
  auctionReady() { return this.auct === this.day ? 'One a day. They have to go home and explain themselves.' : this.hour < 18 ? 'After six. Nobody bids in daylight.' : null; }
  startAuction(ix) { if (this.auctionReady()) return null; const L = []; for (const i of ix.slice(0, 3)) { const s = this.inv[i]; if (!s || ITEMS[s.id].value < LOTMIN || !ITEMS[s.id].tags.length) continue; L.push({ id: s.id, q: s.q || 0 }); take1(this.inv, i); } if (!L.length) return null; this.auct = this.day; this.count('auctions'); this.ui?.dirty(); return this.sale = new Auction(this, L); }
  strike(x, z) { this.flash = 1; this.fx.sparks(x + 0.5, 1.9, z + 0.5, 0xfff6b0, 24, 1.4); this.sound('thunder', x, z); }
  onSale(c, s) {
    this.tillT = this.time; if (!s.clerk) this.count('served'); if (s.hv > 0.02 && !s.soured) this.count('haggled'); if (c.k === 'tall') this.count('tall'); const t = this.shop.till(); if (!t) return; const chain = s.clerk || s.soured ? 0 : Math.min(12, s.streak - 1);
    if (!this.near(t[0], t[1], 9)) this.fx.text(t[0] + 0.5, 1.1, t[1] + 0.3, '+' + s.take, { c: '#ffe27a', size: 20, life: 1, vy: 1.4, vx: 0 });
    this.fx.chips(t[0] + 0.4, 0.75, t[1] + 0.4, s.sharp ? 0xfff2dc : chain >= 4 ? 0x9af5df : 0xffd76a, 3 + Math.floor(chain / 2), 0, 0, 0.52);
    this.sound(s.sharp ? 'sharp' : 'sale', t[0], t[1], s.clerk ? 0.56 : 0.88, { pitch: 1 + chain * 0.04 }); if (s.sharp) this.punch = 0.24; this.ui?.sale(s); this.near(t[0], t[1], 12) || this.ui?.toastCoin?.(s.take);
  }
  sour() { this.punch = 0.7; this.hint(this.st.soft ? 'Too far. They paid the price on the tag and not a penny more.' : 'Too far. They have gone, and they will tell people.', 'sour'); }

  // ---- keeping ----
  save() {
    this.voy.stash(); this.works.flush(); const S = this.shop, p = this.player, o = { v: 11, seed: this.seed, px: p.x, pz: p.sit ? p.sit.tz + 1.3 : p.z, world: { ...this.world.save(), gone: [...this.world.gone].filter(([i]) => i < BASE) }, links: this.works.links, plans: [...this.plans], carried: S.cust.flatMap(c => c.bag.map(b => [b.id, b.q])), shop: { open: S.open, price: S.price, sat: S.sat, news: S.news, next: S.next, glut: S.glut, standing: S.standing, total: S.total, sold: S.sold, sales: S.sales, day: S.day }, drops: this.drops.filter(d => !d.rain9).map(d => [d.id, d.n, d.q]) };
    if (this.roast?.st === 'on') for (let i = 0; i < this.roast.n; i++) o.carried.push(['b_' + this.roast.v, 0]);
    for (const k of KEYS) o[k] = this[k]; o.pets = this.pets.map(({ k, name, love, home, x, z, fed }) => ({ k, name, love, home, x, z, fed })); o.words = wordsFor(o); return o;
  }
  load(o) {
    o = rekey(JSON.parse(JSON.stringify(o))); for (const k of KEYS) if (o[k] !== undefined) this[k] = o[k]; this.pets = (o.pets || []).map(p => ({ a: 0, ph: 0, t: 0, ...p })); this.plans = new Set(o.plans); this.world.load(o.world); this.world.stage = this.stage; if ((o.v || 1) < 2) this.goal = goalFrom1(this.goal); if ((o.v || 1) < 3) this.goal = goalFrom2(this.goal); if ((o.v || 1) < 4) this.goal = goalFrom3(this.goal); if ((o.v || 1) < 5) this.goal = goalFrom4(this.goal); if ((o.v || 1) < 6) this.goal = goalFrom5(this.goal); if ((o.v || 1) < 7) this.goal = goalFrom6(this.goal); if ((o.v || 1) < 8) this.goal = goalFrom7(this.goal); if ((o.v || 1) < 9) this.goal = goalFrom8(this.goal); if ((o.v || 1) < 10) this.goal = goalFrom9(this.goal); if ((o.v || 1) < 11) this.goal = goalFrom10(this.goal); this.setBlends(); this.works.links = o.links || []; Object.assign(this.shop, o.shop); for (const w of this.world.objs.values()) { if (w.id === 'wreckchest' && this.opened[w.loot]) w.open = 1; } this.refresh(); for (const [id, q] of o.carried || []) add(this.inv, id, 1, q); for (const [id, n, q] of o.drops || []) add(this.inv, id, n, q); this.player.x = o.px; this.player.z = o.pz; this.player.scarf.forEach(s => { s.x = o.px; s.z = o.pz; }); this.rank0 = rankOf(this.shop.standing);
  }
}
const KEYS = ['evenings', 'book', 'day', 'hour', 'time', 'coin', 'inv', 'sel', 'tools', 'water', 'waterKind', 'skills', 'sxp', 'sp', 'stage', 'goal', 'did', 'met', 'hearts', 'talked', 'gifted', 'said', 'places', 'opened', 'finds', 'built', 'letters', 'orders', 'bag', 'mlv', 'ended', 'weather', 'air', 'boost', 'attic', 'customs', 'regs', 'papers', 'front', 'imp', 'win', 'lampsHad', 'rankHad', 'styl', 'tried', 'auct', 'blends', 'gad', 'crossed', 'knack', 'cup', 'gullT', 'lineT', 'toys', 'fests', 'tales', 'trade', 'ever', 'inv9', 'beds9', 'figs', 'sail', 'freight', 'crew', 'album', 'pins', 'seeds9', 'wares9', 'asks9', 'copy9', 'jobs9', 'worn9', 'show9', 'some9', 'box9', 'read9', 'heard', 'apron', 'gw', 'haft9', 'doors9', 'first9', 'page9', 'cal9', 'last9', 'receipt9'];
export const take1 = (inv, i) => { const s = inv[i]; if (!s) return null; if (--s.n <= 0) inv[i] = null; return s.id; };
export { count };
extendShopLife(Game, Shop); extendGame(Game, KEEP);
extendYield(Game, Works);
extendInvent(Game, Works, { ITEMS, OBJ, MACH, RECIPES, CROPS, SELLS, xz, MW, SPEED, has });
extendLeaf(Game, Shop, { ITEMS, OBJ, CROPS, RECIPES, MACH, F, MW, BED });
extendStrain(Game, Shop, { ITEMS, OBJ, CROPS, F });
extendWares(Game, Shop, { OBJ, MACH });
extendBriefs(Game, Shop); extendCopies(Game); extendJobs(Game); extendKeepsake(Game); extendShow(Game, Shop, Fest); extendSome(Game); extendBoxes(Game, Shop); extendCrafts(Game); extendNotions(Game); extendGreat(Game); extendHafts(Game); extendAbroad(Game, Shop); extendOpening(Game); extendDays(Game, Shop, Play); extendEnding(Game, Shop); extendEvenings(Game);
spread();
