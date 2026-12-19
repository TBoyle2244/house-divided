import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, endTurn, chooseEvent } from '../js/engine/turn.js';
import { aiTurn } from '../js/engine/ai.js';

// The computer plays both sides. History: the Union won, in spring 1865.
test('computer-vs-computer wars look like history: the Union usually wins, late', () => {
  const N = 60; let usa = 0, turns = 0;
  for (let i = 0; i < N; i++) {
    const s = createGame({ side: 'USA', seed: 9000 + i });
    while (!s.over) { while (s.pending.length) chooseEvent(s, 0); aiTurn(s, 'USA'); endTurn(s); }
    if (s.over.winner === 'USA') usa++;
    turns += s.over.turn;
  }
  assert.ok(usa / N >= 0.55 && usa / N <= 0.97, `Union won ${usa} of ${N}`);
  assert.ok(turns / N >= 11, `wars end on average in season ${turns / N}`);
});
