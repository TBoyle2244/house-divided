// Sound kit: every sound in the game is made live in code, so there are no audio files to download.
// The same file is used in several of Tanner's games; each game's own tunes and effects are in its sounds file.
const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function midi(n) {
  const m = /^([a-g])([#b]?)(\d)$/.exec(n);
  if (!m) throw new Error(`Bad note: ${n}`);
  return 12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const hz = m => 440 * 2 ** ((m - 69) / 12);

// Tunes are written as text: "c4:1 e4+g4:.5 -:1" = note:beats, + for chords, - for a rest. | is only for reading.
export function parse(text) {
  const out = []; let at = 0;
  for (const tok of text.split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const [name, len] = tok.split(':'), beats = Number(len);
    if (!(beats > 0)) throw new Error(`Bad length: ${tok}`);
    if (name !== '-') out.push({ at, beats, notes: name.split('+').map(n => (/^\d+$/.test(n) ? Number(n) : /^[a-g][#b]?\d$/.test(n) ? midi(n) : n)) });
    at += beats;
  }
  return { notes: out, beats: at };
}
// Backing parts from chord names. vamp('C Am', 'R:1 C:1 F:1 C:1') plays the pattern once per chord:
// R = low root, F = low fifth, C = whole chord, 1 3 5 8 = single chord notes going up.
export function vamp(chords, pattern) {
  return chords.trim().split(/\s+/).filter(c => c !== '|').map(c => {
    const m = /^([A-G][#b]?)(m|7|m7|dim|sus)?$/.exec(c); if (!m) throw new Error(`Bad chord: ${c}`);
    const root = midi(m[1].toLowerCase() + '3'), up = root > 55 ? root - 12 : root, q = m[2] || '';
    const third = q === 'sus' ? 5 : q[0] === 'm' || q === 'dim' ? 3 : 4, fifth = q === 'dim' ? 6 : 7, top = q.endsWith('7') ? 10 : 12;
    const pick = { R: up - 12, F: up - 12 + fifth, C: [up + third, up + fifth, up + top].join('+'), 1: up, 3: up + third, 5: up + fifth, 8: up + top };
    return pattern.split(/\s+/).map(k => { const [n, len] = k.split(':'); return `${n === '-' ? '-' : pick[n]}:${len}`; }).join(' ');
  }).join(' ');
}
export const songBeats = song => Math.max(...song.tracks.map(t => parse(t.play).beats));

// The instruments. Each takes (time, pitch, seconds, volume).
export function makeBand(ctx, out) {
  const wet = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 1.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
  wet.buffer = ir; const wetGain = ctx.createGain(); wetGain.gain.value = 0.22; wet.connect(wetGain); wetGain.connect(out);
  const hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  { const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

  // Volume that rises over `a`, holds, then fades over `r`
  function env(t, dur, vol, a, r, room) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.setValueAtTime(vol, Math.max(t + a, t + dur)); g.gain.linearRampToValueAtTime(0, Math.max(t + a, t + dur) + r);
    g.connect(out); if (room) g.connect(wet); return g;
  }
  function pluck(t, dur, vol, room) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(out); if (room) g.connect(wet); return g;
  }
  function osc(type, f, t, end, to, detune = 0) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune; o.connect(to); o.start(t); o.stop(end); return o;
  }
  function filter(type, f, to, q = 0.7) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; }
  function wobble(o, t, end, depth, rate) { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(depth, t + 0.35); g.connect(o.detune); osc('sine', rate, t, end, g); }

  // Hiss shaped by a filter: drums, wind, crowds, gunfire. Sweeps from f to f2.
  function noise(t, dur, vol, f, type = 'lowpass', { f2 = f, a = 0.003, q = 0.7, room = false } = {}) {
    vol *= 1.8; // filtering takes a lot out of it
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, a + 0.01));
    g.connect(out); if (room) g.connect(wet);
    const b = filter(type, f, g, q); b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const s = ctx.createBufferSource(); s.buffer = hiss; s.loop = true; s.connect(b); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  // A pitch that slides, for thumps, horns, sirens and whistles
  function slide(t, f, f2, dur, vol, type = 'sine', room = false) {
    const o = osc(type, f, t, t + dur + 0.02, pluck(t, dur, vol, room)); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  }

  const play = {
    brass(t, m, d, v) { const e = t + d + 0.15, lp = filter('lowpass', 500, env(t, d * 0.85, v * 0.5, 0.04, 0.1, true), 1);
      lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(700 + v * 5000, t + 0.08); osc('sawtooth', hz(m), t, e, lp, -4); osc('sawtooth', hz(m), t, e, lp, 5); },
    bugle(t, m, d, v) { const e = t + d + 0.2, o = osc('sawtooth', hz(m), t, e, filter('lowpass', 1900, env(t, d * 0.92, v * 0.5, 0.05, 0.14, true), 1.5)); wobble(o, t, e, 9, 5); },
    strings(t, m, d, v) { const e = t + d + 0.5, lp = filter('lowpass', 1500, env(t, d * 0.9, v * 0.3, 0.18, 0.4, true)); for (const c of [-8, 0, 8]) wobble(osc('sawtooth', hz(m), t, e, lp, c), t, e, 6, 4.6); },
    flute(t, m, d, v) { const e = t + d + 0.15, g = env(t, d * 0.88, v * 0.55, 0.05, 0.1, true); wobble(osc('sine', hz(m), t, e, g), t, e, 14, 5.2); osc('sine', hz(m) * 2, t, e, env(t, d * 0.8, v * 0.09, 0.05, 0.1)); noise(t, 0.05, v * 0.06, 3500, 'bandpass'); },
    piano(t, m, d, v) { const n = Math.max(0.5, Math.min(2.4, d * 1.6)); osc('triangle', hz(m), t, t + n, pluck(t, n, v * 0.75, true)); osc('sine', hz(m) * 2.001, t, t + n * 0.5, pluck(t, n * 0.5, v * 0.22)); osc('sine', hz(m) * 4.01, t, t + 0.15, pluck(t, 0.14, v * 0.08)); },
    guitar(t, m, d, v) { const n = Math.max(0.45, Math.min(1.8, d * 1.5)), lp = filter('lowpass', 2600, pluck(t, n, v * 0.6, true)); lp.frequency.setValueAtTime(3000, t); lp.frequency.exponentialRampToValueAtTime(500, t + n); osc('sawtooth', hz(m), t, t + n, lp); osc('triangle', hz(m), t, t + n, lp, 3); },
    bass(t, m, d, v) { const n = Math.min(1.2, d * 1.1); osc('triangle', hz(m), t, t + n, pluck(t, n, v)); osc('sine', hz(m), t, t + n, pluck(t, n, v * 0.5)); },
    synth(t, m, d, v) { osc('square', hz(m), t, t + d + 0.1, filter('lowpass', 1800, env(t, d * 0.8, v * 0.3, 0.01, 0.06))); },
    organ(t, m, d, v) { const e = t + d + 0.1; [[1, 0.4], [2, 0.25], [3, 0.12], [4, 0.08]].forEach(([k, a]) => osc('sine', hz(m) * k, t, e, env(t, d * 0.9, v * a, 0.012, 0.05, true))); },
    // drums ignore the pitch
    snare(t, m, d, v) { noise(t, 0.13, v * 0.7, 1900, 'highpass', { room: true }); slide(t, 210, 160, 0.08, v * 0.35, 'triangle'); },
    roll(t, m, d, v) { for (let x = 0; x < d; x += 0.055) noise(t + x, 0.07, v * (0.2 + 0.45 * x / d), 2100, 'highpass'); },
    kick(t, m, d, v) { slide(t, 130, 45, 0.18, v); },
    boom(t, m, d, v) { slide(t, 95, 38, 0.5, v, 'sine', true); noise(t, 0.09, v * 0.25, 300); },
    hat(t, m, d, v) { noise(t, 0.045, v * 0.35, 7500, 'highpass'); },
    brush(t, m, d, v) { noise(t, 0.16, v * 0.25, 3500, 'bandpass', { a: 0.03 }); },
    clap(t, m, d, v) { for (const x of [0, 0.011, 0.024]) noise(t + x, x ? 0.11 : 0.02, v * 0.5, 1300, 'bandpass', { q: 1.2, room: true }); },
    crash(t, m, d, v) { noise(t, 1.3, v * 0.4, 5000, 'highpass', { room: true }); },
    stomp(t, m, d, v) { slide(t, 85, 45, 0.16, v); noise(t, 0.07, v * 0.3, 500); },
  };
  return { play, noise, slide, note: (inst, name, t, d, v) => play[inst](t, midi(name), d, v),
    tune(song, t) { schedule({ play }, song, t, -1, Infinity); return songBeats(song) * 60 / song.bpm; } };
}

// Start every note of a song that falls between two times (in seconds from the song's start)
const cache = new WeakMap();
function schedule(band, song, t0, from, to) {
  if (!cache.has(song)) cache.set(song, song.tracks.map(t => ({ ...t, ...parse(t.play) })));
  const beat = 60 / song.bpm, total = songBeats(song);
  for (const tr of cache.get(song)) for (let rep = 0; rep * tr.beats < total - 0.001; rep++) for (const n of tr.notes) {
    const at = (rep * tr.beats + n.at) * beat;
    if (at <= from || at > to) continue;
    for (const p of n.notes) (typeof p === 'number' ? band.play[tr.inst] : band.play[p])(t0 + at, typeof p === 'number' ? p + (tr.shift || 0) : 0, n.beats * beat, tr.vol);
  }
}

// Sounds that are due a little later. Each waits in a named slot: a newer one replaces it, and cancel() drops them.
export function delayedSounds(play) {
  const waiting = new Map();
  const cancel = (...slots) => { for (const s of slots.length ? slots : [...waiting.keys()]) { clearTimeout(waiting.get(s)); waiting.delete(s); } };
  const later = (name, ms, slot = name) => { cancel(slot); waiting.set(slot, setTimeout(() => { waiting.delete(slot); play(name); }, ms)); };
  return { later, cancel };
}

// The game's sound system. songs = { name: song }, fx = { name: (band, time, arg) => {} }
export function createSound({ key, songs, fx, musicLevel = 0.5, gap = 6 }) {
  let ctx = null, band, tunes, musicBus, fxBus, list = null, idx = 0, cur = null, timer = null, dipUntil = 0;
  const last = {};
  const read = k => { try { return localStorage.getItem(`${key}-${k}`) !== '0'; } catch { return true; } };
  const write = (k, on) => { try { localStorage.setItem(`${key}-${k}`, on ? '1' : '0'); } catch { /* private mode */ } };
  const on = { music: read('music'), fx: read('fx') };

  function init() {
    if (ctx) { if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -9; limit.ratio.value = 10;
    const out = ctx.createGain(); out.gain.value = 0.7; limit.connect(out); out.connect(ctx.destination); // browsers turn limited sound back up; this keeps it from clipping
    musicBus = ctx.createGain(); musicBus.gain.value = on.music ? musicLevel : 0; musicBus.connect(limit);
    fxBus = ctx.createGain(); fxBus.gain.value = on.fx ? 0.9 : 0; fxBus.connect(limit);
    tunes = makeBand(ctx, musicBus); band = makeBand(ctx, fxBus);
    timer = setInterval(tick, 120);
  }
  function tick() {
    if (!list || !on.music || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (!cur) cur = { song: songs[list[idx % list.length]], t0: now + 0.15, done: -1 };
    const len = songBeats(cur.song) * 60 / cur.song.bpm, to = now + 0.5 - cur.t0;
    if (to > cur.done) { schedule(tunes, cur.song, cur.t0, cur.done, to); cur.done = to; }
    if (now > cur.t0 + len + gap) { idx++; cur = null; }
  }
  // Which tunes to loop through. Asking for the same ones again changes nothing.
  function music(names) {
    const next = names ? [].concat(names) : null;
    if (String(next) === String(list)) return;
    list = next; idx = 0; cur = null;
    if (!ctx) return;
    // Fade the new tune in, staying low if a long effect is still sounding
    const g = musicBus.gain, t = ctx.currentTime, dip = on.music && dipUntil > t;
    g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.setValueAtTime(0, t + 0.55); g.linearRampToValueAtTime(on.music ? musicLevel * (dip ? 0.15 : 1) : 0, t + 0.9);
    if (dip) g.setTargetAtTime(musicLevel, Math.max(dipUntil, t + 0.9), 0.5);
  }
  // Hold the music low until the longest effect so far has finished, then bring it back
  function duck(now) { const g = musicBus.gain; g.cancelScheduledValues(now); g.setTargetAtTime(musicLevel * 0.15, now, 0.08); g.setTargetAtTime(musicLevel, dipUntil, 0.5); }
  function sfx(name, arg) {
    if (!ctx || !on.fx || ctx.state !== 'running' || !fx[name]) return;
    const now = ctx.currentTime; if (now - (last[name] ?? -1) < 0.05) return; last[name] = now;
    const dur = fx[name](band, now + 0.01, arg);
    // Long effects push the music down so both don't fight
    if (dur > 1) dipUntil = Math.max(dipUntil, now + dur);
    if (dur > 1 && on.music) duck(now);
  }
  function toggle(which) {
    on[which] = !on[which]; write(which, on[which]);
    if (ctx) { const g = (which === 'music' ? musicBus : fxBus).gain; g.cancelScheduledValues(0); g.setTargetAtTime(on[which] ? (which === 'music' ? musicLevel : 0.9) : 0, ctx.currentTime, 0.05); }
    if (which === 'music') cur = null;
    if (ctx && which === 'music' && on.music && dipUntil > ctx.currentTime) duck(ctx.currentTime);
    return on[which];
  }
  // Browsers only allow sound after a tap, and phones pause it when you leave the page
  for (const e of ['pointerdown', 'pointerup', 'keydown']) document.addEventListener(e, init, true);
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume().catch(() => {}); });
  return { music, sfx, toggle, on, get state() { return ctx ? ctx.state : 'off'; }, get playing() { return list && cur ? list[idx % list.length] : null; } };
}
