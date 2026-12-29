import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, endTurn, chooseEvent, pendingEvent } from '../js/engine/turn.js';
import { previewChoice } from '../js/engine/preview.js';
import { isOnLeave, cantAttack } from '../js/engine/battle.js';
import { moveArmy, attackGroup } from '../js/engine/actions.js';
import { serialize, deserialize } from '../js/engine/save.js';
import { addArmy, xpLevel } from '../js/engine/state.js';
import { neighbors } from '../js/data/regions.js';
import { EVENTS } from '../js/data/events.js';
import { RULES } from '../js/engine/rules.js';

const TITLE = 'Will the veterans stay?';
const card = EVENTS.find(e => e.title === TITLE);

// A Union game at the card, with a crack, a veteran and a green army of its own and a veteran Confederate one.
function setup(money = 100) {
  const g = createGame({ side: 'USA', seed: 9 });
  g.turn = card.turn; g.pending = [TITLE]; g.sides.USA.money = money;
  g.armies = [];
  const make = (side, name, region, men, xp) => Object.assign(addArmy(g, side, name, region, men, null), { xp, moves: 1 });
  const vet = make('USA', 'Vet', 'MD', 20, 30), crack = make('USA', 'Crack', 'MD', 30, 70);
  const green = make('USA', 'Green', 'MD', 25, 29), rebel = make('CSA', 'Rebel', 'NVA', 40, 80);
  return { g, vet, crack, green, rebel };
}
const snap = a => [a.men, a.xp, a.furlough];

test('bounty: veteran and crack armies are paid for, keep everything and take leave', () => {
  const { g, vet, crack, green, rebel } = setup(100);
  const before = [snap(green), snap(rebel)];
  assert.ok(chooseEvent(g, 0).ok);
  assert.equal(g.sides.USA.money, 100 - 50 * RULES.veterans.pay);
  assert.deepEqual(snap(vet), [20, 30, g.turn]);
  assert.deepEqual(snap(crack), [30, 70, g.turn]);
  assert.deepEqual([snap(green), snap(rebel)], before);
  assert.ok(cantAttack(g, vet) && cantAttack(g, crack));
  assert.ok(!cantAttack(g, green) && !cantAttack(g, rebel));
});

test('letting them go costs 15% of the men and exactly one rank, and no money', () => {
  const { g, vet, crack, green, rebel } = setup(100);
  const before = [snap(green), snap(rebel)];
  chooseEvent(g, 1);
  assert.equal(g.sides.USA.money, 100);
  assert.deepEqual([vet.men, vet.xp, xpLevel(vet)], [17, 0, 'green']);
  assert.deepEqual([crack.men, crack.xp, xpLevel(crack)], [25.5, 30, 'veteran']);
  assert.ok(!isOnLeave(g, vet) && !isOnLeave(g, crack));
  assert.deepEqual([snap(green), snap(rebel)], before);
});

test('one rank is lost from the top and the bottom of each rank', () => {
  for (const [xp, rank] of [[30, 'green'], [69, 'green'], [70, 'veteran'], [100, 'veteran']]) {
    const { g, vet } = setup();
    vet.xp = xp;
    chooseEvent(g, 1);
    assert.equal(xpLevel(vet), rank, `${xp}`);
    assert.ok(vet.xp >= 0);
  }
});

test('a poor treasury pays whole armies, most experienced first, skipping what it cannot afford', () => {
  let t = setup(13); // the crack army costs $12M, the veteran one $8M
  chooseEvent(t.g, 0);
  assert.equal(t.g.sides.USA.money, 1);
  assert.ok(isOnLeave(t.g, t.crack) && !isOnLeave(t.g, t.vet));
  assert.deepEqual([t.vet.men, t.vet.xp], [17, 0]);
  t = setup(9);
  chooseEvent(t.g, 0);
  assert.equal(t.g.sides.USA.money, 1);
  assert.ok(isOnLeave(t.g, t.vet) && !isOnLeave(t.g, t.crack));
  assert.deepEqual([t.crack.men, t.crack.xp], [25.5, 30]);
});

test('with $0 nobody gets the deal and money stays at 0', () => {
  const a = setup(0), b = setup(0);
  chooseEvent(a.g, 0); chooseEvent(b.g, 1);
  assert.equal(a.g.sides.USA.money, 0);
  assert.deepEqual(a.g.armies.map(snap), b.g.armies.map(snap));
});

test('armies on leave cannot attack this season only, but can move', () => {
  const { g, vet, crack, green } = setup();
  chooseEvent(g, 0);
  for (const a of [vet, crack, green]) a.region = 'WAS';
  assert.ok(neighbors('WAS').includes('NVA'));
  const r = moveArmy(g, vet.id, 'NVA');
  assert.equal(r.ok, false);
  assert.match(r.error, /home on leave until next season/);
  assert.deepEqual(attackGroup(g, green).map(a => a.name), ['Green']);
  assert.ok(moveArmy(g, crack.id, 'MD').ok);
  g.armies = g.armies.filter(a => a.side === 'USA'); // no enemy left to rout anyone
  endTurn(g);
  assert.equal(g.turn, card.turn + 1);
  for (const a of [vet, crack]) assert.ok(!isOnLeave(g, a) && !cantAttack(g, a), a.name);
});

test('the card needs a veteran or crack Union army', () => {
  const run = xp => {
    const g = createGame({ side: 'USA', seed: 2 });
    for (const a of g.armies) a.xp = a.side === 'USA' ? xp : 90;
    g.turn = card.turn - 1; g.pending = [];
    endTurn(g);
    return g.pending.includes(TITLE);
  };
  assert.equal(card.when({ armies: [{ side: 'USA', xp: 29 }, { side: 'CSA', xp: 90 }] }), false);
  assert.equal(card.when({ armies: [{ side: 'USA', xp: 30 }] }), true);
  assert.equal(run(0), false);
  assert.equal(run(90), true);
});

test('the preview shows what really happens', () => {
  for (const [money, i] of [[100, 0], [100, 1], [13, 0], [0, 0]]) {
    const { g } = setup(money);
    const after = JSON.parse(JSON.stringify(g));
    chooseEvent(after, i);
    const texts = previewChoice(g, i).effects.map(e => e.text);
    assert.equal(pendingEvent(g).title, TITLE);
    const spent = money - after.sides.USA.money;
    assert.equal(texts.includes(`Money −$${spent}M`), spent > 0, `${money} ${i}`);
    const on = after.armies.filter(a => isOnLeave(after, a)).map(a => a.name);
    assert.equal(texts.find(t => t.startsWith('On leave'))?.split(': ')[1], on.length ? on.join(', ') : undefined);
    for (const a of g.armies) {
      const b = after.armies.find(x => x.id === a.id);
      const lost = Math.round((a.men - b.men) * 10) / 10;
      assert.equal(texts.includes(`${a.name} men −${lost}k`), lost > 0, a.name);
      const drop = texts.find(t => t.startsWith('Drops') && t.split(': ')[1].split(', ').includes(a.name));
      assert.equal(drop?.split(':')[0], xpLevel(a) === xpLevel(b) ? undefined : `Drops from ${xpLevel(a)} to ${xpLevel(b)}`, a.name);
    }
  }
});

test('an army from an older save is not on leave', () => {
  const { g } = setup();
  const old = deserialize(serialize(g));
  for (const a of old.armies) assert.ok(!isOnLeave(old, a));
});
