// Drums, handpan, bells, and the shaker with its tambourine.
import { PAN, clamp, KIT, Players } from '../play/players.js';
import { V, frame, at } from './stage3d.js';
import { R, JOINT, STEEL, BRASS, BLACK, IVORY, RUBBER, point, lit, easeTo } from './materials.js';

export default {
  // Where the drummer's hand and stick tip are for a given direction. The kit is built from the same maths, so the stick meets the drums.
  stick(h, p, side = 1) { const r = clamp((p - KIT.snare.p) / 30, -.25, 1.15), hand = [side * .1 - Math.sin(h * R) * .3, 1.0 + Math.sin(p * R) * .12, .46 - Math.cos(h * R) * .13 - r * .27], d = point(h, p); return { hand, d, tip: V.mad(hand, d, .44) }; },

  drums(s, P, I, now) {
    const S = this.S, spot = {}, RAD = { hat: .175, snare: .175, floor: .2, crash: .215, tom: .155, ride: .235 };
    for (const k in RAD) { const t = this.stick(KIT[k].h, KIT[k].p).tip; spot[k] = [t[0], t[1] - .012, t[2]]; }
    this.riser(1.05, .04, -.22);
    const shell = { c: '#262c8c', r: .16 }, skin = { c: '#e6dfd0', r: .55 }, hoop = STEEL;
    const drum = (k, h, tilt) => {
      const l = I.glow(k, 260), n = V.norm(tilt), top = spot[k], base = V.mad(top, n, -h), r = RAD[k], f = frame(base, n); S.put('drum', frame(base, n, [1, 0, 0], [r, h * .93, r]), shell);
      const dip = l > .75 ? -.0035 : .004 * l * Math.sin(now / 11); S.put('disc', frame(V.mad(top, n, -.006 + dip), n, [1, 0, 0], [r * .955, .005, r * .955]), lit(skin, l * .45, I.hot)); S.ring(V.mad(top, n, .001), r * .985, hoop, n); S.ring(V.mad(top, n, -.012), r * 1.0, hoop, n); S.ring(base, r, hoop, n);
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .2, c = Math.cos(a), q = Math.sin(a); S.cyl(at(f, [c * r * 1.025, h * .2, q * r * 1.025]), at(f, [c * r * 1.025, h * .97, q * r * 1.025]), .0035, STEEL); S.pill(at(f, [c * r * 1.015, h * .42, q * r * 1.015]), at(f, [c * r * 1.015, h * .6, q * r * 1.015]), .0085, STEEL); }
      if (this.struck(k)) { this.wave(V.mad(top, n, .006), r * .4, n, 2.6, .4); this.burst(V.mad(top, n, .02), 9, .45); } return base;
    };
    const cym = (k, y = 0) => {
      const ms = 1600, l = I.glow(k, ms), t = (1 - l) * ms / 1000, w = l > 0 ? Math.exp(-t * 2.6) * Math.cos(t * 17) * (k === 'hat' ? .04 : .26) : 0, away = Math.sign(spot[k][0]) || 1, n = V.norm([(k === 'crash' ? .12 : k === 'ride' ? -.12 : 0) + w * .5 * away, 1, .1 - w]), c = V.add(spot[k], [0, y, 0]), r = RAD[k], g = l ** 4;
      S.put('cymbal', frame(c, n, [1, 0, 0], [r, r, r]), lit(BRASS, g * .3, I.hot)); for (const q of [.42, .62, .82]) S.put('ring', frame(V.mad(c, n, r * (.043 - q * .0415)), n, [1, 0, 0], [r * q, r * q * .12, r * q]), { c: '#a87323', r: .35, m: 1 });
      if (!y && this.struck(k)) { this.wave(V.mad(c, n, .02), r * .5, n, 2.2, .5); this.burst(V.mad(c, n, .02), 11, .5); } return c;
    };
    const stand = (c, z = 0) => { S.cyl([c[0], .03, c[2] + z], [c[0], c[1] + .05, c[2]], .009, STEEL); S.cyl([c[0], .05, c[2] + z], [c[0], c[1] * .55, c[2] + z], .013, STEEL); S.ball([c[0], c[1] * .55, c[2] + z], .02, BLACK); for (let i = 0; i < 3; i++) { const a = i * 2.09, f = [c[0] + Math.sin(a) * .2, .024, c[2] + z + Math.cos(a) * .2]; S.cyl([c[0], .24, c[2] + z], f, .0085, STEEL); S.cyl([c[0], .1, c[2] + z], V.mix([c[0], .24, c[2] + z], f, .6), .006, STEEL); S.ball(f, .014, RUBBER); } };
    const nut = c => { S.cyl(V.add(c, [0, .022, 0]), V.add(c, [0, .034, 0]), .017, { c: '#8a2f22', r: .9 }); S.ball(V.add(c, [0, .044, 0]), .011, STEEL); };
    const sn = drum('snare', .13, [0, 1, .06]); stand([sn[0], sn[1] - .05, sn[2]]); S.ring(V.add(sn, [0, -.012, 0]), .12, STEEL);
    const fl = drum('floor', .36, [0, 1, .03]); for (let i = 0; i < 3; i++) { const a = i * 2.09 + .4, x = fl[0] + Math.sin(a) * .222, z = fl[2] + Math.cos(a) * .222; S.cyl([x, .03, z], [x, spot.floor[1] - .1, z], .0085, STEEL); S.ball([x, .025, z], .015, RUBBER); S.box([x, spot.floor[1] - .19, z], [.03, .05, .03], STEEL); }
    const tb = drum('tom', .19, [0, 1, .28]); for (const k of ['crash', 'ride']) { const c = cym(k); stand(c); nut(c); } const h = cym('hat'); cym('hat', -.026 - .01 * (1 - I.glow('hat', 120))); stand(h); nut(h);
    const kl = I.glow('kick', 220), kc = [tb[0], .315, tb[2] - .1]; if (this.struck('kick')) this.wave(V.add(kc, [0, 0, .215]), .13, [0, 0, 1], 2.2, .4);
    S.put('drum', frame(V.add(kc, [0, 0, -.2]), [0, 0, 1], [1, 0, 0], [.29, .4, .29]), shell); S.put('disc', frame(V.add(kc, [0, 0, .197 - .006 * kl]), [0, 0, 1], [1, 0, 0], [.272, .006, .272]), lit(skin, kl * .7, I.hot)); for (const z of [.195, -.195]) S.ring(V.add(kc, [0, 0, z]), .292, { c: '#c4742d', r: .3 }, [0, 0, 1]); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .39; S.pill(V.add(kc, [Math.cos(a) * .3, Math.sin(a) * .3, .1]), V.add(kc, [Math.cos(a) * .3, Math.sin(a) * .3, .17]), .009, STEEL); }
    S.cyl([kc[0], .56, kc[2] + .06], [tb[0], tb[1] + .05, tb[2]], .014, STEEL);
    const be = V.mix([kc[0], .31, kc[2] + .4], [kc[0], .33, kc[2] + .235], kl > .6 ? 1 : kl / .6); S.cyl([kc[0], .06, kc[2] + .33], be, .0065, STEEL); S.ball(be, .028, IVORY); S.box([kc[0], .045 - .012 * kl, kc[2] + .47], [.085, .012, .25], STEEL, V.norm([0, 1, .16 - .16 * kl])); S.box([kc[0], .02, kc[2] + .46], [.1, .012, .28], BLACK);
    // the sticks; the drawn one stops at the skin instead of going through it
    const wood = { c: '#eccb97', r: .4, w: .6 }, draw = (t, side) => { S.cyl(V.mad(t.hand, t.d, -.08), V.mad(t.hand, t.d, .3), .0085, wood); S.cyl(V.mad(t.hand, t.d, .3), V.mad(t.hand, t.d, .425), .0085, wood, .0045); S.ball(V.mad(t.hand, t.d, .432), [.0082, .013, .0082], wood, t.d); this.side = side; this.arm([side * .3, 1.18, 1.06], t.hand, [side * .8, -1, .4], t.d, V.norm(V.add(V.mul(t.d, .75), [-side * .62, -.1, 0])), 1.12); };
    const land = (t, over) => { const c = spot[over]; if (!c || t.tip[1] >= c[1] + .012) return t; const y = clamp((c[1] + .012 - t.hand[1]) / .44, -1, 1), f = Math.sqrt(1 - y * y), q = V.norm([t.d[0], 0, t.d[2]]); return { hand: t.hand, d: [q[0] * f, y, q[2] * f] }; };
    const over = Players.drumAt(s.h, s.p); draw(land(this.stick(s.h, s.p), over), 1);
    // the left hand plays whatever the loop is repeating
    const lp = I.played, age = lp ? now - lp.t : 1e9, lk = lp && lp.k !== 'kick' && KIT[lp.k] ? lp.k : 'snare', up = age < 50 ? 0 : clamp((age - 50) / 150, 0, 1), rest = Math.sin(now / 1150) * 1.2; easeTo(this, 'lh', KIT[lk].h * .8 + 14, .4); easeTo(this, 'lp', KIT[lk].p, .45); draw(land(this.stick(s.lh, s.lp + 26 * up + rest, -1), age < 200 ? lk : 'snare'), -1); this.side = 1;
    for (const [k, n] of [['hat', 'Hi-hat'], ['snare', 'Snare'], ['floor', 'Floor tom'], ['crash', 'Crash'], ['tom', 'Tom'], ['ride', 'Ride']]) this.label(n, V.add(spot[k], k === 'crash' || k === 'ride' ? [0, .1, -.16] : k === 'tom' ? [0, .03, -.08] : k === 'hat' ? [-.13, .02, .11] : k === 'snare' ? [-.02, .01, .13] : [.03, .02, .1]), k === over);
    this.label('Kick (K)', V.add(kc, [.17, -.17, .25]), over === 'kick');
    return { eye: [.05, 1.98, 1.12], at: [.05, .74, -.2], fov: 43, asp: 1.2, lamp: [-1.3, 4, 1.5] };
  },

  handpan(s, P, I, now) {
    const S = this.S, C = [0, .78, -.02], rr = .33, metal = { c: '#8a705a', r: .3, m: 1 }; this.riser(.7); S.put('pan', frame(C, [0, 1, 0], [1, 0, 0], [rr, rr, rr]), metal); S.put('ring', frame(C, [0, 1, 0], [1, 0, 0], [rr, rr * .6, rr]), { c: '#59483c', r: .35, m: 1 });
    const yAt = r => C[1] + rr * .34 * Math.sqrt(Math.max(0, 1 - r ** 2)) ** 1.05, pos = PAN.map(([x, z]) => [C[0] + x * rr, yAt(Math.hypot(x, z)), C[2] + z * rr]), nrm = PAN.map(([x, z]) => V.norm([x * .42, 1, z * .42]));
    pos.forEach((p, i) => {
      const l = I.glow(i, 1500), [x, z] = PAN[i], n = nrm[i], on = i === P.note, k = l * l; if (this.struck(i, 1500)) { this.wave(V.mad(p, n, .012), .05, n, 3.6, .9); this.wave(V.mad(p, n, .01), .03, n, 3.2, .6); this.burst(V.mad(p, n, .03), 8, .28, 1.4, .017); }
      S.ball(p, i ? [.062, .007, .047] : [.072, .03, .072], lit({ c: on ? '#d3b088' : '#a08870', r: .22, m: 1 }, k * .8, I.hot), n, i ? [-z, 0, x] : [1, 0, 0]);
      if (i) { S.put('ring', frame(V.mad(p, n, .001), n, [-z, 0, x], [.066, .04, .051]), lit({ c: on ? '#f0d3a8' : '#5f4d40', r: .35, m: 1 }, k, I.hot)); S.ball(V.mad(p, n, -.0005), [.026, .0105, .019], { c: '#8a705a', r: .2, m: 1 }, n, [-z, 0, x]); }
      else S.put('ring', frame(V.mad(p, n, -.004), n, [1, 0, 0], [.08, .05, .08]), lit({ c: on ? '#f0d3a8' : '#5f4d40', r: .35, m: 1 }, k, I.hot));
      this.label(I.notes[i], V.add(p, i ? [x * .16, .0, z * .13 + .01] : [0, .0, -.12]), on);
    });
    S.ring([0, C[1] - .09, -.02], .17, { c: '#6d4526', r: .4 }); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .52; S.cyl([Math.sin(a) * .17, C[1] - .09, -.02 + Math.cos(a) * .17], [Math.sin(a + 1.3) * .24, .02, -.02 + Math.cos(a + 1.3) * .24], .013, { c: '#7c4f2b', r: .4, w: 1 }, .01); }
    // the hands: the middle fingertip is what touches the note
    const [ax, az] = Players.panPoint(s.ah, s.ap), drop = clamp(.062 + (s.p - s.ap) * .0035, .004, .16), touch = [ax * rr, yAt(Math.hypot(ax, az)) + .004 + drop, C[2] + az * rr], dir = V.norm([-.3 - ax * .15, -.3, -1]), hand = V.add(V.mad(touch, dir, -.074), [0, .011, 0]);
    this.side = 1; this.arm([.27, 1.1, .74], hand, [1, -.75, .3], null, dir, 1.1);
    const br = Math.sin(now / 1150) * .006, d2 = V.norm([.42, -.22, -1]); this.side = -1; this.arm([-.27, 1.1, .74], [-.215, .905 + br, .2], [-1, -.75, .3], null, d2, 1.1); this.side = 1;
    return { eye: [0, 1.6, .7], at: [0, .755, -.02], fov: 37, asp: 1.2, lamp: [-1.4, 3.6, 1.0] };
  },

  bells(s, P, I, now) {
    const S = this.S, oak = { c: '#7b4a26', r: .55, w: 1 }, iron = { c: '#3a3638', r: .45, m: .7 }, bronze = { c: '#b07a34', r: .28, m: 1 }, rope = { c: '#d9c08e', r: .95 }, X = i => -1.12 + i * .4 - i * i * .012, Rr = i => .2 - i * .019, top = 2.36, z = -.1, act = clamp(P.note ?? 2, 0, 5); this.riser(1.62, .22, 0);
    for (const x of [-1.42, 1.02]) { S.box([x, 1.24, z], [.11, 2.46, .11], oak); S.box([x, .06, z], [.13, .1, .72], oak); for (const q of [-1, 1]) S.cyl([x, .1, z + q * .32], [x, .75, z], .03, oak); } S.box([-.2, top + .06, z], [2.72, .13, .14], oak); for (const [x, q] of [[-1.42, 1], [1.02, -1]]) S.cyl([x, top - .32, z], [x + q * .32, top, z], .032, oak);
    for (let i = 0; i < 6; i++) {
      const ms = 2600, l = I.glow(i, ms), t = (1 - l) * ms / 1000, r = Rr(i), a = l > 0 ? Math.sin(t * (6.2 + i * .5)) * .55 * Math.exp(-t * .9) * Math.min(1, l * 4) : 0, pv = [X(i), top - .06, z], d = [0, -Math.cos(a), Math.sin(a)], on = i === act, g = l ** 3; if (this.struck(i, ms)) { this.wave(V.mad(pv, d, r * 1.7), r, [0, .25, 1], 2.7, .9); this.burst(V.mad(pv, d, r * 1.9), 9, .4, .5); }
      S.cyl(V.add(pv, [-.07, 0, 0]), V.add(pv, [.07, 0, 0]), .018, iron); S.box(V.mad(pv, d, .025), [.09, .05, .05], oak, d); S.put('cbell', frame(V.mad(pv, d, .045 + r * 1.75), V.mul(d, -1), [1, 0, 0], [r, r * 1.75, r]), lit(on ? { ...bronze, c: '#d39a48' } : bronze, g * .38, I.hot)); const cl = V.norm([0, d[1], d[2] * 1.7 + (l > 0 ? Math.sin(t * 9) * .25 * l : 0)]); S.cyl(V.mad(pv, d, .1), V.mad(V.mad(pv, d, .06), cl, r * 1.75), .008, iron); S.ball(V.mad(V.mad(pv, d, .06), cl, r * 1.75), .026, iron);
      // the rope hangs from a lever and moves with the bell, or with the hands
      const hold = on ? 1 : 0, y0 = 1.12 + clamp(s.p, -45, 40) * .0085, tz = z + .17, e = [X(i), top - .06 - a * .1, tz]; S.cyl(pv, e, .012, iron); const end = [X(i), hold ? y0 - .38 : .74 - a * .12, tz + (hold ? .1 : 0)]; if (hold) { S.cyl(e, [X(i), y0 + .1, tz + .1], .009, rope); S.cyl([X(i), y0 + .1, tz + .1], end, .009, rope); } else S.cyl(e, end, .009, rope); S.cyl(V.add(end, [0, .16, 0]), V.add(end, [0, .34, 0]), .018, { c: '#b3282d', r: .95 }); S.ball(end, .02, rope); this.label(I.notes[i], [X(i), top + .2, z + .08], on);
    }
    const gl = I.glow('gong', 2600), gt = (1 - gl) * 2.6, ga = gl > 0 ? Math.sin(gt * 7) * .2 * Math.exp(-gt) : 0, gx = 1.56, gr = .36, gp = [gx, 1.62, 0], gn = V.norm([0, Math.sin(ga), Math.cos(ga)]), gc = V.add(gp, [0, -.44 * Math.cos(ga), .44 * Math.sin(ga)]); for (const q of [-1, 1]) S.pill([gx + q * .46, .03, 0], [gx + q * .46, 1.68, 0], .022, { c: '#8e1f24', r: .3 }); S.pill([gx - .54, 1.68, 0], [gx + .54, 1.68, 0], .026, { c: '#8e1f24', r: .3 }); for (const q of [-1, 1]) { S.cyl([gx + q * .46, .03, -.2], [gx + q * .46, .03, .2], .022, { c: '#8e1f24', r: .3 }); S.cyl([gx + q * .16, 1.67, 0], V.add(gc, [q * .16, gr * .87, 0]), .006, rope); }
    S.put('gong', frame(V.mad(gc, gn, -.03), gn, [1, 0, 0], [gr, .07, gr]), lit({ c: '#a8742c', r: .3, m: 1 }, gl ** 2 * .4, I.hot)); for (const q of [.45, .7]) S.put('ring', frame(V.mad(gc, gn, .026), gn, [1, 0, 0], [gr * q, .05, gr * q]), { c: '#6f4718', r: .4, m: 1 }); if (this.struck('gong', 2600)) { this.wave(V.mad(gc, gn, .06), .3, gn, 3, 1.2); this.wave(V.mad(gc, gn, .06), .2, gn, 2.6, .8); this.burst(gc, 14, .6); } this.label('Gong', [gx, 1.82, 0], gl > .5);
    // the ringer walks to the bell, both hands on the rope
    easeTo(this, 'bx', X(act), .22); const y0 = 1.12 + clamp(s.p, -45, 40) * .0085, low = clamp((1.0 - y0) * .35, 0, .12), step = clamp((X(act) - s.bx) * 2.2, -.16, .16), g = [s.bx, y0, z + .27], walk = Math.abs(step) > .03 ? Math.abs(Math.sin(now / 90)) * .05 : 0; this.figure({ hip: [s.bx + .02, .93 - low, z + .02 - .16], lean: [0, .04 + low * .4], nod: step * 2, feet: [[s.bx - .13 + step, .012 + walk, z - .1], [s.bx + .13 + step, .012 + (walk ? .05 - walk : 0), z - .04]], hands: [V.add(g, [0, -.09, 0]), V.add(g, [0, .06, 0])], hints: [[-1, -.35, -.1], [1, -.35, -.1]], grips: [[0, 1, 0], [0, 1, 0]], dirs: [V.norm([.75, .1, .6]), V.norm([-.75, .1, .6])] });
    return { eye: [.25, 1.5, 4.5], at: [.24, 1.24, 0], fov: 36, asp: 1.34, span: 1.45, lit: [.2, 1.0, 0], lamp: [-1.8, 4.6, 3.4] };
  },

  shaker(s, P, I, now) {
    const S = this.S, a = I.glow('shaker', 260), b = I.glow('tamb', 520), h = s.h, p = s.p, gr = this.gr = (this.gr || 0) * .85 + (a + b) * .15; this.riser(.85); if (this.struck('shaker', 260)) this.nodT = now; const dance = Math.sin(now / 260) * .03 * Math.min(1, gr * 2);
    const rh = [.4 - h * .0052, 1.24 + p * .0085, .3 + a * .03], d = V.norm([.1 - h * .012, .9 + p * .006, .5 - p * .012]), c = V.mad(rh, d, .2), tl = { c: '#1f9e8f', r: .25 }, yel = { c: '#f0b52c', r: .3 }; S.cyl(V.mad(rh, d, -.08), V.mad(rh, d, .12), .012, { c: '#c98a4b', r: .4, w: 1 }, .015); S.ball(V.mad(rh, d, -.085), .015, JOINT); S.ball(c, [.066, .088, .066], lit(tl, a * .5, I.hot), d); for (const q of [-.35, 0, .35]) S.put('ring', frame(V.mad(c, d, q * .088), d, [1, 0, 0], [.066 * Math.sqrt(1 - q * q) * 1.0, .1, .066 * Math.sqrt(1 - q * q)]), q ? yel : { c: '#e2452f', r: .3 });
    if (a > .5 && Math.random() < .7) this.burst(V.mad(c, d, .07), 2, .35, .9, .016);
    const lh = [-.4 - h * .0032, 1.3 + p * .0035 + b * .03, .3], shake = b * Math.sin(now / 13) * .16, n = V.norm([.25 + shake, .35 + shake * .6, 1]), side = V.norm(V.cross([0, 1, 0], n)), upv = V.cross(n, side), tc = V.mad(lh, upv, .135), tr = .135; S.put('hoop', frame(V.mad(tc, n, -.022), n, side, [tr, .044, tr]), { c: '#c0392b', r: .3 }); S.put('disc', frame(V.mad(tc, n, .017), n, side, [tr * .95, .004, tr * .95]), lit(IVORY, b * .35, I.hot)); for (let i = 0; i < 9; i++) { const q = i / 9 * 6.283 + .35, o = V.add(V.mul(side, Math.cos(q)), V.mul(upv, Math.sin(q))), j = b * Math.sin(now / 9 + i * 2.1) * .009; for (const e of [-1, 1]) S.put('disc', frame(V.mad(V.mad(tc, o, tr * 1.03), n, e * (.0055 + Math.abs(j))), V.norm(V.mad(n, o, j * 22)), side, [.025, .002, .025]), lit(BRASS, b * .4, I.hot)); } if (this.struck('tamb', 520)) { this.wave(V.mad(tc, n, .03), tr, n, 2.4, .45); this.burst(tc, 12, .6, .6); }
    const f = this.figure({ hip: [dance, .945 - Math.abs(dance) * .4, 0], lean: [-dance * .8 - h * .0006, .01], nod: Math.sin(now / 260 + 1) * .4 * Math.min(1, gr * 2), feet: [[-.13, .012, .02], [.14, .012 + Math.max(0, dance) * 1.2, .05]], hands: [lh, rh], hints: [[-1, -.9, -.1], [1, -.9, -.1]], grips: [side, d], dirs: [V.norm(V.add(V.mul(upv, .8), [.15, .2, .2])), V.norm([-.5, .3, .75])] });
    S.put('hat', frame(V.mad(f.head, f.hu, .084), f.hu, [1, 0, 0], [.21, .12, .22]), { c: '#e9c46a', r: .8 }); S.put('ring', frame(V.mad(f.head, f.hu, .104), f.hu, [1, 0, 0], [.09, .2, .096]), { c: '#e2452f', r: .8 });
    this.label('Shaker', [.4 - h * .0052, 1.6 + p * .0085 * .6, .3], a > .1); this.label('Tambourine', [lh[0] - .06, lh[1] + .37, .3], b > .1); return { eye: [0, 1.25, 3.05], at: [0, 1.03, 0], fov: 38, asp: .95 };
  }
};
