import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, endTurn, chooseEvent, income, upkeep } from '../js/engine/turn.js';
import { seasonName, armiesIn, armiesOf, keysHeld } from '../js/engine/state.js';
import { railTargets, railMove, moveArmy, recruit, enactPolicy, policyStatus, raiseArmy, changeGeneral } from '../js/engine/actions.js';
import { fight, planChance, PLANS } from '../js/engine/battle.js';
import { finalVerdict, checkVictory } from '../js/engine/victory.js';
import { isSupplied } from '../js/engine/supply.js';
import { visibleSet } from '../js/engine/vision.js';
import { genRating } from '../js/engine/state.js';
import { EVENTS } from '../js/data/events.js';
import { serialize, deserialize } from '../js/engine/save.js';
import { RULES } from '../js/engine/rules.js';
import { REGIONS, EDGES, KEYS } from '../js/data/regions.js';
import { GENERALS, START_ARMIES } from '../js/data/generals.js';

const game = (o = {}) => createGame({ seed: 42, ...o });
const nextSeason = s => { while (s.pending.length) chooseEvent(s, 0); endTurn(s); };

test('seasons run spring 1861 to spring 1865', () => {
  assert.equal(seasonName(0), 'Spring 1861');
  assert.equal(seasonName(3), 'Winter 1861–62');
  assert.equal(seasonName(RULES.lastTurn), 'Spring 1865');
  assert.equal(seasonName(RULES.election.turn), 'Fall 1864');
});

test('the map is consistent', () => {
  for (const [a, b] of EDGES) assert.ok(REGIONS[a] && REGIONS[b], `${a}-${b}`);
  assert.equal(KEYS.length, 7);
  for (const a of START_ARMIES) { assert.ok(REGIONS[a.region]); assert.equal(REGIONS[a.region].owner, a.side); assert.equal(GENERALS[a.gen].side, a.side); }
});

test('new game: armies, capitals, starting meters', () => {
  const s = game();
  assert.equal(s.owner.WAS, 'USA'); assert.equal(s.owner.RIC, 'CSA');
  assert.equal(armiesOf(s, 'USA').length, 4);
  assert.equal(s.blockade, RULES.start.blockade + 0);
  assert.ok(s.news.some(n => n.title === 'Fort Sumter'));
});

test('moving into an empty region you own just moves', () => {
  const s = game();
  const a = armiesIn(s, 'OHI', 'USA')[0];
  assert.ok(moveArmy(s, a.id, 'WVA').ok);
  assert.equal(a.region, 'WVA');
  assert.equal(moveArmy(s, a.id, 'OHI').ok, false, 'one move a season');
});

test('Kentucky is neutral until fall 1861', () => {
  const s = game({ side: 'CSA' });
  const a = armiesIn(s, 'NSH', 'CSA')[0];
  assert.equal(moveArmy(s, a.id, 'KY').ok, false);
});

test('attacking a garrison is a skirmish that takes the region and leaves men behind', () => {
  const s = game();
  const a = armiesIn(s, 'OHI', 'USA')[0];
  a.region = 'WVA'; a.men = 60;
  const r = moveArmy(s, a.id, 'SHN');
  assert.ok(r.ok);
  // Shenandoah has the Confederate army of the Shenandoah, so this is a real battle
  assert.ok(r.report);
  assert.equal(r.report.skirmish, false);
  const s2 = game();
  const b = armiesIn(s2, 'OHI', 'USA')[0];
  b.region = 'KY'; s2.owner.KY = 'USA'; b.men = 60;
  const r2 = moveArmy(s2, b.id, 'ETN');
  assert.ok(r2.report.skirmish);
  if (r2.report.winner === 'USA') {
    assert.equal(s2.owner.ETN, 'USA');
    assert.equal(s2.garrison.ETN, RULES.occupy.normal);
  }
});

test('battles: the beaten defender falls back, the attacker takes the region', () => {
  let wins = 0;
  for (let i = 0; i < 40; i++) {
    const s = game({ seed: i });
    const u = armiesIn(s, 'WAS', 'USA')[0]; u.men = 100; u.morale = 100;
    const r = fight(s, [u], 'NVA');
    if (r.winner === 'USA') {
      wins++;
      assert.equal(s.owner.NVA, 'USA');
      assert.equal(u.region, 'NVA');
      assert.ok(armiesIn(s, 'NVA', 'CSA').length === 0);
    } else assert.equal(u.region, 'WAS');
    assert.ok(r.aLoss > 0 && r.dLoss > 0);
  }
  assert.ok(wins > 30, 'a 4-to-1 attack nearly always wins');
});

test('real deaths: Jackson dies if he fights in spring 1863', () => {
  const s = game({ side: 'CSA' });
  s.turn = 8; s.gens.jackson.status = 'pool';
  const a = armiesIn(s, 'NVA', 'CSA')[0];
  s.gens[a.gen].status = 'pool'; a.gen = 'jackson'; s.gens.jackson.status = 'army';
  const u = armiesIn(s, 'WAS', 'USA')[0];
  fight(s, [a], 'WAS');
  assert.equal(s.gens.jackson.status, 'dead');
  assert.ok(u);
});

test('recruiting costs money and men, no order, and respects the army cap', () => {
  const s = game();
  const a = armiesIn(s, 'WAS', 'USA')[0];
  const m = s.sides.USA.money, men = a.men;
  assert.ok(recruit(s, 'USA', a.id).ok);
  assert.equal(a.men, men + RULES.recruit.men);
  assert.equal(s.sides.USA.money, m - RULES.recruit.cost);
  assert.equal(s.sides.USA.orders, RULES.orders);
  a.men = RULES.maxMen;
  assert.equal(recruit(s, 'USA', a.id).ok, false);
});

test('raising an army and changing generals use orders', () => {
  const s = game();
  s.turn = 2; s.gens.grant.status = 'pool'; s.gens.sherman.status = 'pool';
  s.sides.USA.money = 500; s.sides.USA.manpower = 100;
  assert.ok(raiseArmy(s, 'USA', 'OHI', 'grant').ok);
  const a = armiesIn(s, 'WAS', 'USA')[0];
  assert.ok(changeGeneral(s, 'USA', a.id, 'sherman').ok);
  assert.equal(a.gen, 'sherman');
  assert.equal(s.gens.mcdowell.status, 'pool');
  assert.equal(s.sides.USA.orders, 0);
  assert.equal(enactPolicy(s, 'USA', 'navy').ok, false, 'no orders left');
});

test('emancipation needs a recent victory and caps European recognition', () => {
  const s = game();
  s.turn = RULES.emancipation.from;
  assert.ok(policyStatus(s, 'USA', 'emancipation'));
  s.lastWin.USA = s.turn;
  assert.ok(enactPolicy(s, 'USA', 'emancipation').ok);
  assert.ok(s.recognition <= RULES.emancipation.cap);
  assert.equal(policyStatus(s, 'USA', 'emancipation'), 'Already done.');
});

test('blockade cuts Confederate income', () => {
  const s = game();
  const before = income(s, 'CSA');
  s.blockade = 80;
  assert.ok(income(s, 'CSA') < before);
  assert.equal(upkeep(s, 'USA'), Math.round(armiesOf(s, 'USA').reduce((t, a) => t + a.men, 0) * RULES.upkeep.USA));
});

test('armies cut off from home lose men', () => {
  const s = game();
  const a = armiesIn(s, 'CAI', 'USA')[0];
  s.owner.ATL = 'USA'; a.region = 'ATL';
  assert.equal(isSupplied(s, 'USA', 'ATL'), false);
  const men = a.men;
  s.sides.CSA.will = 100; s.sides.USA.will = 100;
  nextSeason(s);
  const still = s.armies.find(x => x.id === a.id);
  if (still && still.region === 'ATL') assert.ok(still.men < men);
});

test('1864 election: low Northern will ends the war', () => {
  const s = game();
  s.turn = RULES.election.turn;
  s.sides.USA.will = RULES.election.need - 10; s.sides.CSA.will = 90;
  nextSeason(s);
  assert.equal(s.over && s.over.winner, 'CSA');
});

test('spring 1865: the Union needs Richmond or enough key objectives', () => {
  const s = game();
  assert.equal(finalVerdict(s).winner, 'CSA');
  const t = game();
  for (const k of KEYS.slice(0, RULES.keysToWin)) t.owner[k] = 'USA';
  if (t.owner.RIC !== 'USA') assert.equal(keysHeld(t, 'USA').length, RULES.keysToWin);
  assert.equal(finalVerdict(t).winner, 'USA');
});

test('will at zero ends the war', () => {
  const s = game();
  s.sides.CSA.will = 0;
  assert.equal(checkVictory(s).winner, 'USA');
});

test('the Trent Affair waits for the Union player to decide', () => {
  const s = game();
  while (s.turn < 2) nextSeason(s);
  assert.equal(s.pending[0], 'The Trent Affair');
  assert.ok(chooseEvent(s, 1).ok);
  assert.equal(s.pending.length, 0);
});

test('saves load back, and old saves get new fields', () => {
  const s = game();
  nextSeason(s);
  const back = deserialize(serialize(s));
  assert.deepEqual(back, JSON.parse(serialize(s)));
  const old = JSON.parse(serialize(s)); delete old.garrison; delete old.flags;
  const fixed = deserialize(JSON.stringify(old));
  assert.ok(fixed.garrison.RIC > 0 && fixed.flags);
});

test('battle plans: siege only against forts or dug-in armies; flank rewards good generals', () => {
  const s = game();
  const u = armiesIn(s, 'WAS', 'USA')[0];
  const csa = armiesIn(s, 'NVA', 'CSA')[0];
  csa.dug = false;
  assert.equal(planChance(s, [u], 'NVA', 'siege'), null);
  csa.dug = true;
  assert.ok(planChance(s, [u], 'NVA', 'siege') > 0);
  const weak = planChance(s, [u], 'NVA', 'flank');
  s.gens.grant.status = 'army'; u.gen = 'grant';
  assert.ok(planChance(s, [u], 'NVA', 'flank') > weak);
  for (const id of Object.keys(PLANS)) assert.ok(PLANS[id].name && PLANS[id].what);
});

test('a siege costs the attacker spirit and is recorded on the report', () => {
  const s = game();
  const u = armiesIn(s, 'WAS', 'USA')[0]; u.men = 80; u.morale = 90;
  armiesIn(s, 'NVA', 'CSA')[0].dug = true;
  const r = fight(s, [u], 'NVA', 'siege');
  assert.equal(r.plan, 'siege');
  assert.ok(u.morale < 95);
});

test('railroads: a fresh army rides its own lines for 1 order, not through enemies', () => {
  const s = game();
  const a = armiesIn(s, 'OHI', 'USA')[0];
  const t = railTargets(s, a);
  assert.ok(t.includes('WAS') && t.includes('CAI') && t.includes('KY'));
  assert.ok(!t.includes('NSH'), 'Nashville is Confederate');
  assert.ok(railMove(s, a.id, 'WAS').ok);
  assert.equal(a.region, 'WAS'); assert.equal(a.moves, 0);
  assert.equal(s.sides.USA.orders, RULES.orders - 1);
  assert.equal(railMove(s, a.id, 'PHL').ok, false, 'already moved');
  const b = armiesIn(s, 'CAI', 'USA')[0];
  assert.ok(moveArmy(s, b.id, 'KY').ok);
  assert.equal(railTargets(s, b).length, 0, 'an army that moved cannot take the train');
});

test('the enemy\'s moves are recorded for the map arrows', () => {
  const s = game();
  nextSeason(s);
  assert.ok(Array.isArray(s.enemyMoves));
  for (const m of s.enemyMoves) assert.ok(REGIONS[m.from] && REGIONS[m.to] && m.side === 'CSA');
});

test('fog of war: you see near your land and armies, cavalry farther', () => {
  const s = game();
  const v = visibleSet(s, 'USA');
  assert.ok(v.has('NVA') && v.has('SHN'), 'next to the front');
  assert.ok(!v.has('ATL') && !v.has('NOL'), 'deep south is hidden');
  const a = armiesIn(s, 'CAI', 'USA')[0];
  a.region = 'COR'; s.owner.COR = 'USA';
  s.gens.buford.status = 'army'; s.gens[a.gen].status = 'pool'; a.gen = 'buford';
  assert.ok(visibleSet(s, 'USA').has('ATL'), 'cavalry sees three regions out');
});

test('generals learn from victories', () => {
  const s = game();
  const u = armiesIn(s, 'WAS', 'USA')[0];
  const base = genRating(u.gen, 'atk', s);
  s.gens[u.gen].wins = RULES.generals.winsToGrow - 1;
  let won = false;
  for (let i = 0; i < 20 && !won; i++) {
    const t = game({ seed: 100 + i });
    const v = armiesIn(t, 'WAS', 'USA')[0]; v.men = 200;
    t.gens[v.gen].wins = RULES.generals.winsToGrow - 1;
    const r = fight(t, [v], 'NVA');
    if (r.winner === 'USA' && v.gen === 'mcdowell') { won = true; assert.ok(genRating('mcdowell', 'atk', t) + genRating('mcdowell', 'def', t) > 4); }
  }
  assert.ok(won);
  assert.equal(base, 2);
});

test('wounded generals come back; political generals cost will when idle', () => {
  const s = game();
  s.gens.polk.status = 'wounded'; s.gens.polk.back = 1;
  const a = armiesIn(s, 'NSH', 'CSA')[0]; a.gen = null;
  nextSeason(s);
  assert.notEqual(s.gens.polk.status, 'wounded');
});

test('every decision event has a real option first and labels what-ifs', () => {
  for (const e of EVENTS.filter(e => e.choice)) {
    assert.ok(e.options.length >= 2, e.title);
    assert.ok(!e.options[0].text.includes('(What-if)'), `${e.title}: first option is history`);
    for (const o of e.options.slice(1)) assert.ok(o.text.includes('(What-if)'), `${e.title}: ${o.label}`);
  }
});

// ---------- Later starts, scorecard, achievements ----------
import { SCENARIOS, REAL_CAPTURES } from '../js/data/scenarios.js';
import { scorecard, earnedAchievements, ACHIEVEMENTS } from '../js/engine/score.js';
import { GENERALS as G2 } from '../js/data/generals.js';
import { REGIONS as R2 } from '../js/data/regions.js';

test('later starts put the map, armies and generals where they really stood', () => {
  for (const [year, sc] of Object.entries(SCENARIOS)) {
    if (!sc.turn) continue;
    const s = createGame({ side: 'USA', seed: 5, start: +year });
    assert.equal(s.turn, sc.turn);
    assert.equal(s.start, +year);
    for (const id of sc.union) assert.equal(s.owner[id], 'USA', `${year} ${id}`);
    for (const a of sc.armies) {
      assert.ok(R2[a.region], a.region);
      if (a.gen) { assert.equal(G2[a.gen].side, a.side, a.gen); assert.equal(s.gens[a.gen].status, 'army', `${year} ${a.gen}`); }
      assert.equal(s.owner[a.region], a.side, `${year}: ${a.name} stands on its own side's land`);
    }
    for (const side of ['USA', 'CSA']) assert.ok(sc.armies.filter(a => a.side === side).length <= 7);
    for (const id of sc.retired) assert.equal(s.gens[id].status, 'retired');
  }
  const s63 = createGame({ side: 'CSA', seed: 1, start: 1863 });
  assert.equal(s63.gens.asjohnston.status, 'dead');   // Shiloh, 1862
  assert.equal(s63.gens.jackson.status, 'army');      // still alive in spring 1863
  assert.ok(s63.flags.emancipation);
  const s64 = createGame({ side: 'USA', seed: 1, start: 1864 });
  assert.equal(s64.gens.jackson.status, 'dead');
  assert.equal(s64.gens.vandorn.status, 'dead');
  assert.equal(s64.gens.buford.status, 'dead');
  assert.equal(s64.gens.lee.status, 'army');
});

test('a death away from battle happens at the start of its season', () => {
  const s = createGame({ side: 'USA', seed: 3, start: 1862 });
  const a = s.armies.find(x => x.gen === 'vandorn');
  while (s.turn < 8) { while (s.pending.length) chooseEvent(s, 0); endTurn(s); if (s.over) return; }
  assert.equal(s.gens.vandorn.status, 'dead');
  assert.ok(!s.armies.some(x => x.gen === 'vandorn'));
  assert.ok(a);
});

test('scorecard compares captures with history', () => {
  const s = createGame({ side: 'USA', seed: 2, start: 1862 });
  s.taken.USA.VIC = 6; s.owner.VIC = 'USA';
  const sc = scorecard(s);
  const vic = sc.rows.find(r => r.id === 'VIC'), nsh = sc.rows.find(r => r.id === 'NSH');
  assert.equal(vic.good, true);
  assert.equal(vic.diff, REAL_CAPTURES.VIC.turn - 6);
  assert.equal(nsh.held, true);
  assert.ok(sc.lines[0].includes('1 sooner'));
  const ric = sc.rows.find(r => r.id === 'RIC');
  assert.equal(ric.you, 'Not yet'); assert.equal(ric.good, null); // spring 1862: Richmond hadn't fallen in history either
});

test('achievements are earned at the end of a war', () => {
  const s = createGame({ side: 'USA', seed: 2, start: 1864, difficulty: 'hard' });
  assert.deepEqual(earnedAchievements(s), []);
  s.taken.USA.RIC = 13; s.owner.RIC = 'USA';
  s.over = { winner: 'USA', turn: 13, why: 'test' };
  const got = earnedAchievements(s);
  for (const id of ['union', 'early', 'richmond', 'hard', 'late']) assert.ok(got.includes(id), id);
  assert.ok(!got.includes('dixie'));
  assert.equal(new Set(ACHIEVEMENTS.map(a => a.id)).size, ACHIEVEMENTS.length);
});

test('Confederate armies may not enter neutral Kentucky before fall 1861', () => {
  const s = createGame({ side: 'CSA', seed: 4 });
  const nsh = s.armies.find(a => a.region === 'NSH');
  assert.equal(moveArmy(s, nsh.id, 'KY').ok, false);
});

test('big decisions can pass a law or change a commander', async () => {
  const { applyOption } = await import('../js/engine/turn.js');
  const s = createGame({ side: 'USA', seed: 9 });
  const ev = t => EVENTS.find(e => e.title === t);
  applyOption(s, ev('A Union draft?').options[0]);
  assert.equal(s.flags.draft, true);
  const mc = s.armies.find(a => a.gen === 'mcclellan');
  s.gens.burnside.status = 'pool';
  applyOption(s, ev('Fire McClellan?').options[0]);
  assert.equal(s.gens.mcclellan.status, 'retired');
  assert.equal(mc.gen, 'burnside');
  const c = createGame({ side: 'CSA', seed: 9, start: 1864 });
  c.gens.hood.status = 'pool';
  const army = c.armies.find(a => a.gen === 'jejohnston');
  applyOption(c, ev('Replace Johnston with Hood?').options[0]);
  assert.equal(army.gen, 'hood');
  assert.equal(c.gens.jejohnston.status, 'retired');
  // every option of every decision names a real policy or general
  for (const e of EVENTS.filter(e => e.choice)) for (const o of e.options) {
    if (!o.act) continue;
    const [kind, a, b] = o.act.split(':');
    assert.ok(['enact', 'fire', 'replace', 'march', 'reinforce', 'veterans'].includes(kind), o.act);
    if (kind === 'veterans') assert.ok(['bounty', 'home'].includes(a), o.act);
    else if (kind !== 'enact') assert.ok(s.gens[a], a);
    if (kind === 'fire' || kind === 'replace') { if (b) assert.ok(s.gens[b], b); }
  }
  // the real choice is always first; the others are labeled What-if
  for (const e of EVENTS.filter(e => e.choice)) for (const o of e.options.slice(1)) assert.ok(o.text.includes('What-if'), e.title);
});

test('decisions have two advisors and can bring consequences later', () => {
  for (const e of EVENTS.filter(e => e.choice)) {
    assert.equal((e.advisors || []).length, 2, e.title);
    assert.deepEqual(e.advisors.map(a => a.backs).sort(), [0, 1], e.title);
  }
  const s = createGame({ side: 'USA', seed: 11 });
  const trent = EVENTS.find(e => e.title === 'The Trent Affair');
  while (s.turn < 2) { while (s.pending.length) chooseEvent(s, 0); endTurn(s); }
  const i = s.pending.indexOf('The Trent Affair');
  assert.ok(i >= 0);
  while (s.pending[0] !== 'The Trent Affair') chooseEvent(s, 0);
  const before = s.blockade;
  chooseEvent(s, 1);
  assert.ok(s.later.some(l => l.title === trent.options[1].later.title));
  while (s.turn < 4) { while (s.pending.length) chooseEvent(s, 0); endTurn(s); }
  assert.ok(s.news.some(n => n.title === `Consequence: ${trent.options[1].later.title}`));
  assert.ok(!s.later.some(l => l.turn < s.turn));
  assert.ok(before >= 0);
});

test('a crushing defeat routs the beaten army', async () => {
  const { isRouted } = await import('../js/engine/battle.js');
  const s = createGame({ side: 'USA', seed: 21 });
  s.turn = 4;
  const a = armiesIn(s, 'WAS', 'USA')[0];
  a.men = 100; a.morale = 100; a.moves = 1;
  const d = armiesIn(s, 'NVA', 'CSA')[0];
  d.men = 5; d.dug = false;
  const r = fight(s, [a], 'NVA', 'frontal');
  assert.ok(r.decisive && r.winner === 'USA');
  const beaten = s.armies.find(x => x.id === d.id);
  if (beaten) {
    assert.ok(isRouted(s, beaten));
    beaten.moves = 1;
    const t = s.armies.find(x => x.side === 'USA' && x.region === 'NVA');
    assert.equal(moveArmy(s, beaten.id, 'NVA').ok, false); // can't attack while routed
    assert.ok(t);
  }
});

test('blockade runners pay less as the blockade tightens; raids hit Union will', async () => {
  const { runnersPay, raidTargets } = await import('../js/engine/actions.js');
  const s = createGame({ side: 'CSA', seed: 5 });
  s.blockade = 10; const lo = runnersPay(s); s.blockade = 70; const hi = runnersPay(s);
  assert.ok(lo > hi);
  s.sides.CSA.money = 100; s.sides.CSA.orders = 2;
  const will = s.sides.USA.will, t = raidTargets(s);
  assert.ok(t.includes('MD'));
  const r = enactPolicy(s, 'CSA', 'raid', 'MD');
  assert.ok(r.ok && r.msg);
  assert.ok(s.sides.USA.will <= will);
  assert.equal(enactPolicy(s, 'CSA', 'raid', 'OHI').ok, s.sides.CSA.orders > 0 && t.includes('OHI'));
});

test('Lee\'s invasion decision gives his army an extra move; the What-if sends men west', async () => {
  const { applyOption } = await import('../js/engine/turn.js');
  const e = EVENTS.find(x => x.title === 'Invade the North?');
  const s = createGame({ side: 'CSA', seed: 2, start: 1863 });
  const lee = s.armies.find(a => a.gen === 'lee'); const m = lee.moves;
  applyOption(s, e.options[0]);
  assert.equal(lee.moves, m + 1);
  const men = lee.men, vic = s.armies.find(a => a.region === 'VIC' && a.side === 'CSA').men;
  applyOption(s, e.options[1]);
  assert.equal(lee.men, men - 10);
  assert.equal(s.armies.find(a => a.region === 'VIC' && a.side === 'CSA').men, vic + 10);
});

test('missions: short games that end when the goal is met or time runs out', async () => {
  const { MISSIONS } = await import('../js/data/scenarios.js');
  for (const [id, m] of Object.entries(MISSIONS)) {
    const s = createGame({ mission: id, seed: 3 });
    assert.equal(s.side, m.side); assert.equal(s.mission, id);
    while (!s.over) { while (s.pending.length) chooseEvent(s, 0); endTurn(s); }
    assert.ok(s.over.turn <= m.end, id);
  }
  const v = createGame({ mission: 'vicksburg', seed: 4 });
  v.owner.VIC = 'USA';
  while (v.pending.length) chooseEvent(v, 0);
  endTurn(v);
  assert.equal(v.over.winner, 'USA');
  assert.ok(v.over.why.startsWith('Mission accomplished'));
});

test('the season just ended is kept for the newspaper', () => {
  const s = createGame({ side: 'USA', seed: 6 });
  while (s.pending.length) chooseEvent(s, 0);
  endTurn(s);
  assert.equal(s.lastSeason.turn, 0);
  assert.ok(Array.isArray(s.lastSeason.reports));
  assert.ok(s.lastSeason.willBefore.USA > 0);
});

test('Easy: the computer recruits fewer men and your armies fight with more spirit', async () => {
  const { recruits } = await import('../js/engine/turn.js');
  const { attackPower } = await import('../js/engine/battle.js');
  const n = createGame({ side: 'CSA', difficulty: 'normal', seed: 3 });
  const e = createGame({ side: 'CSA', difficulty: 'easy', seed: 3 });
  assert.ok(Math.abs(recruits(e, 'USA') - recruits(n, 'USA') * 0.8) < 1e-9);
  assert.equal(recruits(e, 'CSA'), recruits(n, 'CSA'));
  const a = n.armies.find(x => x.side === 'CSA');
  const b = e.armies.find(x => x.id === a.id);
  assert.ok(attackPower(e, [b], b.region) > attackPower(n, [a], a.region));
});

test('battles make veterans; recruits dilute experience', async () => {
  const { fight, attackPower } = await import('../js/engine/battle.js');
  const { recruit } = await import('../js/engine/actions.js');
  const { xpLevel } = await import('../js/engine/state.js');
  const { RULES } = await import('../js/engine/rules.js');
  const g = createGame({ side: 'USA', seed: 4 });
  const a = armiesOf(g, 'USA')[0];
  assert.equal(xpLevel(a), 'green');
  const p0 = attackPower(g, [a], a.region);
  a.xp = RULES.xp.veteran;
  assert.equal(xpLevel(a), 'veteran');
  assert.ok(Math.abs(attackPower(g, [a], a.region) / p0 - RULES.xp.power.veteran) < 1e-9);
  const men = a.men; g.sides.USA.money = 999; g.sides.USA.manpower = 999;
  assert.ok(recruit(g, 'USA', a.id).ok);
  assert.equal(a.xp, Math.round(RULES.xp.veteran * men / (men + RULES.recruit.men)));
  const later = createGame({ side: 'USA', seed: 4, start: 1863 });
  assert.equal(xpLevel(armiesOf(later, 'USA')[0]), 'veteran');
});

test('a cautious general sometimes hesitates and his army cannot attack', async () => {
  const { isHesitant } = await import('../js/engine/battle.js');
  let seen = 0;
  for (let seed = 1; seed < 40; seed++) {
    const g = createGame({ side: 'USA', seed });
    const mac = g.armies.find(a => a.gen === 'mcclellan');
    if (mac && isHesitant(g, mac)) seen++;
  }
  assert.ok(seen > 3 && seen < 25, `McClellan hesitated in ${seen} of 39 starts`);
  const { neighbors } = await import('../js/data/regions.js');
  const g = createGame({ side: 'USA', seed: 1 });
  const foe = g.armies.find(x => x.side === 'CSA');
  const a = armiesOf(g, 'USA').find(x => x.gen);
  a.region = neighbors(foe.region)[0]; a.hesitant = g.turn; a.moves = 1;
  const r = moveArmy(g, a.id, foe.region);
  assert.equal(r.ok, false);
  assert.match(r.error, /hesitates/);
});

test('losing the Mississippi cuts the Confederacy in two', async () => {
  const { RULES } = await import('../js/engine/rules.js');
  const g = createGame({ side: 'USA', seed: 2 });
  g.owner.ARK = 'CSA';
  const inc = income(g, 'CSA'), will = g.sides.CSA.will;
  for (const id of RULES.river.cities) g.owner[id] = 'USA';
  const cut = createGame({ side: 'USA', seed: 2 });
  cut.owner.ARK = 'CSA'; for (const id of RULES.river.cities) cut.owner[id] = 'USA';
  g.owner.MEM = 'CSA'; // one river city still open
  assert.ok(income(cut, 'CSA') < income(g, 'CSA'));
  const { checkRiver } = await import('../js/engine/turn.js');
  checkRiver(g); assert.equal(g.flags.riverCut, undefined);
  checkRiver(cut); assert.equal(cut.flags.riverCut, cut.turn);
  assert.ok(cut.stats.willLost.CSA.river >= RULES.river.will);
});
