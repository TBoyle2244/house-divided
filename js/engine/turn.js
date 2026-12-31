import { REGIONS, neighbors } from '../data/regions.js';
import { GENERALS } from '../data/generals.js';
import { EVENTS } from '../data/events.js';
import { RULES, DIFFICULTY } from './rules.js';
import { riverCut, newGame, baseGarrison, armiesIn, SIDES, armiesOf, regionsOf, menOf, addWill, clamp, log, isWinter, isAI, movesFor, seasonName, SIDE_NAME, stepUp, xpLevel } from './state.js';
import { checkVictory, finalVerdict, end } from './victory.js';
import { MISSIONS } from '../data/scenarios.js';
import { aiTurn } from './ai.js';
import { suppliedSet } from './supply.js';
import { POLICIES } from './actions.js';
import { rand } from './rng.js';
import { record } from './replay.js';

// Money a side earns each season, before upkeep.
export function income(state, side) {
  let n = RULES.baseIncome[side];
  for (const id of regionsOf(state, side)) {
    const R = REGIONS[id];
    const share = R.owner === side ? 1 : RULES.occupiedIncome; // conquered land pays little
    if (side === 'CSA' && cutOff(state, id)) continue; // cut off beyond the Mississippi
    n += (side === 'CSA' && R.port ? R.income * (1 - state.blockade / 100) : R.income) * share;
  }
  if (side === 'CSA' && riverCut(state)) n -= RULES.river.income;
  if (side === 'CSA') {
    n -= RULES.baseIncome.CSA * 0.7 * (state.blockade / 100); // cotton exports run the blockade
    if (state.flags.emancipation) n *= RULES.emancipation.csaIncome;
  }
  const D = DIFFICULTY[state.difficulty] || DIFFICULTY.normal;
  n *= isAI(state, side) ? D.ai : D.player;
  return Math.round(n);
}
const cutOff = (state, id) => RULES.river.west.includes(id) && riverCut(state);
export const upkeep = (state, side) => Math.round(menOf(state, side) * RULES.upkeep[side]);
export function recruits(state, side) {
  let n = RULES.baseMen[side];
  for (const id of regionsOf(state, side)) if (REGIONS[id].owner === side && !(side === 'CSA' && cutOff(state, id))) n += REGIONS[id].men * RULES.regionMen[side];
  if (side === 'CSA' && riverCut(state)) n -= RULES.river.men;
  if (side === 'USA' && state.flags.emancipation && state.turn >= RULES.emancipation.usctFrom) n += RULES.emancipation.usct;
  if (side === 'USA' && state.flags.draft) n += RULES.draft.perSeason;
  if (side === 'CSA' && state.flags.conscription) n += RULES.conscription.perSeason;
  if (isAI(state, side)) n *= (DIFFICULTY[state.difficulty] || DIFFICULTY.normal).aiMen ?? 1;
  return n;
}

export function applyEffects(state, fx = {}, why = 'events') {
  for (const [side, n] of Object.entries(fx.will || {})) addWill(state, side, n, why);
  for (const [side, n] of Object.entries(fx.money || {})) state.sides[side].money = Math.max(0, state.sides[side].money + n);
  for (const [side, n] of Object.entries(fx.men || {})) state.sides[side].manpower = Math.max(0, state.sides[side].manpower + n);
  if (fx.blockade) state.blockade = clamp(state.blockade + fx.blockade, 0, 95);
  if (fx.recognition && !state.recognized) state.recognition = clamp(state.recognition + fx.recognition, 0, state.flags.emancipation ? RULES.emancipation.cap : 100);
}

// Start a season: new generals arrive, armies and orders reset, real events happen.
export function beginTurn(state) {
  state.reports = [];
  state.willAtStart = { USA: state.sides.USA.will, CSA: state.sides.CSA.will };
  state.news = state.carry || [];
  state.carry = [];
  for (const [id, g] of Object.entries(GENERALS)) {
    if (g.from === state.turn && state.gens[id].status === 'future') {
      state.gens[id].status = 'pool';
      if (state.turn > 0) state.news.push({ title: `${g.name} is ready to command`, text: `${g.note || 'A new general'} Assign him from the Government tab.`, side: g.side });
    }
  }
  // Real deaths away from the battlefield happen whatever the general is doing.
  for (const [id, g] of Object.entries(GENERALS)) {
    if (!g.gone || g.gone.turn !== state.turn || state.gens[id].status === 'dead') continue;
    state.gens[id].status = 'dead';
    for (const a of state.armies) { if (a.gen === id) { a.gen = null; stepUp(state, a); } if (a.second === id) a.second = null; }
    state.news.push({ title: `${g.name} is dead`, text: g.gone.text, side: g.side });
  }
  for (const [id, g] of Object.entries(state.gens)) {
    if (g.status === 'wounded' && g.back <= state.turn) {
      g.status = 'pool';
      state.news.push({ title: `${GENERALS[id].name} is back from his wound`, text: 'Give him a command from the Government tab.', side: GENERALS[id].side });
    }
  }
  for (const s of SIDES) state.sides[s].orders = RULES.orders;
  for (const a of state.armies) {
    a.moves = movesFor(a); a.fought = false; a.moved = false;
    if (a.gen && GENERALS[a.gen].slow && rand(state) < RULES.slow) {
      a.hesitant = state.turn;
      if (!isAI(state, a.side)) state.news.push({ title: `${GENERALS[a.gen].name} hesitates`, text: `${GENERALS[a.gen].name} says ${a.name} isn't ready and won't attack this season. It can still move and dig in. (Cautious generals do this about one season in three.)`, side: a.side });
    }
  }
  for (const e of EVENTS.filter(e => e.turn === state.turn)) {
    if (e.when && !e.when(state)) continue;
    if (e.choice) {
      if (isAI(state, e.choice)) { applyOption(state, e.options[0]); state.news.push({ title: e.title, date: e.date, text: `${e.text} ${SIDE_NAME[e.choice]} chose: ${e.options[0].label}.` }); }
      else state.pending.push(e.title);
    } else {
      applyEffects(state, e.effects);
      state.news.push({ title: e.title, date: e.date, text: e.text });
    }
  }
  // Consequences of earlier decisions come due.
  for (const l of (state.later || []).filter(l => l.turn === state.turn)) {
    applyEffects(state, l.effects, 'decisions');
    state.news.push({ title: `Consequence: ${l.title}`, text: l.text });
  }
  state.later = (state.later || []).filter(l => l.turn > state.turn);
  checkRecognition(state);
  record(state, 0, state.aiReports);
}

// An option's effects, plus its real action if it has one (see act in data/events.js).
export function applyOption(state, o) {
  applyEffects(state, o.effects, 'decisions');
  if (o.later && o.later.turn > state.turn) (state.later = state.later || []).push(o.later);
  if (!o.act) return;
  const [kind, a, b, c] = o.act.split(':');
  const led = state.armies.find(x => x.gen === a);
  // march:<general>: his army gets an extra move this season.
  if (kind === 'march' && led) led.moves += 1;
  // reinforce:<general>:<region>:<men>: men leave his army for your army nearest that region (or its garrison).
  if (kind === 'reinforce' && led) {
    const n = Math.min(+c, Math.max(0, led.men - 5));
    led.men = Math.round((led.men - n) * 10) / 10;
    const there = state.armies.find(x => x.side === led.side && x.region === b && x !== led);
    if (there) there.men += n; else if (state.owner[b] === led.side) state.garrison[b] = (state.garrison[b] || 0) + n;
  }
  if (kind === 'enact' && POLICIES[a] && !state.flags[a]) POLICIES[a].run(state);
  if (kind === 'veterans') veterans(state, a === 'bounty');
  if (kind === 'fire' || kind === 'replace') {
    const army = state.armies.find(x => x.gen === a);
    state.gens[a].status = 'retired'; // removed from command for good, as really happened
    for (const x of state.armies) if (x.second === a) x.second = null;
    if (army) {
      army.gen = null;
      if (b && state.gens[b] && state.gens[b].status === 'pool') { army.gen = b; state.gens[b].status = 'army'; }
      else if (b && army.second === b) { army.second = null; army.gen = b; state.gens[b].status = 'army'; }
      else stepUp(state, army);
    }
  }
}

// The three-year men of 1861 in the Union's veteran and crack armies. With a bounty, whole armies are paid,
// most experienced first, while the money lasts; they take leave. Everyone else goes home.
function veterans(state, bounty) {
  const R = RULES.veterans, union = state.sides.USA;
  const due = armiesOf(state, 'USA').filter(a => xpLevel(a) !== 'green').sort((a, b) => b.xp - a.xp);
  let left = union.money, paid = false;
  for (const a of due) {
    const cost = a.men * R.pay;
    if (bounty && cost <= left + 1e-9) {
      left -= cost;
      paid = true;
      a.furlough = state.turn;
    } else {
      a.men = Math.round(a.men * (1 - R.leave) * 10) / 10;
      a.xp = Math.max(0, a.xp - R.xp);
    }
  }
  if (paid) union.money = Math.max(0, Math.floor(left + 1e-9)); // the treasury counts whole millions
}

export function pendingEvent(state) {
  return state.pending.length ? EVENTS.find(e => e.title === state.pending[0]) : null;
}
export function chooseEvent(state, option) {
  const e = pendingEvent(state);
  if (!e) return { ok: false, error: 'Nothing to decide.' };
  const o = e.options[option];
  if (!o) return { ok: false, error: 'Pick an option.' };
  applyOption(state, o);
  state.pending.shift();
  log(state, `${e.title}: ${o.label}.`, 'policy');
  checkRecognition(state);
  return { ok: true };
}

function checkRecognition(state) {
  if (state.recognized || state.recognition < 100) return;
  const R = RULES.recognized;
  state.recognized = true;
  state.sides.CSA.money += R.money;
  state.blockade = clamp(state.blockade + R.blockade, 0, 95);
  addWill(state, 'CSA', R.will);
  addWill(state, 'USA', R.unionWill);
  const text = 'Britain and France recognize the Confederate States as a nation. Loans and warships flow south and the blockade weakens. (What-if: this never happened.)';
  (state.news = state.news || []).push({ title: 'Europe recognizes the Confederacy', text });
  log(state, text, 'end');
}

function upkeepSide(state, side) {
  const s = state.sides[side];
  s.money += income(state, side) - upkeep(state, side);
  s.manpower += recruits(state, side);
  if (s.money < 0) {
    s.money = 0;
    addWill(state, side, -RULES.unpaid.will, 'unpaid');
    if (state.stats.unpaid) state.stats.unpaid[side]++;
    for (const a of armiesOf(state, side)) a.morale = clamp(a.morale - RULES.unpaid.morale, 10, 100);
    log(state, `${SIDE_NAME[side]} cannot pay its soldiers. Desertion spreads.`);
  }
  const sup = suppliedSet(state, side);
  for (const a of armiesOf(state, side)) {
    if (!sup.has(a.region)) {
      a.men = Math.round(a.men * (1 - RULES.unsupplied.men) * 10) / 10;
      a.morale = clamp(a.morale - RULES.unsupplied.morale, 10, 100);
      a.cut = true;
      a.dug = false;
      continue;
    }
    a.cut = false;
    if (!a.fought) a.morale = clamp(a.morale + RULES.rest + (a.gen && GENERALS[a.gen].trait === 'organizer' ? RULES.organizerRest : 0), 0, 100);
    a.dug = !a.moved;
    if (isWinter(state.turn)) a.men = Math.round(a.men * (1 - RULES.winterLoss) * 10) / 10;
  }
  if (state.turn >= RULES.weariness.from) addWill(state, side, -RULES.weariness[side], 'weariness');
  // Political generals left without a command stir up trouble at home.
  // A seat as second-in-command doesn't satisfy them: they want an army of their own.
  const idle = Object.keys(state.gens).filter(id => ['pool', 'second'].includes(state.gens[id].status) && GENERALS[id].side === side && GENERALS[id].trait === 'political');
  if (idle.length) addWill(state, side, -idle.length * RULES.generals.politicalIdle, 'politics');
  const lost = Object.keys(REGIONS).filter(id => REGIONS[id].owner === side && state.owner[id] !== side).length;
  if (lost) addWill(state, side, -lost * RULES.occupied, 'occupied');
}

// Once the Union holds the whole Mississippi, the Confederacy is cut in two (see RULES.river).
export function checkRiver(state) {
  if (!riverCut(state) || state.flags.riverCut != null) return;
  state.flags.riverCut = state.turn;
  addWill(state, 'CSA', -RULES.river.will, 'river');
  addWill(state, 'USA', RULES.river.unionWill);
  const text = 'The Union holds the whole Mississippi, from Memphis to New Orleans. The Confederacy is cut in two: Arkansas, Texas and the West can no longer send money and men east.';
  (state.carry = state.carry || []).push({ title: 'The Mississippi is lost', text });
  log(state, text, 'capture');
}

// End the season: the computer moves, everyone is paid, then the calendar turns.
export function endTurn(state) {
  if (state.over) return state;
  if (state.pending.length) return state;
  const ai = SIDES.find(s => isAI(state, s));
  const before = state.reports.length;
  record(state, 1, state.reports);
  state.moves = [];
  aiTurn(state, ai);
  state.enemyMoves = state.moves;
  state.moves = [];
  state.aiReports = state.reports.slice(before);
  if (checkVictory(state)) return state;
  for (const side of SIDES) upkeepSide(state, side);
  for (const id of Object.keys(REGIONS)) {
    const own = state.owner[id], home = REGIONS[id].owner;
    if (home === own) { state.garrison[id] = Math.min(baseGarrison(id), (state.garrison[id] || 0) + RULES.garrison.regrow); continue; }
    // Conquered land far from your armies slips away: local fighters wear the garrison down.
    const near = [id, ...neighbors(id)].some(r => armiesIn(state, r, own).length);
    if (near) continue;
    state.garrison[id] = Math.max(0, (state.garrison[id] || 0) - RULES.erode);
    if (state.garrison[id] <= 0) {
      state.owner[id] = home;
      state.garrison[id] = RULES.garrison.regrow;
      addWill(state, home, RULES.capture.normal);
      log(state, `${REGIONS[id].name} rises up and returns to the ${SIDE_NAME[home]}.`, 'capture');
    }
  }
  checkRiver(state);
  if (!state.recognized) state.blockade = clamp(state.blockade + RULES.blockadeDrift, 0, 95);
  state.stats.maxBlockade = Math.max(state.stats.maxBlockade || 0, state.blockade);
  if (state.turn === RULES.election.turn) election(state);
  // What the newspapers report next season: every battle and capture of this one, and how will moved.
  state.lastSeason = {
    turn: state.turn, reports: state.reports.slice(),
    captures: state.log.filter(l => l.turn === state.turn && l.kind === 'capture').map(l => l.text),
    will: { USA: state.sides.USA.will, CSA: state.sides.CSA.will },
    willBefore: state.willAtStart || { USA: state.sides.USA.will, CSA: state.sides.CSA.will },
  };
  if (checkMission(state)) return state;
  state.history.push({ turn: state.turn, will: { USA: state.sides.USA.will, CSA: state.sides.CSA.will }, men: { USA: menOf(state, 'USA'), CSA: menOf(state, 'CSA') } });
  if (checkVictory(state)) return state;
  if (state.turn >= RULES.lastTurn) { finalVerdict(state); return state; }
  state.turn++;
  beginTurn(state);
  log(state, `${seasonName(state.turn)} begins.`, 'season');
  return state;
}

// A mission ends when its goal is met, or at the end of its last season.
export function checkMission(state) {
  const m = state.mission && MISSIONS[state.mission];
  if (!m || state.over) return false;
  const done = m.check(state);
  if (done) { end(state, m.side, `Mission accomplished: ${m.goal}`); state.over.mission = true; return true; }
  if (state.turn >= m.end) {
    end(state, m.side === 'USA' ? 'CSA' : 'USA', `Mission failed: ${m.goal} ${m.fail}`);
    state.over.mission = true;
    return true;
  }
  return false;
}

function election(state) {
  const w = state.sides.USA.will;
  if (w >= RULES.election.need) {
    state.flags.reelected = true;
    addWill(state, 'USA', 5);
    addWill(state, 'CSA', -10, 'election');
    const text = `Lincoln is re-elected with Northern will at ${Math.round(w)}. The South's last hope of a negotiated peace fades.`;
    (state.carry = state.carry || []).push({ title: 'The 1864 election', text });
    log(state, text, 'end');
  } else {
    state.over = { winner: 'CSA', turn: state.turn, why: `Northern will was only ${Math.round(w)} (Lincoln needed ${RULES.election.need}). George McClellan wins the 1864 election and his party's peace platform ends the war. (What-if: Lincoln really won after Atlanta fell.)` };
    log(state, `Confederacy wins. ${state.over.why}`, 'end');
  }
}

export function createGame(opts) {
  const state = newGame(opts);
  beginTurn(state);
  return state;
}
