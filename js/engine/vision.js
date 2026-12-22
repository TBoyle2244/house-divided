import { REGIONS, neighbors } from '../data/regions.js';
import { GENERALS } from '../data/generals.js';
import { RULES } from './rules.js';
import { armiesOf } from './state.js';

// Fog of war: the regions where a side can see enemy armies.
// Your regions see next door; your armies see farther; cavalry generals see farther still.
export function visibleSet(state, side) {
  const seen = new Set();
  const spread = (start, range) => {
    let ring = [start];
    seen.add(start);
    for (let i = 0; i < range; i++) {
      const next = [];
      for (const r of ring) for (const n of neighbors(r)) if (!seen.has(n)) { seen.add(n); next.push(n); }
      for (const r of ring) for (const n of neighbors(r)) if (!next.includes(n)) next.push(n);
      ring = next;
    }
  };
  for (const id of Object.keys(REGIONS)) if (state.owner[id] === side) spread(id, RULES.vision.region);
  for (const a of armiesOf(state, side)) {
    const cav = [a.gen, a.second].some(g => g && GENERALS[g].trait === 'cavalry');
    spread(a.region, cav ? RULES.vision.cavalry : RULES.vision.army);
  }
  return seen;
}
