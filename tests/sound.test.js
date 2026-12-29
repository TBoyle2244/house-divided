import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeBand, parse, songBeats, createSound, delayedSounds } from '../js/sound/kit.js';
import { SONGS, FX } from '../js/sound/sounds.js';

// A stand-in for the browser's audio system that rejects bad numbers, so a broken note fails here and not on a phone
const param = () => new Proxy({ value: 0 }, { get: (o, k) => (k === 'value' ? o.value : (...a) => a.forEach(x => assert.ok(Number.isFinite(x), `${String(k)} got ${x}`))) });
const node = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : ['gain', 'frequency', 'detune', 'Q'].includes(k) ? (o[k] = param()) : (...a) => a.forEach(x => typeof x === 'number' && assert.ok(Number.isFinite(x) && x >= 0, `${String(k)} got ${x}`))), set: (o, k, v) => { o[k] = v; return true; } });
const ctx = { sampleRate: 100, createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }), createConvolver: node, createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: node };

test('every tune can be played, and its parts line up', () => {
  for (const [name, song] of Object.entries(SONGS)) {
    const total = songBeats(song);
    for (const t of song.tracks) { const times = total / parse(t.play).beats; assert.ok(Math.abs(times - Math.round(times)) < 0.01, `${name}: ${t.inst} is out of step`); }
    makeBand(ctx, node()).tune(song, 0);
  }
});
test('every sound effect plays at any size', () => { for (const f of Object.values(FX)) for (const size of [undefined, 0, 1]) f(makeBand(ctx, node()), 0, size); });
test('every sound the game asks for exists', () => {
  const src = fs.readFileSync(new URL('../js/ui/app.js', import.meta.url), 'utf8');
  const asked = [...src.matchAll(/(?:sfx|later)\('([a-z]+)'/g)].map(m => m[1]);
  assert.ok(asked.length > 4); for (const n of asked) assert.ok(FX[n], n);
  for (const m of src.matchAll(/(?:sfx|later)\([^']*\?\s*'([a-z]+)'\s*:\s*'([a-z]+)'/g)) { assert.ok(FX[m[1]], m[1]); assert.ok(FX[m[2]], m[2]); }
});
test('every sound effect is used by the game', () => {
  const src = fs.readFileSync(new URL('../js/ui/app.js', import.meta.url), 'utf8');
  // Only lines that play a sound, or pass one on to be played
  const lines = src.split('\n').filter(l => /(sfx|later|doAct|afterAction)\(/.test(l)).join('\n');
  for (const name of Object.keys(FX)) assert.ok(lines.includes(`'${name}'`), `nothing plays ${name}`);
});

test('a delayed sound can be replaced or cancelled', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const heard = [], q = delayedSounds(n => heard.push(n));
  q.later('defeat', 3300, 'call'); q.later('victory', 3300, 'call'); q.later('wire', 100);
  t.mock.timers.tick(5000);
  assert.deepEqual(heard, ['wire', 'victory'], 'the newer call replaces the older one');
  q.later('distant', 900, 'guns'); q.later('wire', 900); q.cancel('guns'); t.mock.timers.tick(1000);
  q.later('victory', 900, 'call'); q.later('medal', 900); q.cancel(); t.mock.timers.tick(1000);
  assert.deepEqual(heard, ['wire', 'victory', 'wire']);
});

test('the music stays low under long effects, and off stays off', t => {
  const gains = [], store = {};
  // A volume control that remembers what it has been told to do
  const volume = () => {
    const events = [], add = kind => (v, at) => events.push({ kind, v, at });
    return { value: 0, events, setValueAtTime: add('set'), linearRampToValueAtTime: add('ramp'), setTargetAtTime: add('target'),
      cancelScheduledValues: from => { for (let i = events.length - 1; i >= 0; i--) if (events[i].at >= from) events.splice(i, 1); } };
  };
  let audio;
  class Audio {
    constructor() { audio = this; const { createGain, ...rest } = ctx; Object.assign(this, rest, { state: 'running', currentTime: 10, destination: node() }); }
    createDynamicsCompressor() { return { threshold: {}, ratio: {}, connect() {} }; }
    createGain() { const g = { gain: volume(), connect() {} }; gains.push(g); return g; }
  }
  const before = { window: globalThis.window, document: globalThis.document, localStorage: globalThis.localStorage, setInterval: globalThis.setInterval };
  t.after(() => Object.assign(globalThis, before));
  let tap;
  Object.assign(globalThis, { window: { AudioContext: Audio }, document: { hidden: false, addEventListener: (e, f) => { if (e === 'pointerdown') tap = f; } },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, setInterval: () => 0 });
  const s = createSound({ key: 't', songs: {}, fx: { long: () => 4, short: () => 1.5 }, musicLevel: 0.5 });
  tap();
  const music = gains[1].gain, rises = () => music.events.filter(e => e.kind === 'target' && e.v === 0.5);
  const lowUntil = at => { assert.equal(rises().length, 1); assert.ok(Math.abs(rises()[0].at - at) < 0.05, `rises at ${rises()[0].at}, not ${at}`); };
  s.sfx('long'); lowUntil(14);
  audio.currentTime = 11; s.sfx('short'); lowUntil(14); // a shorter effect doesn't cut the longer dip short
  s.music('taps'); lowUntil(14); // nor does a change of tune
  assert.equal(music.events.findLast(e => e.kind === 'ramp').v, 0.5 * 0.15);
  s.toggle('music'); s.music('hymn'); s.sfx('long');
  assert.ok(music.events.filter(e => e.at >= 11).every(e => e.v === 0), 'silent when off');
  audio.currentTime = 12; s.toggle('music'); lowUntil(15);
});
