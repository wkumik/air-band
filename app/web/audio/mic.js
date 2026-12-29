// The microphone: from the baton (sent in small pieces) or from this device. Cleans it up, and turns it into breath, robot, Voice or radio.
import { TAU, Filter, noise } from './dsp.js';

export class Mic {
  constructor(sr) {
    this.sr = sr; this.ring = new Float32Array(1 << 15); this.w = 0; this.r = 0; this.go = false; this.on = false; this.live = null;
    this.dc = new Filter(25, .7, sr); this.low = new Filter(160, .7, sr); this.hp = new Filter(110, .7, sr); this.top = new Filter(6800, .7, sr); this.blow = 0; this.env = 0; this.floor = .004; this.gate = 0; this.size = .05; this.breath = 0;
    const n = 15; this.bands = Array.from({ length: n }, (_, i) => { const f = 130 * (7000 / 130) ** (i / (n - 1)); return { a: new Filter(f, 5, sr), b: new Filter(f, 5, sr), e: 0 }; });
    this.tape = new Float32Array(1 << 14); this.tw = 0; this.ph = [0, 0, 0]; this.r1 = new Filter(500, .8, sr); this.r2 = new Filter(2700, .9, sr); this.deep = new Filter(2600, .7, sr);
  }
  set(on) { this.on = on; this.go = false; this.w = this.r = 0; this.gate = 0; this.breath = 0; this.blow = 0; }
  push(x, rate) { this.step = rate / this.sr; for (const v of x) this.ring[this.w++ & 32767] = v; if (this.w - this.r > rate * .2) this.r = this.w - rate * .05; }      // too far behind: catch up
  raw(i) {
    if (this.live) return this.live[i] || 0; const have = this.w - this.r; if (!this.go) { if (have < 700) return 0; this.go = true; } if (have < 3) { this.go = false; return 0; }       // wait for ~45 ms, so the radio's hiccups can't be heard
    const j = Math.floor(this.r), f = this.r - j, v = this.ring[j & 32767] * (1 - f) + this.ring[(j + 1) & 32767] * f; this.r += this.step; return v;
  }
  next(i) {                                        // a clean, even voice; silence when nobody speaks
    const dt = 1 / this.sr, x = this.dc.run(this.raw(i)).high, l = Math.abs(this.low.run(x).low); this.blow += (l - this.blow) * dt / (l > this.blow ? .01 : .12); this.breath = Math.max(0, Math.min(1, (this.blow - .03) / .12));
    const y = this.top.run(this.hp.run(x).high).low, a = Math.abs(y); this.env += (a - this.env) * dt / (a > this.env ? .004 : .07); this.floor += (this.env - this.floor) * dt / (this.env < this.floor ? .15 : 9); const open = this.env > Math.max(.0035, this.floor * 2.6);
    this.gate += ((open ? 1 : 0) - this.gate) * dt / (open ? .008 : .12); if (open) this.size += (this.env - this.size) * dt / (this.env > this.size ? .03 : .8); return y * this.gate * Math.min(30, .16 / Math.max(this.size, .004));
  }
  robot(v, carrier) { const c = carrier + noise() * .05, k = 1 / (this.sr * .012); let s = 0; for (const b of this.bands) { const m = Math.abs(b.a.run(v).band); b.e += (m - b.e) * k; s += b.b.run(c).band * b.e; } return s * 26; }
  shift(v, i, rate) {                              // two heads reading a short tape, slower than it was written
    const len = .055 * this.sr; this.ph[i] = (this.ph[i] + (1 - rate) / len) % 1; let s = 0; for (const h of [0, .5]) { const p = (this.ph[i] + h) % 1, at = this.tw - 2 - p * len, j = Math.floor(at), f = at - j; s += (this.tape[j & 16383] * (1 - f) + this.tape[(j + 1) & 16383] * f) * Math.sin(Math.PI * p) ** 2; } return s;
  }
  voice(v) { this.tape[this.tw++ & 16383] = v; this.t = (this.t || 0) + 1 / this.sr; const s = this.shift(v, 0, .74) + .9 * this.shift(v, 1, .5) + .3 * this.shift(v, 2, 1.12); return Math.tanh(this.deep.run(s).low * 3.2) * .62; }
  radio(v) { const x = this.r2.run(this.r1.run(v).high).low; return Math.tanh(x * 7) * .4 + noise() * .012 * this.gate; }
}
export const micUse = { bagpipes: 'breath', synth: 'robot', dune: 'voice', night: 'radio' };
