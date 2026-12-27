// A machine remembers what it is making by the number of the recipe, and the numbers move when a new recipe turns up in the middle.
// So a save also says, in words, what each of its numbers meant, and they are all put right when it is opened.
import { RECIPES } from 'slackwater/items.js';
const word = r => r.design !== undefined ? 'design ' + r.design : `${r.at} ${r.out} ${Object.keys(r.in).sort().join('+')}`;
// every place in a save where there is a recipe's number: give it to f, and put back what f says
function each(s, f) {
  const objs = (s.world?.mine || []).map(e => Array.isArray(e) ? e[e.length - 1] : e).filter(o => o && typeof o === 'object'), fix = L => L.map(f).filter(i => i !== null);
  for (const o of objs) { if (Array.isArray(o.q)) o.q = fix(o.q); if (typeof o.auto === 'number') { const i = f(o.auto); if (i === null) delete o.auto; else o.auto = i; } if (Array.isArray(o.ord)) o.ord = o.ord.filter(e => (e.i = f(e.i)) !== null); }
  if (Array.isArray(s.pins)) s.pins = fix(s.pins); if (Array.isArray(s.jobs9)) s.jobs9 = s.jobs9.filter(j => (j.i = f(j.i)) !== null);
}
export function wordsFor(s) { const W = {}; each(JSON.parse(JSON.stringify({ world: { mine: s.world?.mine }, pins: s.pins, jobs9: s.jobs9 })), i => { if (RECIPES[i]) W[i] = word(RECIPES[i]); return i; }); return W; }
export function rekey(s) {
  if (!s.words) { if (s.v !== 6) return s; const a = RECIPES.findIndex(r => r.out === 'stand9') + 1, z = RECIPES.findIndex(r => r.out === 'cradle9'); each(s, i => i < a ? i : i === a ? z : i - 1); return s; } // for one evening there was a cradle in the way
  let by = null; each(s, i => { const w = s.words[i]; if (w === undefined || (RECIPES[i] && word(RECIPES[i]) === w)) return RECIPES[i] ? i : null; by ||= new Map(RECIPES.map(r => [word(r), r.i])); return by.get(w) ?? null; }); return s;
}
