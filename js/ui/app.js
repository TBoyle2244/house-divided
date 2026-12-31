import { REGIONS, neighbors } from '../data/regions.js';
import { GENERALS } from '../data/generals.js';
import { RULES, DIFFICULTY } from '../engine/rules.js';
import { genRating, SIDE_NAME, enemyOf, seasonName, armiesIn, armiesOf, armyById, defendersAt, pool, genName, menOf, keysHeld, regionsOf, xpLevel } from '../engine/state.js';
import { planChance, PLANS, isRouted, isHesitant, isOnLeave, cantAttack, stakes } from '../engine/battle.js';
import { explain } from '../engine/explain.js';
import { previewChoice } from '../engine/preview.js';
import { raidTargets, runnersPay, railTargets, railMove, moveArmy, attackGroup, hasActed,recruit, raiseArmy, changeGeneral, appointSecond, enactPolicy, policyStatus, POLICIES } from '../engine/actions.js';
import { createGame, endTurn, income, upkeep, recruits, pendingEvent, chooseEvent } from '../engine/turn.js';
import { checkVictory } from '../engine/victory.js';
import { isSupplied, suppliedSet } from '../engine/supply.js';
import { visibleSet } from '../engine/vision.js';
import { serialize, deserialize } from '../engine/save.js';
import { mapSVG, shortName } from './map.js';
import { guideHTML } from './guide.js';
import { openPlayback } from './playback.js';
import { playback } from '../engine/replay.js';
import { VERSION } from '../version.js';
import { SCENARIOS, MISSIONS } from '../data/scenarios.js';
import { scorecard, ACHIEVEMENTS, earnedAchievements } from '../engine/score.js';
import { suggest, doSuggestion } from '../engine/suggest.js';
import { createSound, delayedSounds } from '../sound/kit.js';
import { SONGS, FX } from '../sound/sounds.js';
import { goals, budget, willDrift, actionList, seasonPlan, warSummary, generalAdvice, TRAIT_USE, dangers } from '../engine/advice.js';

const KEY = 'house-divided-save';
const $ = sel => document.querySelector(sel);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => `$${Math.round(n)}M`;

let game = null;
let sound = { on: { music: true, fx: true }, music() {}, sfx() {}, toggle() {} }; // the real one starts in boot()
// Camp music on the start screen; quiet and marching tunes in turn during the war; the ending depends on who won.
function playMusic() {
  if (!game) return sound.music('camp');
  if (!game.over) return sound.music(game.side === 'USA' ? ['camp', 'field', 'letters', 'doodle'] : ['letters', 'field', 'camp']);
  sound.music(game.over.winner !== game.side ? ['taps', 'letters'] : game.side === 'USA' ? ['hymn', 'camp'] : ['field', 'camp']);
}
const queue = delayedSounds(name => sound.sfx(name));
// The victory or defeat call, after `ms`. Only one is ever waiting.
function warCall(won, ms) { ui.callAt = Date.now() + ms; queue.later(won ? 'victory' : 'defeat', ms, 'call'); }
// A battle, then a bugle call for how it went for you (or for the war, if that battle ended it)
function battleSound(r) {
  sound.sfx(r.skirmish ? 'skirmish' : 'battle', Math.min(1, (r.aMen + r.dMen) / 200));
  if (game.over) ui.ended = game; // this is the war's call too
  warCall((game.over || r).winner === game.side, r.skirmish ? 2000 : 3300);
}
const SOUNDS = [['music', 'Music'], ['fx', 'Sound effects']];
const soundButtons = () => `<div class="seg">${SOUNDS.map(([k, l]) => `<button class="${sound.on[k] ? 'on' : ''}" data-act="sound" data-which="${k}" aria-pressed="${sound.on[k]}">${l} ${sound.on[k] ? 'on' : 'off'}</button>`).join('')}</div>`;
// The small pair in the war room's top bar: a note for music, a speaker for sound effects, struck through when off
const ICONS = { music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>', fx: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>' };
const soundIcons = () => SOUNDS.map(([k, l]) => `<button class="snd${sound.on[k] ? '' : ' off'}" data-act="sound" data-which="${k}" aria-label="${l}" title="${l} ${sound.on[k] ? 'on' : 'off'}" aria-pressed="${sound.on[k]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${ICONS[k]}<path class="slash" d="M3 3l18 18"/></svg></button>`).join('');
// Bring every sound switch on the page up to date where it stands, so an open sheet and the scroll stay put
function syncSoundButtons() {
  for (const b of document.querySelectorAll('[data-act=sound]')) {
    const k = b.dataset.which, on = sound.on[k], label = `${SOUNDS.find(s => s[0] === k)[1]} ${on ? 'on' : 'off'}`;
    b.setAttribute('aria-pressed', on);
    if (b.classList.contains('snd')) { b.classList.toggle('off', !on); b.title = label; } else { b.classList.toggle('on', on); b.textContent = label; }
  }
}
const vis = () => (game.fog === false ? null : visibleSet(game, game.side));
const seen = (a, V = vis()) => !V || a.side === game.side || V.has(a.region);
const ui = { startYear: 1861, startFog: true, tab: 'map', region: null, armyId: null, startSide: 'USA', startDiff: 'normal', guideFrom: null, undo: [], showEnemy: false, replay: false };

function save() { if (game) try { localStorage.setItem(KEY, serialize(game)); } catch (e) { /* storage full or private mode */ } }
function load() { try { const t = localStorage.getItem(KEY); return t ? deserialize(t) : null; } catch (e) { return null; } }
const ACH_KEY = 'house-divided-achievements';
function achieved() { try { return JSON.parse(localStorage.getItem(ACH_KEY)) || []; } catch (e) { return []; } }
// Adds this war's achievements to the ones kept on this phone. Returns the ones that are new.
function recordAchievements() {
  const have = achieved(), now = earnedAchievements(game);
  const fresh = now.filter(id => !have.includes(id));
  if (fresh.length) try { localStorage.setItem(ACH_KEY, JSON.stringify([...have, ...fresh])); } catch (e) { /* private mode */ }
  return { now, fresh };
}
function achievementsHTML(highlight = []) {
  const have = achieved();
  return ACHIEVEMENTS.map(a => `<div class="ach ${have.includes(a.id) ? 'got' : ''} ${highlight.includes(a.id) ? 'new' : ''}">
    <span class="medal">${have.includes(a.id) ? '★' : '☆'}</span><div><b>${a.name}</b>${highlight.includes(a.id) ? ' <span class="tag">New</span>' : ''}<div class="muted">${a.text}</div></div></div>`).join('');
}
// ---------- Tutorial: walks a new player through a first season, one real step at a time ----------
const TUT_KEY = 'house-divided-tutorial';
function tutStep() { try { const v = localStorage.getItem(TUT_KEY); return v === null ? 0 : v === 'off' ? null : +v; } catch (e) { return null; } }
function setTut(v) { try { localStorage.setItem(TUT_KEY, v === null ? 'off' : String(v)); } catch (e) { /* private mode */ } }
const TUT = [
  { title: 'Welcome, General', text: 'This tutorial walks you through your first season, one step at a time. You can turn it off any time from the Menu or the start screen.', next: true },
  { title: 'Step 1: Pick an army', text: 'Tap one of your army chips on the map, or tap Next ready army. Each chip is one army; the number is its men in thousands.', done: () => !!armyById(game, ui.armyId) },
  { title: 'Step 2: Move it', text: 'Gold rings show where the picked army can go. A ring with a % is an enemy to attack, and the % is your chance to win. For now, tap a ring with no % to move, or a ring with a good % (60% or more) to attack.', done: () => armiesOf(game, game.side).some(a => a.moved || a.fought) },
  { title: 'Step 3: Each army moves once', text: 'That army is done for this season. Your other armies can still move. Armies that stay put dig in (+25% on defense) and rest, which is often the smart choice. Now open the Armies tab at the bottom.', done: () => ui.tab === 'armies' },
  { title: 'Step 4: Add new troops', text: 'New men arrive in your recruit pool every season, but they aren\'t on the map until you use them. Tap +10k under one of your armies.', done: () => ui.tutRecruited },
  { title: 'Step 5: The government', text: 'Open the Government tab. Here you raise new armies, change generals and pass laws. Each of those uses 1 of your 2 orders a season.', done: () => ui.tab === 'gov' },
  { title: 'Step 6: End the season', text: 'When you are done, tap End season at the bottom right. The enemy moves, real events happen, and a newspaper tells you what changed.', done: () => game.turn > (ui.tutTurn ?? game.turn) },
  { title: 'Step 7: Read the news', text: 'Each season opens with a newspaper and the enemy\'s moves. Arrows on the map show where the enemy went. Big decisions pop up as cards: read both advisors, then choose.', next: true },
  { title: 'You\'re ready', text: 'Keep your will up, take or hold the key cities, and don\'t throw armies at bad odds. The ? buttons and the Menu open the full guide any time. Good luck.', next: true, last: true },
];
// A new war with the tutorial on starts it again from the top.
function tutRestart() { if (tutStep() !== null) setTut(0); ui.tutTurn = undefined; ui.tutRecruited = false; }
function tutAdvance() {
  let st = tutStep();
  if (st === null || !game) return;
  if (st === 6 && ui.tutTurn === undefined) ui.tutTurn = game.turn;
  while (st !== null && st < TUT.length && TUT[st].done && TUT[st].done()) { st++; if (st === 6) ui.tutTurn = game.turn; }
  setTut(st >= TUT.length ? null : st);
}
function coachHTML() {
  const st = tutStep();
  if (st === null || !game || game.over || !TUT[st]) return '';
  const t = TUT[st];
  return `<div class="coach"><div class="row"><b class="grow">${t.title}</b><span class="muted">${st + 1}/${TUT.length}</span></div><div>${t.text}</div>
    <div class="row" style="margin-top:6px">${t.next ? `<button class="small primary" data-act="tut-next">${t.last ? 'Finish' : 'Next'}</button>` : ''}<button class="small" data-act="tut-off">Turn off tutorial</button></div></div>`;
}
const WELCOME_KEY = 'house-divided-welcomed';
function welcomed() { if (tutStep() !== null) return true; try { return !!localStorage.getItem(WELCOME_KEY); } catch (e) { return true; } }
// First game only: the four things you need to know to play a season.
function showWelcome() {
  modal(`<h2>How a season works</h2>
    <ol class="steps">
      <li><b>Pick an army.</b> Tap one of your army chips on the map. The strip above the map always tells you what to do next.</li>
      <li><b>Tap a gold ring</b> next to it to move there. A ring with a % is an enemy you can attack, and the % is your chance to win.</li>
      <li><b>Each army moves once a season.</b> An army that has moved says "done" until next season. Armies that don't move dig in and rest, which is often smart.</li>
      <li><b>New troops</b> arrive every season in your recruit pool (top bar, "Recruits"). They aren't on the map until you use them: +${RULES.recruit.men}k to an army on the Armies tab, or a new army on the Government tab.</li>
      <li><b>Tap End season.</b> Then the enemy moves, and the next season starts.</li>
    </ol>
    ${game && game.side === 'CSA' ? `<div class="warn"><b>Playing the South is harder.</b> You are outnumbered. Dig in (stay put for +${Math.round((RULES.dugIn - 1) * 100)}% defense) to guard Richmond and the key cities. But digging in alone loses: you also have to win battles. Strike Union armies when your odds are 60% or better (routed or worn-down ones are the best targets) and take back your cities. Wins are what push Northern will under ${RULES.election.need} before the fall 1864 election. The Plan tab shows your best attacks each season.</div>` : ''}
    <p class="muted">The ? buttons open How to Play at the right page.</p>
    <div class="actions"><button class="primary" data-act="welcome-done">Got it</button></div>`);
}
// Check for updates: compare with the version on the live site, then reload the newest files.
async function checkUpdate() {
  const msg = $('#update-msg');
  if (msg) msg.textContent = 'Checking…';
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    const live = (await r.json()).version;
    if (!msg) return;
    if (newer(live, VERSION)) msg.innerHTML = `Version ${esc(live)} is out. <button class="small primary" data-act="update-now">Update now</button> Your saved war is kept.`;
    else msg.textContent = `You have the newest version (${VERSION}).`;
  } catch (e) {
    if (msg) msg.textContent = 'Could not check. Are you online?';
  }
}
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
async function updateNow() {
  try { await fetch('index.html', { cache: 'reload' }); } catch (e) { /* offline: the reload below still tries */ }
  location.replace(`${location.pathname}?v=${Date.now()}`);
}
function toast(text) {
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = text;
  document.body.appendChild(d); setTimeout(() => d.remove(), 2600);
}

// ---------- Start screen ----------
function startScreen() {
  const saved = load();
  return `<div class="start">
    <div class="muted caps">A Civil War strategy game</div>
    <div class="title">HOUSE DIVIDED</div>
    <div class="quote">"A house divided against itself cannot stand." Abraham Lincoln, 1858</div>
    ${soundButtons()}
    ${saved && !saved.over ? `<button class="primary" data-act="continue" style="width:100%">Continue: ${SIDE_NAME[saved.side]}, ${seasonName(saved.turn)}</button><h3>Or start a new war</h3>` : ''}
    <div class="pick">
      <button class="usa ${ui.startSide === 'USA' ? 'on' : ''}" data-act="pick-side" data-side="USA">The Union<br><small>Abraham Lincoln</small></button>
      <button class="csa ${ui.startSide === 'CSA' ? 'on' : ''}" data-act="pick-side" data-side="CSA">The Confederacy<br><small>Jefferson Davis</small></button>
    </div>
    <p class="muted">${ui.startSide === 'USA'
      ? 'Restore the Union. You have more men, money and factories, but you must invade and conquer, and Northern voters may tire of the war before you win.'
      : 'Win independence. You don\'t have to conquer the North, only outlast it: hold your key cities and make the war cost more than Northern voters will pay. Note: the Confederacy fought to keep slavery. The game shows that history plainly.'}</p>
    ${ui.startSide === 'CSA' ? `<div class="warn"><b>The harder side.</b> The North earns more money and gets about four times as many new recruits every season. Attacking wears your armies down faster than you can replace them. Guard your key cities dug in (+${Math.round((RULES.dugIn - 1) * 100)}% on defense, and ${Math.round((RULES.homeGround - 1) * 100)}% more on your own land), but digging in alone loses. You also have to win battles: hit Union armies when your odds are 60% or better, and take back your cities. Those wins are what push Northern will under ${RULES.election.need} by the November 1864 election, which is how the South usually wins.</div>` : ''}
    <div class="seg">${Object.entries(DIFFICULTY).map(([k, d]) => `<button class="${ui.startDiff === k ? 'on' : ''}" data-act="pick-diff" data-diff="${k}">${d.label}</button>`).join('')}</div>
    <p class="muted">${DIFFICULTY[ui.startDiff].note}</p>
    <div class="seg"><button class="${ui.startFog ? 'on' : ''}" data-act="pick-fog" data-fog="1">Fog of war on</button><button class="${ui.startFog ? '' : 'on'}" data-act="pick-fog" data-fog="0">Off</button></div>
    <p class="muted">${ui.startFog ? 'You only see enemy armies near your own armies and land.' : 'You see every enemy army.'}</p>
    <div class="seg"><button class="${tutStep() !== null ? 'on' : ''}" data-act="tut-set" data-on="1">Tutorial on</button><button class="${tutStep() === null ? 'on' : ''}" data-act="tut-set" data-on="0">Off</button></div>
    <p class="muted">${tutStep() !== null ? 'A step-by-step guide walks you through your first season.' : 'No tutorial. Turn it on any time.'}</p>
    <h3>Start in</h3>
    <div class="seg">${Object.keys(SCENARIOS).map(y => `<button class="${+ui.startYear === +y ? 'on' : ''}" data-act="pick-year" data-year="${y}">${y}</button>`).join('')}</div>
    <p class="muted">${SCENARIOS[ui.startYear].blurb}</p>
    <button class="primary" data-act="new" style="width:100%;padding:14px">Begin: ${SCENARIOS[ui.startYear].title}</button>
    <h3>Or play a short mission</h3>
    <div class="missions">${Object.entries(MISSIONS).map(([id, m]) => `<button class="mission ${m.side}" data-act="mission" data-id="${id}"><b>${m.title}</b><small>${m.side === 'USA' ? 'Union' : 'Confederacy'} · ${m.end - SCENARIOS[m.start].turn + 1} seasons</small><small>${esc(m.blurb)}</small></button>`).join('')}</div>
    <div class="start-help"><button data-act="guide-open" data-sec="quick">How to play</button><button data-act="guide-open" data-sec="faq">Questions (FAQ)</button><button data-act="achievements">Achievements ${achieved().length} of ${ACHIEVEMENTS.length}</button></div>
    <p class="muted">Version ${VERSION} <button class="small" data-act="check-update">Check for updates</button></p>
    <p class="muted" id="update-msg"></p>
  </div>`;
}

// ---------- Top bar ----------
function meter(label, val, color) {
  return `<div class="meter"><span>${label}</span><div class="bar"><div class="fill" style="width:${Math.max(0, Math.min(100, val))}%;background:${color}"></div></div><span>${Math.round(val)}</span></div>`;
}
function topBar() {
  const me = game.side, S = game.sides[me], B = budget(game, me);
  return `<div class="top">
    <div class="row"><span class="season grow">${seasonName(game.turn)}</span><span class="side ${me}">${SIDE_NAME[me]}</span>
      ${soundIcons()}<button class="qbtn" data-act="guide-open" data-sec="meters" aria-label="Help">?</button><button class="menu-btn" data-act="menu">Menu</button></div>
    <div class="meters">
      ${meter('Union will', game.sides.USA.will, '#6f8fd0')}
      ${meter('Rebel will', game.sides.CSA.will, '#b3aca2')}
      ${meter('Blockade', game.blockade, '#c9a24a')}
      ${meter('Europe', game.recognized ? 100 : game.recognition, '#b85c4a')}
    </div>
    <div class="stats"><span data-act="tab" data-tab="plan">Treasury <b>${money(S.money)}</b> <b class="${B.next < 0 ? 'neg' : B.net < 0 ? 'low' : 'pos'}">${B.net >= 0 ? '+' : '−'}${money(Math.abs(B.net))}</b></span><span>Recruits <b>${Math.round(S.manpower)}k</b></span><span>Orders <b>${S.orders}/${RULES.orders}</b></span>
      <span>Union keys <b>${keysHeld(game, 'USA').length}/7</b></span></div>
  </div>`;
}

// ---------- Map tab ----------
const kyClosed = (id, side) => id === 'KY' && game.turn < RULES.kentuckyNeutral && game.owner.KY !== side;
const readyArmies = () => armiesOf(game, game.side).filter(a => a.moves > 0);
// The strip above the map: always says what to do next, and why an army can't move.
function orderStrip() {
  if (game.over) return '';
  const all = armiesOf(game, game.side), ready = readyArmies();
  const army = armyById(game, ui.armyId);
  const next = ready.length ? `<button class="small" data-act="next-army">${army && army.moves > 0 && ready.length === 1 ? 'Show it' : 'Next ready army'}</button>` : '';
  let text;
  if (!army || army.side !== game.side) {
    text = ready.length
      ? `<b>Your move.</b> ${ready.length} of your ${all.length} armies can still move this season. Tap one of your army chips on the map (or Next ready army).`
      : '<b>All your armies have moved.</b> Recruit on the Government tab if you like, then tap End season.';
  } else if (army.moves > 0) {
    const t = targetsFor(army), n = Object.keys(t).length;
    const here = armiesIn(game, army.region, game.side).filter(a => a.moves > 0).length;
    const ky = neighbors(army.region).some(r => kyClosed(r, army.side)) ? ' Kentucky is neutral and closed to Confederate armies until fall 1861, so it has no ring.' : '';
    const routed = isRouted(game, army) ? ` It is routed after a crushing defeat, so it can't attack until ${seasonName(army.routed + 1)}.` : isOnLeave(game, army) ? ` Its veterans are home on leave until next season: this army won't attack, but it can move or dig in.` : isHesitant(game, army) ? ` ${esc(genName(army.gen))} hesitates this season: this army won't attack, but it can move or dig in.` : '';
    // Only talk about attacking if the picked army can, and count just the armies that would go with it.
    const stuck = cantAttack(game, army), going = attackGroup(game, army).length;
    const uses = stuck ? '' : `an attack uses ${going === here ? 'all of them' : going > 1 ? `the ${going} that can attack` : 'only this one'}, `;
    text = `<b>${esc(army.name)}</b> (${Math.round(army.men)}k) is picked.${routed} ${n ? `Tap a gold ring to move there${stuck ? '' : ', or a ring with a % to attack'}.` : 'It has nowhere to go from here.'}${ky}${here > 1 ? ` You have ${here} armies here: ${uses}a move takes only this one.` : ''} Not moving is fine: it digs in.`;
  } else {
    text = `<b>${esc(army.name)}</b> has already moved this season. Every army moves once a season${GENERALS[army.gen] && GENERALS[army.gen].trait === 'fast' ? ' (this one twice)' : ''}; it can move again next season. ${ready.length ? 'Pick another army.' : 'All your armies are done: tap End season.'}`;
  }
  const m = game.mission && MISSIONS[game.mission];
  const goal = m ? `<div class="mission-goal"><b>Mission:</b> ${esc(m.goal)} <span class="muted">${m.end - game.turn + 1} season${m.end - game.turn ? 's' : ''} left, including this one.</span></div>` : '';
  const B = budget(game, game.side);
  const cash = B.next < 0 ? `<div class="mission-goal warnline" data-act="tab" data-tab="plan"><b>Money:</b> next season you can't pay your soldiers (${money(B.money + B.income)} coming, ${money(B.pay)} owed). Don't recruit. <u>See the Plan tab.</u></div>` : '';
  return `${goal}${cash}<div class="orders"><div class="grow">${text}</div><div class="obtns">${next}<button class="small" data-act="suggest">Suggest moves</button></div></div>`;
}
function targetsFor(army) {
  const t = {};
  if (!army || army.moves <= 0 || army.side !== game.side) return t;
  const foe = enemyOf(army.side);
  const group = attackGroup(game, army);
  for (const n of neighbors(army.region)) {
    if (kyClosed(n, army.side)) continue;
    if (defendersAt(game, n, foe).length && cantAttack(game, army)) continue;
    if (defendersAt(game, n, foe).length) t[n] = { kind: 'attack', chance: Math.max(...Object.keys(PLANS).map(p => planChance(game, group, n, p) ?? 0)) };
    else if (game.owner[n] !== army.side) t[n] = { kind: 'take' };
    else t[n] = { kind: 'move' };
  }
  if (game.sides[army.side].orders > 0) for (const r of railTargets(game, army)) if (!t[r]) t[r] = { kind: 'rail' };
  return t;
}
function armyCard(a, picked) {
  const g = a.gen ? GENERALS[a.gen] : null;
  const cut = a.side === game.side && !isSupplied(game, a.side, a.region);
  const trait = g && g.trait === 'political' ? '<span class="tag pol">political</span>' : g && g.trait === 'cavalry' ? '<span class="tag cav">cavalry</span>' : ''
  const slow = g && g.slow ? '<span class="tag">cautious</span>' : '';
  return `<div class="army ${a.side}${picked ? ' picked' : ''}" data-act="pick-army" data-id="${a.id}">
    <div class="row"><span class="name grow">${esc(a.name)}</span>${xpLevel(a) !== 'green' ? `<span class="tag vet">${xpLevel(a)}</span>` : ''}<b>${Math.round(a.men)}k</b></div>
    <div class="muted">${esc(genName(a.gen))}${g ? ` · attack ${genRating(a.gen, 'atk', game)} · defense ${genRating(a.gen, 'def', game)}` : ' · attack 1 · defense 1'} ${trait}${slow}${g && game.gens[a.gen].wins ? `<span class="tag">${game.gens[a.gen].wins} wins</span>` : ''}</div>
    ${a.second ? `<div class="muted">Second: ${esc(genName(a.second))} · attack ${genRating(a.second, 'atk', game)} · defense ${genRating(a.second, 'def', game)} <span class="tag">+${Math.round(RULES.second.bonus * 100)}%</span></div>` : ''}
    <div class="muted">Spirit <span class="spirit"><i style="width:${a.morale}%"></i></span> ${Math.round(a.morale)}
      ${a.side === game.side ? (a.moves > 0 ? `<span class="tag">${a.moves} move${a.moves > 1 ? 's' : ''} left</span>` : '<span class="tag">done</span>') : ''}
      ${a.dug ? '<span class="tag">dug in</span>' : ''}${isRouted(game, a) ? '<span class="tag bad">routed</span>' : ''}${a.side !== game.side ? '' : isOnLeave(game, a) ? '<span class="tag bad">on leave</span>' : isHesitant(game, a) ? '<span class="tag bad">hesitates</span>' : ''}${cut ? '<span class="tag bad">cut off</span>' : ''}</div>
  </div>`;
}
function regionPanel() {
  const id = ui.region;
  if (!id) {
    const ready = armiesOf(game, game.side).filter(a => a.moves > 0).length;
    return `<div class="panel"><p class="muted">Tap a region to see it. Tap one of your armies, then a gold-ringed region next to it to move or attack. ${ready ? `${ready} of your armies can still move.` : 'All your armies have moved: tap End season.'}</p></div>`;
  }
  const R = REGIONS[id], own = game.owner[id];
  const V = vis();
  const hidden = V && own !== game.side && !V.has(id);
  const armies = armiesIn(game, id).filter(a => seen(a, V));
  const army = armyById(game, ui.armyId);
  const tags = [R.capital ? 'Capital' : '', R.key ? 'Key objective' : '', R.fort ? `Forts +${Math.round((R.fort - 1) * 100)}%` : '', R.port ? 'Port' : '', R.river ? 'River' : ''].filter(Boolean);
  let hint = '';
  if (army && army.region === id && army.side === game.side) hint = army.moves > 0 ? '<p class="muted">Tap a gold-ringed region to move there. The % is your best chance to win the battle. Blue dashed rings marked "by rail" can be reached by train (uses 1 order).</p>' : '<p class="muted">This army has used its move this season.</p>';
  return `<div class="panel">
    <div class="row"><h2 class="grow">${R.name}</h2><span class="side ${own}" style="font-size:12px;padding:2px 8px;border-radius:10px">${SIDE_NAME[own]}</span></div>
    <div class="muted">${tags.map(t => `<span class="tag">${t}</span>`).join('')} Income ${money(R.income)} · ${R.men}k recruits a season · Garrison ${hidden ? '?' : (game.garrison[id] || 0) + 'k'}</div>
    ${hint}
    ${own === game.side && (game.garrison[id] || 0) > 0 ? `<p class="muted">The ${game.garrison[id]}k garrison is local troops and forts. They defend ${R.name} but never move, so they have no chip.</p>` : ''}
    ${armies.map(a => armyCard(a, a.id === ui.armyId)).join('') || `<p class="muted">${hidden ? 'Out of sight: none of your armies or regions are close enough to see what is here.' : 'No armies here.'}</p>`}
  </div>`;
}
function mapTab() {
  const army = armyById(game, ui.armyId);
  const targets = targetsFor(army);
  const V0 = vis();
  const sug = ui.sugShow && ui.sug ? ui.sug.filter(s => s.from && s.to).map(s => ({ from: s.from, to: s.to, side: 'SUG', kind: s.kind })) : [];
  const arrows = sug.length ? sug : ui.showEnemy ? (game.enemyMoves || []).filter(m => !V0 || V0.has(m.from) || V0.has(m.to)) : [];
  const banner = sug.length ? `<div class="banner"><span class="grow">Gold arrows: the ${sug.length} suggested moves (dashed: by rail).</span><button class="small" data-act="suggest">List</button><button class="small" data-act="sug-hide">Hide</button></div>`
    : ui.showEnemy && arrows.length ? `<div class="banner"><span class="grow">Arrows show the enemy's ${arrows.length} moves you saw last season (dashed: by rail).</span><button class="small" data-act="replay">Replay</button><button class="small" data-act="hide-enemy">Hide</button></div>`
    : (game.enemyMoves || []).length ? `<div class="banner" style="background:var(--paper2)"><span class="grow muted">See what the enemy did last season.</span><button class="small" data-act="show-enemy">Show enemy moves</button></div>` : '';
  const undo = ui.undo.length ? `<div class="banner" style="background:var(--paper2)"><span class="grow muted">Changed your mind?</span><button class="small" data-act="undo">Undo last action</button></div>` : '';
  return `${banner}${orderStrip()}<div class="mapwrap">${mapSVG(game, { selected: ui.region, from: army && army.region, targets, arrows, replay: ui.replay && !sug.length, visible: sug.length ? null : vis() })}</div>${undo}
    <div class="legend"><span><i class="dot" style="background:var(--usa-l)"></i> Union</span><span><i class="dot" style="background:var(--csa-l)"></i> Confederate</span>${game.fog === false ? '' : '<span>hatched: out of sight</span>'}<span>★ capital</span><span>dashed ring: key objective</span>
      <button class="qbtn" data-act="guide-open" data-sec="map" style="color:var(--ink)">?</button></div>
    ${regionPanel()}`;
}

// ---------- Armies tab ----------
function armiesTab() {
  const V = vis();
  const mine = armiesOf(game, game.side), all = armiesOf(game, enemyOf(game.side)), theirs = all.filter(a => seen(a, V));
  const hiddenN = all.length - theirs.length;
  return `<div class="pad">
    <div class="row"><h2 class="grow">Your armies (${menOf(game, game.side)}k men)</h2><button class="qbtn" data-act="guide-open" data-sec="armies">?</button></div>
    ${newTroopsCard()}
    ${mine.map(a => `<div data-act="goto" data-region="${a.region}">${armyCard(a)}<div class="row muted" style="margin:-4px 0 6px 8px"><span class="grow">at ${REGIONS[a.region].name}</span>${recruitBtn(a)}</div></div>`).join('')}
    <h2>Enemy armies${V ? ' in sight' : ` (${menOf(game, enemyOf(game.side))}k men)`}</h2>
    ${hiddenN ? `<p class="muted">${hiddenN} more enemy ${hiddenN > 1 ? 'armies are' : 'army is'} out of sight. Move closer, or use a cavalry general, to find ${hiddenN > 1 ? 'them' : 'it'}.</p>` : ''}
    ${theirs.map(a => `<div data-act="goto" data-region="${a.region}">${armyCard(a)}<div class="muted" style="margin:-4px 0 6px 8px">at ${REGIONS[a.region].name}</div></div>`).join('')}
  </div>`;
}

// Where new soldiers come from, said where you can use them.
function newTroopsCard() {
  const S = game.sides[game.side];
  return `<div class="card"><b>New troops</b><div class="muted">Every season about ${Math.round(recruits(game, game.side))}k new men join your recruit pool (you have ${Math.round(S.manpower)}k now). They don't appear on the map until you use them: tap +${RULES.recruit.men}k under an army (${money(RULES.recruit.cost)}), or raise a whole new army on the Government tab (${RULES.raise.men}k, ${money(RULES.raise.cost)}, 1 order).</div></div>`;
}
function recruitBtn(a) {
  const S = game.sides[game.side];
  const ok = S.money >= RULES.recruit.cost && S.manpower >= RULES.recruit.men && a.men + RULES.recruit.men <= RULES.maxMen && isSupplied(game, a.side, a.region);
  return `<button class="small" data-act="recruit" data-id="${a.id}" ${ok ? '' : 'disabled'}>+${RULES.recruit.men}k (${money(RULES.recruit.cost)})</button>`;
}

// ---------- Plan tab: how to win, money, what you can do, what to do ----------
function planTab() {
  const me = game.side, foe = enemyOf(me), S = game.sides[me];
  const G = goals(game, me), B = budget(game, me), D = willDrift(game, me), L = actionList(game, me), T = seasonPlan(game, me);
  const goal = g => `<div class="goal ${g.win ? 'win' : 'lose'}"><div class="row"><b class="grow">${esc(g.title)}</b><span class="muted">${g.pct}%</span></div>
    <div class="bar"><div class="fill" style="width:${g.pct}%"></div></div><div class="muted">${esc(g.now)}</div></div>`;
  const tip = t => `<div class="tip ${t.kind}">${esc(t.text)}</div>`;
  const row = x => `<tr class="${x.ok ? '' : 'no'}"><td>${esc(x.name)}${x.note ? `<div class="muted">${esc(x.note)}</div>` : ''}</td><td>${x.cost ? money(x.cost) : 'free'}</td><td>${x.order ? '1' : '0'}</td><td>${x.ok ? '<b class="pos">Yes</b>' : `<span class="neg">No</span><div class="muted">${esc(x.why)}</div>`}</td></tr>`;
  return `<div class="pad">
    <div class="row"><h2 class="grow">Your plan for ${seasonName(game.turn)}</h2><button class="qbtn" data-act="guide-open" data-sec="goal">?</button></div>
    <div class="row"><h3 class="grow">What to do this season</h3>${game.over ? '' : '<button class="small" data-act="suggest">Suggest moves</button>'}</div>
    ${T.map(tip).join('')}
    <h3>How you win</h3>
    <p class="muted">Any one of these ends the war in your favor. The % is how close it is.</p>
    ${G.filter(g => g.win).map(goal).join('')}
    <h3>How you lose</h3>
    <p class="muted">If the ${SIDE_NAME[foe]} gets any of these first, you lose.</p>
    ${G.filter(g => !g.win).map(goal).join('')}
    <h3>Money</h3>
    <div class="card money">
      <div class="row"><span class="grow">In the treasury now</span><b>${money(B.money)}</b></div>
      <div class="row"><span class="grow">Coming in next season</span><b class="pos">+${money(B.income)}</b></div>
      <div class="row"><span class="grow">Army pay (${menOf(game, me)}k men × $${RULES.upkeep[me]}M per 1,000)</span><b class="neg">−${money(B.pay)}</b></div>
      <div class="row total"><span class="grow">Next season you'll have</span><b class="${B.next < 0 ? 'neg' : ''}">${money(B.next)}</b></div>
      ${B.warn ? `<div class="tip bad">${esc(B.warn)}</div>` : `<div class="muted">You earn ${money(B.net)} a season more than you pay. Every ${RULES.recruit.men}k men you add costs ${money(B.perRecruit)} more a season.</div>`}
      ${me === 'CSA' ? `<div class="muted">The blockade (${Math.round(game.blockade)}) cuts your port and cotton income, so expect it to shrink as the war goes on.</div>` : ''}
    </div>
    <h3>Will</h3>
    <div class="card"><div>Your will is <b>${Math.round(S.will)}</b>. At 0 you lose.</div>
      <div class="muted">${D.total ? `With no battles at all it falls about ${D.total} a season: ${D.parts.map(p => `${p[1]} ${p[0]}`).join(', ')}.` : 'It isn\'t falling on its own yet.'} Winning battles and taking cities raises it; losing them costs more than winning gains.</div></div>
    <h3>What you can still do</h3>
    <div class="card"><div><b>Army moves:</b> ${L.ready} of your ${L.armies} armies can still move (${plural(L.moves, 'move')} left). Moving and attacking are free. Each army moves once a season; fast generals twice.</div>
      <div><b>Government orders:</b> ${L.orders} of ${RULES.orders} left. Unused orders don't carry over.</div>
      <div><b>Recruits:</b> ${Math.round(S.manpower)}k men waiting (+${Math.round(recruits(game, me))}k a season).</div></div>
    <table class="acts"><tr><th>Action</th><th>Cost</th><th>Orders</th><th>Now?</th></tr>${L.list.map(row).join('')}</table>
  </div>`;
}
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// ---------- Government tab ----------
function govTab() {
  const me = game.side, S = game.sides[me];
  const mine = armiesOf(game, me), free = pool(game, me), GA = generalAdvice(game, me), seconds = mine.filter(a => a.second);
  const sup = suppliedSet(game, me);
  const homes = regionsOf(game, me).filter(id => sup.has(id) && !armiesIn(game, id, enemyOf(me)).length);
  const genOpt = free.map(g => `<option value="${g}">${esc(GENERALS[g].name)} (${genRating(g, 'atk', game)}/${genRating(g, 'def', game)})</option>`).join('');
  const hurt = Object.keys(game.gens).filter(g => game.gens[g].status === 'wounded' && GENERALS[g].side === me);
  const pol = Object.entries(POLICIES).filter(([, p]) => p.side === me).map(([id, p]) => {
    const why = policyStatus(game, me, id);
    const done = !p.repeat && game.flags[id];
    const ports = id === 'landing' ? Object.keys(REGIONS).filter(r => REGIONS[r].port && game.owner[r] === 'CSA') : id === 'raid' ? raidTargets(game) : [];
    return `<div class="card"><div class="row"><b class="grow">${p.name}</b>${p.cost ? `<span>${money(p.cost)}</span>` : ''}</div>
      <div class="muted">${p.what}</div>
      ${done ? '<div class="muted"><b>Done.</b></div>' : `<div class="row" style="margin-top:6px">
        ${id === 'runners' ? `<span class="muted">Now: about $${runnersPay(game)}M back.</span>` : ''}
        ${ports.length ? `<select id="target-${id}">${ports.map(r => `<option value="${r}">${REGIONS[r].name}</option>`).join('')}</select>` : ''}
        <button class="small" data-act="policy" data-id="${id}" ${why ? 'disabled' : ''}>Enact</button><span class="muted">${why || ''}</span></div>`}</div>`;
  }).join('');
  return `<div class="pad">
    <div class="row"><h2 class="grow">Government</h2><button class="qbtn" data-act="guide-open" data-sec="gov">?</button></div>
    <div class="card">
      <div>Treasury <b>${money(S.money)}</b>: income ${money(income(game, me))} a season, army pay ${money(upkeep(game, me))}.</div>
      <div>Recruit pool <b>${Math.round(S.manpower)}k</b>: +${Math.round(recruits(game, me))}k new men a season. Use them below to grow an army or raise a new one.</div>
      <div>Orders left <b>${S.orders}</b> of ${RULES.orders} (raising armies, changing generals and policies each use one).</div>
    </div>
    <h3>Recruit (no order needed)</h3>
    <div class="muted">${RULES.recruit.men}k men for ${money(RULES.recruit.cost)}. New men lower an army's spirit a little. Armies max out at ${RULES.maxMen}k.</div>
    ${mine.map(a => `<div class="row" style="margin:6px 0"><span class="grow">${esc(a.name)} <span class="muted">${Math.round(a.men)}k, ${shortName(a.region)}</span></span>
      <button class="small" data-act="recruit" data-id="${a.id}" ${S.money < RULES.recruit.cost || S.manpower < RULES.recruit.men || a.men + RULES.recruit.men > RULES.maxMen || !sup.has(a.region) ? 'disabled' : ''}>+${RULES.recruit.men}k</button></div>`).join('')}
    <h3>Raise a new army (1 order)</h3>
    <div class="muted">${RULES.raise.men}k men for ${money(RULES.raise.cost)}, led by a free general. Up to ${RULES.maxArmies} armies.</div>
    ${free.length ? `<div class="row wrap" style="margin:6px 0"><select id="raise-region">${homes.map(r => `<option value="${r}">${REGIONS[r].name}</option>`).join('')}</select>
      <select id="raise-gen">${genOpt}</select><button class="small" data-act="raise" ${S.orders < 1 || S.money < RULES.raise.cost || S.manpower < RULES.raise.men || mine.length >= RULES.maxArmies ? 'disabled' : ''}>Raise</button></div>` : '<p class="muted">No free generals right now.</p>'}
    <h3>Generals without an army</h3>
    <div class="muted">Each army has one commander. A spare general can join an army as its second-in-command (1 order): the army fights ${Math.round(RULES.second.bonus * 100)}% stronger, and he takes over at once if the commander is wounded or killed. Each card says where that general fits best.</div>
    ${free.length ? free.map(g => { const adv = GA.find(x => x.gen === g) || {}; return `<div class="card"><b>${esc(GENERALS[g].name)}</b> <span class="muted">attack ${genRating(g, 'atk', game)} · defense ${genRating(g, 'def', game)}</span>${GENERALS[g].trait === 'political' ? ' <span class="tag pol">political: costs will while idle</span>' : ''}${GENERALS[g].trait === 'cavalry' ? ' <span class="tag cav">cavalry</span>' : ''}${GENERALS[g].note ? `<div class="muted">${esc(GENERALS[g].note)}</div>` : ''}
      ${adv.text ? `<div class="tip ${adv.kind === 'command' ? 'good' : 'info'}"><b>Where he fits:</b> ${esc(adv.text)}${adv.trait ? `<div class="muted">${esc(adv.trait)}</div>` : ''}</div>` : ''}
      <div class="row wrap" style="margin-top:6px"><select data-gen="${g}" class="assign">${mine.map(a => `<option value="${a.id}" ${adv.army === a.id ? 'selected' : ''}>${esc(a.name)} (now ${esc(genName(a.gen))}${a.second ? `, second ${esc(genName(a.second))}` : ''})</option>`).join('')}</select>
      <button class="small" data-act="assign" data-gen="${g}" ${S.orders < 1 ? 'disabled' : ''}>Give command</button><button class="small" data-act="second" data-gen="${g}" ${S.orders < 1 ? 'disabled' : ''}>Make second</button></div></div>`; }).join('') : '<p class="muted">None. New generals arrive as the war goes on.</p>'}
    ${seconds.length ? `<h3>Seconds-in-command</h3>${seconds.map(a => `<div class="card"><b>${esc(genName(a.second))}</b> <span class="muted">attack ${genRating(a.second, 'atk', game)} · defense ${genRating(a.second, 'def', game)}, second in ${esc(a.name)}</span>
      <div class="row wrap" style="margin-top:6px"><select data-gen="${a.second}" class="assign">${mine.map(x => `<option value="${x.id}" ${x.id === a.id ? 'selected' : ''}>${esc(x.name)} (now ${esc(genName(x.gen))})</option>`).join('')}</select>
      <button class="small" data-act="assign" data-gen="${a.second}" ${S.orders < 1 ? 'disabled' : ''}>Give command</button><button class="small" data-act="unsecond" data-id="${a.id}">Send back</button></div></div>`).join('')}` : ''}
    ${hurt.length ? `<h3>Wounded</h3>${hurt.map(g => `<div class="muted">${esc(GENERALS[g].name)}: back in ${seasonName(game.gens[g].back)}</div>`).join('')}` : ''}
    <h3>Policies</h3>${pol}
  </div>`;
}

function logTab() {
  return `<div class="pad"><div class="row"><h2 class="grow">War diary</h2><button class="small" data-act="score">You vs. history</button></div><div class="log">${game.log.map(l => `<div class="${l.kind}-l"><span class="muted">${seasonName(l.turn)}:</span> ${esc(l.text)}</div>`).join('')}</div>
    <p><button data-act="quit">Main menu</button></p></div>`;
}

// ---------- Modals ----------
function modal(html) { const m = $('#modal'); m.innerHTML = `<div class="sheet">${html}</div>`; m.hidden = false; }
function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }

function fieldHTML(r) {
  const blocks = (men, loss, side) => {
    const n = Math.max(1, Math.min(40, Math.round(men / 3))), lost = Math.min(n, Math.round(loss / 3));
    return Array.from({ length: n }, (_, i) => `<i class="${side}${i >= n - lost ? ' lost' : ''}" style="animation-delay:${0.6 + (i % 7) * 0.08}s"></i>`).join('');
  };
  const won = r.winner === r.attacker;
  const smoke = Array.from({ length: 6 }, (_, i) => `<span class="smoke" style="left:${10 + i * 15}%;top:${35 + (i % 2) * 12}%;animation-delay:${0.3 + i * 0.15}s"></span>`).join('');
  return `<div class="field"><div class="rowd${won ? ' broke' : ''}">${blocks(r.dMen, r.dLoss, enemyOf(r.attacker))}</div>${smoke}<div class="rowa${won ? '' : ' held'}">${blocks(r.aMen, r.aLoss, r.attacker)}</div></div>`;
}
function reasonsHTML(r) {
  const w = explain(r, game.side);
  if (!w) return ''; // a report saved by an older version
  return `<div class="reasons">${w.odds ? `<div><b>${esc(w.odds)}</b></div>` : ''}
    <div class="muted">Why the ${SIDE_NAME[r.winner]} won:</div>
    <ul>${w.helped.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    ${w.against ? `<div class="muted">Against them: ${esc(w.against)}</div>` : ''}</div>`;
}
function battleHTML(r) {
  const A = SIDE_NAME[r.attacker], D = SIDE_NAME[enemyOf(r.attacker)];
  return `<div class="battle"><div class="title">${esc(r.name)}</div>${r.plan && PLANS[r.plan] ? `<div class="muted">${A} plan: ${PLANS[r.plan].name}</div>` : ''}${fieldHTML(r)}
    <div class="win">${SIDE_NAME[r.winner]} victory${r.decisive ? ' (decisive)' : ''}</div>
    ${reasonsHTML(r)}
    <table><tr><td></td><td><b>${A}</b> (attacking)</td><td><b>${D}</b></td></tr>
    <tr><td>Led by</td><td>${esc(r.aGen)}</td><td>${esc(r.dGen)}</td></tr>
    <tr><td>Men</td><td>${r.aMen}k</td><td>${r.dMen}k</td></tr>
    <tr><td>Losses</td><td>${r.aLoss}k</td><td>${r.dLoss}k</td></tr></table>
    ${r.notes.map(n => `<div class="muted" style="margin-top:4px">${esc(n)}</div>`).join('')}</div>`;
}
// A decision's immediate effects, sorted into good and bad for the player.
function effectsHTML(p) {
  const row = (label, cls, list) => (list.length ? `<div class="fx"><span class="fx-h">${label}</span>${list.map(x => `<span class="tag ${cls}">${esc(x.text)}</span>`).join('')}</div>` : '');
  return `${row('Good for you:', 'good', p.effects.filter(x => x.good === true))}${row('Bad for you:', 'bad', p.effects.filter(x => x.good === false))}${row('Also:', '', p.effects.filter(x => x.good === null))}
    ${p.effects.length ? '' : '<div class="fx"><span class="tag">Nothing changes right away</span></div>'}${p.later ? '<div class="fx"><span class="tag">Will have consequences later</span></div>' : ''}`;
}
function showEventChoice() {
  const e = pendingEvent(game);
  if (!e) return false;
  sound.sfx('telegraph');
  const adv = (e.advisors || []).map(a => `<div class="advisor"><b>${esc(a.who)}</b> <span class="muted">(for "${esc(e.options[a.backs].label)}")</span><div>${esc(a.says)}</div></div>`).join('');
  modal(`<div class="news"><div class="date">${e.date}</div><h2>${e.title}</h2><p>${e.text}</p></div>
    ${adv ? `<h3>Your advisors disagree</h3>${adv}` : ''}
    <h3>Your decision</h3>
    ${e.options.map((o, i) => `<div class="card"><button class="primary" data-act="choose" data-i="${i}" style="width:100%">${o.label}</button><div class="muted" style="margin-top:4px">${o.text}</div>${effectsHTML(previewChoice(game, i))}</div>`).join('')}
    ${e.options.some(o => o.later) ? '<p class="muted">Choices can come back to help or hurt you in a later season.</p>' : ''}`);
  return true;
}
// answered: the player has just made a decision, so the telegraph has only just played
function showSeasonReport(answered = false) {
  queue.cancel('guns', 'wire');
  if (game.over) return showGameOver();
  if (showEventChoice()) return;
  const mine = game.side;
  const news = (game.news || []).filter(n => !n.side || n.side === mine);
  const fights = game.aiReports || [];
  sound.sfx('season');
  // After the drum roll come the distant guns, and after those the telegraph, so they don't pile up
  if (fights.length) queue.later('distant', 900, 'guns');
  if (news.length && !answered) queue.later('wire', fights.length ? 3200 : 1300);
  modal(`${paperHTML()}
    ${fights.length ? `<h3>The enemy moved</h3>${fights.map(battleHTML).join('')}` : ''}
    ${news.map(n => `<div class="news">${n.date ? `<div class="date">${n.date}</div>` : ''}<b>${esc(n.title)}</b><div>${esc(n.text)}</div></div>`).join('')}
    ${!fights.length && !news.length ? '<p class="muted">A quiet season on the enemy side.</p>' : ''}
    <div class="actions"><button class="primary" data-act="close">To your orders</button></div>`);
  game.aiReports = [];
  save();
}
// The front page: last season's biggest story and how the public feels. The papers are the game's own.
const MOOD = w => (w >= 70 ? 'Confident' : w >= 50 ? 'Steady' : w >= 35 ? 'Uneasy' : 'Despairing');
function paperHTML() {
  const me = game.side, foe = enemyOf(me), L = game.lastSeason;
  const paper = me === 'USA' ? 'The Union Courier' : 'The Southern Dispatch';
  let head = 'All quiet at the front', sub = 'Both armies rest and drill. The war goes on.';
  const fights = L ? L.reports.filter(r => !r.skirmish) : [];
  if (fights.length) {
    const big = fights.slice().sort((a, b) => (b.aLoss + b.dLoss) - (a.aLoss + a.dLoss))[0];
    const won = big.winner === me;
    head = `${won ? (big.decisive ? 'Great victory' : 'Victory') : (big.decisive ? 'Disaster' : 'Defeat')} at ${big.name}`;
    sub = `${SIDE_NAME[big.winner]} win${big.decisive ? ' decisively' : ''}. ${Math.round(big.aLoss + big.dLoss)},000 men killed, wounded or captured.${fights.length > 1 ? ` ${fights.length - 1} more battle${fights.length > 2 ? 's' : ''} this season.` : ''}`;
  } else if (L && L.captures.length) {
    head = L.captures[0].replace(/[.!].*$/, '');
    sub = L.captures.slice(1).join(' ') || 'The map changes hands.';
  } else if ((game.news || []).length) {
    head = game.news[0].title; sub = game.news[0].text;
  }
  const mood = side => {
    const w = game.sides[side].will, before = L ? L.willBefore[side] : w, d = Math.round(w - before);
    return `<b>${MOOD(w)}</b> ${d > 0 ? `(up ${d})` : d < 0 ? `(down ${-d})` : '(no change)'}`;
  };
  return `<div class="paper">
    <div class="mast">${paper}</div>
    <div class="dateline"><span>${seasonName(game.turn)}</span><span>Price: 5 cents</span></div>
    <div class="headline">${esc(head)}</div>
    <div class="sub">${esc(sub)}</div>
    <div class="mood"><span>Public mood at home: ${mood(me)}</span><span>In the ${SIDE_NAME[foe]}: ${mood(foe)}</span></div>
    <div class="muted small-print">A newspaper made up for the game.</div>
  </div>`;
}
function scoreHTML() {
  const sc = scorecard(game);
  return `<h3>You vs. history</h3>
    <table class="score"><tr><th>Objective</th><th>Your war</th><th>Real war</th></tr>
    ${sc.rows.map(r => `<tr class="${r.even ? 'even' : r.good === true ? 'good' : r.good === false ? 'bad' : ''}"><td>${r.name}</td><td>${r.you}</td><td>${r.real}</td></tr>`).join('')}</table>
    ${sc.lines.map(l => `<p>${l}</p>`).join('')}`;
}
function whyHTML() {
  const w = warSummary(game); if (!w) return '';
  return `<div class="card why"><h3>${w.won ? 'How you won' : 'Why you lost'}</h3>${w.lines.map(l => `<p>${esc(l)}</p>`).join('')}${w.lessons.length ? `<p><b>Next time:</b></p><ol class="lessons">${w.lessons.map(l => `<li>${esc(l)}</li>`).join('')}</ol>` : ''}</div>`;
}
function showGameOver() {
  const o = game.over, won = o.winner === game.side;
  const { now, fresh } = recordAchievements();
  const earned = ACHIEVEMENTS.filter(a => now.includes(a.id));
  queue.cancel('guns', 'wire');
  if (ui.ended !== game) { ui.ended = game; warCall(won, 0); } // ended by the vote, will, time or a mission
  if (fresh.length) queue.later('medal', Math.max(300, ui.callAt + 2000 - Date.now()));
  modal(`<h2>${won ? 'Victory' : 'Defeat'}: ${SIDE_NAME[o.winner]} wins</h2><p>${esc(o.why)}</p>
    <p class="muted">${seasonName(o.turn)}. Union will ${Math.round(game.sides.USA.will)}, Confederate will ${Math.round(game.sides.CSA.will)}. Union held ${keysHeld(game, 'USA').length} of 7 key objectives.</p>
    ${playback(game) ? '<button class="primary watch" data-act="watch">▶ Watch your war march</button>' : '<p class="muted">No marching replay for this war: it was saved before the game kept a record of the marches.</p>'}
    ${whyHTML()}
    ${scoreHTML()}
    <h3>Achievements this war</h3>
    ${earned.length ? earned.map(a => `<div class="ach got ${fresh.includes(a.id) ? 'new' : ''}"><span class="medal">★</span><div><b>${a.name}</b>${fresh.includes(a.id) ? ' <span class="tag">New</span>' : ''}<div class="muted">${a.text}</div></div></div>`).join('') : '<p class="muted">None this time.</p>'}
    <div class="news"><b>What really happened</b><div>Lee surrendered to Grant at Appomattox Court House on April 9, 1865. Estimates of the soldiers who died run from about 620,000 to 750,000, and the Thirteenth Amendment ended slavery in the United States that December.</div><div style="margin-top:6px">The Confederacy was founded to protect slavery. The Union won with more people, factories and railroads, a naval blockade, control of the Mississippi, and the service of nearly 200,000 Black soldiers and sailors.</div></div>
    <div class="actions"><button data-act="close">Look at the map</button><button class="primary" data-act="quit">Main menu</button></div>`);
}
function showSuggest(fresh = true) {
  if (fresh) ui.sug = suggest(game);
  const S = ui.sug || [];
  const can = S.filter(s => s.steps.length);
  modal(`<h2>Suggested moves</h2><p class="muted">What the computer would do in your seat this season. It sees only what you see, and the odds are before luck. Take any of them, all, or none.</p>
    ${can.length ? `<ol class="sug">${S.map((s, i) => `<li class="${s.kind}"><span class="grow">${esc(s.text)}</span>${s.steps.length ? `<button class="small" data-act="sug-do" data-i="${i}">Do it</button>` : ''}</li>`).join('')}</ol>`
      : `<p>Nothing more to do this season. ${S.filter(s => s.kind === 'stay').map(s => esc(s.text)).join(' ')} Then tap End season.</p>`}
    <div class="actions"><button data-act="close">Close</button>${S.some(s => s.from) ? '<button data-act="sug-map">Show on map</button>' : ''}${can.length ? '<button class="primary" data-act="sug-all">Do all</button>' : ''}</div>`);
}
function doSuggested(list) {
  closeModal();
  ui.sugKeep = true;
  for (const s of list) {
    const before = serialize(game);
    const res = doSuggestion(game, s);
    if (!res.ok) { sound.sfx('refuse'); ui.sugKeep = false; ui.sug = null; ui.sugShow = false; save(); render(); toast(`Stopped: ${res.error} Tap Suggest moves for a fresh plan.`); return; }
    if (res.report) { ui.undo = []; ui.sugKeep = false; ui.sug = null; ui.sugShow = false; afterAction(res, 'march', true); return; }
    ui.undo.push(before); if (ui.undo.length > 20) ui.undo.shift();
    if (game.over) break;
  }
  ui.sugKeep = false; ui.sugShow = false; ui.showEnemy = false;
  afterAction({ ok: true });
  if (!game.over) showSuggest();
}
function confirmAttack(army, to) {
  const group = attackGroup(game, army);
  const behind = armiesIn(game, army.region, army.side).filter(a => a.moves > 0 && cantAttack(game, a));
  const foe = defendersAt(game, to, enemyOf(army.side));
  const chances = Object.keys(PLANS).map(id => planChance(game, group, to, id));
  const top = Math.max(...chances.map(c => c ?? -1));
  const best = Object.keys(PLANS)[chances.indexOf(top)];
  // Ranges, said short: "3–5k", "−2 to −3"
  const men = ([a, b]) => (Math.round(a) === Math.round(b) ? `${Math.round(a)}k` : `${Math.round(a)}–${Math.round(b)}k`);
  const will = ([a, b]) => (a === b ? (a ? `−${a}` : 'no change') : `−${a} to −${b}`);
  const plans = Object.entries(PLANS).map(([id, p], i) => {
    const ch = chances[i], k = ch === null ? null : stakes(game, group, to, id);
    return `<button class="plan" data-act="attack" data-to="${to}" data-plan="${id}" ${ch === null ? 'disabled' : ''}>
      <span class="pct">${ch === null ? 'n/a' : Math.round(ch * 100) + '%'}</span><b>${p.name}</b>${id === best ? ' <span class="tag vet">Best odds</span>' : ''}<small>${p.what}</small>
      ${k ? `<span class="stake"><b>Win:</b> you lose ${men(k.win)} men. Enemy will ${will(k.enemyWill)}.</span><span class="stake"><b>Lose:</b> you lose ${men(k.lose)} men. Your will ${will(k.yourWill)}.</span>` : ''}</button>`;
  }).join('');
  const k = stakes(game, group, to);
  const R = REGIONS[to], P = k.place;
  const kind = R.capital ? 'the enemy capital' : R.key ? 'a key city' : 'ordinary land';
  const worth = !P ? `You already hold ${R.name}: winning only drives them off.`
    : `Taking ${R.name} (${P.liberated ? 'your own land back' : kind}): enemy will −${P.loser}, yours +${P.taker + P.bonus}${P.raider ? ' (doubled by your raider general)' : ''}.`;
  modal(`<div class="row"><h2 class="grow">Attack ${R.name}</h2><button class="qbtn" data-act="guide-open" data-sec="armies">?</button></div>
    <p>${group.map(a => `${esc(a.name)} (${Math.round(a.men)}k)`).join(' and ')} against ${foe.map(a => `${esc(a.name)} (${Math.round(a.men)}k)`).join(' and ')}.</p>
    ${behind.length ? `<p class="muted">Staying behind: ${behind.map(a => `${esc(a.name)} (${isRouted(game, a) ? 'routed' : isOnLeave(game, a) ? 'on leave' : 'hesitating'})`).join(', ')}.</p>` : ''}
    <p><b>${worth}</b></p>
    <p class="muted">${k.skirmish ? 'Only a local garrison: a skirmish costs neither side will by itself.' : 'The side that loses the battle also loses will.'}${k.surrender ? ' They have nowhere to fall back: if you win they surrender.' : ''} The will shown for a win counts everything.</p>
    <p class="muted">${group.length > 1 ? 'All your armies here that can attack go together. ' : ''}Pick a battle plan. The % is your chance to win.</p>
    <div class="plans">${plans}</div>
    <div class="actions"><button data-act="close">Cancel</button></div>`);
}

// ---------- Actions ----------
function doAct(fn, what = 'order') {
  const before = serialize(game);
  const res = fn();
  if (res.ok) {
    if (!ui.sugKeep) { ui.sug = null; ui.sugShow = false; }
    if (res.report) ui.undo = []; // battles can't be taken back
    else { ui.undo.push(before); if (ui.undo.length > 20) ui.undo.shift(); }
    ui.showEnemy = false; ui.replay = false;
  }
  return afterAction(res, what);
}
function afterAction(res, what = 'march', suggested = false) {
  if (!res.ok) { sound.sfx('refuse'); toast(res.error); return; }
  if (!res.report) sound.sfx(what);
  if (res.msg) toast(res.msg);
  else if (!game.over && budget(game, game.side).next < 0) toast('Careful: next season you can\'t pay your soldiers. See the Plan tab.');
  checkVictory(game);
  if (res.report) battleSound(res.report); // after the victory check, so it knows whether the war is over
  save();
  render();
  if (res.report) modal(`${battleHTML(res.report)}<div class="actions">${game.over ? '<button class="primary" data-act="gameover">Continue</button>'
    : suggested ? '<button data-act="close">Continue</button><button class="primary" data-act="suggest">Next suggestion</button>'
      : '<button class="primary" data-act="close">Continue</button>'}</div>`);
  else if (game.over) showGameOver();
}
function tapRegion(id) {
  const army = armyById(game, ui.armyId);
  const targets = targetsFor(army);
  if (army && targets[id]) {
    if (targets[id].kind === 'attack') return confirmAttack(army, id);
    ui.region = id;
    if (targets[id].kind === 'rail') return doAct(() => railMove(game, army.id, id), 'train');
    return doAct(() => moveArmy(game, army.id, id), 'march');
  }
  ui.region = id;
  const mine = armiesIn(game, id, game.side);
  ui.armyId = (mine.find(a => a.moves > 0) || mine[0] || {}).id || null;
  render();
}
function endSeason() {
  if (pendingEvent(game)) return showEventChoice();
  const left = armiesOf(game, game.side).filter(a => a.moves > 0).length;
  const go = () => { closeModal(); ui.sug = null; ui.sugShow = false; endTurn(game); ui.armyId = null; ui.region = null; ui.undo = []; ui.showEnemy = true; ui.replay = false; save(); render(); showSeasonReport(); };
  const B = budget(game, game.side);
  const open = dangers(game, game.side).filter(d => !d.def);
  const idle = left && !hasActed(game);
  if (ui.confirmEnd || !(open.length || B.next < 0 || idle)) return go();
  // Every warning goes on one sheet, so one tap confirms them all.
  const warnings = [];
  if (open.length) warnings.push(`<h2>${esc(REGIONS[open[0].id].name)} has no army</h2><p>About ${Math.round(open[0].threat)}k enemy men are next door${open.length > 1 ? `, and ${open.slice(1).map(d => esc(REGIONS[d.id].name)).join(', ')} ${open.length > 2 ? 'are' : 'is'} empty too` : ''}. The local garrison alone can't stop them, and losing a key city costs at least ${RULES.capture.key} will (the capital ${RULES.capture.capital}).</p><p class="muted">Move an army in this season and it digs in next season.</p>`);
  if (B.next < 0) warnings.push(`<h2>You can't pay your soldiers</h2><p>Next season you'll have ${money(B.money + B.income)} and owe ${money(B.pay)} in army pay. Unpaid, your will drops ${RULES.unpaid.will} and every army's spirit drops ${RULES.unpaid.morale}.</p><p class="muted">${game.side === 'CSA' ? 'Blockade runners or printing money (Government tab) can cover it. ' : ''}It happens again every season until income catches up, so stop recruiting.</p>`);
  if (idle) warnings.push(`${warnings.length ? '<h3>Nothing done yet</h3>' : `<h2>End ${seasonName(game.turn)}?</h2>`}<p>You haven't done anything this season, and ${left} of your armies can still move. Armies that stay put dig in (+${Math.round((RULES.dugIn - 1) * 100)}% defense) and rest.</p>`);
  modal(`${warnings.join('')}<div class="actions"><button data-act="close">Back</button><button class="primary" data-act="end-confirm">${open.length || B.next < 0 ? 'End season anyway' : 'End season'}</button></div>`);
}

function onClick(e) {
  const el = e.target.closest('[data-act],[data-region]');
  if (!el) return;
  const act = el.dataset.act;
  // A tap on the map that picks one of your armies sounds the same as picking it from its card
  const id = el.dataset.region, picks = !act && id && game && !targetsFor(armyById(game, ui.armyId) || {})[id] && armiesIn(game, id, game.side).length;
  sound.sfx(picks ? 'pick' : { tab: 'page', 'guide-open': 'page', 'guide-close': 'page', 'pick-army': 'pick', 'next-army': 'pick' }[act] || 'tap');
  if (!act && el.dataset.region && game) return tapRegion(el.dataset.region);
  switch (act) {
    case 'sound': sound.toggle(el.dataset.which); if (el.dataset.which === 'fx') sound.sfx('pick'); syncSoundButtons(); return;
    case 'pick-side': ui.startSide = el.dataset.side; return render();
    case 'pick-diff': ui.startDiff = el.dataset.diff; return render();
    case 'score': return modal(`${scoreHTML()}<p class="muted">Green: better for your side than history. Red: worse.</p><div class="actions"><button class="primary" data-act="close">Close</button></div>`);
    case 'menu': return modal(`<h2>Menu</h2><div class="menu">
      <button data-act="guide-open" data-sec="quick">Quick start: your first season</button>
      <button data-act="guide-open">How to play: every rule</button>
      <button data-act="guide-open" data-sec="faq">Questions (FAQ)</button>
      <button data-act="tut-toggle">${tutStep() !== null ? 'Turn the tutorial off' : 'Turn the tutorial on (starts at step 1)'}</button>
      <button data-act="welcome-again">Show the welcome tips again</button>
      <button data-act="score">You vs. history</button>
      <button data-act="achievements">Achievements</button>
      ${soundButtons()}
      <button data-act="quit">Save and go to the main menu</button></div>
      <p class="muted">Your game is saved after every move.</p>
      <div class="actions"><button class="primary" data-act="close">Back to the game</button></div>`);
    case 'welcome-again': ui.welcomeAgain = true; return showWelcome();
    case 'guide-jump': { const t = document.getElementById(`g-${el.dataset.sec}`); if (t) t.scrollIntoView(); return; }
    case 'check-update': return checkUpdate();
    case 'update-now': return updateNow();
    case 'suggest': return showSuggest();
    case 'sug-do': return doSuggested([ui.sug[+el.dataset.i]]);
    case 'sug-all': return doSuggested(ui.sug.filter(s => s.steps.length));
    case 'sug-map': closeModal(); ui.sugShow = true; ui.tab = 'map'; return render();
    case 'sug-hide': ui.sugShow = false; return render();
    case 'next-army': {
      const ready = readyArmies(); if (!ready.length) return;
      const i = ready.findIndex(a => a.id === ui.armyId);
      const a = ready[(i + 1) % ready.length]; ui.armyId = a.id; ui.region = a.region; return render();
    }
    case 'welcome-done': try { localStorage.setItem(WELCOME_KEY, '1'); } catch (e) { /* private mode */ } closeModal(); if (ui.welcomeAgain) { ui.welcomeAgain = false; return; } return showSeasonReport();
    case 'mission': { queue.cancel(); tutRestart(); ui.undo = []; ui.showEnemy = false; game = createGame({ mission: el.dataset.id, difficulty: ui.startDiff, seed: Date.now(), fog: ui.startFog }); ui.tab = 'map'; save(); render(); return welcomed() ? showSeasonReport() : showWelcome(); }
    case 'tut-set': setTut(el.dataset.on === '1' ? 0 : null); ui.tutTurn = undefined; return render();
    case 'tut-toggle': setTut(tutStep() !== null ? null : 0); ui.tutTurn = undefined; ui.tutRecruited = false; closeModal(); return render();
    case 'tut-off': setTut(null); toast('Tutorial off. Turn it back on from the Menu.'); return render();
    case 'tut-next': { const st = tutStep(); setTut(st + 1 >= TUT.length ? null : st + 1); return render(); }
    case 'pick-year': ui.startYear = +el.dataset.year; return render();
    case 'achievements': return modal(`<h2>Achievements</h2><p class="muted">Earned at the end of a war, kept on this phone. ${achieved().length} of ${ACHIEVEMENTS.length}.</p>${achievementsHTML()}<div class="actions"><button class="primary" data-act="close">Close</button></div>`);
    case 'pick-fog': ui.startFog = el.dataset.fog === '1'; return render();
    case 'new': queue.cancel(); tutRestart(); ui.undo = []; ui.showEnemy = false; game = createGame({ side: ui.startSide, difficulty: ui.startDiff, seed: Date.now(), fog: ui.startFog, start: ui.startYear }); ui.tab = 'map'; save(); render(); return welcomed() ? showSeasonReport() : showWelcome();
    case 'continue': queue.cancel(); ui.undo = []; game = load(); ui.tab = 'map'; render(); if (game.over) showGameOver(); else if (pendingEvent(game)) showEventChoice(); return;
    case 'quit': queue.cancel(); closeModal(); game = null; return render();
    case 'tab': ui.tab = el.dataset.tab; ui.guideFrom = null; window.scrollTo(0, 0); return render();
    case 'end': return endSeason();
    case 'end-confirm': closeModal(); ui.confirmEnd = true; endSeason(); ui.confirmEnd = false; return;
    case 'close': closeModal(); if (game && pendingEvent(game)) showEventChoice(); return;
    case 'gameover': return showGameOver();
    case 'watch': return openPlayback(game);
    case 'choose': { const r = chooseEvent(game, +el.dataset.i); if (!r.ok) return toast(r.error); save(); closeModal(); render(); return showSeasonReport(true); }
    case 'pick-army': { const a = armyById(game, +el.dataset.id); if (a && a.side === game.side) { ui.armyId = a.id; ui.region = a.region; render(); } return; }
    case 'goto': ui.tab = 'map'; tapRegion(el.dataset.region); return;
    case 'attack': { closeModal(); const a = armyById(game, ui.armyId); if (a) doAct(() => moveArmy(game, a.id, el.dataset.to, { plan: el.dataset.plan })); return; }
    case 'recruit': return doAct(() => { const r = recruit(game, game.side, +el.dataset.id); if (r.ok) ui.tutRecruited = true; return r; }, 'recruit');
    case 'raise': return doAct(() => raiseArmy(game, game.side, $('#raise-region').value, $('#raise-gen').value), 'recruit');
    case 'second': { const sel = document.querySelector(`select.assign[data-gen="${el.dataset.gen}"]`); return doAct(() => appointSecond(game, game.side, +sel.value, el.dataset.gen)); }
    case 'unsecond': return doAct(() => appointSecond(game, game.side, +el.dataset.id, null));
    case 'assign': { const sel = document.querySelector(`select.assign[data-gen="${el.dataset.gen}"]`); return doAct(() => changeGeneral(game, game.side, +sel.value, el.dataset.gen)); }
    case 'policy': { const id = el.dataset.id; const t = $(`#target-${id}`); return doAct(() => enactPolicy(game, game.side, id, t ? t.value : undefined)); }
    case 'undo': { const prev = ui.undo.pop(); if (prev) { game = deserialize(prev); ui.armyId = null; ui.region = null; save(); render(); toast('Undone.'); } return; }
    case 'show-enemy': ui.showEnemy = true; ui.replay = true; return render();
    case 'replay': ui.replay = false; render(); ui.replay = true; return setTimeout(render, 30);
    case 'hide-enemy': ui.showEnemy = false; ui.replay = false; return render();
    case 'guide-open': ui.guideFrom = game ? ui.tab : 'start'; ui.tab = 'guide'; ui.guideSec = el.dataset.sec || null; closeModal(); render(); if (ui.guideSec) { const s = document.getElementById(`g-${ui.guideSec}`); if (s) s.scrollIntoView(); } return;
    case 'guide-close': ui.tab = ui.guideFrom === 'start' || !game ? 'map' : (ui.guideFrom || 'map'); ui.guideFrom = null; return render();
  }
}

export function render() {
  const app = $('#app');
  playMusic();
  if (ui.tab === 'guide') { app.innerHTML = guideHTML(); window.scrollTo(0, 0); return; }
  if (!game) { app.innerHTML = startScreen(); return; }
  const tabs = [['plan', 'Plan'], ['map', 'Map'], ['armies', 'Armies'], ['gov', 'Government'], ['log', 'Diary']];
  const body = { plan: planTab, map: mapTab, armies: armiesTab, gov: govTab, log: logTab }[ui.tab] || mapTab;
  tutAdvance();
  app.innerHTML = `${topBar()}${coachHTML()}${body()}
    <nav class="tabs"><div class="in">${tabs.map(([k, l]) => `<button class="${ui.tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${l}</button>`).join('')}
    <button class="end" data-act="end" ${game.over ? 'disabled' : ''}>End season</button></div></nav>`;
}

export function boot() {
  sound = createSound({ key: 'house-divided', songs: SONGS, fx: FX });
  document.addEventListener('click', onClick);
  render();
}
