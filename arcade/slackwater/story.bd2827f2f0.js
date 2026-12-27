// What you owe, what you are told, what to do next, and what the town could be again.
import { ITEMS, MACH } from 'slackwater/items.js';
import { PAGES } from 'slackwater/pages.js';
// A town that you have inherited has a shorter bill, and a stiffer one. The first town has a book: see pages.js.
export const DEBT = [
  { sum: 500, title: 'One rescue', open: ['A shut-up house on Heath Row has a light in it.', 'Sailors and pilgrims have heard of you.'], who: 'quill', text: 'That is the rescue paid for. I will not say it was cheap. You were very heavy.' },
  { sum: 2600, title: 'One bed', open: ['The net loft is open again.', 'Gentry and collectors are coming down on the train.', 'Tall Guests may call, after nine, if there is a light on.'], who: 'quill', text: 'The bed is paid for. You may stop sleeping so politely in it.' },
  { sum: 9000, title: 'One shop', open: ['Another house on the row has its shutters off.', 'The whole coast has heard of the shop.'], who: 'quill', text: 'The shop is yours. I have crossed out "Harbour property" and written your name. That is, I have left a space.' },
  { sum: 42000, title: 'One town', open: ['Every house in Slackwater has somebody in it.', 'Somebody has been down to the Door and swept the step.'], who: 'quill', text: 'I did not put this one on the ticket. It was already there when I looked. "One town." It is in your handwriting.' },
  { sum: 165000, title: 'The last of it', open: ['Your key turns.'], who: 'quill', text: 'Paid in full. I tore up the ticket, and it washed in again this morning, blank. I think it is asking whether you would like to stay.' },
];
export const PROJECTS = [
  { id: 'pier', name: 'Light the pier', what: 'Five lamps, all the way out. You can see the edge of the water at night, and the fish can see you.', cost: { coin: 350, oil: 3, brass: 2 }, gain: 'Fish bite faster off the pier, and more people walk by after dark.' },
  { id: 'bell', name: 'Rehang the Tide Bell', what: 'It has been held up with string since the flood.', cost: { coin: 900, iron: 3, rope: 6 }, gain: 'Low water lasts half an hour longer. The bell warns you sooner.', stage: 1 },
  { id: 'market', name: 'Roof the market', what: 'Awnings, trestles, somewhere to put the pies.', cost: { coin: 2600, plank: 30, sailcloth: 8 }, gain: 'A market every spring tide, and a fifth more people every other day.', stage: 1 },
  { id: 'light', name: 'Light the Light', what: 'A lens, a lamp and somebody to climb the stairs.', cost: { coin: 7500, glass: 16, brass: 10, glowlamp: 1 }, gain: 'Tall Guests come most nights. Out on the sand after dark, you can see.', stage: 2 },
];
// In order. t: what to do. c: how far along you are, out of n. new: what the reward line says.
// The things to do, as they were first written down. What order they come in is settled underneath.
const ERRANDS = [
  { t: 'Walk down to the sand', d: 'The steps are south of the shop, past the quay. The sea is out until about eleven.', n: 1, c: g => g.did.sand },
  { t: 'Pick up what the sea has left', d: 'Walk over loose things and they are yours. Click on anything that needs a tool.', n: 8, c: g => g.did.picked, coin: 10 },
  { t: 'Dig where it bubbles', d: 'Something is breathing under the sand.', n: 2, c: g => g.did.dug, coin: 10 },
  { t: 'Put things on your shelves', d: 'Right-click a shelf in the shop, or click it with something in your hand.', n: 3, c: g => g.did.shelved, coin: 10 },
  { t: 'Turn the sign on the door', d: 'It says SHUT. Right-click it. They will come in, look about and queue at the till.', n: 1, c: g => g.did.opened },
  { t: 'Serve at the till', d: 'Stand near the till and click on whoever is first in line.', n: 4, c: g => g.did.served, coin: 20 },
  { t: 'Ask for a little more', d: 'Hold the button down on a customer and the price climbs. Watch their face, and let go before it sours.', n: 1, c: g => g.did.haggled, coin: 20 },
  { t: 'Sleep', d: 'Your bed is through the back. The shop shuts itself.', n: 1, c: g => g.did.slept, coin: 20 },
  { t: 'Put the place to rights', d: 'Press B, or use the till, to arrange the shop. The clock stops. Whoever was here before you left a few things in the attic.', n: 3, c: g => g.did.arranged, coin: 20 },
  { t: 'Build a frame saw', d: 'Use the workbench in the back room. It takes driftwood and rusted iron.', n: 1, c: g => g.did['b_saw'], coin: 30 },
  { t: 'Saw some planks', d: 'Right-click the saw and give it a list. It works while you are out.', n: 6, c: g => g.did['m_plank'], coin: 30 },
  { t: 'Look something up', d: 'Point at anything in your pack and press V. It says where the thing comes from, what it goes into, and what it would take to make one.', n: 1, c: g => g.did.lookups, coin: 30 },
  { t: 'Make something nobody could find', d: 'Candles, nets, anything with tags on it. Made things sell for more than their parts.', n: 3, c: g => g.did.goods, coin: 40 },
  { t: 'Make something of your own', d: 'At the workbench, under Your own. A shape, what it is made of, and something in the middle of it. Whatever is strongest wins. Nobody has made one before, so nobody can say it is wrong.', n: 1, c: g => g.did.wares, coin: 60 },
  { t: 'Put something in a box', d: 'At the workbench, under Boxes. Three things that the sea left would make somebody a present. People have seen other sorts, and will tell you about them.', n: 1, c: g => g.did.occasions, coin: 50 },
  { t: 'Hang a custom of the house', d: 'As the shop gets a name for itself it takes up habits. Look behind the till, or press H.', n: 1, c: g => g.did.customs, coin: 40 },
  { t: `Pay the Harbour Office `, d: 'Quill Ottoway, in the building with the clock. There is no hurry. There is never any hurry.', n: 1, c: g => g.stage >= 1 ? 1 : 0 },
  { t: 'Light the first lamp', d: 'People grade a shop by the lamps over its door. Nice things light them. Bettany sells the plans for shop fittings, and Marl for rope and tar.', n: 1, c: g => g.lampsHad, coin: 60 },
  { t: 'Sail your first fathom', d: 'You have learned something. Press T and choose where to go.', n: 1, c: g => Object.keys(g.skills).length, coin: 30 },
  { t: 'Plant a garden', d: 'Old Sorrel sells seed. Lay soil beds on your lot, plant, and water them once a day.', n: 4, c: g => g.did.planted, coin: 40 },
  { t: 'Bring in a crop', d: 'Ripe things stand up straighter.', n: 4, c: g => g.did.harvest, coin: 60 },
  { t: 'Make a tea', d: 'Sorrel sells tea bushes, and can draw you a leaf loft. Lay the leaves out, and take them off when you like the smell. Soon is green. Late is black.', n: 1, c: g => g.did.teas, coin: 60 },
  { t: 'Make what somebody asked for', d: 'People have started describing things to you. They are on the notice board, under Made to order. Show them something close and they will tell you how close.', n: 1, c: g => g.did.asks, coin: 100 },
  { t: 'Wear something of your own', d: 'Anything you have made can go on a cord round your neck. Right-click it. What it is most like, you will be a little more like.', n: 1, c: g => g.did.worn9, coin: 80 },
  { t: 'Hold a tool by something of your own', d: 'There is a shape for a handle, at the workbench, under Your own. Put it on any tool, and the tool takes after it. It is in your pack, under the tool roll.', n: 1, c: g => g.did.hafted, coin: 90 },
  { t: 'Buy a plan and build the machine', d: 'Ivo has the kiln. Odile has the smokehouse. Bettany has the loom.', n: 2, c: g => g.machines(), coin: 80 },
  { t: 'Put something in the window', d: 'Have a shop window made, from the till. It is not for sale. It is why they come in.', n: 1, c: g => g.did.windowed, coin: 60 },
  { t: 'Take somebody on', d: 'There is a card in the tobacconist\'s window. Behind the till, under The hands, three people are waiting with their hats off.', n: 1, c: g => g.did.hired, coin: 60 },
  { t: 'Go under', d: 'Walk down when the sea is in. Your helmet will not come off, and here is why that is all right.', n: 1, c: g => g.did.dived, coin: 40 },
  { t: 'Find the Perdita', d: 'She lies just off the end of the pier. Something aboard would like to be let out.', n: 1, c: g => g.pets.length || g.did.perdita, coin: 60 },
  { t: 'Fill an order', d: 'The notice board in the square. It pays better than the till.', n: 1, c: g => g.did.orders, coin: 80 },
  { t: 'Have a tool improved', d: 'Ivo, at the forge. A brass crowbar opens iron-bound crates.', n: 1, c: g => g.did.tooled, coin: 80 },
  { t: 'Take something apart', d: 'Make a drawing board at the workbench, and take a thing to pieces on it. You learn how it went together.', n: 3, c: g => g.did.apart, coin: 80 },
  { t: 'Put a job in the book', d: 'Look a thing up and plan it, and the job book sees to every part in order while you are out.', n: 1, c: g => g.did.jobs, coin: 80 },
  { t: 'Fit a part to a machine', d: 'Ivo has the drawings. Every machine has room for one, and more as you improve it.', n: 1, c: g => g.did.fitted, coin: 100 },
  { t: 'Read something you printed', d: 'Quill has a drawing of a bookbinder\'s press. The first one off it is always the best. You are allowed to read it before you sell it.', n: 1, c: g => g.did.read9, coin: 120 },
  { t: 'Pay the second instalment', d: `After that there will be people about in the evenings.`, n: 1, c: g => g.stage >= 2 ? 1 : 0 },
  { t: 'Send something along the coast', d: 'The packet calls every third day. Her office is at the top of the pier. Other towns want other things, and pay more for them.', n: 1, c: g => g.freight.n, coin: 120 },
  { t: 'Put your best thing on a stand', d: 'A display stand, from the workbench. It is not for sale. The whole room takes after it a little.', n: 1, c: g => g.did.shown9, coin: 120 },
  { t: 'Roast your own coffee', d: 'Coffee trees from Sorrel, a pulper and a drum from Ivo. Listen for the crack, and tip them out before it is too late.', n: 1, c: g => g.did.roasts, coin: 120 },
  { t: 'Put your name on a tin', d: 'A blending table. Tea or coffee for the bottom, and something to argue with it.', n: 1, c: g => g.did.blends, coin: 150 },
  { t: 'Knock the shop through', d: 'Bettany Crake, at the yard.', n: 1, c: g => g.world.lv.shop, coin: 150 },
  { t: 'Give the shop a style', d: 'Five sorts of shop, and the things that go with each. Once it has one, people pay more for what belongs in it.', n: 1, c: g => Object.keys(g.styl).length, coin: 150 },
  { t: 'Work something out', d: 'When you have taken enough things apart, the drawing board will let you draw something that was not there before.', n: 1, c: g => g.did.invented, coin: 150 },
  { t: 'Set a machine to carry on', d: 'Link a chest to a machine with tubes, then give the machine a standing order.', n: 1, c: g => g.did.standing, coin: 200 },
  { t: 'Show a table how it is done', d: 'Odile can draw you a packing table. Pack a box yourself, show it to the table, and it will go on packing them.', n: 1, c: g => g.did.keeps9, coin: 200 },
  { t: 'Put a record on', d: 'Ivo has the drawing for a cutting horn, which makes them. Bettany can do you something to play them on. Whatever is on the record, the shop is like that while it plays.', n: 1, c: g => g.did.played9, coin: 240 },
  { t: 'Ask a stone', d: 'There are thirteen of them, in a line, by the way out of town. Each one is waiting for something that is very much one thing. Bring it something you made.', n: 1, c: g => g.did.woken, coin: 200 },
  { t: 'Give the town an idea', d: 'People stand the things you make outside their doors, and you can leave them there yourself. Hold one, and look for somewhere to put it. Four of a kind, and the whole town will begin to take after them.', n: 1, c: g => g.did.townways, coin: 250 },
  { t: 'Make somebody', d: 'Make things of six quite different sorts, and one night you will dream of a cradle. Lay three things you made in it, with a spring in the middle, and stand well back.', n: 1, c: g => g.did.somebody, coin: 300 },
  { t: 'Three lamps', d: 'Papers, floors, furniture, pictures. A second one of anything counts for half.', n: 3, c: g => g.lampsHad, coin: 200 },
  { t: 'Get five pictures in the Tidings', d: 'Quill has a second-hand camera going. Put paper in it, hold it up with a right-click, and find something worth looking at.', n: 5, c: g => Object.keys(g.album.seen).length, coin: 200 },
  { t: 'Pour ten cups', d: 'Odile can draw you a samovar. Stand it in the shop with something of yours in it, and pour to the line.', n: 10, c: g => g.did.cups, coin: 200 },
  { t: 'A box for every occasion', d: 'Not every occasion. Ten would do. The people in the town are always about to have one.', n: 10, c: g => g.did.occasions, coin: 300 },
  { t: 'Wear something clever', d: 'Ivo makes things for your belt. Hold one and right-click to put it on. It stays on.', n: 1, c: g => g.did.gadgets, coin: 200 },
  { t: 'Serve a Tall Guest', d: 'After nine at night. They want strange things and they do not haggle back.', n: 1, c: g => g.did.tall, coin: 200 },
  { t: 'Land something on a line', d: 'The drawing board has a harpoon in it, under A Long Way to Point. Take it under the water, and do not let go.', n: 1, c: g => g.did.reeled, coin: 250 },
  { t: 'Mend something in the town', d: 'The notice board has a list.', n: 1, c: g => Object.keys(g.built).length, coin: 200 },
  { t: 'Bring the hammer down', d: 'Bettany can draw you an auction block. Evenings only.', n: 1, c: g => g.did.auctioned, coin: 250 },
  { t: 'Put her right', d: 'There is a hull at the end of the pier that nobody ever paid for. Three jobs, and she is yours.', n: 1, c: g => g.sail.st >= 3 ? 1 : 0, coin: 300 },
  { t: 'Let two plants get acquainted', d: 'Some things, grown side by side, leave seed that is neither. Bees help. Sorrel says she did not tell you.', n: 1, c: g => g.did.crossed, coin: 250 },
  { t: 'Go somewhere that is not here', d: 'Take the boat out when she floats, and look at the chart. Watch the wind.', n: 1, c: g => g.did.isles, coin: 300 },
  { t: 'Ring the bell in the Drowned Parish', d: 'South, past the kelp. A spring tide will let you walk most of the way.', n: 1, c: g => g.did.parishbell, coin: 300 },
  { t: 'Pay the third instalment', d: `Clockwork, lamps and orders will get you there. Seaglass will not.`, n: 1, c: g => g.stage >= 3 ? 1 : 0 },
  { t: 'Make a marvel', d: 'Some things you make turn out to be something in particular. There is a list of rumours in your notebook, under What you make.', n: 1, c: g => g.did.marvels, coin: 400 },
  { t: 'Make a clock that works', d: 'It needs a lathe, a clockmaker\'s bench, and patience.', n: 1, c: g => g.did['m_clock'] || g.did['m_musicbox'] || g.did['m_compass'], coin: 400 },
  { t: 'Find something out', d: 'Tinker at the workbench. Nobody else knows these, and they are not going to tell you.', n: 2, c: g => g.did.secrets, coin: 300 },
  { t: 'Pay the fourth instalment', d: `The Tall Guests are good for it.`, n: 1, c: g => g.stage >= 4 ? 1 : 0 },
  { t: 'Find the Door', d: 'At the bottom of the Rift. Your key gets warm.', n: 1, c: g => g.places.door, coin: 500 },
  { t: 'Pay the last of it', d: ``, n: 1, c: g => g.stage >= 5 ? 1 : 0 },
  { t: 'Try your key', d: 'You know where.', n: 1, c: g => g.did.ended },
];
// Page by page: which errands, and then the page itself. A number is a place in the list above. The rest are for further on.
const MORE = {
  great: { t: 'Raise something enormous', d: 'There is a plot pegged out by the pier. It takes a good deal of stuff, and then it takes things that you have made.', n: 1, c: g => g.did.great9, coin: 400 },
  branch: { t: 'Have the shop across the square', d: 'Mr Purl will not be there for ever. When he goes, somebody ought to have the lease.', n: 1, c: g => g.trade?.br ? 1 : 0, coin: 500 },
  hooks: { t: 'Four pairs of hands', d: 'One for the till, one for the sand, one for the machines and one for the beds. The lodge has room, if you fit it out.', n: 4, c: g => g.crew?.on.length, coin: 500 },
  five: { t: 'Five marvels', d: 'Some of the rumours in your notebook are about things that nobody has made. Yet.', n: 5, c: g => g.did.marvels, coin: 800 },
  rift: { t: 'Build an engine that should not go', d: 'Ivo has drawn it. He would like it to be known that he was asleep at the time.', n: 1, c: g => g.did.b_riftengine, coin: 800 },
  lamps: { t: 'All five lamps', d: 'Each lamp takes more charm. Open Arrange to see how much. A second chair like the first counts for half.', n: 5, c: g => g.lampsHad, coin: 1000 },
  whale: { t: 'See the Iron Whale off', d: 'She is very big, and she has a kind face. She will want a name.', n: 1, c: g => g.gw?.whale?.on ? 1 : 0, coin: 1500 },
  ways: { t: 'Every sort of town', d: 'Bright, quick, salt, strange. Change what is on the doorsteps, and it will change its mind.', n: 4, c: g => g.did.townways, coin: 1200 },
  stones: { t: 'The whole line of them', d: 'Thirteen stones. When the last one wakes, go and stand at the end, and look along it.', n: 13, c: g => g.did.woken, coin: 2000 },
};
const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'last'];
const PLAN = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], [25, 17, 18, 19, 13], [30, 20, 31, 28, 14], [15, 21, 22, 29], [26, 27, 34, 32, 57], [33, 23, 24, 41, 39], [42, 40, 44, 38, 43], [35, 37, 55, 51, 52], [45, 58, 53, 50, 'great'], [49, 59, 60, 61, 47], [62, 64, 48, 56, 'branch'], [65, 66, 54, 'hooks'], [46, 'five'], [68, 'rift', 'lamps'], ['ways', 'whale'], ['stones']], PAID = { 16: 3, 36: 6, 63: 9, 67: 12, 69: 15 }, was = new Map();
export const GOALS = []; PLAN.forEach((L, p) => { for (const k of L) { if (typeof k === 'number') was.set(k, GOALS.length); GOALS.push(typeof k === 'number' ? ERRANDS[k] : MORE[k]); } const P = PAGES[p]; for (const k in PAID) if (PAID[k] === p) was.set(+k, GOALS.length); GOALS.push({ t: `Turn the ${ORD[p]} page`, d: `"${P.title}." Quill Ottoway has the book, in the building with the clock.${p ? '' : ' There is no hurry. There is never any hurry.'}`, n: 1, page: p, c: g => g.stage >= P.to ? 1 : 0 }); }); was.set(70, GOALS.length); GOALS.push(ERRANDS[70]);
// And from when it was only a bill, with five things on it.
export const goalFrom10 = i => was.get(i) ?? GOALS.length;
// Saves from before the shop had customs: same errand, new place in the list.
export const goalFrom1 = i => i + [8, 11, 12, 16, 20, 22, 23, 25, 28].filter(p => p <= i).length;
// And from before there was tea.
export const goalFrom2 = i => i + [18, 26, 26, 30, 30, 33].filter(p => p <= i).length;
// And from before there was anybody to help, or anywhere to send it.
export const goalFrom3 = i => i + [21, 25, 27, 31, 33, 36, 38, 39].filter(p => p <= i).length;
// And from before you could make things up.
export const goalFrom4 = i => i + [11, 12, 19, 27, 30, 36, 49].filter(p => p <= i).length;
// And from before there was anybody in the cradle.
export const goalFrom5 = i => i + [22, 42].filter(p => p <= i).length;
export const LETTERS = [
  ['To whoever has the shop', 'The till sticks. Hit it on the left side, not the right. I have put the good spoons where the cat sleeps. If the sea asks for me, say I am out.'],
  ['From the mate of the Perdita', 'We carried forks, mostly. When she went down they rang against each other all the way to the bottom. It was not an ugly sound. The cat is alive. The cat is always alive.'],
  ['A list', 'Bread. Oil. Tell Marl. Move the piano. Leave the bell. Do NOT leave the bell. Leave it.'],
  ['To my nine daughters', 'I have written to you every week and I have not thought of names for you all yet. I hope you are well. The shop is doing splendidly. Nobody has been in.'],
  ['From the Black Cormorant', 'The captain has us throwing cargo off to go faster. We are not being chased. He says we will be.'],
  ['Unsigned', 'I took the helmet because it was the only thing in the shop that fitted. If you are reading this, it fits you too. It is all right. It is very good glass. You can see everybody.'],
  ['The verger\'s last page', 'The water came up the aisle in time with the organ. We sang the long one. When it reached the third verse somebody opened a door I had never seen, and everyone was very polite about going through.'],
  ['To the diver', 'You said: if I do not remember, let me work it out. You said: put the price high enough that I have to stay a while. I have put sixteen pages. Q.'],
  ['On good paper', 'We do so enjoy your shop. We knew the previous owner. We were the previous owner. You are too modest.'],
  ['Wet through', 'It goes out every day to look for you. It comes back every day to see if you are home. It is only a sea. It has never been good at doors.'],
];
export const PLACE_XP = 26;
// Requests on the board. need: stage. The board never asks for something you could not have made or found by now.
export const ORDERPOOL = [['driftwood', 12], ['kelp', 14], ['clam', 6], ['mussel', 8], ['crab', 4], ['seacoal', 10], ['seaglass', 6], ['timber', 12], ['mushroom', 5], ['herring', 5], ['blackberry', 8], ['rope', 5], ['candle', 5], ['net', 3], ['salt', 6], ['plank', 10], ['samphire', 8, 1], ['pearlonion', 6, 1], ['smokedfish', 5, 1], ['bread', 4, 1], ['pickle', 4, 1], ['glass', 6, 1], ['sailcloth', 5, 1], ['oil', 5, 1], ['gansey', 2, 1], ['toyboat', 3, 1], ['stormlamp', 2, 1], ['soap', 5, 1], ['jam', 5, 1], ['chowder', 3, 1], ['honey', 4, 1], ['tonic', 3, 2], ['grog', 5, 2], ['scrimshaw', 3, 2], ['oilskin', 3, 2], ['pie', 4, 2], ['chart', 2, 2], ['broadside', 6, 2], ['gourd', 5, 2], ['cider', 4, 2], ['compass', 2, 3], ['clock', 1, 3], ['necklace', 1, 3], ['rosewater', 3, 3], ['musicbox', 1, 3], ['stormjar', 1, 3], ['glowlamp', 2, 4], ['automaton', 1, 4], ['biscuit', 8, 1], ['scarfred', 4, 1], ['waxtaper', 4, 1], ['tart', 3, 1], ['marbles', 6, 1], ['float', 3, 2], ['soldier', 3, 2], ['medal', 8, 2], ['hamper', 2, 2], ['specs', 3, 2], ['cutlery', 3, 3], ['lowtide', 2, 3], ['nursery', 2, 3], ['bridal', 1, 4], ['mint', 6, 1], ['t_tealeaf_green', 4, 1], ['t_tealeaf_black', 4, 1], ['t_teafog_oolong', 3, 2], ['c_cofshore_medium', 4, 2], ['c_cofheath_light', 4, 2], ['daisy', 5, 2], ['teaset', 2, 2], ['kite', 3, 2], ['coffeecake', 2, 3], ['coldtea', 3, 3], ['t_teasalt_dark', 2, 3], ['caddy', 1, 3], ['blacktide', 2, 4], ['barometer', 1, 4]];
export const ASK = ['{n} would like {k} {i}, if you can manage it by {d}.', 'Wanted: {k} {i}. By {d}. Ask for {n}.', '{n} has promised somebody {k} {i} by {d} and would rather not explain.'];
export const HANDLED = Object.keys(ITEMS).filter(id => { const it = ITEMS[id]; return it.tags.length && !it.seed && !it.floor && !it.furniture && !it.obj && it.value > 0 && !(id in MACH); });
export const allCatalogue = Object.keys(ITEMS).filter(id => !ITEMS[id].seed && !ITEMS[id].floor && !(id in MACH));
// And from before there were boxes.
export const goalFrom6 = i => i + [14, 42, 47].filter(p => p <= i).length;
// And from before anybody could read.
export const goalFrom7 = i => i + [34, 44].filter(p => p <= i).length;
// And from before you could hold them by anything.
export const goalFrom8 = i => i + [24].filter(p => p <= i).length;
export const goalFrom9 = i => i + [48].filter(p => p <= i).length;
