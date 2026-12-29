// The wireless baton's packets.
import test from 'node:test';
import assert from 'node:assert/strict';
const { Clock, readMotion, readSound } = await import('../app/web/play/bluetooth.js');

test('movement packets hold several readings with even times', () => {
  const v = new DataView(new ArrayBuffer(36)); [65530, -870, 6020, 12, 3, -105, 0, 25, 1006].forEach((x, i) => v.setInt16(i * 2, x, true)); [4, 100, 0, 0, 3, 0, 0, 0, 1000].forEach((x, i) => v.setInt16(18 + i * 2, x, true));
  const [[t1, a], [t2, b]] = readMotion(v, new Clock(), 5000);
  assert.deepEqual(a, [-8.7, 60.2, 12, 3, -10.5, 0, 2.5, 1.006]); assert.equal(b[0], 1); assert.ok(Math.abs(t2 - t1 - 10) < .1, 'the clock wraps at 65536');
});
test('late packets do not shift the clock', () => {
  const c = new Clock(); c.at([0], 100); assert.ok(Math.abs(c.at([10], 160)[0] - 110) < 1); assert.ok(Math.abs(c.at([20], 121)[0] - 120) < 1.1);
});
test('sound decodes to a quiet, finite wave', () => {
  const v = new DataView(new ArrayBuffer(164)); for (let i = 4; i < 164; i++) v.setUint8(i, i % 2 ? 0x19 : 0x91); const x = readSound(v); assert.equal(x.length, 320); assert.ok(x.every(s => Math.abs(s) < .01));
});
