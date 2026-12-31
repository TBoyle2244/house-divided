// Fits real state borders to the game's regions and rewrites LAND, BORDERS and WEST_VIRGINIA in js/data/basemap.js.
// Run it after moving a region in js/data/regions.js. It needs three packages the game itself doesn't use:
//   npm i --no-save us-atlas@3 topojson-client@3 topojson-simplify@3 && node tools/basemap.mjs
import fs from 'node:fs';
import { feature, mesh } from 'topojson-client';
import { presimplify, simplify } from 'topojson-simplify';
import { REGIONS } from '../js/data/regions.js';
import { MAP_W as W, MAP_H as H } from '../js/data/basemap.js';

// Where each region really is: [longitude, latitude]
const PLACE = {
  PHL: [-77.2, 40.35], OHI: [-82.9, 39.9], CAI: [-89.0, 37.95], MO: [-92.4, 38.2], KY: [-85.3, 37.5], WVA: [-80.7, 38.75],
  MD: [-77.6, 39.45], WAS: [-77.04, 38.9], PEN: [-76.35, 37.05], SHN: [-78.9, 38.4], NVA: [-77.75, 38.72], FRE: [-77.46, 38.28],
  RIC: [-77.44, 37.54], CAR: [-78.9, 35.4], CHS: [-79.95, 32.8], SAV: [-81.15, 32.08], ETN: [-83.95, 35.95], NSH: [-86.8, 36.15],
  CHA: [-85.3, 35.05], ATL: [-84.4, 33.7], MEM: [-90.0, 35.12], COR: [-88.5, 34.92], ARK: [-92.3, 34.75], VIC: [-90.85, 32.35],
  MOB: [-88.0, 30.75], NOL: [-90.07, 29.97],
};
const flat = ([lon, lat]) => [18 + (lon + 93.4) * 18.6, (41.95 - lat) * 29.5];

// A thin plate spline: bends the flat map smoothly so each place lands on its region's spot. The outer points stay put.
const ids = Object.keys(PLACE), src = ids.map(i => flat(PLACE[i])), dst = ids.map(i => [REGIONS[i].x, REGIONS[i].y]);
for (const c of [[-100, 46], [-90, 46], [-80, 46], [-70, 46], [-70, 40], [-70, 33], [-70, 26], [-80, 25], [-90, 25], [-100, 25], [-100, 33], [-100, 40], [-74.3, 40.2]]) { src.push(flat(c)); dst.push(flat(c)); }
const n = src.length, U = r => (r < 1e-9 ? 0 : r * r * Math.log(r)), A = Array.from({ length: n + 3 }, () => Array(n + 5).fill(0));
for (let i = 0; i < n; i++) {
  const [x, y] = src[i];
  for (let j = 0; j < n; j++) A[i][j] = U(Math.hypot(x - src[j][0], y - src[j][1]));
  A[i][n] = A[n][i] = 1; A[i][n + 1] = A[n + 1][i] = x; A[i][n + 2] = A[n + 2][i] = y;
  A[i][n + 3] = dst[i][0] - x; A[i][n + 4] = dst[i][1] - y;
}
for (let c = 0; c < n + 3; c++) {
  let p = c;
  for (let r = c; r < n + 3; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
  [A[c], A[p]] = [A[p], A[c]];
  for (let r = 0; r < n + 3; r++) if (r !== c) { const f = A[r][c] / A[c][c]; if (f) for (let k = c; k < n + 5; k++) A[r][k] -= f * A[c][k]; }
}
const X = A.map((r, i) => [r[n + 3] / r[i], r[n + 4] / r[i]]);
const warp = ll => {
  const b = flat(ll), o = [0, 1].map(d => b[d] + X[n][d] + X[n + 1][d] * b[0] + X[n + 2][d] * b[1]);
  for (let i = 0; i < n; i++) { const u = U(Math.hypot(b[0] - src[i][0], b[1] - src[i][1])); o[0] += X[i][0] * u; o[1] += X[i][1] * u; }
  return o;
};
let folds = 0;
for (let lon = -95; lon < -75; lon += 0.25) for (let lat = 29; lat < 41.5; lat += 0.25) {
  const p = warp([lon, lat]), e = warp([lon + 0.05, lat]), s = warp([lon, lat - 0.05]);
  if ((e[0] - p[0]) * (s[1] - p[1]) - (e[1] - p[1]) * (s[0] - p[0]) <= 0.1) folds++;
}
if (folds) console.warn(`${folds} spots fold over themselves: some regions are too far from their real place.`);

const us = JSON.parse(fs.readFileSync(new URL('../node_modules/us-atlas/states-10m.json', import.meta.url)));
const topo = simplify(presimplify(us), 0.0006), states = topo.objects.states;
states.geometries = states.geometries.filter(g => +g.id < 60 && g.id !== '02' && g.id !== '15');
const dense = l => l.flatMap((b, i) => {
  if (!i) return [b];
  const a = l[i - 1], k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.6) || 1;
  return Array.from({ length: k }, (_, j) => [a[0] + (b[0] - a[0]) * (j + 1) / k, a[1] + (b[1] - a[1]) * (j + 1) / k]);
});
const PAD = 14, inside = p => p[0] > -PAD && p[0] < W + PAD && p[1] > -PAD && p[1] < H + PAD;
const clip = r => {
  for (const [d, s, v] of [[0, 1, -PAD], [0, -1, W + PAD], [1, 1, -PAD], [1, -1, H + PAD]]) {
    const o = [];
    r.forEach((b, i) => {
      const a = r[(i + r.length - 1) % r.length], ia = (a[d] - v) * s >= 0, ib = (b[d] - v) * s >= 0;
      if (ia !== ib) { const u = (v - a[d]) / (b[d] - a[d]); o.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
      if (ib) o.push(b);
    });
    r = o;
    if (!r.length) break;
  }
  return r;
};
const thin = l => { const o = [l[0]]; l.slice(1, -1).forEach(p => { if (Math.hypot(p[0] - o.at(-1)[0], p[1] - o.at(-1)[1]) >= 0.45) o.push(p); }); o.push(l.at(-1)); return o; };
const area = r => Math.abs(r.reduce((t, p, i) => { const q = r[(i + 1) % r.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
const path = l => 'M' + l.map(p => p.map(v => String(Math.round(v * 10) / 10)).join(' ')).join('L');

const land = feature(topo, topo.objects.nation).features.flatMap(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)).flat()
  .map(r => clip(thin(dense(r).map(warp)))).filter(r => r.length > 2 && area(r) > 1.2).map(r => path(r) + 'z').join('');
const lines = m => m.coordinates.flatMap(l => {
  const out = []; let c = [];
  for (const q of dense(l).map(warp)) { if (inside(q)) c.push(q); else { if (c.length) { c.push(q); out.push(c); } c = []; } }
  if (c.length > 1) out.push(c);
  return out.map(q => path(thin(q)));
}).join('');
const splitVA = (a, b) => [a.id, b.id].sort().join() === '51,54'; // Virginia and West Virginia

const file = new URL('../js/data/basemap.js', import.meta.url);
let text = fs.readFileSync(file, 'utf8');
for (const [name, d] of [['LAND', land], ['BORDERS', lines(mesh(topo, states, (a, b) => a !== b && !splitVA(a, b)))], ['WEST_VIRGINIA', lines(mesh(topo, states, (a, b) => a !== b && splitVA(a, b)))]])
  text = text.replace(new RegExp(`(export const ${name} = )".*?";`), (_, k) => `${k}${JSON.stringify(d)};`);
fs.writeFileSync(file, text);
console.log('basemap.js written,', text.length, 'bytes');
