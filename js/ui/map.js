import { REGIONS, EDGES } from '../data/regions.js';

const SHORT = {
  PHL: 'Penn.', OHI: 'Ohio', CAI: 'Illinois', MO: 'Missouri', KY: 'Kentucky', WVA: 'W. Va.', MD: 'Maryland', WAS: 'Washington',
  PEN: 'Ft. Monroe', SHN: 'Valley', NVA: 'N. Va.', FRE: "F'burg", RIC: 'Richmond', CAR: 'Carolinas', CHS: 'Charleston',
  SAV: 'Savannah', ETN: 'E. Tenn.', NSH: 'Nashville', CHA: "Chat'ga", ATL: 'Atlanta', MEM: 'Memphis', COR: 'Corinth',
  ARK: 'Arkansas', VIC: 'Vicksburg', MOB: 'Mobile', NOL: 'N. Orleans',
};
export const shortName = id => SHORT[id] || REGIONS[id].name;

// targets: { regionId: { kind, chance } } for the selected army's possible moves.
export function mapSVG(state, { selected = null, from = null, targets = {} } = {}) {
  const out = ['<svg class="map" viewBox="0 0 380 410" role="img" aria-label="War map">'];
  out.push('<text x="372" y="404" font-size="9" text-anchor="end" fill="#6d5c49">Atlantic Ocean →</text><text x="120" y="404" font-size="9" fill="#6d5c49">Gulf of Mexico</text>');
  for (const [a, b] of EDGES) {
    const A = REGIONS[a], B = REGIONS[b];
    const go = from && ((a === from && targets[b]) || (b === from && targets[a]));
    out.push(`<line class="edge${go ? ' go' : ''}" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>`);
  }
  for (const [id, R] of Object.entries(REGIONS)) {
    const own = state.owner[id];
    const cls = ['node', own, id === selected ? 'sel' : '', targets[id] ? 'target' : ''].join(' ');
    out.push(`<g data-region="${id}">`);
    if (R.key || R.capital) out.push(`<circle class="key" cx="${R.x}" cy="${R.y}" r="${R.capital ? 19 : 17}"/>`);
    out.push(`<circle class="${cls}" cx="${R.x}" cy="${R.y}" r="13"/>`);
    if (R.capital) out.push(`<text x="${R.x}" y="${R.y + 4}" text-anchor="middle" font-size="12" pointer-events="none">★</text>`);
    out.push(`<circle cx="${R.x}" cy="${R.y}" r="22" fill="transparent"/>`);
    out.push(`<text class="lbl" x="${R.x}" y="${R.y + 25}">${shortName(id)}</text>`);
    const t = targets[id];
    if (t && t.chance !== undefined) out.push(`<text class="odds" x="${R.x}" y="${R.y - 24}">${Math.round(t.chance * 100)}%</text>`);
    out.push('</g>');
  }
  // Army chips: one per side per region, total men.
  for (const id of Object.keys(REGIONS)) {
    const R = REGIONS[id];
    const here = state.armies.filter(a => a.region === id);
    const sides = ['USA', 'CSA'].filter(s => here.some(a => a.side === s));
    sides.forEach((s, i) => {
      const list = here.filter(a => a.side === s);
      const men = Math.round(list.reduce((t, a) => t + a.men, 0));
      const done = s === state.side && list.every(a => a.moves <= 0);
      const x = R.x - 15 + (sides.length > 1 ? (i ? 9 : -9) : 0), y = R.y - 7 - (sides.length > 1 ? (i ? -2 : 4) : 0);
      out.push(`<g class="chip ${s}${done ? ' done' : ''}" data-region="${id}"><rect x="${x}" y="${y}" width="30" height="13" rx="2"/><text x="${x + 15}" y="${y + 10}">${list.length > 1 ? list.length + '×' : ''}${men}k</text></g>`);
    });
  }
  out.push('</svg>');
  return out.join('');
}
