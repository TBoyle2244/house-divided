import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS, EDGES } from '../js/data/regions.js';
import { MAP_W, MAP_H, BORDERS, LAND, WEST_VIRGINIA, WEST_VIRGINIA_FROM } from '../js/data/basemap.js';
import { newGame, seasonName } from '../js/engine/state.js';
import { mapSVG } from '../js/ui/map.js';

test('regions have room for a finger and stay on the map', () => {
  const all = Object.entries(REGIONS);
  for (const [a, A] of all) {
    assert.ok(A.x >= 16 && A.x <= MAP_W - 16 && A.y >= 20 && A.y <= MAP_H - 28, a);
    for (const [b, B] of all) if (a < b) assert.ok(Math.hypot(A.x - B.x, A.y - B.y) > 35, `${a} and ${b} are too close`);
  }
});

test('no road runs through a region it does not stop at', () => {
  for (const [a, b] of EDGES) for (const [c, C] of Object.entries(REGIONS)) if (c !== a && c !== b) {
    const A = REGIONS[a], B = REGIONS[b], dx = B.x - A.x, dy = B.y - A.y, u = Math.max(0, Math.min(1, ((C.x - A.x) * dx + (C.y - A.y) * dy) / (dx * dx + dy * dy)));
    assert.ok(Math.hypot(C.x - A.x - u * dx, C.y - A.y - u * dy) > 15, `${a} to ${b} crosses ${c}`);
  }
});

test('states are behind the war, and West Virginia splits off in summer 1863', () => {
  assert.equal(seasonName(WEST_VIRGINIA_FROM), 'Summer 1863');
  const g = newGame({ side: 'USA', seed: 1 }), early = mapSVG({ ...g, turn: WEST_VIRGINIA_FROM - 1 }), late = mapSVG({ ...g, turn: WEST_VIRGINIA_FROM });
  assert.ok(early.includes(BORDERS) && early.includes(LAND) && early.indexOf(LAND) < early.indexOf('class="edge'));
  assert.ok(!early.includes(WEST_VIRGINIA) && late.includes(WEST_VIRGINIA));
});
