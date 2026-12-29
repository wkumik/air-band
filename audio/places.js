// Dune and Night city. Everything here is a recording: beds to hold, a singer to lead, and one-shots played by the engine.
import { TAU, Filter } from './dsp.js';
import { Held } from './voices.js';

class Bed {                      // a stereo loop that never stops, only gets louder and quieter
  constructor(pack, s) { this.c = pack.ch; this.s = s; this.p = 0; this.g = 0; }
  next(o, g) { const i = this.s.at + this.p; o[0] += this.c[0][i] * g; o[1] += (this.c[1] || this.c[0])[i] * g; if (++this.p >= this.s.n) this.p = 0; }
}
class Slide {                    // the singer moving from one note to the next, as he really sang it
  constructor(pack, s, f, sr) { this.h = new Held(pack, { ...s, a: 0, b: s.n, g: 1 }, f, 1, 0, .03, sr); this.left = s.n / this.h.r - .14 * sr; this.f = f; }
  end(sec, sr) { this.h.end(sec, sr); }
  next(b) { this.left -= b; const v = this.h.next(b); this.done = this.h.done; return v; }
}
export class Place {
  constructor(sr) { this.sr = sr; this.f = [0, 1, 2, 3].map(() => new Filter(800, .8, sr)); this.t = [0, 0]; this.stop(); }
  stop() { this.id = ''; this.m = { on: false, cut: 0 }; this.gate = 0; this.cut = 0; this.air = 0; this.voice = 0; this.sung = []; this.now = null; this.pads = []; this.key = ''; this.time = 0; this.n = 0; this.steady = 0; this.beds = null; }
  use(id, pack) {
    this.id = id; this.pack = pack; const get = k => pack.list.filter(s => s.kind === k).map(s => new Bed(pack, s));
    this.beds = id === 'dune' ? { dark: get('dark'), bright: get('bright'), air: get('wind') } : { air: get('rain') };
  }
  next(o, busy) {
    const m = this.m, sr = this.sr, dt = 1 / sr, k8 = this.n = (this.n + 1) % 16, t = this.t; o[0] = o[1] = 0; this.time += dt;
    this.gate += ((m.on ? 1 : 0) - this.gate) * dt / (m.on ? .45 : 1); this.cut += (m.cut - this.cut) * dt * 9; this.air += ((busy ? 1 : 0) - this.air) * dt / .8;
    const G = this.gate, open = this.cut * G; if (!k8) { const c = this.id === 'dune' ? 350 + 9000 * open ** 2 : 190 + 7000 * open ** 1.7; for (const f of this.f) f.set(c, this.id === 'dune' ? .75 : 1.05, sr); }
    if (this.air > 1e-3) { const gust = this.id === 'dune' ? .5 + .3 * Math.sin(this.time * .43) + .2 * Math.sin(this.time * 1.13 + 2) : .8; for (const b of this.beds.air) b.next(o, this.air * gust * .5); }
    if (this.id === 'dune') this.desert(o, m, dt, G, t); else this.city(o, m, dt, G, t);
  }
  desert(o, m, dt, G, t) {
    const { dark, bright } = this.beds; t[0] = t[1] = 0;
    for (let c = 0; c < dark.length; c++) {
      const a = dark[c], b = bright[c]; a.g += ((c === (m.chord || 0) ? 1 : 0) - a.g) * dt / .5; const g = a.g * G; if (g < 1e-4) continue;
      a.next(o, g * .85); b.next(t, g * this.cut ** 1.3 * 1.5);
    }
    for (let q = 0; q < 2; q++) o[q] += this.f[q].run(t[q]).low;
    // the lone voice
    const sr = this.sr, V = this.voice += ((m.on ? m.voice || 0 : 0) - this.voice) * dt / .16; if (V < 1e-3) { this.sung.length = 0; this.now = null; return; }
    const list = this.pack.list; if (m.note !== this.now) {
      const f = 440 * 2 ** ((m.note - 69) / 12), s = this.sung.length && list.find(s => s.kind === 'slide' && s.m === m.note && s.was === this.now); for (const v of this.sung) v.end(.07, sr);
      this.sung.push(s ? new Slide(this.pack, s, f, sr) : this.hold(m.note, this.sung.length ? .07 : .15)); this.now = m.note; this.steady = 0;
    }
    this.steady = Math.min(1, this.steady + dt / 1.2); const vib = 1 + .008 * this.steady ** 2 * Math.sin(TAU * 5.3 * this.time) + .003 * Math.sin(TAU * .9 * this.time); let x = 0;
    for (let i = this.sung.length; i--;) { const v = this.sung[i]; x += v.next(vib); if (v.left <= 0 && !v.over) { v.over = true; v.end(.14, sr); if (v.f === 440 * 2 ** ((this.now - 69) / 12)) this.sung.push(this.hold(this.now, .14)); } if (v.done) this.sung.splice(i, 1); }
    x *= V * 1.25; o[0] += x; o[1] += x;
  }
  hold(note, rise) { const s = this.pack.list.find(s => s.kind === 'sing' && s.m === note) || this.pack.list.find(s => s.kind === 'sing'); return new Held(this.pack, s, 440 * 2 ** ((note - 69) / 12), 1, .2 * this.sr, rise, this.sr); }
  city(o, m, dt, G, t) {                           // the Roland's own notes, two to a voice, through a slow filter
    const sr = this.sr; if (m.on && m.freqs && m.freqs.join() !== this.key) {
      this.key = m.freqs.join(); for (const p of this.pads) p.h.end(.6, sr); const list = this.pack.list.filter(s => s.kind === 'pad');
      [m.freqs[0] / 2, ...m.freqs].forEach((f, i) => { const s = list.reduce((a, b) => Math.abs(Math.log2(b.f / f)) < Math.abs(Math.log2(a.f / f)) ? b : a); for (const d of [-1, 1]) { const h = new Held(this.pack, s, f, i ? .3 : .42, Math.random() * (s.b - s.a) + s.a, .3, sr); h.r *= 1 + d * .0035; this.pads.push({ h, l: .5 - d * .38, r: .5 + d * .38 }); } });
    }
    if (G < 1e-4) { this.pads.length = 0; this.key = ''; return; }
    t[0] = t[1] = 0; const vib = 1 + .0025 * Math.sin(TAU * 4.6 * this.time) + .0015 * Math.sin(TAU * .31 * this.time);
    for (let i = this.pads.length; i--;) { const p = this.pads[i], v = p.h.next(vib); t[0] += v * p.l; t[1] += v * p.r; if (p.h.done) this.pads.splice(i, 1); }
    for (let q = 0; q < 2; q++) o[q] += this.f[q + 2].run(this.f[q].run(t[q]).low).low * G * 1.5;
  }
}
