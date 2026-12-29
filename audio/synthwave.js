// A synthwave band that follows the stick: drums, bass, arpeggio, pads and a lead, all in step.
import { TAU, Osc, Filter, noise, table1 } from './dsp.js';
import { Saws } from './synth.js';

const near = (a, b, x) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const TUNE = [[0, 2, 5], [6, 1, 3], [10, 3, 5], [16, 2, 9], [26, 1, 3], [29, 0, 3]];            // step, chord note, length: a slow line over two bars
export class Drums {              // the drum machine
  constructor(sr) { this.sr = sr; this.on = []; this.sine = new Osc(table1()); }
  hit(kind, v, f = 0) { if (this.on.length > 14) this.on.shift(); this.on.push({ kind, v, f, t: 0, p: 0, a: new Filter(1800, .8, this.sr), b: new Filter(7000, .8, this.sr) }); }
  next(o) {
    const dt = 1 / this.sr; let wet = 0;
    for (let i = this.on.length; i--;) {
      const d = this.on[i], t = d.t += dt, e = s => Math.exp(-t / s); let x = 0, pan = 0, w = 0, life = .5;
      switch (d.kind) {
        case 'kick': d.p += (48 + 170 * e(.022)) * dt; x = 1.25 * Math.tanh(1.7 * Math.sin(TAU * d.p)) * e(.16) + noise() * .25 * e(.003); break;
        case 'snare': { d.p += (178 + 70 * e(.02)) * dt; const n = noise(), room = t < .19 ? 1 : Math.exp(-(t - .19) / .012); x = .75 * Math.sin(TAU * d.p) * e(.08) + d.a.run(n).high * (.6 * e(.05) + .34 * room); w = .1; break; }       // the room is cut off short: that is the eighties
        case 'hat': x = d.b.run(noise()).high * .34 * e(d.f || .03); pan = .25; life = .3; break;
        case 'tom': d.p += d.f * (1 + .7 * e(.05)) * dt; x = (1.1 * Math.sin(TAU * d.p) + .25 * d.a.run(noise()).low * e(.02)) * (t < .22 ? e(.3) : e(.3) * Math.exp(-(t - .22) / .03)); pan = near(220, 90, d.f) * 1.2 - .6; w = .3; break;
        case 'crash': x = d.b.run(noise()).high * .5 * e(.8); w = .25; life = 3; break;
        case 'boom': d.p += (34 + 60 * e(.12)) * dt; x = 1.1 * Math.tanh(1.6 * Math.sin(TAU * d.p)) * e(.7); life = 2.5; break;
        case 'riser': { const u = t / d.f; if (!(d.n = ((d.n || 0) + 1) % 16)) d.a.set(300 + 7000 * u * u, 3, this.sr); x = d.a.run(noise()).band * .7 * u * u; pan = Math.sin(t * 9) * .5; w = .2; life = d.f; break; }
      }
      x *= d.v; o[0] += x * Math.min(1, 1 - pan); o[1] += x * Math.min(1, 1 + pan); wet += x * w; if (t > life) this.on.splice(i, 1);
    }
    return wet;
  }
}
export class Wave {
  constructor(sr, bank, drums) {
    this.sr = sr; this.bank = bank; this.d = drums; this.bass = new Saws(bank, 55, 2, .006, 0); this.sub = new Osc(table1()); this.bf = new Filter(400, 2, sr); this.be = 0; this.bacc = 1; this.f = 55; this.goal = 55;
    this.arp = []; this.lead = new Saws(bank, 440, 3, .011, .5); this.lf = [0, 1].map(() => new Filter(2500, 1, sr)); this.lg = 0; this.lfreq = 440; this.lgoal = 440; this.until = -1;
    this.pads = []; this.key = ''; this.pf = [0, 1].map(() => new Filter(900, .8, sr)); this.duck = 0; this.bar = 0; this.fill = 0; this.t = [0, 0]; this.k = 0; this.time = 0;
  }
  tick(s, m, c, root, bpm) {                      // one sixteenth. Lifting the stick adds players one by one
    const up = m.cut, rush = Math.max(0, m.turn || 0); if (s === 0) this.bar++;
    if (this.fill > 0) { this.d.hit('tom', .9, [200, 200, 160, 160, 125, 125, 95, 95][8 - this.fill]); if (--this.fill === 0) this.crash = true; }
    if (this.crash && s % 4 === 0) { this.crash = false; this.d.hit('crash', .8); }
    if (s % 4 === 0) { this.d.hit('kick', .95); this.duck = 1; }
    if (up > .2 && s % 8 === 4 && !this.fill) this.d.hit('snare', .85);
    if (up > .28) { if (s % 4 === 2) this.d.hit('hat', .9, .07); else if (up > .5) this.d.hit('hat', s % 2 ? .35 : .55); }
    if (s % 2 === 0 || rush > .5) { this.goal = root * (s % 4 === 2 ? 2 : 1); this.be = 1; this.bacc = s % 4 === 0 ? .7 : 1; }
    if (up > .36) { const n = [0, 1, 2, 3, 4, 3, 2, 1][s % 8], oct = rush > .3 ? (s % 2 ? 4 : 2) : s % 16 > 7 ? 2 : 1; if (this.arp.length > 9) this.arp.shift(); this.arp.push({ f: c[n] * oct, e: 1, o: new Osc(this.bank), l: new Filter(2000, 2.4, this.sr), pan: s % 2 ? .8 : .2 }); }
    const at = (this.bar % 2) * 16 + s, n = TUNE.find(n => n[0] === at); if (n && up > .68 && !m.key) { this.lgoal = c[n[1] + 1 > 4 ? 4 : n[1] + 1] * 2; this.until = n[2]; } else if (this.until > 0) this.until--;
  }
  next(o, m, c, G, cut) {
    const sr = this.sr, dt = 1 / sr, k8 = this.k = (this.k + 1) % 16, t = this.t; let send = 0; this.time += dt; this.duck -= this.duck * dt / .13; const low = 1 - .75 * this.duck, bend = m.pull;
    this.f += (this.goal - this.f) * dt / .004; this.be -= this.be * dt / .16; this.bass.f = this.f; t[0] = t[1] = 0; this.bass.next(sr, bend, t, .5); if (!k8) this.bf.set(160 + (500 + 2600 * cut) * this.be * this.bacc, 2.2, sr);
    let x = Math.tanh(this.bf.run((t[0] + t[1]) * .5).low * 1.7) * .4 * Math.min(1, this.be * 2.5) + this.sub.next(this.f * bend, sr) * .17 * Math.min(1, this.be * 3); x *= G * (.45 + .55 * low); o[0] += x; o[1] += x;
    for (let i = this.arp.length; i--;) { const p = this.arp[i]; p.e -= p.e * dt / .11; if (!k8) p.l.set(350 + (900 + 7000 * cut) * p.e, 2.4, sr); x = p.l.run(p.o.next(p.f * bend, sr)).low * Math.min(1, p.e * 1.6) * .17 * G * near(.34, .5, cut); o[0] += x * (1 - p.pan) * 1.6; o[1] += x * p.pan * 1.6; send += x * .9; if (p.e < .003) this.arp.splice(i, 1); }
    // wide pads that breathe with the kick
    const key = c.map(f => f | 0).join(); if (key !== this.key) { this.key = key; for (const p of this.pads) p.on = 0; this.pads.push({ on: 1, e: 0, s: c.map(f => new Saws(this.bank, f, 3, .013, .95)) }); if (this.pads.length > 3) this.pads.shift(); }
    t[0] = t[1] = 0; const wow = bend * (1 + .0022 * Math.sin(TAU * .7 * this.time)); for (let i = this.pads.length; i--;) { const p = this.pads[i]; p.e += (p.on - p.e) * dt / (p.on ? .09 : .25); if (!p.on && p.e < .003) { this.pads.splice(i, 1); continue; } for (const s of p.s) s.next(sr, wow, t, .055 * p.e); }
    if (!k8) for (const f of this.pf) f.set(260 + 5200 * cut ** 1.7, .9, sr); for (let q = 0; q < 2; q++) { x = this.pf[q].run(t[q]).low * G * low * 1.5; o[q] += x; send += x * .1; }
    // the lead: yours on the keys, or its own slow tune when the stick is high
    if (m.key) this.lgoal = m.key; const sing = m.key || (this.until > 0 && cut > .62) ? 1 : 0; this.lg += (sing - this.lg) * dt / (sing ? .012 : .16); this.lfreq += (this.lgoal - this.lfreq) * dt / .035;
    if (this.lg > 1e-3) { this.lead.f = this.lfreq; t[0] = t[1] = 0; this.lead.next(sr, bend * (1 + .006 * Math.sin(TAU * 5.6 * this.time)), t, .2); if (!k8) for (const f of this.lf) f.set(1200 + 3800 * cut, 1.1, sr); for (let q = 0; q < 2; q++) { x = this.lf[q].run(t[q]).low * this.lg * G * .75; o[q] += x; send += x * .4; } }
    return send;
  }
}
