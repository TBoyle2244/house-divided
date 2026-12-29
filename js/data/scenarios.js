// Where you can start the war. 1861 uses the starting setup in generals.js and rules.js.
// Later starts put the map, the armies and the generals close to where they really stood that spring.
// Army sizes (thousands) are scaled to the game, not real head counts. Union armies are scaled down more.
// Money, recruits, will, blockade and recognition are the game's judgment of how things stood.
// retired: generals who had really been removed from field command by then (they can't be picked).
// Generals who had really died by then are left out on their own (see fate and gone in generals.js).

export const SCENARIOS = {
  1861: {
    turn: 0, title: 'April 1861: Fort Sumter',
    blurb: 'The whole war. Both sides start small and green.',
  },
  1862: {
    turn: 4, title: 'Spring 1862: The West breaks open',
    blurb: 'Grant has taken Forts Henry and Donelson and Nashville has fallen. McClellan\'s huge army is ready to move on Richmond. Lee is not yet in command.',
    union: ['MO', 'KY', 'NSH'],
    flags: { gunboats: true },
    sides: { USA: { money: 40, manpower: 60, will: 52 }, CSA: { money: 30, manpower: 45, will: 79 } },
    blockade: 30, recognition: 30,
    retired: [],
    armies: [
      { name: 'Army of the Potomac', side: 'USA', region: 'WAS', men: 55, gen: 'mcclellan' },
      { name: 'Department of the Shenandoah', side: 'USA', region: 'MD', men: 12, gen: 'banks' },
      { name: 'Mountain Department', side: 'USA', region: 'WVA', men: 8, gen: 'fremont' },
      { name: 'Army of the Tennessee', side: 'USA', region: 'NSH', men: 24, gen: 'grant' },
      { name: 'Army of the Ohio', side: 'USA', region: 'NSH', men: 20, gen: 'buell' },
      { name: 'Army of the Mississippi', side: 'USA', region: 'CAI', men: 12, gen: 'pope' },
      { name: 'Army of the Southwest', side: 'USA', region: 'MO', men: 8, gen: 'curtis' },
      { name: 'Army of the Potomac (Confederate)', side: 'CSA', region: 'FRE', men: 34, gen: 'jejohnston' },
      { name: 'Valley Army', side: 'CSA', region: 'SHN', men: 8, gen: 'jackson' },
      { name: 'Army of the Peninsula', side: 'CSA', region: 'RIC', men: 10, gen: 'magruder' },
      { name: 'Army of Mississippi', side: 'CSA', region: 'COR', men: 30, gen: 'asjohnston' },
      { name: 'Army of the West', side: 'CSA', region: 'ARK', men: 11, gen: 'vandorn' },
      { name: 'First Corps (Polk)', side: 'CSA', region: 'MEM', men: 8, gen: 'polk' },
      { name: 'Department of New Orleans', side: 'CSA', region: 'NOL', men: 5, gen: null },
    ],
  },
  1863: {
    turn: 8, title: 'Spring 1863: Vicksburg and Gettysburg',
    blurb: 'New Orleans, Memphis and Corinth are in Union hands. Grant is closing on Vicksburg. Lee has just beaten the Union at Fredericksburg, and emancipation is now Union policy.',
    union: ['MO', 'KY', 'NSH', 'MEM', 'COR', 'NOL', 'NVA'],
    flags: { gunboats: true, conscription: true, emancipation: 7 },
    sides: { USA: { money: 40, manpower: 90, will: 52 }, CSA: { money: 35, manpower: 60, will: 63 } },
    blockade: 50, recognition: 25,
    retired: ['mcclellan', 'mcdowell', 'pope', 'buell', 'halleck', 'fremont', 'magruder'],
    armies: [
      { name: 'Army of the Potomac', side: 'USA', region: 'NVA', men: 60, gen: 'hooker' },
      { name: 'Army of the Tennessee', side: 'USA', region: 'COR', men: 34, gen: 'grant' },
      { name: 'Army of the Cumberland', side: 'USA', region: 'NSH', men: 30, gen: 'rosecrans' },
      { name: 'Army of the Ohio', side: 'USA', region: 'KY', men: 12, gen: 'burnside' },
      { name: 'Army of the Gulf', side: 'USA', region: 'NOL', men: 14, gen: 'banks' },
      { name: 'Seventh Corps', side: 'USA', region: 'PEN', men: 6, gen: null },
      { name: 'Army of Northern Virginia', side: 'CSA', region: 'FRE', men: 32, gen: 'lee' },
      { name: 'Second Corps (Jackson)', side: 'CSA', region: 'FRE', men: 14, gen: 'jackson' },
      { name: 'First Corps (Longstreet)', side: 'CSA', region: 'RIC', men: 10, gen: 'longstreet' },
      { name: 'Army of Tennessee', side: 'CSA', region: 'CHA', men: 28, gen: 'bragg' },
      { name: 'Army of Mississippi', side: 'CSA', region: 'VIC', men: 22, gen: 'pemberton' },
      { name: 'Trans-Mississippi Army', side: 'CSA', region: 'ARK', men: 8, gen: 'kirbysmith' },
      { name: 'Department of South Carolina', side: 'CSA', region: 'CHS', men: 8, gen: 'beauregard' },
    ],
  },
  1864: {
    turn: 12, title: 'Spring 1864: Grant against Lee',
    blurb: 'Vicksburg and Chattanooga have fallen. Grant now commands every Union army and comes for Lee, while Sherman aims at Atlanta. Lincoln must win re-election in the fall.',
    union: ['MO', 'KY', 'NSH', 'MEM', 'COR', 'NOL', 'NVA', 'VIC', 'CHA', 'ETN', 'ARK'],
    flags: { gunboats: true, conscription: true, emancipation: 7, draft: true },
    sides: { USA: { money: 45, manpower: 110, will: 46 }, CSA: { money: 41, manpower: 45, will: 42 } },
    blockade: 65, recognition: 5,
    retired: ['mcclellan', 'mcdowell', 'pope', 'buell', 'halleck', 'fremont', 'magruder', 'rosecrans', 'pemberton', 'bragg'],
    armies: [
      { name: 'Army of the Potomac', side: 'USA', region: 'NVA', men: 62, gen: 'grant', second: 'meade' },
      { name: 'Army of the James', side: 'USA', region: 'PEN', men: 18, gen: 'butler' },
      { name: 'Army of West Virginia', side: 'USA', region: 'WVA', men: 8, gen: null },
      { name: 'Armies of Tennessee & Ohio', side: 'USA', region: 'CHA', men: 28, gen: 'sherman', second: 'mcpherson' },
      { name: 'Army of the Cumberland', side: 'USA', region: 'CHA', men: 40, gen: 'thomas' },
      { name: 'Army of the Gulf', side: 'USA', region: 'NOL', men: 12, gen: 'banks' },
      { name: 'Army of Northern Virginia', side: 'CSA', region: 'FRE', men: 36, gen: 'lee', second: 'stuart' },
      { name: 'First Corps (Longstreet)', side: 'CSA', region: 'FRE', men: 10, gen: 'longstreet' },
      { name: 'Department of Western Virginia', side: 'CSA', region: 'SHN', men: 5, gen: 'breckinridge' },
      { name: 'Army of Tennessee', side: 'CSA', region: 'ATL', men: 38, gen: 'jejohnston' },
      { name: 'Department of North Carolina', side: 'CSA', region: 'CAR', men: 10, gen: 'beauregard' },
      { name: 'Army of Mississippi', side: 'CSA', region: 'MOB', men: 12, gen: 'polk' },
    ],
  },
};

// When the Union really took each key objective (turn: 0 = spring 1861, 4 seasons a year).
export const REAL_CAPTURES = {
  NSH: { turn: 3, date: 'February 25, 1862' },
  NOL: { turn: 4, date: 'April 29, 1862' },
  VIC: { turn: 9, date: 'July 4, 1863' },
  CHA: { turn: 10, date: 'September 9, 1863' },
  ATL: { turn: 14, date: 'September 2, 1864' },
  CHS: { turn: 15, date: 'February 18, 1865' },
  RIC: { turn: 16, date: 'April 3, 1865' },
};

// Missions: short games of two or three seasons with one goal, built on a later start.
// check(state): true once the goal is met. The mission ends then, or fails at the end of season end.
export const MISSIONS = {
  vicksburg: {
    title: 'Vicksburg, 1863', side: 'USA', start: 1863, end: 9,
    goal: 'Take Vicksburg by the end of summer 1863.',
    fail: 'The Mississippi stays closed. (Grant really took it on July 4, 1863.)',
    blurb: 'You are Grant. Vicksburg sits on high bluffs over the Mississippi, the last big Confederate fortress on the river. Two seasons.',
    setup: s => { const p = s.armies.find(a => a.region === 'VIC' && a.side === 'CSA'); if (p) p.men += 10; },
    check: s => s.owner.VIC === 'USA',
  },
  gettysburg: {
    title: 'Gettysburg, 1863', side: 'CSA', start: 1863, end: 9,
    goal: 'Beat a Union army on Northern soil, or hold Pennsylvania at the end of summer 1863, and keep Richmond.',
    fail: 'The invasion of the North comes to nothing. (Lee really lost at Gettysburg on July 3, 1863.)',
    blurb: 'You are Lee. Your army has already slipped into the Shenandoah Valley, heading north. Beat a Union army on Northern soil (a garrison doesn\'t count), or take Pennsylvania and still hold it when summer ends. Two seasons.',
    setup: s => { const lee = s.armies.find(a => a.gen === 'lee'); if (lee) lee.region = 'SHN'; },
    check: s => s.owner.RIC === 'CSA' && (s.flags.northWin >= 8 || (s.turn >= 9 && s.owner.PHL === 'CSA')),
  },
  atlanta: {
    title: 'Atlanta, 1864', side: 'USA', start: 1864, end: 14,
    goal: 'Take Atlanta by the end of fall 1864, before the election.',
    fail: 'Without Atlanta, Lincoln goes into the election with nothing to show. (Sherman really took it on September 2, 1864.)',
    blurb: 'You are Sherman at Chattanooga. Atlanta is the South\'s rail hub and workshop, and Lincoln needs a victory before November. Three seasons.',
    check: s => s.owner.ATL === 'USA',
  },
  holdline: {
    title: 'Hold the line, 1864', side: 'CSA', start: 1864, end: 14,
    goal: 'Hold both Richmond and Atlanta through fall 1864.',
    fail: 'A city the South had to keep has fallen. (In history Atlanta fell on September 2, 1864, so this is a chance to beat history.)',
    blurb: 'You are Davis. Grant comes for Richmond and Sherman for Atlanta. Hold both until the November election. Three seasons.',
    check: s => s.turn >= 14 && s.owner.RIC === 'CSA' && s.owner.ATL === 'CSA',
  },
};
