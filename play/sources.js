// Where stick movement comes from: the local server, a baton on USB, or a phone.
// Each one calls take([pitch, roll, rate, flicks, x, y, z, g]): degrees, degrees a second, and g, with x along the stick.
const RAD = Math.PI / 180;

export const isLocal = ['127.0.0.1', 'localhost'].includes(location.hostname);
export const isPhone = matchMedia('(pointer: coarse)').matches && 'DeviceMotionEvent' in globalThis;
export const hasUSB = 'serial' in navigator;

export function listenToServer(take, fail) {
  const es = new EventSource('/baton');
  es.onmessage = e => { const d = JSON.parse(e.data); Array.isArray(d) ? take(d) : fail(d.error || ''); };
  es.onerror = () => fail('Air Band stopped. Start "Air Band.bat" again.');
}

// The baton's own lines, straight from USB. Chrome and Edge on a computer can do this.
export function parseLine(line) {
  const f = line.trim().split(','); if (f[0] !== 'B' || f.length !== 9) return null;
  const v = f.slice(1).map(Number); return v.every(Number.isFinite) ? v : null;
}
const XIAO = { usbVendorId: 0x2886 };
export async function connectUSB(take, fail, ask = true) {
  const known = (await navigator.serial.getPorts()).find(p => p.getInfo().usbVendorId === XIAO.usbVendorId);
  const port = known || (ask && await navigator.serial.requestPort({ filters: [XIAO] })); if (!port) return false;
  await port.open({ baudRate: 115200 });
  (async () => {
    try {
      await port.setSignals({ dataTerminalReady: true });
      const text = new TextDecoder(); let rest = '';
      for await (const chunk of port.readable) {
        const lines = (rest + text.decode(chunk, { stream: true })).split('\n'); rest = lines.pop().slice(-200);
        for (const l of lines) { const v = parseLine(l); if (v) take(v); else if (l.startsWith('E,')) fail("The baton can't find its motion sensor."); }
      }
      fail('The baton stopped sending.');
    } catch { fail('The baton was unplugged. Connect it again.'); }
  })();
  return true;
}

// Turns a phone's sensors into the same numbers the baton sends. The phone's top edge is the tip of the stick.
export class PhoneMotion {
  constructor(flip = 1) { this.flip = flip; this.up = null; }        // iPhones report gravity the other way round
  // acc in m/s2, rate in degrees a second, both in the phone's axes: x right, y to the top edge, z out of the screen
  read(acc, rate, dt) {
    const k = this.flip / 9.81, a = [acc.y * k, -acc.x * k, acc.z * k], w = [rate.gamma || 0, -(rate.beta || 0), rate.alpha || 0], g = Math.hypot(...a);
    if (!this.up) this.up = g > .1 ? a.map(v => v / g) : [0, 0, 1];
    // follow the gyro, and lean on gravity whenever the phone isn't being thrown about
    const u = this.up, s = RAD * dt, n = [u[0] + (u[1] * w[2] - u[2] * w[1]) * s, u[1] + (u[2] * w[0] - u[0] * w[2]) * s, u[2] + (u[0] * w[1] - u[1] * w[0]) * s], trust = Math.abs(g - 1) < .15 ? Math.min(1, dt * 2) : 0;
    for (let i = 0; i < 3; i++) n[i] += (a[i] / (g || 1) - n[i]) * trust;
    const l = Math.hypot(...n) || 1; this.up = n.map(v => v / l);
    return [Math.asin(Math.max(-1, Math.min(1, this.up[0]))) / RAD, Math.atan2(this.up[1], this.up[2]) / RAD, Math.hypot(...w), 0, ...w, g];
  }
}
// Call this straight from a tap: iPhones only ask for permission then.
export async function listenToPhone(take, fail) {
  const ask = DeviceMotionEvent.requestPermission; let seen = false, last = 0;
  document.documentElement.requestFullscreen?.().then(() => screen.orientation.lock('portrait')).catch(() => {});
  if (ask) { let ok; try { ok = await ask.call(DeviceMotionEvent); } catch { ok = 'denied'; } if (ok !== 'granted') { fail('Motion is off. Reload the page and allow it, or drag on the picture.'); return; } }
  const m = new PhoneMotion(/iPhone|iPad|iPod/.test(navigator.userAgent) ? -1 : 1);
  addEventListener('devicemotion', e => {
    const a = e.accelerationIncludingGravity, r = e.rotationRate; if (!a || a.x == null || !r || r.alpha == null) return;
    const now = performance.now(), dt = last ? Math.min(.1, (now - last) / 1000) : .016; last = now; seen = true; take(m.read(a, r, dt));
  });
  setTimeout(() => { if (!seen) fail('This device shares no motion. Drag on the picture to play.'); }, 1500);
  const awake = () => navigator.wakeLock?.request('screen').catch(() => {}); awake(); document.addEventListener('visibilitychange', () => { if (!document.hidden) awake(); });
}
