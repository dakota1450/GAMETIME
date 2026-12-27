// What came last. A recipe is remembered by its number, so new ones go on the end, and stay in the order they were thought of.
import { BOXR } from 'slackwater/boxr.js';
import { craftItems } from 'slackwater/crafts.js';
export function lateItems({ I, P, M, R, N, PLANS, ITEMS, OBJ }) {
  R('bench', 'cradle9', { plank: 8, brass: 4, cotton: 2 }, 0, { plan: 'cradle9' });
  for (let k = 0; k < BOXR; k++) R('packer', 'plank', {}, 60, { know: 1, design: 100 + k });
  craftItems({ I, M, R, ITEMS, PLANS });
}
