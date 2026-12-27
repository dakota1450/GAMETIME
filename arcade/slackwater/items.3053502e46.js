// Everything you can hold, sell, build or trip over. Change the game here first.
// value: what it is worth on an ordinary day. tags: who wants it.
import { more, PART, SECRETS, STYLED } from 'slackwater/more.js';
import { leaf } from 'slackwater/leaf.js';
import { curios } from 'slackwater/curios.js';
import { gardens } from 'slackwater/gardens.js';
import { openingthings } from 'slackwater/openingthings.js';
import { daythings } from 'slackwater/daythings.js';
import { festive } from 'slackwater/festdata.js';
import { trading } from 'slackwater/tradedata.js';
import { relics } from 'slackwater/everdata.js';
import { keeps } from 'slackwater/keeps.js';
import { yields } from 'slackwater/yield.js';
import { inventions } from 'slackwater/invent.js';
import { deepItems } from 'slackwater/deep.js';
import { isleItems } from 'slackwater/isles.js';
import { freightGoods, snapGoods } from 'slackwater/freight.js';
import { strainItems } from 'slackwater/strain.js';
import { oddItems, ODDSECRETS } from 'slackwater/oddments.js';
import { lateItems } from 'slackwater/lateitems.js';

export const TAGS = { food: 'something to eat', drink: 'something to drink', light: 'something to see by', cloth: 'something to wear', tool: 'something useful', toy: 'something to play with', curio: 'something strange', remedy: 'something for a cough', luxury: 'something far too good for them', fuel: 'something to burn' };
export const ITEMS = {};
const I = (id, name, value, tags, desc, o = {}) => { ITEMS[id] = { id, name, value, tags: tags ? tags.split(' ') : [], desc, mesh: 'i_' + id, stack: 99, ...o }; };

// ---- what the sea leaves ----
I('driftwood', 'Driftwood', 4, 'fuel', 'Grey, dry and going spare.');
I('kelp', 'Kelp', 3, '', 'Rope, if you are patient. Soup, if you are not.');
I('rope', 'Tarred rope', 10, 'tool', 'Holds most things.');
I('cork', 'Cork float', 6, 'tool', 'It has been everywhere and sunk nowhere.');
I('sand', 'White sand', 2, '', 'Glass, before anyone gets hold of it.');
I('cockle', 'Cockleshells', 3, '', 'By the handful.');
I('clam', 'Clam', 11, 'food', 'It was hiding. Not well.');
I('mussel', 'Mussels', 7, 'food', 'A blue handful.');
I('crab', 'Shore crab', 16, 'food', 'Furious about it.');
I('urchin', 'Urchin', 14, 'food', 'Dinner, in armour.');
I('starfish', 'Starfish', 12, 'curio', 'Five opinions on which way to go.');
I('seaglass', 'Sea glass', 9, 'curio', 'A broken bottle that got over it.');
I('seacoal', 'Sea coal', 6, 'fuel', 'Washes up black and burns blue.');
I('scrapbrass', 'Scrap brass', 10, '', 'Bits of somebody\'s ship.');
I('scrapiron', 'Rusted iron', 8, '', 'More rust than iron.');
I('bone', 'Whale bone', 16, 'curio', 'Light, clean and older than the town.');
I('coral', 'Coral', 18, 'curio', 'A small tree made of small lives.');
I('amber', 'Amber', 26, 'curio luxury', 'There is something in this one. It moved.');
I('pearl', 'Pearl', 95, 'luxury', 'An oyster\'s only complaint.');
I('coin', 'Drowned coin', 18, 'curio', 'Nobody knows the face. The Tall Guests do.');
I('nautilus', 'Nautilus', 28, 'curio', 'Built its house one room at a time. You know the feeling.');
I('ambergris', 'Ambergris', 180, 'luxury', 'It smells terrible and costs a fortune.');
I('riftglass', 'Rift glass', 64, 'curio luxury', 'Lit from inside by nothing you can find.');
I('teapot', 'Stranger\'s teapot', 28, 'curio', 'Still warm.');
I('doll', 'China doll', 24, 'toy curio', 'Do not leave it facing the door.');
I('spoons', 'Silver spoons', 20, 'luxury', 'Monogrammed. Not your monogram.');
I('portrait', 'Spoiled portrait', 48, 'curio', 'The eyes survived.');
I('sextant', 'Broken sextant', 40, 'curio tool', 'Points at where the ship thought it was. A clockmaker could mend it.');
I('deadbox', 'Drowned music box', 36, 'curio', 'Plays one note, and that one wrong. A clockmaker could mend it.');
I('figurehead', 'Figurehead', 170, 'luxury curio', 'She has the look of someone who saw the rock first.');
I('hymnal', 'Parish hymnal', 54, 'curio', 'Every hymn is about the tide.');
I('eye', 'Glass eye', 46, 'curio', 'Blue. It follows the door.');
// ---- the heights ----
I('timber', 'Timber', 7, 'fuel', 'It leaned away from the sea its whole life.');
I('resin', 'Pine resin', 12, 'fuel', 'Sticky, golden, flammable.');
I('stone', 'Stone', 3, '', 'A good one.');
I('clay', 'Grey clay', 4, '', 'Cold and willing.');
I('flint', 'Flint', 6, 'tool', 'Has a spark in it.');
I('blackberry', 'Blackberries', 8, 'food', 'You paid for these in skin.');
I('mushroom', 'Penny bun', 14, 'food', 'Probably.');
I('pepperwort', 'Pepperwort', 20, 'remedy', 'Clears the head, the nose and the room.');
I('honey', 'Heather honey', 34, 'food remedy', 'Purple hills, in a jar.');
// ---- fish ----
const fish = (id, name, v, desc, o) => I(id, name, v, 'food', desc, { fish: 1, ...o });
fish('herring', 'Herring', 14, 'The town runs on these.'); fish('mackerel', 'Mackerel', 19, 'Striped like it knows something.'); fish('flounder', 'Flounder', 25, 'Both eyes on you.'); fish('gurnard', 'Gurnard', 34, 'It growls. It means it.');
fish('conger', 'Conger', 48, 'Longer than you wanted.'); fish('lanternfish', 'Lanternfish', 62, 'Comes up at night to read.', { night: 1 }); fish('moonfish', 'Moonfish', 98, 'Only on the biggest tides.', { spring: 1 }); fish('oldcod', 'The Old Cod', 260, 'Everybody\'s grandfather nearly caught it.', { rare: 1, tags: ['food', 'luxury'] });
// ---- made of something else ----
I('plank', 'Planks', 11, 'tool', 'Straight, on the whole.');
I('salt', 'Sea salt', 12, 'food', 'What is left when the sea goes home.');
I('lime', 'Shell lime', 9, '', 'White, dry and bad for the eyes.');
I('flour', 'Moon flour', 26, 'food', 'Milled by a crab. Do not think about it.');
I('glass', 'Pane glass', 18, 'tool', 'Sand, reconsidered.');
I('bottle', 'Glass bottle', 14, 'tool', 'Empty. For now.');
I('brass', 'Brass ingot', 44, 'tool', 'Takes a shine.');
I('iron', 'Iron ingot', 38, 'tool', 'Forgiven its rust.');
I('sailcloth', 'Sailcloth', 32, 'cloth', 'Woven kelp. Keeps out weather and compliments.');
I('oil', 'Lamp oil', 36, 'light fuel', 'Fish, mostly.');
I('paper', 'Kelp paper', 13, 'tool', 'Slightly green. Slightly salty.');
I('ink', 'Urchin ink', 36, 'tool', 'Black with a purple temper.');
I('clockwork', 'Clockwork', 104, 'tool', 'A small argument that never ends.');
I('buttons', 'Shell buttons', 24, 'cloth', 'Four holes each. Usually.');
// ---- goods ----
I('candle', 'Candles', 30, 'light', 'Six to a bundle.');
I('stormlamp', 'Storm lamp', 158, 'light tool', 'Stays lit in anything up to a drowning.');
I('soap', 'Kelp soap', 36, 'remedy cloth', 'Gets out tar, fish and most regrets.');
I('smokedfish', 'Smoked fish', 42, 'food', 'Better than it was alive.');
I('saltfish', 'Salt fish', 38, 'food', 'Keeps for a year. Tastes like it has.');
I('pickle', 'Pickled something', 50, 'food', 'Whatever grew, in whatever is sharp.');
I('jam', 'Bramble jam', 58, 'food', 'Mostly purple.');
I('chowder', 'Quay chowder', 78, 'food', 'You can stand a spoon in it. People do.');
I('bread', 'Moon loaf', 88, 'food', 'Rises at night.');
I('pie', 'Stargazy pie', 142, 'food', 'The fish are looking at you. That is the recipe.');
I('grog', 'Barley grog', 90, 'drink', 'Warms the parts the fire cannot reach.');
I('cider', 'Salt cider', 146, 'drink', 'Bites first.');
I('tonic', 'Pepper tonic', 88, 'remedy', 'It cures the cough by frightening it.');
I('rosewater', 'Drowned rosewater', 230, 'luxury remedy', 'Smells like somebody you nearly remember.');
I('gansey', 'Gansey', 168, 'cloth', 'Every town has its own knit, so they know whose you were.');
I('oilskin', 'Oilskin coat', 178, 'cloth tool', 'Rain regards it as a personal insult.');
I('net', 'Herring net', 62, 'tool', 'Mostly holes. The holes are the clever part.');
I('pipe', 'Clay pipe', 34, 'curio', 'For looking thoughtful.');
I('toyboat', 'Toy boat', 84, 'toy', 'Never lost a hand.');
I('puppet', 'Crab puppet', 88, 'toy', 'Snaps when you pull the string. So does the child.');
I('scrimshaw', 'Scrimshaw', 118, 'curio', 'A whole voyage on a tooth.');
I('compass', 'Compass', 330, 'tool curio', 'Points north, with reservations.');
I('clock', 'Mantel clock', 520, 'luxury tool', 'Right twice a day, and all the times between.');
I('musicbox', 'Music box', 610, 'luxury toy', 'Plays the tune everyone forgets to forget.');
I('goodsextant', 'Mended sextant', 430, 'tool luxury', 'Knows where it is again.');
I('shipbottle', 'Ship in a bottle', 260, 'curio toy', 'Nobody will tell you how.');
I('necklace', 'Pearl string', 420, 'luxury cloth', 'Two of them match.');
I('chart', 'Sea chart', 192, 'tool curio', 'Here be here.');
I('broadside', 'The Slack', 48, 'curio', 'All the news that floats. Put one on a shelf and more people come in.', { paper: 1 });
I('fogbottle', 'Bottled fog', 165, 'curio drink', 'Uncork somewhere private.');
I('stormjar', 'Jar of lightning', 440, 'light luxury', 'Do not shake. Do not, in fact, touch.');
I('automaton', 'Clockwork gull', 2400, 'luxury toy', 'Steals chips. Perfectly.');
I('glowlamp', 'Rift lantern', 560, 'light luxury', 'Needs no oil and will not say why.');

// ---- crops ----
// days to ripen; again: days until it fruits again; likes: which water makes it better than plain
export const CROPS = {};
const C = (id, name, value, tags, days, likes, seed, desc, o = {}) => { CROPS[id] = { id, name, days, likes, n: [1, 1], ...o }; I(id, name, value, tags, desc, { crop: id }); I('s_' + id, name + ' seed', seed, '', `${days} days. Likes ${likes === 'brine' ? 'sea water' : 'sweet water'}.${o.again ? ` Fruits again every ${o.again}.` : ''}`, { seed: id, mesh: 's_' + id, buy: seed }); };
C('samphire', 'Samphire', 15, 'food', 2, 'brine', 8, 'Crunches like the beach.', { again: 1 });
C('seakale', 'Sea kale', 30, 'food', 3, 'brine', 14, 'A cabbage with ambitions.');
C('pearlonion', 'Pearl onion', 26, 'food', 3, 'sweet', 13, 'Now and then there is an actual pearl.', { n: [1, 2] });
C('barley', 'Moon barley', 11, 'food', 4, 'sweet', 9, 'Turns to face the moon.', { n: [3, 4] });
C('bottlebean', 'Bottle beans', 27, 'food', 4, 'sweet', 24, 'Grow in green glass. Nobody planted the glass.', { again: 2, n: [1, 2] });
C('gourd', 'Lantern gourd', 74, 'food light', 5, 'sweet', 34, 'Lights up when it is ready, which saves asking.', { light: [0.9, 0.52, 0.18, 2.6] });
C('saltapple', 'Salt apple', 44, 'food', 6, 'brine', 52, 'Crisp. Then the sea comes in.', { again: 2 });
C('krakenroot', 'Krakenroot', 96, 'food curio', 5, 'brine', 44, 'Mind your fingers at harvest.');
C('rose', 'Drowned rose', 118, 'luxury', 6, 'brine', 60, 'Opens at high tide, wherever it is.', { light: [0.5, 0.12, 0.3, 1.8] });

// ---- things you set down ----
export const OBJ = {};
const O = (id, name, o = {}) => { OBJ[id] = { id, name, mesh: id, r: 0.34, ...o }; };
// Fittings: placed from the pack, picked up again by hand. charm: how much nicer the shop is to stand in.
const P = (id, name, value, desc, o = {}) => { O(id, name, { solid: 1, mine: 1, ...o }); I(id, name, value, o.tags || '', desc, { obj: id, mesh: o.mesh || id, stack: o.solid === 0 ? 99 : 20, furniture: 1 }); };
P('till', 'The till', 60, 'Stand behind it and serve. It was here when you got here.', { till: 1 });
P('barreltop', 'Barrel top', 24, 'Shows one thing.', { slots: 1, at: [[0, 0.62, 0]] });
P('shelf', 'Plank shelf', 40, 'Shows three things.', { slots: 3, at: [[-0.28, 0.66, 0.02], [0, 0.66, 0.02], [0.28, 0.66, 0.02]] });
P('table', 'Display table', 90, 'Shows four things.', { slots: 4, at: [[-0.22, 0.52, -0.12], [0.22, 0.52, -0.12], [-0.22, 0.52, 0.16], [0.22, 0.52, 0.16]], charm: 1 });
P('glasscase', 'Glass case', 320, 'Shows three things as if they were worth more, so they are.', { slots: 3, at: [[-0.26, 0.5, 0.04], [0, 0.5, 0.04], [0.26, 0.5, 0.04]], charm: 3, fine: 1.18, light: [0.5, 0.42, 0.28, 2.2] });
P('chest', 'Sea chest', 44, 'Holds 24 kinds of thing. Machines and benches nearby can reach inside.', { store: 24, mesh: 'storechest' });
P('icebox', 'Cold locker', 420, 'Holds 48 kinds of thing.', { store: 48 });
P('oillamp', 'Oil lamp', 46, 'Warm light on a stand.', { light: [1.0, 0.62, 0.28, 6], flame: [0, 0.98, 0.02, 0.3], charm: 1, r: 0.16 });
P('bracket', 'Ship\'s lantern', 130, 'Brighter, and it swings.', { light: [1.2, 0.8, 0.42, 7.5], charm: 2, r: 0.14 });
P('glowjar', 'Weed jar', 210, 'Glowweed that has stopped sulking.', { light: [0.2, 0.75, 0.7, 5], charm: 3, r: 0.14 });
P('fern', 'Potted fern', 38, 'Asks for nothing.', { charm: 1, r: 0.2 });
P('armchair', 'Good chair', 110, 'People stay longer.', { charm: 2 });
P('stove', 'Pot-bellied stove', 160, 'You can cook on it.', { station: 1, light: [0.9, 0.42, 0.15, 3.6], charm: 1, smoke: [0, 1.5, -0.1] });
P('clockstand', 'Long clock', 380, 'Tells you when to shut.', { charm: 4 });
P('fishtank', 'Fish tank', 260, 'They watch the customers.', { charm: 4, light: [0.16, 0.4, 0.42, 3] });
P('modelship', 'Model ship', 340, 'The Good Intentions, before.', { charm: 4 });
P('globe', 'Old globe', 290, 'Some of these countries are still there.', { charm: 3, r: 0.24 });
P('gramophone', 'Horn player', 460, 'Plays while you are open.', { charm: 5 });
P('ladyfig', 'Mounted figurehead', 420, 'She keeps an eye on the till.', { charm: 6, light: [0.3, 0.22, 0.14, 2] });
P('bedframe', 'Your bed', 30, 'Sleep here and the day is done.', { bed: 1, solid: 1 });
P('perch', 'Pet basket', 60, 'Somebody will sleep in it.', { basket: 1, solid: 0, r: 0.3 });
// floors: laid, not stood
const FL = (id, name, value, floor, desc) => I(id, name, value, '', desc, { floor, mesh: 'fl_' + id, stack: 99, furniture: 1 });
FL('soilbed', 'Soil bed', 12, 'tilled', 'A square of good earth. Lay it on your lot, plant it, water it.'); FL('fl_plank', 'Plank floor', 6, 'plank', 'For your lot.'); FL('fl_cobble', 'Cobbles', 5, 'cobble', 'For your lot.'); FL('fl_rug', 'Madder rug', 24, 'rug', 'It ties the room together.'); FL('fl_rugblue', 'Indigo rug', 24, 'rugblue', 'Deep end of the pool.'); FL('fl_ruggreen', 'Weed rug', 24, 'ruggreen', 'Woven, not grown.');
FL('fl_parquet', 'Parquet', 18, 'parquet', 'Little baskets of oak.'); FL('fl_terra', 'Terracotta', 16, 'terra', 'Six sides to every tile.'); FL('fl_porc', 'Porcelain tile', 34, 'porc', 'Out of a wreck. Most of a kitchen.');

// ---- machines ----
// Every one has its own work, its own movement and three levels. t in recipes is minutes of the clock.
export const MACH = {};
const M = (id, name, value, desc, o = {}) => { P(id, name, value, desc, { machine: 1, ...o }); MACH[id] = { id, name, desc, ...o }; };
O('bench', 'Workbench', { solid: 1, mine: 1, station: 1 }); I('bench', 'Workbench', 30, '', 'Most things start here.', { obj: 'bench', mesh: 'bench', furniture: 1 });
M('saw', 'Frame saw', 60, 'Turns anything long into planks.');
M('brinepan', 'Brine pan', 70, 'Fills itself at high water and leaves you salt when the sea goes out.', { passive: 'salt' });
M('smoker', 'Smokehouse', 110, 'Fish in, better fish out.', { smoke: [0, 1.5, 0], light: [0.5, 0.2, 0.08, 2] });
M('kiln', 'Glass kiln', 150, 'Sand and a very bad temper.', { smoke: [0.05, 1.5, -0.1], light: [1.0, 0.42, 0.14, 4] });
M('crucible', 'Brass crucible', 200, 'Scrap goes in as history and comes out as ingots.', { smoke: [0.2, 1.4, -0.1], light: [1.1, 0.5, 0.18, 4] });
M('loom', 'Kelp loom', 160, 'Clacks. You will come to miss it.');
M('press', 'Screw press', 190, 'Gets the last drop out of a thing.');
M('crabmill', 'Crab mill', 220, 'One crab, one wheel, no complaints on file.');
M('kettle', 'Preserving kettle', 240, 'Sharp things, sweet things and soap.', { light: [0.8, 0.36, 0.12, 2.6] });
M('still', 'Copper still', 420, 'Patience, by the bottle.', { light: [0.8, 0.36, 0.12, 2.4] });
M('lathe', 'Treadle lathe', 340, 'Round things, from things that were not.');
M('clockbench', 'Clockmaker\'s bench', 900, 'Small screws. Good light. No sneezing.', { light: [0.9, 0.7, 0.4, 3] });
M('printer', 'Broadside press', 620, 'Says whatever you set.');
M('oyster', 'Oyster tank', 520, 'Give them grit and wait.', { light: [0.1, 0.36, 0.36, 2.4] });
M('fogcatcher', 'Fog catcher', 480, 'Fills on foggy days, and a little at dawn.', { passive: 'fogbottle' });
M('stormrod', 'Storm rod', 700, 'Do not stand near it. Do be pleased when it is hit.', { passive: 'stormjar' });
M('skep', 'Bee skep', 120, 'Better near heather or crops.', { passive: 'honey' });
M('deepbell', 'Dredging bell', 1300, 'Goes down every tide without you.', { passive: 'dredge' });
M('broodlamp', 'Brood lamp', 260, 'Keeps an egg warm until it changes its mind.', { light: [1.0, 0.5, 0.2, 3] });
I('tube', 'Pneumatic tube', 18, 'tool', 'Click one end, then the other. Chests, machines and shelves on the same line share everything.', { tube: 1 });
I('penny', 'Penny', 1500, '', 'A clockwork clerk. Set her down by the till and she will serve while you are out.', { obj: 'penny', mesh: 'penny', furniture: 1 }); O('penny', 'Penny', { solid: 1, mine: 1, clerk: 1, mesh: 'penny' });
// ---- eggs and letters ----
I('egg', 'Leathery egg', 60, 'curio', 'It ticks. A brood lamp would settle the matter.');
I('letter', 'Bottle with a letter', 12, 'curio', 'Use it to read it.', { use: 'letter' });
I('gem1', 'Tide opal', 210, 'luxury', 'Shows the hour of the next low water, if you know how to look.');

// ---- recipes ----
// at: where. plan: what you must have learned first (nothing: you know it already).
export const RECIPES = [];
const R = (at, out, ins, t = 0, o = {}) => { const [id, n = 1] = Array.isArray(out) ? out : [out]; RECIPES.push({ i: RECIPES.length, at, out: id, n, in: ins, t, ...o }); };
R('bench', 'rope', { kelp: 3 }); R('bench', 'candle', { resin: 1, rope: 1 }); R('bench', 'barreltop', { driftwood: 5 }); R('bench', 'shelf', { driftwood: 8, rope: 1 }); R('bench', 'chest', { driftwood: 8, scrapiron: 1 }); R('bench', 'soilbed', { driftwood: 1, sand: 2 }); R('bench', 'saw', { driftwood: 8, scrapiron: 3 }); R('bench', 'brinepan', { scrapbrass: 3, driftwood: 4 }); R('bench', 'oillamp', { scrapbrass: 1, resin: 1 });
R('bench', 'smoker', { plank: 5, stone: 5 }, 0, { plan: 'smoker' }); R('bench', 'kiln', { stone: 12, clay: 6 }, 0, { plan: 'kiln' }); R('bench', 'crucible', { stone: 8, clay: 8, scrapiron: 4 }, 0, { plan: 'crucible' }); R('bench', 'loom', { plank: 8, rope: 4 }, 0, { plan: 'loom' }); R('bench', 'press', { plank: 6, iron: 2 }, 0, { plan: 'press' }); R('bench', 'crabmill', { plank: 6, stone: 6, crab: 1 }, 0, { plan: 'crabmill' }); R('bench', 'kettle', { brass: 3, stone: 4 }, 0, { plan: 'kettle' }); R('bench', 'still', { brass: 5, glass: 3 }, 0, { plan: 'still' }); R('bench', 'lathe', { plank: 6, iron: 3, brass: 1 }, 0, { plan: 'lathe' }); R('bench', 'clockbench', { plank: 8, brass: 5, glass: 3 }, 0, { plan: 'clockbench' }); R('bench', 'printer', { plank: 6, iron: 5, brass: 2 }, 0, { plan: 'printer' });
R('bench', 'skep', { rope: 5, plank: 2 }, 0, { plan: 'skep' }); R('bench', 'oyster', { glass: 6, plank: 4, coral: 2 }, 0, { plan: 'oyster' }); R('bench', 'fogcatcher', { sailcloth: 4, brass: 2, bottle: 2 }, 0, { plan: 'fogcatcher' }); R('bench', 'stormrod', { iron: 5, brass: 4, bottle: 3 }, 0, { plan: 'stormrod' }); R('bench', 'deepbell', { brass: 8, iron: 6, rope: 10, glass: 3 }, 0, { plan: 'deepbell' }); R('bench', 'broodlamp', { brass: 2, glass: 2, sand: 6 }, 0, { plan: 'broodlamp' }); R('bench', ['tube', 6], { brass: 1, glass: 1 }, 0, { plan: 'tube' }); R('bench', 'penny', { clockwork: 5, brass: 6, sailcloth: 3, eye: 1 }, 0, { plan: 'penny' });
R('bench', 'table', { plank: 6, rope: 1 }, 0, { plan: 'table' }); R('bench', 'glasscase', { plank: 4, glass: 4, brass: 1 }, 0, { plan: 'glasscase' }); R('bench', 'icebox', { iron: 5, glass: 2, salt: 8 }, 0, { plan: 'glasscase' }); R('bench', 'bracket', { brass: 2, glass: 1, oil: 1 }, 0, { plan: 'comforts' }); R('bench', 'fern', { clay: 4, kelp: 2 }); R('bench', 'armchair', { plank: 4, sailcloth: 3 }, 0, { plan: 'comforts' }); R('bench', 'stove', { iron: 5, brass: 1 }, 0, { plan: 'stove' }); R('bench', 'glowjar', { bottle: 2, riftglass: 1 }, 0, { plan: 'riftcraft' }); R('bench', 'fishtank', { glass: 6, plank: 3, coral: 1 }, 0, { plan: 'comforts' }); R('bench', 'clockstand', { clock: 1, plank: 6 }, 0, { plan: 'clockbench' }); R('bench', 'modelship', { shipbottle: 1, plank: 4, sailcloth: 2 }, 0, { plan: 'comforts' }); R('bench', 'gramophone', { musicbox: 1, brass: 3 }, 0, { plan: 'clockbench' }); R('bench', 'ladyfig', { figurehead: 1, iron: 2 }); R('bench', 'globe', { chart: 2, plank: 2, brass: 1 }, 0, { plan: 'printer' }); R('bench', 'perch', { rope: 2, sailcloth: 1 }, 0, { plan: 'loom' });
R('bench', ['fl_plank', 4], { plank: 1 }); R('bench', ['fl_cobble', 4], { stone: 2 }); R('bench', ['fl_rug', 2], { sailcloth: 1, cockle: 2 }, 0, { plan: 'loom' }); R('bench', ['fl_rugblue', 2], { sailcloth: 1, mussel: 2 }, 0, { plan: 'loom' }); R('bench', ['fl_ruggreen', 2], { sailcloth: 1, kelp: 4 }, 0, { plan: 'loom' }); R('bench', ['fl_parquet', 4], { plank: 2, resin: 1 }, 0, { plan: 'table' }); R('bench', ['fl_terra', 4], { clay: 4 }, 0, { plan: 'kiln' }); R('bench', ['fl_porc', 3], { clay: 3, lime: 2, glass: 1 }, 0, { plan: 'kiln' });
R('bench', 'net', { rope: 4, cork: 2 }); R('bench', 'pipe', { clay: 3 }, 0, { plan: 'kiln' }); R('bench', 'toyboat', { plank: 2, sailcloth: 1 }, 0, { plan: 'loom' }); R('bench', 'scrimshaw', { bone: 2, ink: 1 }, 0, { plan: 'scrimshaw' }); R('bench', 'necklace', { pearl: 3, rope: 1 }, 0, { plan: 'jewels' }); R('bench', 'stormlamp', { brass: 1, glass: 2, oil: 1 }, 0, { plan: 'stormlamp' }); R('bench', 'shipbottle', { toyboat: 1, bottle: 1, ink: 1 }, 0, { plan: 'shipbottle' }); R('bench', 'glowlamp', { riftglass: 3, brass: 2, glass: 2 }, 0, { plan: 'riftcraft' });
R('saw', ['plank', 1], { driftwood: 2 }, 14); R('saw', ['plank', 2], { timber: 2 }, 18);
R('smoker', 'smokedfish', { fish: 1, driftwood: 1 }, 40); R('kiln', 'glass', { sand: 3, seacoal: 1 }, 34); R('kiln', 'glass', { seaglass: 1, seacoal: 1 }, 22); R('kiln', ['bottle', 2], { glass: 1 }, 20);
R('crucible', 'brass', { scrapbrass: 3, seacoal: 1 }, 44); R('crucible', 'iron', { scrapiron: 3, seacoal: 1 }, 40);
R('loom', 'sailcloth', { kelp: 6 }, 40); R('loom', 'gansey', { sailcloth: 2, rope: 2, buttons: 1 }, 90); R('loom', 'oilskin', { sailcloth: 3, oil: 1 }, 80);
R('press', 'oil', { fish: 2 }, 36); R('press', ['paper', 2], { kelp: 3, lime: 1 }, 24); R('press', 'ink', { urchin: 2 }, 30);
R('crabmill', ['lime', 2], { cockle: 4 }, 24); R('crabmill', 'flour', { barley: 2 }, 24); R('crabmill', ['sand', 3], { stone: 1 }, 18);
R('kettle', 'pickle', { crop: 1, salt: 1 }, 50); R('kettle', 'jam', { blackberry: 4 }, 50); R('kettle', ['soap', 2], { oil: 1, lime: 2 }, 50);
R('still', 'grog', { barley: 4, bottle: 1 }, 130); R('still', 'cider', { saltapple: 2, bottle: 1 }, 130); R('still', 'tonic', { pepperwort: 2, bottle: 1 }, 90); R('still', 'rosewater', { rose: 1, bottle: 1 }, 150);
R('lathe', ['buttons', 2], { cockle: 5 }, 40); R('lathe', 'clockwork', { brass: 1, iron: 1 }, 60); R('lathe', 'puppet', { plank: 1, rope: 1, crab: 1 }, 60);
R('clockbench', 'clock', { clockwork: 3, plank: 2, glass: 1 }, 150); R('clockbench', 'compass', { clockwork: 1, brass: 2, glass: 1 }, 110); R('clockbench', 'musicbox', { clockwork: 3, brass: 1, buttons: 2 }, 170); R('clockbench', 'musicbox', { deadbox: 1, clockwork: 2 }, 100); R('clockbench', 'goodsextant', { sextant: 1, clockwork: 2 }, 100); R('clockbench', 'automaton', { clockwork: 8, brass: 5, musicbox: 1 }, 260);
R('printer', ['broadside', 2], { paper: 2, ink: 1 }, 40); R('printer', 'chart', { paper: 3, ink: 2, flint: 1 }, 80);
R('oyster', 'pearl', { cockle: 6, salt: 2 }, 420);
R('stove', 'chowder', { clam: 2, samphire: 1, salt: 1 }); R('stove', 'bread', { flour: 2, salt: 1 }); R('stove', 'pie', { fish: 2, flour: 1, pearlonion: 1 }); R('stove', 'chowder', { mussel: 3, mushroom: 1, salt: 1 });
export const PLANS = {
  smoker: 'Smokehouse', kiln: 'Glass kiln', crucible: 'Brass crucible', loom: 'Kelp loom', press: 'Screw press', crabmill: 'Crab mill', kettle: 'Preserving kettle', still: 'Copper still', lathe: 'Treadle lathe', clockbench: 'Clockmaker\'s bench', printer: 'Broadside press', skep: 'Bee skep', oyster: 'Oyster tank', fogcatcher: 'Fog catcher', stormrod: 'Storm rod', deepbell: 'Dredging bell', broodlamp: 'Brood lamp', tube: 'Pneumatic tubes', penny: 'Penny, a clerk',
  table: 'Tables and parquet', glasscase: 'Glass cases', comforts: 'Comforts', stove: 'Pot-bellied stove', scrimshaw: 'Scrimshaw', jewels: 'Pearl stringing', stormlamp: 'Storm lamps', shipbottle: 'Ships in bottles', riftcraft: 'Rift lanterns',
};

// ---- what grows and stands in the world ----
// tool: what it takes. hp: how much of it. lv: the least tool that will bite. back: days until it returns.
const N = (id, name, tool, hp, drops, o = {}) => O(id, name, { tool, hp, drops, solid: 1, ...o });
N('pine', 'Leaning pine', 'hatchet', 60, [['timber', 4, 6], ['resin', 1, 2]], { tree: 1, back: 4 }); N('thorn', 'Thorn tree', 'hatchet', 34, [['timber', 2, 3], ['blackberry', 0, 2]], { tree: 1, back: 3, h: 1 }); N('boulder', 'Boulder', 'pick', 50, [['stone', 4, 6], ['flint', 0, 1]], { back: 3 }); N('claybank', 'Clay bank', 'spade', 34, [['clay', 4, 6]], { back: 1 }); N('bramble', 'Brambles', 'hand', 1, [['blackberry', 2, 4]], { solid: 0, r: 0.2, back: 2, hold: 0.35 });
N('kelpstalk', 'Standing kelp', 'hatchet', 26, [['kelp', 4, 6]], { back: 2, tallo: 1, r: 0.2 }); N('deadcoral', 'Dead coral', 'pick', 30, [['coral', 1, 1], ['lime', 0, 2]], { back: 4 }); N('livecoral', 'Red coral', 'pick', 60, [['coral', 2, 3]], { back: 5, lv: 2, light: [0.4, 0.1, 0.1, 1.6] }); N('ribs', 'Ship\'s ribs', 'crowbar', 50, [['driftwood', 3, 5], ['scrapiron', 1, 3]], { back: 4 }); N('glowweed', 'Glowweed', 'hand', 1, [['kelp', 1, 2]], { solid: 0, back: 3, light: [0.12, 0.62, 0.58, 3.2], r: 0.16, hold: 0.4, bonus: ['riftglass', 0.12] }); N('riftglass', 'Rift glass', 'pick', 90, [['riftglass', 1, 3]], { back: 5, lv: 3, light: [0.25, 0.45, 1.0, 3.4] });
N('pewter', 'Church plate', 'hand', 1, [['spoons', 1, 1]], { solid: 0, back: 7, hold: 0.3 }); N('oldpot', 'Old pot', 'hand', 1, [['clay', 1, 2]], { hold: 0.2 }); N('oysterrow', 'Oyster row', 'hand', 1, [['mussel', 1, 3], ['cockle', 1, 3]], { back: 2, hold: 0.4, bonus: ['pearl', 0.06], r: 0.4 });
N('crate', 'Washed-up crate', 'crowbar', 22, [], { loot: 'crate' }); N('crateiron', 'Iron-bound crate', 'crowbar', 60, [], { loot: 'iron', lv: 2, back: 7 });
OBJ.wreckchest = { id: 'wreckchest', name: 'Locked chest', mesh: 'chest', solid: 1, r: 0.34, tool: 'crowbar', hp: 40, loot: 1, drops: [] };
N('digspot', 'Something breathing under the sand', 'spade', 14, [], { solid: 0, loot: 'dig', r: 0.1 }); N('coalrock', 'Sea coal', 'pick', 24, [['seacoal', 3, 5]], { r: 0.26 }); N('wrackpile', 'Heap of wrack', 'hand', 1, [['kelp', 2, 4]], { solid: 0, hold: 0.35, bonus: ['amber', 0.05], r: 0.2 });
for (const [id, name, item] of [['c_crab', 'Shore crab', 'crab'], ['c_star', 'Starfish', 'starfish'], ['c_urchin', 'Urchin', 'urchin']]) N(id, name, 'net', 1, [[item, 1, 1]], { solid: 0, critter: 1, r: 0.12, hold: 0.15, mesh: 'i_' + item });
for (const id of ['driftwood', 'kelp', 'rope', 'cork', 'sand', 'cockle', 'mussel', 'seaglass', 'seacoal', 'scrapbrass', 'scrapiron', 'bone', 'coral', 'amber', 'coin', 'nautilus', 'ambergris', 'teapot', 'doll', 'spoons', 'portrait', 'sextant', 'deadbox', 'figurehead', 'hymnal', 'eye', 'riftglass', 'mushroom', 'flint', 'pepperwort', 'egg', 'letter', 'gem1']) O('p_' + id, ITEMS[id].name, { pick: id, mesh: 'i_' + id, solid: 0, r: 0.12 }); OBJ.p_branch = { id: 'p_branch', name: 'Fallen branch', pick: 'timber', mesh: 'i_driftwood', r: 0.12 };
for (const [id, o] of Object.entries({ streetlamp: { use: 'lamp', light: [1.05, 0.7, 0.36, 7.5], night: 1, r: 0.14 }, pierlamp: { light: [1.0, 0.62, 0.3, 6.5], night: 1, r: 0.12 }, tidebell: { r: 0.6, use: 'bell' }, board: { use: 'board', r: 0.5 }, pump: { use: 'pump' }, bollard: { r: 0.2 }, barrels: {}, pots: {}, netrack: { r: 0.46 }, scrapheap: {}, cratestack: {}, planter: {}, handcart: { r: 0.42 }, fishcrate: {}, timberpile: { r: 0.5 }, boat: { r: 0.6 }, fence: { r: 0.12 }, saint: { r: 0.26, light: [0.5, 0.36, 0.14, 2.4] }, altar: { r: 0.56, light: [0.2, 0.6, 0.55, 4] }, drownedbell: { r: 0.56, use: 'drownedbell' }, organpipe: { r: 0.44, use: 'organ' }, thedoor: { r: 1, use: 'door', light: [0.2, 0.6, 0.56, 3] }, riftlamp: { r: 0.2, light: [0.24, 0.8, 0.72, 5] }, vent: { r: 0.26, light: [0.14, 0.5, 0.46, 2.4], vent: 1 } })) O(id, { streetlamp: 'Street lamp', pierlamp: 'Pier lamp', tidebell: 'The Tide Bell', board: 'Notice board', pump: 'Sweet-water pump', saint: 'Saint of nobody in particular', drownedbell: 'The parish bell', organpipe: 'Weed organ', thedoor: 'The Door', vent: 'Air vent', altar: 'Altar' }[id] || id, { solid: 1, mesh: id, ...o });
OBJ.crop = { id: 'crop', name: 'Crop', mesh: 'crop', solid: 0, r: 0.2 }; OBJ.townbench = { id: 'townbench', name: 'Bench', mesh: 'townbench', solid: 1, r: 0.4, use: 'sit' }; OBJ.marketstall = { id: 'marketstall', name: 'Market stall', mesh: 'marketstall0', solid: 1, r: 0.6 };

// ---- tables ----
export const WRACK = { // zone: [what, how often, only here]
  strand: [['p_driftwood', 20, 'dry'], ['p_kelp', 13, 'dry'], ['p_cockle', 11, 'dry'], ['digspot', 15, 'dry'], ['p_seaglass', 7, 'dry'], ['p_cork', 4, 'dry'], ['p_scrapiron', 5, 'dry'], ['p_scrapbrass', 5, 'dry'], ['p_seacoal', 6, 'dry'], ['p_sand', 8, 'dry'], ['crate', 3, 'dry'], ['p_letter', 0.8, 'dry'], ['wrackpile', 5, 'dry'], ['p_teapot', 0.5, 'dry'], ['p_doll', 0.4, 'dry'], ['c_crab', 9, 'pool'], ['c_star', 6, 'pool'], ['p_mussel', 8, 'pool'], ['c_urchin', 3, 'pool'], ['c_crab', 4, 'dry']],
  kelp: [['p_kelp', 10, 'dry'], ['c_urchin', 9, 'dry'], ['digspot', 10, 'dry'], ['p_mussel', 9, 'dry'], ['p_bone', 4, 'dry'], ['c_star', 5, 'dry'], ['p_scrapbrass', 6, 'dry'], ['p_amber', 2, 'dry'], ['p_rope', 5, 'dry'], ['p_nautilus', 1.4, 'dry'], ['coalrock', 7, 'dry'], ['p_egg', 0.7, 'dry'], ['c_crab', 6, 'dry'], ['p_letter', 0.8, 'dry']],
  wrecks: [['p_scrapbrass', 16, 'dry'], ['p_scrapiron', 14, 'dry'], ['crate', 7, 'dry'], ['coalrock', 9, 'dry'], ['p_spoons', 3, 'dry'], ['p_teapot', 2, 'dry'], ['p_portrait', 1.3, 'dry'], ['p_sextant', 1.4, 'dry'], ['p_deadbox', 1.4, 'dry'], ['p_coin', 5, 'dry'], ['p_bone', 5, 'dry'], ['p_figurehead', 0.35, 'dry'], ['p_egg', 0.6, 'dry'], ['p_doll', 1.4, 'dry']],
  parish: [['p_coin', 10, 'dry'], ['p_hymnal', 3, 'dry'], ['p_eye', 2.4, 'dry'], ['p_spoons', 5, 'dry'], ['p_portrait', 3, 'dry'], ['p_scrapbrass', 7, 'dry'], ['p_nautilus', 4, 'dry'], ['p_amber', 4, 'dry'], ['crate', 4, 'dry'], ['p_gem1', 0.8, 'dry'], ['p_deadbox', 2, 'dry'], ['p_letter', 1.4, 'dry']],
  rift: [['p_riftglass', 9, 'dry'], ['p_nautilus', 5, 'dry'], ['p_coin', 8, 'dry'], ['p_ambergris', 1.4, 'dry'], ['p_bone', 6, 'dry'], ['p_eye', 2, 'dry'], ['p_gem1', 2, 'dry'], ['p_figurehead', 0.6, 'dry'], ['p_egg', 1.2, 'dry']],
};
export const LOOT = {
  dig: [['clam', 34, 1, 2], ['sand', 18, 2, 3], ['cockle', 16, 2, 4], ['mussel', 10, 1, 2], ['coin', 4, 1, 1], ['seaglass', 7, 1, 2], ['bone', 4, 1, 1], ['amber', 1.6, 1, 1], ['scrapbrass', 6, 1, 1]],
  crate: [['scrapbrass', 14, 2, 3], ['rope', 12, 1, 3], ['bottle', 10, 1, 2], ['plank', 14, 2, 4], ['oil', 5, 1, 1], ['teapot', 4, 1, 1], ['doll', 4, 1, 1], ['spoons', 4, 1, 1], ['sailcloth', 5, 1, 1], ['salt', 8, 1, 3], ['grog', 3, 1, 1], ['candle', 8, 1, 2]],
  iron: [['brass', 14, 2, 3], ['iron', 12, 2, 3], ['clockwork', 5, 1, 1], ['sextant', 5, 1, 1], ['coin', 10, 2, 5], ['deadbox', 5, 1, 1], ['spoons', 8, 1, 2], ['portrait', 4, 1, 1], ['glass', 9, 2, 4], ['pearl', 3, 1, 1]],
};
// One-time chests: coin, things, and sometimes a plan or an animal.
export const CHESTS = {
  perdita: { coin: 60, items: { spoons: 2, rope: 3, scrapbrass: 4 }, pet: 'cat', text: 'Under the lid, asleep on the spoons: a cat.' }, pools: { coin: 80, items: { amber: 1, egg: 1 }, plan: 'broodlamp' }, garden: { coin: 90, items: { pearl: 1, coral: 2 }, plan: 'oyster' }, circle: { coin: 45, items: { flint: 4, coin: 2 }, plan: 'scrimshaw' },
  cormorant: { coin: 220, items: { coin: 6, bottle: 4, iron: 4 }, plan: 'stormrod' }, intent: { coin: 200, items: { brass: 10, clockwork: 2 }, plan: 'deepbell' }, parish1: { coin: 180, items: { hymnal: 1, coin: 5 }, plan: 'jewels' }, parish2: { coin: 260, items: { eye: 1, clockwork: 3 }, plan: 'penny' }, parish3: { coin: 300, items: { gem1: 1, pearl: 2 }, plan: 'shipbottle' }, parish4: { coin: 340, items: { figurehead: 1 } }, parish5: { coin: 400, items: { musicbox: 1, candle: 6 }, plan: 'fogcatcher' }, rift1: { coin: 700, items: { ambergris: 1, riftglass: 4 }, plan: 'riftcraft' }, rift2: { coin: 900, items: { gem1: 2, pearl: 4 } },
};
export const itemInfo = id => ITEMS[id];
// Loose words in recipes: 'fish' takes any fish, 'crop' any crop.
export const KIND_OF = { fish: id => !!ITEMS[id]?.fish, crop: id => !!CROPS[id] };
const ANY = { fish: ['Any fish', 'herring'], crop: ['Any crop', 'seakale'], anytea: ['Any tea', 't_tealeaf_black'], anycof: ['Any coffee', 'c_cofshore_medium'] };
export const nameOf = id => ANY[id]?.[0] ?? ITEMS[id].name;
export const iconOf = id => ANY[id]?.[1] ?? id;
more({ I, P, M, R, FL, PLANS, OBJ, ITEMS });
leaf({ I, P, M, C, R, PLANS, OBJ, ITEMS, CROPS, KIND_OF });
curios({ O, P }); gardens({ O }); openingthings({ O, I, R }); daythings({ O, P, I });
yields({ I, M, C, R, O, PLANS, ITEMS, CROPS });
festive({ O, P, I, ITEMS }); trading({ I, P, R }); relics({ P, ITEMS });
keeps({ P, ITEMS });
inventions({ I, P, M, R, C, PLANS, ITEMS, CROPS });
deepItems({ I, P, R, ITEMS });
isleItems({ I, P, M, C, R, N, O, PLANS, ITEMS, OBJ, CHESTS });
freightGoods({ I, P, O, R, ITEMS, OBJ }); snapGoods({ I, P, R, ITEMS, PLANS });
strainItems({ I, P, C, R, PLANS, ITEMS, CROPS });
oddItems({ I, P, M, R, PLANS, ITEMS, OBJ }); for (const [out, ins, hint] of ODDSECRETS) { R('bench', out, ins, 0, { secret: 1 }); SECRETS.push({ out, ins, hint }); }
lateItems({ I, P, M, C, R, N, PLANS, ITEMS, OBJ, CROPS });
export { PART, SECRETS, STYLED };
