import { REGIONS, KEYS } from '../data/regions.js';
import { REAL_CAPTURES } from '../data/scenarios.js';
import { GENERALS } from '../data/generals.js';
import { seasonName, SIDE_NAME } from './state.js';

const REAL_END = 16; // Lee surrendered at Appomattox in spring 1865

// You vs. history: when each key objective fell in your war and in the real one.
export function scorecard(state) {
  const me = state.side;
  const rows = KEYS.map(id => {
    const real = REAL_CAPTURES[id];
    const held = state.startHeld.includes(id);
    const t = state.taken.USA[id];
    let you, diff = null;
    if (held) you = 'Union-held when you began';
    else if (t !== undefined) { you = seasonName(t); diff = real.turn - t; } // > 0: the Union was ahead of history
    else if (state.over || state.turn > real.turn) { you = state.over ? 'Never fell' : 'Not yet'; diff = -Infinity; }
    else you = 'Not yet'; // the war isn't over and history hasn't reached that date either
    // Good for you: the Union ahead of history, or the Confederacy holding out longer.
    const good = diff === null ? null : me === 'USA' ? diff > 0 : diff < 0;
    const even = diff === 0;
    return { id, name: REGIONS[id].name, you, real: `${seasonName(real.turn)} (${real.date})`, diff, good, even, held };
  });
  const o = state.over;
  const lines = [];
  const counted = rows.filter(r => !r.held && r.diff !== null && isFinite(r.diff));
  const ahead = counted.filter(r => r.diff > 0).length, behind = counted.filter(r => r.diff < 0).length;
  if (counted.length) lines.push(`The Union took ${counted.length} key objective${counted.length > 1 ? 's' : ''}: ${ahead} sooner than in history, ${behind} later.`);
  if (o) {
    if (o.winner === 'USA') lines.push(o.turn < REAL_END ? `The Union won ${REAL_END - o.turn} season${REAL_END - o.turn > 1 ? 's' : ''} sooner than it really did.` : 'The Union won in the same season it really did.');
    else lines.push('The Confederacy survived, which did not happen. (What-if)');
  }
  const S = state.stats;
  const battles = S.battles[me] || 0;
  if (battles) lines.push(`You fought ${battles} battle${battles > 1 ? 's' : ''} and won ${S.won[me]}. Your armies lost ${Math.round(S.lost[me])},000 men in battle; the enemy lost ${Math.round(S.lost[me === 'USA' ? 'CSA' : 'USA'])},000.`);
  return { rows, lines, side: SIDE_NAME[me] };
}

// Achievements. Each test runs when a war ends, for the side you played.
export const ACHIEVEMENTS = [
  { id: 'union', name: 'The Union restored', text: 'Win as the Union.', test: s => win(s, 'USA') },
  { id: 'dixie', name: 'Southern independence', text: 'Win as the Confederacy. (What-if)', test: s => win(s, 'CSA') },
  { id: 'early', name: 'Ahead of the clock', text: 'Win as the Union before spring 1865.', test: s => win(s, 'USA') && s.over.turn < REAL_END },
  { id: 'vicksburg', name: 'Ahead of Grant', text: 'As the Union, take Vicksburg before summer 1863.', test: s => s.side === 'USA' && s.taken.USA.VIC < REAL_CAPTURES.VIC.turn },
  { id: 'river', name: 'Unvexed to the sea', text: 'As the Union, take both Vicksburg and New Orleans yourself and hold them at the end.', test: s => s.side === 'USA' && ['VIC', 'NOL'].every(id => s.taken.USA[id] !== undefined && s.owner[id] === 'USA') },
  { id: 'atlanta', name: 'Atlanta is ours', text: 'As the Union, take Atlanta by fall 1864, before the election.', test: s => s.side === 'USA' && s.taken.USA.ATL <= REAL_CAPTURES.ATL.turn },
  { id: 'richmond', name: 'On to Richmond', text: 'As the Union, take Richmond before spring 1865.', test: s => s.side === 'USA' && s.taken.USA.RIC < REAL_CAPTURES.RIC.turn },
  { id: 'reelected', name: 'Four more years', text: 'As the Union, see Lincoln re-elected in 1864.', test: s => s.side === 'USA' && !!s.flags.reelected },
  { id: 'anaconda', name: 'Anaconda', text: 'As the Union, tighten the blockade to 75% or more.', test: s => s.side === 'USA' && (s.stats.maxBlockade || 0) >= 75 },
  { id: 'richmond-stands', name: 'Richmond stands', text: 'As the Confederacy, never lose Richmond, to the end of the war.', test: s => s.side === 'CSA' && s.taken.USA.RIC === undefined && s.owner.RIC === 'CSA' },
  { id: 'north', name: 'Carry the war north', text: 'As the Confederacy, capture Pennsylvania, Ohio, Maryland or Washington.', test: s => s.side === 'CSA' && ['PHL', 'OHI', 'MD', 'WAS'].some(id => s.taken.CSA[id] !== undefined) },
  { id: 'europe', name: 'Friends abroad', text: 'As the Confederacy, win recognition from Britain and France. (What-if)', test: s => s.side === 'CSA' && s.recognized },
  { id: 'veteran', name: 'Seasoned commander', text: 'Have one of your generals win 6 battles.', test: s => Object.keys(s.gens).some(id => (s.gens[id].wins || 0) >= 6 && GENERALS[id].side === s.side) },
  { id: 'hard', name: 'Against the odds', text: 'Win any war on Hard.', test: s => win(s, s.side) && s.difficulty === 'hard' },
  { id: 'late', name: 'The last campaign', text: 'Win a war that starts in 1864.', test: s => win(s, s.side) && s.start === 1864 },
];
const win = (s, side) => !!s.over && s.over.winner === side && s.side === side;

export function earnedAchievements(state) {
  if (!state.over) return [];
  return ACHIEVEMENTS.filter(a => { try { return a.test(state); } catch (e) { return false; } }).map(a => a.id);
}
