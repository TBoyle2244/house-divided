import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, endTurn, chooseEvent, pendingEvent } from '../js/engine/turn.js';
import { fight, stakes, planChance, PLANS } from '../js/engine/battle.js';
import { explain } from '../js/engine/explain.js';
import { previewChoice } from '../js/engine/preview.js';
import { attackGroup, hasActed, moveArmy, recruit } from '../js/engine/actions.js';
import { serialize, deserialize } from '../js/engine/save.js';
import { aiTurn } from '../js/engine/ai.js';
import { armiesOf, defendersAt, enemyOf, addArmy } from '../js/engine/state.js';
import { neighbors } from '../js/data/regions.js';
import { EVENTS } from '../js/data/events.js';

// Every attack on offer in a few computer-played wars, each as [state, attackers, region, plan].
function* attacks(games = 8) {
  for (let seed = 1; seed <= games; seed++) {
    const g = createGame({ side: 'USA', seed });
    while (!g.over) {
      while (g.pending.length) chooseEvent(g, 0);
      for (const side of ['USA', 'CSA']) {
        for (const a of armiesOf(g, side)) {
          if (!a.moves) continue;
          const group = attackGroup(g, a);
          if (!group.includes(a)) continue;
          for (const to of neighbors(a.region)) {
            if (!defendersAt(g, to, enemyOf(side)).length) continue;
            for (const plan of Object.keys(PLANS)) if (planChance(g, group, to, plan) !== null) yield [g, group, to, plan];
          }
        }
      }
      aiTurn(g, g.side);
      endTurn(g);
    }
  }
}
const copyFor = (g, group) => { const c = JSON.parse(JSON.stringify(g)); return [c, group.map(a => c.armies.find(x => x.id === a.id))]; };

test('battle reasons match the real battle, and stake ranges contain the real losses', () => {
  const wins = { attacker: 0, defender: 0 };
  let n = 0;
  for (const [g, group, to, plan] of attacks()) {
    const k = stakes(g, group, to, plan), chance = planChance(g, group, to, plan);
    const [c, A] = copyFor(g, group);
    const r = fight(c, A, to, plan);
    const won = r.winner === r.attacker;
    wins[won ? 'attacker' : 'defender']++; n++;
    assert.equal(r.chance, chance);
    const ratio = r.why.reduce((t, w) => (w.side === r.attacker ? t * w.f : t / w.f), 1);
    assert.equal(ratio > 1, won, 'the reasons multiply out to the winner');
    const x = explain(r, r.attacker);
    assert.ok(x.helped.length >= 1 && x.helped.length <= 3 && x.odds);
    assert.ok(!explain(r, enemyOf(r.attacker)).helped.join().includes('NaN'));
    const [lo, hi] = won ? k.win : k.lose;
    assert.ok(r.aLoss >= lo - 0.05 && r.aLoss <= hi + 0.05, `loss ${r.aLoss} outside ${lo} to ${hi}`);
  }
  assert.ok(n > 200 && wins.attacker > 20 && wins.defender > 20);
});

test('a report from an older save has no reasons and no error', () => {
  assert.equal(explain({ attacker: 'USA', winner: 'USA' }, 'USA'), null);
});

test('previewing a decision changes nothing and matches really choosing it', () => {
  let checked = 0;
  for (const side of ['USA', 'CSA']) {
    for (const e of EVENTS.filter(e => e.choice === side)) {
      const g = createGame({ side, seed: 5 });
      g.turn = e.turn; g.pending = [e.title];
      for (let i = 0; i < e.options.length; i++) {
        const before = JSON.stringify(g);
        const p = previewChoice(g, i);
        assert.equal(JSON.stringify(g), before);
        const after = JSON.parse(before);
        assert.equal(pendingEvent(after).title, e.title);
        chooseEvent(after, i);
        const will = Math.round((after.sides[side].will - g.sides[side].will) * 10) / 10;
        const shown = p.effects.find(x => x.text.startsWith('Your will '));
        assert.equal(shown ? Number(shown.text.slice(10).replace('−', '-')) : 0, will, `${e.title} ${i}`);
        assert.equal(p.later, !!(e.options[i].later && e.options[i].later.turn > g.turn));
        checked++;
      }
    }
  }
  assert.ok(checked > 20);
});

test('the attack sheet uses the same armies as the real attack', () => {
  const g = createGame({ side: 'USA', seed: 3 });
  const a = armiesOf(g, 'USA')[0];
  const b = addArmy(g, 'USA', 'Second', a.region, 10, null), c = addArmy(g, 'USA', 'Third', a.region, 10, null);
  for (const x of [a, b, c]) x.moves = 1;
  a.hesitant = undefined; b.routed = g.turn + 1; c.hesitant = g.turn;
  const group = attackGroup(g, a);
  assert.ok(group.includes(a), 'the attacker goes');
  assert.ok(!group.includes(b), 'routed stays behind');
  assert.ok(!group.includes(c), 'hesitating stays behind');
  const to = neighbors(a.region).find(r => r !== 'KY');
  addArmy(g, 'CSA', 'Foe', to, 20, null);
  assert.ok(moveArmy(g, a.id, to).ok);
  assert.equal(b.moves, 1);
  assert.equal(c.moves, 1);
  assert.equal(group.reduce((t, x) => t + x.moves, 0), 0);
});

test('the game knows if you have done anything this season, after loading too', () => {
  const g = createGame({ side: 'USA', seed: 4 });
  while (g.pending.length) chooseEvent(g, 0);
  assert.equal(hasActed(g), false, 'a decision card alone does not count');
  const before = serialize(g);
  assert.ok(recruit(g, 'USA', armiesOf(g, 'USA')[0].id).ok);
  assert.equal(hasActed(g), true);
  assert.equal(hasActed(deserialize(serialize(g))), true);
  assert.equal(hasActed(deserialize(before)), false, 'Undo forgets it');
  endTurn(g);
  assert.equal(hasActed(g), false);
  const old = JSON.parse(before); delete old.acted;
  assert.equal(hasActed(deserialize(JSON.stringify(old))), false);
});
