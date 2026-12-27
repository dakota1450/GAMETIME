// What is going on with everybody. Four chapters each, and they get into one another's.
// who> says it. * is what happens. ? is something you could say, and => what comes of it.
export const T = s => { const out = []; for (const raw of s[0].trim().split('\n')) { const l = raw.trim(); if (!l) continue; if (l[0] === '?') { const [a, b] = l.slice(1).split('=>'), k = b.indexOf('>'), c = { say: a.trim(), who: b.slice(0, k).trim(), text: b.slice(k + 1).trim() }, last = out[out.length - 1]; if (last?.ask) last.ask.push(c); else out.push({ ask: [c] }); } else if (l[0] === '*') out.push({ who: '', text: l.slice(1).trim() }); else { const k = l.indexOf('>'); out.push({ who: l.slice(0, k).trim(), text: l.slice(k + 1).trim() }); } } return out; };
// h: how well they must know you. after: whose chapters must be done first. need: what they are short of. at: who you hand it to, if it is not them.
// st: what it is worth to you for good. slack: hours of low water.
export const TALES = {
  quill: [
    { h: 1, t: 'The wet page', hook: 'I have a page that will not dry. It is yours, as it happens.', need: { paper: 3, ink: 1 }, task: 'Three sheets of paper and some ink, for a page that will not dry.', gain: 'Quill keeps a second copy of the tables, and it runs a little slower. Low water lasts longer.', slack: 0.12,
      open: T`
        quill> The rescue book. Every soul the harbour has pulled out, with the date and what they had on them.
        * He opens it. One page is wet. The ones on either side are perfectly dry.
        quill> That is the night you came in. I have had it by the stove for weeks. I have had it in salt. On Tuesday it dripped.
        quill> I would like to write it out again. I have run out of paper I trust.`,
      close: T`
        * He copies it out in a small, square hand. When he gets to the end he stops.
        quill> "Pulled out: one. Carrying: one key." And then the name.
        quill> It has been written. I can see that it has been written. I cannot see what.
        ? Put "the shopkeeper". => quill> That is not a name. ...No. I suppose around here it is.
        ? Leave it blank. => quill> The harbour does not like a blank. The harbour will have to get used to it.
        ? What does it look like to you? => quill> It looks like a word I used to know. I am not going to say that in the margin.
        * He puts the wet page back by the stove. He turns the chair round, so that somebody could sit with it.` },
    { h: 2, t: 'A minute slow', hook: 'Tell me something. What time do you make it?', need: { clock: 1 }, task: 'A clock he can trust. Yours, if you have made one.', gain: 'Harbour business comes your way first. Orders from the board pay a little better.', st: { order: 0.08 },
      open: T`
        quill> That clock has been right since my grandfather hung it. It has lost a minute a day since you arrived.
        quill> I am not accusing you. A person cannot slow a clock by being somewhere.
        * He looks at your helmet for slightly too long.
        quill> I should like another one, to argue with it. Not one of Fenwick's. His have the hands painted on.`,
      close: T`
        * He hangs yours beside the old one and stands back. You both watch them for a while.
        quill> Together.
        * They tick. They tick again. They both, quite distinctly, wait.
        quill> Then it is not the clocks.
        quill> Good. I am very fond of that clock. I should have hated for it to be the clock.` },
    { h: 3, t: 'Your hand', hook: 'Would you sign something for me? Anything. Sign the blotter.', need: { chart: 1 }, task: 'A chart of the harbour. He wants to lay it over the old one.', gain: 'Your name on a paper means something now. Everything sells for a touch more.', st: { price: 0.03 },
      open: T`
        * You sign the blotter. He takes a paper out of a drawer, and the drawer out of a safe, and puts them side by side.
        quill> This is the lease on your shop. It is two hundred years old. This is your signature.
        quill> And this is your signature.
        ? Someone copied it. => quill> Two hundred years early? I would like to meet them. I would like to ask what I have for breakfast.
        ? I do not remember. => quill> No. I did not think you would. You said it very kindly, though, that first night. You kept saying "I will be back before it turns".
        quill> There is a plan of the town pinned to it. Draw me a new one, and I will tell you what has moved.`,
      close: T`
        * He lays one chart over the other and holds them up to the window.
        quill> The office was there. The tavern was there. All of this was up the hill, and the Parish was the town.
        * He puts his finger on your shop. It is in the same place on both.
        quill> Everything in Slackwater has moved except you.` },
    { h: 4, t: 'Whose debt', hook: 'Shut the door. I have been doing sums, and I have done them four times.', need: null, gain: 'A tenth of everything, back. It is in a very old envelope.', coin: 2600, st: { price: 0.02 }, keep: 'k_ticket',
      open: T`
        quill> I went back through the ledgers to see who you owe. It is a thing I should have done before I handed you the ticket.
        quill> Before the flood there was a shop here that gave credit. It gave credit to everybody. It gave credit to a customer who came twice a day, and never said a word, and always meant to pay.
        * Outside, the water turns over in its bed.
        quill> One night the shopkeeper walked out to settle up with it, in person, in a brass helmet. And locked the door behind them, so the rest of us would not be asked.
        ? Then who owes whom? => quill> That is what I did four times. The harbour does not have a debtor. The harbour has a creditor, and I charged them for the bed.
        ? Am I dead? => quill> I asked Pell. She says you are a good deal less dead than Fenwick.
        quill> I cannot tear it up. The book has to close, and it can only close at the Door. But I can give you back what I should never have taken.` },
  ],
  bettany: [
    { h: 1, t: 'Not a boat', hook: 'You did not see that. Under the sheet. That is a shed.', need: { plank: 8, rope: 3 }, task: 'Eight planks and three ropes, for a shed.', gain: 'She shows you how she stacks timber. Trees and wrecks give you more.', st: { twice: 0.05 },
      open: T`
        * There is something under a tarpaulin in the yard. It is long, and it comes to a point at one end.
        bettany> It is a shed.
        ? It has a keel. => bettany> It is a shed for somewhere windy.
        ? It is a lovely shed. => bettany> Thank you. It IS a lovely shed.
        bettany> I am eight planks and some rope short of finishing it. The shed. If you were passing.`,
      close: T`
        * She takes the planks round the back. There is hammering, and then a long quiet, and then she comes out sideways so that you cannot see past her.
        bettany> Best shed I ever built. Do not tell anybody. Do not tell anything WET.` },
    { h: 2, t: 'It wants a sail', hook: 'Say a person had a shed. Say the shed wanted a sail.', need: { sailcloth: 4 }, task: 'Four lengths of sailcloth, for a roof. For a roof.', gain: 'She teaches you to cut twice from one length. Furniture takes less to make.', st: { joiner: 1 },
      open: T`
        bettany> It is for keeping the rain off. It just happens to be triangular. And to go up and down.
        * She has a drawing out on the bench. It is very old, and somebody has stood a mug on it, a long time ago.
        bettany> My gran's. She built the boats that went out for the Parish, the night it went under. Eleven. She drew this one afterwards. She never made it.
        bettany> Four lengths ought to do it.`,
      close: T`
        bettany> Eleven went out and none came back, and she lived to be ninety, and she never put a foot on the sand again. I have not either. You will have noticed. I send the lads.
        ? You are frightened of it. => bettany> I am a builder. I have a healthy respect for things that knock down walls.
        ? It is only water. => bettany> That is what she used to say. BEFORE.` },
    { h: 3, t: 'Gran\'s nails', hook: 'You know about metal. Come and look at these.', need: { brass: 6 }, task: 'Six bars of brass, for nails. Not iron. She is quite clear about iron.', gain: 'Bettany knows a wreck when she sees one now, and tells you where to put the crowbar.', st: { pry: 0.15, crate: 0.1 },
      open: T`
        * She tips out a tin of nails. They are iron, and they have rusted through in the middle, all of them, in the same place.
        bettany> These were in the box with the drawing. She kept them. I never knew why you would keep a bad nail.
        bettany> It was a wet spring and there was no brass to be had, so she used iron, and she knew it, and she let them go out anyway, because there were people down there ringing a bell.
        bettany> I want brass ones. I want to know, every night of my life, that they are brass.`,
      close: T`
        * She bites one. She nods. She keeps hold of it.
        bettany> Two hundred and six of these. I am going to put in every one myself, and I am going to say something rude to the sea with each of them.` },
    { h: 4, t: 'The Shed', hook: 'It is done. It has a name on it and everything. Will you come and push?', need: null, gain: 'She goes out before it is light. Every third morning there is a crate from deep water on your step.', boat: 1, keep: 'k_boat', scene: 'launch',
      open: T`
        * It is on the slip with the sheet off. It is the most beautiful thing in the town, and on the bow, in very careful letters, it says THE SHED.
        bettany> I thought I would feel braver when it was finished.
        ? I will push. You steer. => bettany> Do not push hard. Push like it is going to be all right.
        ? You do not have to go. => bettany> I know. That is what makes it going, and not being sent.
        * It goes in with hardly a splash. She stands up in it, very white, holding a rope in both hands. Nothing happens. It keeps on happening.
        bettany> Oh. It HOLDS you. She never said that it holds you.
        * She goes round the end of the pier and out of sight. She is shouting something at the water. You cannot hear it, but it does not sound rude.` },
  ],
  odile: [
    { h: 1, t: 'The ninth mug', hook: 'You go up by the Light sometimes, do you not? With those legs.', need: { chowder: 2 }, at: 'marl', task: 'Two bowls of chowder, to be taken to Sister Marl at the Light. Do not say who sent them.', gain: 'Odile keeps a stool by your window table, so to speak. People wait longer in your shop.', st: { patience: 0.12 },
      open: T`
        * There are nine mugs on hooks behind the bar. Eight of them are chipped.
        odile> That one? Nobody has that one. It is just a mug.
        odile> The one who keeps the Light. She does not eat properly. Anybody can see it from here, if they happen to look out of the upstairs window with a glass, which I do not.
        odile> Take her something hot. Chowder. Two, she will say she is not hungry and then she will be. And you do not need to say it was me.`,
      close: T`
        * Sister Marl takes the lid off and breathes in, and does not say anything for a moment.
        marl> Who made this?
        ? I did. => marl> Yes. I expect you did the stirring.
        ? I was told not to say. => marl> Were you. Were you, now.
        marl> There is too much pepper in it. There was always too much pepper in it.
        * She eats both of them, standing up, looking at the tavern.` },
    { h: 2, t: 'Half a hymn', hook: 'I sing when I lock up. Have you heard me? You have heard half of it.', need: { hymnal: 1 }, task: 'An old hymnal. They come up out of the Parish.', gain: 'She sings your shop\'s praises between verses. More people stop at the window.', st: { foot: 0.08 },
      open: T`
        odile> There are two parts. I only ever learned the bottom one. It sounds like somebody moving furniture.
        odile> The other part was... somebody else's. I should like to see it written down, that is all. I should like to know how it goes without having to ask.`,
      close: T`
        * She finds the page without looking for it. She reads the top line with one finger, humming, and stops halfway along.
        odile> It goes up. All this time I thought it went down there, and it goes UP.
        odile> Two hundred years I have been waiting for a gap that was not where I left it.` },
    { h: 3, t: 'Something shiny', hook: 'I told you I had a sister. I did not tell you all of it.', need: { pearl: 1 }, task: 'A pearl. One.', gain: 'She tells you what people are too shy to ask for. Customers buy more.', st: { more: 0.08 },
      open: T`
        odile> It was our mother's earring. One pearl. I dropped it off the quay, showing off, and I said that the sea had taken it, because I was nine.
        odile> She went out to look. She was fourteen. She said she would only be a minute.
        odile> She came back, you know. That is the thing. Three days later, up the steps, soaking, and she had not found it. And she would not look at me. She walked straight past, up to the Light, and she shut the door.
        odile> I do not want THE pearl. It is gone. I want A pearl.`,
      close: T`
        * She holds it up to the lamp, and it holds the lamp.
        odile> I thought she was angry about the earring.
        ? Perhaps she was angry with herself. => odile> For not finding it? For coming back without... Oh, the great stupid lump. OH, the great stupid lump.
        ? You could ask her. => odile> It is eighty yards. I have measured it. It is the longest eighty yards in the world.` },
    { h: 4, t: 'Two chairs', after: { marl: 3 }, hook: 'I have put two chairs out. I do not know why I am telling you. Stay there.', need: null, gain: 'The Drowned Bell is full every night, and they all walk home past your shop.', st: { foot: 0.12, price: 0.02 }, keep: 'k_mug', scene: 'supper',
      open: T`
        * It is before opening. There are two chairs by the fire, and a bowl on the table with a plate over it.
        * The door opens. Sister Marl has not got her veil on. She looks like somebody who was fourteen once.
        marl> You put too much pepper in it.
        odile> You are LATE.
        * Nobody moves. Then Odile reaches up behind the bar without looking, and takes down the ninth mug.
        marl> You kept it.
        odile> It is just a mug.
        ? Go, quietly. => > You are most of the way to the door when they start to sing. It is not a sad hymn, with both halves. It is hardly even slow.
        ? Stay, quietly. => > They have forgotten that you are there. They sing it twice. It is not a sad hymn at all, with both halves. It was never a sad hymn.` },
  ],
  ivo: [
    { h: 1, t: 'Eh?', hook: 'EH? No, no. You did not say anything. That is what I wanted to talk to you about.', need: { brass: 2 }, task: 'Two bars of brass, for an ear trumpet.', gain: 'He listens to your machines now. They put up with more before they stop, and hold a longer list.', st: { queue: 1 },
      open: T`
        ivo> I am NOT going deaf. I can hear a bearing go in the next street. I can hear you THINKING about giving me brass.
        ivo> It is people. They have gone quiet. They come in, their mouths go up and down, and all I hear is the lathe, and the lathe is much more interesting.
        ivo> I am going to make a trumpet for it. Two bars. The rest is lungs.`,
      close: T`
        * He puts it to his ear and points it at you. It is as long as he is.
        ? Can you hear me? => ivo> GOOD HEAVENS. Is THAT what you sound like? It is like somebody talking at the bottom of a well.
        ? Say nothing at all. => ivo> Now THAT I heard perfectly. You are a very noisy person when you are quiet.
        * He turns it round and points the wide end at the lathe. His face goes soft.
        ivo> Oh, my darlings. You have been complaining for YEARS.` },
    { h: 2, t: 'The one that left', hook: 'I made a crab once. I told you. I did not tell you that I wind it.', need: { clockwork: 2 }, task: 'Two lots of clockwork, for a crab that is not here.', gain: 'He shows you the trick with the mainspring. Now and then a machine makes two of a thing.', st: { twin: 0.04 },
      open: T`
        ivo> It ran for eight days on a wind. Eight. I have been counting. It has been gone four hundred and eleven.
        ivo> Every eighth day I go down the steps with the key in my pocket and I stand there like a fool. I think it might be too proud to come up.
        ivo> I shall leave it something. A spring. Two springs, in case it has met somebody.`,
      close: T`
        * He wraps them in a clean rag, ties it with string, and writes on it, in very small letters: NO NEED TO REPLY.
        ivo> I will put them under the pier tonight. It never liked being watched.` },
    { h: 3, t: 'One bolt', hook: 'Sit. SIT. I only want to look at it. I have washed my hands and everything.', need: { riftglass: 1 }, task: 'A piece of rift glass, to see through your faceplate from the outside.', gain: 'He has looked at how your helmet breathes, and improved on it. You can stay under longer.', st: { air: 0.12 },
      open: T`
        * He has a stool, a lamp and eleven sizes of spanner. He walks round you twice.
        ivo> Twelve bolts. I have tried every one. Do you know what is wrong with them? Nothing. They are beautiful bolts. They are the best bolts I have ever seen.
        ivo> They are done up from the INSIDE.
        ivo> Bring me a bit of that glass from the Rift. It shows you a thing the way it was. I want to know whose hands those were.`,
      close: T`
        * He holds the glass over your faceplate and looks into it. You see his eye, very large. You see it stop.
        ivo> They are your hands. You are doing them up. There is water coming under a door, and you are not even hurrying.
        ? What else? => ivo> You are talking to somebody. You are saying, "It is only until the morning." There is a cat.
        ? That is enough. => ivo> Yes. Yes, I think that is enough. I will just say that you did a very neat job.` },
    { h: 4, t: 'Eight days', hook: 'Shh. SHH. Come here. Do not tread on anything.', need: null, gain: 'They go through your engines at night, the whole family of them, with tiny spanners. Everything runs faster.', st: { mach: 0.1, twin: 0.03 }, keep: 'k_crab', scene: 'crabs',
      open: T`
        * There is a clockwork crab on the anvil. It is scratched, and green at the joints, and wound to the very top.
        * Behind it, in a row, in order of size, are five real ones. Each of them is wearing one brass shoe.
        ivo> It walked in at six this morning. It knocked. It has never KNOCKED.
        ? They have your eyes. => ivo> Do not. Do NOT. I am only just managing.
        ? What will you do? => ivo> I shall make four more shoes each, obviously. No. Seven. How many legs... Does it matter? I shall make LOTS of shoes.
        * The smallest crab climbs into his apron pocket and shuts the flap.` },
  ],
  pell: [
    { h: 1, t: 'A pulse', hook: 'I said that you had a pulse. I should like to be more certain than that.', need: { tonic: 1 }, task: 'One tonic. It is for her, afterwards.', gain: 'She has taught you to breathe out more slowly than you breathe in. More air.', st: { air: 0.08 },
      open: T`
        pell> Sit here. Give me your wrist. The other one. That one is a glove.
        * She takes out a watch. She waits. After a while she sits down. After a while longer she puts the kettle on.
        pell> Hm. I shall want a tonic. Not for you.`,
      close: T`
        * She drinks it in one go.
        pell> I sat there from six until six, and it went once.
        ? Once an hour? => pell> Once. At twenty-five past twelve. Very strong. It rattled the spoons.
        ? Is that bad? => pell> For a person it would be extremely bad. For a tide it would be perfectly normal.
        pell> I have written "well, on the whole".` },
    { h: 2, t: 'The patient', hook: 'I have a patient who runs away when they see me. I thought you might be quicker.', need: { honey: 2 }, at: 'wren', task: 'Two jars of honey, for Wren, who has a cough and is hiding it.', gain: 'You know what to put in a poultice. Stings cost you less air.', st: { sting: 0.2, calm: 0.05 },
      open: T`
        pell> Wren has a cough. Wren says that it is a seal. I have listened, and it is not a seal.
        pell> They will not take anything from a bottle. Honey, though. I am told one can hide a great deal in honey. I am told that by Wren.`,
      close: T`
        wren> Is it from Doctor Pell?
        ? It is honey. => wren> That is not what I ASKED. ...It is good honey.
        ? Yes. => wren> At least you SAY. I am going to have it anyway. Do not tell her it worked.
        * Wren sits on a bollard and eats most of a jar with two fingers, and tells you about the seal. It is a very detailed seal.
        wren> She waits up, you know. When I cough. I can see her lamp. So I try and do it quietly.` },
    { h: 3, t: 'Getting on', hook: 'Look at this. No, here. By the ear. LOOK at it.', need: { rosewater: 1 }, task: 'A bottle of rosewater. She is celebrating.', gain: 'She writes you a prescription for everybody. Good things turn out better in your hands.', st: { fine: 0.05 },
      open: T`
        * It is a grey hair.
        pell> I have had it since Thursday. I have shown everybody. Odile was very kind. Fenwick had to go and sit down.
        pell> You must have noticed that people here do not. They found an age they liked, about the time of the flood, and they stopped. It is terribly easy to do. You simply never finish anything.
        pell> I have decided to go on. I should like to smell nice for it.`,
      close: T`
        ? Are you not frightened? => pell> Of course I am. But I am a doctor, and somebody ought to go first and say what it is like.
        ? It suits you. => pell> It does, does it not? I am thinking of having some more.
        * She dabs it behind both ears.
        pell> There. Now. Forty-one tomorrow. I have been forty for such a LONG time.` },
    { h: 4, t: 'The tune of it', hook: 'I have worked out what your heart is playing. I need something to play it on.', need: { musicbox: 1 }, task: 'A music box. She will be changing the tune.', gain: 'It beats a little more often now, when the shop is open. You can stay down a great deal longer, and you walk faster.', st: { air: 0.15, speed: 0.04 }, keep: 'k_heart',
      open: T`
        pell> Two hundred nights I have written down when it beats and how hard. I put it on a stave to look tidy. It is a tune. It is a very, very slow one.
        pell> I am not going to live long enough to hear the end of it. I have only just started going on. So I thought we might speed it up.`,
      close: T`
        * She has filed the pins down and set new ones. She turns the handle.
        * It is the hymn. It is both halves. Out past the pier, a long way down, something rings with it.
        pell> It is not that you have a slow heart. It is that you are keeping time with somebody.
        ? With whom? => pell> Somebody who comes in twice a day, and would be very lost if you stopped.
        ? Play it again. => pell> I thought that you might say so. I made it so that it goes round.` },
  ],
  sorrel: [
    { h: 1, t: 'Somebody else\'s weeds', hook: 'I have found weeds. Not mine. I know all of mine by name.', need: { samphire: 6 }, task: 'Six bunches of samphire, to leave out in return.', gain: 'She tells you which way up to put a seed. Harvests give you seed back more often.', st: { seed: 0.06 },
      open: T`
        sorrel> On the tide line, of a morning. Pulled up neat, roots and all, and laid in a pile, the way I do it. Sea weeds. The kind you would only get in an oyster bed, if you were letting it go.
        sorrel> So somebody is not letting it go.
        sorrel> I like to be polite. I thought we would leave them something. Six bunches. Nobody ever says no to samphire.`,
      close: T`
        * She ties it with green string and leaves it on the bottom step, below the mark where the water comes.
        sorrel> There. You do not have to know a person to share a fence with them.` },
    { h: 2, t: 'A hundred and four', hook: 'It is my birthday. It is not, but it might be. I have lost the card.', need: { honeycake: 1 }, task: 'A honey cake, with nothing written on it.', gain: 'She gives you a handful out of her own tin. Beds come on faster.', st: { grow: 0.06 },
      open: T`
        ? How old are you? => sorrel> A hundred and four. I was a hundred and four last year as well, and I did not care for it any less.
        ? Many happy returns. => sorrel> That is just what I am afraid of, dear.
        sorrel> Pell says you have to finish things if you want to go on. Well. I have never once finished a cake.
        sorrel> Bring me one. We will see what happens.`,
      close: T`
        * She eats a piece. She has another piece. She looks at the last piece for a long time, and pushes it across the table to you.
        sorrel> Not today, I think. I have got beans in.` },
    { h: 3, t: 'The garden below', when: g => g.places.parish, wait: 'She keeps looking out past the Parish. You might have to go and see it first.', hook: 'You have been down there. To the Parish. Is there a wall with a gate in it, and rows?', need: { krakenroot: 2, saltapple: 2 }, task: 'Two krakenroots and two salt apples, to go down where the rows are.', gain: 'What grows below grows above. Better crops, and more of them fine.', st: { crop: 0.08, cropfine: 0.06 },
      open: T`
        sorrel> That was my garden. That is what I do not tell people. They all think I mean I heard about it.
        sorrel> I had the end bed, and the person with the shop had the one next to it. They could not grow a thing, poor love. They used to hum at it.
        ? What did they hum? => sorrel> You are doing it now, dear.
        ? What happened to them? => sorrel> Oh, they went to see about something. They said would I mind their beans.
        sorrel> I want to send some things down for the bed. You would know the place. It will be the one that is not doing very well.`,
      close: T`
        * She packs them in wet moss, in a box, and writes the bed number on the lid.
        sorrel> Leave it by the gate. Do not wait about. It is very hard to garden with somebody watching.` },
    { h: 4, t: 'Finished', hook: 'There was a box on my step. It had my moss in it.', need: null, gain: 'She has given you the good tin, the one with no label. Everything you plant likes you better.', st: { grow: 0.08, crop: 0.06, dew: 0.1 }, keep: 'k_rose', seeds: { s_rose: 4, s_stillbell: 3 },
      open: T`
        * In the box there is one rose. It is the colour of the inside of a shell, and it is wet, and it has not wilted.
        sorrel> It took. In salt. In the dark. I would not have said that it could. I told them so, two hundred years ago, over the wall.
        sorrel> Whoever is looking after that bed is not much of a gardener. But they have not missed a day.
        ? It is not me. I am up here. => sorrel> Are you? All of you? I sometimes think you left a good bit of yourself down there, to mind things, and only sent up what you could spare.
        ? Say nothing. => sorrel> No. I would not know what to say either.
        * She takes a tin out from behind the clock. There is one slice of cake in it. She looks at it, and eats it, and licks her thumb.
        sorrel> There. A hundred and five. Well, I never.` },
  ],
  fenwick: [
    { h: 1, t: 'The post', hook: 'Ah. You are going that way. You are always going that way. Would you post these?', need: { paper: 9 }, task: 'Nine sheets of good paper, for nine letters.', gain: 'He has let you see how he writes a price ticket. People argue less.', st: { haggle: 0.06 },
      open: T`
        * He has nine envelopes in a fan, like a hand of cards. Each of them says Miss Fenwick. None of them says where.
        fenwick> To my daughters. Weekly. I am a devoted correspondent.
        fenwick> I find I am out of paper. One would not care to use the shop's own. It has "Fenwick & Daughters" across the top, and they know that part.`,
      close: T`
        * He writes for an hour. You are given nine letters, and a coin for your trouble, and the coin back, as he has thought better of it.
        ? There is no post office. => fenwick> There is a slot in the harbour wall. One puts them in the slot.
        ? What do you write to them? => fenwick> Oh, takings. The weather. One asks if they are warm enough.
        * You put them through the slot. You do not hear them land.` },
    { h: 2, t: 'A reply', hook: 'I have had a letter. I have HAD a letter. Read it, would you? I have something in my eye. In both.', need: { toyboat: 1 }, at: 'wren', task: 'A toy boat. "She says she lives by the water. You seem to know everyone who does."', gain: 'He has started to say "good morning" as though he means it. Word gets about: your shop has a better name.', stand: 14, st: { stand: 0.1 },
      open: T`
        * It is in crayon. It says: DEAR FATHER. THE WETHER IS WET. I AM WARM ENUF. ARE YOU. LOVE FROM ONE OF THEM.
        fenwick> There. You see? People have implied. For years, people have IMPLIED.
        * He folds it along its folds. It has clearly been folded a good many times already.
        fenwick> She does not say which one. I should like to send something back. Something a child would... something a daughter would like. She says she lives by the water. You seem to know everyone who lives by the water.`,
      close: T`
        * Wren looks at the boat. Then at you. Then very hard at the boat.
        wren> I do not know anything about any letter.
        ? It has your crayon on it. => wren> LOTS of people have got green.
        ? Of course not. => wren> Good. Because I do not. ...Did he like it?
        wren> They were all coming out in the sand. His letters. That slot does not go anywhere, it just goes OUTSIDE. Somebody had to.` },
    { h: 3, t: 'Nothing to sell', hook: 'I wonder if I might ask you a professional question. In confidence. How does one... sell something?', need: { jam: 3, candle: 3, soap: 2 }, task: 'Three jams, three candles and two soaps. Plain things. For a shelf.', gain: 'He sends you the customers he does not know what to do with. They have a great deal of money.', st: { foot: 0.06, price: 0.02 },
      open: T`
        * He lifts a very fine clock down off a shelf. It is made of cardboard. So is the shelf.
        fenwick> The window is real. I have always kept up the window. Behind that it is mostly paint.
        fenwick> People came in, the first week, and I was so afraid they would find the prices too low that they found them too high. And then nobody came in. And one cannot simply take down a sign that says "and Daughters".
        fenwick> I thought I might begin again. With jam.`,
      close: T`
        * He sets them out in a row, and puts his hand on the first jar, and takes it away again.
        * The bell goes. A small woman buys a candle. She says thank you, and she goes out. That is all that happens.
        fenwick> She said "thank you".
        ? They do that. => fenwick> Do they? All of them? And you have been keeping this to yourself?
        ? How much did you charge? => fenwick> I have no idea. I believe I gave her some money.` },
    { h: 4, t: '& Daughter', after: { wren: 3 }, hook: 'I am having the sign done. Stand there and tell me if it is straight. I cannot seem to look at it.', need: { oilskin: 1 }, task: 'An oilskin, yellow, in a small size. The old one has a hole in it.', gain: 'He pays you properly now, and tells everyone he always did. People do not haggle with a friend of the family.', st: { haggle: 0.08, enter: 0.06 }, keep: 'k_sign',
      open: T`
        * There is a ladder up against the emporium. The sign says FENWICK & DAUGHTER. There is a clean patch at the end, where an S was.
        fenwick> She came in for a stamp. She put her elbows on my counter and she said, "I am the one who writes back." And then she said, "You can stop doing nine now, if you like. It must hurt your hand."
        fenwick> There is a room at the back with a window over the harbour. It was only ever full of boxes. The boxes were only ever full of nothing.
        fenwick> She has a coat with a hole in it. I noticed. I notice coats.`,
      close: T`
        * Wren comes down the stairs of the emporium in the new oilskin, one at a time, so that it creaks.
        wren> It does not go with the wallpaper.
        fenwick> No. No, it does not, does it?
        * By the evening, he has taken down the wallpaper.` },
  ],
  marl: [
    { h: 1, t: 'The wick', hook: 'You find things. Do you ever find oil? Clean oil. The sea is not very good at clean.', need: { oil: 2 }, task: 'Two flasks of oil, for a lamp that does not light.', gain: 'She has blessed your lamp, or cleaned it. You see further in the dark.', st: { lamp: 0.2 },
      open: T`
        marl> I trim it at dusk. I fill it, I polish the glass, and I turn the key. Then I sit with it until morning. It has not lit since the flood.
        ? Then why do it? => marl> If you were a very long way out, and it came on, would you want to hear that nobody had been in?
        ? Two hundred years? => marl> It is not so many, if you do them one at a time.`,
      close: T`
        * She pours it in as though it might wake up. She turns the key. You both look at it.
        marl> There. That is tonight done.
        marl> People think faith is being sure. I am not sure of anything. I am just very, very punctual.` },
    { h: 2, t: 'What it was for', hook: 'You asked me once what a town with no ships wants with a light. You did not? You looked it.', need: { candle: 6 }, task: 'Six candles, for the stairs. She wants to show you something at the top.', gain: 'She has shown you the reef from above. You notice more on the way past.', st: { reach: 0.2, fineFind: 0.03 },
      open: T`
        marl> There is a mark at the top, cut in the rail. It has been there longer than I have. I should like you to stand in it.
        marl> I will need six candles, for the stairs. I know them in the dark. You would go through the third step.`,
      close: T`
        * There are two worn places in the stone at the top, side by side, where somebody stood. Your boots fit them.
        marl> There. Now look along the rail.
        * It does not point at the rocks, or the harbour mouth. It points straight down the slope, over the drowned roofs, at the place where the sea floor stops.
        marl> It is not to keep anybody off. It is a light in a shop window. It is so that somebody can see that you are open.` },
    { h: 3, t: 'Sister', after: { odile: 3 }, hook: 'You have been carrying soup. I have been wondering when I would be brave enough to mention the soup.', need: { rosewater: 1 }, at: 'odile', task: 'A bottle of rosewater, taken to Odile at the Drowned Bell. This time you can say who it is from.', gain: 'You are the only person in the town that they both talk to. People find your shop restful, and stay.', st: { patience: 0.1, more: 0.05 },
      open: T`
        marl> Everybody calls me Sister Marl. I have never belonged to an order. There was no church left to ask.
        marl> I came up out of the water with no pearl, and I had forgotten my name. I could only remember that I was somebody's sister. So I told them that, and they gave me a veil.
        marl> By the time I had worked out whose, it had been a year. And then it had been ten. It is a very stupid way to lose two hundred.
        ? She thinks that you are angry. => marl> With HER? I went out to find one thing. I came back without it. I could not look at her.
        ? It is eighty yards. => marl> Eighty-three.
        marl> She likes rosewater. She used to put it on the cat.`,
      close: T`
        * You put the bottle on the bar. Odile looks at it, and stops wiping the glass.
        odile> That is from her.
        ? Yes. => odile> She remembered about the cat.
        ? She is not angry. => odile> No. No, she never was any good at it.
        * She takes her apron off, puts it back on again, and goes to look for the good chairs.` },
    { h: 4, t: 'Lit', when: g => g.built.light, wait: 'She is waiting for the Light. There is something about it on the notice board.', hook: 'It is lit. You did that. Come up. There is something that I want you to see, before I get used to it.', need: null, gain: 'It sweeps your doorstep every night. The deep is kinder to you, and the Tall Guests come more often.', st: { safe: 0.25, calm: 0.1, lamp: 0.2 }, keep: 'k_wick',
      open: T`
        * The beam goes round, over the roofs, over the sand, over the black place past the Parish. Every time it crosses the black place, it catches on something.
        marl> There. And... there. Do you see? It is a line of light, very thin, standing up. It is a crack under a door. On its side. No. It is just a door.
        marl> It was not there last week. It is open about an inch.
        ? Something is looking out. => marl> Yes. I waved. I hope that was right.
        ? I am not ready. => marl> Nobody has asked you to be ready. It is only looking to see if you are in.
        * Your key is so warm that you have to take it out of your pocket.
        marl> Odile is bringing supper up. She says she will only stay a minute.` },
  ],
  wren: [
    { h: 1, t: 'Finders\' rules', hook: 'If you find a thing and I find a thing, we have to SWAP. It is a rule. I made it.', need: { seaglass: 5 }, task: 'Five bits of sea glass. No brown ones. All right, some brown ones.', gain: 'You know the rule about bubbles, and the rule about gulls. You dig up more.', st: { dig: 0.12, fineFind: 0.02 },
      open: T`
        wren> I have got a REALLY good thing. I am not telling you what. You have to swap for it without looking.
        ? What do you want for it? => wren> Five glass. I am doing a window.
        ? That is not how a shop works. => wren> It is how MINE works.`,
      close: T`
        * Wren counts them twice, holds each of them up to the sun, and puts them down in a row on the quay.
        wren> All right. The thing is, I know the RULES. One: bubbles in a line is only a worm. Bubbles in a RING is a chest. Two: if a gull is standing on something, it is good. Three: if it hums, leave it, it is somebody's.
        wren> That was the thing. You cannot give it back.` },
    { h: 2, t: 'Under the crane', hook: 'You can see where I live if you want. You have to duck. You ESPECIALLY have to duck.', need: { gansey: 1 }, task: 'Something warm. A gansey would go round Wren about twice.', gain: 'Wren keeps a look-out from the crane. The sea leaves you more, and you hear about it.', st: { wrack: 0.1 },
      open: T`
        * It is an upturned boat, behind the crane. There is a window made of sea glass. There is a shelf, with a shoe on it.
        wren> This is the kitchen, and this is ALSO the kitchen. That is the shoe. That is where the cat goes, when there is a cat.
        ? Is it cold? => wren> Only in the night.
        ? Who looks after you? => wren> I do. I am quite good at it.
        * There is one blanket. It is very neatly folded.`,
      close: T`
        * The sleeves hang down to the floor. Wren turns round twice, to see if it follows.
        wren> It has got ROOM in it. I can put my knees in.
        wren> Did somebody give you this one? When you were found?
        * You were given a bed, a shop and a bill. You think about it for a while.
        wren> I would have given you the shoe.` },
    { h: 3, t: 'Spelling', after: { fenwick: 2 }, hook: 'How do you spell "sincerely"? It is not for anything.', need: { paper: 2, ink: 1 }, task: 'Two sheets of paper and some ink. Crayon is "not for grown-up letters".', gain: 'Wren tells you what the children want before they want it. More people come in out of nosiness.', st: { enter: 0.05, foot: 0.06 },
      open: T`
        wren> I have got to do a proper one. He wrote to say what is my favourite dinner. He wrote NINE of them, all asking. I have had to have nine different dinners.
        ? You could tell him it is you. => wren> But then he would only have one. He thinks he has got nine. You cannot just take away eight of somebody's daughters.
        ? He made them up, you know. => wren> I KNOW that. So did I. I made up a dad, once, and he was a pirate, and he never wrote back at all.
        wren> I want to do it in ink. So that he knows I tried.`,
      close: T`
        * It takes all afternoon. There is ink on the boat, and on the shoe. It says:
        * DEAR FATHER. THERE IS ONLY REALLY ONE OF US. I AM SORRY. I LIKE PIE. SINSERELY, WREN (FROM THE QUAY).
        wren> Is it all right?
        ? It is the best letter I have ever read. => wren> You have not read very many. ...Is it though?
        ? Do you want me to take it? => wren> No. I am going to go in. I am going to put my elbows on the counter, like a customer.` },
    { h: 4, t: 'Everyone being in it', after: { fenwick: 4 }, hook: 'I finished it. It is of everybody. You have to say you like it even if you do not.', need: null, gain: 'It is stuck up where you can see it. The best things on the sand seem to end up in front of you.', st: { rare: 0.06, fineFind: 0.04, magnet: 0.4 }, keep: 'k_drawing',
      open: T`
        * It is a very large piece of wallpaper, with the wrong side out. On it is a door, standing up, wide open. In front of the door is a shop.
        wren> That is you. I did your head last because it is hard. That is me. That is my dad, he is doing his moustache. That is Odile AND Marl. That is a crab.
        wren> That is a boat. It is a shed.
        ? Who is that, behind the door? => wren> That is the customer. It has got its hat off, because it is polite. It is just waiting for you to say come in.
        ? Where is everybody going? => wren> We are not GOING. We are IN it. That is what it is called.
        * It has been signed at the bottom, in ink. Every single word of it is spelled right.` },
  ],
};
// When all nine are told.
export const SUPPER = { t: 'The long supper', gain: 'You have been given the keys to the town. There are no locks, but it is the thought. Everybody pays you a little more, and means it.', st: { price: 0.05, foot: 0.1, speed: 0.04 }, coin: 5000,
  open: T`
    * You come downstairs, and the shop is full. Nobody is buying anything. Somebody has pushed the shelves back and put all of the tables in a line.
    odile> Do not look like that. You shut early. We turned your sign round.
    quill> I should like it minuted that I was against the hats.
    * There are hats. Ivo's crabs have hats. There is a pie the size of a hatch cover, and Bettany is standing guard over it.
    pell> Forty-two on Tuesday. I am having a WONDERFUL time.
    sorrel> A hundred and six. It gets quicker, dear. Pass the beans.
    fenwick> A toast. To, ah... to the competition.
    wren> That is you.
    * There are nine of them, and ten places laid, and yours is at the head. There is an eleventh chair by the door, a little pulled out, and it is wet.
    marl> We thought that it might like to be asked.
    ? Sit down. => > Nobody says anything clever for the rest of the evening. It is the best evening you can remember. It is one of the only evenings you can remember. That is not why.
    ? Hold the door open for a minute. => > The tide comes up as far as the step, and stops there, and stays. It does not come in. It listens to all of the songs.` };

// ---- small talk ----
// By the season, by the weather, and by what sort of a day it has been.
export const SMALL = {
  quill: { 0: 'The Thaw. Eleven complaints about drips. Nine of them were from Ivo.', 1: 'In this heat the ink dries on the way to the paper. I am having to write quickly. I do not care for it.', 2: 'The leaves have got into the filing. I have filed them.', 3: 'The Still. The harbour owns one shovel. It is out on loan, to nobody we can find.', wet: 'Rain. I have marked it in the book. I mark it every time, and it has never once said thank you.', storm: 'No going out. That is not advice, I have a form for it.', fog: 'I cannot see the bell. I have to assume it.', snow: 'Somebody has written HELLO in the snow on my sill. On the third floor.', rich: 'I hear your till was ringing half of yesterday. I had to move my desk.', eve: 'It is tomorrow, in the square. I shall be holding the list. Somebody has to hold the list.', done: 'I have put a chair by the stove, by the way. If your page ever dries, you are welcome to come and watch.' },
  bettany: { 0: 'Mud. MUD. You cannot put a wall up in it, you can only put a wall down.', 1: 'Roof weather. I have been up there since four. I have gone the same colour as the tiles.', 2: 'Get your gutters done. I will not say it twice. Get your GUTTERS done.', 3: 'Wood goes quiet in the cold. You hit it and it does not even complain.', wet: 'Good. Now we will see who bought the cheap slates.', storm: 'Hear that? That is somebody\'s chimney, coming to see me about work.', fog: 'I walked into my own ladder. We have both apologised.', snow: 'Pretty. HEAVY. I am looking at your roof while I say that.', rich: 'You had a queue out of that door yesterday. You want a wider door. I am only saying.', eve: 'I put those poles up. If one of them comes down tomorrow, it was the wind.', done: 'I was out past the point by five. There is nothing there. It is WONDERFUL, there is miles of it.' },
  odile: { 0: 'They have all come out blinking. Every one of them wants soup, and not one of them wants to sit near a window.', 1: 'I have the doors open and the cellar shut. If you have anything cold in that shop, you will be a rich woman, man or diving suit.', 2: 'This is when they start telling the good stories. It takes about two mugs and one early night.', 3: 'Somebody asked me for ice yesterday. I pointed at the harbour.', wet: 'Rain on the roof is worth forty mugs a night to me. Let it come down.', storm: 'Stay near the fire, if you are staying. The Bell gets loud when it blows. The one down there, not us.', fog: 'Three strangers in last night. They sat by the wall. When it lifted, there were only two chairs wet.', snow: 'Mind the step. I said, mind the... Well, now you know about the step.', rich: 'They were in here last night showing each other what they had got from you. Like children.', eve: 'I am baking for tomorrow, and nobody is to come in the kitchen. I mean you. I mean everybody, but I am looking at you.', done: 'She comes down most nights now. She still says that she will only stay a minute.' },
  ivo: { 0: 'DRIPS! Do you know what a drip does to a flywheel? Neither did I! It is TERRIBLE!', 1: 'The forge is hot, and the street is hot, and I am the only cool thing in it.', 2: 'Leaves in the bellows. When I blow the fire up, it snows toast.', 3: 'Lick NOTHING. I tell the apprentice every year. I have not even got an apprentice. I am telling YOU.', wet: 'Rust weather. I have put a hat on the anvil.', storm: 'Every rod in the town is singing. Do you hear it? It is in F!', fog: 'Good day for fine work. Nothing to look at but the work.', snow: 'I shovelled my step, and then I shovelled the shovel. It is a slippery slope, my friend.', rich: 'I could HEAR your till. Second gear is a little dry. I will bring the can round.', eve: 'I have oiled something for tomorrow. I will not say what. You will know by how it does not squeak.', done: 'The little one has learned to use a file. It has filed my BENCH. I am so proud.' },
  pell: { 0: 'Coughs in the front room, sneezes in the back. I am having a lovely week.', 1: 'Everybody has been sitting in the sun. Everybody has come to show me. I keep a jar of something for it. It is mostly yoghurt.', 2: 'Mushroom season. I have a list on the door of those one may eat, and a longer list of those who have.', 3: 'People fall over at this time of year. One stands very still, at the window, with a bandage, and waits.', wet: 'Damp gets into the chest. It gets into everything, but the chest is where I can charge for it.', storm: 'My phials are all humming. I have written down which ones. Do not ask me why, just stand further off.', fog: 'Bring a jar. I am quite serious. It is very fresh today.', snow: 'I have had four people in who ate it. It is not even a nice colour.', rich: 'You were on your feet for eleven hours yesterday. I counted, from the window. Sit DOWN.', eve: 'I shall be judging nobody tomorrow, and noticing everything.', done: 'I found a second one. Grey. On the other side. They match.' },
  sorrel: { 0: 'Put it in the ground. Whatever it is. This is the week for it.', 1: 'Water at the ends of the day, not in the middle. You would not want a bath at noon in front of everybody.', 2: 'This is when you find out who was listening. The gourds were listening.', 3: 'They are not dead, dear, they are just not at home. Icecabbage is in. Knock for icecabbage.', wet: 'That is you saved a trip with the can. Say thank you. No, out loud.', storm: 'I have tied down everything that I was fond of.', fog: 'Fog tea likes this. Stand still in it and you can hear it drinking.', snow: 'It is a blanket. People complain, but you would complain if somebody took yours OFF.', rich: 'All those people in and out of your shop, and not one of them wiped their feet on my verge. You have a nice sort of customer.', eve: 'Tomorrow. I shall wear the other hat.', done: 'My knees hurt this morning. I lay there and thought, well, look at YOU, going along with everybody else.' },
  fenwick: { 0: 'The window display has a puddle in it. I have priced the puddle.', 1: 'I have been asked for a fan, a parasol and "anything with ice". I offered a mirror. One has to work with what one has.', 2: 'I do so enjoy a rich brown. It hides the bare places in the carpet.', 3: 'One keeps one\'s coat on indoors at this time of the year. It is a look. It is not the stove.', wet: 'Rain is wonderful for trade. They come in to get out of it. They do not buy anything, but they do come IN.', storm: 'I shall be under the counter. I mean, behind it. I shall be low down, behind it.', fog: 'One cannot see across the square. It might be that there is a queue. One prefers to think so.', snow: 'Do look at how it sits on the F. I have asked them not to touch it.', rich: 'I hear that you had a day. Yesterday. A DAY, they said. How nice that must be. How very, very nice.', eve: 'I shall look in tomorrow. I shall be wearing the waistcoat. You may tell people.', done: 'She has put the prices up in crayon. We have never sold so much. I am having the crayon framed.' },
  marl: { 0: 'The glass weeps on the inside at this time of year. I wipe its face.', 1: 'The nights are very short. I hardly sit down, and it is morning, and I have been no use to anybody.', 2: 'The geese go over just after dark. They all look down. I like to think it is to see who is in.', 3: 'This is when a light is worth something. I have been waiting for it all year.', wet: 'I like it on the lantern roof. It is like being thought about.', storm: 'There is somebody out in this. There always is. I will be up.', fog: 'On a night like this I ring as well. One ring a minute. It is good for the arms.', snow: 'It has made everything the same. You would not know which of these was a grave and which was a step.', rich: 'I could see your window from up there last night, with all of them in it. It was very warm to look at.', eve: 'I will come down for it. For an hour. The stairs are easier in that direction.', done: 'We have got as far as the second verse. She still comes in early.' },
  wren: { 0: 'If you stand in the BIGGEST puddle, it goes over the top. Then you have got two puddles.', 1: 'I slept on the quay. On PURPOSE. You can hear the fish.', 2: 'I have got four hundred and six leaves. Do not tread on them, they are in order.', 3: 'My breath is smoke. Yours comes out of the little holes. DO IT AGAIN.', wet: 'It is raining! There are worms! Do you want a worm?', storm: 'I am not scared. I am just standing near you because you are tall.', fog: 'I am a ghost. No, I am here. HERE. Over here.', snow: 'I did a snow one of you. I could not find a bucket, so it has got a real head. I mean a hat. It has got a HAT.', rich: 'I counted the people going in your shop, and I ran out of numbers that I like.', eve: 'It is TOMORROW! It is only one more sleep! I am not going to do the sleep!', done: 'I have got a bed with LEGS. It is the same as a boat, but it does not go anywhere, and I do not have to bail.' },
};
// What they say to each other, if you happen to be standing near.
export const GOSSIP = [
  ['ivo', 'pell', 'Is it supposed to do that?', 'Is WHAT supposed to do what?', 'My knee.', 'It is a knee, Ivo.'],
  ['ivo', 'pell', 'I could make you a new one.', 'A new what?', 'Anything!'],
  ['odile', 'quill', 'The usual?', 'I have not finished the last usual.'],
  ['odile', 'quill', 'You have ink on your ear.', 'It is a note. I did not have any paper.'],
  ['bettany', 'odile', 'Your chimney is leaning.', 'So are half my customers.'],
  ['bettany', 'odile', 'What is the pie?', 'Hot.'],
  ['fenwick', 'quill', 'Is there any post?', 'There is no post, Mr Fenwick.', 'No. Quite. I shall look in tomorrow.'],
  ['fenwick', 'quill', 'Is the tide on time?', 'It is the only one of us that is.'],
  ['wren', 'quill', 'What does that say?', 'It says that small persons are not to sit on the bell.', 'It is a very SHORT sign for that.'],
  ['wren', 'fenwick', 'Is that a real gold watch?', 'It is a real watch. It is a real GOLD-COLOURED watch.'],
  ['wren', 'fenwick', 'Have you got any daughters in?', 'They are away at present.', 'All of them?', '...All of them.'],
  ['sorrel', 'marl', 'You are looking pale, dear.', 'I live in a lighthouse.', 'Even so.'],
  ['sorrel', 'marl', 'Is it going to rain?', 'Yes.', 'Did HE tell you?', 'My hip told me.'],
  ['sorrel', 'pell', 'What is good for a cough?', 'Not eating what I told you not to eat.'],
  ['pell', 'odile', 'He is to have no more grog.', 'Who is?', 'I will leave that to your judgement.'],
  ['bettany', 'ivo', 'That bracket you made me.', 'Strong, eh?', 'The wall came off it.'],
  ['bettany', 'ivo', 'Can you do me two hundred brass nails?', 'For a shed?', 'It is a FANCY shed.'],
  ['marl', 'quill', 'Is it still wet?', 'It is still wet.'],
  ['quill', 'bettany', 'Have you a permit for that?', 'For a SHED?'],
  ['quill', 'bettany', 'That quay was straight when I was a boy.', 'It was straight on Monday.'],
  ['wren', 'bettany', 'Can I have a nail?', 'What for?', 'To HAVE.'],
  ['wren', 'ivo', 'What does that bit do?', 'It stops the other bits.'],
  ['wren', 'sorrel', 'Can you eat that one?', 'Once, dear.'],
  ['fenwick', 'sorrel', 'I wonder what one feeds a fern.', 'What have you been feeding it?', 'Compliments.'],
  ['odile', 'marl', 'You are thin.', 'You are loud.', 'Come in, then.'],
  ['fenwick', 'bettany', 'What would a new sign cost?', 'How many letters?', 'Fewer than before.'],
  ['pell', 'quill', 'You should walk more.', 'I should sit more. I have a great deal to sit at.'],
];
// ---- where they are, and when ----
// [from this hour, a place or two to stand, which way they face, what it looks like they are doing, how to hold themselves]. 'in' is indoors, somewhere.
// f: faces. 0 is toward you, 3.14 is away.
export const HOURS = {
  quill: [[7.5, [[53, 47]], -2, 'Setting the harbour clock by the bell', 'write'], [9, [[35, 55], [39, 56]], 0, 'Counting the gulls, for the record', 'write'], [11, 'office', 0, 'At his ledgers'], [13, [[45, 52], [46, 51]], 0, 'Eating a sandwich by the hour', 'eat'], [14, [[33, 60], [30, 59]], 0, 'Measuring the tide with a stick', 'write'], [16, 'office', 0, 'At his ledgers'], [18.5, 'tavern', 0, 'Having half a glass of something'], [20.5, 'home']],
  bettany: [[7.5, [[16, 51], [20, 51]], 0, 'Sawing something in half', 'work'], [10, [[34, 54], [38, 56]], 0, 'Looking at the quay as though it owes her money', 'grump'], [12, [[69, 53], [73, 53]], 3.14, 'Judging your roof', 'grump'], [13, 'tavern', 0, 'Having a pie'], [14, [[92, 51], [89, 53]], 3.14, 'Knocking on other people\'s walls', 'work'], [16, [[17, 51]], 0, 'Doing something behind a sheet', 'work'], [18.5, 'tavern', 0, 'Having the other pie'], [20.8, 'home']],
  odile: [[7.5, [[28, 51]], 0, 'Sweeping the step', 'sweep'], [9.5, [[57, 45], [55, 43]], 1.2, 'Being particular about onions at the market', 'carry:pearlonion'], [11, 'home', 0, 'Behind the bar'], [15, [[33, 56]], 0, 'Looking at the sea with her arms folded', 'grump'], [15.8, 'home', 0, 'Behind the bar'], [24, 'home']],
  ivo: [[7.5, [[97, 51]], 0, 'Hitting something, and then listening to it', 'work'], [10, [[48, 57], [46, 58]], 0, 'Oiling the crane', 'work'], [12, 'smith', 0, 'At the forge'], [14, [[82, 57], [86, 56]], 0, 'Waiting at the top of the steps, with a key in his pocket', 'look'], [15.5, [[102, 53]], 1.3, 'Arguing with a downpipe', 'work'], [17, 'smith', 0, 'At the forge'], [19, 'tavern', 0, 'Telling the lamp about bearings'], [21, 'home']],
  pell: [[8, [[108, 51]], 0, 'Waiting for somebody to fall over', 'grump'], [10, [[102, 54]], -1.3, 'Taking somebody\'s pulse without asking', 'write'], [11.5, 'pell', 0, 'In with a patient'], [14, [[60, 47], [58, 47]], 0.6, 'Testing the pump water, and making a face', 'write'], [15.5, [[88, 56]], 0, 'Collecting things off the wall in a jar', 'carry:urchin'], [17, 'pell', 0, 'Labelling'], [20.4, 'home']],
  sorrel: [[7.5, [[28, 38], [31, 38]], 0, 'Talking to a hedge', 'sweep'], [10, [[46, 20], [46, 21]], 0, 'Up on the heath, picking something she should not', 'carry:mushroom'], [12.5, 'sorrel', 0, 'Potting on'], [14.5, [[49, 43]], 0, 'Setting out the flower cart', 'carry:rose'], [16.5, [[62, 53], [64, 54]], 3.14, 'Looking over your fence at your beds', 'look'], [18, 'sorrel', 0, 'Asleep in a chair'], [20.2, 'home']],
  fenwick: [[8.5, [[52, 39], [54, 39]], 3.14, 'Polishing the F', 'sweep'], [10.5, [[66, 53], [72, 53]], 3.14, 'Not looking in your window', 'look'], [12, 'fenwick', 0, 'In his emporium'], [14, [[44, 50], [42, 51]], 0, 'Asking if there is any post', 'carry:paper'], [15, 'fenwick', 0, 'In his emporium'], [17.5, [[50, 57], [52, 57]], 0, 'Watching the boats come in. There are no boats', 'look'], [19, 'home']],
  marl: [[8, [[118, 53], [116, 52]], 0, 'Shaking out a cloth', 'sweep'], [10.5, [[110, 55]], 0, 'Watching the water, with her lips moving', 'look'], [12.5, 'light', 0, 'On the stairs'], [15, [[87, 55], [90, 55]], -1.4, 'Walking as far as the corner, and no further', 'look'], [16.5, [[114, 54]], -1.5, 'Looking at the tavern', 'look'], [17.5, 'home', 0, 'Trimming the wick']],
  wren: [[7, [[41, 58], [44, 58], [38, 58]], 0, 'Seeing what the night brought', 'dig'], [9.5, [[49, 50], [54, 51], [47, 47]], 0, 'Being a horse', 'hop'], [11, [[70, 53], [75, 55]], 3.14, 'Breathing on your window and drawing in it', 'look'], [12.5, [[61, 52], [57, 55]], 0, 'Following a crab, at a distance', 'dig'], [14.5, [[36, 57], [53, 57]], 0, 'Fishing, without a hook, so as not to upset anybody', 'look'], [16.5, [[52, 45], [48, 46], [53, 49]], 0, 'Chasing the hand of the clock', 'hop'], [18.5, [[47, 58]], 0, 'Watching for the seal', 'look'], [19.6, 'home']],
};
// Wet days, and after the things that change where a person wants to be.
export const WETDAY = { quill: [[8, 'office', 0, 'Doing the wet-weather forms'], [15, [[53, 47]], -2, 'Standing by the bell in the rain, because somebody has to', 'grump'], [16.5, 'office', 0, 'Drying out'], [20.5, 'home']], bettany: [[8, 'home', 0, 'Listening for leaks'], [13, 'tavern', 0, 'Waiting for it to stop'], [20, 'home']], wren: [[7.5, [[45, 50], [50, 53], [54, 49]], 0, 'Jumping in things', 'hop'], [12, [[70, 53]], 3.14, 'Dripping on your step', 'look'], [14, [[41, 56], [55, 55]], 0, 'Racing two raindrops', 'hop'], [17.5, 'home']] };
export const LATER = {
  odile: { 4: [[7.5, [[28, 51]], 0, 'Sweeping the step, and singing', 'sweep'], [9.5, [[57, 45], [55, 43]], 1.2, 'Being particular about onions at the market', 'carry:pearlonion'], [11, 'home', 0, 'Behind the bar'], [15, [[112, 53]], 1.4, 'Taking her sister something hot', 'carry:chowder'], [16.2, 'home', 0, 'Behind the bar'], [24, 'home']] },
  marl: { 4: [[8, [[118, 53], [116, 52]], 0, 'Shaking out a cloth', 'sweep'], [10.5, [[110, 55]], 0, 'Watching the water, and humming', 'look'], [12.5, 'light', 0, 'On the stairs'], [15, [[113, 53]], -1.4, 'Waiting for the soup', 'look'], [17, 'tavern', 0, 'Staying for a minute'], [20.5, 'home', 0, 'Up with the Light']] },
  bettany: { 4: [[7.5, 'home', 0, 'Out past the point, in a shed'], [9.5, [[34, 58], [31, 60]], 0, 'Tying up', 'work'], [11.5, [[69, 53], [73, 53]], 3.14, 'Judging your roof', 'grump'], [13, 'tavern', 0, 'Having a pie'], [14, [[16, 51], [20, 51]], 0, 'Drawing another shed', 'write'], [18.5, 'tavern', 0, 'Telling them about it'], [20.8, 'home']] },
  ivo: { 4: [[7.5, [[97, 51]], 0, 'Making very small shoes', 'work'], [10, [[48, 57], [46, 58]], 0, 'Oiling the crane, with help', 'work'], [12, 'smith', 0, 'At the forge'], [14, [[82, 57], [86, 56]], 0, 'Taking the family down to paddle', 'look'], [16, 'smith', 0, 'At the forge'], [19, 'tavern', 0, 'Showing everybody the shoes'], [21, 'home']] },
  fenwick: { 4: [[8.5, [[52, 39], [54, 39]], 3.14, 'Admiring the sign', 'look'], [10.5, [[66, 53], [72, 53]], 3.14, 'Looking in your window, quite openly', 'look'], [12, 'fenwick', 0, 'Serving'], [15.5, [[49, 56], [51, 56]], 0, 'Being shown a crab', 'look'], [17, 'fenwick', 0, 'Making a pie, badly'], [19, 'home']] },
  wren: { 4: [[7.5, [[41, 58], [44, 58], [38, 58]], 0, 'Seeing what the night brought', 'dig'], [9.5, [[55, 38], [50, 39]], 0, 'Minding the shop, from the outside', 'hop'], [11, [[70, 53], [75, 55]], 3.14, 'Breathing on your window and drawing in it', 'look'], [12.5, [[61, 52], [57, 55]], 0, 'Following a crab, at a distance', 'dig'], [15.5, [[48, 56], [52, 56]], 0, 'Showing her dad a crab', 'hop'], [17, 'fenwick', 0, 'Having tea at a TABLE'], [24, 'home']] },
};
