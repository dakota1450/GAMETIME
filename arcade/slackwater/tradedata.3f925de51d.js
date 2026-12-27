// The man with the emporium, the second shop, and the big jobs.
import { T } from 'slackwater/tales.js';
export const PURL = { name: 'Lucian Purl', job: 'Everything, Naturally', L: { skin: 0xe0b490, hair: 'h_short', hc: 0x2a1e28, coat: 0x2a8a84, scarf: 0xf4f0e4, size: 1.12, beard: 'h_tache', over: 'w_belt', oc: 0xc8503c } };
export const RIVAL = 'h2', RUN = 3; // the net loft; and how many days a round of it takes
// What he does of a morning. foot: people who never get as far as you. cut: how far under you he goes on the week's goods. his: what it does for his till.
export const MOVES = {
  loss: { t: 'He is selling {tag} for less than it costs him.', cut: 0.1, his: 1.1 }, balloon: { t: 'There is a balloon with everything. Even with the balloons.', foot: -0.2, his: 1.08 }, copy: { t: 'His window is your window. He has even painted on the crack.', win: 1, his: 1.06 }, band: { t: 'He has hired half of the band. It is the loud half.', foot: -0.14, his: 1.1 },
  tea: { t: 'Free tea, while you wait. Nobody is waiting for anything.', foot: -0.12, his: 1.05 }, leaflet: { t: 'A leaflet under every door. It has a drawing of your helmet on it, and the word "WHY?"', foot: -0.18, his: 1.04 }, smile: { t: 'He is standing in his doorway, smiling. That is all. It is very effective.', his: 1.14 },
};
// What you can do about it. Once each in a round.
export const REPLIES = {
  shout: { n: 'Stand outside and shout', d: 'Your own two lungs, or whatever is in there. More people stop.', foot: 0.2 }, bills: { n: 'Handbills', d: 'One in every pocket by breakfast. A great many more people.', foot: 0.42, coin: 60 },
  fair: { n: 'A fair', d: 'A sale, but honest. They buy more, and argue less about it.', more: 0.25, will: 1.08, coin: 40 }, side: { n: 'Put the two side by side', d: 'Yours, and his. Anything of yours that is Fine or better goes for a good deal more.', fine: 0.3 },
  late: { n: 'Leave the lamp lit', d: 'Twice the evening trade. He goes home at six. He has it in writing.', eve: 1 }, wren: { n: 'Mention it to Wren', d: 'Whatever he had planned for today does not happen. Nobody can say how.', cancel: 1, who: 'wren' }, odile: { n: 'Mention it to Odile', d: 'She says something, across the bar, about where the pies come from. A quarter off his takings.', his: 0.75, who: 'odile' },
};
export const WEEKS = [{ tag: 'food', n: 'food' }, { tag: 'light', n: 'lamps' }, { tag: 'cloth', n: 'clothes' }, { tag: 'tool', n: 'tools' }, { tag: 'drink', n: 'drink' }, { tag: 'toy', n: 'toys' }];
export const SCENES = {
  open: { t: 'Everything, Naturally', beats: T`
    * There is a new sign on the net loft. It is very clean. There is a man underneath it who is also very clean.
    purl> You must be the competition! Purl. Lucian Purl. We have two hundred and eleven shops, and they are all this one.
    * He shakes your glove. He looks at his hand afterwards, and wipes it, and goes on smiling.
    purl> We sell everything. We sell it for a little bit less. We do it until there is nobody else, and then we sell it for a little bit more. I always think it is nicer to say so.
    ? This is a small town. => purl> They are all small towns. That is rather the point of them.
    ? What is in the boxes? => purl> Do you know, I have never been told.
    purl> Three days at a time, I count the tills. Yours and mine. They like me to send the figures up the line. Do not take it personally! Nobody at our end does.` },
  win0: { t: 'One to you', beats: T`
    * The figures are chalked on his window. He has done yours in a nicer hand than his own.
    purl> Well! How refreshing. I have had to look up what one does. There is a form.
    ? Better luck next time. => purl> Oh, it is never luck. It is mostly balloons.
    ? Where are the balloons made? => purl> Another town. It was a shop, once. It made kites, I believe.` },
  win1: { t: 'Two to you', beats: T`
    * He is sitting on a box on his own front step. The box says EVERYTHING on it. It is empty.
    purl> She said "good morning, Mr Purl". The one who keeps the tavern. I have been to two hundred and ten towns, and I had to go and stand behind the counter.
    purl> I had a shop. Before. It was buttons. One wall, floor to ceiling, and I knew where every single one of them was. Then a very clean man moved in across the road.
    ? What did you do? => purl> I took the job. It comes with a coat.
    ? I need buttons, sometimes. => purl> Do you? ...What sort of buttons?` },
  win2: { t: 'Closed, naturally', beats: T`
    * The sign is on the ground. He is trying to fold up a balloon.
    purl> They have written. They would like to know what is wrong with the town, and I have written back that there is nothing wrong with it. That was the wrong answer. I am to go home. I do not actually have one. It is a room over number sixty.
    purl> The loft is paid up until the end of the century. I wondered if you might want it. You would need somebody behind the counter. I can start at once. I have brought my own smile, but I would rather not have to use it.
    ? You would work for me? => purl> I would like to work for somebody who knows where things ARE.
    ? How much? => purl> For the lease, six thousand. For me, a wall. Just the one. For buttons.` },
  lose: { t: 'One to him', beats: T`
    purl> There we are. Nothing in it, really. A matter of a few balloons.
    purl> I will give you some advice, as it is my day for it. I can only do ordinary. They will not let me stock anything that is actually GOOD. It upsets the other shops.
    ? Why are you telling me that? => purl> Do you know, I have no idea. I think it is the air.
    ? Thank you. => purl> Do not say that to me. Nobody is supposed to say that to me.` },
};
// ---- the second shop ----
export const BRANCH = {
  cost: 6000, slots: [6, 10, 15, 21],
  ups: { room: { n: 'More wall', d: ['Ten shelves instead of six.', 'Fifteen shelves. He has asked for a ladder.', 'Twenty-one shelves. He has asked for a ladder with wheels.'], cost: [{ coin: 1800, plank: 16 }, { coin: 5200, plank: 24, glass: 8 }, { coin: 14000, plank: 40, brass: 8 }] }, name: { n: 'A better name', d: ['A sign that people can read from the road.', 'Gas in the window, all night.', 'A stained-glass fascia, with you on it. The helmet took eleven panes.'], cost: [{ coin: 1500, plank: 6, ink: 2 }, { coin: 4600, brass: 6, glass: 8 }, { coin: 12000, glass: 20, riftglass: 3 }] }, till: { n: 'A bigger till', d: ['He writes everything down. Things go for nearer to what they are worth.', 'He has begun to recommend things.', 'People come in just to be recommended to.'], cost: [{ coin: 2000, brass: 5 }, { coin: 6000, clockwork: 3, brass: 5 }, { coin: 16000, clockwork: 6, riftglass: 2 }] } },
  spec: { food: 'Food', drink: 'Drink', cloth: 'Clothes', light: 'Lamps', toy: 'Toys', remedy: 'Remedies', curio: 'Curiosities', luxury: 'Fine things' },
  said: ['A lady asked if we were open. I said, "Naturally." She laughed. I had not known that it was funny.', 'I have moved the soap. I have moved it back. It was right the first time.', 'Somebody returned a thing. They had only wanted to come in again.', 'It rained, and eleven of them stood in here not buying anything. I found that I did not mind.', 'A small person paid in shells. I have entered it under "sundries".', 'I sold the last of something, and I was SAD about it. Is that usual?', 'I now have forty-one kinds of button.', 'Sister Marl came in for matches. She stayed an hour. We did not say very much. It was a very good hour.', 'I was asked for something that we do not stock, and I told them to try you. I believe that is called being a neighbour.', 'Trade was slow. I dusted the ladder.'],
  none: 'There is nothing on the shelves. I have been selling them the view. It is going quite well.',
};
export function trading({ I, P, R }) { I('balloon', 'A balloon', 6, 'toy', 'It says EVERYTHING on it. It has started to go down.'); P('outbox', 'Cart box', 60, 'Goes on the cart to the other shop every morning, with whatever is in it. Holds 12 kinds of thing.', { store: 12 }); R('bench', 'outbox', { plank: 6, rope: 2 }); }
// ---- the big jobs ----
// parts can be brought a few at a time. show: what it leaves behind it in the town: [mesh, x, y, z, turn, size, light].
const row = (m, z, xs, o = [0, 1]) => xs.map(x => [m, x, 0, z, ...o]);
export const JOBS = [
  { id: 'school', stage: 1, who: 'wren', t: 'The school treat', line: 'It is all of the children, and there are eleven, and three of them are me. We need boats and something to put on bread and something to put it on.', parts: { toyboat: 2, jam: 4, biscuit: 6 }, st: { foot: 0.04 }, gain: 'The boats are kept on the quay. More people walk that way now.', show: row('fboats', 57.4, [39.5, 41]) },
  { id: 'hat', stage: 1, who: 'quill', t: 'A hat for the Founder', line: 'The Founder has been out in all weathers for two hundred years. There has been a motion. It has been carried. He is to have a hat and a scarf.', parts: { sailcloth: 3, scarfred: 1, ink: 2 }, st: { haggle: 0.03 }, gain: 'He looks a good deal more reasonable, and so do people who have just walked past him.', show: [['founderhat', 40.5, 0, 51.5]] },
  { id: 'row', stage: 1, who: 'bettany', t: 'Lights for Heath Row', line: 'There is not one lamp up there. They have been finding their own front doors by smell. Three good lamps and something to hang them on.', parts: { stormlamp: 3, rope: 6, iron: 3 }, st: { speed: 0.03, foot: 0.03 }, gain: 'Heath Row is lit after dark. You get about faster, and so do they.', show: [18.5, 33.5, 45.4, 59.5, 94, 104.5].map(x => ['fpole9', x, 0, 38.4, 0, 1, 1]) },
  { id: 'quay', stage: 1, who: 'sorrel', t: 'Flowers on the quay', line: 'It is all stone and rope down there, dear. It wants something that will answer back.', parts: { daisy: 6, soilbed: 4, honey: 2 }, st: { enter: 0.04, bees: 0.1 }, gain: 'Tubs, all along the front. People arrive at your door in a better temper.', show: row('ftulips', 57.45, [37.5, 48.5, 60.5, 66.5, 72.5, 78.5]) },
  { id: 'coats', stage: 2, who: 'pell', t: 'Winter coats', line: 'I am tired of listening to chests. I should like to try stopping it at the wrists and the neck. Six people. I have their measurements. They do not know.', parts: { gansey: 3, scarfred: 3, mittens: 1 }, st: { patience: 0.08, air: 0.05 }, gain: 'Nobody in the queue is shivering. They will stand in it a good deal longer.' },
  { id: 'train', stage: 2, who: 'odile', t: 'Dinner for the night train', line: 'It stops here for forty minutes, and there are sixty of them. I can do the plates. I cannot do what goes on the plates.', parts: { pie: 3, chowder: 5, grog: 5, bread: 4 }, st: { foot: 0.07 }, gain: 'They told the next train. It stops for an hour now.' },
  { id: 'wedding', stage: 2, who: 'odile', t: 'A wedding, at last', line: 'Two of my regulars. They have been engaged since before the flood. They said that they were waiting for the right cake.', parts: { honeycake: 2, rosewater: 1, necklace: 1, candle: 8 }, st: { more: 0.05, patience: 0.05 }, gain: 'The bunting never came down. Everybody who comes in buys a little something extra, for luck.', show: [['fpole0', 47.2, 0, 56.6, 0, 1], ['fpole0', 43.4, 0, 56.6, 0, 1]] },
  { id: 'lifeboat', stage: 2, who: 'marl', t: 'The lifeboat', line: 'There are always some that the Light does not reach. I would like there to be a boat, and I would like it to be painted a colour that a person can see.', parts: { plank: 26, brass: 5, sailcloth: 5, rope: 10 }, st: { air: 0.08 }, flag: 'lifeboat', gain: 'If you go down out there, they come for you, and they bring back your bag as well. You lose nothing.', show: [['raceboat', 28.4, 0.06, 57.3, 1.35, 3.4]] },
  { id: 'choir', stage: 2, who: 'marl', t: 'Something for the choir to stand on', line: 'It is a choir of nine. We have been singing in the dark, from memory, standing on fish boxes. There are gaps in the memory. There are gaps in the boxes.', parts: { candle: 10, plank: 10, hymnal: 1, honey: 4 }, st: { lamp: 0.2, rush: 0.004 }, gain: 'They practise on a Thursday. You find that you ring things up in time to it.' },
  { id: 'museum', stage: 2, who: 'pell', t: 'A whale, in pieces', line: 'The museum up the line has the front of a whale. They would very much like the rest. I said that I knew somebody with a crowbar.', parts: { bone: 14, rope: 6, iron: 4 }, st: { rare: 0.03, pry: 0.1 }, gain: 'They sent a book about bones. You know a great deal better where to look.' },
  { id: 'orchestra', stage: 3, who: 'ivo', t: 'An orchestra that does not eat', line: 'Twelve players! Brass, all of them! I mean that they are MADE of brass. They will play on Sundays, and they will never once ask what is for lunch.', parts: { musicbox: 1, brass: 10, clockwork: 4 }, st: { foot: 0.08, mach: 0.04 }, gain: 'They play on the quay at noon. People come, and your machines keep time.', show: [['bandstand', 65.4, 0, 57.1, 0, 0.62]] },
  { id: 'lens', stage: 3, who: 'marl', t: 'A better lens', line: 'It reaches the Parish now. I would like it to reach a little bit further. I think that there is somebody just past the end of it.', parts: { riftglass: 5, glass: 12, brass: 6 }, st: { fineFind: 0.04, lamp: 0.3 }, gain: 'The beam goes all the way down. Things down there have stopped hiding, or have started waving.' },
  { id: 'observatory', stage: 3, who: 'quill', t: 'The harbour observatory', line: 'I should like to see what it is that pulls it out every day. I have written a list of questions, and I should like to put them to the moon directly.', parts: { goodsextant: 1, compass: 2, glass: 10, iron: 6 }, st: { price: 0.02 }, slack: 0.2, gain: 'It turns out that the moon can be reasoned with. Low water lasts longer still.' },
  { id: 'queen', stage: 4, who: 'fenwick', t: 'By appointment', line: 'A Personage is coming through on the train. I told them that this was the finest shop on the coast. I ought to say that I told them it was yours. I hardly know what came over me.', parts: { automaton: 1, clock: 2, quilt: 1, hamper: 2 }, st: { price: 0.05, stand: 0.15 }, gain: 'There is a crest over the door. It is mostly crab. Everything that you sell is worth more.' },
  { id: 'fleet', stage: 4, who: 'bettany', t: 'Eleven boats', line: 'I have been working it out. There were eleven. I would like there to be eleven. I do not want them to go anywhere. I just want to be able to count them.', parts: { plank: 60, sailcloth: 16, rope: 24, oil: 8 }, st: { wrack: 0.16, fish: 0.2 }, gain: 'They go out together and they all come back. Every tide leaves more on the sand for you.', show: [[26, 62.5], [22, 65], [18, 61.8], [68, 62.4], [73, 65], [78, 61.6], [95, 62.6]].map(([x, z], i) => ['fleetboat', x, 0, z, i * 1.7, 3.2]) },
];
export const JOB = Object.fromEntries(JOBS.map(j => [j.id, j]));
