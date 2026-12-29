// Real generals. Attack and defense ratings (1 to 5) are the game's judgment, not history's verdict.
// from: the first season they can lead an army (0 = spring 1861; see seasonName in engine/state.js).
// fate: a real death in battle. If the general fights a battle in that season, the same thing happens in the game.
// gone: a real death away from battle (illness, murder). It happens at the start of that season whatever he is doing.

export const GENERALS = {
  // Union
  mcdowell: { name: 'Irvin McDowell', side: 'USA', atk: 2, def: 2, from: 0 },
  mcclellan: { name: 'George B. McClellan', side: 'USA', atk: 1, def: 4, from: 0, trait: 'organizer', note: 'Superb at drilling an army, slow to use it. Armies he leads rest back to full spirit faster.' , slow: true },
  fremont: { name: 'John C. Frémont', side: 'USA', atk: 1, def: 2, from: 0, trait: 'political', note: 'The 1856 Republican candidate for president. Radicals in Congress want him in command.' },
  grant: { name: 'Ulysses S. Grant', side: 'USA', atk: 5, def: 4, from: 2, note: 'Took Forts Henry and Donelson, Vicksburg and finally Richmond.' },
  lyon: { name: 'Nathaniel Lyon', side: 'USA', atk: 3, def: 2, from: 0, fate: { turn: 1, text: "Nathaniel Lyon was killed leading a charge at Wilson's Creek, August 1861: the first Union general to die in the war." } },
  sherman: { name: 'William T. Sherman', side: 'USA', atk: 4, def: 3, from: 2, trait: 'raider', note: 'Took Atlanta and marched to the sea. Captures by his army hurt the enemy\'s will twice as much.' },
  thomas: { name: 'George H. Thomas', side: 'USA', atk: 3, def: 5, from: 2, note: '"The Rock of Chickamauga." A Virginian who stayed with the Union.' },
  buell: { name: 'Don Carlos Buell', side: 'USA', atk: 2, def: 3, from: 2 , slow: true },
  halleck: { name: 'Henry W. Halleck', side: 'USA', atk: 1, def: 3, from: 2 , slow: true },
  burnside: { name: 'Ambrose Burnside', side: 'USA', atk: 1, def: 2, from: 3 },
  butler: { name: 'Benjamin Butler', side: 'USA', atk: 1, def: 1, from: 3, trait: 'political', note: 'A powerful Massachusetts Democrat. Lincoln needed war Democrats like him on his side.' },
  banks: { name: 'Nathaniel P. Banks', side: 'USA', atk: 1, def: 2, from: 3, trait: 'political', note: 'A former Speaker of the House and governor of Massachusetts.' },
  buford: { name: 'John Buford', side: 'USA', atk: 3, def: 3, from: 4, trait: 'cavalry', note: 'Cavalry commander who held the high ground at Gettysburg on the first day. His army sees one region farther.', gone: { turn: 11, text: 'John Buford died of illness, thought to be typhoid fever, on December 16, 1863.' } },
  pope: { name: 'John Pope', side: 'USA', atk: 2, def: 2, from: 4 },
  rosecrans: { name: 'William Rosecrans', side: 'USA', atk: 3, def: 3, from: 4 , slow: true },
  hooker: { name: 'Joseph Hooker', side: 'USA', atk: 2, def: 3, from: 6 },
  meade: { name: 'George G. Meade', side: 'USA', atk: 3, def: 4, from: 8, note: 'Took command three days before Gettysburg.' , slow: true },
  sheridan: { name: 'Philip Sheridan', side: 'USA', atk: 4, def: 3, from: 10, trait: 'raider', note: 'Burned the Shenandoah Valley in fall 1864. Captures by his army hurt the enemy\'s will twice as much.' },
  curtis: { name: 'Samuel R. Curtis', side: 'USA', atk: 3, def: 3, from: 3, note: 'A former Iowa congressman and engineer who won the Battle of Pea Ridge in March 1862.' },
  mcpherson: { name: 'James B. McPherson', side: 'USA', atk: 3, def: 3, from: 12, note: 'Sherman\'s friend. Took command of the Army of the Tennessee in March 1864.', fate: { turn: 13, text: 'James B. McPherson was killed at the Battle of Atlanta on July 22, 1864.' } },
  // Confederacy
  beauregard: { name: 'P. G. T. Beauregard', side: 'CSA', atk: 3, def: 3, from: 0 },
  jejohnston: { name: 'Joseph E. Johnston', side: 'CSA', atk: 2, def: 5, from: 0 , slow: true },
  magruder: { name: 'John B. Magruder', side: 'CSA', atk: 2, def: 3, from: 0 },
  polk: { name: 'Leonidas Polk', side: 'CSA', atk: 1, def: 2, from: 0, trait: 'political', note: 'An Episcopal bishop and Jefferson Davis\'s old West Point friend.', fate: { turn: 13, text: 'Leonidas Polk was killed by a Union cannon shot on Pine Mountain, Georgia, on June 14, 1864.' } },
  mcculloch: { name: 'Ben McCulloch', side: 'CSA', atk: 2, def: 2, from: 0, fate: { turn: 4, text: 'Ben McCulloch was shot dead by Union riflemen at Pea Ridge, March 1862.' } },
  price: { name: 'Sterling Price', side: 'CSA', atk: 2, def: 2, from: 0, trait: 'political', note: 'A former governor of Missouri, popular with Missourians.' },
  stuart: { name: 'J. E. B. Stuart', side: 'CSA', atk: 3, def: 2, from: 1, trait: 'cavalry', note: 'Lee\'s cavalry chief, famous for riding around the Union army. His army sees one region farther.', fate: { turn: 12, text: 'J. E. B. Stuart was mortally wounded at Yellow Tavern on May 11, 1864.' } },
  jackson: { name: 'Thomas "Stonewall" Jackson', side: 'CSA', atk: 5, def: 4, from: 1, trait: 'fast', note: 'His "foot cavalry" marched farther and faster than any army in the war. His army can attack twice a season.', fate: { turn: 8, text: 'Stonewall Jackson was shot by his own men by mistake at Chancellorsville and died of pneumonia on May 10, 1863.' } },
  asjohnston: { name: 'Albert Sidney Johnston', side: 'CSA', atk: 3, def: 3, from: 2, fate: { turn: 4, text: 'Albert Sidney Johnston bled to death at Shiloh on April 6, 1862: the highest-ranking officer killed on either side.' } },
  longstreet: { name: 'James Longstreet', side: 'CSA', atk: 3, def: 5, from: 2 },
  bragg: { name: 'Braxton Bragg', side: 'CSA', atk: 2, def: 3, from: 3 },
  vandorn: { name: 'Earl Van Dorn', side: 'CSA', atk: 2, def: 1, from: 3, gone: { turn: 8, text: 'Earl Van Dorn was shot dead at his headquarters in Tennessee on May 7, 1863, by a man who accused him of an affair with his wife.' } },
  pemberton: { name: 'John C. Pemberton', side: 'CSA', atk: 1, def: 3, from: 4 },
  kirbysmith: { name: 'Edmund Kirby Smith', side: 'CSA', atk: 2, def: 3, from: 4 },
  lee: { name: 'Robert E. Lee', side: 'CSA', atk: 5, def: 5, from: 5, note: 'Took command near Richmond on June 1, 1862, and held off much larger armies for almost three years.' },
  hood: { name: 'John Bell Hood', side: 'CSA', atk: 4, def: 1, from: 6 },
  early: { name: 'Jubal Early', side: 'CSA', atk: 3, def: 3, from: 6 },
  breckinridge: { name: 'John C. Breckinridge', side: 'CSA', atk: 3, def: 2, from: 12, note: 'Vice President of the United States from 1857 to 1861. He won at New Market in May 1864.' },
};

// The armies on the map when the war begins in April 1861 (men in thousands).
export const START_ARMIES = [
  { name: 'Army of Northeastern Virginia', side: 'USA', region: 'WAS', men: 35, gen: 'mcdowell' },
  { name: 'Department of the Ohio', side: 'USA', region: 'OHI', men: 20, gen: 'mcclellan' },
  { name: 'Western Department (Union)', side: 'USA', region: 'CAI', men: 14, gen: 'fremont' },
  { name: 'Army of the West', side: 'USA', region: 'MO', men: 8, gen: 'lyon' },
  { name: 'Army of the Potomac (Confederate)', side: 'CSA', region: 'NVA', men: 26, gen: 'beauregard' },
  { name: 'Army of the Shenandoah', side: 'CSA', region: 'SHN', men: 12, gen: 'jejohnston' },
  { name: 'Army of the Peninsula', side: 'CSA', region: 'RIC', men: 10, gen: 'magruder' },
  { name: 'Provisional Army of Tennessee', side: 'CSA', region: 'NSH', men: 18, gen: 'polk' },
  { name: 'Missouri State Guard', side: 'CSA', region: 'MEM', men: 10, gen: 'price' },
  { name: 'Army of the West (Confederate)', side: 'CSA', region: 'ARK', men: 10, gen: 'mcculloch' },
];

// Names for armies the player raises later, used in order.
export const NEW_ARMY_NAMES = {
  USA: ['Army of the Potomac', 'Army of the Tennessee', 'Army of the Cumberland', 'Army of Virginia', 'Army of the James', 'Army of the Shenandoah (Union)', 'Army of the Gulf', 'Army of the Mississippi'],
  CSA: ['Army of Northern Virginia', 'Army of Tennessee', 'Army of Mississippi', 'Army of the Valley', 'Army of East Tennessee', 'Army of Kentucky', 'Trans-Mississippi Army', 'Army of the Gulf (Confederate)'],
};
