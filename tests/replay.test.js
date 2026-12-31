import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, endTurn, chooseEvent } from '../js/engine/turn.js';
import { aiTurn } from '../js/engine/ai.js';
import { serialize, deserialize } from '../js/engine/save.js';
import { playback } from '../js/engine/replay.js';
import { end } from '../js/engine/victory.js';
import { regionsOf } from '../js/engine/state.js';

const season = g => { while (g.pending.length) chooseEvent(g, 0); aiTurn(g, g.side); endTurn(g); };
const matchesMap = (g, frame) => {
  assert.deepEqual(Object.keys(frame.owner).filter(id => frame.owner[id] === 'USA').sort(), regionsOf(g, 'USA').sort());
  assert.deepEqual(frame.armies.map(a => [a.id, a.region]), g.armies.map(a => [a.id, a.region]));
};

test('a whole war is recorded from the first season to the final map, and stays small', () => {
  for (const side of ['USA', 'CSA']) {
    let g = createGame({ side, seed: 7 });
    while (!g.over) { season(g); g = deserialize(serialize(g)); }
    const P = playback(g);
    assert.equal(P.partial, false);
    assert.equal(P.frames[0].season, 0);
    assert.equal(P.frames.at(-1).season, g.over.turn);
    matchesMap(g, P.frames.at(-1));
    assert.ok(JSON.stringify(g.replay).length < 30000, `${JSON.stringify(g.replay).length} characters`);
  }
});

test('a war that ends in the middle of a season still shows that season', () => {
  const g = createGame({ side: 'USA', seed: 3 });
  season(g);
  g.armies[0].region = 'KY';
  end(g, 'USA', 'test');
  const last = playback(g).frames.at(-1);
  assert.equal(last.season, 1);
  assert.equal(last.mine, true);
  matchesMap(g, last);
});

test('an older save opens: no record means no playback, a part record says so', () => {
  const g = createGame({ side: 'CSA', seed: 5 });
  season(g);
  const old = JSON.parse(serialize(g));
  delete old.replay;
  const loaded = deserialize(JSON.stringify(old));
  assert.deepEqual(loaded.replay, []);
  end(loaded, 'CSA', 'test');
  assert.equal(playback(loaded), null);
  loaded.over = null;
  season(loaded);
  if (!loaded.over) end(loaded, 'CSA', 'test');
  assert.equal(playback(loaded).partial, true);
});
