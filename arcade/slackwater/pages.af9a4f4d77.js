// The bill, which is more of a book. Sixteen pages: a sum on each, some things to be done, and something about whoever it was that wrote it.
// sum: coin. to: how far along the town is once the page is turned; a whole number is a big day. need: how many of `do` have to be done first. Any more than that and Quill knocks a bit off.
import { T } from 'slackwater/tales.js';
const did = (t, n, k) => ({ t, n, c: g => g.did[k] || 0 }), all = (t, n, c) => ({ t, n, c, from0: 1 }), some = (t, n, c) => ({ t, n, c });
const big = (id, n) => all(`Raise ${n}`, 1, g => g.gw?.[id]?.on || g.gw?.[id]?.f ? 1 : 0), town = (id, t) => all(t, 1, g => g.built[id] ? 1 : 0), jobs = g => Object.keys(g.trade?.jobs || {}).length;
export const OFF = 0.05;
// days: how long it ought to take somebody who is getting on with it. After that the salt gets at the ink, and every morning there is a bit less of the sum to read. Nobody is ever stuck.
export const FADE = 0.04, FADED = 0.6; export const faded = (p, d) => Math.max(0, Math.min(FADED, (d - Math.ceil(p.days * 1.2)) * FADE));
export const PAGES = [
  { to: 0.25, sum: 800, days: 3, title: 'One rescue', need: 2, who: 'quill', text: 'That is the rescue paid for. I will not say it was cheap. You were very heavy.',
    do: [did('Serve twelve people', 12, 'served'), did('Get a little more out of six of them', 6, 'haggled'), did('Dig eight things up', 8, 'dug'), did('Make four things to sell', 4, 'goods')],
    sc: T`
      * He stamps the page, blows on it, and turns it over. The next one is already written.
      quill> "One bed." Well. That is fair. You have been sleeping in it.
      ? Is it all in my writing? => quill> Every page. The sevens have little hats on. I have watched you do a seven.
      ? Can I see the last page? => quill> You may not. I have not looked either. I have a paperweight on it.` },
  { to: 0.5, sum: 2200, days: 4, title: 'One bed', need: 2, who: 'quill', text: 'The bed is paid for. You may stop sleeping so politely in it.',
    do: [all('Light the first lamp over your door', 1, g => g.lampsHad), did('Fill an order from the notice board', 1, 'orders'), all('Have two machines going', 2, g => g.machines()), did('Plant six things', 6, 'planted'), did('Catch three fish', 3, 'fish')],
    sc: T`
      quill> I asked Odile who had that room before you. She thought about it for so long that she burned a pie.
      quill> She says it was always let. She says she used to send up a tray. She cannot think who to.
      * He writes "tray" in the margin, and puts a small question mark after it, and then a larger one.` },
  { to: 0.75, sum: 5500, days: 5, title: 'One pair of boots, dried', need: 2, who: 'quill', text: 'Boots, one pair, dried. I had wondered when we would get to the boots.',
    do: [did('Have a tool improved', 1, 'tooled'), did('Bring in ten crops', 10, 'harvest'), all('Go under, and come back up', 1, g => g.did.dived), did('Sell something of your own invention', 1, 'waresold'), did('Fill two orders', 2, 'orders')],
    sc: T`
      * He puts them on the desk. They are bone dry. There is sand in the left one.
      quill> They were on the step of your shop when I unlocked it for you. Side by side, with the toes to the sea. Somebody had stuffed them with paper, so that they would keep their shape.
      ? What does the paper say? => quill> It is a tide table. Low water, four minutes past five. It is a very good match for the morning you came in, except that it is two hundred years old.
      ? Do they fit? => quill> I did not like to ask. Try them at home, with the door shut.` },
  { to: 1, sum: 14000, days: 7, title: 'One front door, opened', need: 3, who: 'bettany', text: 'Quill says this one is mine. It says here "to one door, taken off its boards, with thanks". I never sent you a bill for that. I would have remembered being thanked.', open: ['A shut-up house on Heath Row has a light in it.', 'Pilgrims have heard of you.'],
    do: [did('Make what somebody asked for', 1, 'asks'), town('pier', 'Light the pier'), did('Put three things in boxes', 3, 'boxes'), did('Serve sixty people', 60, 'served'), all('Have four machines going', 4, g => g.machines())],
    sc: T`
      bettany> I will tell you what is odd. I have the nails. My gran kept every nail that she ever pulled, with a ticket on. And there is a jar that says "shop, front door".
      bettany> She boarded it up herself. The morning after. And on the ticket it says "NOT TOO TIGHT. They will want to get back in".
      ? Who will? => bettany> It does not say. She has underlined it, though.
      ? That was kind of her. => bettany> She was not a kind woman. That is what is worrying me.` },
  { to: 1.3, sum: 28000, days: 8, title: 'Two hundred years of post', need: 3, who: 'quill', text: 'I have charged you for the storage. I have not charged you for the string.',
    do: [town('bell', 'Rehang the Tide Bell'), all('Take somebody on', 1, g => g.did.hired), some('Learn three sorts of tea, or coffee, or both', 3, g => (g.did.teas || 0) + (g.did.roasts || 0)), did('Fit a part to a machine', 1, 'fitted'), all('Knock the shop through', 1, g => g.world.lv.shop)],
    sc: T`
      * There are eleven sacks of it. Every envelope is addressed to The Shop.
      quill> It comes up with the tide. I find it on the steps, and I dry it, and I put it with the rest. I have never opened one. There is a fine.
      ? Who is it from? => quill> It is all in one hand. A big, round, wet sort of a hand.
      * You open the top one. It says: ARE YOU OPEN.
      * You open the next one. It says: ARE YOU OPEN.
      quill> Well, that is a nice short letter. I had thought it would be about money.` },
  { to: 1.6, sum: 55000, days: 9, title: 'One bell, rung', need: 3, who: 'marl', text: 'He tells me that I am owed for a bell. Nobody has ever owed me for a bell. I should like it in small coins, please, so that it lasts.',
    do: [did('Fill five orders', 5, 'orders'), did('Put a handle of your own on a tool', 1, 'hafted'), all('Two lamps over your door', 2, g => g.lampsHad), all('Give the shop a style', 1, g => Object.keys(g.styl).length), did('Make five things of your own', 5, 'wares')],
    sc: T`
      marl> You ring it when somebody is out late. That is what it is for. You go on until they are home.
      marl> I looked in the book in the vestry. It was rung for one night, two hundred years ago, for "the shop". And there is no line under it.
      ? What does that mean? => marl> You rule a line when they come home, dear.
      ? What happens if there is no line? => marl> I expect that is why I have never been able to give it up.
      * She takes out a ruler and a very small pencil, and looks at you. Then she puts them away again.
      marl> Not yet. I think I would like to be sure.` },
  { to: 2, sum: 90000, days: 10, title: 'One supper, kept warm', need: 3, who: 'odile', text: 'One supper! I will have you know it was a very GOOD supper.', open: ['The net loft is open again.', 'Gentry are coming down on the train.', 'Tall Guests may call, after nine, if there is a light on.', 'The packet will carry things along the coast for you. Her office is at the top of the pier.'],
    do: [town('market', 'Roof the market'), did('Take ten things apart', 10, 'apart'), all('Wear something you made', 1, g => g.did.worn9), did('Get two plants acquainted', 1, 'crossed'), some('Do a job for the town', 1, jobs)],
    sc: T`
      odile> I have been making one too many. Every night. I lay the tables, and I count the heads, and there is a plate over.
      odile> I thought that I was only bad at counting. I asked Fenwick. He says that he has had nine daughters for as long as he can remember, and he orders ten puddings.
      * She puts it down in front of you. It is a pie. It is still hot. The crust is cut with a little helmet.
      odile> I do not know why I did that. I have always done that.
      ? It is very good. => odile> It has had long enough.
      ? Eat it, and say nothing. => odile> There. That is how you used to have it.` },
  { to: 2.3, sum: 190000, days: 12, title: 'One lamp, left on', need: 3, who: 'wren', text: 'It says my name on this page. It says "Wren, for the oil". You owe me for eleven pints of oil. I have done the sum, and I would like it in biscuits, but he says that it has to be coin.',
    do: [did('Serve four Tall Guests', 4, 'tall'), did('Pour twenty cups', 20, 'cups'), all('Five pictures in the Tidings', 5, g => Object.keys(g.album.seen).length), did('Send three crates along the coast', 3, 'crates9'), did('Make ten things of your own', 10, 'wares')],
    sc: T`
      wren> There was a lamp in the shop window. I used to fill it. Somebody asked me to.
      wren> They said, it is so that it can find its way. I said, so that WHO can. And they said, never you mind, it is a very old customer, and it does not see well in the dark.
      ? Who said that? => wren> I do not KNOW. I can remember the lamp and the biscuits. Where the person goes, there is just a sort of helmet.
      * She looks at your helmet, and then at the ceiling, and whistles.` },
  { to: 2.6, sum: 360000, days: 12, title: 'One helmet, made to measure', need: 3, who: 'ivo', text: 'That is my stamp. Look. Inside the collar. That is my stamp, and that is my rivet, and I have never made one of these in my life.', open: ['Collectors have started writing to each other about you.'],
    do: [big('organ', 'the Sea Organ'), did('Bring the hammer down three times', 3, 'auctioned'), all('Set a machine to carry on by itself', 1, g => g.did.standing), all('Three lamps over your door', 3, g => g.lampsHad), did('Take a prize at a festival, or try to', 1, 'fests')],
    sc: T`
      * He holds the lamp up, and turns your head this way and that way, as if it were a kettle.
      ivo> There is no lock on it. Do you know that? No catch. No thread. I could not get it off you, because there is nothing to undo.
      ? Then how did I put it on? => ivo> You did not. I would say that somebody shut it. From the outside. Very gently.
      ? Then how does it come off? => ivo> I would say that it comes off when you have finished.
      ivo> It is lovely work. I wish I knew who I was, when I did it.` },
  { to: 3, sum: 600000, days: 13, title: 'One shop', need: 3, who: 'quill', text: 'The shop is yours. I have crossed out "Harbour property" and written your name. That is, I have left a space.', open: ['Another house on the row has its shutters off.', 'The whole coast has heard of the shop.', 'Grand Tarry would like to know what you charge.'],
    do: [town('light', 'Light the Light'), all('Put the old boat right', 3, g => g.sail.st), all('Go somewhere that is not here', 1, g => g.did.isles), all('Make somebody', 1, g => g.did.somebody), some('Do two jobs for the town', 2, jobs)],
    sc: T`
      quill> That is ten. I had the deeds out, to change them, and there was nothing to change.
      * He turns the paper round. "To the keeper of the shop, and to nobody else, for as long as anybody is still owed."
      quill> I had always read that as "as long as anybody still owes". It is a small word. I have been reading it wrong for a very long time.
      ? Who is owed? => quill> That is the next six pages, I think.` },
  { to: 3.3, sum: 720000, days: 13, title: 'One letter, not sent', need: 3, who: 'fenwick', text: 'Ah. This is mine. I had hoped that it would be somebody else\'s. You left it on my counter, and I said that I would post it.',
    do: [all('Ring the bell in the Drowned Parish', 1, g => g.did.parishbell), did('Make a marvel', 1, 'marvels'), some('Make three clocks that work', 3, g => (g.did.m_clock || 0) + (g.did.m_musicbox || 0) + (g.did.m_compass || 0)), all('Wake three stones', 3, g => g.did.woken), big('round', 'the Tide Roundabout')],
    sc: T`
      * He has had it in the till, under the tray, with his own letters.
      fenwick> I never do post them, you see. I write to the girls every week. I have two hundred years of them. I thought that one more would be company for it.
      * It says: I have gone to settle up. It has been waiting long enough. If I am late, let it have whatever it wants, and put it on my account.
      ? Who is it to? => fenwick> It is to me. It says so on the front. I had only ever looked at the back.
      ? You could have told somebody. => fenwick> Yes. I think that every day at about four o'clock.
      fenwick> It did come in, you know. That night. To see where you had got to. That is all it wanted. It does not know its own size.` },
  { to: 3.6, sum: 840000, days: 14, title: 'One boat, lent', need: 3, who: 'bettany', text: 'Twelve. She built TWELVE.',
    do: [all('Four lamps over your door', 4, g => g.lampsHad), did('Fill twelve orders', 12, 'orders'), did('Find two things out by tinkering', 2, 'secrets'), all('Give the town an idea', 1, g => g.did.townways), did('Send ten crates along the coast', 10, 'crates9')],
    sc: T`
      bettany> I told you eleven. Everybody says eleven. Eleven went out for the Parish, the night it went under, and none of them came home.
      bettany> It is in her book. "Twelfth boat, lent to the shop. No charge. Bring her back." You went out after them.
      * She has a cloth in her hands. She has folded it until it will not fold any more.
      ? I did not bring her back. => bettany> No. You daft thing. You brought THEM back. How did you think that we all got here?
      ? I do not remember it. => bettany> Nor do we. We have been going about for two hundred years saying what a good job it was that nobody was hurt.` },
  { to: 4, sum: 900000, days: 14, title: 'One town', need: 3, who: 'quill', text: 'I did not put this one on the bill. It was already there when I looked. "One town." It is in your handwriting.', open: ['Every house in Slackwater has somebody in it.', 'Somebody has been down to the Door and swept the step.', 'The packet has started calling at Nohow, which is not on the chart.'],
    do: [big('engine', 'the Weather Engine'), did('Land three things on a line', 3, 'reeled'), all('Boxes for twenty occasions', 20, g => g.did.occasions), some('Do three jobs for the town', 3, jobs), did('Make four marvels', 4, 'marvels')],
    sc: T`
      * He does not stamp it. He sits and looks at it for a while, with the stamp in his hand.
      quill> You bought it. That is what this says. The sea had us, and it had come by us honestly. It thought that we had been left out. You asked it what it wanted for the lot.
      ? What did it want? => quill> It has only ever wanted one thing. It is on eleven sacks of letters.
      ? And I agreed? => quill> You said that you would be open. You said that you had to nip out first.
      quill> I am going to stamp this now, and then I am going to have a small brandy. I do not drink.` },
  { to: 4.3, sum: 940000, days: 14, title: 'One key, cut', need: 3, who: 'pell', text: 'It was in your hand. When you came in, I mean, the first time that I looked you over. I put it down as a bone, because it was warm.',
    do: [all('Find the Door', 1, g => g.places.door), all('Five lamps over your door', 5, g => g.lampsHad), did('Win a first at the makers\' table', 1, 'showwins'), all('Wake seven stones', 7, g => g.did.woken), did('Pour sixty cups', 60, 'cups')],
    sc: T`
      * She holds it up to the window. She holds her hand up next to it, and then yours.
      pell> A key has a pulse, you know, if you leave it in for long enough. Forty-two. That is the same as yours. It is the same as the tide's, as it happens, if you are patient.
      ? What does it open? => pell> I should think it opens you, my dear, or something that you have shut. I am a doctor. I would not go poking it into things.
      ? Will it hurt? => pell> Oh, no. It will be like finishing a sentence.` },
  { to: 4.6, sum: 970000, days: 14, title: 'One promise', need: 3, who: 'sorrel', text: 'You made it over my wall. I was doing the beans. I remember the beans.',
    do: [did('Serve two hundred people', 200, 'served'), all('Four different sorts of town', 4, g => g.did.townways), all('Ten marvels, all told', 10, g => g.did.marvels), did('Fill fifteen orders', 15, 'orders'), big('whale', 'the Iron Whale')],
    sc: T`
      sorrel> You had your boots off. You said, I shall be back before it turns. I said, before what turns. And you said, "Well. That is rather the thing, Sorrel. I have asked it not to."
      sorrel> And it never has, dear. Not properly. It goes out a little way, and it stands there, and it comes back to look. It has been holding its breath for two hundred years, so that you would not be late.
      * She pats you on the glass.
      sorrel> Go on. One page. I should think that it is very tired.` },
  { to: 5, sum: 1000000, days: 15, title: 'The last of it', need: 3, who: 'quill', text: 'Paid in full. I tore up the bill, and it washed in again this morning, blank. I think it is asking whether you would like to stay.', open: ['Your key turns.'],
    do: [all('Wake ten stones', 10, g => g.did.woken), all('Boxes for thirty occasions', 30, g => g.did.occasions), some('Do four jobs for the town', 4, jobs), did('Make six marvels', 6, 'marvels'), did('Send thirty crates along the coast', 30, 'crates9'), did('Serve three hundred people', 300, 'served')],
    sc: T`
      * He takes the paperweight off. There is one line on the page, and there is no sum.
      quill> "To whoever has kept the book. Thank you. I said to put the price high enough that I would have to stay a while. I hope that it was not too much trouble. I hope that I was nice to know."
      * He folds it very small, and puts it in the pocket on the left.
      quill> You were. You are. Go and open the shop.` },
];
// Where you have got to in it. A town further along the coast has a shorter bill: see DEBT.
export const pageAt = (L, stage) => { let i = 0; while (i < L.length && L[i].to <= stage + 1e-9) i++; return i; };
