import { newGame } from './state.js';
import { GENERALS } from '../data/generals.js';

// Saves are plain JSON. Fields added in later versions are filled from a fresh game so old saves still load.
export function serialize(state) { return JSON.stringify(state); }
export function deserialize(text) {
  const saved = JSON.parse(text);
  const base = newGame({ side: saved.side, difficulty: saved.difficulty, seed: 1 });
  for (const k of Object.keys(base)) if (saved[k] === undefined) saved[k] = base[k];
  for (const id of Object.keys(base.gens)) {
    // A general added since this war was saved: he may already be due, or already dead.
    if (!saved.gens[id]) {
      const g = GENERALS[id];
      if ((g.fate && g.fate.turn < saved.turn) || (g.gone && g.gone.turn < saved.turn)) base.gens[id].status = 'dead';
      else if (g.from <= saved.turn) base.gens[id].status = 'pool';
    }
    saved.gens[id] = { ...base.gens[id], ...(saved.gens[id] || {}) };
  }
  return saved;
}
