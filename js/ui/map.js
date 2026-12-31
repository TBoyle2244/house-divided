import { REGIONS, EDGES, RAILS } from '../data/regions.js';
import { MAP_W, MAP_H, LAND, BORDERS, WEST_VIRGINIA, WEST_VIRGINIA_FROM, STATE_NAMES } from '../data/basemap.js';

const SHORT = {
  PHL: 'Penn.', OHI: 'Ohio', CAI: 'Cairo', MO: 'Missouri', KY: 'Kentucky', WVA: 'W. Va.', MD: 'Maryland', WAS: 'Washington',
  PEN: 'Ft. Monroe', SHN: 'Valley', NVA: 'N. Va.', FRE: "F'burg", RIC: 'Richmond', CAR: 'Carolinas', CHS: 'Charleston',
  SAV: 'Savannah', ETN: 'E. Tenn.', NSH: 'Nashville', CHA: "Chat'ga", ATL: 'Atlanta', MEM: 'Memphis', COR: 'Corinth',
  ARK: 'Arkansas', VIC: 'Vicksburg', MOB: 'Mobile', NOL: 'N. Orleans',
};
export const shortName = id => SHORT[id] || REGIONS[id].name;

// Where a side's chip sits on a region; the two sides stand apart when both are there.
export function chipXY(id, side, both) {
  const R = REGIONS[id], i = side === 'CSA' ? 1 : 0;
  return [R.x - 15 + (both ? (i ? 9 : -9) : 0), R.y - 7 - (both ? (i ? -2 : 4) : 0)];
}
export function chipSVG(id, side, count, men, both, done = false) {
  const [x, y] = chipXY(id, side, both);
  return `<g class="chip ${side}${done ? ' done' : ''}" data-region="${id}"><rect x="${x}" y="${y}" width="30" height="13" rx="2"/><text x="${x + 15}" y="${y + 10}">${count > 1 ? count + '×' : ''}${Math.round(men)}k</text></g>`;
}

// Sea, land, state borders and names, under everything else.
function baseSVG(turn) {
  const wv = turn >= WEST_VIRGINIA_FROM;
  const names = STATE_NAMES.map(([n, x, y, size]) => `<text x="${x}" y="${y}"${size ? ` style="font-size:${size}px"` : ''}>${n}</text>`).join('');
  return `<g class="base" aria-hidden="true"><rect class="sea" width="${MAP_W}" height="${MAP_H}"/><path class="shore" d="${LAND}"/><path class="land" d="${LAND}"/><path class="border" d="${BORDERS}${wv ? WEST_VIRGINIA : ''}"/><g class="st">${names}</g><g class="sea-t"><text x="338" y="262">Atlantic</text><text x="338" y="273">Ocean</text><text x="152" y="384">Gulf of Mexico</text></g></g>`;
}

// targets: { regionId: { kind, chance } } for the selected army's possible moves.
export function mapSVG(state, { selected = null, from = null, targets = {}, arrows = [], replay = false, visible = null } = {}) {
  const sees = (side, id) => !visible || side === state.side || visible.has(id);
  const out = [`<svg class="map" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="War map">`];
  out.push('<defs><pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="4" fill="rgba(80,64,48,.18)"/><line x1="0" y1="0" x2="0" y2="4" stroke="rgba(60,45,30,.45)" stroke-width="1.5"/></pattern><marker id="ah-USA" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0L10,5L0,10z" fill="#1f3a75"/></marker><marker id="ah-SUG" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0L10,5L0,10z" fill="#b8862b"/></marker><marker id="ah-CSA" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0L10,5L0,10z" fill="#9b2d20"/></marker></defs>');
  out.push(baseSVG(state.turn || 0));
  for (const [a, b] of EDGES) {
    const A = REGIONS[a], B = REGIONS[b];
    const go = from && ((a === from && targets[b]) || (b === from && targets[a]));
    out.push(`<line class="edge${go ? ' go' : ''}" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>`);
  }
  for (const [a, b] of RAILS) {
    const A = REGIONS[a], B = REGIONS[b];
    out.push(`<line class="rail" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>`);
  }
  for (const [id, R] of Object.entries(REGIONS)) {
    const own = state.owner[id];
    const cls = ['node', own, id === selected ? 'sel' : '', targets[id] ? (targets[id].kind === 'rail' ? 'target rail-t' : 'target') : ''].join(' ');
    out.push(`<g data-region="${id}">`);
    if (R.key || R.capital) out.push(`<circle class="key" cx="${R.x}" cy="${R.y}" r="${R.capital ? 19 : 17}"/>`);
    out.push(`<circle class="${cls}" cx="${R.x}" cy="${R.y}" r="13"/>`);
    if (R.capital) out.push(`<text x="${R.x}" y="${R.y + 4}" text-anchor="middle" font-size="12" pointer-events="none">★</text>`);
    if (visible && !visible.has(id)) out.push(`<circle class="fog" cx="${R.x}" cy="${R.y}" r="13"/>`);
    out.push(`<circle cx="${R.x}" cy="${R.y}" r="22" fill="transparent"/>`);
    out.push(`<text class="lbl" x="${R.x}" y="${R.y + 25}">${shortName(id)}</text>`);
    const t = targets[id];
    if (t && t.chance !== undefined) out.push(`<text class="odds" x="${R.x}" y="${R.y - 24}">${Math.round(t.chance * 100)}%</text>`);
    if (t && t.kind === 'rail') out.push(`<text class="odds railt" x="${R.x}" y="${R.y - 24}">by rail</text>`);
    out.push('</g>');
  }
  // Army chips: one per side per region, total men.
  for (const id of Object.keys(REGIONS)) {
    const here = state.armies.filter(a => a.region === id && sees(a.side, id));
    const sides = ['USA', 'CSA'].filter(s => here.some(a => a.side === s));
    for (const s of sides) {
      const list = here.filter(a => a.side === s);
      const done = s === state.side && list.every(a => a.moves <= 0);
      out.push(chipSVG(id, s, list.length, list.reduce((t, a) => t + a.men, 0), sides.length > 1, done));
    }
  }
  // The enemy's moves last season, as arrows (dashed = by rail).
  arrows.forEach((m, i) => {
    const A = REGIONS[m.from], B = REGIONS[m.to];
    if (!A || !B || (visible && !visible.has(m.from) && !visible.has(m.to))) return;
    const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
    const x1 = A.x + dx / len * 14, y1 = A.y + dy / len * 14, x2 = B.x - dx / len * 16, y2 = B.y - dy / len * 16;
    const style = replay ? ` style="animation-delay:${i * 0.7}s"` : '';
    out.push(`<line class="arrow ${m.side}${m.kind === 'rail' ? ' byrail' : ''}${replay ? ' replay' : ''}"${style} x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-end="url(#ah-${m.side})"/>`);
  });
  out.push('</svg>');
  return out.join('');
}
