// The fourth stockroom: things that only come up at their own time of year, a hen boat, a goat, and the machines that drink, churn, stitch, paint and explode.
// items.js calls yields() after everything else, so every older recipe keeps its number.
import { clamp } from 'slackwater/math.js';
import { spend } from 'slackwater/bag.js';
import { SPEED, has, xz } from 'slackwater/works.js';
import { FLAV } from 'slackwater/leaf.js';
import { S as season } from 'slackwater/season.js';
export const AGED = ['paleale', 'stout', 'emberale', 'redwine', 'berrywine', 'primwine', 'cider', 'grog', 'cheese', 'blacktide', 'greenhour'], AGEDAYS = [2, 3], CASK = 8;
export const FEED = { barley: 1, beet: 2, icecabbage: 2, seakale: 1, hops: 1, samphire: 1, gourd: 3, buoygourd: 7 };

export function yields({ I, M, C, R, O, PLANS, ITEMS, CROPS, SELLS }) {
  // ---- what comes up, and when ----
  C('hops', 'Rigging hops', 18, '', 3, 'sweet', 24, 'Climbs anything. Has been found halfway up the vicar.', { again: 2, n: [2, 3], tall: 1 });
  C('tideberry', 'Tideberries', 26, 'food', 3, 'brine', 26, 'Red, wet and slightly salty, like a good argument.', { again: 2, n: [1, 3] });
  C('inkwort', 'Inkwort', 20, '', 3, 'sweet', 22, 'Bleeds blue. So will your cuffs.', { again: 2, n: [1, 2] });
  C('quayvine', 'Quay vine', 30, 'food', 5, 'sweet', 120, 'Grapes with a bloom on them like an old bottle.', { bush: 1, again: 2, n: [2, 4], tall: 1 });
  C('cacao', 'Kelp cacao', 26, '', 7, 'brine', 150, 'The pods grow straight out of the trunk, as if it had just thought of something.', { bush: 1, again: 3, n: [3, 5], tall: 1 });
  C('sailcotton', 'Sail cotton', 18, '', 4, 'sweet', 28, 'It has already begun turning into shirts.', { again: 2, n: [2, 3] });
  C('glarebloom', 'Glarebloom', 86, 'luxury', 5, 'sweet', 60, 'Turns to face the sun, then turns to face you.', { tall: 1, light: [0.7, 0.55, 0.2, 1.8] });
  C('ember', 'Ember peppers', 38, 'food fuel', 4, 'sweet', 46, 'Pick them with a gloved hand. Do not then rub your visor.', { again: 2, n: [1, 3], light: [0.8, 0.26, 0.08, 1.7] });
  C('beet', 'Sugar beet', 20, 'food', 4, 'sweet', 18, 'An ugly thing with a sweet nature. There is one in every family.', { n: [2, 3] });
  C('buoygourd', 'Buoy gourd', 190, 'food toy', 7, 'sweet', 120, 'Orange, striped and bigger than it was yesterday. Boats steer by it.');
  C('cellarcap', 'Cellar caps', 34, 'food', 3, 'brine', 26, 'Likes the dark half of the year. Has no opinion about the rest.', { n: [1, 3] });
  C('icecabbage', 'Ice cabbage', 52, 'food', 4, 'brine', 30, 'Squeaks. The colder it gets, the smugger it looks.');
  C('stillbell', 'Stillbells', 78, 'luxury light', 5, 'sweet', 64, 'The only thing in the garden that waits for the snow. They ring, a bit, if you hold your breath.', { light: [0.32, 0.42, 0.7, 1.8] });
  for (const id of ['hops', 'tideberry', 'inkwort', 'quayvine', 'cacao', 'sailcotton', 'glarebloom', 'ember', 'beet', 'buoygourd', 'cellarcap', 'icecabbage', 'stillbell']) R('seedpress', ['s_' + id, 2], { [id]: CROPS[id].bush ? 6 : 1 }, 60);
  for (const id of ['hops', 'tideberry', 'quayvine', 'cacao', 'sailcotton', 'glarebloom', 'ember', 'stillbell']) CROPS[id].front = 1; // these have a best side
  // ---- what each season leaves lying about ----
  const loose = (id, name, v, tags, desc) => { I(id, name, v, tags, desc); O('p_' + id, name, { pick: id, mesh: 'i_' + id }); };
  loose('primrose', 'Heath primroses', 16, 'remedy', 'Only in Thaw. They have come up to see what they missed.'); loose('hazel', 'Cobnuts', 18, 'food', 'Only in Rust. The squirrels have left you these ones for a reason.');
  loose('sunstone', 'Sunstone', 64, 'curio', 'Only in Glare. Warm all night if you keep it in a pocket.'); loose('frostglass', 'Frostglass', 58, 'curio', 'Only in the Still. A piece of ice that has decided not to go back.');
  // ---- things on the way to being things ----
  I('henegg', 'Brown egg', 24, 'food', 'Still warm. She watched you take it.'); I('milk', 'Goat\'s milk', 36, 'food', 'Tastes of whatever she got into yesterday. Rope, mostly.'); I('ice', 'Harbour ice', 14, '', 'Clear all the way through, with a small fish in it.'); I('sugar', 'Sugar', 30, 'food', 'White, and it was such a dirty beet.'); I('cotton', 'Cotton cloth', 72, '', 'A bolt of it. It would like to be a shirt.');
  // ---- to drink ----
  I('paleale', 'Harbour pale', 112, 'drink', 'The colour of a wet beach at noon.', { age: 1 }); I('stout', 'Night stout', 150, 'drink food', 'You could stand a spoon in it. Somebody has.', { age: 1 }); I('pinebeer', 'Pine beer', 98, 'drink remedy', 'Tastes like being hit with a tree by a friend.'); I('emberale', 'Ember ale', 168, 'drink fuel', 'Goes down twice.', { age: 1 });
  I('redwine', 'Quay red', 265, 'drink luxury', 'Hints of rope. Hints of more to come.', { age: 1 }); I('berrywine', 'Tideberry wine', 225, 'drink', 'Pink, sweet and entirely untrustworthy.', { age: 1 }); I('primwine', 'Primrose wine', 176, 'drink remedy', 'Grandmothers make it. Grandmothers cannot be blamed.', { age: 1 }); I('vinegar', 'Quay vinegar', 118, 'food remedy', 'Wine that has heard some bad news.'); I('greenhour', 'The Green Hour', 246, 'drink curio', 'One glass and you see the harbour as you wish it was. Two, and you see it as it is.', { age: 1 });
  // ---- to eat ----
  I('butter', 'Salt butter', 84, 'food', 'Has a cow on the paper. The goat has noticed.'); I('cheese', 'Cliff cheese', 172, 'food', 'It is not going off. It is coming on.', { age: 1 }); I('saltice', 'Salted ice', 118, 'food toy', 'A thing people queue for and then complain about the cold of.'); I('berryice', 'Tideberry ice', 162, 'food toy', 'It has gone down your sleeve already.'); I('coffeeice', 'Coffee ice', 198, 'food drink', 'For adults who want an ice and have been told to grow up.');
  I('chocolate', 'Dark chocolate', 186, 'food luxury', 'Breaks with a snap, like a decision.'); I('saltchoc', 'Salted chocolate', 228, 'food luxury', 'Somebody dropped it in the sea. Somebody got rich.'); I('emberchoc', 'Ember chocolate', 272, 'food curio', 'Wait for it.'); I('truffles', 'Midnight truffles', 440, 'food luxury', 'Twelve in a box. There have never been twelve in a box by the time it got home.');
  I('toffee', 'Tar toffee', 96, 'food toy', 'Has fillings in it. Not its own.'); I('rocksweet', 'Lettered rock', 88, 'food toy', 'It says SLACKWATER all the way through. So will you, eventually.'); I('seadrops', 'Sea drops', 58, 'food remedy', 'For coughs, sulks and long sermons.'); I('brittle', 'Cobnut brittle', 112, 'food', 'Sharp enough to shave with.');
  I('omelette', 'Cellar omelette', 160, 'food', 'Three eggs, one mushroom and no conversation.'); I('custard', 'Custard tart', 196, 'food', 'Wobbles when it hears your name.'); I('buoypie', 'Buoy pie', 150, 'food', 'One gourd, three pies, and the lid does not fit any of them.'); I('drownedmen', 'Drowned men', 106, 'food toy', 'Spiced biscuit sailors. Children eat the hats first.'); I('midcake', 'Midnight cake', 580, 'food luxury', 'So dark that you cannot see who had the last slice.'); I('boilersauce', 'Boiler sauce', 192, 'food remedy', 'Clears the nose, the head and the room.'); I('stillsoup', 'Still soup', 238, 'food remedy', 'White, thick and quiet. You feel better before you have sat down.');
  // ---- to wear, to look at, to light ----
  I('sunhat', 'Straw sun hat', 148, 'cloth', 'Wide enough to have its own weather.'); I('mittens', 'Mittens on a string', 140, 'cloth remedy', 'One is always inside out. It is the law.'); I('inkcoat', 'Inked coat', 430, 'cloth luxury', 'Nine pockets, and one that is just for you to find.'); I('quilt', 'Story quilt', 490, 'cloth luxury', 'Every square is somebody\'s old shirt. They all have opinions.');
  I('sketch', 'Harbour sketch', 108, 'luxury', 'Forty lines. Thirty-nine of them are the sea.'); I('seascape', 'Seascape', 390, 'luxury', 'The waves have moved since you hung it.'); I('nobody', 'Portrait of nobody', 640, 'luxury curio', 'Everyone says it looks like someone they used to know.');
  I('squib', 'Squibs', 46, 'toy', 'Bang. That is all of it, and it is enough.', { boom: 1 }); I('rocket', 'Harbour rocket', 214, 'toy light', 'Hold it and click, somewhere with a sky. Stand back, says the label, too late.', { boom: 2 }); I('skylantern', 'Sky lantern', 132, 'light', 'Hold it and click to let it go. It takes something with it.', { boom: 3 }); I('chrysanth', 'Drowned chrysanthemum', 800, 'light luxury', 'It opens over the whole harbour, and the reflection opens the other way.', { boom: 4 });
  I('bellcandle', 'Stillbell candle', 298, 'light luxury', 'Burns white, and you find that you have stopped talking.'); I('stillwater', 'Still Water', 480, 'luxury', 'Smells of snow about to happen.'); I('carved', 'Carved gourd', 330, 'light toy', 'It is smiling. You did not carve it smiling.'); I('goggles', 'Glare goggles', 244, 'tool cloth', 'You can look straight at the sun, and it can look straight at you.'); I('snowglobe', 'Still in a globe', 252, 'toy curio', 'There is a shop in it. The light is on.');
  I('longhamper', 'Long Table hamper', 660, 'food drink', 'Bread, cheese, a bottle, and a cloth to say it was a meal.'); I('stilltin', 'Midwinter tin', 640, 'food toy luxury', 'The tin will outlive everyone here. It will have buttons in it.');

  // ---- the machines ----
  M('mashtun', 'The Copper', 300, 'Mash, boil, hope. It hums to itself when it is nearly right.', { light: [0.8, 0.36, 0.12, 2.2], smoke: [0.22, 1.5, -0.1] }); M('basketpress', 'Basket press', 280, 'Lean on the bar. Everything has a little more to give.'); M('caskrack', 'Ageing cask', 360, 'Fill it, leave it, and try not to look. Good things come out better.', { passive: 'cask' });
  M('churn', 'Goose-neck churn', 220, 'Milk goes in, and an argument comes out as butter.'); M('conche', 'Chocolate mill', 620, 'Two stones, going round and round something dark for as long as it takes.', { light: [0.6, 0.3, 0.16, 2] }); M('sweetpan', 'Sugar pan', 240, 'Boiling sugar does not forgive. It is also very pretty.', { light: [0.9, 0.42, 0.14, 2.4] });
  M('tailor', 'Treadle tailor', 420, 'It has one arm and never pricks its finger.'); M('easel', 'Painting engine', 700, 'Three brass arms and a point of view.'); M('squibbench', 'Squib bench', 560, 'Keep it away from the kiln. Keep it away from the oven. Keep it, though.');
  M('henboat', 'Hen boat', 160, 'Half a dinghy and four hens. Feed them barley and they will forget to be angry.', { passive: 'hens' }); M('goatpen', 'The goat', 320, 'There is a pen, in theory. She gives milk to people who bring her things to eat.', { passive: 'goat' });
  M('icehouse', 'Ice house', 260, 'A door in a mound of straw. It fills by itself, and in the Still it cannot fill fast enough.', { passive: 'ice' }); M('gardenstove', 'Garden stove', 180, 'Beds close to it think it is whatever season they like best.', { passive: 'warm', light: [1.1, 0.5, 0.16, 3.4], smoke: [0.02, 1.3, -0.02] }); M('tidewheel', 'Tide wheel', 900, 'It turns because the moon does. Everything near it works a quarter faster.', { passive: 'power' });
  for (const id of ['caskrack', 'conche', 'churn', 'easel', 'tailor']) ITEMS[id].mesh = 'k_' + id;
  Object.assign(PLANS, { mashtun: 'The Copper', basketpress: 'Basket press', caskrack: 'Ageing cask', churn: 'Goose-neck churn', conche: 'Chocolate mill', sweetpan: 'Sugar pan', tailor: 'Treadle tailor', easel: 'Painting engine', squibbench: 'Squib bench', henboat: 'Hen boat', goatpen: 'A pen, for a goat', icehouse: 'Ice house', gardenstove: 'Garden stove', tidewheel: 'Tide wheel' });
  const build = (id, ins) => R('bench', id, ins, 0, { plan: id });
  build('mashtun', { brass: 5, plank: 8, stone: 6 }); build('basketpress', { plank: 10, iron: 3 }); build('caskrack', { plank: 12, iron: 4 }); build('churn', { plank: 6, brass: 2 }); build('conche', { stone: 14, brass: 4, clockwork: 1 }); build('sweetpan', { brass: 4, stone: 6 }); build('tailor', { iron: 4, plank: 4, clockwork: 1 }); build('easel', { plank: 5, brass: 4, clockwork: 2 }); build('squibbench', { plank: 8, iron: 4, paper: 4 });
  build('henboat', { plank: 8, barley: 4 }); build('goatpen', { plank: 12, rope: 4 }); build('icehouse', { stone: 16, plank: 6 }); build('gardenstove', { iron: 4, stone: 4 }); build('tidewheel', { plank: 20, iron: 8, clockwork: 3 });
  // ---- what goes in, what comes out ----
  R('mashtun', ['paleale', 2], { barley: 3, hops: 3, bottle: 2 }, 110); R('mashtun', ['stout', 2], { barley: 4, hops: 1, anycof: 1, bottle: 2 }, 130); R('mashtun', ['pinebeer', 2], { resin: 2, sugar: 1, bottle: 2 }, 100); R('mashtun', ['emberale', 2], { barley: 3, ember: 2, bottle: 2 }, 120);
  R('basketpress', 'redwine', { quayvine: 5, bottle: 1 }, 140); R('basketpress', 'berrywine', { tideberry: 5, bottle: 1 }, 130); R('basketpress', 'primwine', { primrose: 5, sugar: 1, bottle: 1 }, 120); R('basketpress', 'vinegar', { quayvine: 2, bottle: 1 }, 60); R('basketpress', ['oil', 3], { glarebloom: 1 }, 40);
  R('churn', 'butter', { milk: 2 }, 40); R('churn', 'cheese', { milk: 3, salt: 1 }, 120); R('churn', 'saltice', { milk: 1, ice: 1, salt: 1 }, 40); R('churn', 'berryice', { milk: 1, ice: 1, tideberry: 2 }, 40); R('churn', 'coffeeice', { milk: 1, ice: 1, anycof: 1 }, 40);
  R('conche', 'chocolate', { cacao: 3, sugar: 1 }, 90); R('conche', 'saltchoc', { cacao: 3, sugar: 1, salt: 2 }, 95); R('conche', 'emberchoc', { cacao: 3, sugar: 1, ember: 1 }, 95); R('conche', 'truffles', { chocolate: 1, anycof: 1, butter: 1 }, 100);
  R('sweetpan', ['sugar', 2], { beet: 2 }, 36); R('sweetpan', ['seadrops', 3], { sugar: 2, mint: 2 }, 45); R('sweetpan', ['rocksweet', 2], { sugar: 3, inkwort: 1 }, 50); R('sweetpan', ['toffee', 2], { sugar: 2, butter: 1 }, 50); R('sweetpan', ['brittle', 2], { sugar: 2, hazel: 3 }, 50);
  R('loom', 'cotton', { sailcotton: 3 }, 40); R('tailor', 'mittens', { cotton: 1, rope: 1 }, 55); R('tailor', 'sunhat', { cotton: 1, barley: 3 }, 60); R('tailor', 'inkcoat', { cotton: 3, inkwort: 3, buttons: 1 }, 140); R('tailor', 'quilt', { cotton: 3, sailcloth: 2, scarfred: 1 }, 170);
  R('easel', 'sketch', { paper: 2, inkwort: 1 }, 50); R('easel', 'seascape', { cotton: 1, inkwort: 3, oil: 1, plank: 1 }, 180); R('easel', 'nobody', { cotton: 1, inkwort: 2, ember: 2, oil: 2, plank: 1 }, 220);
  R('squibbench', ['squib', 3], { paper: 1, seacoal: 1, salt: 1 }, 30); R('squibbench', 'skylantern', { paper: 3, candle: 1 }, 45); R('squibbench', 'rocket', { paper: 2, seacoal: 3, brass: 1 }, 80); R('squibbench', 'chrysanth', { rocket: 2, riftglass: 1, pearl: 1 }, 160);
  R('stove', 'omelette', { henegg: 3, cellarcap: 1 }); R('oven', 'custard', { flour: 1, henegg: 2, milk: 1 }, 60); R('oven', ['buoypie', 3], { flour: 2, buoygourd: 1, sugar: 1 }, 110); R('oven', ['drownedmen', 2], { flour: 1, sugar: 1, ember: 1 }, 60); R('oven', 'midcake', { flour: 2, henegg: 2, chocolate: 1, butter: 1 }, 110);
  R('kettle', 'boilersauce', { ember: 3, bottle: 1 }, 60); R('kettle', 'stillsoup', { icecabbage: 2, cellarcap: 1 }, 70); R('still', 'greenhour', { hops: 2, mint: 2, inkwort: 1, bottle: 1 }, 150); R('candler', 'bellcandle', { stillbell: 2, oil: 1, rope: 1 }, 80); R('organ2', 'stillwater', { stillbell: 3, ice: 2, bottle: 1 }, 170);
  R('lathe', 'carved', { buoygourd: 1, candle: 1 }, 50); R('glasser', 'goggles', { sunstone: 1, brass: 1 }, 80); R('glasser', 'snowglobe', { frostglass: 2, glass: 1 }, 70); R('packer', 'longhamper', { bread: 1, cheese: 1, redwine: 1, plank: 1 }, 70); R('packer', 'stilltin', { drownedmen: 2, toffee: 2, chocolate: 1 }, 70);
  Object.assign(FLAV, { hops: [2, 0, 1, 2, 1, 0], tideberry: [0, 3, 1, 3, 0, 0], cacao: [4, 1, 0, 0, 1, 1], ember: [1, 0, 0, 2, 0, 4], stillbell: [0, 1, 5, 1, 2, 0], sugar: [0, 6, 0, 0, 0, 0], primrose: [0, 1, 4, 1, 0, 0], hazel: [3, 2, 0, 0, 0, 1], inkwort: [0, 0, 1, 0, 4, 0], quayvine: [1, 3, 0, 3, 0, 0], sunstone: [0, 1, 0, 3, 4, 0], frostglass: [0, 0, 1, 4, 3, 0] });
}
// Who sells what of it: plans, then seed.
export function stockists(SELLS) {
  const pl = (w, L) => (SELLS[w].plans ||= []).push(...L); pl('sorrel', [['henboat', 260], ['churn', 420, 1], ['goatpen', 560, 1]]); pl('odile', [['sweetpan', 340, 1], ['mashtun', 620, 1], ['basketpress', 740, 1], ['caskrack', 1300, 2]]); pl('bettany', [['tailor', 780, 1]]); pl('ivo', [['gardenstove', 300], ['squibbench', 1500, 2], ['tidewheel', 3000, 2]]); pl('marl', [['icehouse', 460, 1]]); pl('pell', [['conche', 1400, 2]]); pl('fenwick', [['easel', 1700, 2]]);
  SELLS.sorrel.seeds.push(['tideberry'], ['hops', 1], ['beet', 1], ['inkwort', 1], ['icecabbage'], ['cellarcap', 1], ['sailcotton', 1], ['ember', 1], ['glarebloom', 1], ['quayvine', 2], ['buoygourd', 1], ['stillbell', 2], ['cacao', 2]);
}
export const FORAGE = [['p_primrose', 'p_primrose'], [], ['p_hazel', 'p_hazel'], ['p_frostglass']], TIDINGS = [[], [['p_sunstone', 4, 'dry']], [], [['p_frostglass', 5, 'dry']]];

// ---- what runs by itself ----
export function extendYield(Game, Works) {
  const was = Works.prototype.passive, wasBags = Works.prototype.tick;
  Object.assign(Works.prototype, {
    // Tide wheels: whatever stands within three tiles of one goes faster. Two wheels are no faster than the better of them.
    powered(x, z) { const W = this.g.world; let k = 0; for (const [wx, wz, lv] of this.wheels ||= this.findWheels()) if (Math.max(Math.abs(wx - x), Math.abs(wz - z)) <= 3) k = Math.max(k, [0.25, 0.4, 0.6, 0.85][lv]); return k; },
    findWheels() { const out = []; for (const [i, o] of this.g.world.objs) if (o.id === 'tidewheel') out.push([...xz(i), o.lv || 0]); return out; },
    tick(min, live) { this.wheels = this.findWheels(); return wasBags.call(this, min, live); },
    passive(o, kind, min, x, z) {
      const g = this.g, sp = SPEED[o.lv || 0] * (1 + has(o, 'speed'));
      if (kind === 'warm' || kind === 'power') return;
      if (kind === 'hens' || kind === 'goat') { // a day's feed is a day's work
        this.chute(o, x, z, true); if (!this.outRoom(o)) return; if (!(o.feed > 0)) { if (spend(this.bags(x, z, false), { barley: 1 })) o.feed = 1; else return; }
        const k = Math.min(o.feed, min / 1440); o.feed = Math.max(0, o.feed - k); o.p = (o.p || 0) + k * (kind === 'hens' ? 3 : 2) * sp; while (o.p >= 1) { o.p--; this.put(o, kind === 'hens' ? 'henegg' : 'milk', 1, this.quality(o)); } return;
      }
      if (kind === 'ice') { this.chute(o, x, z, true); if (!this.outRoom(o)) return; const s = season(g.day).id; o.p = (o.p || 0) + min / 1440 * sp * (s === 'still' ? g.weather === 'snow' ? 10 : 7 : s === 'glare' ? 2 : 3); while (o.p >= 1) { o.p--; this.put(o, 'ice', 1); } return; }
      if (kind === 'cask') { const c = o.ck; if (!c) return; c.t += min / 1440 * sp; while ((c.q || 0) < 2 && c.t >= AGEDAYS[c.q || 0]) { c.t -= AGEDAYS[c.q || 0]; c.q = (c.q || 0) + 1; c.new = 1; } if (c.q >= 2) c.t = 0; return; }
      return was.call(this, o, kind, min, x, z);
    },
  });
  Object.assign(Game.prototype, {
    feedable(o, id) { return (o.id === 'henboat' || o.id === 'goatpen') && FEED[id] ? FEED[id] : 0; },
    // Hand it over. They hold a week's worth, and stop being polite about it after that.
    feedBeast(o, s, t) { const v = this.feedable(o, s.id); if (!v || (o.feed || 0) >= 7) return false; o.feed = Math.min(8, (o.feed || 0) + v); if (--s.n <= 0) { const i = this.inv.indexOf(s); if (i >= 0) this.inv[i] = null; } this.count('fedbeast'); this.ui?.dirty(); if (t) { this.sound(o.id === 'henboat' ? 'cluck' : 'bleat', t.x, t.z, 0.7); this.view?.shake(t.tx, t.tz, this.time); this.fx.text(t.x, 1, t.z, `${Math.ceil(o.feed)} day${Math.ceil(o.feed) > 1 ? 's' : ''} of feed`, { c: '#ffe8b0', size: 14 }); o._j = [this.time]; } return true; },
    caskTakes(o, s) { const c = o.ck; return !!s && AGED.includes(s.id) && (s.q || 0) < 2 && !(c && (c.id !== s.id || (c.q || 0) !== (s.q || 0) || c.n >= CASK)); },
    fillCask(o, i) { const s = this.inv[i], c = o.ck; if (!this.caskTakes(o, s)) return false; const n = Math.min(s.n, CASK - (c?.n || 0)); if (c) { c.t *= c.n / (c.n + n); c.n += n; } else o.ck = { id: s.id, n, q: s.q || 0, t: 0 }; s.n -= n; if (!s.n) this.inv[i] = null; this.count('casks'); this.sound('shelve'); this.ui?.dirty(); return true; },
    emptyCask(o) { const c = o.ck; if (!c) return false; o.ck = null; this.give(c.id, c.n, c.q || 0); if (c.new) { this.xp('maker', 14 * c.n); this.count('aged', c.n); } return true; },
    warmAt(x, z) { const W = this.world; for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) { const o = W.obj(x + dx, z + dz); if (o?.id === 'gardenstove' && Math.max(Math.abs(dx), Math.abs(dz)) <= 2 + (o.lv || 0)) return true; } return false; },
  });
}
export const caskText = o => { const c = o.ck; if (!c) return 'Empty. Beer, wine, spirits or cheese. Eight at a time.'; const d = AGEDAYS[c.q || 0]; return (c.q || 0) >= 2 ? 'As good as it is ever going to be.' : `${c.q ? 'Already fine. ' : ''}About ${Math.max(1, Math.ceil((d - c.t) / SPEED[o.lv || 0]))} more day${Math.ceil((d - c.t) / SPEED[o.lv || 0]) > 1 ? 's' : ''} until it is ${c.q ? 'superb' : 'fine'}.`; };
