// The computer general. Simple rules: take what it can win, defend what it must, move toward objectives.
import { REGIONS, neighbors } from '../data/regions.js';
import { GENERALS } from '../data/generals.js';
import { RULES } from './rules.js';
import { defendersAt, armiesIn, armiesOf, enemyOf, pool, menOf, genRating } from './state.js';
import { attackPower, defensePower, odds, bestPlan, isRouted, cantAttack } from './battle.js';
import { railTargets, railMove, moveArmy, recruit, raiseArmy, changeGeneral, appointSecond, enactPolicy, policyStatus, raidTargets } from './actions.js';
import { checkVictory } from './victory.js';
import { suppliedSet } from './supply.js';
import { rand } from './rng.js';

const value = id => (REGIONS[id].capital ? 25 : 0) + (REGIONS[id].key ? 10 : 0) + REGIONS[id].income / 2;

// Steps from each region to the nearest enemy objective (capital or key region).
function distances(state, side) {
  const foe = enemyOf(side);
  const goals = Object.keys(REGIONS).filter(id => state.owner[id] === foe && (REGIONS[id].capital || REGIONS[id].key));
  const dist = {};
  const q = [...goals];
  for (const g of goals) dist[g] = 0;
  while (q.length) {
    const r = q.shift();
    for (const n of neighbors(r)) if (dist[n] === undefined) { dist[n] = dist[r] + 1; q.push(n); }
  }
  return dist;
}

// How badly a region needs its garrison: enemy strength next door versus our defense there.
function threat(state, side, region) {
  const foe = enemyOf(side);
  let e = 0;
  for (const n of neighbors(region)) { const en = armiesIn(state, n, foe); if (en.length) e = Math.max(e, attackPower(state, en, region)); }
  // Objectives also watch enemies two steps away.
  if (REGIONS[region].key || REGIONS[region].capital) {
    for (const n of neighbors(region)) for (const m of neighbors(n)) {
      const en = armiesIn(state, m, foe);
      if (en.length && m !== region) e = Math.max(e, attackPower(state, en, region) * 0.6);
    }
  }
  return e;
}
function need(state, side, region, without = null) {
  const own = armiesIn(state, region, side).filter(a => a !== without);
  const e = threat(state, side, region);
  if (!e) return 0;
  const d = defensePower(state, own, region);
  if (d >= e * 1.2) return 0;
  return 8 + value(region) + (REGIONS[region].capital === side ? 40 : 0);
}

function policies(state, side) {
  const S = state.sides[side];
  const want = side === 'USA'
    ? ['emancipation', 'gunboats', state.turn >= 4 && S.money > 120 ? 'landing' : null, S.manpower < 20 ? 'draft' : null, S.money > 90 && state.blockade < 70 ? 'navy' : null]
    : ['conscription', S.money < 15 && state.sides.CSA.will > 30 ? 'printMoney' : null, state.blockade < 40 && S.money >= 15 && S.money < 80 ? 'runners' : null,
      S.money > 70 && state.recognition < 90 ? 'envoys' : null, S.money > 50 ? 'raid' : null];
  for (const id of want.filter(Boolean)) {
    if (S.orders < 1) return;
    if (policyStatus(state, side, id)) continue;
    const arg = id === 'landing' ? ['NOL', 'CHS', 'MOB', 'SAV', 'CAR'].find(r => state.owner[r] === 'CSA' && armiesIn(state, r, 'CSA').reduce((t, a) => t + a.men, 0) < 8) : undefined;
    if (id === 'landing' && !arg) continue;
    if (id === 'raid') { const t = raidTargets(state); enactPolicy(state, side, id, t[Math.floor(rand(state) * t.length)]); continue; }
    enactPolicy(state, side, id, arg);
  }
}

function generals(state, side) {
  const S = state.sides[side];
  const score = g => (g ? genRating(g, 'atk', state) + genRating(g, 'def', state) + (GENERALS[g].trait === 'political' ? 1 : 0) : 0);
  for (const a of armiesOf(state, side).sort((x, y) => y.men - x.men)) {
    if (S.orders < 1) return;
    const seconds = armiesOf(state, side).map(x => x.second).filter(Boolean);
    const best = [...pool(state, side), ...seconds].sort((x, y) => score(y) - score(x))[0];
    if (best && score(best) >= score(a.gen) + 2) changeGeneral(state, side, a.id, best);
  }
}

function build(state, side) {
  const S = state.sides[side];
  const reserve = Math.round(menOf(state, side) * RULES.upkeep[side] * 0.5);
  const free = pool(state, side);
  if (S.orders > 0 && free.length && armiesOf(state, side).length < 5 && S.money >= RULES.raise.cost + reserve && S.manpower >= RULES.raise.men) {
    const home = side === 'USA' ? ['OHI', 'KY', 'CAI', 'WAS', 'PHL'] : ['ATL', 'CAR', 'CHA', 'RIC', 'MOB'];
    const where = home.find(r => state.owner[r] === side && !armiesIn(state, r, enemyOf(side)).length);
    if (where) raiseArmy(state, side, where, free[0]);
  }
  const sup = suppliedSet(state, side);
  for (let i = 0; i < 40; i++) {
    if (S.money < RULES.recruit.cost + reserve || S.manpower < RULES.recruit.men) return;
    const want = a => (threat(state, side, a.region) + 30) / a.men;
    const target = armiesOf(state, side).filter(a => sup.has(a.region) && a.men + RULES.recruit.men <= RULES.maxMen)
      .sort((x, y) => want(y) - want(x))[0];
    if (!target || !recruit(state, side, target.id).ok) return;
  }
}

function moves(state, side) {
  const foe = enemyOf(side);
  const dist = distances(state, side);
  const bar = side === 'USA' ? 1.2 : 1.35;
  // The South fights to survive: taking back its own land matters more than invading the North.
  const aim = n => (side === 'CSA' && REGIONS[n].owner === 'USA' && !REGIONS[n].capital ? 0.4 : 1);
  for (let guard = 0; guard < 30; guard++) {
    const ready = armiesOf(state, side).filter(a => a.moves > 0).sort((x, y) => y.men - x.men);
    let acted = false;
    for (const a of ready) {
      if (state.over || a.moves <= 0 || !state.armies.includes(a)) continue;
      const stay = need(state, side, a.region) + (a.morale < 45 ? 15 : 0);
      const leaving = need(state, side, a.region, a);
      let best = null, bestScore = stay;
      const group = armiesIn(state, a.region, side).filter(x => x.moves > 0 && !cantAttack(state, x));
      for (const n of neighbors(a.region)) {
        if (n === 'KY' && state.turn < RULES.kentuckyNeutral && state.owner.KY !== side) continue;
        let sc;
        const en = defendersAt(state, n, foe);
        if (en.length) {
          if (cantAttack(state, a) || !group.length) continue;
          const o = odds(state, group, n, bestPlan(state, group, n));
          const want = REGIONS[n].capital || REGIONS[n].key ? bar - 0.1 : bar;
          if (o < want) continue;
          sc = 12 + 15 * (Math.min(o, 2.5) - 1) + value(n) * aim(n) - leaving;
        } else if (state.owner[n] === foe) {
          sc = 12 + value(n) * aim(n) - leaving - (threat(state, side, n) > a.men * 1.5 ? 15 : 0);
        } else {
          sc = ((dist[a.region] ?? 9) - (dist[n] ?? 9)) * 4 + need(state, side, n) * 0.6 - leaving;
          if (a.morale < 45) sc -= 10;
        }
        if (sc > bestScore) { bestScore = sc; best = n; }
      }
      if (best) {
        if (!moveArmy(state, a.id, best).ok) a.moves = 0;
        acted = true;
        if (checkVictory(state)) return;
      } else a.moves = 0;
    }
    if (!acted) return;
  }
}

// Use the railroads to rush an idle army to the objective that needs it most.
function rails(state, side) {
  if (state.sides[side].orders < 1) return;
  const needy = Object.keys(REGIONS).filter(r => state.owner[r] === side && (REGIONS[r].key || REGIONS[r].capital))
    .map(r => [r, need(state, side, r)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  for (const [r] of needy) {
    const helpers = armiesOf(state, side).filter(a => a.region !== r && !neighbors(r).includes(a.region) && !threat(state, side, a.region) && railTargets(state, a).includes(r))
      .sort((x, y) => y.men - x.men);
    if (helpers.length) { railMove(state, helpers[0].id, r); return; }
  }
  // Otherwise ship a quiet army toward the front.
  const dist = distances(state, side);
  const quiet = armiesOf(state, side).filter(a => !threat(state, side, a.region) && need(state, side, a.region) === 0)
    .sort((x, y) => y.men - x.men);
  for (const a of quiet) {
    const here = dist[a.region] ?? 9;
    const best = railTargets(state, a).filter(r => (dist[r] ?? 9) <= here - 2).sort((x, y) => (dist[x] ?? 9) - (dist[y] ?? 9))[0];
    if (best) { railMove(state, a.id, best); return; }
  }
}

export function aiTurn(state, side) {
  if (state.over) return;
  policies(state, side);
  generals(state, side);
  build(state, side);
  rails(state, side);
  moves(state, side);
  seconds(state, side);
}

// Leftover orders put the best free generals to work as seconds-in-command.
function seconds(state, side) {
  const S = state.sides[side];
  const score = g => genRating(g, 'atk', state) + genRating(g, 'def', state);
  for (const a of armiesOf(state, side).filter(x => x.gen && !x.second).sort((x, y) => y.men - x.men)) {
    if (S.orders < 1) return;
    const g = pool(state, side).sort((x, y) => score(y) - score(x))[0];
    if (!g) return;
    appointSecond(state, side, a.id, g);
  }
}


