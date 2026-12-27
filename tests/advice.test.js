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
  assert.match(L, /still held by the enemy at the end: Vicksburg/);
  g.taken.USA.NSH = 3; assert.match(warSummary(g).lines.join(' '), /taken back: Nashville \(Winter 1861–62\)/);
});

import { appointSecond, changeGeneral } from '../js/engine/actions.js';
import { pool, stepUp } from '../js/engine/state.js';
import { generalAdvice } from '../js/engine/advice.js';
import { attackPower } from '../js/engine/battle.js';

test('a second-in-command adds strength, steps up, and can be promoted', () => {
  const g = createGame({ side: 'USA', seed: 11, start: 1863 });
  const a = armiesOf(g, 'USA').find(x => x.gen);
  const free = pool(g, 'USA')[0];
  assert.ok(free, 'the Union has a free general in 1863');
  const before = attackPower(g, [a], a.region);
  assert.ok(appointSecond(g, 'USA', a.id, free).ok);
  assert.equal(g.gens[free].status, 'second');
  assert.ok(!pool(g, 'USA').includes(free));
  assert.ok(Math.abs(attackPower(g, [a], a.region) / before - (1 + RULES.second.bonus)) < 1e-9);
  const old = a.gen; a.gen = null; g.gens[old].status = 'wounded';
  assert.equal(stepUp(g, a), free);
  assert.equal(a.gen, free); assert.equal(a.second, null); assert.equal(g.gens[free].status, 'army');
});

test('a second can be promoted to lead another army, and sent back', () => {
  const g = createGame({ side: 'USA', seed: 12, start: 1863 });
  const [a, b] = armiesOf(g, 'USA');
  const free = pool(g, 'USA')[0];
  appointSecond(g, 'USA', a.id, free);
  assert.ok(changeGeneral(g, 'USA', b.id, free).ok);
  assert.equal(b.gen, free); assert.equal(a.second, null);
  const f2 = pool(g, 'USA')[0];
  g.sides.USA.orders = 2;
  appointSecond(g, 'USA', a.id, f2);
  assert.ok(appointSecond(g, 'USA', a.id, null).ok);
  assert.equal(g.gens[f2].status, 'pool');
});

test('every free general gets advice on where he fits', () => {
  const g = createGame({ side: 'CSA', seed: 13, start: 1863 });
  const GA = generalAdvice(g, 'CSA');
  assert.equal(GA.length, pool(g, 'CSA').length);
  for (const x of GA) assert.ok(x.text.length > 20 && ['command', 'second', 'wait'].includes(x.kind));
});

import { neighbors, REGIONS } from '../js/data/regions.js';
import { baseGarrison } from '../js/engine/state.js';
import { recruits, upkeep } from '../js/engine/turn.js';
test('history: no road from East Tennessee to the Carolinas, strong Northern home guards, the South short of men', () => {
  assert.ok(!neighbors('ETN').includes('CAR') && !neighbors('CAR').includes('ETN'));
  for (const id of ['PHL', 'OHI', 'CAI', 'MD']) assert.equal(baseGarrison(id), RULES.garrison.north);
  const g = createGame({ side: 'CSA', seed: 14 });
  const home = Object.keys(REGIONS).filter(id => REGIONS[id].owner === 'CSA').reduce((t, id) => t + REGIONS[id].men, 0);
  assert.ok(Math.abs(recruits(g, 'CSA') - (RULES.baseMen.CSA + home * RULES.regionMen.CSA)) < 1e-9);
  assert.equal(upkeep(g, 'CSA'), Math.round(armiesOf(g, 'CSA').reduce((t, a) => t + a.men, 0) * RULES.upkeep.CSA));
});

import { dangers } from '../js/engine/advice.js';
import { capture } from '../js/engine/capture.js';
test('the end screen ranks the biggest reasons from this war', () => {
  const g = createGame({ side: 'CSA', seed: 15 });
  for (const a of armiesOf(g, 'CSA').filter(a => a.region === 'NSH')) a.region = 'CHA';
  capture(g, 'NSH', 'USA', [], null);          // walked in: no army defended it
  assert.deepEqual(g.stats.falls.CSA.keys, ['NSH']);
  g.stats.willLost.CSA = { cities: 30, decisions: 12, printing: 9, battles: 3 };
  g.sides.CSA.will = 0; g.over = { winner: 'USA', turn: 10, why: 'x' };
  const W = warSummary(g);
  assert.equal(W.lessons.length, 3);
  assert.match(W.lessons[0], /Nashville fell with no army of yours inside/);
  assert.match(W.lessons.join(' '), /fought 0 battles/);
  assert.match(W.lessons.join(' '), /decisions/);
});

test('dangers lists empty key cities with enemies next door', () => {
  const g = createGame({ side: 'CSA', seed: 16, fog: false });
  for (const a of armiesOf(g, 'CSA').filter(a => a.region === 'NSH')) a.region = 'CHA';
  armiesOf(g, 'USA')[0].region = 'KY';
  const d = dangers(g, 'CSA').find(x => x.id === 'NSH');
  assert.ok(d && d.def === 0 && d.threat > 0);
});
