// The record of a war, for playing it back on the map once it is over.
// A picture of the map is kept at the start of each season (h: 0) and after the player's moves (h: 1).
import { REGIONS } from '../data/regions.js';
import { SCENARIOS } from '../data/scenarios.js';
import { regionsOf } from './state.js';

// Kept small: the whole game is saved after every move.
const snap = (state, h, reports) => ({
  t: state.turn, h,
  u: regionsOf(state, 'USA').join(' '),
  a: state.armies.map(a => [a.id, a.side, a.region, Math.round(a.men * 10) / 10]),
  b: (reports || []).map(r => [r.attacker, r.from, r.region]),
});

export function record(state, h, reports) { state.replay.push(snap(state, h, reports)); }

// The frames of a finished war, or null if none of it was recorded (a save from an older version).
export function playback(state) {
  const rec = state.replay;
  if (!state.over || !rec.length) return null;
  // The last picture is the map as it stands, so a war that ends mid-season is complete.
  const last = rec[rec.length - 1], enemyEnded = last.h === 1 && last.t === state.turn;
  const final = snap(state, enemyEnded ? 0 : 1, enemyEnded ? state.aiReports : state.reports);
  const frames = [...rec, final].map((f, i) => {
    const union = new Set(f.u.split(' '));
    return {
      // A start-of-season picture shows how the season before it ended.
      season: f === final || f.h === 1 || i === 0 ? f.t : f.t - 1,
      mine: f.h === 1,
      owner: Object.fromEntries(Object.keys(REGIONS).map(id => [id, union.has(id) ? 'USA' : 'CSA'])),
      armies: f.a.map(([id, side, region, men]) => ({ id, side, region, men })),
      battles: f.b.map(([side, from, to]) => ({ side, from, to })),
    };
  });
  const start = (SCENARIOS[state.start] || {}).turn || 0;
  return { frames, partial: rec[0].h !== 0 || rec[0].t !== start };
}
