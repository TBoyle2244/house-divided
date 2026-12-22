import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, endTurn, chooseEvent } from '../js/engine/turn.js';
import { recruit } from '../js/engine/actions.js';
import { armiesOf } from '../js/engine/state.js';
import { goals, budget, actionList, seasonPlan, warSummary, willLosses } from '../js/engine/advice.js';
import { RULES } from '../js/engine/rules.js';

test('goals list every way to win and lose for both sides', () => {
  for (const side of ['USA', 'CSA']) {
    const g = createGame({ side, seed: 3 });
    const G = goals(g, side);
    assert.equal(G.filter(x => x.win).length, side === 'USA' ? 2 : 3);
    assert.equal(G.filter(x => !x.win).length, side === 'USA' ? 3 : 2);
    for (const x of G) assert.ok(x.pct >= 0 && x.pct <= 100 && x.title && x.now);
  }
});

test('budget adds up and warns before the money runs out', () => {
  const g = createGame({ side: 'CSA', seed: 4 });
  const B = budget(g, 'CSA');
  assert.equal(B.next, B.money + B.income - B.pay);
  g.sides.CSA.money = 0;
  for (const a of armiesOf(g, 'CSA')) a.men = 70;
  const W = budget(g, 'CSA');
  assert.ok(W.next < 0 && W.warn);
  assert.equal(seasonPlan(g, 'CSA')[0].kind, 'bad');
});

test('action list marks what you cannot afford', () => {
  const g = createGame({ side: 'USA', seed: 5 });
  g.sides.USA.money = 0;
  const L = actionList(g, 'USA');
  assert.equal(L.orders, RULES.orders);
  assert.ok(L.ready > 0);
  const r = L.list.find(x => x.name.startsWith('Add'));
  assert.equal(r.ok, false); assert.equal(r.why, 'not enough money');
});

test('unpaid seasons and will losses are tracked, and the end screen explains them', () => {
  const g = createGame({ side: 'CSA', seed: 6 });
  while (!g.over) {
    while (g.pending.length) chooseEvent(g, 0);
    for (let k = 0; k < 6; k++) { const a = armiesOf(g, 'CSA')[k % armiesOf(g, 'CSA').length]; if (a) recruit(g, 'CSA', a.id); }
    endTurn(g);
  }
  assert.ok(g.stats.unpaid.CSA > 0, 'recruiting every dollar away leaves soldiers unpaid');
  assert.ok(g.stats.willLost.CSA.unpaid > 0);
  const W = warSummary(g);
  assert.ok(W.lines.length >= 2);
  assert.ok(W.lines.some(l => l.includes('unpaid')));
  assert.ok(willLosses(g, 'CSA')[0].n > 0);
});

test('the end screen names a fallen capital and lost key cities', () => {
  const g = createGame({ side: 'CSA', seed: 8 });
  g.owner.RIC = 'USA'; g.taken.USA.RIC = 10; g.owner.VIC = 'USA';
  g.sides.CSA.will = 0; g.over = { winner: 'USA', turn: 12, why: 'x' };
  const L = warSummary(g).lines.join(' ');
  assert.match(L, /Richmond fell in Fall 1863/);
  assert.match(L, /Vicksburg/);
});
