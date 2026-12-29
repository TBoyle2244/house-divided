// How to Play. Numbers come from the engine's RULES, so the guide can't drift from the game.
import { RULES, DIFFICULTY } from '../engine/rules.js';
import { POLICIES } from '../engine/actions.js';
import { PLANS } from '../engine/battle.js';
import { VERSION, CHANGELOG } from '../version.js';

const pct = x => `${Math.round((x - 1) * 100)}%`;
const S = (id, title, intro, items = []) => ({ id, title, intro, items });
const I = (name, what, helps = '', hurts = '') => ({ name, what, helps, hurts });

export const GUIDE = [
  S('quick', 'Quick start', 'Your first season, in five steps. New players also get a step-by-step Tutorial in the game itself: it is on for your first game, and you can turn it on or off on the start screen or in the Menu.', [
    I('1. Pick an army', 'On the Map tab, tap one of your army chips (blue for the Union, gray for the Confederacy). The yellow strip above the map always says what to do next. Next ready army jumps to an army that can still move.'),
    I('2. Tap a gold ring', 'Gold rings show where that army can go. A ring with a % is an enemy it can attack: the % is your chance to win. Pick a battle plan and the battle is fought at once.'),
    I('3. One move per army', 'Each army moves once a season, then shows "done" until next season. You don\'t have to move them all: an army that stays put digs in and rests.'),
    I('4. Use your new troops', `New men join your recruit pool every season (top bar: Recruits). Put them to work on the Armies tab (+${RULES.recruit.men}k to an army) or raise a new army on the Government tab.`),
    I('Lost? Open the Plan tab', 'The Plan tab (first tab at the bottom) says what to do this season, every way to win or lose and how close each is, your money for next season, and what each action costs.'),
    I('5. End season', 'Tap End season. The enemy moves, real events happen, and a report shows what changed. Then it\'s your turn again.'),
    I('Playing the South', `It is the harder side: the North earns more money and gets about four times as many new recruits every season. Don't attack at bad odds. Dig in (+${pct(RULES.dugIn)} on defense for an army that stays put) to guard Richmond and the key cities. But digging in alone loses every time in our tests: the South usually wins at the November 1864 election, by pushing Northern will under ${RULES.election.need}, and that takes winning battles. When the Plan tab shows an attack at 60% or better (a routed or worn-down Union army is the best target), take it, and take back your lost cities. Each season, also check the Plan tab for danger next to your key cities and move an army there before the enemy arrives. Watch your money too: the blockade shrinks Southern income every year, so don't recruit more men than you can pay. You win by outlasting the North, not by conquering it. Between battles, use Blockade runners for money and Cavalry raids to wear down Northern will. New to the South? Start on Easy: the computer gets fewer new soldiers and your armies fight with more spirit.`, 'Keeps your armies alive while you pick your fights.', 'Too much waiting lets the blockade squeeze you and the North reach Atlanta and Richmond.'),
  ]),
  S('goal', 'The goal', 'You lead the Union or the Confederacy from Fort Sumter (April 1861), or a later start, to spring 1865, one season per turn.', [
    I('Union wins', `Break the Confederacy's will to fight (it reaches 0), or by the end of spring 1865 hold Richmond or at least ${RULES.keysToWin} of the 7 key objectives.`),
    I('Confederacy wins', `Break the Union's will (it reaches 0), or keep Northern will under ${RULES.election.need} at the November 1864 election so Lincoln loses to a peace candidate, or still be standing in spring 1865 with the Union short of its objectives.`),
    I('Key objectives', 'The seven are Richmond, Nashville, Chattanooga, Atlanta, Vicksburg, New Orleans and Charleston. They have a dashed gold ring on the map. Capitals (Washington and Richmond) also have a star.'),
  ]),
  S('plan', 'The Plan tab', 'The first tab at the bottom. Open it at the start of every season.', [
    I('What to do this season', 'A few suggestions for right now, most urgent first: money trouble, enemy armies next to your key cities, attacks with good odds, your side\'s strategy, and orders you haven\'t used.', 'Tells you where to look first.', 'Only suggestions: the computer doesn\'t know your plan.'),
    I('How you win, how you lose', 'Every way the war can end, for your side and the enemy\'s, with a bar showing how close it is right now. Any one of them ends the war.'),
    I('Money line', `What is in the treasury, what comes in next season, what your armies cost (${RULES.upkeep.USA} million dollars for every 1,000 Union men, ${RULES.upkeep.CSA} million for Confederates), and what you'll have left. The top bar shows the same change next to Treasury: green if you earn more than you pay, orange if you're shrinking, red if you can't pay next season.`, 'Warns you before you go broke.', ''),
    I('Will', 'How much your will falls each season with no battles at all (war weariness, occupied home regions, idle political generals). Only wins and taken cities raise it.'),
    I('What you can still do', 'How many armies can still move, how many orders are left, and every action with its price, whether it uses an order, and whether you can do it now (and if not, why).'),
    I('Why you won or lost', 'At the end of the war a box says why: which will ran out or which deadline was missed, where the loser\'s will went (battles, cities, your decisions, real events, printing money, unpaid soldiers, weariness), which key cities fell with no army inside, and up to three things to do differently next time, biggest first.'),
    I('Empty cities', 'When you tap End season with a key city or your capital that has no army in it and enemy armies next door, the game warns you first. Its local garrison can\'t stop a real army: move an army in and let it dig in.', 'Stops cities falling without a fight.', ''),
  ]),
  S('season', 'How a season works', 'Each turn is one season: spring, summer, fall and winter.', [
    I('Your turn', 'Move your armies on the Map tab, recruit and give orders on the Government tab, then tap End season.', 'Order does not matter: you can recruit before or after moving.'),
    I('Armies move once', 'Each army gets one move a season: to a neighboring region, or into an enemy region to attack it. Stonewall Jackson\'s army gets two.', '', 'An army that has moved shows "done" and its chip on the map fades.'),
    I('Undo', 'Changed your mind? Undo last action (under the map) takes back moves, train trips, recruiting, new armies, new generals and policies, one at a time, back to the start of the season.', 'Try ideas freely.', 'A battle can\'t be undone: once shots are fired, it stands, and so does everything before it.'),
    I('Then the enemy moves', 'After you end the season, the computer moves its armies, real events happen, and everyone is paid. A season report shows the enemy\'s battles and the news, and arrows on the map show every enemy move (dashed arrows went by rail). Tap Replay to watch them one by one, or Hide.'),
    I('Mountains', 'There is no road from East Tennessee to the Carolinas: no army crossed the Blue Ridge there during the war. To reach Atlanta or the Carolinas, go through Chattanooga, the coast or Richmond.'),
    I('Kentucky', `Kentucky declared itself neutral in 1861 but stayed in the Union, so it starts as a Union region. Confederate armies may not march into it until fall 1861, when Polk really invaded.`, 'Shields the Union\'s Ohio River border at first.', 'Blocks the Confederacy\'s shortest road north from Tennessee.'),
    I('Winter', `Attacks in winter fight at ${Math.round(RULES.winterAttack * 100)}% strength, and every army loses ${Math.round(RULES.winterLoss * 100)}% of its men to sickness.`, 'A good time to rest and recruit.', 'Bad for attacking.'),
  ]),
  S('map', 'The map', 'Each circle is one region. Lines show which regions are next to each other.', [
    I('Colors', 'Blue regions are Union, gray are Confederate. Chips show the armies there and their total men ("2×60k" means two armies with 60,000 men between them).'),
    I('Moving', 'Tap one of your armies (or the region it is in). Regions it can reach get a gold ring. A percentage over a region is your best chance to win if you attack it. Tap a gold region to go.', 'Moving into an empty enemy region takes it.'),
    I('Garrisons', `Every region has local troops and forts. Home regions start with ${RULES.garrison.base}k (${RULES.garrison.key}k at key objectives, ${RULES.garrison.capital}k at capitals, ${RULES.garrison.north}k in the big Northern states of Pennsylvania, Ohio, Illinois and Maryland, whose home guards and militia turned back every Southern raid) and regrow ${RULES.garrison.regrow}k a season. With no army there, the garrison fights alone: a skirmish.`, 'Slows down raids into your land.', ''),
    I('Holding ground', `When an army takes an enemy region, it leaves ${RULES.occupy.normal}k men behind to hold it (${RULES.occupy.key}k at a key objective). They become that region's garrison.`, '', 'Deep invasions shrink your army.'),
    I('Forts, ports and rivers', 'Forts make a region harder to attack (Vicksburg +50%, Washington and Richmond +40%). Ports can be reached by Union naval landings. Union gunboats help in river regions.'),
  ]),
  S('armies', 'Armies and battles', 'An army\'s strength is its men times its spirit times its general.', [
    I('Men', `Each army has thousands of men. Recruit ${RULES.recruit.men}k at a time for $${RULES.recruit.cost} million. An army can't grow past ${RULES.maxMen}k.`),
    I('Routed', `An army beaten decisively (a crushing defeat) is routed: it can't attack and fights at ${Math.round(RULES.routed.power * 100)}% until the end of next season. Its card says "routed".`, 'Crush an enemy army and it can\'t hit back for a while: a good time to push forward.', 'If your army is crushed, dig in and wait for it to recover.'),
    I('Spirit', `0 to 100. Winning raises it, losing drops it by 15 (25 in a rout). An army that does not fight in a season gets ${RULES.rest} back. Low spirit makes an army fight at as little as half strength.`),
    I('Generals', `Each general has an attack and a defense rating from 1 to 5 (the game's judgment). Each point is worth ${Math.round(RULES.attack.perStar * 100)}% of the army's strength. An army with no commander fights as a 1/1.`, 'A great general can beat a bigger army.', ''),
    I('Second-in-command', `A spare general can join an army as its second-in-command (Government tab, 1 order). The army fights ${Math.round(RULES.second.bonus * 100)}% stronger, and if its commander is wounded or killed the second takes over at once, instead of the army fighting with no commander. A cavalry second lets the army see farther. Seconds share the commander's risk of wounds and death. You can promote a second to lead any army, or send him back. Political generals still cost will as seconds: they want an army of their own.`, 'Puts spare generals to work and protects your best armies from losing their leader.', 'Uses an order.'),
    I('Which general goes where', 'On the Government tab, each free general has a "Where he fits" note: the army where he would raise the commander\'s ratings most (bigger armies count more), or the army that most needs a second-in-command, plus what his special trait is good for. The Plan tab points out the best change each season.'),
    I('Generals learn', `Every ${RULES.generals.winsToGrow} victories a commander wins, his weaker rating goes up 1 (to at most ${RULES.generals.max}). Army cards show his wins.`, 'Keep a winning general with his army.', ''),
    I('Wounds and deaths', `In every real battle (not skirmishes) each commanding general has a ${Math.round(RULES.generals.wound * 100)}% chance to be wounded and a ${Math.round(RULES.generals.killed * 100)}% chance to be killed. A wounded general is out until the season after next, then returns to your free generals. His army fights with no commander (1/1) until you give it a new one.`, '', 'Losing a great general at the wrong moment hurts. Keep a spare in reserve.'),
    I('Political generals', `Some generals got their stars through politics: Frémont, Butler and Banks for the Union; Polk and Price for the Confederacy. Each one left without a command costs your side ${RULES.generals.politicalIdle} will a season, because his friends in Congress complain.`, 'Gives them a reason to be in charge somewhere.', 'Most of them are poor fighters. Where you put them matters.'),
    I('Cavalry generals', `J. E. B. Stuart (Confederacy, from summer 1861) and John Buford (Union, from spring 1862) lead cavalry. Their armies see ${RULES.vision.cavalry} regions away instead of ${RULES.vision.army}.`, 'Finds hidden enemy armies.', ''),
    I('Digging in', `An army that did not move last season is dug in and defends at +${pct(RULES.dugIn)}.`, 'Holding a strong position is cheap.', 'You don\'t take ground by sitting still.'),
    I('Home ground', `Confederate armies fight +${pct(RULES.homeGround)} harder defending land that was Confederate in 1861.`),
    I('Battle plans', `When you attack, pick a plan. The % on each is your chance to win with it. ${Object.values(PLANS).map(p => `${p.name}: ${p.what}`).join(' ')}`, 'A good general makes the flank march strong; a siege cracks forts and dug-in armies.', 'A flank march with a weak general can go badly wrong. A frontal assault is bloody.'),
    I('Railroads', `An army that has not moved this season can take the train: it rides your own rail lines (the dotted lines on the map) as far as they go, through your own regions with no enemy army in them. Places it can reach get a blue dashed ring marked "by rail". Uses the army's move and 1 government order. It can't attack by rail.`, 'Rush an army across the map to save a city or join a big attack, like Longstreet reaching Chickamauga in 1863.', 'Costs an order, and the enemy can use its own railroads the same way. Taking enemy rail hubs (Chattanooga, Atlanta, Corinth) breaks their network.'),
    I('Attacking together', 'When you attack, every one of your armies in the same region that can still move joins in. The best attacking general leads.'),
    I('Results', 'The winner holds the field. A beaten defender falls back to a friendly region next door, or surrenders if it has nowhere to go. Losers lose 12% to 28% of their men, winners 6% to 11%. Battles move both sides\' will: bigger battles move it more.'),
    I('Supply', `An army is in supply when a chain of your own regions links it to land your side held in 1861 (the Union navy also supplies any port the Union holds). An army that is cut off loses ${Math.round(RULES.unsupplied.men * 100)}% of its men and ${RULES.unsupplied.morale} spirit each season and can't recruit.`, '', 'Racing deep into enemy land can trap your army.'),
  ]),
  S('fog', 'Fog of war', 'Turn it on or off when you start a new war.', [
    I('What you can see', `With fog on, you see enemy armies in or next to regions you hold, and up to ${RULES.vision.army} regions away from your armies (${RULES.vision.cavalry} with a cavalry general). Regions you can't see are hatched on the map, and their garrisons show "?".`, 'Surprise matters: the enemy may be weaker, or stronger, than you think.', 'An enemy army can appear out of nowhere next to a city you left empty.'),
    I('Enemy arrows', 'With fog on, you only see the enemy moves that started or ended where you can see.'),
    I('The computer', 'The computer general sees the whole map for now, fog or not.'),
  ]),
  S('gov', 'Government: money, men and orders', 'The Government tab is your capital.', [
    I('Income', `Each region you hold pays money every season, and the rest of your nation adds $${RULES.baseIncome.USA} million (Union: its factories, the first income tax and war bonds) or $${RULES.baseIncome.CSA} million (Confederacy). The blockade cuts Confederate port and cotton income.`),
    I('Army pay', `Every 1,000 men cost $${RULES.upkeep.USA} million a season for the Union and $${RULES.upkeep.CSA} million for the Confederacy (Southern soldiers were paid less, in paper money, and their food was often taken from farms). So each +${RULES.recruit.men}k you recruit costs $${RULES.recruit.cost} million now and $${RULES.recruit.men * RULES.upkeep.USA} million (Union) or $${Math.round(RULES.recruit.men * RULES.upkeep.CSA * 10) / 10} million (Confederacy) more every season after. If you can't pay, men desert: every army loses ${RULES.unpaid.morale} spirit and your will drops ${RULES.unpaid.will}, and it happens again every season until income catches up. The Plan tab and End season warn you first.`, '', 'Huge armies can bankrupt you.'),
    I('Recruit pool', `Regions also give recruits every season. Recruiting and new armies use them up. The South has far fewer men: its regions give only ${Math.round(RULES.regionMen.CSA * 100)}% of their men each season, so as the war goes on Southern armies run short of men, as they really did. Conscription helps.`),
    I('Orders', `You get ${RULES.orders} government orders a season. Raising an army, changing a general and enacting a policy each use one. Recruiting does not.`),
    I('Raising an army', `${RULES.raise.men}k men for $${RULES.raise.cost} million and 1 order, led by a general who has no army. Up to ${RULES.maxArmies} armies.`),
    I('Changing generals', 'Give a free general or a second-in-command command of an army (1 order). The old commander becomes free. New generals arrive when they really rose to command: Grant in fall 1861, Lee in summer 1862, Meade in spring 1863, Sheridan in spring 1864.'),
  ]),
  S('policies', 'Policies', 'Laws and programs from the Government tab. Each uses 1 order.', Object.values(POLICIES).map(p => I(`${p.name} (${p.side === 'USA' ? 'Union' : 'Confederacy'}${p.cost ? `, $${p.cost} million` : ''})`, p.what))),
  S('meters', 'Will, blockade and Europe', 'The four bars at the top.', [
    I('Will', `How much each nation still wants to fight, 0 to 100. Battles, captured regions and events move it. A captured region costs its owner ${RULES.capture.normal}, a key objective ${RULES.capture.key}, a capital ${RULES.capture.capital}. Every home region the enemy holds costs ${RULES.occupied} more each season, and from spring 1862 both sides lose ${RULES.weariness.USA} a season to war weariness. At 0, that side gives up.`),
    I('Raiders', 'Sherman and Sheridan wreck railroads and farms: regions they capture cost the enemy double will.'),
    I('Blockade', `0 to 100: how much of the South's sea trade the Union navy stops. It grows ${RULES.blockadeDrift} a season on its own, and +${RULES.navy.gain} each time the Union builds ships (up to ${RULES.navy.max}).`),
    I('Europe', `How close Britain and France are to recognizing the Confederacy. Confederate victories (especially in Virginia and Maryland) and envoys raise it; Union victories lower it. At 100 they recognize the South: +$${RULES.recognized.money} million, blockade ${RULES.recognized.blockade}, Confederate will +${RULES.recognized.will}, Union will ${RULES.recognized.unionWill}. After the Emancipation Proclamation it can't pass ${RULES.emancipation.cap}.`),
    I('The 1864 election', `At the end of fall 1864, if Union will is ${RULES.election.need} or more, Lincoln is re-elected (Union will +5, Confederate will -10). If not, the Confederacy wins. Taking Atlanta in 1864 adds 5 Union will, as it really did.`),
  ]),
  S('history', 'Real history in the game', 'Real people and events, with any invented outcome labeled "What-if".', [
    I('Events', 'Real events happen in the season they did: Fort Sumter, the Anaconda Plan, Polk invading Kentucky, greenbacks, the ironclads, the draft riots, the Gettysburg Address, Fort Pillow, the Thirteenth Amendment and more.'),
    I('Decisions', 'Some events stop and ask you to decide, as the real leaders had to. Union: contrabands at Fort Monroe, Frémont freeing Missouri\'s slaves, the Trent Affair, emancipation after Antietam, firing McClellan, the draft, prisoner exchanges, the Ten Percent Plan, the Niagara Falls peace talks. Confederacy: King Cotton, the Conscription Act, the Impressment Act, Invade the North (Lee in June 1863), Cleburne\'s proposal to arm enslaved men, replacing Johnston with Hood at Atlanta, the Hampton Roads peace conference. Some decisions pass a law or change a commander on the spot; if you say no to a law, you can still pass it later on the Government tab. The first choice is always what really happened; the others are labeled What-if.', 'Each choice trades one thing for another: money, men, will or Europe.', 'There is no free option.'),
    I('Advisors', 'Before each decision, two real people from the debate argue for different choices: cabinet members, generals, governors, Frederick Douglass and others. Their words are the game\'s summary of each side, not quotations.', 'You see the case for and against before you choose.', ''),
    I('Consequences', 'Some decisions come back seasons later, in the season report marked "Consequence". Fire McClellan and he runs against Lincoln in 1864; refuse the draft and your ranks thin out the next winter; send the Trent envoys to prison and the Royal Navy sails.', 'Rewards thinking ahead.', 'A choice that looks free now can cost you later.'),
    I('Generals\' fates', 'A general who fights a battle in the season he really died meets the same fate: Lyon at Wilson\'s Creek (summer 1861), A. S. Johnston at Shiloh and McCulloch at Pea Ridge (spring 1862), Stonewall Jackson at Chancellorsville (spring 1863), J. E. B. Stuart at Yellow Tavern (spring 1864), Leonidas Polk at Pine Mountain (summer 1864). Keep them out of battle that season and they live. Two deaths away from battle happen whatever you do: Earl Van Dorn was murdered (spring 1863) and John Buford died of typhoid (winter 1863–64).'),
    I('Battle names', 'Each battle is named after the real one fought in that region: Bull Run, Antietam, Shiloh, Gettysburg, Chickamauga and more.'),
    I('Ratings', 'Generals\' ratings and region values are the game\'s judgment, not settled history.'),
  ]),
  S('starts', 'Later starts', 'On the start screen, pick the year to begin. Each later start puts the map, the armies and the generals where they really stood that spring.', [
    I('1861', 'The whole war, from Fort Sumter.', 'The most time to build your plan.', 'The longest game.'),
    I('1862', 'Spring 1862. The Union already holds Missouri, Kentucky and Nashville, and its gunboats are on the rivers. Grant and Buell are in Tennessee, McClellan is near Washington. Lee is not yet in command.', 'A fast start in the West.', ''),
    I('1863', 'Spring 1863. The Union holds New Orleans, Memphis and Corinth. Grant is near Vicksburg, Lee and Jackson face Hooker at Fredericksburg. Emancipation and Confederate conscription are already in force. McClellan, Pope and Buell have been removed and can\'t be picked.', 'The year of Vicksburg and Gettysburg.', 'Both sides start more tired.'),
    I('1864', 'Spring 1864. Vicksburg and Chattanooga have fallen. Grant leads the Army of the Potomac against Lee, Sherman and Thomas aim at Atlanta. Lincoln faces the November election.', 'The shortest game: five seasons.', 'As the Confederacy you start far behind, as it really was.'),
    I('Army sizes', 'Armies in later starts are about two-thirds of their real size, like every army in the game. Money, recruits and will are the game\'s judgment of how things stood.'),
  ]),
  S('missions', 'Missions', 'Short games of two or three seasons with one goal. Pick one on the start screen. The goal shows above the map. Win and you see Mission accomplished; run out of seasons and the mission fails.', [
    I('Vicksburg, 1863 (Union)', 'Take Vicksburg by the end of summer 1863.'),
    I('Gettysburg, 1863 (Confederacy)', 'Beat a Union army on Northern soil, or hold Pennsylvania at the end of summer 1863, and keep Richmond.'),
    I('Atlanta, 1864 (Union)', 'Take Atlanta by the end of fall 1864, before the election.'),
    I('Hold the line, 1864 (Confederacy)', 'Hold both Richmond and Atlanta through fall 1864: better than history managed.'),
  ]),
  S('paper', 'The newspaper', 'Each season opens with a front page: last season\'s biggest battle or capture as the headline, and the public mood at home and in the enemy\'s country (Confident, Steady, Uneasy or Despairing, from each side\'s will). The newspapers are made up for the game.', []),
  S('score', 'You vs. history', 'At the end of the war, and any time from the Diary tab, a scorecard compares your war with the real one.', [
    I('Scorecard', 'For each key objective: when the Union took it in your war, and when it really fell (Nashville in February 1862, New Orleans in April 1862, Vicksburg on July 4, 1863, Chattanooga in September 1863, Atlanta on September 2, 1864, Charleston in February 1865, Richmond on April 3, 1865). Green means better for your side than history, red means worse.', 'Shows how your plan compares with Grant\'s, Lee\'s and Sherman\'s.', ''),
    I('Achievements', 'Earned when a war ends and kept on this phone, like Ahead of Grant (Vicksburg before summer 1863), Atlanta is ours, Richmond stands and Carry the war north. See them all from the start screen.', 'Gives you new goals for replays.', ''),
  ]),
  S('difficulty', 'Difficulty', '', Object.values(DIFFICULTY).map(d => I(d.label, d.note))),
];

export const FAQ = [
  ['What are the keys to victory?', `The Union wins if Southern will reaches 0, or if it holds Richmond or ${RULES.keysToWin} of the 7 key cities in spring 1865. The Confederacy wins if Northern will reaches 0, or Northern will is under ${RULES.election.need} at the fall 1864 election, or the Union is still short of Richmond and ${RULES.keysToWin} key cities in spring 1865. The Plan tab shows how close each one is right now.`],
  ['How many moves do I get each season?', `Every army moves once (Stonewall Jackson's twice), and moving or attacking costs nothing. On top of that you get ${RULES.orders} government orders: raising an army, changing a general, a railroad trip and each policy use one. Recruiting uses no order, only money. The Plan tab lists every action, its price, and whether you can afford it.`],
  ['How much money will I get?', 'Open the Plan tab: the money line shows your treasury, next season\'s income, your army pay and what you\'ll have left. The number next to Treasury in the top bar is that change: green is good, red means you can\'t pay next season.'],
  ['Why did my treasury hit $0?', `Army pay grows with every man you recruit, while Southern income shrinks as the blockade tightens and cities fall. When pay is more than you have, soldiers go unpaid: will -${RULES.unpaid.will} and spirit -${RULES.unpaid.morale} in every army, every season. Stop recruiting, and as the South try Blockade runners.`],
  ['Why can only some of my armies move?', 'Every army gets one move a season (Stonewall Jackson\'s gets two). Once it has moved it shows "done" until next season. The strip above the map tells you how many can still move, and Next ready army finds them. In spring and summer 1861 Confederate armies may not enter Kentucky, so it gets no ring.'],
  ['Do I have to move every army?', 'No. An army that stays put digs in (stronger on defense) and rests (spirit comes back). Waiting is often the right call.'],
  ['Where do new troops come from? Are new armies created?', `Every season new men join your recruit pool, from the regions you hold (top bar: Recruits). They aren't on the map until you spend them: +${RULES.recruit.men}k to an existing army ($${RULES.recruit.cost} million, on the Armies or Government tab), or raise a whole new army of ${RULES.raise.men}k on the Government tab ($${RULES.raise.cost} million and 1 order, led by a free general). The computer raises armies the same way.`],
  ['What is the garrison number on a region?', 'Local troops and forts. They defend the region when no army is there, but they never move, so they have no chip on the map.'],
  ['I have generals with no army. What do I do with them?', `Check the "Where he fits" note on each one (Government tab). If he is better than an army's commander, give him that command. If not, make him second-in-command of a big army (1 order): +${Math.round(RULES.second.bonus * 100)}% strength, and he takes over if the commander falls. Keep one or two spare for when a general is wounded.`],
  ['Why did my army get smaller after it took a region?', `It left men behind to hold it: ${RULES.occupy.normal}k for most regions, ${RULES.occupy.key}k for a key objective. They become that region's garrison.`],
  ['Why did two of my armies attack together?', 'When you attack, every one of your armies in that region that can still move joins in. A plain move takes only the army you picked.'],
  ['Why can\'t I recruit?', `You need $${RULES.recruit.cost} million and ${RULES.recruit.men}k in the recruit pool, the army must be under ${RULES.maxMen}k, and it must be in supply.`],
  ['What does the % over a region mean?', 'Your chance to win if you attack it now, counting men, spirit, generals, forts and digging in. Luck can swing a battle about 25% either way.'],
  ['My army says "cut off". What do I do?', 'Retake a region that links it back to your own land, or march it home. It loses men every season it stays cut off.'],
  ['Why did my general die?', 'He fought in the season he really died (see "Generals\' fates"), or he was one of the unlucky few killed in battle (see "Wounds and deaths").'],
  ['Where did the enemy armies go?', 'With fog of war on, you only see enemies near your armies and land. Hatched regions are out of sight.'],
  ['How do I play as the South and win?', `Defend your key cities dug in, but don't only defend: in our tests a South that never attacks always loses. Win battles at good odds (60% or better), retake lost cities, and raid, so Northern will is under ${RULES.election.need} at the November 1864 election. Big wins in Virginia also raise Europe's interest.`],
  ['How do I play as the North and win?', 'Build the blockade, use the river gunboats, take the Mississippi (Memphis, Vicksburg, New Orleans), and keep winning so Northern will stays high for the 1864 election.'],
  ['Can I start later in the war?', 'Yes. On the start screen, pick 1862, 1863 or 1864 under "Start in". See "Later starts".'],
  ['How do I get the newest version?', 'On the start screen, tap Check for updates next to the version number. If a newer version is out, tap Update now. Your saved war is kept.'],
  ['Is my game saved?', 'Yes, after every move, on this phone\'s browser. Continue it from the start screen.'],
];

export const UPDATED = '2026-12-22';
export const WHATS_NEW = CHANGELOG.map(c => `${c.v}: ${c.text}`);

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const section = s => `<h3 id="g-${s.id}">${esc(s.title)}</h3>${s.intro ? `<p>${esc(s.intro)}</p>` : ''}
  ${s.items.map(i => `<div class="item"><b>${esc(i.name)}.</b> ${esc(i.what)}${i.helps ? `<div class="hl">Helps: ${esc(i.helps)}</div>` : ''}${i.hurts ? `<div class="hu">Hurts: ${esc(i.hurts)}</div>` : ''}</div>`).join('')}`;
export function guideHTML() {
  return `<div class="pad guide">
    <div class="row"><h1 class="grow">How to play</h1><button class="primary guide-close" data-act="guide-close">Back</button></div>
    <p class="muted">House Divided ${VERSION} · updated ${UPDATED}</p>
    <div class="toc">${[...GUIDE.slice(0, 1), { id: 'faq', title: 'Questions' }, ...GUIDE.slice(1)].map(s => `<button class="small" data-act="guide-jump" data-sec="${s.id}">${esc(s.title)}</button>`).join('')}</div>
    ${section(GUIDE[0])}
    <h3 id="g-faq">Questions</h3>
    <p class="muted">Tap a question to see the answer.</p>
    ${FAQ.map(([q, a]) => `<details class="faq"><summary>${esc(q)}</summary><div>${esc(a)}</div></details>`).join('')}
    ${GUIDE.slice(1).map(section).join('')}
    <div class="card"><b>What's new</b>${WHATS_NEW.slice(0, 3).map(w => `<div class="muted">${esc(w)}</div>`).join('')}</div>
    <p><button class="primary guide-close" data-act="guide-close">Back to the game</button></p>
  </div>`;
}
