// House Divided's music and sound effects. "Battle Hymn of the Republic" (1862), "Yankee Doodle" and "Taps" (1862)
// are real tunes of the time and in the public domain. The rest is original, in the style of the period.
import { vamp } from './kit.js';

const CAMP = 'G G C G | Em G Am D | G G C G | Em D G G';
const HOME = 'Dm Dm C C | Bb F A A | Dm Dm C C | Bb A Dm Dm';
const FIELD = 'Em Em D Em | C G B7 Em';
const HYMN = 'C C F C C C Dm G C C';

export const SONGS = {
  // Evening in camp: guitar and a wooden flute
  camp: { bpm: 80, tracks: [
    { inst: 'flute', vol: 0.2, play: 'd5:1.5 b4:.5 g4:2 | a4:1 b4:1 d5:2 | e5:1.5 d5:.5 c5:1 e5:1 | d5:4 | g5:1.5 f#5:.5 e5:2 | d5:1 b4:1 g4:2 | c5:1 b4:1 a4:1 e4:1 | f#4:4 | d5:1.5 b4:.5 g4:2 | a4:1 b4:1 d5:2 | e5:1 g5:1 e5:1 c5:1 | d5:4 | b4:1 g4:1 e4:2 | a4:1 b4:.5 a4:.5 f#4:2 | g4:4 | -:4' },
    { inst: 'guitar', vol: 0.17, play: vamp(CAMP, 'R:.5 3:.5 5:.5 8:.5 F:.5 3:.5 5:.5 3:.5') }] },
  // Letters home: slower and sadder
  letters: { bpm: 66, tracks: [
    { inst: 'strings', vol: 0.24, play: 'a4:3 f4:1 | d4:4 | g4:2 e4:1 g4:1 | c5:4 | d5:2 c5:1 a#4:1 | a4:3 c5:1 | c#5:2 b4:1 a4:1 | e4:4 | a4:2 d5:2 | f5:3 e5:1 | e5:2 c5:2 | g4:4 | d5:1.5 c5:.5 a#4:2 | a4:2 c#5:2 | d5:4 | -:4' },
    { inst: 'guitar', vol: 0.15, play: vamp(HOME, 'R:1 3:.5 5:.5 8:1 5:.5 3:.5') },
    { inst: 'bass', vol: 0.18, play: vamp(HOME, 'R:4') }] },
  // Armies on the road: fife and field drums
  field: { bpm: 100, tracks: [
    { inst: 'flute', vol: 0.18, play: 'e5:.75 f#5:.25 g5:.5 f#5:.5 e5:1 b4:1 | e5:.75 f#5:.25 g5:.5 a5:.5 b5:2 | a5:.75 g5:.25 f#5:.5 e5:.5 d5:1 f#5:1 | e5:3 -:1 | g5:.75 a5:.25 b5:.5 a5:.5 g5:1 e5:1 | d5:.75 e5:.25 g5:.5 e5:.5 d5:1 b4:1 | b4:.75 c5:.25 d#5:.5 f#5:.5 a5:1 f#5:1 | e5:3 -:1' },
    { inst: 'bass', vol: 0.2, play: vamp(FIELD, 'R:2 F:2') },
    { inst: 'snare', vol: 0.13, play: 'snare:1 snare:.5 snare:.5 snare:1 roll:1 snare:1 snare:.5 snare:.5 snare:.25 snare:.25 snare:.5 snare:1' },
    { inst: 'boom', vol: 0.2, play: 'boom:2' }] },
  hymn: { bpm: 104, tracks: [
    { inst: 'brass', vol: 0.24, play: 'g4:1.5 f4:.5 e4:1.5 g4:.5 | c5:1.5 d5:.5 e5:1 c5:1 | a4:1.5 b4:.5 c5:1.5 b4:.5 | c5:1.5 a4:.5 g4:1 e4:1 | g4:1.5 f4:.5 e4:1.5 g4:.5 | c5:1.5 d5:.5 e5:1 c5:1 | c5:2 d5:1 d5:1 | c5:2 b4:2 | c5:4 | -:4' },
    { inst: 'strings', vol: 0.16, play: vamp(HYMN, 'C:4') }, { inst: 'bass', vol: 0.26, play: vamp(HYMN, 'R:2 F:2') },
    { inst: 'snare', vol: 0.14, play: 'snare:1 snare:.5 snare:.5 snare:1 snare:1' }] },
  doodle: { bpm: 116, tracks: [
    { inst: 'flute', vol: 0.2, play: 'c5:.5 c5:.5 d5:.5 e5:.5 c5:.5 e5:.5 d5:1 | c5:.5 c5:.5 d5:.5 e5:.5 c5:1 b4:1 | c5:.5 c5:.5 d5:.5 e5:.5 f5:.5 e5:.5 d5:.5 c5:.5 | b4:.5 g4:.5 a4:.5 b4:.5 c5:1 c5:1 | a4:.75 b4:.25 a4:.5 g4:.5 a4:.5 b4:.5 c5:1 | g4:.75 a4:.25 g4:.5 f4:.5 e4:1 g4:1 | a4:.75 b4:.25 a4:.5 g4:.5 a4:.5 b4:.5 c5:.5 a4:.5 | g4:.5 c5:.5 b4:.5 d5:.5 c5:1 c5:1' },
    { inst: 'bass', vol: 0.2, play: vamp('C C F G F C F G', 'R:1 F:1 R:1 F:1') }, { inst: 'snare', vol: 0.14, play: 'snare:1 snare:.5 snare:.5 snare:1 roll:1' }] },
  taps: { bpm: 54, tracks: [
    { inst: 'bugle', vol: 0.32, play: 'g4:.75 g4:.25 c5:3 | g4:.75 c5:.25 e5:3 | g4:.5 c5:.5 e5:1 g4:.5 c5:.5 e5:1 g4:.5 c5:.5 e5:3 | c5:.75 e5:.25 g5:2 e5:1 c5:1 g4:3 | g4:.75 g4:.25 c5:5' }] },
};

const shot = (k, t, v) => { k.noise(t, 0.09, v, 2600, 'lowpass', { f2: 700, room: true }); };
const cannon = (k, t, v) => { k.slide(t, 110, 32, 0.9, v, 'sine', true); k.noise(t, 0.7, v * 0.8, 900, 'lowpass', { f2: 90, room: true }); };
const drums = (k, t, bars) => { for (let i = 0; i < bars * 4; i++) { k.play.snare(t + i * 0.25, 0, 0, 0.3); if (i % 4 === 3) k.play.snare(t + i * 0.25 + 0.125, 0, 0, 0.22); if (i % 4 === 0) k.play.boom(t + i * 0.25, 0, 0, 0.3); } };
const bugle = (k, t, notes, v = 0.34) => { let at = t; for (const [n, d] of notes) { k.note('bugle', n, at, d, v); at += d; } };
// Telegraph key: a click and a tone for each dot or dash
const morse = (k, t, code, click, tone) => { let at = t; for (const c of code) { if (c === ' ') { at += 0.1; continue; } const d = c === '-' ? 0.13 : 0.045; k.noise(at, 0.015, click, 2500, 'bandpass', { q: 3 }); k.slide(at, 880, 880, d, tone, 'square'); at += d + 0.05; } };
// Cannon heard from a long way off: quieter and with the edge gone
const farCannon = (k, t, v) => { k.slide(t, 75, 30, 0.8, v, 'sine', true); k.noise(t, 0.6, v * 0.6, 320, 'lowpass', { f2: 70, a: 0.03, room: true }); };
// The calls that open a battle, one picked each time (never the same twice running)
const CHARGES = [['c5', 'c5', 'e5', 'g5'], ['g4', 'c5', 'c5', 'e5'], ['c5', 'e5', 'c5', 'g5']];
let charge = 0;
const nextCharge = () => { charge = (charge + 1 + Math.floor(Math.random() * 2)) % CHARGES.length; return CHARGES[charge].map((n, i) => [n, i === 3 ? 0.3 : 0.1]); };
// Each effect gets the instruments, the start time and sometimes a size from 0 to 1. It returns its length in seconds.
export const FX = {
  tap: (k, t) => { const p = 0.96 + Math.random() * 0.08; k.slide(t, 520 * p, 380 * p, 0.05, 0.12, 'triangle'); },
  refuse: (k, t) => { for (const x of [0, 0.14]) { k.slide(t + x, 130, 70, 0.11, 0.24); k.noise(t + x, 0.06, 0.06, 450); } },
  page: (k, t) => { k.noise(t, 0.22, 0.16, 1200, 'bandpass', { f2: 4200, a: 0.08 }); },
  pick: (k, t) => { k.play.snare(t, 0, 0, 0.22); k.play.snare(t + 0.09, 0, 0, 0.26); },
  march: (k, t) => { drums(k, t, 1); },
  train: (k, t) => { for (const f of [466, 554, 698]) k.slide(t, f, f * 0.985, 0.8, 0.09, 'sawtooth', true); for (let i = 0; i < 6; i++) k.noise(t + 0.5 + i * 0.17, 0.12, 0.24 - i * 0.03, 500, 'bandpass'); return 1.5; },
  recruit: (k, t) => { bugle(k, t, [['g4', 0.12], ['c5', 0.12], ['e5', 0.12], ['g5', 0.4]]); },
  order: (k, t) => { k.noise(t, 0.3, 0.12, 3200, 'bandpass', { a: 0.1 }); k.slide(t + 0.32, 190, 70, 0.14, 0.5, 'triangle', true); k.noise(t + 0.32, 0.05, 0.2, 800); },
  telegraph: (k, t) => { morse(k, t, '..-. .-. -', 0.25, 0.12); return 1.1; },
  // A shorter, softer message, for news in the season report
  wire: (k, t) => { morse(k, t, '-. .-', 0.12, 0.05); return 0.7; },
  battle: (k, t, size = 0.5) => { bugle(k, t, nextCharge(), 0.22); const n = 2 + Math.round(size * 4);
    for (let i = 0; i < n; i++) cannon(k, t + 0.55 + i * (2 / n) + Math.random() * 0.15, 0.5 + Math.random() * 0.25); for (let i = 0; i < 14 + size * 34; i++) shot(k, t + 0.6 + Math.random() * 2, 0.08 + Math.random() * 0.12); return 3.2; },
  // Against a garrison: muskets and one light gun
  skirmish: (k, t) => { cannon(k, t + 0.35, 0.28); for (let i = 0; i < 14; i++) shot(k, t + Math.random() * 1.6, 0.07 + Math.random() * 0.08); return 1.9; },
  // The enemy's battles, heard from far off
  distant: (k, t) => { farCannon(k, t, 0.24); farCannon(k, t + 0.85 + Math.random() * 0.2, 0.18);
    for (let i = 0; i < 12; i++) k.noise(t + 0.2 + Math.random() * 1.6, 0.07, 0.025 + Math.random() * 0.03, 1100, 'lowpass', { f2: 450, room: true }); return 2.1; },
  victory: (k, t) => { bugle(k, t, [['g4', 0.14], ['c5', 0.14], ['e5', 0.14], ['g5', 0.28], ['e5', 0.14], ['g5', 0.6]]); k.noise(t + 0.5, 1.2, 0.16, 1000, 'bandpass', { a: 0.3, room: true }); return 1.8; },
  defeat: (k, t) => { bugle(k, t, [['e5', 0.35], ['c5', 0.35], ['a4', 0.9]], 0.24); k.play.roll(t, 0, 1.4, 0.16); return 1.7; },
  season: (k, t) => { k.play.roll(t, 0, 0.6, 0.3); k.play.boom(t + 0.62, 0, 0, 0.5); k.noise(t + 0.75, 0.22, 0.14, 1200, 'bandpass', { f2: 4200, a: 0.08 }); },
  medal: (k, t) => { ['c5', 'e5', 'g5', 'c6'].forEach((n, i) => k.note('bugle', n, t + i * 0.12, i === 3 ? 0.6 : 0.13, 0.28)); return 1.1; },
};
