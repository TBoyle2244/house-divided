import { RULES } from './rules.js';
import { keysHeld, SIDE_NAME } from './state.js';

// Sets state.over when the war is decided. Returns the result or null.
export function checkVictory(state) {
  if (state.over) return state.over;
  const U = state.sides.USA.will, C = state.sides.CSA.will;
  if (C <= 0 && U <= 0) return end(state, 'USA', 'Both nations are exhausted, but the Union holds together and the Confederacy collapses.');
  if (C <= 0) return end(state, 'USA', 'The Confederacy\'s will to fight is gone. Its armies surrender and the Union is restored.');
  if (U <= 0) return end(state, 'CSA', 'The North gives up the war. The Union accepts Southern independence. (What-if)');
  return null;
}

// Spring 1865 ends the game: the Union must hold Richmond or enough key objectives.
export function finalVerdict(state) {
  const keys = keysHeld(state, 'USA');
  if (state.owner.RIC === 'USA' || keys.length >= RULES.keysToWin) {
    return end(state, 'USA', `By spring 1865 the Union holds ${keys.length} of 7 key objectives${state.owner.RIC === 'USA' ? ', Richmond among them' : ''}. The Confederacy surrenders.`);
  }
  return end(state, 'CSA', `By spring 1865 the Union holds only ${keys.length} of 7 key objectives. A tired North agrees to a peace that leaves the Confederacy standing. (What-if)`);
}

export function end(state, winner, why) {
  state.over = { winner, why, turn: state.turn };
  state.log.unshift({ turn: state.turn, text: `${SIDE_NAME[winner]} wins. ${why}`, kind: 'end' });
  return state.over;
}
