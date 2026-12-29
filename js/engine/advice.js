// Plain-language help for the player: how the war is won or lost, money, what to do this season,
// and why a war ended the way it did. No DOM, so it can be tested in Node.
import { RULES } from './rules.js';
import { REGIONS, KEYS, neighbors } from '../data/regions.js';
import { GENERALS } from '../data/generals.js';
import { SIDE_NAME, enemyOf, seasonName, armiesOf, armiesIn, defendersAt, keysHeld, regionsOf, pool, isAI, genRating, genName } from './state.js';
import { income, upkeep } from './turn.js';
import { planChance, PLANS, cantAttack } from './battle.js';
import { POLICIES, policyStatus, runnersPay } from './actions.js';
import { isSupplied } from './supply.js';
import { visibleSet } from './vision.js';

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const left = (state, turn) => Math.max(0, turn - state.turn);

// Every way the war can end, from `side`'s point of view, with where things stand now.
// Each goal: { win: true/false, title, now, pct (0-100, how close that ending is) }.
export function goals(state, side) {
  const U = state.sides.USA.will, C = state.sides.CSA.will;
  const keys = keysHeld(state, 'USA').length, ric = state.owner.RIC === 'USA';
  const toEnd = left(state, RULES.lastTurn), toVote = left(state, RULES.election.turn);
  const end = seasonName(RULES.lastTurn), vote = seasonName(RULES.election.turn);
  const unionGoals = [
    { who: 'USA', title: 'Break the South\'s will to 0', now: `Rebel will is ${Math.round(C)}. Every Union win and every Southern city taken lowers it.`, pct: 100 - C },
    { who: 'USA', title: `Hold Richmond, or ${RULES.keysToWin} of the 7 key cities, in ${end}`,
      now: `The Union holds ${keys} of 7${ric ? ', Richmond included' : ''}. ${toEnd ? `${plural(toEnd, 'season')} to go.` : 'This is the last season.'}`,
      pct: ric ? 100 : Math.round(keys / RULES.keysToWin * 100) },
  ];
  const southGoals = [
    { who: 'CSA', title: 'Break the North\'s will to 0', now: `Union will is ${Math.round(U)}. Every Southern win and every raid lowers it.`, pct: 100 - U },
    { who: 'CSA', title: `Union will under ${RULES.election.need} at the ${vote} election`,
      now: state.turn > RULES.election.turn ? (state.flags.reelected ? 'Too late: Lincoln was re-elected.' : 'The election is over.')
        : `Union will is ${Math.round(U)}. ${toVote ? `${plural(toVote, 'season')} until the vote.` : 'The vote is this season.'} Under ${RULES.election.need}, Lincoln loses and the North makes peace.`,
      pct: state.turn > RULES.election.turn ? 0 : U < RULES.election.need ? 100 : Math.max(0, Math.round(100 - (U - RULES.election.need) * 2)) },
    { who: 'CSA', title: `Still stand in ${end}`, now: `If the Union doesn't hold Richmond or ${RULES.keysToWin} key cities then, the South wins. It holds ${keys} now${ric ? ', Richmond included' : ''}.`,
      pct: ric || keys >= RULES.keysToWin ? 0 : Math.round(Math.min(100, state.turn / RULES.lastTurn * 100)) },
  ];
  const mine = side === 'USA' ? unionGoals : southGoals, theirs = side === 'USA' ? southGoals : unionGoals;
  return [...mine.map(g => ({ ...g, win: true })), ...theirs.map(g => ({ ...g, win: false }))]
    .map(g => ({ ...g, pct: Math.max(0, Math.min(100, Math.round(g.pct))) }));
}

// Money: what you have, what comes in, what the armies cost, and what is left next season.
export function budget(state, side) {
  const S = state.sides[side];
  const inc = income(state, side), pay = upkeep(state, side), net = inc - pay;
  const next = S.money + net;
  let warn = null;
  if (next < 0) warn = `Next season you can't pay your soldiers: ${SIDE_NAME[side]} will -${RULES.unpaid.will} and every army's spirit -${RULES.unpaid.morale}. Don't recruit now${side === 'CSA' ? ', and think about blockade runners or printing money' : ''}.`;
  else if (net < 0) warn = `Army pay is more than your income, so the treasury shrinks by ${money(-net)} a season. At this rate it runs out in ${plural(Math.max(1, Math.floor(next / -net) + 1), 'season')}.`;
  return { money: S.money, income: inc, pay, net, next, warn, perRecruit: Math.round(RULES.recruit.men * RULES.upkeep[side]) };
}
const money = n => `$${Math.round(n)}M`;

// How much will drifts down each season with no battles at all.
export function willDrift(state, side) {
  const parts = [];
  if (state.turn >= RULES.weariness.from) parts.push([RULES.weariness[side], 'war weariness']);
  const lost = regionsOf(state, enemyOf(side)).filter(id => REGIONS[id].owner === side).length;
  if (lost) parts.push([lost * RULES.occupied, `${plural(lost, 'home region')} held by the enemy`]);
  const idle = pool(state, side).filter(g => GENERALS[g].trait === 'political').length;
  if (idle) parts.push([idle * RULES.generals.politicalIdle, `${plural(idle, 'political general')} without a command`]);
  const total = Math.round(parts.reduce((t, p) => t + p[0], 0) * 10) / 10;
  return { total, parts };
}

// What the player can still do this season and what each thing costs. ok=false means not now, with why.
export function actionList(state, side) {
  const S = state.sides[side], mine = armiesOf(state, side);
  const moves = mine.reduce((t, a) => t + Math.max(0, a.moves), 0);
  const ready = mine.filter(a => a.moves > 0).length;
  const out = [];
  const canRecruit = mine.some(a => a.men + RULES.recruit.men <= RULES.maxMen && isSupplied(state, side, a.region));
  out.push({ name: `Add ${RULES.recruit.men}k men to an army`, cost: RULES.recruit.cost, order: false,
    ok: S.money >= RULES.recruit.cost && S.manpower >= RULES.recruit.men && canRecruit,
    why: S.money < RULES.recruit.cost ? 'not enough money' : S.manpower < RULES.recruit.men ? 'not enough recruits' : !canRecruit ? 'no army can take more' : '',
    note: `also +${money(RULES.recruit.men * RULES.upkeep[side])} army pay every season after` });
  out.push({ name: `Raise a new ${RULES.raise.men}k army`, cost: RULES.raise.cost, order: true,
    ok: S.orders > 0 && S.money >= RULES.raise.cost && S.manpower >= RULES.raise.men && pool(state, side).length > 0 && mine.length < RULES.maxArmies,
    why: S.orders < 1 ? 'no orders left' : S.money < RULES.raise.cost ? 'not enough money' : S.manpower < RULES.raise.men ? 'not enough recruits' : !pool(state, side).length ? 'no free general' : mine.length >= RULES.maxArmies ? `already ${RULES.maxArmies} armies` : '',
    note: `also +${money(RULES.raise.men * RULES.upkeep[side])} army pay every season after` });
  out.push({ name: 'Second-in-command for an army', cost: 0, order: true, ok: S.orders > 0 && pool(state, side).length > 0 && mine.some(a => a.gen),
    why: S.orders < 1 ? 'no orders left' : !pool(state, side).length ? 'no free general' : '' });
  out.push({ name: 'Change an army\'s general', cost: 0, order: true, ok: S.orders > 0 && pool(state, side).length > 0,
    why: S.orders < 1 ? 'no orders left' : !pool(state, side).length ? 'no free general' : '' });
  out.push({ name: 'Move by railroad (farther than one step)', cost: 0, order: true, ok: S.orders > 0 && ready > 0, why: S.orders < 1 ? 'no orders left' : !ready ? 'no army can move' : '' });
  for (const [id, p] of Object.entries(POLICIES)) {
    if (p.side !== side || (!p.repeat && state.flags[id])) continue;
    if (p.from && state.turn < p.from) continue;
    const why = policyStatus(state, side, id);
    out.push({ name: p.name, cost: p.cost, order: true, ok: !why, why: why ? why.replace(/\.$/, '').toLowerCase() : '' });
  }
  return { moves, ready, armies: mine.length, orders: S.orders, list: out };
}

// What a general's special trait means for where he should go.
export const TRAIT_USE = {
  cavalry: `Cavalry: his army sees ${RULES.vision.cavalry} regions away instead of ${RULES.vision.army}, as commander or second. Put him with an army on the front line.`,
  fast: 'Fast: as commander his army moves twice a season. Best leading an army that attacks.',
  raider: 'Raider: regions his army takes cost the enemy double will. Best leading an army that attacks.',
  organizer: `Organizer: as commander his army gets back ${RULES.organizerRest} more spirit when it rests. Good for an army that fights often.`,
  political: `Political: costs ${RULES.generals.politicalIdle} will a season unless he leads an army (a seat as second doesn't count). Give him a quiet army, or accept the cost.`,
};
const r = (g, k, s) => genRating(g, k, s);
// Where each free general fits best, and why: [{ gen, kind: 'command'|'second', army, text, gain }].
export function generalAdvice(state, side) {
  const mine = armiesOf(state, side), out = [];
  for (const g of pool(state, side)) {
    let best = null;
    for (const a of mine) {
      const da = r(g, 'atk', state) - r(a.gen, 'atk', state), dd = r(g, 'def', state) - r(a.gen, 'def', state);
      const gain = (da + dd) * (1 + a.men / 100);
      if (!best || gain > best.gain) best = { a, da, dd, gain };
    }
    const T = GENERALS[g].trait;
    if (best && best.da + best.dd >= 2) {
      const a = best.a;
      out.push({ gen: g, kind: 'command', army: a.id, gain: best.gain,
        text: `Best as commander of ${a.name} (${Math.round(a.men)}k): attack ${r(a.gen, 'atk', state)} → ${r(g, 'atk', state)}, defense ${r(a.gen, 'def', state)} → ${r(g, 'def', state)}. ${a.gen ? `${genName(a.gen)} would become free.` : 'It has no commander now.'}` });
      continue;
    }
    const open = mine.filter(a => a.gen && !a.second).sort((x, y) => y.men - x.men)[0];
    if (open) out.push({ gen: g, kind: 'second', army: open.id, gain: 0,
      text: `No army needs him as commander. Make him second-in-command of ${open.name}, your biggest army without one: +${Math.round(RULES.second.bonus * 100)}% strength, and he takes over if ${genName(open.gen)} is wounded or killed.` });
    else out.push({ gen: g, kind: 'wait', army: null, gain: 0, text: 'Every army already has a commander and a second. Keep him in reserve for when a general falls, or raise a new army for him.' });
  }
  return out.map(x => ({ ...x, trait: TRAIT_USE[GENERALS[x.gen].trait] || '' }));
}

// Your key cities and capital with more enemy men you can see next door than your own armies inside.
export function dangers(state, side) {
  const foe = enemyOf(side), V = state.fog === false ? null : visibleSet(state, side);
  const seenFoe = r => (!V || V.has(r)) ? armiesIn(state, r, foe).reduce((t, a) => t + a.men, 0) : 0;
  return regionsOf(state, side).filter(id => REGIONS[id].key || REGIONS[id].capital === side).map(id => ({
    id, threat: neighbors(id).reduce((t, n) => t + seenFoe(n), 0), def: armiesIn(state, id, side).reduce((t, a) => t + a.men, 0),
  })).filter(d => d.threat > d.def).sort((a, b) => b.threat - a.threat);
}

// A few suggestions for this season, most urgent first.
export function seasonPlan(state, side) {
  const tips = [], foe = enemyOf(side), S = state.sides[side];
  const V = state.fog === false ? null : visibleSet(state, side);
  const B = budget(state, side);
  const U = state.sides.USA.will, mine = armiesOf(state, side);
  const seenFoe = r => (!V || V.has(r)) ? armiesIn(state, r, foe).reduce((t, a) => t + a.men, 0) : 0;
  if (B.next < 0) tips.push({ kind: 'bad', text: `Money: next season's army pay (${money(B.pay)}) is more than you'll have (${money(B.money + B.income)}). Don't recruit this season.${side === 'CSA' ? ' Blockade runners or printing money can fill the gap.' : ''}` });
  else if (B.net < 0) tips.push({ kind: 'warn', text: `Money: your armies cost ${money(-B.net)} a season more than you earn. Every ${RULES.recruit.men}k you add costs another ${money(B.perRecruit)} a season, forever. Keep some money back.` });
  // Danger: enemy armies you can see next to your key cities or capital.
  for (const { id, threat, def } of dangers(state, side)) {
    tips.push({ kind: 'bad', text: `Danger at ${REGIONS[id].name}: about ${Math.round(threat)}k enemy men next door, ${def ? `only ${Math.round(def)}k of yours there` : 'and none of your armies there'}. ${REGIONS[id].capital ? 'Losing your capital costs ' + RULES.capture.capital + ' will.' : 'Losing a key city costs ' + RULES.capture.key + ' will.'} Move an army in and don't move it: armies that stay put dig in.` });
  }
  // Good attacks.
  const best = [];
  for (const a of mine) {
    if (a.moves <= 0 || cantAttack(state, a)) continue;
    const group = armiesIn(state, a.region, side).filter(x => x.moves > 0 && !cantAttack(state, x));
    for (const n of neighbors(a.region)) {
      if (V && !V.has(n)) continue;
      if (!armiesIn(state, n, foe).length) continue; // only real armies, not local garrisons
      if (n === 'KY' && state.turn < RULES.kentuckyNeutral && state.owner.KY !== side) continue;
      const c = Math.max(...Object.keys(PLANS).map(p => planChance(state, group, n, p) ?? 0));
      best.push({ a, n, c });
    }
  }
  best.sort((x, y) => y.c - x.c);
  const good = best.filter(b => b.c >= 0.6);
  if (good.length) tips.push({ kind: 'good', text: `Good odds: ${good.slice(0, 2).map(b => `${b.a.name} attacking ${REGIONS[b.n].name} (${Math.round(b.c * 100)}%)`).join('; ')}. Attacks under 50% usually lose men and will.` });
  else if (best.length && side === 'USA') tips.push({ kind: 'info', text: `No attack has good odds yet (best ${Math.round(best[0].c * 100)}%). Add men or wait for a better general, then strike: a loss costs will.` });
  // Side strategy.
  if (side === 'CSA') {
    tips.push({ kind: 'info', text: `Strategy: hold Richmond and the key cities dug in, but don't only defend: a South that never attacks loses. Take every attack at 60% or better and retake lost cities. Those wins push Union will (${Math.round(U)} now) toward ${RULES.election.need}; under that at the ${seasonName(RULES.election.turn)} election, you win.` });
  } else {
    const held = keysHeld(state, 'USA').length;
    const near = KEYS.filter(k => state.owner[k] === 'CSA' && neighbors(k).some(n => state.owner[n] === 'USA')).map(k => REGIONS[k].name);
    tips.push({ kind: 'info', text: `Strategy: you hold ${held} of 7 key cities and need Richmond or ${RULES.keysToWin} by ${seasonName(RULES.lastTurn)}.${near.length ? ` Within one step of your land: ${near.join(', ')}.` : ''} Keep Union will above ${RULES.election.need} for the ${seasonName(RULES.election.turn)} election.` });
    if (state.turn >= RULES.election.turn - 4 && state.turn <= RULES.election.turn && U < RULES.election.need + 10)
      tips.push({ kind: 'bad', text: `Election: Union will is ${Math.round(U)} and Lincoln needs ${RULES.election.need} in ${seasonName(RULES.election.turn)}. Avoid risky attacks; a big win or a key city (Atlanta!) helps most.` });
  }
  // Free generals.
  const GA = generalAdvice(state, side);
  if (GA.length && S.orders > 0) {
    const top = GA.filter(x => x.kind === 'command').sort((x, y) => y.gain - x.gain)[0];
    tips.push({ kind: top ? 'good' : 'info', text: `${plural(GA.length, 'general')} without an army.${top ? ` Best move: give ${genName(top.gen)} command of ${state.armies.find(a => a.id === top.army).name}.` : ' Make one a second-in-command of a big army (+' + Math.round(RULES.second.bonus * 100) + '%).'} The Government tab says where each one fits best.` });
  }
  // Orders.
  if (S.orders > 0) {
    const L = actionList(state, side).list.filter(x => x.order && x.ok && x.cost <= Math.max(0, B.next));
    const pick = side === 'USA' ? ['Build blockade ships', 'River gunboat fleet', 'Raise a new'] : ['Blockade runners', 'Send envoys to Europe', 'Cavalry raid'];
    const sug = pick.map(p => L.find(x => x.name.startsWith(p))).filter(Boolean).map(x => x.name);
    tips.push({ kind: 'info', text: `You have ${plural(S.orders, 'government order')} left this season (Government tab).${sug.length ? ` Worth a look: ${sug.join(', ')}.` : ''} Unused orders don't carry over.` });
  }
  return tips;
}

const WEST = ['NSH', 'CHA', 'ATL', 'VIC', 'NOL'];
const THE = { USA: 'the Union', CSA: 'the Confederacy' };
const cap = t => t[0].toUpperCase() + t.slice(1);
const WHY = {
  battles: 'lost battles', cities: 'cities and regions taken by the enemy', unpaid: 'seasons the soldiers went unpaid',
  weariness: 'war weariness (every season from 1862)', occupied: 'home regions under enemy occupation', politics: 'idle political generals',
  raids: 'Confederate cavalry raids', events: 'real events', decisions: 'your decisions and their consequences', policies: 'laws you passed',
  printing: 'printing money', election: 'Lincoln\'s re-election', river: 'losing the Mississippi',
};
const FIX = {
  battles: 'Pick your battles: attack at 60% or better, and keep armies dug in where the enemy is strong. As the South, you still have to win some battles to wear Northern will down.',
  cities: 'Guard Richmond and the key cities: keep a big army in them, dug in, and watch what moves next door.',
  unpaid: 'Watch the money line: every 10k men you add costs pay every season. Stop recruiting before army pay passes income.',
  weariness: 'The longer the war, the more it wears on will. Wins and taken cities are the only things that raise it.',
  occupied: 'Take your land back, or stop the enemy taking it: each region they hold drains will every season.',
  events: 'Some history can\'t be avoided. Make up for it with wins.',
};

// The biggest reasons this war was lost, said as things to do differently, biggest first.
function lessonsFor(state, me, L, lostKeys, back) {
  const out = [], W = Object.fromEntries(L.map(l => [l.why, l.n]));
  const F = (state.stats.falls && state.stats.falls[me]) || { empty: 0, fought: 0, keys: [] };
  const b = state.stats.battles[me], w = state.stats.won[me];
  const names = ids => ids.map(k => REGIONS[k].name).join(', ');
  // Cities that fell with nobody defending them.
  if ((W.cities || 0) >= 6) {
    const emptyKeys = F.keys.filter(k => state.owner[k] !== me);
    if (emptyKeys.length) out.push([W.cities + 5, `${names(emptyKeys)} fell with no army of yours inside, to the local garrison alone. ${F.empty} of the ${F.empty + F.fought} regions you lost fell that way. A garrison can't stop a Union army: each season, look at the Danger tips on the Plan tab and move an army into the threatened city before the enemy gets there, then leave it to dig in.`]);
    else {
      const hit = [...new Set([...lostKeys, ...back])];
      const west = hit.filter(k => WEST.includes(k));
      out.push([W.cities, west.length > hit.length / 2 ? `The war was lost in the West (${names(west)}). Keep a strong army at Chattanooga and Nashville and move armies by rail to whichever western city is threatened.` : FIX.cities]);
    }
  }
  // Too few battles, or too many lost.
  if (me === 'CSA' && b < 6) out.push([Math.max(W.battles || 0, 12), `You fought ${plural(b, 'battle')} all war and won ${w}. In our test wars the South's wins came from winning battles, about 6 a war, which drives Northern will down before the fall 1864 election. When the Plan tab shows an attack at 60% or better, take it.`]);
  else if (b && w / b < 0.4 && (W.battles || 0) >= 6) out.push([W.battles, `You won ${w} of ${b} battles, and lost battles cost ${W.battles} will. Attack only at 60% or better, and let armies that stay put dig in where the enemy is strong.`]);
  if ((W.decisions || 0) >= 6) out.push([W.decisions, `Your decisions and their later consequences cost ${W.decisions} will. The first choice is what really happened, not the safest one: read both advisors and weigh will against money and men.`]);
  if ((W.printing || 0) >= 6) out.push([W.printing, `Printing money cost ${W.printing} will. Blockade runners and fewer new men are cheaper ways to pay.`]);
  if ((W.unpaid || 0) >= 4) out.push([W.unpaid, FIX.unpaid]);
  if ((W.occupied || 0) >= 8) out.push([W.occupied, `Enemy-held home regions drained ${W.occupied} will, a little every season. Retaking a region nearby with a strong army stops the drain and wins back will.`]);
  if ((W.events || 0) >= 15) out.push([W.events - 10, `Real events you can't stop cost ${W.events} will. Only wins and taken cities make up for them.`]);
  return out.sort((x, y) => y[0] - x[0]).slice(0, 3).map(x => x[1]);
}

// Where a side's will went over the war, biggest first: [{ why, n, text }].
export function willLosses(state, side) {
  const W = (state.stats && state.stats.willLost && state.stats.willLost[side]) || {};
  return Object.entries(W).filter(([, n]) => n >= 0.5).sort((a, b) => b[1] - a[1])
    .map(([why, n]) => ({ why, n: Math.round(n), text: WHY[why] || why }));
}

// Why the war ended this way, said to the player.
export function warSummary(state) {
  const o = state.over; if (!o) return null;
  const me = state.side, won = o.winner === me, loser = o.winner === 'USA' ? 'CSA' : 'USA';
  const lines = [];
  const U = Math.round(state.sides.USA.will), C = Math.round(state.sides.CSA.will);
  if (state.sides[loser].will <= 0) lines.push(`${cap(THE[loser])}'s will to fight reached 0.`);
  else if (o.turn === RULES.election.turn && loser === 'USA') lines.push(`Union will was ${U} at the election; Lincoln needed ${RULES.election.need}.`);
  else if (o.turn >= RULES.lastTurn) lines.push(`The war ran to ${seasonName(RULES.lastTurn)}. The Union held ${keysHeld(state, 'USA').length} key cities${state.owner.RIC === 'USA' ? ' and Richmond' : ''}; it needed Richmond or ${RULES.keysToWin}.`);
  const L = willLosses(state, loser);
  if (L.length) lines.push(`Where ${THE[loser]}'s will went: ${L.slice(0, 4).map(l => `${l.text} ${l.n}`).join(', ')}.`);
  const winner = o.winner, lostKeys = KEYS.filter(k => REGIONS[k].owner === loser && state.owner[k] === winner);
  const capital = Object.keys(REGIONS).find(id => REGIONS[id].capital === loser);
  if (state.owner[capital] === winner) {
    const t = state.taken && state.taken[winner] && state.taken[winner][capital];
    lines.push(`${REGIONS[capital].name} fell${t !== undefined ? ` in ${seasonName(t)}` : ''}: losing the capital alone cost at least ${RULES.capture.capital} will.`);
  }
  const others = lostKeys.filter(k => k !== capital);
  const fell = k => { const t = state.taken && state.taken[winner] && state.taken[winner][k]; return t !== undefined ? ` (${seasonName(t)})` : ''; };
  if (others.length) lines.push(`Key cities lost and still held by the enemy at the end: ${others.map(k => REGIONS[k].name + fell(k)).join(', ')}. Each cost at least ${RULES.capture.key} will.`);
  const back = KEYS.filter(k => REGIONS[k].owner === loser && state.owner[k] === loser && state.taken && state.taken[winner] && state.taken[winner][k] !== undefined);
  if (back.length) lines.push(`Lost, then taken back: ${back.map(k => REGIONS[k].name + fell(k)).join(', ')}. Losing them cost will; retaking them won back half.`);
  const unpaid = state.stats.unpaid ? state.stats.unpaid[me] : 0;
  if (unpaid) lines.push(`Your soldiers went unpaid ${plural(unpaid, 'season')}: each one cost ${RULES.unpaid.will} will and ${RULES.unpaid.morale} spirit in every army.`);
  const top = !won && L.length ? L[0].why : null;
  let lesson = top && FIX[top] ? FIX[top] : null;
  const lessons = won ? [] : lessonsFor(state, me, L, lostKeys, back);
  if (top === 'cities' && loser === 'CSA') {
    const hit = [...new Set([...lostKeys, ...back])];
    const west = hit.filter(k => WEST.includes(k)), east = hit.filter(k => !WEST.includes(k));
    if (west.length > east.length) lesson = `This war was lost in the West (${west.map(k => REGIONS[k].name).join(', ')}). Keep a strong army at Chattanooga and Nashville, move armies by rail to whichever western city is threatened, and don't leave Memphis and Arkansas empty.`;
    else if (east.length) lesson = `This war was lost in the East (${east.map(k => REGIONS[k].name).join(', ')}). Keep your best army dug in in front of Richmond, and guard the coast.`;
  }
  return { won, lines, lesson: lessons.length ? lessons[0] : lesson, lessons: lessons.length ? lessons : lesson ? [lesson] : [] };
}
