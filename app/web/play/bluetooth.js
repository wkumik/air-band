// The wireless baton. Chrome and Edge can talk to it, on computers and Android phones. The packets are described in firmware/baton/baton.ino.
const id = n => `a17ba00${n}-5a1e-4c0b-9a57-3d2f6c1e8b40`;
export const hasBluetooth = 'bluetooth' in navigator;

// The baton's clock, as page time. Readings arrive in bunches, but their own times are even.
export class Clock {
  constructor() { this.last = null; this.dev = 0; this.off = null; }
  at(list, now) {                                   // times of the readings in one packet; the last one has just been taken
    const t = list.map(ms => { this.dev += this.last === null ? 0 : (ms - this.last) & 65535; this.last = ms; return this.dev; });
    const d = now - this.dev; if (this.off === null || d < this.off || d > this.off + 1000) this.off = d; else this.off += .01;       // the fastest arrival is the truest; the leak follows drift
    return t.map(x => x + this.off);
  }
}
// One packet to a list of [time, reading], with readings as in sources.js.
export function readMotion(v, clock, now) {
  const out = [], i = n => v.getInt16(n, true), u = n => v.getUint16(n, true);
  for (let p = 0; p + 18 <= v.byteLength; p += 18) out.push([u(p), [i(p + 2) / 100, i(p + 4) / 100, u(p + 6), u(p + 8), i(p + 10) / 10, i(p + 12) / 10, i(p + 14) / 10, u(p + 16) / 1000]]);
  const t = clock.at(out.map(o => o[0]), now); return out.map((o, k) => [t[k], o[1]]);
}
const STEPS = [7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767], MOVE = [-1, -1, -1, -1, 2, 4, 6, 8];
export function readSound(v) {                     // IMA ADPCM to samples from -1 to 1
  let at = Math.min(88, v.getUint8(1)), x = v.getInt16(2, true); const out = new Float32Array((v.byteLength - 4) * 2);
  for (let i = 0; i < out.length; i++) {
    const b = v.getUint8(4 + (i >> 1)), c = i & 1 ? b >> 4 : b & 15, s = STEPS[at]; let d = s >> 3; if (c & 4) d += s; if (c & 2) d += s >> 1; if (c & 1) d += s >> 2;
    x = Math.max(-32768, Math.min(32767, c & 8 ? x - d : x + d)); at = Math.max(0, Math.min(88, at + MOVE[c & 7])); out[i] = x / 32768;
  }
  return out;
}
export class Baton {
  // take(reading, time), sound(samples at 16 kHz), change(connected, message)
  constructor({ take, sound, change }) { Object.assign(this, { take, sound, change }); this.on = false; }
  async pick() {                                    // call from a click: the browser shows its own list of devices
    const d = await navigator.bluetooth.requestDevice({ filters: [{ services: [id(0)] }] });
    if (d !== this.device) { this.device = d; d.addEventListener('gattserverdisconnected', () => this.lost()); }
    await this.open();
  }
  async open() {
    const s = await (await this.device.gatt.connect()).getPrimaryService(id(0)), [move, hear, control] = await Promise.all([1, 2, 3].map(n => s.getCharacteristic(id(n)))), clock = new Clock();
    move.oncharacteristicvaluechanged = e => { for (const [t, r] of readMotion(e.target.value, clock, performance.now())) this.take(r, t); };
    hear.oncharacteristicvaluechanged = e => this.sound(readSound(e.target.value));
    await move.startNotifications(); await hear.startNotifications(); this.control = control; this.on = true; this.change(true, '');
  }
  async mic(v) { await this.control.writeValueWithResponse(Uint8Array.of(v ? 1 : 0)); }
  async lost() {
    if (!this.on) return; this.on = false; this.change(false, 'The baton went quiet. Trying to reach it again.');
    for (let i = 0; i < 20 && !this.on; i++) { await new Promise(r => setTimeout(r, 1500)); try { await this.open(); } catch {} }
    if (!this.on) this.change(false, 'The baton is gone. Check its power, then connect it again.');
  }
}
