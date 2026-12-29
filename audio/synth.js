// The synth, and the big chords of Dune and Night city.
import { TAU, SIZE, HARM, bank, Osc, Filter, noise, Echo, table1 } from './dsp.js';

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
    this.bass = new Saws(bank, 55, 2, .008, 0); this.sub = new Osc(table1()); this.freq = 55; this.goal = 55; this.env = 0; this.acc = 0; this.pl = []; this.pads = []; this.key = ''; this.echo = new Echo(sr); this.pump = 0; this.lfo = 0; this.o = [0, 0]; this.rain = new Filter(5200, .6, sr); this.low = new Filter(140, .8, sr); this.bed = 0; this.drip = 0; this.w1 = new Filter(500, 1.6, sr); this.w2 = new Filter(5000, .8, sr); this.w3 = new Filter(5200, .7, sr); this.throat = new Saws(bank, 73.42, 2, .004, 0); this.wail = 293.7;
  }
  chord() { const m = this.m; if (m.freqs) return m.freqs; const at = (pc, lo) => 440 * 2 ** ((lo + ((pc - lo) % 12 + 12) % 12 - 69) / 12), p = m.pc; return [at(p[0], 45), at(p[1], 57), at(p[2], 57), at(p[0], 60), at(p[1], 69)]; }
  root() { return 440 * 2 ** ((33 + ((this.m.pc || [0])[0] - 33 % 12 + 24) % 12 - 69) / 12); }
  tick(s) {                                       // one sixteenth
    const c = this.chord(), S = this.m.sound; if (s % 4 === 0) this.pump = 1;
    if (S === 0) { const pat = [0, 0, 12, 0, 7, 0, 12, 10, 0, 12, 0, 3, 0, 7, 12, 0][s]; if (![3, 9, 14].includes(s)) { this.goal = this.root() * 2 ** ((pat === 3 || pat === 10 ? 0 : pat) / 12); this.env = 1; this.acc = [0, 4, 7, 10, 12].includes(s) ? 1 : .35; } }
    if (S === 1) { const up = [0, 1, 2, 3, 4, 3, 2, 1][s % 8]; this.pl.push({ f: c[up] * (s >= 8 ? 2 : 1), e: 1, o: new Osc(this.bank), q: new Osc(this.bank), l: new Filter(2000, 2, this.sr), pan: s % 2 ? .75 : .25 }); }
    if (S === 4 && s % 2 === 0 && Math.random() < .8) { const f = c[Math.random() * 5 | 0] * (Math.random() < .5 ? 2 : 4); this.pl.push({ f, e: 1, p: 0, pan: Math.random(), fm: 1 }); }
    if (S === 3 && s % 8 === 0) this.goal = this.root(); if (this.pl.length > 14) this.pl.shift();
  }
  desert(o, sr, dt, k8) {                          // throat singing under the drone, and a lone voice above it
    const m = this.m, G = this.gate, V = this.voc = (this.voc || 0) + ((m.on ? m.voice || 0 : 0) - (this.voc || 0)) * dt / .16, x = this.o; if (G < 1e-3) return;
    x[0] = x[1] = 0; this.throat.next(sr, 1 + .002 * Math.sin(TAU * 4.1 * this.t), x, .5); const d = (x[0] + x[1]) * .5, h = 73.42 * (6 + 5 * this.cut + 1.2 * Math.sin(this.t * .9)); if (!k8) { this.form[0][1].set(h, 22, sr); this.form[1][1].set(230, 2, sr); }
    const low = (this.form[0][1].run(d).band * .5 + this.form[1][1].run(d).low * .28) * G; o[0] += low; o[1] += low;
    if (V < 1e-3) { this.wail = m.sing || 293.7; return; }
    this.wail += ((m.sing || 293.7) - this.wail) * dt / .075; this.steady = Math.abs(this.wail / (m.sing || 293.7) - 1) < .01 ? Math.min(1, (this.steady || 0) + dt / .5) : 0;
    this.bass.f = this.wail; x[0] = x[1] = 0; this.bass.next(sr, 1 + (.004 + .013 * this.steady) * Math.sin(TAU * 5.4 * this.t) + .004 * Math.sin(TAU * 1.7 * this.t), x, .5); const s = (x[0] + x[1]) * .5 + noise() * .1, a = .5 + .5 * Math.sin(this.t * .8);
    if (!k8) { this.form[0][0].set(520 + 300 * a, 5, sr); this.form[1][0].set(1050 + 260 * a, 6, sr); this.form[2][0].set(2900, 7, sr); this.w3.set(5200, .7, sr); }
    const v = this.w3.run(this.form[0][0].run(s).band * 1.1 + this.form[1][0].run(s).band * .8 + this.form[2][0].run(s).band * .32 + s * .05).low * V * G * .95; o[0] += v; o[1] += v * .92; this.far = v;
  }
  next(o, bpm, busy) {
    const sr = this.sr, m = this.m, on = m.on ? 1 : 0, S = m.sound, dt = 1 / sr; o[0] = o[1] = 0; this.t += dt; const slow = S === 2 || S >= 5; this.gate += (on - this.gate) * dt / (on ? (S >= 6 ? .5 : slow ? .12 : .01) : (S >= 6 ? 1.1 : slow ? .35 : .08)); this.cut += (m.cut - this.cut) * dt * 14; this.wob += (m.wob - this.wob) * dt * 14;
    if (this.gate < 1e-4 && !on) { this.pos = 0; this.step = -1; if (!this.pl.length && !m.bed) { this.echo.run(o, 0, sr * 45 / bpm, .45, .4); return; } }
    if (on && S < 6) { this.pos += bpm * 4 / 60 * dt; const s = Math.floor(this.pos) % 16; if (s !== this.step) { this.step = s; this.tick(s); if (this.onstep) this.onstep(); } }
    this.pump -= this.pump * dt / .11; this.env -= this.env * dt / (.09 + .1 * this.acc); const k8 = this.n8 = ((this.n8 || 0) + 1) % 16;
    let send = 0;
    if (S === 0 && this.gate > 1e-3) {            // squelchy bass line
      this.freq += (this.goal - this.freq) * dt / .018; if (!k8) this.f[0].set(110 + 2600 * this.cut ** 2 + (500 + 4200 * this.cut) * this.env * (.4 + .6 * this.acc), 5 + 7 * this.cut, sr);
      this.bass.f = this.freq; const t = this.o; t[0] = t[1] = 0; this.bass.next(sr, 1, t, .5); let v = Math.tanh(this.f[0].run((t[0] + t[1]) * .5).low * (1.4 + 1.2 * this.wob)) * (.35 + .65 * Math.min(1, this.env * 3)) * this.gate; v = v * .46 + this.sub.next(this.freq, sr) * .16 * this.gate; o[0] += v; o[1] += v; send = v * .25;
    }
    if (S === 3 && this.gate > 1e-3) {            // growling bass; the wrist sets how fast it chews
      this.freq += (this.goal - this.freq) * dt / .03; const rate = bpm / 60 * [1, 2, 3, 4, 6][Math.min(4, this.wob * 5 | 0)]; this.lfo = (this.lfo + rate * dt) % 1; const w = .5 - .5 * Math.cos(TAU * this.lfo); if (!k8) { this.f[0].set(120 + (500 + 4200 * this.cut) * w * w, 3.5, sr); this.g[0].set(350 + 1700 * w * this.cut, 4, sr); }
      this.bass.f = this.freq; const t = this.o; t[0] = t[1] = 0; this.bass.next(sr, 1, t, .7); const x = (t[0] + t[1]) * .5, v = Math.tanh((this.f[0].run(x).low * 1.3 + this.g[0].run(x).band * .8) * 1.9) * .44 * this.gate + this.sub.next(this.freq, sr) * .24 * this.gate; o[0] += v; o[1] += v; send = v * .12;
    }
    for (let i = this.pl.length; i--;) {          // plucks and glass
      const p = this.pl[i]; let v; if (p.fm) { p.p = (p.p + p.f * dt) % 1; p.e -= p.e * dt / .9; v = Math.sin(TAU * p.p + (1 + 3 * this.cut) * p.e * p.e * Math.sin(TAU * p.p * 3.5)) * p.e * .3; } else { p.e -= p.e * dt / (.12 + .2 * this.cut); if (!k8) p.l.set(300 + (900 + 6500 * this.cut) * p.e, 2.2, sr); v = p.l.run(p.o.next(p.f, sr) + .6 * p.q.next(p.f * 1.007, sr)).low * Math.min(1, p.e * 1.5) * .3; }
      o[0] += v * (1 - p.pan) * 1.6; o[1] += v * p.pan * 1.6; send += v * .6; if (p.e < .002) this.pl.splice(i, 1);
    }
    if (S === 2 || S >= 5) {                       // pads: supersaw, choir and the Night city brass
      if (on && this.fresh) { this.fresh = false; const c = this.chord(), key = S + ':' + c.map(f => f | 0); if (key !== this.key) { this.key = key; for (const p of this.pads) p.on = 0; const n = S === 2 ? 5 : S === 5 ? 3 : 2; this.pads.push({ on: 1, e: 0, s: c.map(f => new Saws(this.bank, f, n, S === 2 ? .022 : .012, .9)) }); if (this.pads.length > 3) this.pads.shift(); } }
      const t = this.o; t[0] = t[1] = 0; const vib = 1 + (S === 6 ? .0035 : .002) * Math.sin(TAU * (S === 6 ? 4.6 : 5.1) * this.t) + (S === 6 ? .002 * Math.sin(TAU * .31 * this.t) : 0);
      for (let i = this.pads.length; i--;) { const p = this.pads[i]; p.e += ((p.on ? 1 : 0) - p.e) * dt / (p.on ? .05 : .3); if (!p.on && p.e < .003) { this.pads.splice(i, 1); continue; } if (this.gate > 1e-4) for (const s of p.s) s.next(sr, vib, t, .11 * p.e / Math.sqrt(s.n)); }
      const G = this.gate, duck = S === 2 ? 1 - .62 * this.pump : 1;
      if (S === 5) { const a = this.cut; for (let i = 0; i < 3; i++) for (let q = 0; q < 2; q++) { const b = this.form[i][q]; if (!k8) b.set(i === 0 ? 330 + 420 * a : i === 1 ? 800 + 420 * a : 2500 + 300 * a, 5, sr); o[q] += b.run(t[q]).band * (i === 0 ? 1.5 : i === 1 ? 1.1 : .5) * G; } }
      else { const c2 = S === 7 ? 130 + 2300 * (this.cut * G) ** 1.8 : S === 6 ? 180 + 5200 * (this.cut * G) ** 1.7 : 300 + 9000 * this.cut ** 1.6; for (let q = 0; q < 2; q++) { if (!k8) { this.f[q].set(c2, S === 6 ? 1.5 : .9, sr); this.g[q].set(c2 * 1.6, .7, sr); } o[q] += this.g[q].run(this.f[q].run(t[q]).low).low * G * duck * (S === 6 ? 2.1 : 1.9); } }
      send += (o[0] + o[1]) * .18;
    }
    if (S === 7) this.desert(o, sr, dt, k8);
    if (m.bed && S === 7) {                        // wind over sand
      this.bed += ((busy ? 1 : 0) - this.bed) * dt / .8; const gust = .5 + .3 * Math.sin(this.t * .43) + .2 * Math.sin(this.t * 1.13 + 2); if (!k8) { this.w1.set(320 + 700 * gust, 1.6, sr); this.w2.set(4200 + 2500 * gust, .8, sr); } const n = noise(), a = this.w1.run(n).band * .055 * gust, b = this.w2.run(n).band * .02 * gust * gust, p = .5 + .35 * Math.sin(this.t * .21);
      o[0] += (a + b * (1 - p) * 2) * this.bed; o[1] += (a + b * p * 2) * this.bed;
    } else if (m.bed) {                            // rain, distant traffic and a low electric hum
      this.bed += ((busy ? 1 : 0) - this.bed) * dt / .8; const n = noise(), r = this.rain.run(n).high * .03; if (Math.random() < 14 * dt) this.drip = .5 + Math.random() * .5; this.drip *= .9975; const d = this.drip * Math.sin(this.t * (9000 + 2500 * Math.sin(this.t * 3))) * .02, h = this.low.run(n).low * (.5 + .3 * Math.sin(this.t * .37)) * .5 + .03 * Math.sin(TAU * 73.4 * this.t) + .015 * Math.sin(TAU * 110.3 * this.t); o[0] += (r + h + d) * this.bed; o[1] += (r * .9 + h - d) * this.bed;
    }
    this.echo.run(o, send, sr * 45 / bpm, S === 6 ? .55 : .45, S === 0 ? .5 : .75);
  }
}
