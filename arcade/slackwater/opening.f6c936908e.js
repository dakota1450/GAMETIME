// The first few days. A town that you are shown, a shop that you have to dig out, one machine under a sheet, and then the neighbours, a tool at a time.
// While this lasts there is always one thing to do next. Once it is over it is never seen again. g.first9 is what is kept: how far, what has been said, what has been handed over.
import { T } from 'slackwater/tales.js';
import { DOOR, HOUSES } from 'slackwater/world.js';
import { ITEMS, OBJ, MACH, RECIPES } from 'slackwater/items.js';
import { GOALS } from 'slackwater/story.js';
import { TOOLS } from 'slackwater/folk.js';
import { count, spend, room } from 'slackwater/bag.js';
import { MW, SHORE } from 'slackwater/defs.js';
import { doorOf } from 'slackwater/town.js';
import { JUNK } from 'slackwater/openingthings.js';

// ---- the way in, from above, for anybody who has never been: from, to, seconds, words, and what time it is ----
export const SKY = [
  [[45, 86], [51, 73], 6.4, 'Once a day the sea walks out, and leaves its pockets on the sand.', 8.7],
  [[38, 58], [47, 49.5], 6.4, 'This is Slackwater. There was a flood, and before that there were a great many more front doors.', 10.4],
  [[33, 37], [17, 37], 5.8, 'Some of the people came back. Most of the shutters stayed up.', 17.2],
  [[84, 51], [69.5, 48.5], 6.2, 'Nobody has had the shop since the last person walked out of it, down to the water, and kept walking.', 19.7],
  [[70.4, 58], [70.4, 70.2], 6, 'And this morning, at four minutes past five, the sea brought somebody back.', 5.05],
];
// ---- Quill, walking backwards, with one hand out ----
const LOOKS = [
  [null, 'Harbour quay', 'This is the quay. If you hear a bell, be on it. Anywhere below it belongs to the sea again by noon.'],
  [[41.5, 47], 'The Harbour Office', 'My office. The clock is right. The calendar is a matter of opinion.'],
  [[28, 47.5], 'The Drowned Bell', 'Odile Marsh, at the Drowned Bell. She will feed you, whether or not you can eat.'],
  [[15, 47.5], 'Crake\'s Yard', 'Bettany Crake. Boats, and buildings. She will have seen the state of your roof. She can see it from there.'],
  [[101, 47.5], 'The forge, and Remedies', 'Ivo Tamp at the forge, so speak up. Beside him is Dr Pell, who will ask to look at your head.'],
  [[49, 35], 'Heath Row', 'And behind us, Heath Row. Old Sorrel for seeds. Mr Fenwick for everything else. The shutters are people who are not back yet.'],
];
const S = (t, small, beats) => ({ t, small, beats });
export const SC = {
  nails: S('Somebody pulling nails', 'The shop, with the door open', T`
    * She has come in without knocking. There was nothing to knock on. She is looking up at the roof the way that a doctor looks at a foot.
    bettany> I heard nails coming out. I have waited years to hear somebody pull a nail out of this place. Bettany Crake. I have the yard, down at the far end.
    ? Is it safe in here? => bettany> The walls are. My gran did the walls. The roof is held up by habit.
    ? I cannot pay you. => bettany> I know. It is all over town. It was all over town before you had woken up.
    bettany> I will tell you the one thing that I know about shops. What you pick up off the sand is worth a little. What somebody has made is worth the rent.
    bettany> And you have got something to make it with. In the back, under a sheet. I ought to know. I put the sheet on it.`),
  brave: S('A hat, and then a man', 'The shop, after the first rush', T`
    * Somebody has come in. His hat came in slightly before he did. He has not touched anything, and he is wiping his hand.
    fenwick> A salvage shop! How brave. Aurelian Fenwick. Fenwick and Daughters, on Heath Row. You will have seen the lettering.
    ? Can I help you? => fenwick> Oh, I should not think so. I came to see whether it was true.
    ? How are your daughters? => fenwick> Away. All of them. They write.
    fenwick> If you should ever find yourself short, I buy. At half. I call it a kindness, and so should you.
    * He looks at the sawdust on the floor for rather longer than he meant to.
    fenwick> Ah. You have got that going. Well. Good day.`),
  roof: S('About the roof', 'The step, first thing', T`
    * Bettany is on the step with a ladder, a mouthful of nails, and nothing to put the nails through.
    bettany> Six planks, and it will be done by the morning. I have got the slates. I had them off here in the first place.
    ? What do I owe you? => bettany> Six planks. I said. Get your saw to do it. It has had a rest.
    ? Why are you helping me? => bettany> I live opposite it. You have no idea.
    bettany> And have these. The hatchet is for the heath. Take the path up behind the square. The crowbar is for anything that washes in with a lid on. They were in the yard doing nothing, like my brother.`),
  yellow: S('Somebody in a yellow coat', 'The top of the steps', T`
    wren> Are you a robot?
    ? Yes. => wren> I KNEW it.
    ? No. => wren> That is what you would say, though.
    wren> I am Wren. I find things. You find things as well, so I have decided that we are in business.
    wren> You know when there are little bubbles in the sand? DIG THERE. Everybody knows that. You need a spade, though. You can have this one. I have got nine.
    * It is a very good spade. It has HARBOUR OFFICE burned into the handle.`),
  flat: S('A smith, who is listening', 'Outside the forge', T`
    ivo> EH?
    ? I have not said anything yet. => ivo> You will have to speak UP. It is your helmet!
    ? GOOD MORNING! => ivo> There is no need to shout.
    ivo> I heard the saw. That is one of my blades. I would know it anywhere. It used to be a B, and now it is a B flat.
    ivo> People think there is a trick to machines. There is no trick. Find out what it eats, and give it that. It will hold up what it has made, and you take it away. I have been at it for forty years, and that is all of it.
    ivo> Have this pick. Stone, coal, old iron, anything that will not come when it is called. And when you want another machine, come and see me. One at a time! They get jealous.`),
  ground: S('A hundred and four', 'Your own fence', T`
    * There is an old woman leaning on your fence. She gives the impression of having been there first, and then the fence.
    sorrel> All this ground, and nothing on it but weather.
    ? I do not think it is mine yet. => sorrel> It does not mind. I asked.
    ? What would grow here? => sorrel> Anything, if you give it the right water. That is where people go wrong. They think that there is only one sort.
    sorrel> Here. Four beds, four seeds and a can. Half of what I sell wants the pump in the square, and the other half wants the sea. This is samphire, so it wants the sea. Water it once a day, and leave it alone in between.
    sorrel> Most of gardening is waiting. I am a hundred and four. I am extremely good at it.`),
  supper: S('A bowl of something', 'Outside the Drowned Bell', T`
    odile> Sit down, you are making the place look closed. Can you eat, with that on? Never mind. I have a straw.
    ? Thank you. => odile> Do not thank me. It is yesterday's.
    ? What is in it? => odile> The sea. Most of it, by the end of the week.
    odile> Everybody who comes in here tells me what they would like to buy. So I will tell you. They would like their supper. There is a rod behind the door. Take it down to the quay when the tide is in.
    * She holds on to it for a little longer than you need to hold a rod.
    odile> It was my sister's. It has been behind that door for long enough. Go on, before I think of something else.`),
  book: S('The rest of the bill', 'The Harbour Office. It smells of ink and wet rope', T`
    quill> Ah. You have a floor, a roof, a saw and a queue. On the sand, I had you down as "one rescue, may not need any more pages".
    quill> So I had better read you the bill. It is not so much a bill. It is more of a book. We will do one page at a time, and neither of us will look ahead.
    ? How long is it? => quill> I have been Harbourmaster for a good while, and I have not got to the end of it.
    ? Who wrote it? => quill> It was in your pocket. The writing is very like yours. I did not care to bring it up on the sand.
    quill> There is a sum on each page, and there are things to be done. Some of them are odd. I have looked them up, and they are all real.
    quill> When you can turn a page, come and turn it. There is no hurry. There is never any hurry.`),
};

const BOARDS = [68, 69, 70], SAW = [71, 40], sawAt = g => SAW[1] * MW + SAW[0];

// ---- one thing at a time ----
// k: its name. t, d, n, c: as on any list. way: where the arrow points. cast: who is standing where. sc, who, near: what is said, by whom, and how close you have to be first. gives: what they hand you.
const near = (g, f, min = 0) => { let b = null, bd = 1e9; const p = g.player; for (const [i, o] of g.world.objs) { const x = i % MW + 0.5, z = Math.floor(i / MW) + 0.5; if (z > 200 || !f(o, x, z)) continue; const d = Math.hypot(x - p.x, z - p.z); if (d < bd && d >= min) { bd = d; b = [x, z]; } } return b; };
const door = H => { const [x, z] = doorOf(H); return [x + 1.1, z + 0.5]; }, person = id => g => { const f = g.town.list.find(q => q.id === id); return [f.x, f.z]; }, bed = g => near(g, o => OBJ[o.id]?.bed), saw = g => { const o = g.world.objs.get(sawAt(g)); return o?.id === 'saw' ? o : [...g.world.objs.values()].find(o => o.id === 'saw'); };
const queued = o => (o?.q || []).reduce((n, i) => n + (RECIPES[i].out === 'plank' ? RECIPES[i].n : 0), 0);
const rock = o => OBJ[o.id]?.tool === 'pick' && (OBJ[o.id].lv || 1) < 2;
const STEP = [DOOR.x + 2.2, DOOR.z + 2.5];
export const STEPS = [
  { k: 'sand', t: 'Fill your pockets', d: 'Walk over what is lying about and it is yours. Quill will wait.', n: 6, c: g => g.did.picked, way: g => near(g, (o, x, z) => OBJ[o.id]?.pick && z > SHORE), cast: { quill: [72, 69.6] } },
  { k: 'walk', t: 'Go up with Quill', d: 'He is going to show you where everything is. He has been looking forward to it.', n: 1, c: g => g.first9.n.walk, way: person('quill') },
  { k: 'boards', t: 'Get the door open', d: 'Somebody has boarded it up. Point at a board and hold the button down.', n: 3, c: g => BOARDS.length - g.first.left('boards9'), way: g => near(g, o => o.id === 'boards9'), cast: { quill: STEP }, coin: 5 },
  { k: 'clear', t: 'Find the floor', d: 'Hold the button down on anything that is broken, and it comes away. Keep what is in it.', n: 6, c: g => JUNK.length - g.first.left('junk_'), way: g => near(g, o => o.id.startsWith('junk_')) || [DOOR.x + 0.5, DOOR.z - 1], coin: 10 },
  { k: 'nails', t: 'See who that is', d: 'Somebody has come in. She is looking at your ceiling.', n: 1, sc: 'nails', who: 'bettany', near: 2.6, cast: { bettany: [69.5, 47.5] }, from: { bettany: [69.5, 52.5] }, way: person('bettany') },
  { k: 'sheet', t: 'Look under the sheet', d: 'It is in the back room, against the far wall.', n: 1, c: g => 1 - g.first.left('sheet9'), way: () => [SAW[0] + 0.5, SAW[1] + 0.5], cast: { bettany: [69.5, 39.5] } },
  { k: 'mend', t: 'Mend the frame saw', d: 'Click on it when you have the bits. Most of them were on your floor.', n: 1, need: { driftwood: 4, scrapiron: 2, rope: 1 }, c: g => saw(g) ? 1 : 0, way: g => g.first.short() || [SAW[0] + 0.5, SAW[1] + 0.5], cast: { bettany: [69.5, 39.5] }, coin: 10 },
  { k: 'feed', t: 'Give the saw something to eat', d: 'Click on the saw, and then on the planks. It takes two driftwood for each. Ask for three.', n: 3, c: g => (g.did.m_plank || 0) + queued(saw(g)), way: () => [SAW[0] + 0.5, SAW[1] + 0.5], cast: { bettany: [69.5, 39.5] } },
  { k: 'take', t: 'Take what it holds up', d: 'It works by itself. When something is done, a ticket goes up over the machine with a picture of it. Click, and it is yours.', n: 3, c: g => (g.did.m_plank || 0) - (saw(g)?.out || []).reduce((n, s) => n + (s.id === 'plank' ? s.n : 0), 0), way: () => [SAW[0] + 0.5, SAW[1] + 0.5], cast: { bettany: [69.5, 39.5] }, coin: 10 },
  { k: 'make', t: 'Make something to sell', d: 'At the workbench, next to the saw. Two planks and a bit of driftwood will do a bird box. Nobody has asked for a bird box. That has never stopped anybody.', n: 1, c: g => (g.did.m_birdbox || 0) || g.did.goods, way: g => near(g, o => o.id === 'bench'), cast: { bettany: [69.5, 39.5] }, coin: 15 },
  { k: 'shelves', t: 'Put things on your shelves', d: 'Click a shelf with something in your hand. The things that you made, and the best of the things that you found.', n: 3, c: g => g.did.shelved, way: g => near(g, o => OBJ[o.id]?.slots && o.w && o.w.some(w => !w)), coin: 10 },
  { k: 'sign', t: 'Turn the sign on the door', d: 'It says SHUT. It has said SHUT for a very long time.', n: 1, c: g => g.did.opened, way: () => [DOOR.x + 0.5, DOOR.z + 0.4] },
  { k: 'serve', t: 'Serve at the till', d: 'They will come in, look about, and queue. Stand by the till and click on whoever is first.', n: 3, c: g => g.did.served, way: g => near(g, o => o.id === 'till'), coin: 20 },
  { k: 'more', t: 'Ask for a little more', d: 'Hold the button down on a customer, and the price climbs. Watch their face, and let go before it sours.', n: 1, c: g => g.did.haggled, way: g => near(g, o => o.id === 'till'), coin: 20 },
  { k: 'brave', t: 'See who that is', d: 'Somebody with a hat.', n: 1, sc: 'brave', who: 'fenwick', near: 3, cast: { fenwick: [69.5, 47.5] }, from: { fenwick: [69.5, 52.5] }, way: person('fenwick') },
  { k: 'sleep', t: 'Sleep', d: 'When you have had enough of today. The bed is through the back, past the saw, and the shop shuts itself.', n: 1, c: g => g.did.slept, way: bed, coin: 20 },
  { k: 'roof', t: 'See who is on the step', d: 'You can hear a ladder.', n: 1, sc: 'roof', who: 'bettany', near: 2.6, cast: { bettany: STEP }, way: person('bettany'), gives: ['hatchet', 'crowbar'] },
  { k: 'planks', t: 'Six planks for the roof', d: 'The saw will do them, if you keep it fed. Then talk to Bettany, on the step.', n: 1, need: { plank: 6 }, c: g => g.first9.roof ? 1 : 0, way: g => g.first.roof(true).way, cast: { bettany: STEP }, coin: 20 },
  { k: 'yellow', t: 'Go and see who is waving', d: 'At the top of the steps, in a yellow coat.', n: 1, sc: 'yellow', who: 'wren', near: 2.6, cast: { wren: [74.5, 56.5] }, way: person('wren'), gives: ['spade'] },
  { k: 'dig', t: 'Dig where it bubbles', d: 'Down on the sand, while the sea is out. Something is breathing under there.', n: 2, c: g => g.did.dug, way: g => near(g, o => o.id === 'digspot'), coin: 15 },
  { k: 'crate', t: 'Open something with a lid on', d: 'That is what the crowbar is for. Crates wash in overnight.', n: 1, c: g => g.did.crates, way: g => near(g, o => o.id === 'crate'), coin: 15 },
  { k: 'flat', t: 'Go and see the smith', d: 'East along the quay, at the forge. You will hear it. He may not hear you.', n: 1, sc: 'flat', who: 'ivo', near: 2.6, cast: { ivo: door('smith') }, way: person('ivo'), gives: ['pick'] },
  { k: 'stone', t: 'Break some stone', d: 'Try the dry sand or the heath. The path up starts behind the square. Some rocks have coal in them.', n: 2, c: g => g.did.w_pick, way: g => near(g, (o, x, z) => rock(o) && (z < SHORE || g.depthAt(x, z) <= 0)) || near(g, rock), coin: 15 },
  { k: 'sleep2', t: 'Sleep on it', d: 'Keep the shop open for as long as there is anything on the shelves, and then go to bed.', n: 2, c: g => g.did.slept, way: bed, coin: 20 },
  { k: 'ground', t: 'See who is at the fence', d: 'She is not in any hurry.', n: 1, sc: 'ground', who: 'sorrel', near: 2.8, cast: { sorrel: [75.5, 52.5] }, way: person('sorrel'), gives: ['can'], items: { soilbed: 4, s_samphire: 4 } },
  { k: 'plant', t: 'Plant a garden', d: 'Hold a bed. Left-click bare ground by the shop. Hold the seed and click the bed. Samphire likes sea water.', n: 4, c: g => g.did.planted, way: () => [77.5, 48.5], coin: 25 },
  { k: 'supper', t: 'Call at the Drowned Bell', d: 'West along the quay, past the square. There is something hot, and you are expected.', n: 1, sc: 'supper', who: 'odile', near: 2.6, cast: { odile: door('tavern') }, way: person('odile'), gives: ['rod'], items: { chowder: 1 } },
  { k: 'fish', t: 'Catch something', d: 'Cast into water off the pier. A bob is a nibble. Hold at the exclamation mark. Let go before the red. Reel again when it eases.', n: 1, c: g => g.did.fish, way: () => [31.5, 74.5], coin: 25 },
  { k: 'book', t: 'Call at the Harbour Office', d: 'The one with the clock. Quill Ottoway would like a word. He has put it in writing.', n: 1, sc: 'book', who: 'quill', near: 2.6, cast: { quill: door('office') }, way: person('quill'), coin: 40 },
];
for (const s of STEPS) if (s.sc) s.c = g => g.first9.said[s.k] ? 1 : 0;
export const ALLTOOLS = Object.keys(TOOLS), at = k => STEPS.findIndex(s => s.k === k);
// What Bettany and Quill have to say while you get on with it.
const ASIDE = {
  walk: ['quill', 'That will do. It is this way. Mind the fourth step. It is the one that is not there.'], boards: ['quill', 'The key will not help you yet. Somebody has nailed it up, from the outside, and signed the board.'], clear: ['quill', 'There. It is yours, to the extent that anything is. I shall be in my office, being no trouble.'],
  mend: ['bettany', 'A frame saw. The sea brings the wood in, and that turns it into planks. When it goes. Four driftwood, two bits of rusted iron and a rope should do it.'], feed: ['bettany', 'Listen to that. Now give it something to eat.'], take: ['bettany', 'Look at it go. It does not need you now. When it has got something for you, it will hold it up.'], make: ['bettany', 'Planks. You would not believe what people will pay for a plank, once it has stopped being one.'],
  shelves: ['bettany', 'Now that is a shop. I will be back about the roof.'], sleep: [null, 'It is getting late. The bed is through the back.'],
};
export class Opening {
  constructor(g) { this.g = g; this.lines = []; this.line = null; this.tour = null; this.wait = 0; this.pace9 = 1; }
  get on() { const f = this.g.first9; return !!f && !f.done; }
  get step() { return this.on ? STEPS[this.g.first9.i] : null; }
  left(id) { let n = 0; for (const o of this.g.world.objs.values()) if (o.id.startsWith(id)) n++; return n; }
  // Not everything is lent out on the first morning.
  begin() {
    const g = this.g, W = g.world; g.first9 = { i: 0, got: { net: 1, tank: 1 }, said: {}, n: {} }; for (const o of W.objs.values()) if (o.w) o.w = o.w.map(() => null); for (const [id, x, z] of JUNK) if (!W.obj(x, z)) W.setObj(x, z, { id }); for (const x of BOARDS) W.setObj(x, DOOR.z + 1, { id: 'boards9' }); W.setObj(...SAW, { id: 'sheet9' }); this.enter();
  }
  // Clears it all away, for anybody who has done this before.
  skip() {
    const g = this.g, W = g.world; if (!this.on) return; if (g.wake.on) g.wake.end(); for (const [i, o] of [...W.objs]) if (OBJ[o.id]?.junk9 || o.id === 'oldsaw') W.setObj(i % MW, Math.floor(i / MW), null); if (!saw(g)) { if (W.obj(...SAW)) g.give('saw', 1, 0, 'quiet'); else W.setObj(...SAW, { id: 'saw' }); } g.did.b_saw ||= 1; g.did.key = 1; if (!g.did.planted && !g.first9.said.ground) { g.first9.gifts = { ...STEPS[at('ground')].items }; this.deliver('quiet'); } g.fresh(); this.finish(true);
  }
  finish(quiet) {
    const g = this.g, F = g.first9; F.done = g.day; F.roof ||= g.day; for (const t of ALLTOOLS) F.got[t] = 1; this.lines = []; this.line = null; this.tour = null; g.look24 = null; for (const q of g.town.list) q.led = 0; while (GOALS[g.goal] && (GOALS[g.goal].c(g) || 0) >= GOALS[g.goal].n) g.goal++; g.ui?.dirty(); if (!quiet) { g.ui?.banner('Slackwater', 'and you live here, now', 4.4); g.sound('place_found'); } g.ui?.saveSoon?.();
  }
  enter() { const s = this.step, a = s && ASIDE[s.k]; this.wait = 0.7; if (a) this.say(...a); if (s?.k === 'planks') this.crate(); if (s?.k === 'crate' || s?.k === 'dig') this.crate(); }
  // There has to be one to open.
  crate() { const g = this.g, W = g.world; for (const [id, L] of [['crate', [[78, 63], [66, 64], [80, 66]]], ['digspot', [[70, 66], [77, 65], [68, 68], [74, 67]]]]) { let n = 0; for (const [i, o] of W.objs) if (o.id === id && Math.hypot(i % MW - 72, Math.floor(i / MW) - 66) < 16) n++; for (const [x, z] of L) if (n < (id === 'crate' ? 1 : 3) && !W.obj(x, z) && !W.wall(x, z) && !W.solidAt(x, z)) { W.setObj(x, z, { id, tide: 1 }); n++; } } }
  say(who, text) { this.lines.push({ who, text, T: 2 + text.length * 0.052 }); }
  hush() { this.lines = []; this.line = null; }
  // How fast the clock goes while you are being shown things: gently, until there is something to be late for.
  rate() { if (!this.on) return 1; const i = this.g.first9.i; return i <= at('sign') ? 0.22 : i <= at('brave') ? 0.6 : i < at('sleep2') ? 0.8 : 1; }
  // ---- a person who has something to do besides walk about ----
  put(id, x, z, from) { const q = this.g.town.list.find(f => f.id === id); if (!q) return true; q.led = 1; const d = Math.hypot(q.x - x, q.z - z); if (q.inn || d > 34) { const [a, b] = from || [x, z]; q.inn = false; q.x = a; q.z = b; q.path = null; q.home = false; } if (Math.hypot(q.x - x, q.z - z) < 0.35) { q.path = null; q.gos = 0.3; const p = this.g.player, l = Math.hypot(p.x - q.x, p.z - q.z); if (l < 9) q.face = Math.atan2(p.x - q.x, p.z - q.z); else q.face ??= 0; return true; } if (!q.path || q.to9 !== x + ',' + z) { q.to9 = x + ',' + z; q.gos = 0; q.home = false; if (!this.g.town.go(q, Math.floor(x), Math.floor(z))) { q.x = x; q.z = z; q.path = null; } else { const L = q.path[q.path.length - 1]; if (L) { L[0] = x; L[1] = z; } } } return false; }
  update(dt) {
    const g = this.g, s = this.step; if (g.first9?.gifts) this.deliver(); if (!s || g.wake.on) return; const p = g.player; if ((this.line && (this.line.t += dt) > this.line.T && !this.tour) || !this.line) this.line = this.lines.length ? { ...this.lines.shift(), t: 0 } : null;
    for (const q of g.town.list) if (q.led && !s.cast?.[q.id] && !(s.k === 'walk' && q.id === 'quill')) { q.led = 0; q.gos = 0; q.path = null; q.t = 0.5; } if (s.cast) for (const id in s.cast) this.put(id, ...s.cast[id], s.from?.[id]); if (s.k === 'walk') this.walk(dt); if (this.wait > 0) this.wait -= dt;
    if (s.sc && !g.first9.said[s.k] && this.wait <= 0 && !this.line && !g.ui?.isOpen()) { const q = g.town.list.find(f => f.id === s.who); if (q && !q.inn && Math.hypot(q.x - p.x, q.z - p.z) < s.near && !p.fish && !g.shop.hag) this.play(s); }
  }
  walk(dt) {
    const g = this.g, p = g.player, q = g.town.list.find(f => f.id === 'quill'), N = this.st9 ||= { a: 0 }; const by = Math.hypot(q.x - p.x, q.z - p.z); if (this.tour) return; if (N.a === 0) { if (by > 8 && q.path) { q.gos = 0.2; return; } if (this.put('quill', 73.5, 56.2) && by < 3.6 && !this.line && !this.lines.length) this.look(); } else if (N.a === 1) { if (by > 8 && q.path) { q.gos = 0.2; return; } if (this.put('quill', ...STEP) && by < 4.5) { N.a = 2; this.say('quill', 'And this one is yours.'); this.say('quill', 'I did say "mostly".'); } } else if (!this.line && !this.lines.length) g.first9.n.walk = 1;
  }
  look(i = 0) { const L = LOOKS[i], g = this.g; if (!L) { this.tour = null; this.line = null; g.look24 = null; this.st9.a = 1; return; } this.tour = { i, t: 0, name: L[1] }; g.look24 = L[0] ? Object.assign([...L[0]], { k: 2.4 }) : null; this.line = { who: 'quill', text: L[2], t: 0, T: 2.2 + L[2].length * 0.05, name: L[1] }; }
  // While you are being shown something you stand still, and can say "yes, yes".
  hold(dt, I) { const t = this.tour; if (!t || !this.on) return false; const p = this.g.player; p.vx = p.vz = 0; p.goto = null; t.t += dt; if ((t.t > 0.35 && (I.lp || I.usep || I.dash)) || t.t > (this.line?.T ?? 0)) this.look(t.i + 1); return true; }
  play(s) { const g = this.g, end = () => { g.first9.said[s.k] = g.day; g.met[s.who] = 1; g.hearts2(s.who, 6); for (const t of s.gives || []) this.lend(t); if (s.items) { const held = g.first9.gifts ||= {}; for (const [id, n] of Object.entries(s.items)) held[id] = (held[id] || 0) + n; this.deliver(); } g.ui?.dirty(); g.ui?.saveSoon?.(); }; if (g.ui) g.ui.scene({ w: s.who, who: s.who, c: SC[s.sc], beats: SC[s.sc].beats, small: SC[s.sc].small, done: end }); else end(); }
  deliver(from = 'craft') {
    const g = this.g, held = g.first9.gifts; for (const id in held) if (room(g.inv, id) >= held[id]) { const n = held[id]; delete held[id]; g.give(id, n, 0, from); }
    if (!Object.keys(held).length) delete g.first9.gifts;
  }
  lend(t) { const g = this.g; if (g.first9.got[t]) return; g.first9.got[t] = 1; g.sound('first'); g.ui?.lent?.(t); }
  // Someone you are in the middle of something with. True if that was the end of it.
  talk(who) {
    const s = this.step, g = this.g; if (!s || who !== s.who && !(s.k === 'planks' && who === 'bettany') && !s.cast?.[who]) return false; if (s.sc && who === s.who && !g.first9.said[s.k]) { this.play(s); return true; }
    if (s.k === 'planks') { this.hush(); if (!spend(g.reach(), s.need)) { this.say('bettany', `Six. You have ${['none', 'one', 'two', 'three', 'four', 'five'][Math.min(5, count(g.reach(), 'plank'))]}. I will be here.`); return true; } g.first9.roof = g.day + 1; g.sound('build'); g.punch = 0.6; this.say('bettany', 'That will do it. You will hear some banging tonight. It will be me.'); return true; }
    const L = { quill: ['Whenever you are ready. The sea is, I am afraid, less patient than I am.'], bettany: ['Do not mind me. I am looking at your ceiling.', 'Go on. It will not bite. Well, it is a saw.'] }[who]; if (!L) return false; this.hush(); this.say(who, L[Math.floor(Math.random() * L.length)]); return true;
  }
  roof(locate = false) {
    const g = this.g, bags = g.reach(), n = count(bags, 'plank'), o = saw(g), ready = count([o?.out || []], 'plank'), cutting = queued(o), left = 6 - n - ready - cutting, logs = Math.floor(count(bags, 'timber') / 2), wood = Math.max(0, left - 2 * logs) * 2 - count(bags, 'driftwood'), atSaw = [SAW[0] + 0.5, SAW[1] + 0.5];
    if (n >= 6) return { way: STEP, d: 'Six planks. Bettany is on the front step.' };
    const have = [n + ' of 6 in hand', ready && ready + ' ready', cutting && cutting + ' on the saw'].filter(Boolean).join(', ');
    if (left <= 0) return { way: atSaw, d: have + '. ' + (ready ? 'Collect the planks at the saw.' : 'The saw has enough wood.') };
    if (wood > 0) return { way: locate && (near(g, o => o.id === 'p_driftwood') || atSaw), d: have + '. For the rest, ' + wood + ' more driftwood. Two timber make two planks, too.' };
    return { way: atSaw, d: have + '. Enough wood for the roof. ' + (logs ? 'Two timber make two planks.' : 'Two driftwood make one plank.') };
  }
  sawText() {
    const s = this.step, g = this.g; if (s?.k === 'planks') return this.roof().d;
    if (s?.k === 'take') return saw(g)?.out?.length ? 'The planks are under Finished.' : 'The saw runs while the page is shut.';
    if (s?.k === 'feed') { const n = STEPS[at('feed')].c(g); return n < 3 ? `First job. Planks, ${n} of 3 ordered. Click a plank below.` : 'Enough ordered. The saw runs with the page shut.'; }
  }
  directions(s, clock) {
    const g = this.g;
    if (s.k === 'fish' && g.depthAt(31.5, 78) <= 0.07) {
      const level = g.world.bedSmooth(31.5, 78) + 0.07; for (let h = Math.ceil(g.hour * 6); h < 156; h++) if (g.tideNow(h / 6) > level) return `Sand under the pier. Try the far end at about ${clock(h / 6)}. Time for a little trade.`;
    }
    if (s.k === 'plant' && (g.first9.gifts?.soilbed || g.first9.gifts?.s_samphire)) return 'Sorrel is keeping the rest safe. Make room in your pack. The beds and seed will go straight in.';
    if (s.k === 'planks') return this.roof().d;
    if (s.k === 'mend') { const bags = g.reach(), need = Object.entries(s.need).map(([id, n]) => [id, n - count(bags, id)]).filter(([, n]) => n > 0); return need.length ? 'Still short of ' + need.map(([id, n]) => n + ' ' + ITEMS[id].name.toLowerCase()).join(', ') + '. Look through the wreckage.' : 'All the bits are here. Click the saw to mend it.'; }
    return s.d;
  }
  // The nearest of whatever is still missing.
  short() { const g = this.g, s = this.step; for (const k in s?.need || {}) if (count(g.reach(), k) < s.need[k]) { const D = g.drops.find(d => d.id === k); return D ? [D.x, D.z] : near(g, o => o.id === 'p_' + k || (OBJ[o.id]?.junk9 && (OBJ[o.id].drops || []).some(d => d[0] === k))); } return null; }
  mend() {
    const g = this.g, s = STEPS[at('mend')]; if (this.step?.k !== 'mend' || !spend(g.reach(), s.need)) { const L = Object.entries(s.need).filter(([k, n]) => count(g.reach(), k) < n).map(([k, n]) => `${n - count(g.reach(), k)} more ${ITEMS[k].name.toLowerCase()}`); g.hint(L.length ? `It wants ${L.join(', ').replace(/, ([^,]*)$/, ' and $1')}.` : 'It can wait a moment.', 'mend9'); g.sound('deny'); return false; }
    const [x, z] = SAW; g.world.setObj(x, z, { id: 'saw' }); g.did.b_saw = 1; g.fresh(); g.punch = 1; g.sound('build', x, z); g.sound('anvil', x, z, 0.7); g.view?.shake(x, z, g.time); g.fx.ring(x + 0.5, z + 0.5, 0xffe27a, 2, 0.6); g.fx.sparks(x + 0.5, 0.8, z + 0.5, 0xffe0a0, 26, 1); g.fx.chips(x + 0.5, 0.7, z + 0.5, 0xf0d0a0, 22, 0, 0.2, 1); g.fx.dust(x + 0.5, z + 0.6, 0xd8c8b0, 10); g.ui?.banner('The frame saw', 'it goes', 3); g.xp('maker', 10); g.ui?.dirty(); return true;
  }
  dawn(note) { const g = this.g, F = g.first9; if (!F || !F.roof || F.roofed || g.day < F.roof) return; F.roofed = 1; if (F.done) return; note('There is a roof on the shop. You lie there for a minute, not being rained on.', 'plank'); }
}
// ---- what it changes about the rules ----
export function extendOpening(Game, Shop) {
  const G = Game.prototype, was = { breakNode: G.breakNode, tooHard: G.tooHard, hitNode: G.hitNode, fill: G.fill };
  Object.assign(G, {
    // One thing at a time, and then the long list.
    onward9() { const F = this.first, s = F.step; if (!s) return false; if ((s.c(this) || 0) < s.n) return true; if (s.coin) this.earn(s.coin, 'goal'); this.ui?.goalDone(s); this.sound('goal'); this.first9.i++; if (F.step) F.enter(); else F.finish(); this.ui?.saveSoon?.(); return true; },
    tooHard(o) { const t = this.toolFor(o); return t && this.lacks(t) ? TOOLS[t].name.toLowerCase() : was.tooHard.call(this, o); },
    hitNode(x, z, o, dx, dz) { const t = this.toolFor(o); if (t && this.lacks(t)) { this.view?.shake(x, z, this.time); this.sound('deny', x, z, 0.5); this.hint(`That wants a ${TOOLS[t].name.toLowerCase()}. You have not got one yet.`, 'lack' + t); return false; } return was.hitNode.call(this, x, z, o, dx, dz); },
    fill(kind) { if (this.lacks('can')) { this.hint('You have nothing to carry it in.', 'lackcan'); return false; } return was.fill.call(this, kind); },
    ruin() { const F = this.first9; return !!F && !F.done && !(F.roof && this.day >= F.roof); },
    lacks(t) { return !!this.first?.on && !this.first9.got[t]; },
    goalNow() { return this.first?.step || GOALS[this.goal]; },
    // Things that turn up in the books and on the bench once there is a use for them. Without an opening behind you, everything is out already.
    lets(k) { const F = this.first9; if (!F) return true; const j = LET[k]; if (!F.done) return !!OPEN[k]?.(this); return !j || this.stage > 0 && !j[1] || this.goal >= GOALS.findIndex(q => q.t === j[0]) || !!(this.did[j[2]]); },
    breakNode(x, z, o) { const t = OBJ[o.id].tool, r = was.breakNode.call(this, x, z, o); if (t && t !== 'hand') this.count('w_' + t); if (o.id === 'sheet9') { this.world.setObj(x, z, { id: 'oldsaw' }); this.punch = 0.7; this.sound('place_found', x, z, 0.6); this.fx.dust(x + 0.5, z + 0.5, 0xe8dcc8, 22, 0.4, 1.4); } else if (OBJ[o.id].junk9) { this.fx.dust(x + 0.5, z + 0.5, 0xd8c8b0, 14, 0.2, 1); this.sound('crack', x, z, 0.6); this.punch = 0.35; } return r; },
  });
}
const LET = { own: ['Make something of your own', 0, 'wares'], box: ['Put something in a box', 0, 'occasions'], jobs: ['Put a job in the book', 1, 'jobs'], tinker: ['Take something apart', 1, 'tinkered'] };
const OPEN = { works: g => g.did.b_saw, map: g => g.first9.i >= at('boards'), chart: g => g.sp > 0 || Object.keys(g.skills).length, journal: () => true, pack: () => true };
export const EARLY = new Set(['rope', 'candle', 'birdbox', 'barreltop', 'shelf', 'chest', 'soilbed']);
