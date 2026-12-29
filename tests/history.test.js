import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../js/engine/turn.js';
import { pool } from '../js/engine/state.js';
import { serialize, deserialize } from '../js/engine/save.js';

test('1864 starts with its seconds-in-command in place and out of the free pool', () => {
  const s = createGame({ side: 'USA', seed: 1, start: 1864 });
  for (const [lead, second] of [['grant', 'meade'], ['sherman', 'mcpherson'], ['lee', 'stuart']]) {
    assert.equal(s.armies.find(a => a.gen === lead).second, second);
    assert.equal(s.gens[second].status, 'second');
    assert.ok(![...pool(s, 'USA'), ...pool(s, 'CSA')].includes(second));
  }
  assert.equal(s.armies.find(a => a.region === 'SHN' && a.side === 'CSA').gen, 'breckinridge');
  assert.equal(s.armies.filter(a => a.side === 'USA').reduce((t, a) => t + a.men, 0), 168);
});

test('an old save without the newer generals still loads with them', () => {
  const load = start => {
    const s = createGame({ side: 'USA', seed: 1, start });
    for (const a of s.armies) {
      if (['curtis', 'mcpherson', 'breckinridge'].includes(a.gen)) a.gen = null;
      if (a.second === 'mcpherson') a.second = null;
    }
    for (const id of ['curtis', 'mcpherson', 'breckinridge']) delete s.gens[id];
    return deserialize(serialize(s));
  };
  const early = load(1861);
  assert.equal(early.gens.curtis.status, 'future');
  assert.equal(early.gens.mcpherson.status, 'future');
  const late = load(1864); // already past the season they arrive
  for (const id of ['curtis', 'mcpherson', 'breckinridge']) assert.equal(late.gens[id].status, 'pool');
});
