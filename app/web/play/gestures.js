// Turns baton readings into playing gestures. No sound or drawing in here.
const RAD = Math.PI / 180;
export class Gestures {
  constructor() {
    this.sens = 1; this.flip = false; this.twist = true;
    this.leak = 5000; this.leakAlways = false;       // how the heading eases back to the middle (ms, 0 = never)
    this.pitch = 0; this.swing = 0; this.yaw = 0; this.lift = 0; this.air = 0;
    this.heading = 0; this.roll = 0; this.aim = 0; this.aimHeading = 0; this.hit = null; this.waiting = 0; this.quietUntil = 0;
    this.turns = []; this.sign = 0; this.lastT = 0; this.lastBump = -1e9;
  }
  // s = [pitch, roll, rate, flicks, x, y, z, g]; t in ms. Returns a list of events.
  update(s, t) {
    const out = [], [p, r, , , x, y, z, g] = s;
    const pitch = this.flip ? -p : p, dt = Math.min(60, Math.max(4, t - this.lastT));
    this.lift = this.lastT ? 0.5 * this.lift + 0.5 * (pitch - this.pitch) / dt * 1000 : 0;
    this.lastT = t; this.pitch = pitch;
    // Turning around the vertical = sweeping left or right, however the board is rolled.
    this.yaw = x * Math.sin(p * RAD) + Math.cos(p * RAD) * (y * Math.sin(r * RAD) + z * Math.cos(r * RAD));
    const swing = this.swing = Math.hypot(y, z);
    // Heading comes from the gyro alone, so it needs easing back to the middle.
    this.heading = Math.max(-85, Math.min(85, this.heading + this.yaw * dt / 1000)); this.roll = r;
    if (this.leak && (this.leakAlways || swing < 15)) this.heading *= Math.exp(-dt / this.leak);
    this.dt = dt;
    this.air = Math.max(0, Math.min(1, (swing * this.sens - 12) / 150)) ** 0.6;

    // Wrist twist: there, back, there. Must clearly be a twist and not a swing.
    if (Math.abs(x) > 260 && Math.abs(x) > 1.4 * swing) {
      this.quietUntil = t + 250;
      if (Math.sign(x) !== this.sign || !this.turns.length) {
        this.sign = Math.sign(x);
        this.turns = this.turns.filter(u => t - u < 900);
        this.turns.push(t);
        if (this.turns.length >= 3 && this.twist) { out.push({ type: 'next' }); this.turns = []; this.quietUntil = t + 600; }
      }
    }
    // A hit is a fast swing that suddenly slows down, like a drumstick landing.
    const min = 170 / this.sens;
    if (!this.hit && !this.waiting && swing < min * 0.4) { this.aim = pitch; this.aimHeading = this.heading; }
    if (this.waiting && swing < Math.max(60, this.waiting * 0.4)) this.waiting = 0;
    if (!this.hit && !this.waiting && swing > min) this.hit = { peak: 0 };
    if (this.hit) {
      if (swing > this.hit.peak) this.hit = { peak: swing, lift: this.lift, yaw: this.yaw };
      else if (swing < this.hit.peak * 0.65) {
        const h = this.hit; this.hit = null; this.waiting = h.peak;
        const dir = Math.abs(h.lift) > Math.abs(h.yaw) ? (h.lift < 0 ? 'down' : 'up') : (h.yaw > 0 ? 'left' : 'right');
        if (t > this.quietUntil) out.push({ type: 'hit', dir, aim: this.aim, vel: Math.min(1, 0.35 + (h.peak - min) / 600) });
      }
    }
    // A fast swing alone pulls a few g at the end of the stick, so a knock must beat that.
    if (g > 2.6 + Math.min(1, (swing / 500) ** 2) && t - this.lastBump > 250) { this.lastBump = t; out.push({ type: 'bump', vel: Math.min(1, g / 5) }); }
    return out;
  }
}
// Tilt -> note index. Level is the middle; the current note is slightly sticky so it doesn't flutter.
export function pickNote(pitch, count, step, current) {
  const x = pitch / step + count / 2, stick = 0.2;
  if (current != null && current < count && x >= current - stick && x <= current + 1 + stick) return current;
  return Math.max(0, Math.min(count - 1, Math.floor(x)));
}
