// Plain words for the "Why" block in a battle report, from the reasons fight() stored on it.
import { SIDE_NAME, enemyOf } from './state.js';
import { RULES } from './rules.js';

const pct = f => `+${Math.max(1, Math.round((f - 1) * 100))}%`;
const WORDS = {
  men: r => `Bigger army: ${r.n[0]}k against ${r.n[1]}k`,
  spirit: r => `Higher spirit: ${r.n[0]} against ${r.n[1]}`,
  general: r => `Better general: ${r.name}, ${r.attacking ? 'attack' : 'defense'} ${r.n[0]} against ${r.attacking ? 'defense' : 'attack'} ${r.n[1]}`,
  routed: r => `Routed ${SIDE_NAME[enemyOf(r.side)]} troops: ${pct(r.f)} to the other side`,
  second: r => `Second-in-command: ${pct(r.f)}`,
  veterans: r => `More veterans: ${pct(r.f)}`,
  dug: r => `Dug in: ${pct(r.f)}`,
  gunboats: r => `River gunboats: ${pct(r.f)}`,
  winter: () => `Winter: attackers fought at ${Math.round(RULES.winterAttack * 100)}%`,
  flank: r => (r.side === r.attacker ? `Flank march: ${pct(r.f)}` : `Flank march went wrong: ${pct(r.f)} for the defender`),
  fort: r => `Forts${r.siege ? ', halved by the siege' : ''}: ${pct(r.f)}`,
  home: r => `Home ground: ${pct(r.f)}`,
  edge: r => `Defending with rifled muskets: ${pct(r.f)}`,
  luck: r => `Luck went the ${SIDE_NAME[r.side]}'s way: ${pct(r.f)}`,
};

// How the result compares with the odds, told to the player (attacking or defending).
export function oddsLine(report, me) {
  if (report.chance === undefined || report.chance === null) return '';
  const attacking = report.attacker === me, won = report.winner === me;
  const p = attacking ? Math.round(report.chance * 100) : 100 - Math.round(report.chance * 100);
  const shown = p <= 0 && won ? 'under 1' : p >= 100 && !won ? 'over 99' : p;
  const verdict = p >= 45 && p <= 55 ? `close to even, and you ${won ? 'won' : 'lost'}`
    : won ? (p < 50 ? 'a win against the odds' : 'you won, as expected')
      : p > 50 ? 'a loss against the odds' : 'the odds were against you';
  return `You had a${/^(8|11|18)/.test(String(shown)) ? 'n' : ''} ${shown}% chance${attacking ? '' : ' to hold'}: ${verdict}.`;
}

// Up to 3 things that helped the winner, and the biggest real thing against them.
// Returns null for reports saved before reasons were kept.
export function explain(report, me) {
  if (!report.why) return null;
  const say = r => WORDS[r.k]({ ...r, attacker: report.attacker });
  const sorted = [...report.why].sort((a, b) => b.f - a.f);
  const mine = sorted.filter(r => r.side === report.winner);
  const big = mine.filter(r => r.f >= 1.03).slice(0, 3);
  const against = sorted.find(r => r.side !== report.winner && r.f >= 1.05);
  return { helped: (big.length ? big : mine.slice(0, 1)).map(say), against: against ? say(against) : null, odds: oddsLine(report, me) };
}
