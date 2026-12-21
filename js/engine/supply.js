import { REGIONS, neighbors } from '../data/regions.js';

// A region is in supply if a chain of your own regions links it to your home territory
// (regions your side held in 1861). The Union navy also supplies any port it holds.
export function suppliedSet(state, side) {
  const src = Object.keys(REGIONS).filter(id => state.owner[id] === side && (REGIONS[id].owner === side || (side === 'USA' && REGIONS[id].port)));
  const seen = new Set(src), q = [...src];
  while (q.length) {
    const r = q.shift();
    for (const n of neighbors(r)) if (!seen.has(n) && state.owner[n] === side) { seen.add(n); q.push(n); }
  }
  return seen;
}
export const isSupplied = (state, side, region) => suppliedSet(state, side).has(region);
