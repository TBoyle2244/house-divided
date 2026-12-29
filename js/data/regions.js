// The map. Each region is one area of the war, placed on a simple phone map (x, y in a 360 x 420 box).
// income: money ($ millions) it gives its owner each season. men: recruits (thousands) each season.
// fort: defense bonus. port: can be blockaded and reached by a Union naval landing. river: Union gunboats help here.
// key: one of the seven objectives that decide the war if it lasts to spring 1865.
// battle: used to name fights here. Usually a real battle fought in this area ('Cairo' is only a place name).

export const REGIONS = {
  PHL: { name: 'Pennsylvania', owner: 'USA', guard: true, x: 300, y: 22, income: 30, men: 12, battle: 'Gettysburg' },
  OHI: { name: 'Ohio', owner: 'USA', guard: true, x: 180, y: 48, income: 24, men: 12, battle: 'Buffington Island' },
  CAI: { name: 'Illinois & Cairo', owner: 'USA', guard: true, x: 110, y: 100, income: 12, men: 6, river: true, battle: 'Cairo' },
  MO: { name: 'Missouri', owner: 'USA', x: 45, y: 105, income: 6, men: 3, river: true, battle: "Wilson's Creek" },
  KY: { name: 'Kentucky', owner: 'USA', x: 165, y: 130, income: 6, men: 3, battle: 'Perryville' },
  WVA: { name: 'Western Virginia', owner: 'USA', x: 222, y: 92, income: 3, men: 2, battle: 'Rich Mountain' },
  MD: { name: 'Maryland', owner: 'USA', guard: true, x: 282, y: 64, income: 6, men: 2, battle: 'Antietam' },
  WAS: { name: 'Washington', owner: 'USA', x: 348, y: 80, income: 10, men: 3, fort: 1.4, capital: 'USA', battle: 'Fort Stevens' },
  PEN: { name: 'Fort Monroe & Peninsula', owner: 'USA', x: 360, y: 236, income: 1, men: 0, fort: 1.3, port: true, battle: 'Seven Pines' },
  SHN: { name: 'Shenandoah Valley', owner: 'CSA', x: 258, y: 128, income: 4, men: 1, battle: 'Cedar Creek' },
  NVA: { name: 'Northern Virginia', owner: 'CSA', x: 318, y: 124, income: 3, men: 1, battle: 'Bull Run' },
  FRE: { name: 'Fredericksburg', owner: 'CSA', x: 342, y: 166, income: 2, men: 1, battle: 'Fredericksburg' },
  RIC: { name: 'Richmond', owner: 'CSA', x: 300, y: 200, income: 8, men: 3, fort: 1.4, capital: 'CSA', key: true, battle: 'Cold Harbor' },
  CAR: { name: 'The Carolinas', owner: 'CSA', x: 292, y: 262, income: 6, men: 3, port: true, battle: 'Bentonville' },
  CHS: { name: 'Charleston', owner: 'CSA', x: 282, y: 320, income: 3, men: 1, fort: 1.3, port: true, key: true, battle: 'Fort Wagner' },
  SAV: { name: 'Savannah', owner: 'CSA', x: 232, y: 350, income: 3, men: 1, port: true, battle: 'Fort McAllister' },
  ETN: { name: 'East Tennessee', owner: 'CSA', x: 222, y: 182, income: 2, men: 1, battle: 'Knoxville' },
  NSH: { name: 'Nashville', owner: 'CSA', x: 160, y: 185, income: 5, men: 2, river: true, key: true, battle: 'Stones River' },
  CHA: { name: 'Chattanooga', owner: 'CSA', x: 190, y: 232, income: 3, men: 1, fort: 1.2, key: true, battle: 'Chickamauga' },
  ATL: { name: 'Atlanta', owner: 'CSA', x: 205, y: 290, income: 6, men: 2, key: true, battle: 'Peachtree Creek' },
  MEM: { name: 'Memphis', owner: 'CSA', x: 95, y: 190, income: 3, men: 1, river: true, battle: 'Fort Pillow' },
  COR: { name: 'Corinth & Shiloh', owner: 'CSA', x: 125, y: 240, income: 2, men: 1, river: true, battle: 'Shiloh' },
  ARK: { name: 'Arkansas', owner: 'CSA', x: 35, y: 215, income: 3, men: 1, battle: 'Pea Ridge' },
  VIC: { name: 'Vicksburg', owner: 'CSA', x: 70, y: 300, income: 3, men: 1, fort: 1.5, river: true, key: true, battle: 'Vicksburg' },
  MOB: { name: 'Mobile & Alabama', owner: 'CSA', x: 145, y: 340, income: 4, men: 1, fort: 1.2, port: true, battle: 'Mobile Bay' },
  NOL: { name: 'New Orleans', owner: 'CSA', x: 75, y: 385, income: 8, men: 1, port: true, river: true, key: true, battle: 'Forts Jackson and St. Philip' },
};

export const EDGES = [
  ['PHL', 'MD'], ['PHL', 'OHI'], ['OHI', 'WVA'], ['OHI', 'KY'], ['OHI', 'CAI'], ['CAI', 'MO'], ['CAI', 'KY'], ['CAI', 'MEM'],
  ['MO', 'ARK'], ['KY', 'NSH'], ['KY', 'ETN'], ['KY', 'WVA'], ['WVA', 'MD'], ['WVA', 'SHN'], ['MD', 'WAS'], ['MD', 'SHN'],
  ['WAS', 'NVA'], ['WAS', 'PEN'], ['NVA', 'SHN'], ['NVA', 'FRE'], ['FRE', 'RIC'], ['SHN', 'RIC'], ['SHN', 'ETN'],
  ['RIC', 'PEN'], ['RIC', 'CAR'], ['ETN', 'CHA'], ['NSH', 'CHA'], ['NSH', 'MEM'], ['NSH', 'COR'], ['MEM', 'COR'],
  ['MEM', 'ARK'], ['ARK', 'VIC'], ['COR', 'VIC'], ['COR', 'MOB'], ['VIC', 'NOL'], ['NOL', 'MOB'], ['MOB', 'ATL'],
  ['CHA', 'ATL'], ['ATL', 'SAV'], ['ATL', 'CAR'], ['SAV', 'CHS'], ['CHS', 'CAR'], ['SAV', 'CAR'],
];

// Railroads: the main lines of 1861, as links between neighboring regions.
export const RAILS = [
  ['PHL', 'MD'], ['MD', 'WAS'], ['PHL', 'OHI'], ['OHI', 'WVA'], ['WVA', 'MD'], ['OHI', 'KY'], ['OHI', 'CAI'], ['CAI', 'KY'],
  ['KY', 'NSH'], ['NSH', 'CHA'], ['CHA', 'ATL'], ['CHA', 'ETN'], ['ETN', 'SHN'], ['SHN', 'RIC'], ['WAS', 'NVA'], ['NVA', 'SHN'],
  ['NVA', 'FRE'], ['FRE', 'RIC'], ['RIC', 'CAR'], ['CAR', 'CHS'], ['CHS', 'SAV'], ['SAV', 'ATL'], ['ATL', 'MOB'], ['MOB', 'COR'],
  ['COR', 'MEM'], ['COR', 'VIC'], ['VIC', 'NOL'], ['NSH', 'COR'],
];
const RAIL_ADJ = {};
for (const [a, b] of RAILS) { (RAIL_ADJ[a] = RAIL_ADJ[a] || []).push(b); (RAIL_ADJ[b] = RAIL_ADJ[b] || []).push(a); }
export const railNeighbors = id => RAIL_ADJ[id] || [];

export const KEYS = Object.keys(REGIONS).filter(id => REGIONS[id].key);

const ADJ = {};
for (const id of Object.keys(REGIONS)) ADJ[id] = [];
for (const [a, b] of EDGES) { ADJ[a].push(b); ADJ[b].push(a); }
export const neighbors = id => ADJ[id] || [];
export const adjacent = (a, b) => (ADJ[a] || []).includes(b);
