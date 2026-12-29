import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, endTurn, chooseEvent } from '../js/engine/turn.js';
import { suggest, doSuggestion } from '../js/engine/suggest.js';
import { visibleSet } from '../js/engine/vision.js';

test('suggest moves plans a season without changing the game', () => {
  const g = createGame({ side: 'CSA', seed: 11 });
  while (g.pending.length) chooseEvent(g, 0);
  const before = JSON.stringify(g);
  const S = suggest(g);
  assert.equal(JSON.stringify(g), before, 'planning must not touch the real game');
  assert.ok(S.length > 0);
  assert.ok(S.every(s => typeof s.text === 'string' && Array.isArray(s.steps)));
});

test('suggestions can be carried out, and they only use armies you can see', () => {
  for (const side of ['USA', 'CSA']) {
    const g = createGame({ side, seed: 21 });
    for (let t = 0; t < 4 && !g.over; t++) {
      while (g.pending.length) chooseEvent(g, 0);
      const V = visibleSet(g, side);
      for (const s of suggest(g)) {
        if (s.kind === 'attack') assert.ok(V.has(s.to), 'never attacks a region you cannot see');
        const r = doSuggestion(g, s);
        if (!r.ok) assert.fail(`${s.text}: ${r.error}`);
        if (g.over) break;
      }
      endTurn(g);
    }
  }
});
