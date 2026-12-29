// The microphone: silence stays silent, speech gets through, only a blow fills the bagpipes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Mic } from '../app/web/audio/mic.js';
const hear = wave => { const m = new Mic(48000); m.set(true); let loud = 0, breath = 0, n = 0; for (let k = 0; k < 100; k++) { m.push(Float32Array.from({ length: 320 }, () => wave(n++ / 16000)), 16000); for (let i = 0; i < 960; i++) { const v = m.voice(m.next(0)); assert.ok(Number.isFinite(v)); loud = Math.max(loud, Math.abs(v)); breath = Math.max(breath, m.breath); } } return { loud, breath }; };
test('a quiet room makes no sound', () => { const { loud, breath } = hear(() => (Math.random() - .5) * .004); assert.ok(loud < .02 && breath === 0, `${loud}`); });
test('speech gets through and is no breath', () => { const { loud, breath } = hear(t => t % .6 < .3 ? .05 * Math.sin(t * 2 * Math.PI * 300) + .03 * Math.sin(t * 2 * Math.PI * 900) : 0); assert.ok(loud > .2); assert.ok(breath < .1); });
test('blowing is breath', () => { let l = 0; assert.ok(hear(() => { l += (Math.random() - .5 - l) * .05; return l * 2; }).breath > .5); });
