import { REGIONS, KEYS } from '../data/regions.js';
import { GENERALS, START_ARMIES } from '../data/generals.js';
import { SCENARIOS, MISSIONS } from '../data/scenarios.js';
import { RULES } from './rules.js';

export const SIDES = ['USA', 'CSA'];
export const SIDE_NAME = { USA: 'Union', CSA: 'Confederacy' };
export const enemyOf = side => (side === 'USA' ? 'CSA' : 'USA');
const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'];

export function seasonName(turn) {
  const year = 1861 + Math.floor(turn / 4);
  const s = SEASONS[turn % 4];
  return s === 'Winter' ? `Winter ${year}–${String(year + 1).slice(2)}` : `${s} ${year}`;
}
export const isWinter = turn => turn % 4 === 3;

export function newGame({ side = 'USA', difficulty = 'normal', seed = Date.now(), fog = true, start = 1861, mission = null } = {}) {
  if (mission && MISSIONS[mission]) { side = MISSIONS[mission].side; start = MISSIONS[mission].start; }
  const S = RULES.start;
  const state = {
    v: 1, side, difficulty, fog, turn: 0, rng: seed >>> 0, nextId: 1,
    owner: {}, garrison: {}, armies: [], gens: {},
    sides: {
      USA: { ...S.USA, orders: RULES.orders, raised: 0 },
      CSA: { ...S.CSA, orders: RULES.orders, raised: 0 },
    },
    blockade: S.blockade, recognition: S.recognition, recognized: false,
    flags: {}, lastWin: { USA: -9, CSA: -9 }, acted: -1, // acted: the last season the player did something
    log: [], reports: [], pending: [], over: null, history: [], moves: [], enemyMoves: [], replay: [],
    later: [], mission: mission && MISSIONS[mission] ? mission : null, lastSeason: null, willAtStart: null, start: 1861, startHeld: [], taken: { USA: {}, CSA: {} },
    stats: { battles: { USA: 0, CSA: 0 }, won: { USA: 0, CSA: 0 }, lost: { USA: 0, CSA: 0 }, maxBlockade: S.blockade, willLost: { USA: {}, CSA: {} }, unpaid: { USA: 0, CSA: 0 }, falls: { USA: { empty: 0, fought: 0, keys: [] }, CSA: { empty: 0, fought: 0, keys: [] } } },
  };
  for (const id of Object.keys(REGIONS)) { state.owner[id] = REGIONS[id].owner; state.garrison[id] = baseGarrison(id); }
  for (const [id, g] of Object.entries(GENERALS)) state.gens[id] = newGen(g);
  const sc = SCENARIOS[start];
  if (!sc || !sc.turn) { for (const a of START_ARMIES) addArmy(state, a.side, a.name, a.region, a.men, a.gen); return state; }
  applyScenario(state, +start, sc);
  if (state.mission && MISSIONS[state.mission].setup) MISSIONS[state.mission].setup(state);
  return state;
}

// A later start: put the map, armies and generals where they really stood.
function applyScenario(state, start, sc) {
  state.start = start;
  state.turn = sc.turn;
  for (const s of SIDES) Object.assign(state.sides[s], sc.sides[s]);
  state.blockade = sc.blockade; state.recognition = sc.recognition;
  state.stats.maxBlockade = sc.blockade;
  Object.assign(state.flags, sc.flags);
  for (const id of sc.union) {
    state.owner[id] = 'USA';
    state.garrison[id] = REGIONS[id].key ? RULES.occupy.key : RULES.occupy.normal;
  }
  state.startHeld = [...sc.union];
  for (const [id, g] of Object.entries(GENERALS)) {
    const dead = (g.fate && g.fate.turn < sc.turn) || (g.gone && g.gone.turn < sc.turn);
    if (dead) state.gens[id].status = 'dead';
    else if ((sc.retired || []).includes(id)) state.gens[id].status = 'retired';
    else if (g.from < sc.turn) state.gens[id].status = 'pool';
  }
  const xp = Object.entries(RULES.xp.start).filter(([t]) => +t <= sc.turn).map(([, v]) => v).pop() || 0; // armies of a later start have seen war
  for (const a of sc.armies) {
    const army = addArmy(state, a.side, a.name, a.region, a.men, a.gen);
    army.xp = a.xp ?? xp;
    if (a.second) { army.second = a.second; state.gens[a.second].status = 'second'; }
  }
  state.lastWin = { USA: sc.turn - 1, CSA: sc.turn - 1 };
  if (riverCut(state)) state.flags.riverCut = sc.turn - 1; // already cut before this start: no fresh shock
  return state;
}

export function addArmy(state, side, name, region, men, gen) {
  const army = { id: state.nextId++, name, side, region, men, morale: 80, xp: 0, gen: gen || null, second: null, moves: 0, fought: false, moved: false, dug: false };
  if (gen) state.gens[gen].status = 'army';
  state.armies.push(army);
  return army;
}

// Experience level: green, veteran or crack.
export const xpLevel = a => (a.garrison ? null : (a.xp || 0) >= RULES.xp.crack ? 'crack' : (a.xp || 0) >= RULES.xp.veteran ? 'veteran' : 'green');
export const xpPower = a => RULES.xp.power[xpLevel(a)] || 1;
// The Union holds the whole Mississippi, so the Confederacy is cut in two.
export const riverCut = state => RULES.river.cities.every(id => state.owner[id] === 'USA');
export const armyById = (state, id) => state.armies.find(a => a.id === id);
export const armiesIn = (state, region, side) => state.armies.filter(a => a.region === region && (!side || a.side === side));
export const armiesOf = (state, side) => state.armies.filter(a => a.side === side);
export const menOf = (state, side) => Math.round(armiesOf(state, side).reduce((t, a) => t + a.men, 0));
export const regionsOf = (state, side) => Object.keys(state.owner).filter(id => state.owner[id] === side);
export const keysHeld = (state, side) => KEYS.filter(id => state.owner[id] === side);
export const newGen = g => ({ status: g.from <= 0 ? 'pool' : 'future', wins: 0, atk: 0, def: 0, back: 0 });
// A general's rating: the game's base rating plus what he has learned in battle.
export const genRating = (gen, kind, state) => (gen ? Math.min(5, GENERALS[gen][kind] + ((state && state.gens[gen] && state.gens[gen][kind]) || 0)) : 1);
export const genName = gen => (gen ? GENERALS[gen].name : 'No commander');
export const pool = (state, side) => Object.keys(state.gens).filter(id => state.gens[id].status === 'pool' && GENERALS[id].side === side);
// When an army loses its commander, its second-in-command takes over.
export function stepUp(state, army) {
  if (army.gen || !army.second) return null;
  army.gen = army.second; army.second = null;
  state.gens[army.gen].status = 'army';
  return army.gen;
}
// Send an army's generals back to the free pool (its army is gone).
export function freeGenerals(state, army) {
  for (const g of [army.gen, army.second]) if (g && state.gens[g] && ['army', 'second'].includes(state.gens[g].status)) state.gens[g].status = 'pool';
}
export const movesFor = army => (army.gen && GENERALS[army.gen].trait === 'fast' ? 2 : 1);
export const isAI = (state, side) => state.side !== side;

export function log(state, text, kind = 'info') {
  state.log.unshift({ turn: state.turn, text, kind });
  if (state.log.length > 200) state.log.length = 200;
}

export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
// why: what caused the change. Losses are added up in stats.willLost so the end screen can say why a side gave up.
export function addWill(state, side, n, why = 'events') {
  const before = state.sides[side].will;
  state.sides[side].will = clamp(Math.round((before + n) * 10) / 10, 0, 100);
  const lost = before - state.sides[side].will;
  if (lost > 0 && state.stats) {
    const W = (state.stats.willLost ||= { USA: {}, CSA: {} })[side];
    W[why] = Math.round(((W[why] || 0) + lost) * 10) / 10;
  }
}

// Local troops and forts guard each home region even with no army there.
export function baseGarrison(id) {
  const R = REGIONS[id], G = RULES.garrison;
  return R.capital ? G.capital : R.key ? G.key : R.guard ? G.north : G.base;
}
// Who fights for a region: its armies, or if none, its garrison.
export function defendersAt(state, region, side) {
  const armies = armiesIn(state, region, side);
  if (armies.length || state.owner[region] !== side || !(state.garrison[region] > 0)) return armies;
  return [{ id: 0, name: `${REGIONS[region].name} garrison`, side, region, men: state.garrison[region], morale: 70, gen: null, dug: true, garrison: true }];
}
