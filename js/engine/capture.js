import { REGIONS } from '../data/regions.js';
import { GENERALS } from '../data/generals.js';
import { RULES } from './rules.js';
import { addWill, log, SIDE_NAME } from './state.js';

// A region changes hands. Losing it costs will; capitals and key objectives cost the most.
export function capture(state, region, side, armies = [], report = null) {
  const prev = state.owner[region];
  if (prev === side) return;
  state.owner[region] = side;
  state.garrison[region] = 0;
  if (state.taken && state.taken[side][region] === undefined) state.taken[side][region] = state.turn; // for the scorecard
  // For the end screen: did an army defend it, or only the local garrison?
  if (state.stats) {
    const F = ((state.stats.falls ||= { USA: { empty: 0, fought: 0, keys: [] }, CSA: { empty: 0, fought: 0, keys: [] } })[prev]);
    const empty = !report || report.skirmish;
    if (empty) F.empty++; else F.fought++;
    if (empty && (REGIONS[region].key || REGIONS[region].capital) && !F.keys.includes(region)) F.keys.push(region);
  }
  // Holding enemy ground takes men: the army leaves some behind as the new garrison.
  if (armies.length && REGIONS[region].owner !== side) {
    const want = REGIONS[region].key || REGIONS[region].capital ? RULES.occupy.key : RULES.occupy.normal;
    const a = armies.slice().sort((x, y) => y.men - x.men)[0];
    const n = Math.min(want, Math.max(0, a.men - 1));
    a.men = Math.round((a.men - n) * 10) / 10;
    state.garrison[region] = n;
  }
  const R = REGIONS[region], C = RULES.capture;
  let hit = R.capital ? C.capital : R.key ? C.key : C.normal;
  const raider = armies.some(a => a.gen && GENERALS[a.gen].trait === 'raider');
  if (raider) hit *= 2;
  // Losing your own land hurts in full; losing land you had conquered hurts half as much.
  // Taking back your own land restores what losing it cost.
  const liberated = R.owner === side;
  addWill(state, prev, liberated ? -hit / 2 : -hit, 'cities');
  addWill(state, side, liberated ? hit : hit / 2);
  let text = `${SIDE_NAME[side]} takes ${R.name}.`;
  if (R.capital) text = `${SIDE_NAME[side]} captures ${R.name}, the enemy capital!`;
  if (region === 'ATL' && side === 'USA' && state.turn >= 12 && state.turn <= 14) {
    addWill(state, 'USA', 5);
    text += ' "Atlanta is ours, and fairly won." Northern spirits soar before the election.';
  }
  if (region === 'VIC' && side === 'USA') text += ' "The Father of Waters again goes unvexed to the sea."';
  if (raider) text += ' The raid wrecks railroads and farms, a double blow to the enemy\'s will.';
  if (report) report.notes.push(text);
  log(state, text, 'capture');
}
