// Every number the game plays by. The How to Play guide reads these, so change them here only.
export const RULES = {
  orders: 2,                 // government orders a season (raise an army, change a general, policies)
  unsupplied: { men: 0.1, morale: 10 }, // losses each season for an army cut off from home
  recruit: { men: 10, cost: 20 },
  raise: { men: 15, cost: 35 },
  maxArmies: 7,
  maxMen: 120,               // largest army one general can lead (thousands)
  upkeep: { USA: 0.4, CSA: 0.38 }, // $ millions per 1,000 men each season. Southern soldiers got less, in paper money, and food was impressed from farms
  unpaid: { will: 2, morale: 10 }, // a season the treasury can't cover army pay: will lost, and every army's spirit               // $ millions per 1,000 men each season
  baseIncome: { USA: 17, CSA: 12 },  // money from the rest of each nation, beyond the map
  baseMen: { USA: 6, CSA: 3 },
  regionMen: { USA: 1, CSA: 0.4 }, // share of each home region's men who volunteer each season: the South ran short of men
  rest: 10,                  // spirit regained by an army that does not attack in a season
  organizerRest: 10,         // extra rest for an organizer general
  defenseEdge: 1.2,          // rifled muskets: every defender fights 20% harder
  siegeFort: 0.5,            // share of a fort's bonus that still counts against a siege
  dugIn: 1.25,               // defense bonus for an army that stayed put last season
  homeGround: 1.15,          // Confederate armies defend their own land 15% harder
  winterAttack: 0.8,         // attackers fight at 80% in winter
  kentuckyNeutral: 2,        // nobody may enter Kentucky before fall 1861 (it declared itself neutral)
  winterLoss: 0.03,          // share of men lost to sickness every winter
  attack: { base: 0.75, perStar: 0.1 },
  envoys: { cost: 10, gain: 8 },
  navy: { cost: 25, gain: 5, max: 80 },
  blockadeDrift: 2,          // the Union navy grows a little every season anyway
  gunboats: { cost: 30, from: 2, bonus: 1.2 },
  landing: { cost: 30, men: 12, from: 4 },
  emancipation: { from: 6, will: -4, recognition: -40, cap: 40, usct: 8, usctFrom: 8, csaIncome: 0.9 },
  draft: { from: 8, men: 30, perSeason: 4, will: 0 }, // the backlash is the Draft Riots event (summer 1863)
  conscription: { from: 4, men: 25, perSeason: 4, will: -2 },
  printMoney: { money: 30, will: -3 },
  routed: { seasons: 1, power: 0.85 }, // an army crushed in a decisive defeat: can't attack and fights at 85% until the end of next season
  runners: { cost: 15, base: 25 },   // blockade runners: $ millions back = base x the share of ships that get through
  raid: { cost: 10, chance: 0.6, will: 0.5, money: 10, garrison: 2, lost: 3 }, // Confederate cavalry raid on a Union region
  recognized: { money: 60, blockade: -30, will: 15, unionWill: -10 },
  garrison: { base: 6, key: 10, capital: 15, north: 18, regrow: 2 }, // local troops and forts (thousands) in home regions; north: the big Northern states (home guards and militia)
  occupy: { normal: 5, key: 8 }, // men an army leaves behind to hold each enemy region it takes
  occupied: 0.2,             // will lost each season for every home region the enemy holds
  erode: 2,                  // a garrison on conquered land with no friendly army in or next to it loses this much (k) a season
  occupiedIncome: 0.25,      // share of a conquered region's income the new owner gets (and no recruits)
  // Army experience (0-100). Green under veteran, then veteran, then crack. Battles teach; new recruits dilute it.
  xp: { veteran: 30, crack: 70, win: 30, loss: 15, skirmish: 5, power: { veteran: 1.07, crack: 1.15 }, start: { 8: 30, 12: 50 } },
  // Winter 1863-64: the three-year men of 1861. pay: $ millions per 1,000 men to keep a veteran army (it takes leave).
  // leave: share of its men lost if it goes home instead. xp: experience it loses (40 is one rank).
  veterans: { pay: 0.4, leave: 0.15, xp: 40 },
  // The Mississippi: when the Union holds every river city, the Confederacy is cut in two. Arkansas, Texas and
  // the rest of the West stop sending money and men east, and the news costs will once.
  river: { cities: ['MEM', 'VIC', 'NOL'], west: ['ARK'], income: 3, men: 1, will: 3, unionWill: 1 },
  slow: 0.25,                // chance each season that an army under a cautious general hesitates and won't attack
  second: { bonus: 0.05 },   // a second-in-command adds 5% to his army's strength, and takes over if the commander falls
  generals: { winsToGrow: 3, max: 5, wound: 0.06, killed: 0.02, woundSeasons: 1, politicalIdle: 0.25 },
  vision: { army: 2, cavalry: 3, region: 1 }, // how many regions away you can see enemy armies
  capture: { normal: 0.5, key: 3, capital: 15 },
  weariness: { from: 4, USA: 0.25, CSA: 0.5 }, // will lost each season once the war drags on
  election: { turn: 14, need: 42 },
  lastTurn: 16,
  keysToWin: 4,
  start: {
    USA: { money: 60, manpower: 40, will: 60 },
    CSA: { money: 30, manpower: 30, will: 77 },
    blockade: 10, recognition: 20,
  },
};

export const DIFFICULTY = {
  // aiMen: the computer's new recruits each season. spirit: added to your armies' spirit in battle.
  easy: { label: 'Easy', player: 1.25, ai: 0.85, aiMen: 0.8, spirit: 10, note: 'Your income +25%, the computer\'s -15%. The computer gets 20% fewer new soldiers, and your armies fight with +10 spirit. The best way to learn the South.' },
  normal: { label: 'Normal', player: 1, ai: 1, aiMen: 1, spirit: 0, note: 'Both sides play by the same numbers.' },
  hard: { label: 'Hard', player: 0.9, ai: 1.15, aiMen: 1, spirit: 0, note: 'Your income -10%, the computer\'s +15%.' },
};
