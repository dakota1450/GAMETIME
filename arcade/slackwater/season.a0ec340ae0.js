// The year. Four seasons of a week each, and every season ends on the spring tide with the whole town in the square.
export const WEEK = 7, YEAR = 28;
export const seasonOf = day => Math.floor((Math.max(1, day) - 1) / WEEK) % 4, dayIn = day => (Math.max(1, day) - 1) % WEEK + 1, yearOf = day => Math.floor((Math.max(1, day) - 1) / YEAR) + 1;
export const festDay = day => dayIn(day) === WEEK;
// sky: how often each weather. want: what sells a little better all season. sun, sky: what the light is multiplied by. dusk: hours the evening comes early.
// lit: what lies about on the ground, two colours and how much. pal: the four soils recut. leaf, tuft, ling: what green things are multiplied by.
export const SEASONS = [
  { id: 'thaw', name: 'Thaw', line: 'Everything drips. Things push up through the mud to see who is still here.', want: ['cloth', 'tool'], wantT: 'Clothes and useful things', sky: [['clear', 38], ['grey', 20], ['rain', 28], ['fog', 8], ['storm', 6]],
    sun: [1, 1.02, 1], light: [0.98, 1.03, 1.02], dusk: 0, leaf: [1.02, 1.16, 0.9], tuft: [0.94, 1.08, 0.9], ling: [1.05, 1.1, 1.05], lit: [0xf4dce4, 0xf0d878, 0.055],
    pal: { turf: [0x2c4543, 0x47664e, 0x748a54, 0xd2d088], heather: [0x3d394b, 0x585a57, 0x75785e, 0xdcb4c2], dirt: [0x443848, 0x65525e, 0x86706c, 0xb8a084] } },
  { id: 'glare', name: 'Glare', line: 'The sun comes straight up out of the water and stands there. Nobody wears a coat but you.', want: ['drink', 'toy'], wantT: 'Drinks and toys', sky: [['clear', 70], ['grey', 12], ['rain', 6], ['fog', 4], ['storm', 8]],
    sun: [1.16, 1.08, 0.92], light: [1.06, 1.03, 0.98], dusk: -0.7, leaf: [1.05, 1.02, 0.8], tuft: [1.16, 1.02, 0.74], ling: [1.12, 1, 1], lit: [0xe8cc80, 0xf4ead0, 0.035],
    pal: { turf: [0x443f42, 0x676349, 0x8e8452, 0xd8c078], heather: [0x493a48, 0x6b5352, 0x8c6b62, 0xd89aa6], dirt: [0x50404a, 0x765d58, 0x977b68, 0xc8a880] } },
  { id: 'rust', name: 'Rust', line: 'The hill goes the colour of an old boiler and comes down one leaf at a time.', want: ['food', 'fuel'], wantT: 'Food, and anything that burns', sky: [['clear', 30], ['grey', 24], ['rain', 16], ['fog', 20], ['storm', 10]],
    sun: [1.12, 0.94, 0.76], light: [1.04, 0.98, 0.95], dusk: 0.7, leaf: [2.1, 0.92, 0.46], tuft: [1.45, 0.92, 0.6], ling: [1.3, 0.8, 0.66], lit: [0xc85c30, 0xe0a040, 0.15],
    pal: { turf: [0x40353e, 0x644a46, 0x876444, 0xd49e56], heather: [0x42303f, 0x613f45, 0x834f46, 0xd08452], dirt: [0x483440, 0x6c4e52, 0x906a60, 0xc89a70] } },
  { id: 'still', name: 'Still', line: 'The harbour goes quiet and white. You can hear a spoon put down across the square.', want: ['light', 'remedy'], wantT: 'Lamps and remedies', sky: [['clear', 30], ['grey', 18], ['snow', 38], ['fog', 8], ['storm', 6]],
    sun: [0.86, 0.94, 1.1], light: [0.94, 1, 1.12], dusk: 1.5, leaf: [0.82, 0.92, 1.05], tuft: [1.0, 0.96, 1.0], ling: [0.8, 0.8, 0.95], lit: [0xe8f0fa, 0xb8c8e0, 0.03], snow: 1,
    pal: { turf: [0x38424e, 0x55636a, 0x7e8a86, 0xc8d0cc], heather: [0x3c3a50, 0x565468, 0x7a768a, 0xb8b4cc], dirt: [0x40384a, 0x5c5060, 0x7c6e78, 0xb0a4a8] } },
];
export const S = day => SEASONS[seasonOf(day)];
export const ORD = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Last'];
export const dateOf = day => `${ORD[dayIn(day)]} of ${S(day).name}`;

// When each thing likes to be in the ground. What is not here does not mind.
export const LIKES = {
  samphire: [0, 1], seakale: [0, 3], pearlonion: [0, 2], barley: [1, 2], bottlebean: [1], gourd: [2], saltapple: [2], krakenroot: [2, 3], rose: [0, 1], mint: [0, 1], daisy: [0, 1], eelvine: [1, 2],
  tealeaf: [0, 1], teafog: [0, 2], teasalt: [1], teasilver: [0], teanight: [2, 3], cofshore: [1, 2], cofheath: [2], coflight: [1], cofdeep: [2, 3],
  hops: [0, 1], tideberry: [0], inkwort: [0, 1], quayvine: [1, 2], cacao: [1, 2], sailcotton: [1], glarebloom: [1], ember: [1, 2], beet: [2, 0], buoygourd: [2], cellarcap: [2, 3], icecabbage: [3], stillbell: [3], firelime: [1, 2], bluerose: [0, 1], moonmelon: [2, 3], breadvine: [1, 2],
};
// 1: this is its season. 0: it will do. -1: it would rather not. Under glass, or by a stove, it is always its season.
export const suits = (crop, day, warm) => { const L = LIKES[crop]; if (warm || !L) return 1; const s = seasonOf(day); return L.includes(s) ? 1 : s === 3 || L.length < 2 ? -1 : 0; };
export const likesText = crop => { const L = LIKES[crop]; return L ? L.map(i => SEASONS[i].name).join(' and ') : 'any time of year'; };
