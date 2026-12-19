import { newGame } from './state.js';

// Saves are plain JSON. Fields added in later versions are filled from a fresh game so old saves still load.
export function serialize(state) { return JSON.stringify(state); }
export function deserialize(text) {
  const saved = JSON.parse(text);
  const base = newGame({ side: saved.side, difficulty: saved.difficulty, seed: 1 });
  for (const k of Object.keys(base)) if (saved[k] === undefined) saved[k] = base[k];
  for (const id of Object.keys(base.gens)) saved.gens[id] = { ...base.gens[id], ...(saved.gens[id] || {}) };
  return saved;
}
