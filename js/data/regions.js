// The map. Each region is one area of the war, placed near its real spot (x, y in the 380 x 392 box of basemap.js).
// The land behind (basemap.js) is fitted to these spots: if you move one, the map must be fitted again (tools/basemap.mjs).
// income: money ($ millions) it gives its owner each season. men: recruits (thousands) each season.
// fort: defense bonus. port: can be blockaded and reached by a Union naval landing. river: Union gunboats help here.
// key: one of the seven objectives that decide the war if it lasts to spring 1865.
// battle: used to name fights here. Usually a real battle fought in this area ('Cairo' is only a place name).

export const REGIONS = {
  PHL: { name: 'Pennsylvania', owner: 'USA', guard: true, x: 324, y: 30, income: 30, men: 12, battle: 'Gettysburg' },
  OHI: { name: 'Ohio', owner: 'USA', guard: true, x: 211, y: 58, income: 24, men: 12, battle: 'Buffington Island' },
  CAI: { name: 'Illinois & Cairo', owner: 'USA', guard: true, x: 100, y: 118, income: 12, men: 6, river: true, battle: 'Cairo' },
  MO: { name: 'Missouri', owner: 'USA', x: 37, y: 111, income: 6, men: 3, river: true, battle: "Wilson's Creek" },
  KY: { name: 'Kentucky', owner: 'USA', x: 169, y: 131, income: 6, men: 3, battle: 'Perryville' },
  WVA: { name: 'Western Virginia', owner: 'USA', x: 238, y: 88, income: 3, men: 2, battle: 'Rich Mountain' },
  MD: { name: 'Maryland', owner: 'USA', guard: true, x: 293, y: 57, income: 6, men: 2, battle: 'Antietam' },
  WAS: { name: 'Washington', owner: 'USA', x: 346, y: 79, income: 10, men: 3, fort: 1.4, capital: 'USA', battle: 'Fort Stevens' },
  PEN: { name: 'Fort Monroe & Peninsula', owner: 'USA', x: 360, y: 155, income: 1, men: 0, fort: 1.3, port: true, battle: 'Seven Pines' },
  SHN: { name: 'Shenandoah Valley', owner: 'CSA', x: 268, y: 115, income: 4, men: 1, battle: 'Cedar Creek' },
  NVA: { name: 'Northern Virginia', owner: 'CSA', x: 306, y: 95, income: 3, men: 1, battle: 'Bull Run' },
  FRE: { name: 'Fredericksburg', owner: 'CSA', x: 334, y: 121, income: 2, men: 1, battle: 'Fredericksburg' },
  RIC: { name: 'Richmond', owner: 'CSA', x: 307, y: 150, income: 8, men: 3, fort: 1.4, capital: 'CSA', key: true, battle: 'Cold Harbor' },
  CAR: { name: 'The Carolinas', owner: 'CSA', x: 287, y: 193, income: 6, men: 3, port: true, battle: 'Bentonville' },
  CHS: { name: 'Charleston', owner: 'CSA', x: 273, y: 268, income: 3, men: 1, fort: 1.3, port: true, key: true, battle: 'Fort Wagner' },
  SAV: { name: 'Savannah', owner: 'CSA', x: 242, y: 294, income: 3, men: 1, port: true, battle: 'Fort McAllister' },
  ETN: { name: 'East Tennessee', owner: 'CSA', x: 195, y: 175, income: 2, men: 1, battle: 'Knoxville' },
  NSH: { name: 'Nashville', owner: 'CSA', x: 141, y: 171, income: 5, men: 2, river: true, key: true, battle: 'Stones River' },
  CHA: { name: 'Chattanooga', owner: 'CSA', x: 167, y: 200, income: 3, men: 1, fort: 1.2, key: true, battle: 'Chickamauga' },
  ATL: { name: 'Atlanta', owner: 'CSA', x: 191, y: 253, income: 6, men: 2, key: true, battle: 'Peachtree Creek' },
  MEM: { name: 'Memphis', owner: 'CSA', x: 76, y: 200, income: 3, men: 1, river: true, battle: 'Fort Pillow' },
  COR: { name: 'Corinth & Shiloh', owner: 'CSA', x: 114, y: 208, income: 2, men: 1, river: true, battle: 'Shiloh' },
  ARK: { name: 'Arkansas', owner: 'CSA', x: 38, y: 212, income: 3, men: 1, battle: 'Pea Ridge' },
  VIC: { name: 'Vicksburg', owner: 'CSA', x: 65, y: 283, income: 3, men: 1, fort: 1.5, river: true, key: true, battle: 'Vicksburg' },
  MOB: { name: 'Mobile & Alabama', owner: 'CSA', x: 118, y: 330, income: 4, men: 1, fort: 1.2, port: true, battle: 'Mobile Bay' },
  NOL: { name: 'New Orleans', owner: 'CSA', x: 80, y: 353, income: 8, men: 1, port: true, river: true, key: true, battle: 'Forts Jackson and St. Philip' },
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
