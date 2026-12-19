// Seeded random numbers, kept in the game state so saved games replay the same way.
export function rand(state) {
  let t = (state.rng = (state.rng + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const between = (state, lo, hi) => lo + (hi - lo) * rand(state);
export const chance = (state, p) => rand(state) < p;
