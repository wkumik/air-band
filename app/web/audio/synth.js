// The synth.
import { TAU, SIZE, HARM, Osc, Filter, Echo, table1 } from './dsp.js';
import { Drums, Wave } from './synthwave.js';

export class Saws {              // a small stack of detuned saws, stereo, in one tight loop
  constructor(bank, f, n, spread, pan) {
    this.bank = bank; this.f = f; this.n = n; this.p = new Float64Array(n); this.d = new Float64Array(n); this.gl = new Float64Array(n); this.gr = new Float64Array(n); this.c = 0; this.w = bank[0];
    for (let i = 0; i < n; i++) { this.p[i] = Math.random(); this.d[i] = 1 + (n > 1 ? (i / (n - 1) - .5) * spread : 0); const q = n > 1 ? .5 + (i % 2 ? 1 : -1) * pan * .5 * (i + 1) / n : .5; this.gl[i] = (1 - q) * 2; this.gr[i] = q * 2; }
  }
  next(sr, bend, o, g) {
    if (--this.c <= 0) { this.c = 64; let k = 0; while (k < HARM.length - 1 && HARM[k + 1] * this.f < 0.33 * sr) k++; this.w = this.bank[k]; }
    const w = this.w, P = this.p, D = this.d, s = this.f * bend / sr; let l = 0, r = 0;
    for (let i = 0; i < this.n; i++) { let p = P[i] + s * D[i]; if (p >= 1) p -= 1; P[i] = p; const x = p * SIZE, j = x | 0, a = w[j], v = a + (w[j + 1] - a) * (x - j); l += v * this.gl[i]; r += v * this.gr[i]; }
    o[0] += l * g; o[1] += r * g;
  }
}
export class Synth {
  constructor(sr, bank) {
    this.sr = sr; this.bank = bank; this.m = { sound: 0, on: false, cut: .5, wob: 0, pc: [0, 4, 7] }; this.gate = 0; this.t = 0; this.pos = 0; this.step = -1; this.cut = .5; this.wob = 0; this.f = [0, 1].map(() => new Filter(800, .7, sr)); this.g = [0, 1].map(() => new Filter(800, .7, sr)); this.form = [0, 1, 2].map(() => [new Filter(600, 6, sr), new Filter(600, 6, sr)]);
    this.bass = new Saws(bank, 55, 2, .008, 0); this.sub = new Osc(table1()); this.freq = 55; this.goal = 55; this.env = 0; this.acc = 0; this.pl = []; this.pads = []; this.key = ''; this.echo = new Echo(sr); this.pump = 0; this.lfo = 0; this.o = [0, 0]; this.pull = 1; this.chop = 0; this.beatN = 0; this.drums = new Drums(sr); this.wave = new Wave(sr, bank, this.drums);
  }
  chord() { const m = this.m; if (m.freqs) return m.freqs; const at = (pc, lo) => 440 * 2 ** ((lo + ((pc - lo) % 12 + 12) % 12 - 69) / 12), p = m.pc; return [at(p[0], 45), at(p[1], 57), at(p[2], 57), at(p[0], 60), at(p[1], 69)]; }
  root() { return 440 * 2 ** ((33 + ((this.m.pc || [0])[0] - 33 % 12 + 24) % 12 - 69) / 12); }
  hit(kind, bpm) {                                // a strike or a swing of the stick
    if (kind === 'fill') { if (this.m.sound === 6 && this.gate > .3) this.wave.fill = 8; else { this.drums.hit('boom', .9); this.drums.hit('crash', .7); } } else this.drums.hit('riser', .8, 60 / bpm * 4);
  }
  tick(s, bpm) {                                  // one sixteenth
    const c = this.chord(), S = this.m.sound; if (S === 6) { this.wave.tick(s, this.m, c, this.root(), bpm); return; } if (s % 4 === 0) this.pump = 1;
    if (S === 0) { const pat = [0, 0, 12, 0, 7, 0, 12, 10, 0, 12, 0, 3, 0, 7, 12, 0][s]; if (![3, 9, 14].includes(s)) { this.goal = this.root() * 2 ** ((pat === 3 || pat === 10 ? 0 : pat) / 12); this.env = 1; this.acc = [0, 4, 7, 10, 12].includes(s) ? 1 : .35; } }
    if (S === 1) { const up = [0, 1, 2, 3, 4, 3, 2, 1][s % 8]; this.pl.push({ f: c[up] * (s >= 8 ? 2 : 1), e: 1, o: new Osc(this.bank), q: new Osc(this.bank), l: new Filter(2000, 2, this.sr), pan: s % 2 ? .75 : .25 }); }
    if (S === 4 && s % 2 === 0 && Math.random() < .8) { const f = c[Math.random() * 5 | 0] * (Math.random() < .5 ? 2 : 4); this.pl.push({ f, e: 1, p: 0, pan: Math.random(), fm: 1 }); }
    if (S === 3 && s % 8 === 0) this.goal = this.root(); if (this.pl.length > 14) this.pl.shift();
  }
  next(o, bpm) {
    const sr = this.sr, m = this.m, on = m.on ? 1 : 0, S = m.sound, dt = 1 / sr; o[0] = o[1] = 0; this.t += dt; const slow = S === 2 || S >= 5; this.gate += (on - this.gate) * dt / (on ? (slow ? .12 : .01) : (slow ? .35 : .08));
    // the wrist: one way chops the sound into pieces, the other way drags the pitch down like a slowing tape
    const turn = m.turn || 0; this.pull += (2 ** (Math.min(0, turn) * 7 / 12) - this.pull) * dt / .05; m.pull = this.pull; this.chop += (Math.max(0, turn) - this.chop) * dt / .04;
    this.cut += (m.cut - this.cut) * dt * 14; this.wob += (m.wob - this.wob) * dt * 14;
    if (this.gate < 1e-4 && !on) { this.pos = 0; this.step = -1; if (!this.pl.length && !this.drums.on.length) { this.echo.run(o, 0, sr * 45 / bpm, .45, .4); return; } }
    if (on) { this.pos += bpm * 4 / 60 * dt; const s = Math.floor(this.pos) % 16; if (s !== this.step) { this.step = s; this.tick(s, bpm); if (this.onstep) this.onstep(); } }
    this.pump -= this.pump * dt / .11; this.env -= this.env * dt / (.09 + .1 * this.acc); const k8 = this.n8 = ((this.n8 || 0) + 1) % 16;
    let send = 0; if (S === 6 && this.gate > 1e-3) send = this.wave.next(o, m, this.chord(), this.gate, this.cut);
    if (S === 0 && this.gate > 1e-3) {            // squelchy bass line
      this.freq += (this.goal - this.freq) * dt / .018; if (!k8) this.f[0].set(110 + 2600 * this.cut ** 2 + (500 + 4200 * this.cut) * this.env * (.4 + .6 * this.acc), 5 + 7 * this.cut, sr);
      this.bass.f = this.freq; const t = this.o; t[0] = t[1] = 0; this.bass.next(sr, this.pull, t, .5); let v = Math.tanh(this.f[0].run((t[0] + t[1]) * .5).low * (1.4 + 1.2 * this.wob)) * (.35 + .65 * Math.min(1, this.env * 3)) * this.gate; v = v * .46 + this.sub.next(this.freq * this.pull, sr) * .16 * this.gate; o[0] += v; o[1] += v; send = v * .25;
    }
    if (S === 3 && this.gate > 1e-3) {            // growling bass; the wrist sets how fast it chews
      this.freq += (this.goal - this.freq) * dt / .03; const rate = bpm / 60 * [1, 2, 3, 4, 6][Math.min(4, this.wob * 5 | 0)]; this.lfo = (this.lfo + rate * dt) % 1; const w = .5 - .5 * Math.cos(TAU * this.lfo); if (!k8) { this.f[0].set(120 + (500 + 4200 * this.cut) * w * w, 3.5, sr); this.g[0].set(350 + 1700 * w * this.cut, 4, sr); }
      this.bass.f = this.freq; const t = this.o; t[0] = t[1] = 0; this.bass.next(sr, this.pull, t, .7); const x = (t[0] + t[1]) * .5, v = Math.tanh((this.f[0].run(x).low * 1.3 + this.g[0].run(x).band * .8) * 1.9) * .44 * this.gate + this.sub.next(this.freq * this.pull, sr) * .24 * this.gate; o[0] += v; o[1] += v; send = v * .12;
    }
    for (let i = this.pl.length; i--;) {          // plucks and glass
      const p = this.pl[i]; let v; if (p.fm) { p.p = (p.p + p.f * this.pull * dt) % 1; p.e -= p.e * dt / .9; v = Math.sin(TAU * p.p + (1 + 3 * this.cut) * p.e * p.e * Math.sin(TAU * p.p * 3.5)) * p.e * .3; } else { p.e -= p.e * dt / (.12 + .2 * this.cut); if (!k8) p.l.set(300 + (900 + 6500 * this.cut) * p.e, 2.2, sr); v = p.l.run(p.o.next(p.f * this.pull, sr) + .6 * p.q.next(p.f * 1.007 * this.pull, sr)).low * Math.min(1, p.e * 1.5) * .3; }
      o[0] += v * (1 - p.pan) * 1.6; o[1] += v * p.pan * 1.6; send += v * .6; if (p.e < .002) this.pl.splice(i, 1);
    }
    if (S === 2 || S === 5) {                      // pads: supersaw and choir
      if (on && this.fresh) { this.fresh = false; const c = this.chord(), key = S + ':' + c.map(f => f | 0); if (key !== this.key) { this.key = key; for (const p of this.pads) p.on = 0; const n = S === 2 ? 5 : S === 5 ? 3 : 2; this.pads.push({ on: 1, e: 0, s: c.map(f => new Saws(this.bank, f, n, S === 2 ? .022 : .012, .9)) }); if (this.pads.length > 3) this.pads.shift(); } }
      const t = this.o; t[0] = t[1] = 0; const vib = this.pull * (1 + .002 * Math.sin(TAU * 5.1 * this.t));
      for (let i = this.pads.length; i--;) { const p = this.pads[i]; p.e += ((p.on ? 1 : 0) - p.e) * dt / (p.on ? .05 : .3); if (!p.on && p.e < .003) { this.pads.splice(i, 1); continue; } if (this.gate > 1e-4) for (const s of p.s) s.next(sr, vib, t, .11 * p.e / Math.sqrt(s.n)); }
      const G = this.gate, duck = S === 2 ? 1 - .62 * this.pump : 1;
      if (S === 5) { const a = this.cut; for (let i = 0; i < 3; i++) for (let q = 0; q < 2; q++) { const b = this.form[i][q]; if (!k8) b.set(i === 0 ? 330 + 420 * a : i === 1 ? 800 + 420 * a : 2500 + 300 * a, 5, sr); o[q] += b.run(t[q]).band * (i === 0 ? 1.5 : i === 1 ? 1.1 : .5) * G; } }
      else { const c2 = 300 + 9000 * this.cut ** 1.6; for (let q = 0; q < 2; q++) { if (!k8) { this.f[q].set(c2, .9, sr); this.g[q].set(c2 * 1.6, .7, sr); } o[q] += this.g[q].run(this.f[q].run(t[q]).low).low * G * duck * 1.9; } }
      send += (o[0] + o[1]) * .18;
    }
    if (this.chop > .01 && S !== 3) { const n = this.chop > .6 ? 2 : 1, w = (this.pos * n) % 1, g = 1 - Math.min(1, this.chop * 1.6) * (w < .5 ? 0 : Math.min(1, (w - .5) * 12)) * (S === 6 ? .85 : 1); this.cg = (this.cg ?? 1) + (g - (this.cg ?? 1)) * dt / .002; o[0] *= this.cg; o[1] *= this.cg; }
    send += this.drums.next(o) * .5;
    this.echo.run(o, send, sr * 45 / bpm, S === 6 ? .4 : .45, S === 0 ? .5 : .75);
  }
}
