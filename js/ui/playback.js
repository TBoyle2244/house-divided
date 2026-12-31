// The finished war, replayed on the map: armies march and regions change color season by season.
import { REGIONS } from '../data/regions.js';
import { seasonName, SIDE_NAME } from '../engine/state.js';
import { playback } from '../engine/replay.js';
import { mapSVG, chipSVG, chipXY } from './map.js';

const MARCH = 800, HOLD = 350, QUIET = 450; // milliseconds

export function openPlayback(state) {
  const { frames, partial } = playback(state);
  const end = frames.length - 1;
  let i = 0, stopAt = end, timer = null, swap = null, wait = 0;
  const el = document.createElement('div');
  el.className = 'playback';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Your war, played back');
  el.innerHTML = `<div class="pb">
    <div class="row pb-head"><div class="grow" aria-live="polite"><div class="pb-season"></div><div class="pb-who"></div></div><button data-pb="close">Close</button></div>
    ${partial ? `<div class="pb-note">This record starts in ${seasonName(frames[0].season)}. Earlier moves weren't saved.</div>` : ''}
    <div class="mapwrap pb-map"></div>
    <div class="pb-news"></div>
    <progress max="${end}" aria-label="How far through the war"></progress>
    <div class="pb-ctl"><button data-pb="restart">Restart</button><button data-pb="back">‹ Season</button><button class="primary" data-pb="play"></button><button data-pb="next">Season ›</button></div>
  </div>`;
  const $ = s => el.querySelector(s);
  const total = list => list.reduce((t, a) => t + a.men, 0);
  const shared = (armies, region) => new Set(armies.filter(a => a.region === region).map(a => a.side)).size > 1;
  // One chip per side per region and, while marching, per place the men set out from.
  const groups = (armies, fromOf) => {
    const G = new Map();
    for (const a of armies) {
      const from = fromOf(a), key = `${a.side} ${from} ${a.region}`;
      if (!G.has(key)) G.set(key, { side: a.side, from, to: a.region, list: [] });
      G.get(key).list.push(a);
    }
    return [...G.values()].sort((x, y) => (x.from !== x.to) - (y.from !== y.to)); // marchers on top
  };
  const chips = (armies, list) => list.map(g => chipSVG(g.to, g.side, g.list.length, total(g.list), shared(armies, g.to))).join('');

  function news(f, prev) {
    const out = [];
    if (prev) {
      for (const side of ['USA', 'CSA']) {
        const took = Object.keys(f.owner).filter(id => f.owner[id] === side && prev.owner[id] !== side);
        if (took.length) out.push(`${SIDE_NAME[side]} takes ${took.map(id => REGIONS[id].name).join(', ')}.`);
      }
      const at = [...new Set(f.battles.map(b => REGIONS[b.to].name))];
      if (at.length) out.push(`⚔ Fighting at ${at.join(', ')}.`);
      for (const a of prev.armies) if (!f.armies.some(x => x.id === a.id)) out.push(`A ${SIDE_NAME[a.side]} army is destroyed or surrenders in ${REGIONS[a.region].name}.`);
    }
    if (f === frames[end]) out.unshift(`<b>${SIDE_NAME[state.over.winner]} wins the war.</b>`);
    return out.join(' ');
  }

  // Draw frame n. With march, armies walk there from the frame before. Returns how long to look at it.
  function show(n, march) {
    clearTimeout(swap);
    i = n;
    const f = frames[n], prev = n ? frames[n - 1] : null;
    const was = new Map((march && prev ? prev.armies : []).map(a => [a.id, a.region]));
    const moving = f.armies.some(a => was.has(a.id) && was.get(a.id) !== a.region);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const time = march && !still && moving ? MARCH : 0;
    const map = $('.pb-map');
    map.innerHTML = mapSVG({ side: state.side, turn: f.season, owner: march && prev ? prev.owner : f.owner, armies: [] }, { arrows: march ? f.battles : [] });
    const svg = map.querySelector('svg');
    for (const to of new Set(march ? f.battles.map(b => b.to) : [])) svg.insertAdjacentHTML('beforeend', `<text class="pb-battle" x="${REGIONS[to].x}" y="${REGIONS[to].y - 14}">⚔</text>`);
    const walk = groups(f.armies, a => was.get(a.id) || a.region);
    svg.insertAdjacentHTML('beforeend', `<g class="pb-chips">${chips(f.armies, walk)}</g>`);
    const layer = svg.querySelector('.pb-chips');
    if (time) walk.forEach((g, k) => {
      const [x0, y0] = chipXY(g.from, g.side, shared(prev.armies, g.from)), [x1, y1] = chipXY(g.to, g.side, shared(f.armies, g.to));
      layer.children[k].animate([{ transform: `translate(${x0 - x1}px, ${y0 - y1}px)` }, { transform: 'translate(0, 0)' }], { duration: time, easing: 'ease-in-out' });
    });
    // The ground changes color as the marchers arrive; then each region shows one total per side.
    swap = setTimeout(() => {
      for (const [id, own] of Object.entries(f.owner)) {
        const node = svg.querySelector(`g[data-region="${id}"] .node`);
        node.classList.remove('USA', 'CSA');
        node.classList.add(own);
      }
      layer.innerHTML = chips(f.armies, groups(f.armies, a => a.region));
    }, time);
    $('.pb-season').textContent = seasonName(f.season);
    $('.pb-who').textContent = !n ? 'Where the armies stood' : f === frames[end] ? 'The last moves' : f.mine ? 'Your moves' : "The enemy's moves and the season's end";
    $('.pb-news').innerHTML = news(f, prev);
    $('progress').value = n;
    const changed = time || f.battles.length || (prev && Object.keys(f.owner).some(id => f.owner[id] !== prev.owner[id]));
    return changed ? time + HOLD + (f.battles.length ? HOLD : 0) : QUIET;
  }

  function button() {
    $('[data-pb="play"]').textContent = timer ? 'Pause' : i === end ? 'Play again' : 'Play';
    $('[data-pb="back"]').disabled = !i;
    $('[data-pb="next"]').disabled = i === end;
  }
  function pause() { clearTimeout(timer); timer = null; button(); }
  function run(delay) {
    clearTimeout(timer);
    timer = i < stopAt ? setTimeout(() => run(show(i + 1, true)), delay) : null;
    wait = delay;
    button();
  }
  function start() { stopAt = end; run(show(0, false) + HOLD); }
  function close() { clearTimeout(timer); clearTimeout(swap); document.removeEventListener('keydown', onKey); el.remove(); }
  function onKey(e) { if (e.key === 'Escape') close(); }

  el.addEventListener('click', e => {
    e.stopPropagation(); // taps here must not reach the game's map underneath
    const act = (e.target.closest('[data-pb]') || { dataset: {} }).dataset.pb;
    if (act === 'close') close();
    if (act === 'restart') start();
    if (act === 'play') {
      if (timer) pause();
      else if (i === end) start();
      else { stopAt = end; run(Math.min(wait, HOLD)); }
    }
    // Forward marches through the next season and stops; back jumps to how the one before ended.
    if (act === 'next' && i < end) {
      stopAt = i + 1;
      while (stopAt < end && frames[stopAt + 1].season === frames[i + 1].season) stopAt++;
      run(0);
    }
    if (act === 'back') {
      let n = i;
      while (n > 0 && frames[n].season === frames[i].season) n--;
      show(n, false);
      pause();
    }
  });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(el);
  start();
  $('[data-pb="play"]').focus();
}
