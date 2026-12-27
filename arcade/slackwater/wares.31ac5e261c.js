// Things of your own devising. Twenty-one shapes, made out of whatever there is, finished by whatever machines you have,
// and what they turn out to be depends on what they are made of. Some of them turn out to be something in particular.
import { ITEMS } from 'slackwater/items.js';
import { NAT, NKEYS, TEMPER, TEMPERS, natureOf, familyOf, settle, temperOf, usable } from 'slackwater/natures.js';
import { count, spend, can } from 'slackwater/bag.js';
import { clamp, hash } from 'slackwater/math.js';

// b: what the body may be cut from, nb: how many. f, nf: the fitting. at: how many tempers you must have met before you think of it.
export const PAT = {}, PATS = []; const P = (id, n, b, nb, f, nf, base, min, at, tags, slots, d, o = {}) => { PAT[id] = { id, n, b: b.split(' '), nb, f: f.split(' '), nf, base, min, at, tags: tags.split(' '), slots, d, ...o }; PATS.push(id); };
const HARD = 'wood metal stone bone glass';
P('bowl', 'bowl', HARD, 2, HARD, 1, 14, 20, 0, 'tool', ['The bowl', 'The rim', 'What was in it first'], 'Something round, to put something in.');
P('charm', 'charm', 'stone bone glass metal wood', 1, 'cloth metal', 1, 12, 15, 0, 'curio', ['The piece', 'The cord', 'What is inside'], 'To wear, or to hold when nobody is looking.');
P('knife', 'knife', 'metal stone glass bone', 1, 'wood bone stone cloth', 1, 18, 20, 0, 'tool', ['The blade', 'The handle', 'What it was cooled in'], 'One edge, and somewhere safe to hold it.');
P('top', 'spinning top', 'wood metal bone stone', 1, 'wood metal bone', 1, 16, 15, 0, 'toy', ['The top', 'The point', 'What is rattling about in it'], 'It stands up as long as it does not stop to think.', { of: 'top' });
P('haft', 'handle', HARD, 1, 'cloth metal bone', 1, 18, 20, 1, 'tool', ['The handle', 'The grip', 'What is in the end of it'], 'Something to hold it by. It goes on any tool that you own, and the tool takes after it.');
P('box', 'box', 'wood metal stone bone', 3, 'metal bone wood', 1, 26, 25, 2, 'curio', ['The box', 'The hinges', 'What was kept in it'], 'Six sides, and one of them opens.');
P('bell', 'bell', 'metal glass stone bone', 2, 'cloth wood metal', 1, 34, 25, 3, 'curio', ['The bell', 'The pull', 'What it was cast with'], 'It has one thing to say.');
P('figure', 'figure', 'wood stone bone metal glass', 2, 'cloth metal stone bone wood', 1, 40, 30, 5, 'toy curio', ['The figure', 'What it is wearing', 'What it is thinking of'], 'A small somebody.');
P('cushion', 'cushion', 'cloth', 2, 'cloth', 1, 36, 25, 7, 'cloth', ['The cover', 'The trimming', 'What it is stuffed with'], 'For putting between yourself and something else.');
P('stick', 'candlestick', 'metal wood glass stone bone', 2, 'metal glass stone', 1, 46, 25, 9, 'light', ['The stick', 'The dish', 'What the candle is made with'], 'Holds one small argument against the dark.');
P('flask', 'flask', 'glass metal stone', 1, 'metal wood cloth bone', 1, 44, 25, 11, 'drink', ['The flask', 'The stopper', 'What is in it'], 'Goes in a pocket. Comes out of a pocket.');
P('flute', 'flute', 'wood bone metal glass', 1, 'metal cloth bone', 1, 56, 30, 14, 'toy', ['The pipe', 'The bands', 'What was breathed into it'], 'Six holes, and the art is in which ones you leave open.');
P('lantern', 'lantern', 'metal wood bone', 2, 'glass cloth', 2, 78, 35, 17, 'light', ['The frame', 'The panes', 'What burns in it'], 'A room you can carry.');
P('ring', 'ring', 'metal bone stone wood glass', 1, 'stone glass bone metal', 1, 90, 30, 20, 'luxury', ['The band', 'The stone', 'What it was promised with'], 'A very small thing with a great deal attached to it.');
P('fan', 'fan', 'cloth', 2, 'wood bone metal', 2, 84, 30, 24, 'cloth luxury', ['The leaf', 'The sticks', 'What it stirs up'], 'For moving a small amount of air in a pointed manner.');
P('mask', 'mask', 'wood metal bone cloth stone', 2, 'cloth bone stone metal glass', 2, 110, 40, 28, 'curio', ['The face', 'The trimmings', 'Who it is'], 'So that somebody else can have a go.');
P('key', 'key', 'metal bone wood glass', 1, 'metal stone bone glass', 1, 96, 30, 32, 'curio tool', ['The key', 'The bow', 'What it is for'], 'Somewhere there is a door.');
P('mirror', 'mirror', 'glass metal stone', 1, 'wood metal bone stone', 3, 150, 40, 36, 'luxury', ['The glass', 'The frame', 'What it has seen'], 'It only knows what you show it.');
P('vane', 'weathervane', 'metal wood', 3, 'metal cloth bone', 2, 170, 45, 41, 'tool curio', ['The bird', 'The arrow', 'Which wind it was hung in'], 'It points at where the weather was.');
P('clock', 'clock', 'wood metal stone bone', 3, 'metal bone', 2, 260, 60, 46, 'luxury tool', ['The case', 'The hands', 'What it is counting'], 'Everyone who looks at it has somewhat less time than before.');
P('sky', 'little sky', 'metal', 4, 'stone glass', 3, 420, 75, 52, 'luxury curio', ['The rings', 'The stars', 'What it all goes round'], 'Everything overhead, at a scale you can dust.');

// ---- how it is finished: every one of these is something a machine of yours can do ----
export const TECH = {}, TECHS = []; const X = (id, n, at, c, v, d, o = {}) => { TECH[id] = { id, n, at, c, v, d, ...o }; TECHS.push(id); };
X('plain', 'Left as it is', null, {}, {}, 'Nothing is done to it, on purpose.'); X('polish', 'Polished', null, { sand: 1 }, { b: 1 }, 'Rubbed with sand until it gives in.');
X('oiled', 'Oiled', 'press', { oil: 1 }, { f: 1, w: 1 }, 'It has a depth to it now, and slides off tables.'); X('smoke', 'Smoked', 'smoker', { driftwood: 3 }, { o: 2 }, 'Hung over the fire till it looks like something your grandfather had.');
X('brine', 'Pickled in brine', 'brinepan', { salt: 1 }, { a: 2 }, 'A week in the pan, or it feels like it.'); X('fire', 'Fired', 'kiln', { seacoal: 2 }, { w: 2 }, 'It came out red, and it has never quite gone down.');
X('grave', 'Engraved', 'stamper', { flint: 1 }, { h: 2 }, 'Cut all over with small deliberate lines.'); X('ink', 'Stained', 'dyevat', { ink: 1 }, { d: 2 }, 'In the vat overnight. It has gone all the way through.');
X('bells', 'Hung with bells', 'lathe', { brass: 1 }, { l: 2 }, 'Eleven little bells. There were to be twelve.'); X('pad', 'Padded', 'tailor', { cotton: 1 }, { f: 2 }, 'Lined, quilted, and pleased with itself.');
X('sugar', 'Sugared', 'sweetpan', { sugar: 1 }, { s: 2 }, 'You are asked not to lick it. You are asked by a sign.'); X('wax', 'Waxed', 'candler', { honey: 1 }, { w: 1, u: 1 }, 'It smells of a cupboard that has always been there.');
X('freeze', 'Frozen', 'icechurn', { ice: 1 }, { c: 2 }, 'It does not thaw. You have stopped asking.'); X('wind', 'Wound up', 'clockbench', { spring: 1 }, { q: 2 }, 'There is a small key in the back, and it likes to be asked.');
X('muffle', 'Muffled', 'vulcan', { rubber: 1 }, { u: 2 }, 'You can drop it. You will not know that you have.'); X('gild', 'Gilded', 'plater', { coin: 3 }, { b: 2 }, 'A very thin layer of somebody else\'s money.', { v: { b: 2 }, plus: 30 });
X('scent', 'Scented', 'still', { rose: 1 }, { s: 1, x: 1 }, 'You cannot place it. Nobody can place it.'); X('rift', 'Left by the rift', 'riftengine', { riftglass: 1 }, { x: 2 }, 'Nobody was in the room. That is the technique.');

// ---- marvels: a shape, a temper, and enough of it. The great ones do something. ----
export const MARVEL = {}, MARVELS = []; const G = (id, p, k, min, n, d, hint, o = {}) => { MARVEL[id] = { id, p, k, min, n, d, hint, ...o }; MARVELS.push(id); };
G('fullbowl', 'bowl', 'wf', 9, 'The Bowl That Is Never Empty', 'You have not caught it doing it.', 'Kind as somebody\'s mother, all the way through. You would never go hungry.', { great: 'There is something to eat in it every morning.' });
G('moonbowl', 'bowl', 'bc', 6, 'The Moon Bowl', 'Fill it with water and there is one in it already.', 'Pale and cold, and full to the brim with light on a clear night.');
G('seabowl', 'bowl', 'ao', 6, 'The Bowl from the Table', 'Somebody laid it. Then the sea came in. It is still laid.', 'It was on a table once, in a house that is under the water now.');
G('deadcharm', 'charm', 'da', 8, 'The Drowned Man\'s Charm', 'He has no further use for it.', 'Sailors carry one, so that the sea will think they have already paid.', { great: 'Once a day, when your air runs out, it does not.' });
G('thumb', 'charm', 'so', 6, 'Grandfather\'s Thumb', 'It is not really his thumb. It is quite like his thumb.', 'Sweet, and worn quite smooth, and just like the one he had.');
G('smallnoise', 'charm', 'ql', 6, 'A Small Noise', 'You will hear it when you have stopped listening for it.', 'Never still, never quiet. Two people have thrown it into the harbour.');
G('pricecut', 'knife', 'hu', 9, 'The Knife That Cuts Prices', 'Put it on the counter while they are adding up.', 'So sharp and so quiet that a shopkeeper would not feel it come off the bill.', { great: 'Everything you buy in the town costs a tenth less.' });
G('lemonknife', 'knife', 'sh', 6, 'The Lemon Knife', 'Everything it cuts tastes a little of lemon, including the bread. Including you.', 'It smiles at you, and it means it, and it is still a knife.');
G('mate', 'knife', 'ah', 6, 'The Mate\'s Knife', 'For rope, bread, pointing, and one other thing that never came up.', 'It has been over the side on a string, and come back with friends.');
G('evertop', 'top', 'xq', 8, 'The Top That Does Not Stop', 'It was going when you got here.', 'It ought to fall over. Something in it ought not to let it.', { great: 'It sets an example. Your machines work a sixth faster.' });
G('hummer', 'top', 'bl', 6, 'The Brass Band', 'All of them, in a thing the size of a pear.', 'Bright as a bugle, and with as much to say.');
G('packed', 'top', 'sq', 6, 'The Dizzy Sailor', 'He is having the time of his life. He will be sorry.', 'Sweet-natured, and has been going round and round since it got here.');
G('sameaxe', 'haft', 'ho', 9, 'The Same Axe', 'It has had three new heads and four new handles.', 'Old, and with an edge on it, and it was your grandfather\'s, and it was his.', { great: 'Put it on a tool. Whatever it is like, all your other tools are half as much like it.' });
G('dowser', 'haft', 'qd', 6, 'The Dowser', 'It pulls a little to the left. It has been right so far.', 'It wants to be off, and it wants to be off downwards.');
G('grip', 'haft', 'wh', 6, 'A Firm Handshake', 'It means it. Count them afterwards.', 'Warm, and pleased to meet you, and it does not quite let go.');
G('morebox', 'box', 'xd', 9, 'The Box with More in It', 'You have measured the inside. You have measured it again.', 'It goes down further than it goes up, and what goes in is not all that comes out.', { great: 'Every morning, one of the things you sold yesterday is back in it.' });
G('lunch', 'box', 'ws', 6, 'Somebody\'s Lunch', 'They have cut the crusts off. There is a note.', 'Warm still, with something sweet at the bottom for afterwards.');
G('moneybox', 'box', 'ou', 6, 'The Box You Forgot', 'You had forgotten what you put in it. So had it.', 'It has been at the back of a cupboard so long that nobody has mentioned it since.');
G('dinnerbell', 'bell', 'wl', 9, 'The Dinner Bell', 'Nobody has ever heard it and stayed where they were.', 'Loud, and warm, and everybody comes running.', { great: 'Ring it, once a day, and people come straight to the shop.', use: 'Ring it' });
G('knell', 'bell', 'lo', 6, 'The Parish Bell, in Small', 'The large one is under the water. This is the same bell.', 'It has been ringing for the same people for four hundred years.');
G('fogbell', 'bell', 'lc', 6, 'The Fog Bell', 'It has saved nine ships. It has annoyed a great many more.', 'Out at the end of something, in the cold, shouting.');
G('gardener', 'figure', 'sq', 8, 'The Small Gardener', 'It is only four inches high, and it has opinions about mulch.', 'It would have to be very quick on its feet, and sweet to the beans.', { great: 'It has been round the beds with a can before you are up.' });
G('idol', 'figure', 'xo', 6, 'Somebody\'s God', 'It would like a very small amount of fruit.', 'Older than the church, and not at all sure about the church.');
G('mouse', 'figure', 's', 8, 'The Sugar Mouse', 'Nobody has ever eaten one from the front.', 'Sweet, sweet, sweet, and nothing else whatever.');
G('catscushion', 'cushion', 'fl', 9, 'The Cat\'s Own Cushion', 'It was made for you. That has been settled.', 'Soft as anything, and it hums when you lean on it.', { great: 'Your animals are so pleased with it that each of them brings you something in the morning.' });
G('cloud', 'cushion', 'fc', 6, 'A Piece of Cloud', 'It has to be tied to the chair.', 'Soft and cold, and it takes its time coming down.');
G('pew', 'cushion', 'fo', 6, 'The Kneeler', 'Nine hundred Sundays, and the shape of every one of them.', 'Soft once, and knelt on ever since.');
G('vigil', 'stick', 'bu', 9, 'The Vigil', 'Somebody has promised to sit up with it.', 'One small light, that says nothing, and does not go out until morning.', { great: 'From dusk till dawn your machines work half as fast again.' });
G('saintsthumb', 'stick', 'bo', 6, 'The Saint\'s Candle', 'The saint is not known. The candle is very well known.', 'Bright, and so old that it has been kissed smooth.');
G('badcandle', 'stick', 'xw', 6, 'The Hand on the Stairs', 'It is warm. There is nobody holding it.', 'It burns warm enough, but not with anything.');
G('breath', 'flask', 'qc', 9, 'The Flask with the Sky in It', 'It weighs less when it is full.', 'Cold, quick, and gone before you have the stopper out. There is nothing in it but air.', { great: 'Under the water, once a day, it is a whole tank of air.', use: 'Breathe it in' });
G('gran', 'flask', 'wo', 6, 'Grandmother\'s Flask', 'It is medicine. She was quite clear.', 'It has come to every funeral since the old king\'s, inside her coat.');
G('message', 'flask', 'au', 6, 'The Message', 'It says: ALL WELL. NO WIND.', 'It has floated a long time on a flat sea without troubling anyone.');
G('gullpipe', 'flute', 'la', 9, 'The Gull Pipe', 'It plays one tune. The tune is: chips.', 'Loud, and salt, and with a grievance. They will think it is one of them.', { great: 'Blow it outdoors, once a day, and the gulls bring you what they have got.', use: 'Blow it' });
G('ratflute', 'flute', 'xs', 6, 'The Piper\'s Other Flute', 'This is the one he used on the parents.', 'So sweet, and so wrong, that you are halfway down the street.');
G('lullaby', 'flute', 'su', 6, 'The Lullaby', 'Nobody has heard the second verse.', 'Sweet and quiet. The person playing it is always the last one awake.');
G('ahead', 'lantern', 'xb', 10, 'The Lantern That Goes Ahead', 'You hold it. It leads.', 'Its light falls on things that were not there until it did.', { great: 'What you find by it is oftener fine than not. It is brighter than it has any right to be.' });
G('darklantern', 'lantern', 'du', 7, 'The Smuggler\'s Lantern', 'It gives off dark.', 'A lantern for people who would rather not be seen carrying a lantern.');
G('morning', 'lantern', 'bw', 7, 'A Jar of Morning', 'Half past six, in June. Keep the lid on.', 'Bright and warm, as if somebody had left the curtains open.');
G('tidering', 'ring', 'ao', 9, 'The Sea\'s Engagement', 'It was thrown in at a wedding. She has kept it on.', 'It was given to the sea, and the sea wore it for years and years.', { great: 'The sea stays out an hour longer for whoever has it.' });
G('ringring', 'ring', 'l', 7, 'A Ring', 'It does.', 'A ring that rings. That is all. That is the joke.');
G('coldfeet', 'ring', 'c', 7, 'Cold Feet', 'An engagement, very nearly.', 'Nothing but cold. She gave it back in the porch.');
G('weatherfan', 'fan', 'ca', 9, 'The Weather Fan', 'Be careful where you point it. There is a county over there.', 'Cold and salt. It has the whole of the north folded up in it.', { great: 'Wave it, once a day, and tomorrow will be fine.', use: 'Wave it' });
G('hummingbird', 'fan', 'fq', 7, 'The Fan That Flatters', 'You need not move it. Only sit near, and look warm.', 'Soft, and so quick that it goes by itself if you are nice to it.');
G('gossip', 'fan', 'sh', 7, 'The Bishop\'s Wife\'s Fan', 'Everything worth hearing has been said behind it.', 'All sweetness on the one side, and on the other side, what she really thinks.');
G('tallmask', 'mask', 'xc', 9, 'The Tall Mask', 'It is too high up for a face.', 'Cold and strange. They would think you were one of them. They would come and say good morning.', { great: 'The Tall Guests take it for one of their own, and come by daylight.' });
G('herringking', 'mask', 'ba', 7, 'The Herring King', 'He is crowned every year, and eaten.', 'He shines like the whole shoal, and smells like it too.');
G('uncle', 'mask', 'sl', 7, 'Somebody\'s Uncle', 'He has got hold of the accordion.', 'He is lovely. He is so loud. He is coming for Christmas.');
G('thief', 'key', 'qh', 9, 'The Key to Everything', 'It is not shaped like anything. It does not need to be.', 'If a thief\'s fingers were a key.', { great: 'Iron-bound crates and tin boxes open for you, whatever crowbar you have.' });
G('cellarkey', 'key', 'do', 7, 'The Key to the Cellar', 'You have not got a cellar.', 'It was buried with the house, a long way down, and it is still looking for the lock.');
G('heartkey', 'key', 'w', 7, 'The Key to Her Heart', 'It is a joke, but they keep buying them.', 'Warm, and nothing but.');
G('honest', 'mirror', 'bh', 10, 'The Honest Mirror', 'Nobody has asked it twice.', 'It shows you exactly what they think. It does not soften it at all.', { great: 'When you hold out for more, you can see how far they will go.' });
G('yesterday', 'mirror', 'so', 7, 'Yesterday\'s Mirror', 'You look very well in it. You did look well.', 'Sweet, and a good while ago, and you did not know it at the time.');
G('nobodyglass', 'mirror', 'xu', 7, 'The Mirror with Somebody in It', 'They look away first.', 'It does not say a word. But it is not you.');
G('address', 'vane', 'ql', 9, 'The Wind\'s Address', 'It does not point at the wind. It points at what people want.', 'It never stops, and it rattles the whole roof, and it is always right.', { great: 'Whatever the town is asking for today, it pays a fifth more for.' });
G('pointer', 'vane', 'la', 7, 'The Gull, Pointing', 'At you. It is always pointing at you.', 'A great salt voice on a stick, on the roof, before six.');
G('onewind', 'vane', 'co', 7, 'The Wind from the Year Before', 'There was no wind that day. It turned.', 'Cold, and long gone, and it still turns when that wind blows.');
G('slowclock', 'clock', 'wu', 10, 'The Slow Clock', 'You sat down beside it an hour ago. It is still an hour ago.', 'So warm and so quiet that time sits down with you and takes off its shoes.', { great: 'Once a day, you can have the last hour again.', use: 'Have the hour again' });
G('alarm', 'clock', 'lh', 7, 'The Clock That Means It', 'There is no snooze. There was, and it bit somebody.', 'Loud, and with an edge on it. You will be up.');
G('thirteen', 'clock', 'xu', 7, 'The Thirteenth Hour', 'It strikes it very softly, so as not to frighten you.', 'Once a night it says something quietly that no other clock has said.');
G('starfall', 'sky', 'du', 11, 'Slackwater, from Above', 'There you are. Wave.', 'The deepest part of the night, without a sound, and all of it going round.', { great: 'Something falls out of it every night, and is on the step in the morning.' });
G('shoalsky', 'sky', 'qa', 7, 'The Dance of the Herring', 'They are all in it. There is one going the wrong way.', 'It goes out, and comes in, and never once keeps still.');
G('daysky', 'sky', 'bw', 7, 'The Day Sky', 'Just the sun, and it has rather a lot to do.', 'All sun. There is no night on this one whatever.');
export const GREAT = MARVELS.filter(id => MARVEL[id].great), marvelsOf = p => MARVELS.filter(id => MARVEL[id].p === p);

// ---- what comes of it ----
const cap = s => s[0].toUpperCase() + s.slice(1), low = s => /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
const SHORT = { glass: 'glass', brass: 'brass', iron: 'iron', scrapiron: 'rusty', scrapbrass: 'scrap brass', seaglass: 'sea glass', plank: 'plank', paper: 'paper', tin: 'tin', silver: 'silver', sheet: 'brass', wire: 'copper', cork: 'cork', stone: 'stone', coin: 'coin', bone: 'bone', cotton: 'cotton', sailcotton: 'cotton', sailcloth: 'sailcloth', rope: 'rope', salt: 'salt', clay: 'clay', down: 'down', chocolate: 'chocolate', sugar: 'sugar', gem1: 'opal', ice: 'ice', blackoak: 'black oak', bottle: 'bottle glass', cockle: 'cockleshell', mussel: 'mussel-shell', clam: 'clamshell', greatclaw: 'claw', eye: 'glass-eye', figurehead: 'figurehead', scarfred: 'red scarf', tideskin: 'undertow', oldcam: 'camera', photo: 'photograph', chart: 'chart', broadside: 'newspaper', tube: 'tube', resin: 'resin', hazel: 'cobnut', buttons: 'button', clockwork: 'clockwork', teaset: 'china', teapot: 'teapot', bulb: 'light-bulb', fogbottle: 'fog', stormjar: 'lightning', henegg: 'eggshell', egg: 'eggshell', gannetegg: 'eggshell', lime: 'lime', cutlery: 'fish-knife', spoons: 'spoon' };
for (const [i, n] of ['skull', 'jaw', 'paddle', 'rib', 'tail'].entries()) SHORT['fossil' + (i + 1)] = 'fossil ' + n;
export const shortName = id => SHORT[id] || ITEMS[id].name.toLowerCase();
export const wareId = (p, b, f, h, t = 'plain') => `w.${p}.${b}.${f}.${h}.${t}`, WAREX = /w\.[a-z]+\.[A-Za-z0-9_]+\.[A-Za-z0-9_]+\.[A-Za-z0-9_]+\.[a-z]+/g;
export const LEADTAG = { b: 'light', w: 'remedy', s: 'toy', f: 'cloth', q: 'toy', l: 'toy', d: 'curio', c: 'luxury', a: 'tool', h: 'tool', o: 'curio', u: 'remedy', x: 'curio' };
export function marvelOf(p, T) { return MARVELS.map(id => MARVEL[id]).find(m => m.p === p && m.k === T.key && T.v[0] + T.v[1] >= m.min) || null; }
const dear = (v, k) => Math.min(v, 150) * k + Math.max(0, v - 150) * 1.1; // the dearer a thing was to start with, the less there is to add
// The heart counts twice. Opposites put each other out. The two strongest left standing decide the rest.
export function reckon(p, b, f, h, t = 'plain') {
  const D = PAT[p], K = TECH[t], sum = {}, by = []; const put = (n, k, w) => { for (const j in n) sum[j] = (sum[j] || 0) + n[j] * k; by.push([w, n, k]); }; if (b) put(natureOf(b), 1, b); if (f) put(natureOf(f), 1, f); if (h) put(natureOf(h), 2, h); if (K) put(K.v, 1, null);
  const n = settle(sum), T = temperOf(n), M = b && f && h ? marvelOf(p, T) : null, val = id => id ? ITEMS[id].value : 0, mats = val(b) * D.nb + val(f) * D.nf; let tc = K?.plus || 0; for (const k in K?.c || {}) tc += val(k) * K.c[k];
  const pow = T.v[0] + T.v[1], H = clamp(0.56 + 0.46 * T.pure + 0.044 * pow, 0.7, 1.7), value = Math.max(2, Math.round((D.base + dear(mats, 1.4) + dear(val(h), 1.36) + tc * 1.2) * H * (M ? M.great ? 1.6 : 1.3 : 1))); return { n, T, M, value, pow, H, by };
}
export const parseWare = id => { const [, p, b, f, h, t] = id.split('.'); return { p, b, f, h, t }; };
export const wareName = (w, R) => R.M ? R.M.n : `${TEMPER[R.T.key].n} ${shortName(w.b)} ${PAT[w.p].n}`;
// Everything there is to know about one is in its name, so it can always be made up again from that.
export function ware(id) {
  if (ITEMS[id]) return ITEMS[id]; const w = parseWare(id); if (!PAT[w.p] || !TECH[w.t] || ![w.b, w.f, w.h].every(k => ITEMS[k] && !ITEMS[k].ware)) return null; const R = reckon(w.p, w.b, w.f, w.h, w.t), D = PAT[w.p], tags = [...D.tags], lead = R.T.v[0] >= 5 && LEADTAG[R.T.lead]; if (lead && !tags.includes(lead)) tags.push(lead); if (R.M && !tags.includes('curio')) tags.push('curio');
  const it = { id, name: wareName(w, R), value: R.value, tags, desc: R.M ? R.M.d : TEMPER[R.T.key].d, mesh: id, stack: 99, ware: { ...w, n: R.n, T: R.T, k: R.T.key, m: R.M?.id || null } }; Object.defineProperty(ITEMS, id, { value: it, enumerable: false, configurable: true, writable: true }); return it;
}
export const newWares = () => ({ know: {}, temp: {}, marv: {}, made: {}, des: {}, sat: {}, used: {}, lines: [], name: {}, n: 0 });

// ---- who likes what sort of thing ----
export const FANCY = { fisher: 'aw', neighbour: 'wsf', child: 'qsl', sailor: 'ahl', pilgrim: 'uob', gentry: 'bfc', collector: 'odx', tall: 'xuc' };
export const fancies = (k, n) => { let s = 0; for (const j of FANCY[k] || '') s += n[j] || 0; return s; };
export const whoFancies = n => Object.keys(FANCY).map(k => [k, fancies(k, n)]).filter(e => e[1] >= 3).sort((a, b) => b[1] - a[1]).map(e => e[0]);
// ---- what a thing does to a room, standing in the middle of it. Each point of each of its two strongest natures. ----
export const AURA = {
  b: ['eve', 0.02, 'More people come by in the evening.'], w: ['patience', 0.04, 'People wait longer without minding.'], s: ['more', 0.012, 'People pick up a second thing.'], f: ['haggle', 0.01, 'You can push a price further.'], q: ['rushT', 0.45, 'A run of sales lasts longer.'], l: ['foot', 0.014, 'More people come down the street.'], d: ['save', 0.008, 'Machines sometimes use nothing up.'],
  c: ['fresh9', 0.03, 'People tire of things more slowly.'], a: ['wrack', 0.014, 'The sea leaves you more.'], h: ['price', 0.006, 'People pay a little more.'], o: ['stand', 0.06, 'Fine things are talked about more.'], u: ['fine', 0.008, 'What you make is oftener fine.'], x: ['superb', 0.014, 'What is fine is oftener superb.'],
};
const FOODS = ['jam', 'bread', 'chowder', 'biscuit', 'tart', 'honeycake', 'pie', 'cheese', 'omelette', 'gingerbread', 'lanternpie', 'custard'], FALLEN = [['sunstone', 6], ['riftglass', 5], ['silverore', 5], ['frostglass', 5], ['amber', 5], ['cobaltore', 4], ['pearl', 2], ['gem1', 1], ['bluejohn', 1]], BROUGHT = ['seaglass', 'starfish', 'coin', 'cork', 'nautilus', 'amber', 'mushroom', 'blackberry', 'bone', 'coral', 'resin', 'flint'];

export function extendWares(Game, Shop, { OBJ, MACH }) {
  const was = { update: Game.prototype.update, start: Game.prototype.start, load: Game.prototype.load, refresh: Game.prototype.refresh, tooHard: Game.prototype.tooHard, lift: Game.prototype.lift, slack: Game.prototype.slack, demand: Shop.prototype.demand, wish: Shop.prototype.wish, will: Shop.prototype.will, extras: Shop.prototype.extras, sell: Shop.prototype.sell, roll: Shop.prototype.roll };
  Object.assign(Game.prototype, {
    start(seed, save, legacy) { for (const id of Object.getOwnPropertyNames(ITEMS)) if (ITEMS[id].ware) delete ITEMS[id]; const s = JSON.stringify([save, legacy]) || ''; for (const id of new Set(s.match(WAREX) || [])) ware(id); const r = was.start.call(this, seed, save, legacy); for (const id in this.wares9.name) if (ware(id)) ITEMS[id].name = this.wares9.name[id]; return r; },
    // ---- knowing ----
    knowsStuff(id) { return !!this.wares9.know[id]; },
    // Turn it over, tap it, smell it, put it to your ear.
    lookAt(ids) { let n = 0; for (const id of ids) { if (!usable(id) || this.wares9.know[id]) continue; this.wares9.know[id] = this.day; n++; } if (n) { this.hour = Math.min(25.9, this.hour + Math.min(0.5, n / 12)); this.xp('maker', 1.5 * n); this.count('looked', n); this.sound('discover', undefined, undefined, 0.5); } return n; },
    tempers9() { return Object.keys(this.wares9.temp).length; },
    patterns() { const n = this.tempers9(); return PATS.filter(p => n >= PAT[p].at); },
    nextPattern() { const n = this.tempers9(), p = PATS.find(p => PAT[p].at > n); return p ? { p, left: PAT[p].at - n } : null; },
    hasMach(id) { if (this.mach9?.t !== this.time || this.mach9.n !== this.world.objs.size) { const S = new Set(); for (const o of this.world.objs.values()) if (MACH[o.id]) S.add(o.id); this.mach9 = { t: this.time, n: this.world.objs.size, S }; } return this.mach9.S.has(id); },
    techs() { return TECHS.filter(t => !TECH[t].at || this.hasMach(TECH[t].at)); },
    // ---- making one ----
    wareNeed(p, b, f, h, t) { const D = PAT[p], o = {}, put = (k, n) => { if (k) o[k] = (o[k] || 0) + n; }; put(b, D.nb); put(f, D.nf); put(h, 1); for (const k in TECH[t].c) put(k, TECH[t].c[k]); return o; },
    mayMake(p, b, f, h, t) { const D = PAT[p]; return !!(D && this.patterns().includes(p) && this.techs().includes(t) && b && f && h && D.b.includes(familyOf(b)) && D.f.includes(familyOf(f)) && usable(b) && usable(f) && usable(h)); },
    // score: how well your hands did it, from nothing to one.
    fashion(p, b, f, h, t, score, x, z) {
      const W = this.wares9; if (!this.mayMake(p, b, f, h, t)) return null; const bags = this.works.bags(x, z), need = this.wareNeed(p, b, f, h, t); if (!can(bags, need)) return null; spend(bags, need); const id = wareId(p, b, f, h, t), it = ware(id), k = it.ware.k, first = !W.des[id], before = this.patterns(); this.lookAt([b, f, h]);
      const lucky = Math.random(), q = score >= 0.945 - this.st.superb * 0.12 ? 2 : score >= 0.66 - this.st.fine * 0.35 ? 1 : lucky < this.st.fine * 0.4 ? 1 : 0; this.hour = Math.min(25.9, this.hour + PAT[p].min / 60); (W.des[id] ||= { n: 0, s: 0, d: this.day }).n++; W.made[p] = (W.made[p] || 0) + 1; W.n++;
      const temper = !W.temp[k], marvel = it.ware.m && !W.marv[it.ware.m] ? it.ware.m : null; if (temper) { W.temp[k] = this.day; this.count('tempers'); } if (marvel) { W.marv[marvel] = this.day; this.count('marvels'); if (MARVEL[marvel].great) this.count('greats'); } this.xp('maker', 6 + PAT[p].min * 0.12 + (temper ? 14 : 0) + (marvel ? MARVEL[marvel].great ? 90 : 45 : 0) + q * 4);
      this.count('m_' + id); this.count('wares'); this.count('goods'); this.give(id, 1, q, 'craft'); this.keptT = -9; const ideas = this.patterns().filter(p => !before.includes(p)); return { id, q, first, temper: temper ? k : null, marvel, ideas };
    },
    rename9(id, n) { n = String(n || '').replace(/[<>]/g, '').trim().slice(0, 28); const it = ITEMS[id]; if (!it?.ware) return; if (n && n !== it.name) this.wares9.name[id] = it.name = n; else if (!n) { delete this.wares9.name[id]; it.name = wareName(it.ware, reckon(it.ware.p, it.ware.b, it.ware.f, it.ware.h, it.ware.t)); } },
    // ---- the great ones, in your pack or on a stand ----
    // Pick one up, or put one down, and it starts or stops mattering there and then.
    update(dt, ...a) { const r = was.update.call(this, dt, ...a); this.kept(''); if (this.keptS !== this.keptO) { this.keptO = this.keptS; const k = [...this.keptS].sort().join(); if (k !== (this.keptK || '')) { this.keptK = k; this.refresh(); } } return r; },
    stands9() { const L = []; for (const [i, o] of this.world.objs) if (o.id === 'stand9' && o.sh) L.push([i, o]); return L; },
    kept(m) { if (Math.abs(this.time - (this.keptT ?? -9)) > 0.5) { this.keptT = this.time; const S = this.keptS = new Set(); for (const s of this.inv) if (s && ITEMS[s.id]?.ware?.m) S.add(ITEMS[s.id].ware.m); for (const [, o] of this.stands9()) if (ITEMS[o.sh.id]?.ware?.m) S.add(ITEMS[o.sh.id].ware.m); } return this.keptS.has(m); },
    useWare(s) {
      const m = ITEMS[s.id]?.ware?.m, M = m && MARVEL[m], W = this.wares9, p = this.player; if (!M?.use) return false; if (W.used[m] === this.day) { this.hint('Once a day, and that was it.', 'used9'); this.sound('deny'); return true; } const done = () => { W.used[m] = this.day; this.count('used9'); this.punch = 1; this.ui?.dirty(); return true; };
      if (m === 'dinnerbell') { if (!this.shop.open) { this.hint('Nobody comes running to a shop with SHUT on the door.', 'dinner'); this.sound('deny'); return true; } let n = 0; for (let i = 0; i < 6; i++) { const c = this.shop.spawn(['fisher', 'neighbour', 'child', 'neighbour', ...(this.stage > 0 ? ['sailor', 'pilgrim'] : [])][Math.floor(Math.random() * (this.stage > 0 ? 6 : 4))]); if (c) { c.sp *= 1.5; c.hungry = 1; n++; } } if (!n) return true; for (let i = 0; i < 3; i++) this.sound('doorbell', undefined, undefined, 1, { pitch: 0.7 }); this.fx.ring(p.x, p.z, 0xffe27a, 5, 0.9); return done(); }
      if (m === 'breath') { if (this.under < 0.5) { this.hint('There is plenty of air up here. Save it.', 'breath'); return true; } this.air = this.airMax(); this.sound('vent', p.x, p.z); this.fx.ring(p.x, p.z, 0xc0f0ff, 3, 0.8); return done(); }
      if (m === 'gullpipe') { if (this.world.roofed(Math.floor(p.x), Math.floor(p.z)) || this.under > 0.4) { this.hint('They will not come in for it. Go outside.', 'gullpipe'); return true; } this.life?.scare?.(p.x, p.z); for (let i = 0; i < 5; i++) this.spill(BROUGHT[Math.floor(Math.random() * BROUGHT.length)], 1, Math.random() < 0.3 ? 1 : 0, p.x + (Math.random() - 0.5) * 2, p.z + (Math.random() - 0.5) * 2, 5); this.sound('gullcry', p.x, p.z); return done(); }
      if (m === 'weatherfan') { W.fine = this.day + 1; this.sound('gust', p.x, p.z); this.fx.ring(p.x, p.z, 0xe8f8ff, 6, 1.1); this.hint('That has seen to tomorrow.', 'fan9'); return done(); }
      if (m === 'slowclock') { if (this.voy.away || this.under > 0.3) { this.hint('Not out here. It wants a table.', 'slow9'); return true; } this.hour = Math.max(6, this.hour - 1); this.sound('ratchet', p.x, p.z); this.fx.ring(p.x, p.z, 0xffd890, 4, 1.2); return done(); }
      return false;
    },
    tooHard(o) { if ((o.id === 'ironcrate' || o.lock || OBJ[o.id]?.loot) && OBJ[o.id]?.tool === 'crowbar' && this.kept('thief')) return null; return was.tooHard.call(this, o); },
    slack() { return was.slack.call(this) + (this.kept('tidering') ? 0.6 : 0); },
    // ---- on show ----
    showLimit() { return 1 + this.world.lv.shop; },
    showOff(o, id, q) { o.sh = { id, q }; this.keptT = -9; this.count('shown9'); this.fresh(); this.refresh(); },
    onShow9(o) { return this.shows9().some(e => e.o === o); },
    shows9() { const L = this.stands9().map(([, o]) => ({ o, w: ITEMS[o.sh.id]?.ware, q: o.sh.q || 0 })).filter(e => e.w).sort((a, b) => (b.w.T.v[0] + b.w.T.v[1]) - (a.w.T.v[0] + a.w.T.v[1])).slice(0, this.showLimit()); return L; },
    aura9() { const out = {}; for (const { w, q } of this.shows9()) for (const [k, v] of [[w.T.lead, w.T.v[0]], [w.T.next, w.T.v[1]]]) if (k) out[k] = (out[k] || 0) + Math.min(9, v) * (1 + q * 0.2) * (w.m ? 1.6 : 1); return out; },
    refresh() { const s = was.refresh.call(this); if (!this.wares9 || !this.world) return s; const A = this.aura9(); for (const k in A) { const [st, per] = AURA[k]; s[st] = (s[st] || 0) + A[k] * per; } if (this.kept('pricecut')) s.cheap += 0.1; if (this.kept('evertop')) s.mach += 0.17; if (this.kept('ahead')) { s.fineFind += 0.14; s.lamp += 0.6; } if (this.kept('vigil')) s.vigil = 1; if (this.kept('honest')) s.honest = 1; return s; },
    lift(x, z) { const o = this.world.obj(x, z), sh = o?.id === 'stand9' && o.sh; const r = was.lift.call(this, x, z); if (r === true && sh) { this.give(sh.id, 1, sh.q || 0, 'quiet'); this.keptT = -9; this.refresh(); } return r; },
    // ---- in the night ----
    wareDawn(note) {
      const W = this.wares9, S = this.shop, rng = { n: this.day * 7 + this.seed }, r = () => hash(rng.n++, 41, 9), any = L => L[Math.floor(r() * L.length)]; for (const p in W.sat) { W.sat[p] = Math.min(1, W.sat[p] + 0.16); if (W.sat[p] >= 1) delete W.sat[p]; } this.keptT = -9;
      if (this.kept('fullbowl')) { const id = any(FOODS.filter(f => ITEMS[f])); this.give(id, 1 + (r() < 0.4 ? 1 : 0), 1, 'quiet'); note('The bowl has something in it. It is still warm.', id); }
      if (this.kept('morebox')) { const L = Object.keys(this.sold9 || {}).filter(id => ITEMS[id] && ITEMS[id].value < 900); if (L.length) { const id = any(L); this.give(id, 1, 0, 'quiet'); note('Something you sold yesterday is back in the box.', id); } }
      if (this.kept('gardener')) { let n = 0; for (const [i, o] of this.world.objs) { if (o.id !== 'crop' || n >= 14) continue; if (this.wet(i % 128, Math.floor(i / 128), 'sweet')) n++; } if (n) note(`Somebody four inches high has watered ${n} of your beds.`, 'rose'); }
      if (this.kept('catscushion')) { let n = 0; for (const p of this.pets.slice(0, 5)) { this.give(any(BROUGHT), 1, 0, 'quiet'); n++; } if (n) note(n > 1 ? 'The animals have each left you something, in a row, by size.' : `${this.pets[0].name} has left you something by the bed.`, 'starfish'); }
      if (this.kept('starfall')) { let s = FALLEN.reduce((a, e) => a + e[1], 0) * r(), id = FALLEN[0][0]; for (const [k, w] of FALLEN) if ((s -= w) <= 0) { id = k; break; } this.give(id, 1, 0, 'quiet'); note('Something came down in the night, and is on the step, steaming.', id); }
      this.sold9 = null;
    },
  });
  Object.assign(Shop.prototype, {
    demand(id) { const w = ITEMS[id].ware, d = was.demand.call(this, id); return (w ? this.g.wares9.sat[w.p] ?? 1 : 1) * d * (this.news && ITEMS[id].tags.includes(this.news.tag) && this.g.kept?.('address') ? 1.2 : 1); },
    wish(c, w) { const k = ITEMS[w.s.id].ware; return was.wish.call(this, c, w) * (k ? 0.85 + Math.min(1, fancies(c.k, k.n) * 0.09) + (k.m ? 0.35 : 0) : 1); },
    will(c, id, q, fine) { const k = ITEMS[id].ware; return was.will.call(this, c, id, q, fine) * (k ? 1 + Math.min(0.4, fancies(c.k, k.n) * 0.028) : 1); },
    // The first few of anything new are worth having for that alone.
    extras(c, all) { const out = was.extras.call(this, c, all), D = this.g.wares9.des; let n = 0; for (const b of c.bag) if (ITEMS[b.id].ware && (D[b.id]?.s || 0) < 4) n += b.price * 0.25; if (n >= 1) out.push({ name: 'Nobody else has one', n: Math.round(n), ic: 'room' }); return out; },
    sell(c, ...a) { const g = this.g, L = c.bag.map(b => b.id); const r = was.sell.call(this, c, ...a), W = g.wares9; for (const id of L) { (g.sold9 ||= {})[id] = 1; const w = ITEMS[id]?.ware; if (!w) continue; const d = W.des[id] ||= { n: 1, s: 0, d: g.day }; d.s++; W.sat[w.p] = Math.max(0.5, (W.sat[w.p] ?? 1) - 0.028); g.count('waresold'); } return r; },
    roll(rng) { const r = was.roll.call(this, rng), k = this.g.st.fresh9; if (k) for (const id in this.sat) this.sat[id] = Math.min(1, this.sat[id] + 0.17 * k); return r; },
  });
}
export { NAT, NKEYS, TEMPER, TEMPERS };
