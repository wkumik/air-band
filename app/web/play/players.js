// How each instrument is played: baton movement in, notes and hits out. No sound or drawing here.
import { Gestures, pickNote } from './gestures.js';
import { Score } from './score.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hz = m => 440 * 2 ** ((m - 69) / 12);
export const FINGERS = 'asdfghjk';                       // the other hand, on the computer keyboard
// Drums: where the stick lands, as heading (+ = left) and pitch.
const LOW = -18, HIGH = 12, SPLIT = -2;
export const KIT = {
  hat: { h: 45, p: LOW }, snare: { h: 5, p: LOW }, floor: { h: -38, p: LOW },
  crash: { h: 34, p: HIGH }, tom: { h: 2, p: HIGH }, ride: { h: -32, p: HIGH }, kick: { h: 0, p: -55 }
};
// Handpan: tone fields around the centre note. x to the right, z towards the player, 1 = rim.
export const PAN = [[0, 0], ...[90, 135, 45, 180, 0, 228, 312].map(a => [Math.cos(a * Math.PI / 180) * .68, Math.sin(a * Math.PI / 180) * .68])];
const OPEN = [57, 50, 43, 36];                    // cello strings A D G C
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], penta: [0, 2, 4, 7, 9] };
const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
const MUSIC = {                                   // which notes each instrument has
  handpan: { notes: [57, 62, 64, 65, 67, 69, 72, 74] },            // the recorded hang, D minor
  harp: { base: 48, count: 15 }, cello: { base: 48, count: 8 }, accordion: { base: 72, count: 8 },
  bagpipes: { base: 67, count: 8 }, saw: { base: 72, count: 8 },
  guitar: { base: 64, count: 8 }, dune: { notes: [45, 46, 50, 51, 54, 55, 57, 58, 60] }, bells: { notes: [60, 62, 65, 67, 69, 72] }, synth: { base: 60, count: 8 }
};
const CHORDS = { major: [5, 3, 0, 4, 1, 2], minor: [3, 5, 0, 2, 6, 4] };       // scale steps from tip down to tip up; home sits near level
export const SOUNDS = ['Synthwave', 'Acid', 'Arp', 'Supersaw', 'Wobble', 'Glass', 'Choir'];
const FX = { night: ['boom', 'flyby', 'blaster', 'scanner', 'siren', 'thunder', 'spark', 'swell'], dune: ['wardrum', 'thopter', 'voice', 'thumper', 'worm', 'shield', 'horn', 'chant'] };
const SANDS = 3;                                 // the recorded Dune beds; their chords are in tools/make_places.py
const SKY = [[50, 57, 60, 64, 65], [46, 53, 57, 62, 65], [43, 55, 58, 62, 69], [45, 52, 57, 62, 67]];         // the big Night city chords: Dm9, Bbmaj7, Gm9, Asus
const speed = (v, sens) => clamp((Math.abs(v) * sens - 12) / 150, 0, 1) ** .6;

export class Players {
  constructor() { this.breathIn = 0; this.keys = []; this.scale = 'major'; this.picked = {}; this.start('drums', new Gestures()); }
  start(id, g) {
    this.id = id; this.note = null; this.pressure = 0; this.energy = 0; this.bow = 0; this.push = 0; this.melody = -1; this.chord = []; this.string = 1; this.stop = 0;
    this.strum = 0; this.beat = -1; this.size = 0; this.lastBeat = 0; this.period = .6; this.fall = 0; this.bend = .5; this.level = 0; this.wob = 0; this.side = 1; this.sky = -1; this.still = 0; this.now = 0; this.down = []; this.ax = {}; this.armed = true;
    this.centre(g); g.twist = !['bagpipes', 'synth'].includes(id);
    g.leak = { saber: 5000, cello: 3000, accordion: 4000, saw: 3000 }[id] || 0; g.leakAlways = id !== 'saber';
  }
  centre(g) { g.heading = 0; g.aimHeading = 0; this.roll0 = g.roll; }
  breath(g, dt) { return this.push = Math.max(speed(g.yaw, g.sens), this.push * Math.exp(-dt / 170)); }     // a bow or bellows doesn't go silent the moment it turns
  twist(g) { return ((g.roll - this.roll0 + 540) % 360) - 180; }
  finger() { return this.keys.length ? this.keys[this.keys.length - 1] : -1; }

  get hasScale() { const m = MUSIC[this.id]; return !!(m && !m.notes); }
  root() { const m = MUSIC[this.id]; return !m ? 60 : m.notes ? m.notes[0] : m.base - (this.scale === 'minor' ? 3 : 0); }
  notes() {
    const m = MUSIC[this.id]; if (!m) return []; if (m.notes) return m.notes;
    const s = SCALES[this.scale], b = this.root(); return Array.from({ length: m.count || Math.floor(m.span / 12) * s.length + 1 }, (_, i) => b + s[i % s.length] + 12 * Math.floor(i / s.length));
  }
  chords() {                                      // three-note chords built on the scale; pentatonic borrows the major ones
    const minor = this.scale === 'minor', s = SCALES[minor ? 'minor' : 'major'], b = minor ? 9 : 0;
    return CHORDS[minor ? 'minor' : 'major'].map(d => { const pc = [0, 2, 4].map(k => (b + s[(d + k) % 7]) % 12), third = (pc[1] - pc[0] + 12) % 12; return { pc, name: NAMES[pc[0]] + (third === 3 ? 'm' : '') }; });
  }
  labels() { return ['accordion', 'guitar', 'synth'].includes(this.id) ? this.chords().map(c => c.name) : this.notes().map(m => NAMES[m % 12]); }

  // Things to choose from within an instrument: synth sounds, pieces of music.
  choices() { const items = { synth: SOUNDS, orchestra: Score.map(p => p.name) }[this.id]; return items ? { label: this.id === 'synth' ? 'Sound' : 'Piece', items, value: this.picked[this.id] || 0 } : null; }
  pick(i) { const c = this.choices(); if (!c) return []; this.picked[this.id] = (i + c.items.length) % c.items.length; this.beat = -1; return this.id === 'orchestra' ? [{ quiet: 1 }] : []; }
  press(i) { const k = (FX[this.id] || [])[i]; if (!k) return []; if (k === 'flyby' || k === 'thopter') this.side = -this.side; return [{ fx: k, vel: .9, side: this.side, chord: k === 'swell' ? Math.max(0, this.sky) : undefined, glow: [k] }]; }
  awake(g, dt) { this.still = g.swing > 5 ? 0 : this.still + dt; return this.still < 7000; }        // a stick left on the table shouldn't play all night

  update(g, events) {
    const ns = this.notes(), out = [], dt = g.dt, down = events.filter(e => e.type === 'hit' && e.dir === 'down');
    const hit = (kind, freq, vel, key) => out.push({ hit: kind, freq, vel, key });
    if (Math.abs(g.yaw) > 30) this.bow = Math.sign(g.yaw);
    switch (this.id) {
      case 'drums':                               // the drum the stick lands on
        for (const e of down) { const k = Players.drumAt(g.heading, g.pitch); if (k !== 'kick') g.heading += (KIT[k].h - g.heading) * .15; hit(k, 0, e.vel, k); }   // each hit also corrects a little drift
        break;
      case 'handpan':                             // tap the tone field under the hand
        this.note = Players.fieldAt(g.aimHeading, g.aim);
        for (const e of down) hit('handpan', hz(ns[this.note]), e.vel, this.note);
        break;
      case 'harp': {                              // draw the hand sideways through upright strings
        const n = pickNote(-g.heading, ns.length, 6, this.note), old = this.note; this.note = n;
        if (old !== null && old !== n && Math.abs(g.yaw) > 30) { const d = Math.sign(n - old); for (let i = old + d; i !== n + d; i += d) hit('harp', hz(ns[i]), clamp(.35 + Math.abs(g.yaw) / 500, 0, 1), i); }
        else for (const e of down) hit('harp', hz(ns[n]), e.vel, n);
        break;
      }
      case 'cello': {                             // draw the bow sideways; the tilt picks the note
        const f = this.finger(), m = ns[this.note = f >= 0 ? f : pickNote(g.pitch, ns.length, 9, this.note)];
        this.string = Math.max(0, OPEN.findIndex(o => o <= m)); this.stop = m - OPEN[this.string];
        out.push({ ctl: 1, freqs: [hz(m)], air: this.breath(g, dt), dir: this.bow });
        break;
      }
      case 'accordion': {                         // squeeze sideways; the tilt picks a chord, the keys add a melody
        const all = this.chords(); this.melody = this.finger(); this.note = pickNote(g.pitch, all.length, 11, this.note);
        this.chord = all[this.note].pc.slice(); const freqs = [hz(48 + this.chord[0]), ...this.chord.map(c => hz(60 + c))], amps = [.75, .5, .5, .5];
        if (this.melody >= 0) { freqs.push(hz(ns[this.melody])); amps.push(1); this.chord.push(ns[this.melody] % 12); }
        out.push({ ctl: 1, freqs, amps, air: this.breath(g, dt), dir: this.bow });
        break;
      }
      case 'bagpipes': {                          // pump the bag, twist for the note
        const f = this.finger(); this.pressure = clamp(this.pressure * Math.exp(-dt / 5000) + this.breathIn * g.sens * dt / 700 + Math.max(0, Math.abs(g.lift) - 25) * g.sens * dt / 1000 / 130, 0, 1);
        this.note = f >= 0 ? f : pickNote(this.twist(g), ns.length, 13, this.note);
        this.blowing = this.pressure > (this.blowing ? .08 : .2);
        out.push({ ctl: 1, freqs: [hz(ns[this.note])], air: this.blowing ? .3 + .7 * this.pressure : 0 });
        break;
      }
      case 'saw': {                               // bow sideways, bend the blade by tilting; it rings on
        const x = clamp(g.pitch / 9 + (ns.length - 1) / 2, 0, ns.length - 1), i = Math.floor(x), a = ns[i], b = ns[Math.min(i + 1, ns.length - 1)];
        this.bend = x / (ns.length - 1); this.energy = Math.max(this.energy * Math.exp(-dt / 1300), speed(g.yaw, g.sens));
        out.push({ ctl: 1, freqs: [hz(a + (b - a) * (x - i))], air: this.energy < .02 ? 0 : this.energy });
        break;
      }
      case 'guitar': {                            // point for the chord, strum up and down
        const all = this.chords(); this.note = pickNote(-g.heading, all.length, 14, this.note);
        for (const e of events) if (e.type === 'hit' && (e.dir === 'down' || e.dir === 'up')) {
          const f = this.finger(), [a, t] = all[this.note].pc, b = 40 + (a - 4 + 12) % 12, third = (t - a + 12) % 12; this.strum = e.dir === 'down' ? -1 : 1; this.melody = f;
          const freqs = f >= 0 ? [hz(ns[f])] : [b, b + 7, b + 12, b + 12 + third, b + 19].map(hz); if (this.strum > 0) freqs.reverse(); out.push({ strum: freqs, vel: e.vel * (this.strum > 0 ? .8 : 1), glow: ['strum'] });
        }
        break;
      }
      case 'orchestra': {                         // the beat is where the falling stick turns round
        this.now += dt; this.size *= Math.exp(-dt / 2500);
        // Fire as the falling stick starts to brake, not once it has stopped: sound needs a head start to land on the beat.
        if (g.lift > 0) this.armed = true;
        if (this.armed && g.lift < -40 && -g.lift > this.fall) this.fall = -g.lift;
        else if (this.fall && g.lift > (this.fall > 70 ? -this.fall * .55 : -12)) {
          this.armed = false;
          const gap = (this.now - this.lastBeat) / 1000, strong = clamp((this.fall * g.sens - 40) / 330, 0, 1) ** .7; this.fall = 0; if (gap < .2) break;
          if (gap < 2) this.period += (gap - this.period) * (gap < this.period * .6 || gap > this.period * 1.7 ? .7 : .45); this.lastBeat = this.now; this.size = .3 + .7 * strong;
          const piece = Score[this.picked.orchestra || 0]; this.beat = (this.beat + 1) % piece.beats.length; const ns = piece.beats[this.beat], glow = new Set(['beat']);
          for (const n of ns) { glow.add(n.part); out.push({ note: n.part, freq: hz(n.m), vel: n.v * this.size, delay: n.at * this.period, sec: n.dur * this.period * (n.dur >= 1 ? 1.2 : .95) }); } out.push({ glow: [...glow] });
        }
        break;
      }
      case 'bells':                               // pull down on a rope; a big sideways swing finds the gong
        this.note = pickNote(-g.heading, ns.length, 13, this.note);
        for (const e of events) if (e.type === 'hit' && (e.dir === 'left' || e.dir === 'right') && e.vel > .8) hit('gong', 0, e.vel, 'gong');
        if (g.lift < -35) this.fall = Math.max(this.fall, -g.lift); else if (this.fall && g.lift > -this.fall * .4) { if (this.fall * g.sens > 75) hit('bells', hz(ns[this.note]), clamp(.4 + this.fall * g.sens / 500, 0, 1), this.note); this.fall = 0; }   // even a slow pull rings
        break;
      case 'shaker':                              // the beads land at the end of every stroke
        for (const [k, v, o] of [['shaker', g.lift, g.yaw], ['tamb', g.yaw, g.lift]]) {
          const a = this.ax[k] = this.ax[k] || { peak: 0, other: 0, sign: 0 }, s = Math.sign(v); if (s !== a.sign) { a.sign = s; a.peak = 0; a.other = 0; a.done = false; }
          a.peak = Math.max(a.peak, Math.abs(v)); a.other = Math.max(a.other, Math.abs(o)); if (!a.done && a.peak * g.sens > 110 && a.peak > a.other && Math.abs(v) < a.peak * .6) { a.done = true; hit(k, 0, clamp(.3 + (a.peak * g.sens - 110) / 450, 0, 1), k); }
        }
        break;
      case 'synth': {
        const all = this.chords(); this.note = pickNote(-g.heading, all.length, 14, this.note); const on = this.awake(g, dt) && g.pitch > (this.level ? -28 : -20); this.level = on ? 1 : 0; this.bend = clamp((g.pitch + 20) / 60, 0, 1); const tw = this.twist(g), f = this.finger(); this.wob = clamp(Math.abs(tw) / 60, 0, 1); this.turn = Math.sign(tw) * clamp((Math.abs(tw) - 18) / 50, 0, 1);       // a relaxed wrist does nothing
        out.push({ syn: { sound: ((this.picked.synth || 0) + SOUNDS.length - 1) % SOUNDS.length, pc: all[this.note].pc, cut: this.bend, wob: this.wob, turn: this.turn, on, key: f >= 0 ? hz(ns[f]) : 0 } });
        for (const e of events) if (e.type === 'hit') { if (e.dir === 'down') out.push({ beat: 'fill' }); else if (e.dir !== 'up' && e.vel > .7) out.push({ beat: 'riser' }); }
        break;
      }
      case 'night': {                             // lift for the sky, swing for a flying car, strike for the boom, knock for the blaster
        const was = this.level > 0, on = this.awake(g, dt) && g.pitch > (was ? 8 : 16); if (on && !was) this.sky = (this.sky + 1) % SKY.length; this.level = on ? 1 : 0; this.bend = clamp((g.pitch - 5) / 45, 0, 1);
        out.push({ place: { freqs: SKY[Math.max(0, this.sky)].map(hz), cut: this.bend, on } });
        for (const e of events) if (e.type === 'bump') out.push(...this.press(2)); else if (e.type === 'hit' && e.dir === 'down') out.push(...this.press(0)); else if (e.type === 'hit' && e.dir !== 'up') { this.side = e.dir === 'left' ? 1 : -1; out.push(...this.press(1)); this.side = e.dir === 'left' ? -1 : 1; }
        for (const k of this.keys) if (!this.down.includes(k)) out.push(...this.press(k)); this.down = this.keys.slice();
        break;
      }
      case 'dune': {                              // lift for the desert, higher to sing; strike for the war drum, swing for the ornithopter, knock for the Voice
        const was = this.level > 0, on = this.awake(g, dt) && g.pitch > (was ? 4 : 10); if (on && !was) this.sky = (this.sky + 1) % SANDS; this.level = on ? 1 : 0; this.bend = clamp((g.pitch - 2) / 48, 0, 1); this.note = pickNote(-g.heading, ns.length, 9, this.note); this.wob = on ? clamp((g.pitch - 20) / 18, 0, 1) : 0;
        out.push({ place: { chord: Math.max(0, this.sky), cut: this.bend, on, note: ns[this.note], voice: this.wob } });
        for (const e of events) if (e.type === 'bump') out.push(...this.press(2)); else if (e.type === 'hit' && e.dir === 'down') out.push(...this.press(0)); else if (e.type === 'hit' && e.dir !== 'up') { this.side = e.dir === 'left' ? 1 : -1; out.push(...this.press(1)); }
        for (const k of this.keys) if (!this.down.includes(k)) out.push(...this.press(k)); this.down = this.keys.slice();
        break;
      }
      case 'saber':
        out.push({ ctl: 1, air: g.air });
        for (const e of events) if (e.type === 'bump') hit('clash', 0, e.vel, 'clash');
    }
    return out;
  }
  static drumAt(h, p) {
    if (p < -42) return 'kick';
    const row = p > SPLIT ? ['crash', 'tom', 'ride'] : ['hat', 'snare', 'floor'];
    return row.reduce((a, b) => Math.abs(KIT[b].h - h) < Math.abs(KIT[a].h - h) ? b : a);
  }
  static panPoint(h, p) { let x = -h / 30, z = -(p + 15) / 20; const l = Math.hypot(x, z); if (l > .85) { x *= .85 / l; z *= .85 / l; } return [x, z]; }
  static fieldAt(h, p) { const [x, z] = Players.panPoint(h, p); let best = 0, d = 9; PAN.forEach((f, i) => { const e = Math.hypot(f[0] - x, f[1] - z); if (e < d) { d = e; best = i; } }); return best; }
}
