// Plays every instrument with made-up stick movements. Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Gestures } from '../app/web/play/gestures.js';
import { Players, KIT } from '../app/web/play/players.js';
import { Score } from '../app/web/play/score.js';
import { Engine } from '../app/web/audio/engine.js';
import { INST } from '../app/web/instruments.js';

const MS = 10.67, RATE = 48000, RAD = Math.PI / 180;

// Moves the stick along pose(seconds) = [pitch, heading, roll] and returns every message with its time.
function perform(id, seconds, pose, each = () => {}) {
  const g = new Gestures(), P = new Players(), out = []; P.start(id, g);
  let was = pose(0);
  for (let i = 1; i * MS < seconds * 1000; i++) {
    const s = i * MS / 1000, now = pose(s), k = 1000 / MS, dp = (now[0] - was[0]) * k, dh = (now[1] - was[1]) * k, dr = (now[2] - was[2]) * k; was = now;
    const sp = Math.sin(now[0] * RAD), cp = Math.cos(now[0] * RAD), cr = Math.cos(now[2] * RAD), sr = Math.sin(now[2] * RAD);
    const x = dr + dh * sp, y = -dp * cr + dh * cp * sr, z = dp * sr + dh * cp * cr;          // what the gyro on the board would read
    const list = P.update(g, g.update([now[0], now[2], Math.hypot(x, y, z), 0, x, y, z, 1], i * MS));
    for (const m of list) out.push({ s, ...m });
    each(list, P);
  }
  return out;
}
const beating = (hz, size) => s => [size * Math.cos(2 * Math.PI * hz * s), 0, 0];

test('a downward strike plays the drum the stick is pointing at', () => {
  for (const [name, { h, p }] of Object.entries(KIT)) {
    const strike = s => { const k = Math.min(1, s / .7), turn = [p + 40, h]; return s < .7 ? [turn[0] * k, turn[1] * k, 0] : s < 1 ? [turn[0], turn[1], 0] : [turn[0] - 40 * Math.min(1, (s - 1) / .09), turn[1], 0]; };
    const hits = perform('drums', 1.6, strike).filter(m => m.hit && m.s > .95);
    assert.deepEqual(hits.map(m => m.hit), [name]);
  }
});

test('the orchestra plays one beat per downbeat, on time', () => {
  for (const hz of [1, 1.5, 2]) {
    const beats = perform('orchestra', 8, beating(hz, 22)).filter(m => m.glow?.includes('beat'));
    assert.ok(Math.abs(beats.length - 8 * hz) <= 1, `${beats.length} beats at ${hz} Hz`);
    for (const b of beats) { const bottom = (Math.round(b.s * hz - .5) + .5) / hz; assert.ok(b.s - bottom < .03 && b.s - bottom > -.12, `beat ${((b.s - bottom) * 1000).toFixed(0)} ms from the bottom`); }
  }
});

test('a resting stick is silent', () => {
  for (const { id } of INST) {
    const loud = perform(id, 2, () => [0, 0, 0]).filter(m => m.hit || m.note || m.strum || m.fx || m.syn?.on && id !== 'synth');
    assert.deepEqual(loud, [], id);
  }
});

test('every piece has notes the engine can play', () => {
  for (const piece of Score) for (const n of piece.beats.flat()) assert.ok(n.m > 20 && n.m < 100 && n.at >= 0 && n.at < 1 && n.dur > 0, piece.name);
});

test('every instrument makes a clean sound without its recordings', () => {
  const L = new Float32Array(512), R = new Float32Array(512);
  for (const { id } of INST) {
    if (id === 'dune' || id === 'night') continue;                    // these are nothing but recordings
    const e = new Engine(RATE); e.message({ inst: id }); let peak = 0, bad = 0;
    perform(id, 4, s => [28 * Math.sin(s * 9), 30 * Math.sin(s * 2.3), 40 * Math.sin(s * 1.1)], list => {
      list.forEach(m => e.message(m)); e.render(L, R); for (const v of L) { if (!Number.isFinite(v)) bad++; peak = Math.max(peak, Math.abs(v)); }
    });
    assert.equal(bad, 0, id); assert.ok(peak > .05 && peak <= 1, `${id} peaks at ${peak}`);
  }
});
