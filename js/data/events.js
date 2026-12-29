// Real events, each in the season it happened. Effects use the same meters the player sees.
// will / money / men: changes for each side. blockade, recognition: changes to those meters.
// choice: the named side decides; the computer picks option 0 when it is not your side.
// when(state): optional test; the event is skipped when it returns false.
// act on an option: a real action as well as the effects. 'enact:<policy>' passes that law at no cost,
// 'fire:<general>' removes him from command (his old army gets 'next' if that general is free),
// 'replace:<general>:<new>' puts the new general in his place,
// 'veterans:bounty' pays the Union's veteran and crack armies to stay (they take leave and can't attack this season),
// 'veterans:home' lets their three-year men go (see RULES.veterans).
import { RULES } from '../engine/rules.js';

export const EVENTS = [
  { turn: 0, title: 'Fort Sumter', date: 'April 12, 1861',
    text: 'Confederate guns fire on Fort Sumter in Charleston harbor. Lincoln calls for 75,000 volunteers, and Virginia, Arkansas, North Carolina and Tennessee leave the Union rather than send troops. Four slave states (Delaware, Maryland, Kentucky and Missouri) stay. The war is about whether the United States survives, and the Confederacy was founded to protect slavery.',
    effects: { will: { USA: 5, CSA: 5 } } },
  { turn: 0, title: '"Contraband of war"', date: 'May 1861', choice: 'USA',
    text: 'Three enslaved men escape to Fort Monroe in Virginia. Their owner demands them back under the Fugitive Slave Act. General Benjamin Butler has to decide.',
    options: [
      { label: 'Keep them as "contraband"', text: 'What really happened: they work for the army and stay free. Thousands more follow.', effects: { men: { USA: 3 }, recognition: -3, will: { CSA: -1 } } },
      { label: 'Send them back', text: 'Pleases slaveholding border states, but no one will flee to Union lines. (What-if)', effects: { will: { USA: 1 }, men: { CSA: 2 } } },
    ] },
  { turn: 1, title: 'The Anaconda Plan', date: 'Summer 1861',
    text: 'General Winfield Scott proposes squeezing the South like a snake: blockade every port and take the Mississippi River. Newspapers mock it, but it becomes the Union\'s long-run plan.',
    effects: { blockade: 5 } },
  { turn: 1, title: 'King Cotton', date: 'Summer 1861', choice: 'CSA',
    text: 'Southern leaders hold back cotton from Europe, betting that British mills will run short and Britain will step in to get it.',
    options: [
      { label: 'Keep the cotton home', text: 'What really happened. Britain finds cotton elsewhere, and the South loses the income.', effects: { money: { CSA: -15 }, recognition: 8 } },
      { label: 'Sell all you can now', text: 'Ship it before the blockade tightens. Money now, less pressure on Europe. (What-if)', effects: { money: { CSA: 35 }, recognition: -5 } },
    ] },
  { turn: 1, title: 'Frémont frees Missouri\'s slaves', date: 'August 30, 1861', choice: 'USA',
    text: 'General John C. Frémont declares the slaves of Missouri rebels free, without asking Washington. Kentucky, still neutral, is furious. Lincoln: "to lose Kentucky is nearly the same as to lose the whole game."',
    options: [
      { label: 'Overrule Frémont', text: 'What really happened. Kentucky stays loyal; abolitionists are angry.', effects: { will: { USA: -1 } } },
      { label: 'Let the order stand', text: 'Antislavery Northerners cheer and Europe takes note, but Kentucky\'s young men flock south. (What-if)', effects: { will: { USA: 2 }, recognition: -8, men: { CSA: 12 } } },
    ] },
  { turn: 2, title: 'Polk invades Kentucky', date: 'September 1861',
    text: 'Confederate General Leonidas Polk seizes Columbus, Kentucky, breaking its neutrality. Kentucky\'s legislature asks the Union for help. Kentucky is now open to both armies.',
    effects: { will: { USA: 1 } } },
  { turn: 2, title: 'The Trent Affair', date: 'November 8, 1861', choice: 'USA',
    text: 'A U.S. warship stops the British mail ship Trent and seizes two Confederate envoys, James Mason and John Slidell. Northern crowds cheer. Britain sends troops to Canada and demands an apology.',
    options: [
      { label: 'Release Mason and Slidell', text: 'Lincoln: "One war at a time." What really happened.', effects: { will: { USA: -2 }, recognition: -5 } },
      { label: 'Keep them prisoner', text: 'Popular at home, but Britain moves toward war. (What-if)', effects: { will: { USA: 4 }, recognition: 25 } },
    ] },
  { turn: 3, title: 'Greenbacks', date: 'February 25, 1862',
    text: 'The Legal Tender Act lets the Union print paper money, the "greenback," to pay for the war.',
    effects: { money: { USA: 40 } } },
  { turn: 4, title: 'Ironclads at Hampton Roads', date: 'March 9, 1862',
    text: 'USS Monitor fights CSS Virginia to a draw: the first battle between ironclad ships. Every wooden navy is suddenly out of date, and the Union can build ironclads faster.',
    effects: { blockade: 5 } },
  { turn: 4, title: 'Homestead Act', date: 'May 20, 1862',
    text: 'Free 160-acre farms in the West for settlers who work them for five years. With the South gone from Congress, bills it had blocked for years pass.',
    effects: { will: { USA: 2 }, men: { USA: 5 } } },
  { turn: 6, title: 'Midterm elections', date: 'November 1862',
    text: 'Northern voters judge the war so far. Lincoln\'s party lost seats in 1862 as casualty lists grew.',
    when: s => s.sides.USA.will < 55,
    effects: { will: { USA: -4 } } },
  { turn: 7, title: 'Bread and inflation', date: 'Winter 1862–63',
    text: 'Confederate paper money has lost most of its value. Prices in Richmond are many times what they were in 1861.',
    effects: { money: { CSA: -10 }, will: { CSA: -2 } } },
  { turn: 8, title: 'The Impressment Act', date: 'March 26, 1863', choice: 'CSA',
    text: 'Confederate armies are hungry. Congress lets army agents take food, horses and slaves from farms at prices the government sets.',
    options: [
      { label: 'Seize what the army needs', text: 'What really happened. The army eats; farmers hide their crops and hate the agents.', effects: { money: { CSA: 20 }, will: { CSA: -3 } } },
      { label: 'Pay fair prices', text: 'Keeps farmers loyal, but the treasury can\'t afford it. (What-if)', effects: { money: { CSA: -15 }, will: { CSA: 1 } } },
    ] },
  { turn: 8, title: 'Richmond Bread Riot', date: 'April 2, 1863',
    text: 'Hundreds of women break into shops in the Confederate capital, demanding bread. Jefferson Davis throws coins at the crowd to calm it.',
    effects: { will: { CSA: -3 } } },
  { turn: 9, title: 'New York Draft Riots', date: 'July 13–16, 1863',
    text: 'Mobs in New York City attack the draft office and murder Black New Yorkers. Troops just back from Gettysburg restore order.',
    when: s => s.flags.draft,
    effects: { will: { USA: -2 } } },
  { turn: 9, title: 'Prisoner exchanges break down', date: 'Summer 1863', choice: 'USA',
    when: s => s.flags.emancipation,
    text: 'The Confederacy says captured Black Union soldiers will be enslaved or killed, not exchanged. Lincoln must decide whether to keep trading prisoners.',
    options: [
      { label: 'No exchanges unless all are treated equally', text: 'What really happened. The South loses the men it needed back; prison camps fill on both sides.', effects: { men: { CSA: -10 }, will: { USA: -2 } } },
      { label: 'Keep exchanging white soldiers', text: 'Families of prisoners are relieved, but Black soldiers are abandoned and their recruiting suffers. (What-if)', effects: { men: { CSA: 8, USA: -8 }, will: { USA: 1 } } },
    ] },
  { turn: 10, title: 'The Gettysburg Address', date: 'November 19, 1863',
    text: 'Lincoln speaks for two minutes at the new cemetery: "that this nation, under God, shall have a new birth of freedom."',
    effects: { will: { USA: 3 } } },
  { turn: 12, title: 'Grant made general-in-chief', date: 'March 1864',
    text: 'Congress revives the rank of lieutenant general for Ulysses S. Grant. He plans for every Union army to attack at once.',
    when: s => s.gens.grant.status !== 'dead',
    effects: { will: { USA: 2 } } },
  { turn: 12, title: 'Fort Pillow', date: 'April 12, 1864',
    text: 'Confederate troops under Nathan Bedford Forrest overrun Fort Pillow, Tennessee, and kill Black Union soldiers trying to surrender. "Remember Fort Pillow" becomes a rallying cry in the North.',
    effects: { will: { USA: 2 }, recognition: -5 } },
  { turn: 13, title: 'Peace talks at Niagara Falls', date: 'July 1864', choice: 'USA',
    when: s => s.flags.emancipation,
    text: 'Confederate agents in Canada say they could talk peace. Lincoln answers he will hear any offer that includes "the restoration of peace, the integrity of the whole Union, and the abandonment of slavery."',
    options: [
      { label: 'Union and the end of slavery', text: 'What really happened. Democrats call Lincoln the obstacle to peace.', effects: { will: { USA: -3 } } },
      { label: 'Union only; leave slavery to the courts', text: 'Wins back tired voters, but Black soldiers and abolitionists feel betrayed. (What-if)', effects: { will: { USA: 4 }, men: { USA: -10 } } },
    ] },
  { turn: 15, title: 'Hampton Roads Peace Conference', date: 'February 3, 1865', choice: 'CSA',
    text: 'Lincoln meets Confederate Vice President Alexander Stephens on a steamboat. Lincoln\'s terms: reunion and the end of slavery. No armistice first.',
    options: [
      { label: 'Fight on for independence', text: 'What really happened. Davis tells Southerners the North demands total surrender.', effects: { will: { CSA: 3 } } },
      { label: 'Go home and argue for terms', text: 'Hope of a soft peace saps the will to keep fighting. (What-if)', effects: { will: { CSA: -8, USA: 3 } } },
    ] },
  { turn: 15, title: 'The Thirteenth Amendment', date: 'January 31, 1865',
    text: 'The House passes the amendment ending slavery everywhere in the United States.',
    when: s => s.flags.emancipation,
    effects: { will: { USA: 3, CSA: -3 } } },
  { turn: 16, title: 'Black Confederate soldiers?', date: 'March 13, 1865',
    text: 'Desperate for men, the Confederate Congress votes to enlist enslaved men as soldiers, without promising them freedom. Almost none ever serve.',
    effects: { men: { CSA: 3 }, will: { CSA: -2 } } },

  // ---------- Big decisions (added in 0.6.0) ----------
  { turn: 4, title: 'A Confederate draft?', date: 'April 16, 1862', choice: 'CSA', when: s => !s.flags.conscription,
    text: 'The one-year enlistments of 1861 are running out just as Union armies push into Tennessee and toward Richmond. President Davis asks Congress for the first national draft in American history: every white man from 18 to 35 must serve.',
    options: [
      { label: 'Pass the Conscription Act', text: 'What really happened. A big boost in recruits now and every season, but "a rich man\'s war and a poor man\'s fight" angers many.', act: 'enact:conscription' },
      { label: 'Rely on volunteers', text: 'Keeps the people happier, but your army stays small. You can still pass it later on the Government tab. (What-if)', effects: { will: { CSA: 1 } } },
    ] },
  { turn: 6, title: 'After Antietam: free the slaves?', date: 'September 22, 1862', choice: 'USA',
    when: s => !s.flags.emancipation && s.lastWin.USA >= s.turn - 1,
    text: 'Lincoln has kept a draft proclamation in his desk all summer, waiting for a victory so it would not look like desperation. Now the Union has one. Freeing the slaves in rebel states would change the war, but border states and many Democrats are against it.',
    options: [
      { label: 'Issue the Emancipation Proclamation', text: 'What really happened. Black men can enlist, Europe can no longer side with the South, and the war becomes a war against slavery. Some Northern voters are angry.', act: 'enact:emancipation' },
      { label: 'Wait', text: 'Avoids a fight at home before the elections. You can still issue it later on the Government tab after a victory. (What-if)', effects: { will: { USA: 1 } } },
    ] },
  { turn: 6, title: 'Fire McClellan?', date: 'November 5, 1862', choice: 'USA', when: s => s.gens.mcclellan && s.gens.mcclellan.status === 'army',
    text: 'George McClellan built a superb army but will not use it. After Antietam he let Lee escape and sat still for six weeks. Lincoln: "He has got the slows." McClellan is also a Democrat who openly opposes emancipation.',
    options: [
      { label: 'Fire him', text: 'What really happened. Ambrose Burnside takes his army if he is free, and you lose McClellan\'s gift for resting and rebuilding an army. He will run against Lincoln in 1864.', act: 'fire:mcclellan:burnside' },
      { label: 'Keep him', text: 'His army stays organized and rested, but he rarely attacks. (What-if)', effects: {} },
    ] },
  { turn: 8, title: 'A Union draft?', date: 'March 3, 1863', choice: 'USA', when: s => !s.flags.draft,
    text: 'Volunteering has dried up after two years of slaughter. Congress can pass the Enrollment Act: every man from 20 to 45 can be drafted, but a man can pay $300 or hire a substitute to stay home.',
    options: [
      { label: 'Pass the Enrollment Act', text: 'What really happened. Recruits now and every season, but the $300 rule enrages working men, and riots may follow.', act: 'enact:draft' },
      { label: 'Keep asking for volunteers', text: 'Avoids trouble in the cities, but your recruit pool shrinks. You can still pass it later on the Government tab. (What-if)', effects: { will: { USA: 1 } } },
    ] },
  { turn: 9, title: 'Invade the North?', date: 'June 1863', choice: 'CSA', when: s => s.gens.lee && s.gens.lee.status === 'army',
    text: 'After beating Hooker at Chancellorsville, Lee wants to carry the war into Pennsylvania: feed his army on Northern farms, scare Northern voters and maybe win a battle that brings peace. But Grant has Vicksburg under siege, and Secretary of War Seddon wants troops sent west instead.',
    options: [
      { label: 'Invade Pennsylvania', text: 'What really happened: the road to Gettysburg. Lee\'s army gets an extra move this season, and his foragers bring back food and horses.', act: 'march:lee', effects: { money: { CSA: 10 }, recognition: 4 } },
      { label: 'Send troops west to save Vicksburg', text: '10,000 of Lee\'s men go to Vicksburg (or your army there). Lee stays on the defensive in Virginia. (What-if)', act: 'reinforce:lee:VIC:10' },
    ] },
  { turn: 11, title: 'Lincoln\'s Ten Percent Plan', date: 'December 8, 1863', choice: 'USA',
    text: 'Lincoln offers a way back: pardon for most Confederates who swear loyalty, and a state can rejoin the Union once 10% of its 1860 voters take the oath and accept the end of slavery. Radical Republicans call it far too soft.',
    options: [
      { label: 'Offer the Ten Percent Plan', text: 'What really happened. Some tired Southerners take the offer.', effects: { will: { CSA: -3 } } },
      { label: 'Demand harsh terms', text: 'Radicals cheer, but Southerners decide they have nothing to lose by fighting on. (What-if)', effects: { will: { USA: 2, CSA: 3 } } },
    ] },
  { turn: 11, title: 'Cleburne\'s proposal', date: 'January 2, 1864', choice: 'CSA',
    text: 'General Patrick Cleburne, one of the South\'s best division commanders, tells the generals of the Army of Tennessee that the South is running out of men. He proposes arming enslaved men and freeing those who fight. Many officers are horrified, since slavery is what the Confederacy was founded to protect.',
    options: [
      { label: 'Suppress it', text: 'What really happened. Davis orders the proposal kept secret, and Cleburne is never promoted again.', effects: {} },
      { label: 'Arm enslaved men', text: 'Thousands of new soldiers, but it splits the South over the reason it went to war. (What-if)', effects: { men: { CSA: 15 }, will: { CSA: -5 }, recognition: 5 } },
    ] },
  { turn: 11, title: 'Will the veterans stay?', date: 'Winter 1863–64', choice: 'USA',
    when: s => s.armies.some(a => a.side === 'USA' && a.xp >= RULES.xp.veteran),
    text: 'Many Union volunteers signed up for three years in 1861, and most of those terms run out in spring and summer 1864, just as the next campaign begins. The War Department is asking them to sign again as "Veteran Volunteers". This touches every veteran and crack Union army.',
    options: [
      { label: 'Offer a bounty and leave home', text: `What really happened: a federal bounty of about $400, paid in instalments, and at least 30 days at home. More than half signed again. Each veteran or crack army costs $${RULES.veterans.pay}M per 1,000 men and can't attack this winter. If money runs short, whole armies are paid, most experienced first, and the rest go home.`, act: 'veterans:bounty' },
      { label: 'Let them go home', text: `Each veteran or crack army loses ${Math.round(RULES.veterans.leave * 100)}% of its men and drops one rank. It costs no money, and the armies can still attack. (What-if)`, act: 'veterans:home' },
    ] },
  { turn: 13, title: 'Replace Johnston with Hood?', date: 'July 17, 1864', choice: 'CSA',
    when: s => s.gens.jejohnston && s.gens.jejohnston.status === 'army' && s.gens.hood && s.gens.hood.status === 'pool',
    text: 'Joseph E. Johnston has kept falling back, past Resaca and Kennesaw Mountain, almost to Atlanta. He has saved his army but given up north Georgia. Davis, who distrusts him, can hand the army to John Bell Hood, a fighter who has lost a leg and been badly wounded in the arm.',
    options: [
      { label: 'Give the army to Hood', text: 'What really happened. Hood attacks at once. Brave, but costly.', act: 'replace:jejohnston:hood' },
      { label: 'Keep Johnston', text: 'Johnston keeps digging in, but people wonder whether he will ever fight. (What-if)', effects: { will: { CSA: -1 } } },
    ] },
];

// ---------- Advisors and later consequences (added in 0.7.0) ----------
// advisors: two voices from the real debate, each arguing for one option (backs: the option's index).
// Their words are the game's summary of each side of the argument, not quotations.
// later[i]: what option i causes in a later season (turn: 0 = spring 1861). It shows in that season's report.
const MORE = {
  '"Contraband of war"': {
    advisors: [
      { who: 'General Benjamin Butler', backs: 0, says: 'Virginia says it has left the Union, so its laws don\'t bind me. Slaves who dig rebel forts are enemy property, and I may keep what helps the enemy.' },
      { who: 'A Kentucky congressman', backs: 1, says: 'Kentucky and Maryland are holding on by a thread. Start freeing slaves and our slaveholders will go south with their sons.' }],
    later: [
      { turn: 4, title: 'Contrabands at work', text: 'Thousands of people who escaped slavery now work for Union armies as teamsters, cooks and builders, freeing soldiers to fight.', effects: { men: { USA: 3 } } },
      { turn: 6, title: 'No one comes to the Union lines', text: 'Word has spread that the Union army sends escaped slaves back. Enslaved people keep working Confederate farms and forts.', effects: { men: { CSA: 4 } } }],
  },
  'King Cotton': {
    advisors: [
      { who: 'A cotton planter in the Confederate Congress', backs: 0, says: 'Cotton is king. Without it, British mills stop and their workers starve. Britain will have to break the blockade for us.' },
      { who: 'A Richmond banker', backs: 1, says: 'Ship every bale while the ports are still open. Cotton sold in Liverpool buys rifles and builds our credit in Europe.' }],
    later: [
      { turn: 5, title: 'The cotton famine', text: 'British mills run short and workers in Lancashire lose their jobs, but Britain buys cotton from India and Egypt instead of going to war.', effects: { recognition: -4 } },
      null],
  },
  'Frémont frees Missouri\'s slaves': {
    advisors: [
      { who: 'Joshua Speed, Lincoln\'s old friend from Kentucky', backs: 0, says: 'Kentucky\'s Unionists are furious. Let this order stand and a whole company of volunteers will throw down their arms.' },
      { who: 'Jessie Benton Frémont, the general\'s wife', backs: 1, says: 'My husband struck at the root of the rebellion. The country is ready for it, and Europe will cheer.' }],
    later: [null,
      { turn: 4, title: 'Kentucky turns cold', text: 'Kentucky\'s legislature refuses to raise more regiments for a war against slavery.', effects: { will: { USA: -3 } } }],
  },
  'The Trent Affair': {
    advisors: [
      { who: 'Secretary of State William Seward', backs: 0, says: 'Captain Wilkes broke the very rule we fought Britain over in 1812. Give the envoys back and call it a victory for our principles.' },
      { who: 'Navy Secretary Gideon Welles', backs: 1, says: 'Captain Wilkes did a brave thing and the whole North is cheering. Giving in to Britain now would look weak.' }],
    later: [null,
      { turn: 4, title: 'The Royal Navy sails', text: 'British warships gather off the American coast. The Union navy pulls ships off the blockade to watch them. (What-if)', effects: { blockade: -10, recognition: 10 } }],
  },
  'A Confederate draft?': {
    advisors: [
      { who: 'General Robert E. Lee', backs: 0, says: 'Our one-year men are going home just as the enemy comes on. Only a law that keeps every man in the ranks will save Richmond.' },
      { who: 'Georgia Governor Joseph Brown', backs: 1, says: 'We left the Union to escape a government that tells free men what to do. A Richmond draft is that same tyranny.' }],
    later: [null,
      { turn: 5, title: 'The ranks melt away', text: 'Thousands of one-year volunteers go home when their time is up. Few new men take their place.', effects: { men: { CSA: -12 } } }],
  },
  'After Antietam: free the slaves?': {
    advisors: [
      { who: 'Treasury Secretary Salmon Chase', backs: 0, says: 'Slavery feeds and supplies the rebel armies. Strike it now and you strike the rebellion itself.' },
      { who: 'Postmaster General Montgomery Blair', backs: 1, says: 'The elections are weeks away. This will hand the House to the Democrats and frighten the border states.' }],
    later: [null,
      { turn: 7, title: 'Abolitionists lose patience', text: 'Antislavery Republicans and newspapers attack Lincoln for doing nothing about slavery.', effects: { will: { USA: -2 } } }],
  },
  'Fire McClellan?': {
    advisors: [
      { who: 'Secretary of War Edwin Stanton', backs: 0, says: 'He has the finest army on earth and will not use it. Every week he waits, Lee grows stronger.' },
      { who: 'A colonel in the Army of the Potomac', backs: 1, says: 'The men love Little Mac. He built this army and he cares for it. Take him away and their spirit goes with him.' }],
    later: [
      { turn: 14, title: 'McClellan runs for president', text: 'The general you fired is the Democratic candidate against Lincoln, and war-weary Democrats rally around him.', effects: { will: { USA: -1 } } },
      { turn: 8, title: 'Still waiting on McClellan', text: 'Months go by with the Army of the Potomac in camp. Congress and the newspapers lose patience with the war.', effects: { will: { USA: -3 } } }],
  },
  'The Impressment Act': {
    advisors: [
      { who: 'Secretary of War James Seddon', backs: 0, says: 'The army cannot fight on empty stomachs. If farmers won\'t sell at fair prices, we must take what we need.' },
      { who: 'Vice President Alexander Stephens', backs: 1, says: 'Government agents seizing a man\'s crops is exactly the despotism we seceded to escape.' }],
  },
  'A Union draft?': {
    advisors: [
      { who: 'Secretary of War Edwin Stanton', backs: 0, says: 'Volunteering has stopped. Without a draft our armies will shrink just as the decisive battles come.' },
      { who: 'New York Governor Horatio Seymour', backs: 1, says: 'Working men will not be forced to die while rich men buy their way out for $300. The cities will explode.' }],
    later: [null,
      { turn: 11, title: 'Thin ranks', text: 'Too few volunteers come forward to replace the losses of 1863.', effects: { men: { USA: -15 } } }],
  },
  'Prisoner exchanges break down': {
    advisors: [
      { who: 'Secretary of War Edwin Stanton', backs: 0, says: 'A Black soldier wears the same uniform as a white one. If they won\'t exchange him, they get no one back.' },
      { who: 'Families of Union prisoners', backs: 1, says: 'Our sons are starving in Southern prisons. Bring them home, whatever the terms.' }],
  },
  'Invade the North?': {
    advisors: [
      { who: 'General Robert E. Lee', backs: 0, says: 'Virginia is stripped bare. In Pennsylvania my army can live off rich farms, and one victory on Northern soil could break the North\'s will.' },
      { who: 'Secretary of War James Seddon', backs: 1, says: 'Vicksburg is the key to the West. Send a division from Virginia to Mississippi and keep the rest of the army on the defensive.' }],
  },
  'Lincoln\'s Ten Percent Plan': {
    advisors: [
      { who: 'Secretary of State William Seward', backs: 0, says: 'Make it easy to come back. Every Southerner who swears loyalty is one less rifle aimed at us.' },
      { who: 'Senator Benjamin Wade, a Radical Republican', backs: 1, says: 'Ten percent is far too few. The rebels must not walk back into power as if nothing happened.' }],
    later: [null,
      { turn: 15, title: 'Fight to the bitter end', text: 'Southerners believe defeat means losing everything, so they keep fighting longer than they otherwise would. (What-if)', effects: { will: { CSA: 3 } } }],
  },
  'Cleburne\'s proposal': {
    advisors: [
      { who: 'General W. H. T. Walker', backs: 0, says: 'This is treason to everything we fight for. I will send it straight to the President.' },
      { who: 'General Patrick Cleburne', backs: 1, says: 'We are losing for lack of men. Better to give up slavery ourselves than to have it taken from us along with our independence.' }],
    later: [null,
      { turn: 13, title: 'Slaveholders resist', text: 'Planters refuse to give up their slaves to the army, and the new regiments are slow to form. (What-if)', effects: { will: { CSA: -2 } } }],
  },
  'Peace talks at Niagara Falls': {
    advisors: [
      { who: 'Frederick Douglass', backs: 0, says: 'Black soldiers are fighting for freedom. To make peace and leave slavery standing would be a betrayal of them.' },
      { who: 'Henry Raymond, chairman of the Republican Party', backs: 1, says: 'The tide is running against us. Offer peace on reunion alone, or the voters will throw us out in November.' }],
  },
  'Will the veterans stay?': {
    advisors: [
      { who: 'A War Department officer', backs: 0, says: 'These men know how to march and fight. Raw recruits cannot replace them by spring. Pay the bounty, send them home for a while, and keep the old regiments.' },
      { who: 'A three-year man of 1861', backs: 1, says: 'I signed for three years and I have done my share. Let the men who stayed at home take a turn.' }],
  },
  'Replace Johnston with Hood?': {
    advisors: [
      { who: 'General Braxton Bragg, the President\'s military adviser', backs: 0, says: 'Johnston has no plan but to retreat. He will give up Atlanta without a fight.' },
      { who: 'A soldier in the Army of Tennessee', backs: 1, says: 'Old Joe keeps us alive and fed. We trust him, and we have never been beaten badly under him.' }],
    later: [
      { turn: 14, title: 'Hood\'s attacks bleed the army', text: 'Hood attacks Sherman again and again around Atlanta and loses thousands of men he cannot replace.', effects: { will: { CSA: -2 }, men: { CSA: -8 } } },
      { turn: 14, title: 'Davis and Johnston feud', text: 'The President and his general blame each other, and Southerners lose faith in both.', effects: { will: { CSA: -1 } } }],
  },
  'Hampton Roads Peace Conference': {
    advisors: [
      { who: 'Secretary of State Judah Benjamin', backs: 0, says: 'Lincoln offers us nothing but surrender. Let us rouse the people to fight on.' },
      { who: 'Vice President Alexander Stephens', backs: 1, says: 'Our armies are melting away. Better terms now than none at all later.' }],
  },
};
for (const e of EVENTS) {
  const m = MORE[e.title];
  if (!m) continue;
  e.advisors = m.advisors;
  (m.later || []).forEach((l, i) => {
    if (!l || !e.options[i]) return;
    // A consequence of a choice that didn't happen is invented too.
    e.options[i].later = i > 0 && !l.text.includes('What-if') ? { ...l, text: `${l.text} (What-if)` } : l;
  });
}
