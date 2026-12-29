// Suggest moves: what the computer would do in your seat this season.
// It plans on a copy of the game that holds only the enemy armies you can see, with its own luck,
// so a suggestion never gives away hidden armies or how a battle will go.
import { REGIONS } from '../data/regions.js';
import { aiTurn } from './ai.js';
import { visibleSet } from './vision.js';
import { armyById, genName } from './state.js';
import { PLANS } from './battle.js';
import { RULES } from './rules.js';
import { POLICIES, moveArmy, railMove, recruit, raiseArmy, changeGeneral, appointSecond, enactPolicy } from './actions.js';
import { dangers } from './advice.js';

const RUN = { move: moveArmy, rail: railMove, recruit, raise: raiseArmy, general: changeGeneral, second: appointSecond, policy: enactPolicy };

export function suggest(state, side = state.side) {
  if (state.over || (state.pending && state.pending.length)) return [];
  const c = JSON.parse(JSON.stringify(state));
  if (c.fog !== false) { const V = visibleSet(c, side); c.armies = c.armies.filter(a => a.side === side || V.has(a.region)); }
  c.rng = (c.rng ^ 0x9e3779b9) >>> 0; // different luck from the real game
  c.trace = []; c.moves = []; c.reports = [];
  aiTurn(c, side);
  const danger = new Set(dangers(state, side).map(d => d.id));
  const out = [];
  for (const t of c.trace) {
    const s = describe(state, c, t, danger);
    if (!s) continue;
    // Several recruits for the same army read as one step.
    const last = t.kind === 'recruit' && out.find(o => o.kind === 'recruit' && o.steps[0].args[1] === t.args[1]);
    if (last) {
      last.steps.push({ kind: t.kind, args: t.args });
      const n = last.steps.length;
      last.text = `Add ${n * RULES.recruit.men}k men to ${armyName(state, c, t.args[1])} ($${n * RULES.recruit.cost}M).`;
      continue;
    }
    out.push(s);
  }
  const moved = new Set(c.trace.filter(t => t.kind === 'move' || t.kind === 'rail').map(t => t.args[0]));
  const still = state.armies.filter(a => a.side === side && a.moves > 0 && !moved.has(a.id));
  if (still.length) out.push({ kind: 'stay', text: `Leave ${still.map(a => a.name).join(', ')} where ${still.length > 1 ? 'they are' : 'it is'} to dig in.`, steps: [] });
  return out;
}

const armyName = (state, c, id) => (armyById(state, id) || armyById(c, id) || { name: 'the new army' }).name;
const where = id => REGIONS[id] ? REGIONS[id].name : id;

function describe(state, c, t, danger) {
  const step = { kind: t.kind, args: t.args };
  const A = id => armyName(state, c, id);
  let text;
  if (t.kind === 'move') {
    const [id, to] = t.args, p = t.pre || {};
    if (p.attack && p.garrison) text = `Take ${where(to)} from its ${p.garrison}k local garrison with ${A(id)}: ${Math.round(p.chance * 100)}% to win.`;
    else if (p.attack) text = `Attack ${where(to)} with ${A(id)}: ${Math.round(p.chance * 100)}% to win (${PLANS[p.plan].name.toLowerCase()}).`;
    else if (p.take) text = `March ${A(id)} into ${where(to)} and take it.`;
    else text = `Move ${A(id)} to ${where(to)}${danger.has(to) ? ', to guard it: the enemy is next door' : ''}.`;
    return { kind: p.attack ? 'attack' : 'move', from: p.from, to, text, steps: [step] };
  }
  if (t.kind === 'rail') return { kind: 'rail', from: t.pre && t.pre.from, to: t.args[1], text: `Send ${A(t.args[0])} by rail to ${where(t.args[1])} (1 order)${danger.has(t.args[1]) ? ': it is in danger' : ''}.`, steps: [step] };
  if (t.kind === 'recruit') return { kind: 'recruit', text: `Add ${RULES.recruit.men}k men to ${A(t.args[1])} ($${RULES.recruit.cost}M).`, steps: [step] };
  if (t.kind === 'raise') return { kind: 'raise', text: `Raise a new army in ${where(t.args[1])} under ${genName(t.args[2])} ($${RULES.raise.cost}M, 1 order).`, steps: [step] };
  if (t.kind === 'general') return { kind: 'general', text: `Give ${A(t.args[1])} to ${genName(t.args[2])} (1 order).`, steps: [step] };
  if (t.kind === 'second') return t.args[2] ? { kind: 'second', text: `Make ${genName(t.args[2])} second-in-command of ${A(t.args[1])} (1 order).`, steps: [step] } : null;
  if (t.kind === 'policy') {
    const P = POLICIES[t.args[1]];
    return { kind: 'policy', text: `${P.name}${t.args[2] && REGIONS[t.args[2]] ? ` (${where(t.args[2])})` : ''}: ${P.cost ? `$${P.cost}M, ` : ''}1 order.`, steps: [step] };
  }
  return null;
}

// Do one suggestion in the real game. Returns the last result (a battle report, if any).
export function doSuggestion(state, s) {
  let res = { ok: true };
  for (const st of s.steps) {
    res = RUN[st.kind](state, ...st.args);
    if (!res.ok) return res;
  }
  return res;
}
