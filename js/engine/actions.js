import { REGIONS, adjacent, railNeighbors, neighbors } from '../data/regions.js';
import { GENERALS, NEW_ARMY_NAMES } from '../data/generals.js';
import { RULES } from './rules.js';
import { defendersAt, movesFor, armyById, armiesIn, armiesOf, addArmy, addWill, enemyOf, pool, log, clamp, SIDE_NAME, genName, seasonName } from './state.js';
import { fight, bestPlan, isRouted, isHesitant, isOnLeave, cantAttack, planChance } from './battle.js';
import { rand } from './rng.js';
import { capture } from './capture.js';
import { isSupplied } from './supply.js';

const fail = error => ({ ok: false, error });

// The armies that go when this one attacks: every army with it that can still move and is able to attack.
export const attackGroup = (state, army) => armiesIn(state, army.region, army.side).filter(a => a.moves > 0 && !cantAttack(state, a));

// Has the player moved, fought, recruited or given an order this season? (A decision card doesn't count.)
export const hasActed = state => state.acted === state.turn
  || armiesOf(state, state.side).some(a => a.moved || a.fought) || state.sides[state.side].orders < RULES.orders;

// Move an army to a neighboring region. Into an enemy army, it attacks with every
// friendly army in the same region that can still move.
function moveArmy_(state, armyId, to, { together = true, plan = null } = {}) {
  const army = armyById(state, armyId);
  if (!army) return fail('No such army.');
  if (state.over) return fail('The war is over.');
  if (army.moves <= 0) return fail(`${army.name} has already moved this season.`);
  if (!adjacent(army.region, to)) return fail(`${REGIONS[to].name} is not next to ${REGIONS[army.region].name}.`);
  if (to === 'KY' && state.turn < RULES.kentuckyNeutral && state.owner.KY !== army.side) return fail('Kentucky has declared itself neutral. Nobody may enter it before fall 1861.');
  const side = army.side, foe = enemyOf(side);
  const enemies = defendersAt(state, to, foe);
  if (enemies.length) {
    if (isRouted(state, army)) return fail(`${army.name} is routed after a crushing defeat and can't attack until ${seasonName(army.routed + 1)}.`);
    if (isOnLeave(state, army)) return fail(`${army.name}'s veterans are home on leave until next season, so it can't attack. It can still move or dig in.`);
    if (isHesitant(state, army)) return fail(`${genName(army.gen)} hesitates: ${army.name} won't attack this season. It can still move or dig in.`);
    const group = together ? attackGroup(state, army) : [army];
    for (const a of group) a.moves--;
    (state.moves = state.moves || []).push({ side, from: army.region, to, kind: 'attack', men: Math.round(group.reduce((t, a) => t + a.men, 0)) });
    const report = fight(state, group, to, plan || bestPlan(state, group, to));
    return { ok: true, report };
  }
  army.moves--;
  (state.moves = state.moves || []).push({ side, from: army.region, to, kind: state.owner[to] === side ? 'move' : 'take', men: Math.round(army.men) });
  army.region = to;
  army.moved = true;
  army.dug = false;
  if (state.owner[to] !== side) capture(state, to, side, [army]);
  return { ok: true };
}

// Railroads: an army that hasn't moved rides your own rail lines as far as they go
// through your own regions with no enemy army in them. Uses its move and 1 order.
export function railTargets(state, army) {
  if (!army || army.moves < movesFor(army) || army.moved) return [];
  const side = army.side, foe = enemyOf(side);
  const ok = r => state.owner[r] === side && !armiesIn(state, r, foe).length;
  if (!ok(army.region)) return [];
  const seen = new Set([army.region]), q = [army.region], out = [];
  while (q.length) {
    const r = q.shift();
    for (const n of railNeighbors(r)) if (!seen.has(n) && ok(n)) { seen.add(n); q.push(n); out.push(n); }
  }
  return out;
}
function railMove_(state, armyId, to) {
  const army = armyById(state, armyId);
  if (!army) return fail('No such army.');
  const s = state.sides[army.side];
  if (s.orders < 1) return fail('No government orders left this season.');
  if (army.moved || army.moves < movesFor(army)) return fail('Only an army that has not moved this season can take the train.');
  if (!railTargets(state, army).includes(to)) return fail(`No rail line of yours runs from ${REGIONS[army.region].name} to ${REGIONS[to].name}.`);
  s.orders--;
  const from = army.region;
  army.region = to; army.moves = 0; army.moved = true; army.dug = false;
  (state.moves = state.moves || []).push({ side: army.side, from, to, kind: 'rail', men: Math.round(army.men) });
  log(state, `${army.name} rides the rails from ${REGIONS[from].name} to ${REGIONS[to].name}.`);
  return { ok: true };
}

function recruit_(state, side, armyId) {
  const s = state.sides[side], R = RULES.recruit;
  const army = armyById(state, armyId);
  if (!army || army.side !== side) return fail('Pick one of your armies.');
  if (army.men + R.men > RULES.maxMen) return fail(`An army can't grow past ${RULES.maxMen}k men. Raise a new army instead.`);
  if (!isSupplied(state, side, army.region)) return fail(`${army.name} is cut off from home and can't get recruits.`);
  if (s.money < R.cost) return fail(`Recruiting costs $${R.cost} million.`);
  if (s.manpower < R.men) return fail(`You need ${R.men}k men in the recruit pool.`);
  s.money -= R.cost; s.manpower -= R.men;
  const total = army.men + R.men;
  army.morale = Math.round((army.morale * army.men + 60 * R.men) / total);
  army.xp = Math.round((army.xp || 0) * army.men / total); // green recruits dilute experience
  army.men = total;
  return { ok: true };
}

function raiseArmy_(state, side, region, gen) {
  const s = state.sides[side], R = RULES.raise;
  if (s.orders < 1) return fail('No government orders left this season.');
  if (state.owner[region] !== side) return fail('Raise armies in your own territory.');
  if (armiesIn(state, region, enemyOf(side)).length) return fail('The enemy is there.');
  if (armiesOf(state, side).length >= RULES.maxArmies) return fail(`You can have at most ${RULES.maxArmies} armies.`);
  if (!pool(state, side).includes(gen)) return fail('Pick a general who has no army.');
  if (s.money < R.cost) return fail(`A new army costs $${R.cost} million.`);
  if (s.manpower < R.men) return fail(`You need ${R.men}k men in the recruit pool.`);
  s.orders--; s.money -= R.cost; s.manpower -= R.men;
  const used = new Set(state.armies.map(a => a.name));
  const name = NEW_ARMY_NAMES[side].find(n => !used.has(n)) || `${SIDE_NAME[side]} Army No. ${state.nextId}`;
  const army = addArmy(state, side, name, region, R.men, gen);
  army.morale = 60;
  log(state, `${name} is raised in ${REGIONS[region].name} under ${genName(gen)}.`);
  return { ok: true, army };
}

function changeGeneral_(state, side, armyId, gen) {
  const s = state.sides[side];
  const army = armyById(state, armyId);
  if (!army || army.side !== side) return fail('Pick one of your armies.');
  if (s.orders < 1) return fail('No government orders left this season.');
  const from = state.armies.find(x => x.side === side && x.second === gen); // a second-in-command can be promoted to lead any army
  if (!from && !pool(state, side).includes(gen)) return fail('That general is not free.');
  s.orders--;
  if (army.gen) state.gens[army.gen].status = 'pool';
  if (from) from.second = null;
  army.gen = gen;
  state.gens[gen].status = 'army';
  log(state, `${genName(gen)} takes command of ${army.name}.`);
  return { ok: true };
}

// A free general joins an army as second-in-command (1 order). Pass gen = null to send the second back to the pool (no order).
function appointSecond_(state, side, armyId, gen) {
  const s = state.sides[side];
  const army = armyById(state, armyId);
  if (!army || army.side !== side) return fail('Pick one of your armies.');
  if (!gen) {
    if (!army.second) return fail('That army has no second-in-command.');
    state.gens[army.second].status = 'pool';
    log(state, `${genName(army.second)} leaves ${army.name}.`);
    army.second = null;
    return { ok: true };
  }
  if (s.orders < 1) return fail('No government orders left this season.');
  if (!pool(state, side).includes(gen)) return fail('That general is not free.');
  if (!army.gen) return fail('Give the army a commander first.');
  s.orders--;
  if (army.second) state.gens[army.second].status = 'pool';
  army.second = gen;
  state.gens[gen].status = 'second';
  log(state, `${genName(gen)} joins ${army.name} as second-in-command.`);
  return { ok: true };
}

// Policies: one-time laws and repeatable programs. avail(state) says whether the button works now.
export const POLICIES = {
  navy: { side: 'USA', name: 'Build blockade ships', cost: RULES.navy.cost, repeat: true,
    what: `Adds ${RULES.navy.gain} to the blockade (up to ${RULES.navy.max}). The blockade cuts Confederate income from ports and cotton.`,
    avail: s => s.blockade < RULES.navy.max,
    run: s => { s.blockade = Math.min(RULES.navy.max, s.blockade + RULES.navy.gain); } },
  gunboats: { side: 'USA', name: 'River gunboat fleet', cost: RULES.gunboats.cost, from: RULES.gunboats.from,
    what: `Ironclad gunboats on the western rivers. Union armies fight ${Math.round((RULES.gunboats.bonus - 1) * 100)}% stronger in river regions.`,
    run: s => { s.flags.gunboats = true; } },
  landing: { side: 'USA', name: 'Naval landing', cost: RULES.landing.cost, from: RULES.landing.from, repeat: true, target: 'port',
    what: `The navy lands a new ${RULES.landing.men}k-man army at a Confederate port and attacks it. Needs a free general and ${RULES.landing.men}k recruits. If it fails, the survivors sail back to Fort Monroe.`,
    avail: s => s.sides.USA.manpower >= RULES.landing.men && pool(s, 'USA').length > 0 && armiesOf(s, 'USA').length < RULES.maxArmies },
  emancipation: { side: 'USA', name: 'Emancipation Proclamation', cost: 0, from: RULES.emancipation.from,
    what: `Frees enslaved people in rebel areas and opens the army to Black soldiers (${RULES.emancipation.usct}k more recruits a season from spring 1863). Europe can no longer side with the South: recognition drops ${-RULES.emancipation.recognition} and can't pass ${RULES.emancipation.cap}. Confederate income falls 10%. Some Northern voters object (will ${RULES.emancipation.will}). Lincoln waited for a victory to announce it: you need a battle win this season or last.`,
    avail: s => s.lastWin.USA >= s.turn - 1,
    run: s => {
      s.flags.emancipation = s.turn;
      addWill(s, 'USA', RULES.emancipation.will, 'policies');
      s.recognition = clamp(s.recognition + RULES.emancipation.recognition, 0, RULES.emancipation.cap);
    } },
  draft: { side: 'USA', name: 'Enrollment Act (draft)', cost: 0, from: RULES.draft.from,
    what: `The first national draft. ${RULES.draft.men}k recruits now and ${RULES.draft.perSeason}k more each season. The backlash comes in July 1863: the New York draft riots cost Union will.`,
    run: s => { s.flags.draft = true; s.sides.USA.manpower += RULES.draft.men; addWill(s, 'USA', RULES.draft.will, 'policies'); } },
  envoys: { side: 'CSA', name: 'Send envoys to Europe', cost: RULES.envoys.cost, repeat: true,
    what: `Lobby Britain and France. Recognition +${RULES.envoys.gain}. At 100 they recognize the Confederacy: +$${RULES.recognized.money} million, blockade ${RULES.recognized.blockade}, will +${RULES.recognized.will}.`,
    avail: s => !s.recognized && s.recognition < (s.flags.emancipation ? RULES.emancipation.cap : 100),
    run: s => { s.recognition = clamp(s.recognition + RULES.envoys.gain, 0, s.flags.emancipation ? RULES.emancipation.cap : 100); } },
  conscription: { side: 'CSA', name: 'Conscription Act', cost: 0, from: RULES.conscription.from,
    what: `America's first draft (April 1862). ${RULES.conscription.men}k recruits now and ${RULES.conscription.perSeason}k more each season. Will ${RULES.conscription.will}: "a rich man's war and a poor man's fight."`,
    run: s => { s.flags.conscription = true; s.sides.CSA.manpower += RULES.conscription.men; addWill(s, 'CSA', RULES.conscription.will, 'policies'); } },
  runners: { side: 'CSA', name: 'Blockade runners', cost: RULES.runners.cost, repeat: true,
    what: `Fast steamers slip past Union warships to Bermuda and Nassau with cotton and come back with rifles. Pays back $${RULES.runners.base} million times the share of ships that get through: the tighter the blockade, the less you get.`,
    run: s => { const n = runnersPay(s); s.sides.CSA.money += n; return `Blockade runners bring back $${n} million.`; } },
  raid: { side: 'CSA', name: 'Cavalry raid', cost: RULES.raid.cost, repeat: true, target: 'raid',
    what: `Send horsemen into a Union region next to your land, like Morgan\'s and Stuart\'s raids. ${Math.round(RULES.raid.chance * 100)}% chance: Union will -${RULES.raid.will}, Union treasury -$${RULES.raid.money} million and its garrison there -${RULES.raid.garrison}k. If it fails you lose ${RULES.raid.lost}k recruits.`,
    avail: s => raidTargets(s).length > 0 },
  printMoney: { side: 'CSA', name: 'Print money', cost: 0, repeat: true,
    what: `+$${RULES.printMoney.money} million now, but prices soar: will ${RULES.printMoney.will}.`,
    run: s => { s.sides.CSA.money += RULES.printMoney.money; addWill(s, 'CSA', RULES.printMoney.will, 'printing'); } },
};

export function policyStatus(state, side, id) {
  const p = POLICIES[id];
  if (!p || p.side !== side) return 'Not your policy.';
  if (!p.repeat && state.flags[id]) return 'Already done.';
  if (p.from && state.turn < p.from) return 'Not yet available.';
  if (p.avail && !p.avail(state)) return id === 'emancipation' ? 'Needs a victory this season or last.' : 'Not possible right now.';
  if (state.sides[side].money < p.cost) return `Costs $${p.cost} million.`;
  if (state.sides[side].orders < 1) return 'No government orders left this season.';
  return null;
}

export const runnersPay = s => Math.round(RULES.runners.base * (1 - s.blockade / 100));
// Union regions a Confederate raid can reach: next to land the Confederacy holds.
export const raidTargets = s => Object.keys(REGIONS).filter(r => s.owner[r] === 'USA' && neighbors(r).some(n => s.owner[n] === 'CSA'));
function raid(state, region) {
  if (!raidTargets(state).includes(region)) return fail('Pick a Union region next to your land.');
  const S = state.sides.CSA, R = RULES.raid;
  S.orders--; S.money -= R.cost;
  let msg;
  if (rand(state) < R.chance) {
    addWill(state, 'USA', -R.will, 'raids');
    state.sides.USA.money = Math.max(0, state.sides.USA.money - R.money);
    state.garrison[region] = Math.max(0, (state.garrison[region] || 0) - R.garrison);
    msg = `Raid on ${REGIONS[region].name}: bridges burned and supplies taken. Union will -${R.will}, Union treasury -$${R.money} million.`;
  } else {
    S.manpower = Math.max(0, S.manpower - R.lost);
    msg = `Raid on ${REGIONS[region].name} fails: Union cavalry catches the raiders. You lose ${R.lost}k men.`;
  }
  log(state, msg, 'policy');
  return { ok: true, msg };
}

function enactPolicy_(state, side, id, arg) {
  const why = policyStatus(state, side, id);
  if (why) return fail(why);
  const p = POLICIES[id];
  if (id === 'landing') return landing(state, arg);
  if (id === 'raid') return raid(state, arg);
  state.sides[side].orders--;
  state.sides[side].money -= p.cost;
  const msg = p.run(state);
  if (!p.repeat) state.flags[id] = state.flags[id] || true;
  log(state, `${SIDE_NAME[side]}: ${p.name}.${typeof msg === 'string' ? ' ' + msg : ''}`, 'policy');
  return { ok: true, msg: typeof msg === 'string' ? msg : undefined };
}

function landing(state, region) {
  if (!REGIONS[region] || !REGIONS[region].port || state.owner[region] !== 'CSA') return fail('Pick a Confederate port.');
  const s = state.sides.USA, gen = pool(state, 'USA').sort((a, b) => GENERALS[b].atk - GENERALS[a].atk)[0];
  s.orders--; s.money -= RULES.landing.cost; s.manpower -= RULES.landing.men;
  const used = new Set(state.armies.map(a => a.name));
  const name = NEW_ARMY_NAMES.USA.find(n => !used.has(n)) || `Expedition No. ${state.nextId}`;
  const army = addArmy(state, 'USA', name, 'SEA', RULES.landing.men, gen);
  army.morale = 70;
  log(state, `Union: naval landing at ${REGIONS[region].name} under ${genName(gen)}.`, 'policy');
  if (armiesIn(state, region, 'CSA').length) {
    const report = fight(state, [army], region, bestPlan(state, [army], region));
    if (army.region === 'SEA') army.region = state.owner.PEN === 'USA' ? 'PEN' : 'WAS';
    army.moves = 0;
    return { ok: true, report, army };
  }
  army.region = region;
  army.moves = 0;
  capture(state, region, 'USA', [army]);
  return { ok: true, army };
}

// Every player action, recorded in state.trace when a plan is being made (see engine/suggest.js).
// A move into enemy armies also records its odds, worked out before the battle.
const traced = (kind, fn) => (state, ...args) => {
  let pre = null;
  if (state.trace && kind === 'move') {
    const [armyId, to, opt = {}] = args, a = armyById(state, armyId);
    if (a && defendersAt(state, to, enemyOf(a.side)).length) {
      const group = opt.together === false ? [a] : attackGroup(state, a);
      const plan = opt.plan || bestPlan(state, group, to);
      const D = defendersAt(state, to, enemyOf(a.side));
      pre = { attack: true, plan, chance: planChance(state, group, to, plan), from: a.region, garrison: D.every(d => d.garrison) ? Math.round(D.reduce((t, d) => t + d.men, 0)) : 0 };
    } else if (a) pre = { from: a.region, take: state.owner[to] !== a.side };
  }
  if (state.trace && kind === 'rail') { const a = armyById(state, args[0]); if (a) pre = { from: a.region }; }
  const who = kind === 'move' || kind === 'rail' ? (armyById(state, args[0]) || {}).side : args[0];
  const r = fn(state, ...args);
  if (r.ok && who === state.side) state.acted = state.turn;
  if (r.ok && state.trace) state.trace.push({ kind, args, pre, army: r.army ? r.army.id : null });
  return r;
};
export const moveArmy = traced('move', moveArmy_);
export const railMove = traced('rail', railMove_);
export const recruit = traced('recruit', recruit_);
export const raiseArmy = traced('raise', raiseArmy_);
export const changeGeneral = traced('general', changeGeneral_);
export const appointSecond = traced('second', appointSecond_);
export const enactPolicy = traced('policy', enactPolicy_);
