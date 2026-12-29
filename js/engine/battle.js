import { REGIONS, neighbors } from '../data/regions.js';
import { GENERALS } from '../data/generals.js';
import { RULES, DIFFICULTY } from './rules.js';
import { between, rand } from './rng.js';
import { defendersAt, armiesIn, genRating, genName, seasonName, enemyOf, isWinter, addWill, clamp, log , SIDE_NAME, stepUp, freeGenerals, isAI, xpPower, xpLevel } from './state.js';
import { capture, captureSwing } from './capture.js';

// How a battle costs men and will. fight() and the attack sheet's preview (stakes) both read these.
export const BATTLE = { winLoss: [0.06, 0.11], loseLoss: [0.12, 0.2], decisiveLoss: 0.08, decisive: 1.6, surrenderWill: 5 };
export const battleSwing = size => clamp(1 + size / 8, 1, 6); // will the loser loses; the winner gains half
const tenth = n => Math.round(n * 10) / 10;
// Where beaten defenders can fall back to. With none, they surrender.
const retreats = (state, region, side, foe) => neighbors(region).filter(n => state.owner[n] === foe && !armiesIn(state, n, side).length);

const moraleF = m => 0.5 + m / 200;
// Spirit in battle, with the difficulty's bonus for the player's armies (Easy).
const spiritOf = (state, a) => Math.min(100, a.morale + (isAI(state, a.side) ? 0 : (DIFFICULTY[state.difficulty] || DIFFICULTY.normal).spirit || 0));
const star = r => RULES.attack.base + r * RULES.attack.perStar;
const gunboat = (state, side, region) => (side === 'USA' && state.flags.gunboats && REGIONS[region].river ? RULES.gunboats.bonus : 1);
const bestOf = (state, armies, kind) => armies.map(a => a.gen).sort((x, y) => genRating(y, kind, state) - genRating(x, kind, state))[0] || null;

// Battle plans. The attacker picks one; each changes strength, luck and losses.
export const PLANS = {
  frontal: { name: 'Frontal assault', luck: [0.75, 1.25], aLoss: 1.2, dLoss: 1,
    what: 'Straight at them. Normal odds and luck, but the attacker loses 20% more men.' },
  flank: { name: 'Flank march', luck: [0.6, 1.4], aLoss: 0.9, dLoss: 1,
    what: 'March around their side. +5% strength, and 5% more for each point your general\'s attack beats their general\'s defense (5% less for each point below). Luck swings much wider.' },
  siege: { name: 'Siege', luck: [0.85, 1.15], aLoss: 0.6, dLoss: 0.6, spirit: 10,
    what: 'Dig trenches and starve them out. Only against forts or a dug-in enemy. Forts count half and digging in doesn\'t help them. Steady luck and fewer losses for both sides, but trench life costs your army 10 spirit, win or lose.' },
};
export const planAllowed = (state, defenders, region, plan) =>
  plan !== 'siege' || (REGIONS[region].fort || 1) > 1 || defenders.some(d => d.dug);

function flankBonus(state, attackers, defenders) {
  const a = genRating(bestOf(state, attackers, 'atk'), 'atk', state), d = genRating(bestOf(state, defenders, 'def'), 'def', state);
  return 1.05 + 0.05 * (a - d);
}

export const isRouted = (state, a) => (a.routed || -1) >= state.turn;
// A cautious general (slow in GENERALS) sometimes hesitates: his army won't attack this season.
export const isHesitant = (state, a) => a.hesitant === state.turn;
// Veterans who signed again are home on leave for the season (see RULES.veterans).
export const isOnLeave = (state, a) => a.furlough === state.turn;
export const cantAttack = (state, a) => isRouted(state, a) || isHesitant(state, a) || isOnLeave(state, a);
const routedF = (state, a) => (isRouted(state, a) ? RULES.routed.power : 1) * (a.second ? 1 + RULES.second.bonus : 1) * xpPower(a);
// Strength before luck, so the game (and the computer) can show odds.
export function attackPower(state, attackers, region, plan = 'frontal', defenders = null) {
  if (!attackers.length) return 0;
  const gen = bestOf(state, attackers, 'atk');
  let p = 0;
  for (const a of attackers) p += a.men * moraleF(spiritOf(state, a)) * routedF(state, a);
  p *= star(genRating(gen, 'atk', state)) * gunboat(state, attackers[0].side, region);
  if (isWinter(state.turn)) p *= RULES.winterAttack;
  if (plan === 'flank') p *= flankBonus(state, attackers, defenders || defendersAt(state, region, enemyOf(attackers[0].side)));
  return p;
}
export function defensePower(state, defenders, region, plan = 'frontal') {
  if (!defenders.length) return 0;
  const gen = bestOf(state, defenders, 'def');
  const siege = plan === 'siege';
  let p = 0;
  for (const a of defenders) p += a.men * moraleF(spiritOf(state, a)) * routedF(state, a) * (a.dug && !siege ? RULES.dugIn : 1);
  const home = defenders[0].side === 'CSA' && REGIONS[region].owner === 'CSA' ? RULES.homeGround : 1;
  const fort = REGIONS[region].fort || 1;
  return p * RULES.defenseEdge * star(genRating(gen, 'def', state)) * (siege ? 1 + (fort - 1) * RULES.siegeFort : fort) * home * gunboat(state, defenders[0].side, region);
}
export function odds(state, attackers, region, plan = 'frontal') {
  const defenders = defendersAt(state, region, enemyOf(attackers[0].side));
  const d = defensePower(state, defenders, region, plan);
  return d ? attackPower(state, attackers, region, plan, defenders) / d : 99;
}
// Chance to win with a plan, or null if the plan can't be used here.
export function planChance(state, attackers, region, plan = 'frontal') {
  const defenders = defendersAt(state, region, enemyOf(attackers[0].side));
  if (!planAllowed(state, defenders, region, plan)) return null;
  return winChance(odds(state, attackers, region, plan), ...PLANS[plan].luck);
}
export function bestPlan(state, attackers, region) {
  let best = 'frontal', bc = -1;
  for (const p of Object.keys(PLANS)) { const c = planChance(state, attackers, region, p); if (c !== null && c > bc + 0.02) { bc = c; best = p; } }
  return best;
}

// What an attack puts at stake, before it is fought: men lost (yours) and will lost, as ranges.
export function stakes(state, attackers, region, plan = 'frontal') {
  const side = attackers[0].side, foe = enemyOf(side);
  const defenders = defendersAt(state, region, foe);
  const P = PLANS[plan], r = odds(state, attackers, region, plan), [lo, hi] = P.luck;
  const worst = r * lo / hi, best = r * hi / lo; // the lowest and highest the battle ratio can come out
  const loss = (armies, frac, mult) => armies.reduce((t, a) => t + tenth(a.men * (frac * mult)), 0);
  const range = (always, can) => [BATTLE.loseLoss[0] + (always ? BATTLE.decisiveLoss : 0), BATTLE.loseLoss[1] + (can ? BATTLE.decisiveLoss : 0)];
  const theirs = range(worst > BATTLE.decisive, best > BATTLE.decisive); // defender's share if you win
  const yours = range(best < 1 / BATTLE.decisive, worst < 1 / BATTLE.decisive); // your share if you lose
  const win = BATTLE.winLoss.map(f => tenth(loss(attackers, f, P.aLoss)));
  const lose = yours.map(f => tenth(loss(attackers, f, P.aLoss)));
  const skirmish = !!(defenders[0] && defenders[0].garrison);
  const swing = (mine, f) => mine.map((n, i) => (skirmish ? 0 : battleSwing(n + loss(defenders, f[i], P.dLoss))));
  const place = state.owner[region] === side ? null : captureSwing(state, region, side, attackers);
  const surrender = !skirmish && !retreats(state, region, side, foe).length ? defenders.length * BATTLE.surrenderWill : 0;
  return {
    skirmish, win, lose, place, surrender,
    enemyWill: swing(win, theirs).map(n => tenth(n + (place ? place.loser : 0) + surrender)), // if you win
    yourWill: swing(lose, BATTLE.winLoss).map(tenth), // if you lose
  };
}

// Why a battle will come out as it does: every multiplier that favoured one side, biggest first.
// Multiplied together (and divided for the other side) they give the battle's own strength ratio.
function reasons(state, attackers, defenders, region, plan, luckA, luckD) {
  const side = attackers[0].side, foe = enemyOf(side);
  const out = [];
  const add = (k, ratio, data = {}) => {
    if (!(ratio > 0) || Math.abs(ratio - 1) < 0.0005) return;
    out.push({ k, side: ratio > 1 ? side : foe, f: ratio > 1 ? ratio : 1 / ratio, ...data });
  };
  // Each army's multipliers, taken one at a time so each one's share is exact.
  const parts = (armies, dugIn) => {
    const steps = [a => moraleF(spiritOf(state, a)), a => (isRouted(state, a) ? RULES.routed.power : 1),
      a => (a.second ? 1 + RULES.second.bonus : 1), a => xpPower(a), a => (a.dug && dugIn ? RULES.dugIn : 1)];
    const sums = [0, 0, 0, 0, 0, 0];
    let spirit = 0;
    for (const a of armies) {
      let p = a.men;
      sums[0] += p;
      steps.forEach((f, i) => { p *= f(a); sums[i + 1] += p; });
      spirit += spiritOf(state, a) * a.men;
    }
    return { men: sums[0], f: steps.map((_, i) => sums[i + 1] / sums[i]), spirit: spirit / sums[0] };
  };
  const A = parts(attackers, false), D = parts(defenders, plan !== 'siege');
  // Sides are given as [the side helped, the other side] so the screen can name both numbers.
  const both = (a, d, ratio) => (ratio > 1 ? [a, d] : [d, a]);
  add('men', A.men / D.men, { n: both(Math.round(A.men), Math.round(D.men), A.men / D.men) });
  add('spirit', A.f[0] / D.f[0], { n: both(Math.round(A.spirit), Math.round(D.spirit), A.f[0] / D.f[0]) });
  add('routed', A.f[1] / D.f[1]);
  add('second', A.f[2] / D.f[2]);
  add('veterans', A.f[3] / D.f[3]);
  add('dug', 1 / D.f[4]);
  const ag = bestOf(state, attackers, 'atk'), dg = bestOf(state, defenders, 'def');
  const ar = genRating(ag, 'atk', state), dr = genRating(dg, 'def', state), gr = star(ar) / star(dr);
  add('general', gr, { name: genName(gr > 1 ? ag : dg), n: both(ar, dr, gr), attacking: gr > 1 });
  add('gunboats', gunboat(state, side, region) / gunboat(state, foe, region));
  if (isWinter(state.turn)) add('winter', RULES.winterAttack);
  if (plan === 'flank') add('flank', flankBonus(state, attackers, defenders));
  const fort = REGIONS[region].fort || 1;
  add('fort', 1 / (plan === 'siege' ? 1 + (fort - 1) * RULES.siegeFort : fort), { siege: plan === 'siege' });
  if (foe === 'CSA' && REGIONS[region].owner === 'CSA') add('home', 1 / RULES.homeGround);
  add('edge', 1 / RULES.defenseEdge);
  add('luck', luckA / luckD);
  return out.sort((x, y) => y.f - x.f);
}

// Fight a battle. attackers all start in one region and attack the next one.
export function fight(state, attackers, region, plan = 'frontal') {
  const side = attackers[0].side, foe = enemyOf(side);
  const from = attackers[0].region;
  const defenders = defendersAt(state, region, foe);
  if (!planAllowed(state, defenders, region, plan)) plan = 'frontal';
  const P = PLANS[plan];
  const chance = planChance(state, attackers, region, plan);
  const luckA = between(state, ...P.luck);
  const luckD = between(state, ...P.luck);
  const why = reasons(state, attackers, defenders, region, plan, luckA, luckD); // before anything changes
  const A = attackPower(state, attackers, region, plan, defenders) * luckA;
  const D = defensePower(state, defenders, region, plan) * luckD;
  const ratio = A / D;
  const won = ratio > 1;
  const decisive = ratio > BATTLE.decisive || ratio < 1 / BATTLE.decisive;
  const lossFrac = () => between(state, ...BATTLE.loseLoss) + (decisive ? BATTLE.decisiveLoss : 0);
  const winFrac = () => between(state, ...BATTLE.winLoss);
  const aFrac = (won ? winFrac() : lossFrac()) * P.aLoss;
  const dFrac = (won ? lossFrac() : winFrac()) * P.dLoss;
  let aLoss = 0, dLoss = 0;
  for (const a of attackers) { const l = Math.round(a.men * aFrac * 10) / 10; a.men = Math.round((a.men - l) * 10) / 10; aLoss += l; }
  for (const a of defenders) { const l = Math.round(a.men * dFrac * 10) / 10; a.men = Math.round((a.men - l) * 10) / 10; dLoss += l; }
  aLoss = Math.round(aLoss * 10) / 10; dLoss = Math.round(dLoss * 10) / 10;

  const winners = won ? attackers : defenders, losers = won ? defenders : attackers;
  const winSide = won ? side : foe, loseSide = won ? foe : side;
  for (const a of winners) a.morale = clamp(a.morale + 5, 0, 100);
  for (const a of losers) a.morale = clamp(a.morale - (decisive ? 25 : 15), 10, 100);
  // A crushing defeat leaves the beaten army routed for a while (see RULES.routed).
  const routed = decisive && !(defenders[0] && defenders[0].garrison) ? losers.filter(a => !a.garrison) : [];
  for (const a of routed) a.routed = state.turn + RULES.routed.seasons;
  if (P.spirit) for (const a of attackers) a.morale = clamp(a.morale - P.spirit, 10, 100);

  const skirmish = !!(defenders[0] && defenders[0].garrison);
  const size = aLoss + dLoss;
  const swing = skirmish ? 0 : battleSwing(size);
  addWill(state, winSide, swing / 2);
  addWill(state, loseSide, -swing, 'battles');
  const east = ['NVA', 'FRE', 'RIC', 'SHN', 'MD', 'PHL', 'WAS', 'PEN'].includes(region);
  if (!state.recognized && !skirmish) {
    const r = winSide === 'CSA' ? (east ? 6 : 3) : -(east ? 4 : 2);
    state.recognition = clamp(state.recognition + r, 0, state.flags.emancipation ? RULES.emancipation.cap : 100);
  }
  state.lastWin[winSide] = state.turn;
  if (!skirmish && winSide === 'CSA' && REGIONS[region].owner === 'USA') state.flags.northWin = state.turn; // a Confederate win on Northern soil
  if (state.stats && !skirmish) {
    for (const sd of [side, foe]) state.stats.battles[sd]++;
    state.stats.won[winSide]++;
    state.stats.lost[side] += aLoss; state.stats.lost[foe] += dLoss;
  }

  const name = skirmish ? `Skirmish at ${REGIONS[region].name}` : REGIONS[region].battle;
  const report = {
    turn: state.turn, region, from, name, skirmish, plan, attacker: side, winner: winSide, decisive,
    aGen: genName(bestOf(state, attackers, 'atk')), dGen: genName(bestOf(state, defenders, 'def')),
    aMen: Math.round(attackers.reduce((t, a) => t + a.men, 0) + aLoss), dMen: Math.round(defenders.reduce((t, a) => t + a.men, 0) + dLoss),
    aLoss, dLoss, notes: [], why, chance,
  };

  // Experience: battles make veterans. A skirmish teaches the winner a little.
  for (const a of [...attackers, ...defenders]) {
    if (a.garrison) continue;
    const was = xpLevel(a), win = winners.includes(a);
    a.xp = Math.min(100, (a.xp || 0) + (skirmish ? (win ? RULES.xp.skirmish : 0) : win ? RULES.xp.win : RULES.xp.loss));
    if (xpLevel(a) !== was) report.notes.push(`${a.name} is now ${xpLevel(a)}: it fights ${Math.round((xpPower(a) - 1) * 100)}% harder.`);
  }
  for (const a of routed) report.notes.push(`${a.name} is routed: it can't attack and fights at ${Math.round(RULES.routed.power * 100)}% until the end of ${seasonName(a.routed)}.`);
  // Real deaths: a general fighting in the season he really died meets the same fate.
  // Otherwise, in a real battle, any general can be wounded or killed.
  const G = RULES.generals;
  for (const a of [...attackers, ...defenders]) {
    if (a.garrison) continue;
    if (a.second) {
      const s2 = a.second, f2 = GENERALS[s2].fate;
      if (f2 && f2.turn === state.turn) { state.gens[s2].status = 'dead'; report.notes.push(f2.text); a.second = null; }
      else if (!skirmish) {
        const r2 = rand(state);
        if (r2 < G.killed) { state.gens[s2].status = 'dead'; report.notes.push(`${GENERALS[s2].name}, second-in-command, is killed in the fighting. (What-if)`); a.second = null; }
        else if (r2 < G.killed + G.wound) { state.gens[s2].status = 'wounded'; state.gens[s2].back = state.turn + 1 + G.woundSeasons; report.notes.push(`${GENERALS[s2].name}, second-in-command, is wounded. (What-if)`); a.second = null; }
      }
    }
    if (!a.gen) continue;
    const f = GENERALS[a.gen].fate, name = GENERALS[a.gen].name;
    if (f && f.turn === state.turn) {
      state.gens[a.gen].status = 'dead';
      report.notes.push(f.text);
      a.gen = null;
      continue;
    }
    if (skirmish) continue;
    const roll = rand(state);
    if (roll < G.killed) {
      state.gens[a.gen].status = 'dead';
      report.notes.push(`${name} is killed in the fighting. (What-if)`);
      a.gen = null;
    } else if (roll < G.killed + G.wound) {
      state.gens[a.gen].status = 'wounded';
      state.gens[a.gen].back = state.turn + 1 + G.woundSeasons;
      report.notes.push(`${name} is wounded and will be out until ${seasonName(state.gens[a.gen].back)}. Pick a new commander. (What-if)`);
      a.gen = null;
    }
  }
  // Victories teach: every few wins, the winning commander gets better.
  const lead = won ? bestOf(state, attackers, 'atk') : bestOf(state, defenders, 'def');
  if (lead && !skirmish && state.gens[lead].status === 'army') {
    const g = state.gens[lead];
    g.wins = (g.wins || 0) + 1;
    if (g.wins % G.winsToGrow === 0) {
      const kind = genRating(lead, 'atk', state) <= genRating(lead, 'def', state) && genRating(lead, 'atk', state) < G.max ? 'atk' : 'def';
      if (genRating(lead, kind, state) < G.max) {
        g[kind] = (g[kind] || 0) + 1;
        report.notes.push(`${GENERALS[lead].name} learns from victory: ${kind === 'atk' ? 'attack' : 'defense'} now ${genRating(lead, kind, state)}.`);
      }
    }
  }

  for (const a of attackers) { a.fought = true; a.moved = true; a.dug = false; }
  if (won) {
    // Defenders fall back to the friendly neighbor with the most of their own men, or surrender.
    const back = retreats(state, region, side, foe);
    for (const d of defenders) {
      if (d.garrison) { report.notes.push(`The ${d.name} is overrun.`); continue; }
      if (back.length) {
        back.sort((x, y) => armiesIn(state, y, foe).length - armiesIn(state, x, foe).length);
        d.region = back[0];
        d.dug = false;
        report.notes.push(`${d.name} falls back to ${REGIONS[back[0]].name}.`);
      } else {
        report.notes.push(`${d.name} is surrounded and surrenders with ${d.men}k men.`);
        freeGenerals(state, d);
        addWill(state, foe, -BATTLE.surrenderWill, 'battles');
        state.armies = state.armies.filter(x => x !== d);
      }
    }
    for (const a of attackers) a.region = region;
    capture(state, region, side, attackers, report);
  } else {
    for (const a of attackers) a.region = from;
  }
  if (!won && defenders[0] && defenders[0].garrison) state.garrison[region] = Math.max(0, Math.round(defenders[0].men));
  for (const a of state.armies) if (a.men < 1) freeGenerals(state, a);
  state.armies = state.armies.filter(a => a.men >= 1);
  for (const a of [...attackers, ...defenders]) { const up = stepUp(state, a); if (up && !a.garrison) report.notes.push(`${GENERALS[up].name} steps up to command ${a.name}.`); }
  state.reports.push(report);
  log(state, `${name}: ${SIDE_NAME[winSide]} victory${decisive ? ' (decisive)' : ''}. Losses: ${SIDE_NAME[side]} ${aLoss}k, ${SIDE_NAME[foe]} ${dLoss}k.`, 'battle');
  return report;
}


// Chance the attacker wins, from the same luck range the battle uses.
export function winChance(r, lo = 0.75, hi = 1.25) {
  let w = 0, n = 0;
  for (let i = 0; i < 25; i++) for (let j = 0; j < 25; j++) {
    const a = lo + (hi - lo) * (i + 0.5) / 25, d = lo + (hi - lo) * (j + 0.5) / 25;
    n++; if (r * a / d > 1) w++;
  }
  return w / n;
}
