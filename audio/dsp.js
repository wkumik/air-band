// Building blocks: oscillators, filters, reverb, echo.

export const TAU = 2 * Math.PI, SIZE = 2048;
export function table(harmonics, amp) {
  const w = new Float32Array(SIZE + 1);
  for (let n = 1; n <= harmonics; n++) {
    const a = amp(n);
    for (let i = 0; i <= SIZE; i++) w[i] += a * Math.sin(TAU * n * i / SIZE + 0.35 * n * n);
  }
  let e = 0; for (let i = 0; i < SIZE; i++) e += w[i] * w[i];
  e = Math.sqrt(e / SIZE); for (let i = 0; i <= SIZE; i++) w[i] /= e;
  return w;
}
export const bump = (n, at, width) => Math.exp(-(((n - at) / width) ** 2));
export const HARM = [3, 6, 10, 16, 28, 45, 80];
export const bank = amp => HARM.map(h => table(h, amp));
export class Osc {
  constructor(tables) { this.t = tables; this.w = tables[0]; this.p = Math.random(); this.c = 0; }
  next(f, sr) {
    if (--this.c <= 0) { this.c = 64; let k = 0; while (k < HARM.length - 1 && HARM[k + 1] * f < 0.33 * sr) k++; this.w = this.t[k]; }    // fewer harmonics for higher notes
    let p = this.p + f / sr; if (p >= 1) p -= 1; this.p = p;
    const x = p * SIZE, i = x | 0, w = this.w, a = w[i]; return a + (w[i + 1] - a) * (x - i);
  }
}
export class Filter {          // state-variable filter: low, band and high outputs
  constructor(f, q, sr) { this.a = 0; this.b = 0; this.set(f, q, sr); }
  set(f, q, sr) { this.g = Math.tan(Math.PI * Math.min(f, sr * 0.45) / sr); this.k = 1 / q; this.d = 1 / (1 + this.g * (this.g + this.k)); }
  run(x) {
    const v3 = x - this.b, v1 = this.d * (this.a + this.g * v3), v2 = this.b + this.g * v1;
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b;
    this.low = v2; this.band = v1 * this.k; this.high = x - this.k * v1 - v2;
    return this;
  }
}
export const noise = () => Math.random() * 2 - 1;
export class Reverb {            // a wooden hall: short delay, 8 combs and 4 all-passes per side
  constructor(sr) {
    this.fb = .87; const k = sr / 44100, d = n => ({ b: new Float32Array(Math.round(n * k)), i: 0, l: 0 });
    this.c = [0, 23].map(o => [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map(n => d(n + o))); this.a = [0, 23].map(o => [556, 441, 341, 225].map(n => d(n + o))); this.pre = [d(700), d(860)];
  }
  side(x, s) {
    let o = 0; const p = this.pre[s], z = p.b[p.i]; p.b[p.i] = x; if (++p.i === p.b.length) p.i = 0;
    for (const c of this.c[s]) { const y = c.b[c.i]; c.l = y * .66 + c.l * .34; c.b[c.i] = z + c.l * this.fb; if (++c.i === c.b.length) c.i = 0; o += y; }
    o *= .125; for (const a of this.a[s]) { const y = a.b[a.i]; a.b[a.i] = o + y * .5; o = y - o; if (++a.i === a.b.length) a.i = 0; }
    return o;
  }
}
export function read(c, base, i, x, last) {                 // smooth 4-point interpolation
  const a = c[base + (i > 0 ? i - 1 : 0)], b = c[base + i], d = c[base + Math.min(i + 1, last)], e = c[base + Math.min(i + 2, last)];
  const k1 = .5 * (d - a), k2 = a - 2.5 * b + 2 * d - .5 * e, k3 = .5 * (e - a) + 1.5 * (b - d); return ((k3 * x + k2) * x + k1) * x + b;
}
export class Echo {              // ping-pong delay, in time with the music
  constructor(sr) { this.n = sr * 2; this.a = new Float32Array(this.n); this.b = new Float32Array(this.n); this.i = 0; this.l = 0; }
  run(o, x, len, fb, mix) { const j = (this.i - Math.min(this.n - 1, len | 0) + this.n) % this.n, l = this.a[j], r = this.b[j]; this.l += (r - this.l) * .45; this.a[this.i] = x + this.l * fb; this.b[this.i] = l * .98; this.i = (this.i + 1) % this.n; o[0] += l * mix; o[1] += r * mix; }
}
let sineTable; export const table1 = () => sineTable = sineTable || HARM.map(() => table(1, () => 1));
export const soft = x => { const a = Math.abs(x); return a < .7 ? x : Math.sign(x) * (.7 + .28 * Math.tanh((a - .7) / .28)); };
