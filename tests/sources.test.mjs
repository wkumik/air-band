// The phone's sensors must read the same as the baton's.
import test from 'node:test';
import assert from 'node:assert/strict';
Object.assign(globalThis, { location: { hostname: 'example.test' }, matchMedia: () => ({ matches: false }) });
const { PhoneMotion, parseLine } = await import('../app/web/play/sources.js');
const { Gestures } = await import('../app/web/play/gestures.js');
const still = { alpha: 0, beta: 0, gamma: 0 }, G = 9.81, RAD = Math.PI / 180, near = (a, b, e = 1) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);

test('a phone at rest reads level, tip up, and rolled', () => {
  let [p, r] = new PhoneMotion().read({ x: 0, y: 0, z: G }, still, .016); near(p, 0); near(r, 0);
  [p] = new PhoneMotion().read({ x: 0, y: G * Math.sin(30 * RAD), z: G * Math.cos(30 * RAD) }, still, .016); near(p, 30);
  [p] = new PhoneMotion(-1).read({ x: 0, y: -G * .5, z: -G * .866 }, still, .016); near(p, 30);        // iPhone signs
  [, r] = new PhoneMotion().read({ x: -G * .5, y: 0, z: G * .866 }, still, .016); near(r, 30);
});

test('raising the tip and turning left match the gyro', () => {
  const m = new PhoneMotion(); let v; const g = new Gestures();
  for (let i = 0; i <= 30; i++) { const a = i * RAD; v = m.read({ x: 0, y: G * Math.sin(a), z: G * Math.cos(a) }, i ? { alpha: 0, beta: 60, gamma: 0 } : still, 1 / 60); }       // beta is the turn around the phone's x axis
  near(v[0], 30, 1.5);
  for (let i = 0; i < 30; i++) { g.update(new PhoneMotion().read({ x: 0, y: 0, z: G }, { alpha: 60, beta: 0, gamma: 0 }, 1 / 60), 1000 + i * 16.7); }       // counter-clockwise seen from above = left
  assert.ok(g.heading > 25, `heading ${g.heading}`);
});

test('gravity alone cannot be fooled by a hard shake', () => {
  const m = new PhoneMotion(); m.read({ x: 0, y: 0, z: G }, still, .016); let v; for (let i = 0; i < 6; i++) v = m.read({ x: 0, y: 30, z: G }, still, .016); near(v[0], 0, .5); assert.ok(v[7] > 3);
});

test('baton lines', () => {
  assert.deepEqual(parseLine('B,1.5,-3.0,12,0,1,2,3,1.02\r'), [1.5, -3, 12, 0, 1, 2, 3, 1.02]);
  assert.equal(parseLine('B,1,2,3'), null); assert.equal(parseLine('B,1,2,x,0,1,2,3,1'), null);
});
