// Harp, cello and electric guitar.
import { clamp } from '../play/players.js';
import { V, frame, at } from './stage3d.js';
import { R, STEEL, BRASS, BLACK, IVORY, STRING, lit } from './materials.js';

export default {
  harp(s, P, I, now) {
    const S = this.S, wood = { c: '#6b3218', r: .25, w: .8 }, gold = BRASS, n = I.notes.length || 15, z = .16, X = i => -.42 + i / (n - 1) * .82, bot = x => .2 + (x + .5) * 1.02, top = x => 1.72 - .62 * (x + .5) + .28 * (x + .5) ** 2 + .07 * Math.sin((x + .5) * 6);
    this.riser(.95); S.cyl([-.52, .1, z], [-.52, 1.76, z], .032, gold, .026); for (const y of [.14, .2, 1.6, 1.68]) S.ring([-.52, y, z], y < 1 ? .038 : .032, gold); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; S.cyl([-.52 + Math.cos(a) * .031, .24, z + Math.sin(a) * .031], [-.52 + Math.cos(a) * .026, 1.55, z + Math.sin(a) * .026], .004, gold); }
    S.put('bell', frame([-.52, 1.75, z], [0, 1, 0], [1, 0, 0], [.058, .11, .058]), gold); S.ball([-.52, 1.88, z], [.03, .038, .03], gold); S.box([-.08, .05, z], [.92, .06, .24], wood); S.box([-.08, .085, z], [.86, .02, .2], wood); for (const [x, q] of [[-.48, -.09], [-.48, .09], [.32, -.09], [.32, .09]]) S.ball([x, .025, z + q], .028, gold);
    for (let i = 0; i < 20; i++) { const a = -.52 + i * .053, b = a + .053; S.pill([a, top(a) + .03, z], [b, top(b) + .03, z], .034 - .0006 * i, gold); }
    const d = V.norm([1, 1.02, 0]); S.pill([-.48, .13, z - .06], [.46, bot(.46) - .06, z - .06], .095, wood, .05); S.box([-.01, bot(-.01) - .016, z - .005], [.05, 1.36, .02], { c: '#e3bb80', r: .35, w: 1 }, d, [1, -1, 0]);
    for (let i = 0; i < n; i++) {
      const x = X(i), l = I.glow(i, 900), a = [x, bot(x), z], b = [x, top(x), z], on = i === P.note, m = lit(i % 7 === 0 ? { c: '#c8322b', r: .3 } : i % 7 === 3 ? { c: '#27336e', r: .3 } : STRING, l * .9, I.hot), r = (on ? .0044 : .0027) + .002 * l, w = Math.sin(now / 9 + i) * .013 * l * l;
      let q = a; for (let j = 1; j <= (l > 0 ? 6 : 1); j++) { const t = j / (l > 0 ? 6 : 1), p = V.add(V.mix(a, b, t), [Math.sin(t * Math.PI) * w, 0, 0]); S.cyl(q, p, r, m); q = p; }
      S.ball(b, .008, STEEL); S.ball(a, .006, BLACK); if (this.struck(i, 900)) { this.burst(V.mix(a, b, .5), 5, .22, .8, .017); this.wave(V.mix(a, b, .5), .02, [0, 0, 1], 4, .45); } this.label(I.notes[i], [x + .035, bot(x) - .085, z + .1], on);
    }
    const x = clamp(-s.h / 90, -.47, .45) * .86, y = bot(x) * .56 + top(x) * .44 + clamp(s.p, -30, 30) * .003, dir = V.norm([-.55, .1, .8]), hand = V.mad([x, y, z - .004], dir, -.074); this.stool(.5, -.32, .1);
    const lx = clamp(x - .27, -.42, .05), ldir = V.norm([.5, .15, .8]); this.figure({ hip: [.12, .59, -.32], lean: [x * .12, .06], nod: -x * .8, feet: [[-.12, .012, .02], [.4, .012, .0]], hands: [V.mad([lx, y - .12 + Math.sin(now / 900) * .012, z - .03], ldir, -.074), hand], hints: [[-1, -.6, -.2], [1, -.6, -.2]], dirs: [ldir, dir] });
    return { eye: [-.42, 1.3, 2.95], at: [-.02, .95, 0], fov: 35, asp: .74 };
  },

  cello(s, P, I, now) {
    const S = this.S, up = V.norm([-.13, 1, -.27]), O = [.04, .2, .2], M = frame(O, up), wood = { c: '#a84a18', r: .14, w: .7 }, edge = { c: '#5e2409', r: .25 }, dark = { c: '#1b1210', r: .3 }, H = .76, L = p => at(M, p), F = V.norm(V.cross([1, 0, 0], up)); this.riser(.9);
    S.put('cello', frame(O, up, [1, 0, 0], [1, H, .13]), wood); for (const t of [.062, -.062]) S.put('cello', frame(L([0, -.004, t]), up, [1, 0, 0], [1.025, H + .008, .008]), edge); S.cyl(L([0, 0, 0]), [.02, .012, .33], .007, STEEL); S.ball(L([0, .0, 0]), .018, dark);
    S.box(L([0, H + .2, .035]), [.034, .44, .03], wood, up); S.box(L([0, H + .06, .083]), [.046, .72, .014], dark, up); S.ball(L([0, H + .01, .03]), [.04, .06, .04], wood, up);
    for (const x of [-1, 1]) { const q = [[.075, .285], [.083, .3], [.075, .325], [.066, .37], [.062, .41], [.055, .43], [.046, .42]]; for (let i = 0; i < q.length - 1; i++) S.pill(L([x * q[i][0], q[i][1], .132 + (.08 - q[i][0]) * .15]), L([x * q[i + 1][0], q[i + 1][1], .132 + (.08 - q[i + 1][0]) * .15]), .0042, dark); S.ball(L([x * .07, .29, .134]), .009, dark); S.ball(L([x * .05, .415, .138]), .008, dark); }
    S.box(L([0, .355, .16]), [.092, .05, .01], { c: '#e6bf87', r: .5 }, up); for (const x of [-.034, .034]) S.box(L([x, .335, .15]), [.014, .03, .012], { c: '#e6bf87', r: .5 }, up); S.box(L([0, .17, .143]), [.046, .19, .016], dark, up);
    { const q = i => { const a = i * .5 + 3.6, r = .03 - i * .0015; return L([0, H + .455 + Math.sin(a) * r, .035 + Math.cos(a) * r]); }; for (let i = 0; i < 16; i++) S.pill(q(i), q(i + 1), .0125 - i * .0003, wood); S.pill(L([-.022, H + .455, .035]), L([.022, H + .455, .035]), .009, wood); } for (const [x, y] of [[-1, .36], [1, .37], [-1, .405], [1, .415]]) { S.cyl(L([0, H + y, .03]), L([x * .06, H + y, .03]), .005, dark); S.ball(L([x * .066, H + y, .03]), [.007, .017, .012], dark); }
    // seen in the mirror: the high A string is on the left, the low C string on the right, next to the bow hand
    const act = P.string ?? 1, air = I.air, hy = i => Math.abs(i - 1.5) < 1 ? .003 : -.003, sx = i => (i - 1.5) * .0145, nut = i => L([sx(i) * .62, H + .4, .096]), bridge = i => L([sx(i), .385, .186 + hy(i)]), stop = clamp(1 - 2 ** (-s.stop / 12), 0, .6), press = V.add(V.mix(nut(act), bridge(act), stop), V.mul(F, -.006));
    for (let i = 0; i < 4; i++) {
      const on = i === act, a = L([sx(i) * .8, .262, .152]), b = bridge(i), c = on && P.stop > 0 ? press : nut(i), m = lit(i > 1 ? { c: '#c9b48a', r: .3, m: 1 } : STEEL, on ? air * .9 : 0, I.hot), r = .0015 + i * .0005; S.cyl(a, b, r, m); if (c === press) S.cyl(press, nut(i), r, STEEL);
      let q = b; const N = on && air > .03 ? 7 : 1; for (let j = 1; j <= N; j++) { const t = j / N, p = V.add(V.mix(b, c, t), [Math.sin(t * Math.PI) * Math.sin(now / 7) * .007 * air, 0, 0]); S.cyl(q, p, r, m); q = p; }
    }
    // the bow: sweeping the stick draws it, and each string has its own bow angle
    const st = s.str, u = clamp(.5 - s.h / 80, 0, 1), a = (1.5 - st) * .19, d = V.norm([-Math.cos(a), Math.sin(a), -.04]), lo = Math.floor(clamp(st, 0, 3)), hi = Math.min(3, lo + 1), on = i => V.mix(bridge(i), nut(i), .13), touch = V.mad(V.mix(on(lo), on(hi), clamp(st - lo, 0, 1)), F, .003), frog = V.mad(touch, d, -(.07 + .5 * u)), end = V.mad(frog, d, .66), stick = { c: '#7a2f12', r: .22 }, out = V.mul(F, .026), f2 = V.add(frog, out), e2_ = V.add(end, V.mul(F, .02)), mid = V.add(V.mix(frog, end, .52), V.mul(F, .012));
    S.box(V.mix(frog, end, .5), [.011, .66, .002], IVORY, d, V.cross(d, F)); S.cyl(V.mad(f2, d, -.05), f2, .0055, stick); for (let i = 0; i < 6; i++) { const q = t => V.add(V.mix(f2, e2_, t), V.mul(F, -.036 * t * (1 - t))); S.cyl(q(i / 6), q((i + 1) / 6), .0056 - i * .0003, stick, .0053 - i * .0003); } S.box(V.mix(frog, f2, .45), [.013, .05, .022], dark, d, V.cross(d, F)); S.ball(V.mad(f2, d, -.052), [.007, .012, .007], STEEL, d); S.box(V.mix(e2_, end, .5), [.011, .012, .024], IVORY, d, V.cross(d, F));
    if (air > .08) this.drift(V.add(touch, V.mul(F, .02)), [0, .8, .35], air);
    const grip = V.mad(V.mad(f2, d, .012), F, .004), lift = P.stop > 0 ? .004 : .02, lh = V.add(V.mix(nut(1.5), bridge(1.5), Math.max(.06, stop)), V.add(V.mul(F, .004 + lift), [-.05, .0, 0])), vib = Math.sin(now / 30) * .004 * air; this.stool(.5, -.34);
    const ldir = V.norm(V.add([1, -.08, 0], V.mul(F, -.12))); this.figure({ hip: [0, .59, -.34], lean: [-.02 - Math.sin(s.h * R) * .05, .06], nod: .5 + s.h * .004, feet: [[-.37, .012, .2], [.4, .012, .2]], hands: [V.add(V.mad(lh, ldir, -.012), V.mul(up, vib)), grip], hints: [[-1, -.55, .1], [1, -.25 + (st - 1.5) * .35, .1]], grips: [null, d], dirs: [ldir, V.norm(V.add(V.mul(d, .55), V.add(V.mul(F, .25), [-.1, -.35, 0])))] });
    this.ladder(I.notes, P.note, -.72, .5, .85, .1); return { eye: [.1, 1.08, 2.8], at: [-.06, .8, 0], fov: 31, asp: 1 };
  },

  guitar(s, P, I, now) {
    const S = this.S, up = V.norm([-.9, .36, .06]), O = [.2, .86, .17], M = frame(O, up, [.36, .9, 0]), L = p => at(M, p), X = V.norm([M[0], M[1], M[2]]), Z = V.norm([M[8], M[9], M[10]]), hit = I.glow('strum', 900), body = { c: '#c4182c', r: .1 }, white = { c: '#eee7d8', r: .3 }, neck = { c: '#8a5427', r: .35, w: 1 }, board = { c: '#33190e', r: .4 };
    this.riser(1.15); if (this.struck('strum', 900)) { s.str8 = (P.strum || -1); this.burst(L([0, .2, .06]), 12, .55); this.wave([.72, .86, -.42], .16, [0, 0, 1], 3, .5); this.nodT = now; }
    // the guitar: up its own y axis runs from the strap end to the head
    S.put('gbody', frame(O, up, X, [1, .44, .046]), body); S.put('gbody', frame(V.mad(V.mad(O, Z, .0265), up, .012), up, X, [.78, .41, .004]), white); for (const q of [-1, 1]) S.put('ball', frame(L([q * .098, q > 0 ? .43 : .41, 0]), V.norm(V.add(up, V.mul(X, q * .45))), X, [.034, .078, .023]), body);
    const a = L([0, .36, .03]), nut = .9; S.box(L([0, .63, .027]), [.05, .56, .026], neck, up, X); S.box(L([0, .61, .043]), [.052, .6, .007], board, up, X); S.box(L([.008, .985, .022]), [.075, .15, .016], body, V.norm(V.add(up, V.mul(X, .12))), X);
    for (let i = 0; i < 15; i++) { const y = nut - (nut - .09) * (1 - 2 ** (-(i + 1) / 12)); S.box(L([0, y, .048]), [.05, .0022, .003], STEEL, up, X); if ([2, 4, 6, 8, 11].includes(i)) S.ball(L([0, y + .012, .046]), [.006, .006, .003], IVORY, up); }
    for (let i = 0; i < 6; i++) { const q = i % 2 ? 1 : -1, y = .94 + (i >> 1) * .042; S.cyl(L([.008 + q * .03, y, .022]), L([.008 + q * .062, y, .022]), .004, STEEL); S.ball(L([.008 + q * .066, y, .022]), [.009, .012, .006], STEEL, up); }
    for (const [y, h] of [[.31, .03], [.235, .03], [.155, .034]]) { S.box(L([0, y, .034]), [.088, h, .014], BLACK, up, X); for (let i = 0; i < 6; i++) S.ball(L([(i - 2.5) * .0118, y, .042]), .0035, STEEL); } S.box(L([0, .085, .036]), [.09, .035, .014], STEEL, up, X); for (const [x, y] of [[-.1, .16], [-.112, .1], [-.1, .04]]) S.cyl(L([x, y, .026]), L([x, y, .046]), .015, BRASS, .012);
    for (let i = 0; i < 6; i++) { const x = (i - 2.5) * .0088, m = lit(STEEL, hit * .8, I.hot), r = .0011 + (5 - i) * .00022; let q = L([x * 1.15, .09, .05]); const N = hit > .03 ? 8 : 1; for (let j = 1; j <= N; j++) { const t = j / N, p = L([x * (1.15 - .25 * t) + Math.sin(t * Math.PI) * Math.sin(now / 8 + i * 1.7) * .006 * hit * hit, .09 + (nut - .09) * t, .05]); S.cyl(q, p, r, m); q = p; } }
    // the amplifier stack: cones jump with every strum
    const amp = { c: '#201d22', r: .75 }, cloth = { c: '#4a3f3a', r: .95 }, j = hit * hit; for (const [y, h, n] of [[.36, .7, 4], [.86, .24, 0]]) { S.box([.78, y, -.6], [.74, h, .32], amp); S.box([.78, y, -.435], [.68, h - .06, .01], n ? cloth : { c: '#b98a3a', r: .4, m: .6 }); for (let k = 0; k < n; k++) { const c = [.78 + (k % 2 ? .165 : -.165), y + (k > 1 ? .16 : -.16), -.428]; S.ring(c, .135, BLACK, [0, 0, 1]); S.put('disc', frame(V.add(c, [0, 0, -.01 + .02 * j * Math.abs(Math.sin(now / 16))]), [0, 0, 1], [1, 0, 0], [.125, .008, .125]), lit({ c: '#2c262a', r: .6 }, j * .35, I.hot)); S.ball(V.add(c, [0, 0, .004]), [.045, .045, .018], BLACK); } } for (let i = 0; i < 7; i++) S.cyl([.55 + i * .065, .86, -.43], [.55 + i * .065, .86, -.41], .017, IVORY, .013); S.ball([1.06, .86, -.425], .013, lit({ c: '#702018', r: .3 }, .5 + .5 * hit, '#ff3a20'));
    this.path([L([-.1, .06, 0]), [.4, .3, .2], [.44, .03, .34], [.62, .025, .4], [.86, .03, .2], [1.05, .12, -.25], [1.0, .8, -.42]], .0065, BLACK);
    // the player: the strumming hand crosses the strings with the stick
    const fr = [.45, .52, .58, .65, .72, .79], n6 = clamp(s.note, 0, 5), fy = fr[Math.floor(n6)] + ((fr[Math.min(5, Math.floor(n6) + 1)]) - fr[Math.floor(n6)]) * (n6 % 1), off = clamp((s.p + 4) * .0042, -.12, .13), pick = L([off, .27, .075]), nod = Math.exp(-(now - (this.nodT || -1e4)) / 260), bd = V.norm(V.add(V.mul(up, .55), [-.05, -.35, .1])), lh = L([.0, fy, .012]);
    S.put('ball_s', frame(V.mad(pick, bd, .068), bd, X, [.013, .018, .003]), { c: '#ffd23a', r: .2 });
    const f = this.figure({ hip: [.02, .945 - nod * .012, 0], lean: [-s.h * .0009, .02 + nod * .05], nod: -.55 - s.h * .006, feet: [[-.24, .012, .05], [.24, .012, -.02]], hands: [V.add(lh, V.mul(Z, -.018)), V.mad(pick, Z, .012)], hints: [[-1, -1, .1], [1, .1, -.5]], grips: [up, null], dirs: [V.norm(V.add(X, V.mul(Z, .35))), bd] });
    for (let i = 0; i < 13; i++) { const row = i % 3 - 1, t = (i / 3 | 0) / 4, b = V.add(f.head, V.add(V.mul(f.hu, .098 + Math.sin(t * 2.8) * .016 - Math.abs(row) * .008), [row * .024, 0, .055 - t * .13])); S.cyl(b, V.add(b, V.add(V.mul(f.hu, .1 + .025 * Math.sin(i * 5.1)), [row * .038 + nod * .02, 0, -.01 - t * .06])), .021, { c: i % 2 ? '#26c6b8' : '#1aa89c', r: .6 }, .002); }
    this.path([L([0, .01, -.02]), [.24, 1.0, -.08], [.1, 1.28, -.135], [-.06, 1.46, -.07], [-.115, 1.47, .04], [-.13, 1.36, .125], [-.13, 1.2, .135], L([.1, .47, -.01])], .011, { c: '#20303c', r: .8 }, 3);
    this.row(I.notes, P.note, 1.98, -.58, .4); return { eye: [-.1, 1.22, 3.15], at: [.0, 1.02, 0], fov: 37, asp: .95, span: 1.1 };
  }
};
