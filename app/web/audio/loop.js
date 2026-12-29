// The drum loop.

// Drum loop: 2 bars of 16 steps. Hits land on the nearest step and repeat from then on.
export class Loop {
  constructor(sr) { this.sr = sr; this.on = false; this.bpm = 95; this.clear(); }
  clear() { this.steps = Array.from({ length: 32 }, () => []); this.pos = 0; }
  add(kind, vel) {
    const at = Math.round(this.pos), late = at > this.pos, st = this.steps[at % 32];
    if (!st.some(h => h.kind === kind)) st.push({ kind, vel, skip: late });   // skip: it was just heard live
  }
  tick(play) {
    const before = Math.floor(this.pos); this.pos += this.bpm * 4 / 60 / this.sr;
    const now = Math.floor(this.pos); if (this.first) { this.first = false; this.fire(0, play); return; }
    if (now !== before) { if (now >= 32) this.pos -= 32; this.fire(now % 32, play); }
  }
  fire(i, play) {
    if (i % 4 === 0) play('tick', i % 16 ? .15 : .35);
    for (const h of this.steps[i]) { if (h.skip) h.skip = false; else play(h.kind, h.vel); }
  }
}
export const LOOPED = ['kick', 'snare', 'hat', 'tom', 'floor', 'crash', 'ride', 'shaker', 'tamb'];
