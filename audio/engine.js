// All the sound. Plays the recorded packs, with synthesised stand-ins until they load. Runs in the browser's audio thread (AudioWorklet).
import { TAU, bump, bank, Osc, Filter, noise, Reverb, soft } from './dsp.js';
import { Pluck, Modal, Drum, Shot, Held, Player, PAN } from './voices.js';
import { Synth } from './synth.js';
import { Place } from './places.js';
import { Mic, micUse } from './mic.js';
import { Loop, LOOPED } from './loop.js';

// wet = reverb, gain = loudness match, rise/fall = how fast the air opens and closes, glide = slide between notes, join/skip/off = how recorded notes overlap (seconds)
export const VOICES = {
  accordion: { wet: .2, gain: 1.25, rise: .025, fall: .14, glide: .005, join: .03, skip: .05, off: .09 }, cello: { wet: .24, gain: 1.7, rise: .03, fall: .16, glide: .025, join: .05, skip: .09, off: .11 },
  bagpipes: { wet: .16, gain: .85, rise: .08, fall: .3, glide: .003, join: .012, skip: .12, off: .02 }, saw: { wet: .42, gain: 1.05, rise: .08, fall: .5, glide: .06 },
  guitar: { wet: .16, gain: .8 }, orchestra: { wet: .42, gain: 1.25, hall: .9 }, bells: { wet: .45, gain: 1.1, hall: .92 }, shaker: { wet: .12, gain: 1.3 }, synth: { wet: .16, gain: 1.05 }, night: { wet: .4, gain: 1.1, hall: .945 }, dune: { wet: .35, gain: 1.1, hall: .95 },
  harp: { wet: .32, gain: 1.15 }, handpan: { wet: .3, gain: 1.1 }, drums: { wet: .13, gain: 1.2 }, saber: { wet: .14, gain: 1, rise: .025, fall: .16, glide: .01 }
};
export class Engine {
  constructor(sr) {
    this.sr = sr; this.name = 'drums'; this.loop = new Loop(sr); this.said = -1; this.freqs = [262]; this.amps = null; this.freq = 262; this.air = this.want = 0; this.vol = this.volNow = .7; this.dir = 1;
    this.idle = 1e9; this.time = 0; this.held = 0; this.dip = 0; this.level = 1; this.on = 0; this.next = null; this.hits = []; this.root = 262; this.flash = 0; this.packs = {}; this.notes = []; this.drones = []; this.last = {}; this.peak = 0; this.env = 0; this.o = [0, 0]; this.queue = []; this.amp = [0, 0, 0]; this.ob = [0, 0];
    const reed = bank(n => (1 + .9 * bump(n, 4, 2)) / n ** .95), bow = bank(n => 1 / n), pipe = bank(n => (n % 2 ? 1 : .6) * (1 + 2 * bump(n, 5, 3)) / n ** .7), hum = bank(n => 1 / n ** .9);
    this.reeds = [0, 1, 2].map(() => new Osc(reed)); this.bow = new Osc(bow); this.pipes = [0, 1].map(() => new Osc(pipe)); this.buzz = [0, 1, 2].map(() => new Osc(pipe)); this.hum = [0, 1, 2, 3].map(() => new Osc(hum));
    this.body = [[230, 2], [470, 3], [1050, 2.2], [2500, 1.6]].map(([f, q]) => new Filter(f, q, sr)); this.lp = new Filter(3000, .7, sr); this.rosin = new Filter(2800, .8, sr); this.breath = new Filter(1000, 6, sr); this.sp = 0; this.rev = new Reverb(sr); this.synth = new Synth(sr, bow); this.place = new Place(sr); this.mic = new Mic(sr); this.talk = 0; this.synth.onstep = () => this.onplay && this.name === 'synth' && this.onplay('step'); this.cab = [new Filter(95, .8, sr), new Filter(3900, .9, sr), new Filter(2300, 1.4, sr), new Filter(420, .8, sr)]; this.dc = [0, 0]; this.dcx = [0, 0];
  }
  message(m) {
    if (m.delay > .003) { this.queue.push({ at: this.time + m.delay, m: { ...m, delay: 0 } }); return; }
    if (m.syn) { this.synth.m = m.syn; this.synth.fresh = true; this.idle = 0; }
    if (m.beat) this.synth.hit(m.beat, this.loop.bpm);
    if (m.place) { this.place.m = m.place; this.idle = 0; }
    if (m.fx) this.effect(m);
    if (m.mic != null) this.mic.set(m.mic);
    if (m.heard) this.mic.push(m.heard, m.rate);
    if (m.quiet) { this.queue.length = 0; for (const h of this.hits) if (h.left > 0) h.left = 0; }
    if (m.note) this.orchestra(m);
    if (m.strum) this.strum(m);
    if (m.pack) { const p = this.packs[m.pack] = { ch: m.ch, list: m.list }; if (m.pack === 'orchestra') this.bite(p); }
    if (m.inst) { if (m.inst !== this.name) this.next = m.inst; else this.next = null; }
    if (m.vol != null) this.vol = m.vol;
    if (m.root) this.root = m.root;
    if (m.loop != null) { this.loop.on = m.loop; this.loop.pos = 0; this.loop.first = true; }
    if (m.bpm) this.loop.bpm = m.bpm;
    if (m.clear) { this.loop.steps.forEach(x => x.length = 0); }
    if (m.ctl) { if (m.freqs) { this.freqs = m.freqs; this.amps = m.amps; } this.want = m.air; this.idle = 0; if (m.dir && m.dir !== this.dir) { this.dir = m.dir; this.dip = 1; } }
    if (m.hit) {
      const pitched = m.hit === 'harp' || m.hit === 'handpan' || m.hit === 'bells'; if (m.hit === 'clash') this.flash = 1;
      if (pitched) this.pluck(m.hit, m.freq, m.vel); else this.drum(m.hit, m.vel);
      if (this.loop.on && LOOPED.includes(m.hit)) this.loop.add(m.hit, m.vel);
    }
  }
  // A random take that isn't the one just heard, so repeats don't sound like a machine.
  take(id, list) { let c = list; if (list.length > 1) c = list.filter(s => s !== this.last[id]); return this.last[id] = c[Math.random() * c.length | 0]; }
  add(h) { this.hits.push(h); const live = this.hits.filter(x => !x.cut); if (live.length > (this.name === 'orchestra' ? 44 : 28)) live[0].cut = 1 / (.03 * this.sr); }
  effect(m) {
    const p = this.packs[this.name], l = p && p.list.filter(s => s.kind === m.fx && (s.chord == null || s.chord === (m.chord || 0))); if (!l || !l.length) return;
    const s = this.take(m.fx, l), h = new Shot(p, s, 1 + (Math.random() - .5) * .03, m.vel * s.g); h.flip = m.side < 0; this.add(h);
  }
  drum(kind, v) {
    let p, all; for (const id of ['drums', 'shaker', 'bells']) { const q = this.packs[id], l = q && q.list.filter(s => s.kind === kind); if (l && l.length) { p = q; all = l; break; } } if (!all || !all.length) { this.add(new Drum(kind, v * (kind === 'clash' ? .9 : .8), this.sr)); return; }
    const u = Math.max(0, Math.min(1, (v - .3) / .7)), top = Math.max(...all.map(s => s.lay)), lay = Math.round(u * top), near = all.filter(s => s.lay === lay), pick = near.length > 1 ? near : all.filter(s => Math.abs(s.lay - lay) <= 1);
    if (kind === 'hat') for (const h of this.hits) if (h.kind === 'hat') h.cut = h.cut || 1 / (.04 * this.sr);
    const h = new Shot(p, this.take(kind, pick), 1 + (Math.random() - .5) * .02, (.28 + .72 * u ** 1.2) * ({ kick: 1.05, snare: .85, tom: .85, floor: .95, hat: .42, crash: .6, ride: .5, shaker: 1, tamb: .85, gong: .95 }[kind] || .8)); h.kind = kind; h.loop = this.looping; this.add(h);
  }
  pluck(id, f, v) {
    const p = this.packs[id]; if (!p) { this.add(id === 'harp' ? new Pluck(f, v, this.sr) : new Modal(f, v * .8, PAN, this.sr)); return; }
    const far = s => Math.abs(Math.log2(s.f / f)), tuned = p.list.filter(s => s.f), best = Math.min(...tuned.map(far)); let near = tuned.filter(s => far(s) < best + .02); if (id === 'harp') { const l = v > .62 ? 1 : 0, w = near.filter(s => s.lay === l); if (w.length) near = w; }
    for (const h of this.hits) if (h.f === f && !h.cut) h.cut = 1 / (.12 * this.sr);            // the same string can't ring twice
    const s = this.take(id + Math.round(f), near), h = new Shot(p, s, f / s.f, (.2 + .8 * v ** 1.3) * .62); h.f = f; this.add(h);
  }
  bite(p) {                // where each held recording reaches half its loudness, so a beat is heard at once instead of swelling in late
    const c = p.ch[0], n = 480; for (const s of p.list) { if (s.b == null) continue; const rms = i => { let q = 0; for (let k = 0; k < n; k += 2) q += c[s.at + i + k] ** 2; return Math.sqrt(q); }; let m = 0, j = 0; for (let i = s.a; i < s.b - n; i += n * 6) { m += rms(i); j++; } m /= j || 1; let i = 0; while (i < s.a && rms(i) < m * .55) i += 120; s.go = Math.min(i, s.a); }
  }
  orchestra(m) {
    const p = this.packs.orchestra, list = p && p.list.filter(s => s.part === m.note); if (!list || !list.length) { this.add(new Pluck(m.freq, m.vel * .6, this.sr)); return; }
    const far = s => Math.abs(Math.log2(s.f / m.freq)), best = Math.min(...list.map(far)), near = list.filter(s => far(s) < best + .01);
    if (m.note === 'timpani') { const s = near.find(s => s.lay === (m.vel > .55 ? 1 : 0)) || near[0]; this.add(new Shot(p, s, m.freq / s.f, (.2 + .8 * m.vel) * .75)); return; }
    this.add(new Player(new Held(p, near[0], m.freq, 1.35, near[0].go || 0, .012, this.sr), m.note, m.vel, Math.max(.12, m.sec), this.sr));
  }
  strum(m) {
    const p = this.packs.guitar; for (const h of this.hits) if (h.amp && !h.cut) h.cut = 1 / (.05 * this.sr);
    m.strum.forEach((f, i) => { let h; if (p) { const far = s => Math.abs(Math.log2(s.f / f)), s = p.list.reduce((a, b) => far(b) < far(a) ? b : a); h = new Shot(p, s, f / s.f, (.3 + .7 * m.vel) * .42); } else { h = new Pluck(f, m.vel * .5, this.sr); } h.amp = true; h.wait = i * (.016 - .008 * m.vel) * this.sr | 0; this.add(h); });
  }
  amplifier(x) {          // overdrive into a guitar speaker
    const c = this.cab, y = c[0].run(x).high, d = Math.tanh(y * 5.5 + .15) - .149 + .35 * Math.tanh(y * 1.5); return c[1].run(d + .5 * c[2].run(d).band - .25 * c[3].run(d).band).low * .5;
  }
  // Keep the sounding recorded notes in step with what is being played.
  follow(pack) {
    const v = VOICES[this.name], sr = this.sr, bow = this.name === 'cello' ? this.dir : 0, going = this.want > .03 && this.idle < .4, live = this.notes.filter(n => n.to);
    if (!going) { if (this.air < .015) live.forEach(n => n.end(.05, sr)); return; }
    const fresh = !live.length; for (const n of live) if (!this.freqs.includes(n.f) || (bow && n.bow !== bow)) n.end(v.off, sr);
    this.freqs.forEach((f, i) => {
      if (live.some(n => n.to && n.f === f)) return; const list = pack.list.filter(s => !s.drone && (!bow || s.bow === bow)), far = s => Math.abs(Math.log2(s.f / f)), best = Math.min(...list.map(far)), s = this.take(this.name + i, list.filter(q => far(q) < best + .02));
      const n = new Held(pack, s, f, this.amps ? this.amps[i] : 1, (fresh ? 0 : v.skip) * sr, fresh ? .008 : v.join, sr); n.bow = bow; this.notes.push(n);
    });
    if (this.name === 'bagpipes' && !this.drones.length) this.drones = pack.list.filter(s => s.drone).map((s, i) => new Held(pack, s, this.root / (s.f < 130 ? 4 : 2), i ? .5 : .75, i * 9000, .25, sr));
    if (this.drones.length && Math.abs(this.drones[0].f * 4 - this.root) > 1) this.drones = [];
  }
  recorded() {
    let s = 0; for (let i = this.notes.length; i--;) { s += this.notes[i].next(this.bend); if (this.notes[i].done) this.notes.splice(i, 1); }
    if (this.name === 'cello') return this.lp.run(s).low * this.air ** .8 * (1 - .3 * this.dip);
    if (this.name === 'accordion') return s * this.air ** .75 * (1 - .25 * this.dip) * .8;
    for (const d of this.drones) s += d.next(1) * .7; return s * Math.min(1, this.air * 2);
  }
  tone(f, air) {
    const sr = this.sr, wob = Math.sin(TAU * 5.4 * this.time);
    switch (this.name) {
      case 'accordion': { let s = 0; for (let i = 0; i < Math.min(3, this.freqs.length); i++) s += this.reeds[i].next(this.freqs[i], sr); return air * .3 * s; }
      case 'cello': {
        const vib = 1 + .007 * wob * Math.min(1, Math.max(0, this.held - .2) * 3), raw = this.bow.next(f * vib, sr) * (1 - .55 * this.dip) + this.rosin.run(noise()).band * (.1 + .5 * this.dip);
        let s = raw * .18; const g = [.8, .8, .5, .3]; this.body.forEach((b, i) => s += g[i] * b.run(raw).band); return air * .3 * this.lp.run(s).low;
      }
      case 'saw': {                                 // a bent blade: nearly pure, a slow wide wobble, a little rosin on the bow
        const w = Math.min(1, this.held * 1.5); this.sp = (this.sp + f * (1 + .009 * w * wob + .0025 * Math.sin(TAU * 1.3 * this.time)) / sr) % 1; const p = TAU * this.sp;
        const tone = Math.sin(p + .22 * air * Math.sin(p)) + .11 * Math.sin(2 * p + 1) * air + .05 * Math.sin(3 * p) * air * air + .025 * Math.sin(5.4 * p); return air * (.62 * tone * (1 + .16 * w * wob) + .5 * this.breath.run(noise()).band * Math.min(1, this.want * 1.2) * .28);
      }
      case 'bagpipes': { const a = Math.min(1, air * 2.5); return a * .8 * (.42 * this.pipes[0].next(f, sr) + .14 * this.pipes[1].next(f * 1.003, sr) + .16 * this.buzz[0].next(this.root / 2, sr) + .16 * this.buzz[1].next(this.root / 2 * 1.004, sr) + .16 * this.buzz[2].next(this.root / 4, sr)); }
      case 'saber': {                               // four detuned hums driven hard; swinging raises pitch, bite and growl
        const b = 78 * (1 + .42 * air + .3 * this.flash), h = this.hum, s = h[0].next(b, sr) + h[1].next(b * 1.011, sr) + .8 * h[2].next(b * 1.502, sr) + .6 * h[3].next(b * .5, sr);
        const am = 1 + (.12 + .25 * air) * Math.sin(TAU * (31 + 18 * air) * this.time); return this.on * (.2 + .75 * air + .5 * this.flash) * Math.tanh(this.lp.run(s * am).low * (1.1 + 1.8 * air)) * .8;
      }
    }
    return 0;
  }
  render(L, R) {
    const sr = this.sr, n = L.length, o = this.o, step = x => 1 - Math.exp(-1 / (sr * x)); let s = VOICES[this.name], pack = this.packs[this.name];
    this.idle += n / sr; const lost = this.idle > .4, want = lost ? 0 : this.want, k = step(want > this.air ? s.rise || .02 : s.fall || .2), kg = step(s.glide || .01), k5 = step(.006), kd = step(.05), kf = step(.12), kv = step(.02), kl = step(.15), ka = step(.0015), kr = step(.18);
    const sustained = pack && s.join; if (sustained) this.follow(pack); this.bend = 1;
    if (this.name === 'cello') { this.lp.set(900 + 8500 * this.air ** 1.3, .7, sr); if (pack) this.bend = 1 + .0022 * Math.sin(TAU * 5.2 * this.time) * Math.min(1, Math.max(0, this.held - .4) * 2); }
    if (this.name === 'saber') this.lp.set(420 + 2600 * this.air ** 1.4 + 3500 * this.flash, 1.1, sr); if (this.name === 'saw') this.breath.set(this.freq, 6, sr);
    const play = (kind, v) => { if (kind === 'tick') { if (this.name === 'drums' || this.name === 'shaker') this.add(new Drum(kind, v, sr)); } else { this.looping = true; this.drum(kind, v); this.looping = false; if (this.onplay) this.onplay(kind); } }, away = this.name === 'night' || this.name === 'dune', use = this.mic.on && micUse[this.name]; this.rev.fb = s.hall || .87;
    if (this.queue.length) { const due = this.queue.filter(q => q.at <= this.time); if (due.length) { this.queue = this.queue.filter(q => q.at > this.time); due.forEach(q => this.message(q.m)); } }
    if (lost) { this.synth.m = { ...this.synth.m, on: false }; this.place.m = { ...this.place.m, on: false }; }
    if (away && pack && this.place.id !== this.name) this.place.use(this.name, pack);
    for (let i = 0; i < n; i++) {
      if (this.loop.on) this.loop.tick(play);
      this.time += 1 / sr; this.air += (want - this.air) * k; this.freq += (this.freqs[0] - this.freq) * kg;
      this.held = this.air > .08 ? this.held + 1 / sr : 0; this.dip -= this.dip * kd; this.flash -= this.flash * kf; this.volNow += (this.vol - this.volNow) * kv; this.on += ((lost ? 0 : 1) - this.on) * kl;
      this.level += ((this.next ? 0 : 1) - this.level) * k5;                 // short fade when changing instrument
      if (this.next && this.level < .01) { this.name = this.next; this.next = null; s = VOICES[this.name]; pack = null; if (this.name === 'saber') this.flash = 1; this.air = 0; this.want = 0; this.on = 0; this.freq = this.freqs[0]; this.queue.length = 0; this.hits = this.hits.filter(h => h.loop); this.notes.length = 0; this.drones.length = 0; this.synth.m = { sound: 0, on: false, cut: .5, wob: 0, pc: [0, 4, 7] }; this.synth.pads.length = 0; this.synth.pl.length = 0; this.synth.key = ''; this.synth.gate = 0; this.synth.drums.on.length = 0; this.place.stop(); }
      const x = pack && s.join ? this.recorded() : this.tone(this.freq, this.air) * .5; o[0] = o[1] = x; let gtr = 0;
      if (this.name === 'synth') { this.synth.next(this.ob, this.loop.bpm); o[0] += this.ob[0] * .8; o[1] += this.ob[1] * .8; }
      else if (away && this.place.id === this.name) { this.place.next(this.ob, !lost); o[0] += this.ob[0]; o[1] += this.ob[1]; }
      if (this.mic.on) {
        const v = this.mic.next(i); this.talk += ((this.mic.gate > .3 ? 1 : 0) - this.talk) / (sr * (this.mic.gate > .3 ? .02 : .5));
        if (use === 'robot') { const r = this.mic.robot(v, (o[0] + o[1]) * .5), dry = 1 - .85 * this.talk; o[0] = o[0] * dry + r; o[1] = o[1] * dry + r; } else if (use === 'voice' || use === 'radio') { const r = this.mic[use](v); o[0] += r; o[1] += r; }
      }
      for (let j = this.hits.length; j--;) { const h = this.hits[j]; if (h.amp) { if (h.wait > 0) { h.wait--; continue; } if (h.r) { const t = this.amp; t[0] = t[1] = 0; h.next(t); gtr += t[0]; } else gtr += h.next() * .5; } else if (h.wide) h.next(o); else { const v = h.next() * .55; o[0] += v; o[1] += v; } if (h.done) this.hits.splice(j, 1); }
      if (this.name === 'guitar') { const y = this.amplifier(gtr); o[0] += y; o[1] += y; }
      for (let c = 0; c < 2; c++) { const v = o[c] * this.level * s.gain, y = v - this.dcx[c] + .9965 * this.dc[c]; this.dcx[c] = v; this.dc[c] = y; o[c] = y + this.rev.side(y * s.wet * .5, c); }
      // loudness: lift everything, let a limiter hold the peaks, round off whatever slips through
      const g = this.volNow * 2.1; let a = o[0] * g, b = o[1] * g; const p = Math.max(Math.abs(a), Math.abs(b)); this.env += (p - this.env) * (p > this.env ? ka : kr);
      const q = this.env > .8 ? (.8 + (this.env - .8) * .12) / this.env : 1; a *= q; b *= q; L[i] = soft(a); R[i] = soft(b); const m = Math.abs(L[i]); if (m > this.peak) this.peak = m;
    }
  }
}
if (typeof registerProcessor !== 'undefined') registerProcessor('band', class extends AudioWorkletProcessor {
  constructor() { super(); this.n = 0; this.e = new Engine(sampleRate); this.port.onmessage = m => this.e.message(m.data); this.e.onplay = k => this.port.postMessage({ played: k }); }
  process([i], [o]) {
    this.e.mic.live = i && i[0] || null;
    this.e.render(o[0], o[1] || new Float32Array(o[0].length));
    if (++this.n >= 19) { this.n = 0; this.port.postMessage({ level: this.e.peak }); this.e.peak = 0; }
    if (this.e.mic.on && !(this.n & 3)) this.port.postMessage({ breath: this.e.mic.breath, talk: this.e.talk });
    const l = this.e.loop, step = l.on ? Math.floor(l.pos) % 32 : -1;
    if (step !== this.e.said) { this.e.said = step; this.port.postMessage({ step, steps: l.steps.map(x => x.map(h => h.kind)) }); }
    return true;
  }
});
