// What a decision changes right away: make the choice on a copy of the game and compare.
// The real game is never touched.
import { REGIONS } from '../data/regions.js';
import { RULES } from './rules.js';
import { chooseEvent, pendingEvent, income, recruits } from './turn.js';
import { enemyOf, genName, seasonName, xpLevel } from './state.js';
import { isOnLeave } from './battle.js';

const tenth = n => Math.round(n * 10) / 10;
const signed = (n, pre = '', post = '') => `${n > 0 ? '+' : '−'}${pre}${Math.abs(tenth(n))}${post}`;
const copy = s => JSON.parse(JSON.stringify(s));

// Returns { effects: [{ text, good }], later }. good is true or false for the player, or null if neither.
export function previewChoice(state, i) {
  const e = pendingEvent(state), o = e && e.options[i];
  if (!o) return { effects: [], later: false };
  const after = copy(state);
  chooseEvent(after, i);
  const me = state.side, foe = enemyOf(me), rebel = foe === 'CSA' ? 'Rebel' : 'Union';
  const effects = [];
  const push = (text, good) => effects.push({ text, good });
  const num = (label, d, goodIfUp, pre, post) => { d = tenth(d); if (d) push(`${label} ${signed(d, pre, post)}`, goodIfUp === null ? null : (d > 0) === goodIfUp); };

  for (const side of [me, foe]) {
    const a = state.sides[side], b = after.sides[side], mine = side === me;
    num(mine ? 'Your will' : `${rebel} will`, b.will - a.will, mine);
    num(mine ? 'Money' : `${rebel} money`, b.money - a.money, mine, '$', 'M');
    num(mine ? 'Recruits' : `${rebel} recruits`, b.manpower - a.manpower, mine, '', 'k');
  }
  num('Europe', after.recognition - state.recognition, me === 'CSA');
  num('Blockade', after.blockade - state.blockade, me === 'USA');

  // Lasting changes each season. Black soldiers only start to arrive later, so look ahead for them too.
  const at = (s, turn, fn, side) => fn({ ...s, turn }, side);
  for (const side of [me, foe]) {
    const mine = side === me;
    num(mine ? 'Income each season' : `${rebel} income each season`, income(after, side) - income(state, side), mine, '$', 'M');
    const now = tenth(at(after, state.turn, recruits, side) - at(state, state.turn, recruits, side));
    num(mine ? 'Recruits each season' : `${rebel} recruits each season`, now, mine, '', 'k');
    const when = Math.max(state.turn, RULES.emancipation.usctFrom);
    const later = tenth(at(after, when, recruits, side) - at(state, when, recruits, side) - now);
    if (later) push(`${mine ? 'Recruits' : `${rebel} recruits`} each season from ${seasonName(when)} ${signed(later, '', 'k')}`, (later > 0) === mine);
  }

  // Armies, generals and garrisons (only actions on an option change these).
  for (const a of state.armies) {
    const b = after.armies.find(x => x.id === a.id);
    if (!b) continue;
    const mine = a.side === me;
    if (b.gen !== a.gen) {
      if (a.gen) push(`${genName(a.gen)} leaves ${a.name}`, null);
      push(b.gen ? `${genName(b.gen)} takes command of ${a.name}` : `${a.name} has no commander`, null);
    }
    num(`${a.name} men`, b.men - a.men, mine, '', 'k');
    num(`${a.name} moves this season`, b.moves - a.moves, mine);
  }
  // Leave and lost rank, one tag for each kind so a long list of armies stays short.
  const groups = new Map();
  const group = (label, a) => {
    if (!groups.has(label)) groups.set(label, { names: [], good: a.side !== me });
    groups.get(label).names.push(a.name);
  };
  for (const a of state.armies) {
    const b = after.armies.find(x => x.id === a.id);
    if (!b) continue;
    if (isOnLeave(after, b) && !isOnLeave(state, a)) group('On leave, no attacks this season', a);
    const was = xpLevel(a), is = xpLevel(b);
    if (was !== is) group(`Drops from ${was} to ${is}`, a);
  }
  for (const [label, g] of groups) push(`${label}: ${g.names.join(', ')}`, g.good);
  for (const id of Object.keys(REGIONS)) num(`${REGIONS[id].name} garrison`, (after.garrison[id] || 0) - (state.garrison[id] || 0), state.owner[id] === me, '', 'k');
  return { effects, later: !!(o.later && o.later.turn > state.turn) };
}
