// Computer plays both sides many times. Usage: node tools/sim.mjs [games] [side] [easy|normal|hard]
import { createGame, endTurn } from '../js/engine/turn.js';
import { aiTurn } from '../js/engine/ai.js';
import { chooseEvent } from '../js/engine/turn.js';
import { keysHeld } from '../js/engine/state.js';
const N = +process.argv[2] || 200, side = process.argv[3] || 'USA', difficulty = process.argv[4] || 'normal';
const out = { USA: 0, CSA: 0 }, why = {}, ends = [];
let lens = 0, keys = 0;
for (let i = 0; i < N; i++) {
  const s = createGame({ side, difficulty, seed: 1000 + i });
  while (!s.over) {
    while (s.pending.length) chooseEvent(s, 0);
    aiTurn(s, side);
    endTurn(s);
  }
  out[s.over.winner]++;
  const k = s.over.why.slice(0, 40); why[k] = (why[k] || 0) + 1;
  lens += s.over.turn; keys += keysHeld(s, 'USA').length;
  if (i < 3) console.log(s.over, s.sides.USA.will, s.sides.CSA.will, keysHeld(s,'USA'), s.armies.map(a=>`${a.side} ${a.region} ${a.men}`).join(', '));
}
console.log(out, why, 'avg end turn', (lens / N).toFixed(1), 'avg union keys', (keys / N).toFixed(1));
