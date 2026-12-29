// Sounds that ring by themselves: recordings, and the synthesised stand-ins used until the recordings load.
import { TAU, Filter, noise, read, soft } from './dsp.js';

export class Pluck {           // Karplus-Strong string
  constructor(f, v, sr) {
    const len = sr / f - 0.5, n = Math.max(2, Math.floor(len));
    this.buf = new Float32Array(n + 1); this.n = n; this.frac = len - n; this.i = 0; this.last = 0; this.ap = 0; this.age = 0;
    let s = 0; const soft = 0.35 + 0.45 * v;
    for (let i = 0; i < n; i++) { s += soft * (noise() - s); this.buf[i] = s * v; }
    this.loss = Math.pow(0.001, 1 / (f * 3.2)); this.max = sr * 4;
  }
  next() {
    const x = this.buf[this.i], y = this.loss * (0.5 * x + 0.5 * this.last); this.last = x;
    const c = (1 - this.frac) / (1 + this.frac), o = c * (y - this.ap) + (this.px || 0); this.px = y; this.ap = o;
    this.buf[this.i] = o; this.i = (this.i + 1) % this.n;
    this.done = ++this.age > this.max; return x * 1.6;
  }
}
export class Modal {           // a struck piece of metal: a few decaying sine waves
  constructor(f, v, modes, sr) {
    this.m = modes.map(([r, a, d]) => ({ c: 2 * Math.cos(TAU * f * r / sr) , y1: 0, y2: -Math.sin(TAU * f * r / sr) * a * v, k: Math.exp(-1 / (d * sr)) })).filter((_, i) => f * modes[i][0] < sr * 0.45);
    this.age = 0; this.max = sr * 6; this.click = v * 0.25;
  }
  next() {
    let s = 0;
    for (const m of this.m) { const y = m.k * m.c * m.y1 - m.k * m.k * m.y2; m.y2 = m.y1; m.y1 = y; s += y; }
    if (this.click > 1e-4) { s += noise() * this.click; this.click *= 0.985; }
    this.done = ++this.age > this.max; return s * Math.min(1, this.age / 40);
  }
}
export class Drum {
  constructor(kind, v, sr) { this.kind = kind; this.v = v; this.sr = sr; this.t = 0; this.p = 0; this.f = new Filter(kind === 'snare' ? 1800 : kind === 'crash' ? 5000 : 7500, 0.8, sr); this.life = { kick: .5, tom: .7, floor: .9, ride: 2, tick: .05, snare: .4, hat: .15, crash: 2.5, clash: 1.2 }[kind]; }
  next() {
    const t = this.t += 1 / this.sr, e = d => Math.exp(-t / d); this.done = t > this.life;
    if (this.kind === 'kick') { this.p += (52 + 150 * e(.035)) / this.sr; return this.v * (1.5 * Math.sin(TAU * this.p) * e(.13) + noise() * .4 * e(.004)); }
    if (this.kind === 'tom' || this.kind === 'floor') { this.p += (118 + 90 * e(.05)) * (this.kind === 'floor' ? .62 : 1) / this.sr; return this.v * (1.3 * Math.sin(TAU * this.p) * e(.2) + noise() * .25 * e(.006)); }
    if (this.kind === 'tick') return this.v * Math.sin(TAU * 1500 * t) * e(.008);
    if (this.kind === 'snare') { this.p += (185 + 60 * e(.02)) / this.sr; return this.v * (.7 * Math.sin(TAU * this.p) * e(.06) + 1.1 * this.f.run(noise()).high * e(.09)); }
    if (this.kind === 'hat') return this.v * .8 * this.f.run(noise()).high * e(.03);
    if (this.kind === 'ride') { let m = 0; for (const f of [2217, 3361, 4729, 5923]) m += Math.sin(TAU * f * t); return this.v * (this.f.run(noise()).high * (.25 * e(.4) + .5 * e(.01)) + m * .09 * e(.55)); }
    if (this.kind === 'crash') { let m = 0; for (const f of [3127, 4211, 5393, 6841]) m += Math.sign(Math.sin(TAU * f * t)); return this.v * this.f.run(noise() * .9 + m * .12).high * e(.6); }
    // clash: a thump, a sheet of sparks and two falling metallic tones
    this.p += (70 + 160 * e(.03)) / this.sr; this.q = (this.q || 0) + (640 + 900 * e(.12)) / this.sr; if (Math.random() < 90 * e(.35) / this.sr * 6) this.spark = 1; this.spark = (this.spark || 0) * .9965;
    return this.v * (1.1 * Math.sin(TAU * this.p) * e(.1) + .9 * noise() * e(.02) + .55 * Math.sin(TAU * this.q + 2.5 * Math.sin(TAU * this.q * 2.76)) * e(.22) + this.f.run(noise()).high * (.5 * e(.16) + .55 * this.spark * e(.5)));
  }
}
export class Shot {              // a recorded hit or pluck
  constructor(pack, s, rate, gain) { this.wide = true; this.c = pack.ch; this.s = s; this.r = rate; this.g = gain; this.p = 0; this.cut = 0; this.e = 1; }
  next(o) {
    const i = this.p | 0, x = this.p - i, s = this.s; if (this.cut) { this.e -= this.cut; if (this.e <= 0) { this.done = true; return; } }
    const g = this.g * this.e, l = read(this.c[0], s.at, i, x, s.n - 1) * g; const q = this.c[1] ? read(this.c[1], s.at, i, x, s.n - 1) * g : l; o[0] += this.flip ? q : l; o[1] += this.flip ? l : q;
    this.p += this.r; this.done = this.p >= s.n - 1;
  }
}
export class Held {              // a recorded note that lasts as long as you play it
  constructor(pack, s, freq, amp, skip, rise, sr) { this.c = pack.ch[0]; this.s = s; this.f = freq; this.r = freq / s.f; this.g = amp * s.g; this.amp = amp; this.p = skip; this.e = 0; this.to = 1; this.k = 1 / (rise * sr); }
  end(sec, sr) { this.to = 0; this.k = 1 / (sec * sr); }
  next(bend) {
    this.e += this.to ? Math.min(this.k, 1 - this.e) : -Math.min(this.k, this.e); if (!this.to && this.e <= 0) { this.done = true; return 0; }
    const s = this.s, i = this.p | 0, v = read(this.c, s.at, i, this.p - i, s.b - 1); this.p += this.r * bend; if (this.p >= s.b - 2) this.p -= s.b - s.a;
    return this.e >= 1 ? v * this.g : v * this.g * Math.sin(this.e * Math.PI / 2);
  }
}
export const SEAT = { violin: .28, viola: .42, celli: .68, bass: .78, horn: .36, flute: .46, trumpet: .6, timpani: .52 }, LOUD = { violin: .8, viola: .55, celli: .75, bass: .8, horn: .55, flute: .5, trumpet: .5, timpani: .7 };
export class Player {            // one orchestra note with its own length, seat and brightness
  constructor(held, part, vel, sec, sr) { this.wide = true; this.h = held; this.r = 1; this.left = sec * sr; this.pan = SEAT[part] ?? .5; this.g = (LOUD[part] || .6) * (.25 + .75 * vel) ; this.k = Math.min(1, .06 + .7 * vel * vel); this.l = 0; this.sr = sr; }
  next(o) { if (this.left-- === 0) this.h.end(.22, this.sr); const x = this.h.next(1); this.l += (x - this.l) * this.k; const v = this.l * this.g; o[0] += v * Math.min(1, 2 - 2 * this.pan) ; o[1] += v * Math.min(1, 2 * this.pan); this.done = this.h.done; }
}
export const PAN = [[1, 1, 1.6], [2, .55, 1.1], [3, .32, .7], [4.1, .08, .25], [5.4, .05, .15]];
