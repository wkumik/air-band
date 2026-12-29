// The jointed wooden figure, light effects, and everything the scenes have in common.
import { clamp } from '../play/players.js';
import { V, frame, curve, lathe, plate } from './stage3d.js';
import { R, BODY, JOINT, STEEL, BLACK, RUBBER, tint } from './materials.js';

export class Scenes {
  constructor(S) {
    this.S = S; this.s = { p: 0, h: 0, ap: -15, ah: 0, open: .5, press: 0, bend: .5, twist: 0, air: 0, sway: 0, stop: 0, str: 1, note: 3 };
    this.was = {}; this.bits = []; this.waves = []; this.then = 0; this.drip = 0;
    const PTS = [[0, .02], [.015, .1], [.05, .155], [.12, .19], [.24, .205], [.36, .185], [.43, .16], [.445, .165], [.47, .135], [.54, .118], [.61, .13], [.635, .152], [.65, .148], [.74, .165], [.84, .16], [.92, .13], [.97, .075], [1, .02]];
    const SM = [...curve(PTS.slice(0, 8), 6), ...curve(PTS.slice(8, 12), 6), ...curve(PTS.slice(12), 6)], outline = y => { let i = 0; while (i < SM.length - 2 && SM[i + 1][0] < y) i++; const [a, u] = SM[i], [b, v] = SM[i + 1]; return u + (v - u) * clamp((y - a) / (b - a), 0, 1); };
    S.mesh('cello', plate(outline, 120)); S.mesh('drum', lathe([[0, 0], [.96, 0], [1, .03], [1, .97], [.96, 1], [0, 1]], 48));
    S.mesh('cymbal', lathe([[0, .1], [.12, .1], [.2, .055], [.6, .03], [1, 0], [1, -.006], [.2, .04], [0, .08]].reverse(), 48));
    S.mesh('pan', lathe(Array.from({ length: 31 }, (_, i) => { const u = -1 + i / 15, a = Math.sqrt(1 - Math.min(1, Math.abs(u)) ** 1.9); return [a, u * (u > 0 ? .34 : .3)]; }), 72, true));
    S.mesh('kilt', lathe([[1.34, 0], [1.22, .3], [1.05, .7], [1, 1], [0, 1]], 40));
    S.mesh('bell', lathe(curve([[0, 0], [.5, 0], [.55, .1], [.42, .35], [.42, .75], [1, 1], [.9, 1.0], [0, .85]], 3), 28, true));
    const ringOf = p => lathe(curve(p, 3), 40, true), sector = (r0, r1, a0, a1, n = 40) => { const o = [], P = (r, a, y) => [Math.sin(a) * r, y, -Math.cos(a) * r], q = (A, B, C, D, m) => { for (const v of [A, B, C, A, C, D]) o.push(...v, ...m); }; for (let i = 0; i < n; i++) { const a = (a0 + (a1 - a0) * i / n) * R, b = (a0 + (a1 - a0) * (i + 1) / n) * R, h = (a + b) / 2; q(P(r0, a, 1), P(r1, a, 1), P(r1, b, 1), P(r0, b, 1), [0, 1, 0]); q(P(r0, a, 0), P(r0, a, 1), P(r0, b, 1), P(r0, b, 0), [-Math.sin(h), 0, Math.cos(h)]); } for (const a of [a0 * R, a1 * R]) q(P(r0, a, 0), P(r1, a, 0), P(r1, a, 1), P(r0, a, 1), [Math.cos(a) * (a < 0 ? -1 : 1), 0, Math.sin(a) * (a < 0 ? -1 : 1)]); return o; };
    S.mesh('tier1', sector(1.76, 4, -84, 84)); S.mesh('tier2', sector(2.32, 4, -80, 80)); S.mesh('tier3', sector(2.9, 4, -72, 72));
    const GP = curve([[0, .03], [.02, .1], [.1, .15], [.24, .165], [.4, .15], [.54, .122], [.66, .12], [.8, .135], [.92, .125], [.985, .08], [1, .03]], 5); S.mesh('gbody', plate(y => { let i = 0; while (i < GP.length - 2 && GP[i + 1][0] < y) i++; const [a, u] = GP[i], [b, v] = GP[i + 1]; return u + (v - u) * clamp((y - a) / (b - a || 1), 0, 1); }, 70));
    S.mesh('cbell', ringOf([[0, 0.02], [.8, .02], [.93, .0], [1, .03], [.9, .14], [.74, .32], [.64, .56], [.58, .78], [.44, .93], [.18, 1], [0, 1]])); S.mesh('horn', lathe(curve([[.14, 0], [.17, .4], [.3, .72], [.62, .92], [1, 1], [.9, .985], [.4, .8], [0, .55]], 3), 20, true)); S.mesh('bowl', lathe(curve([[0, 0], [.45, .06], [.82, .38], [.98, .8], [1, 1]], 3), 24, true)); S.mesh('gong', ringOf([[1, -.9], [1, -.1], [.95, .3], [.5, .42], [.27, .5], [.18, .95], [0, 1.05]])); S.mesh('wire', lathe([[1, 0], [1, 1]], 6)); S.mesh('hoop', lathe([[1, 0], [1.03, 0], [1.03, 1], [1, 1], [.97, 1], [.97, 0], [1, 0]], 40));
    S.mesh('hat', lathe(curve([[.44, -.05], [.7, .02], [1, .16], [.99, .2], [.7, .1], [.47, .12], [.42, .5], [.37, .85], [.2, 1], [0, 1]], 3), 32, true)); S.mesh('coat', lathe(curve([[1.2, 0], [1.25, .012], [1.1, .22], [.93, .45], [.86, .56], [.9, .72], [.97, .86], [.86, .95], [.45, 1.0], [.3, 1.04], [0, 1.05]], 4), 32, true)); S.mesh('hood', lathe(curve([[.62, -1.05], [.86, -.8], [1, -.2], [.96, .35], [.66, .82], [.25, 1.02], [0, 1.06]], 4), 28, true));
    S.mesh('sand', lathe(Array.from({ length: 25 }, (_, i) => { const a = -Math.PI / 2 + i / 24 * Math.PI; return [Math.max(0, Math.cos(a)), Math.sin(a)]; }), 72, true));
    S.mesh('jacket', lathe(curve([[.8, -.02], [.84, .06], [.76, .22], [.67, .4], [.78, .62], [.96, .82], [1, .9], [.84, 1.0], [.34, 1.07], [0, 1.08]], 4), 32, true));
    // the mannequin
    const sm = (p, n = 32, k = 4) => lathe(curve(p, k), n, true);
    S.mesh('limb', sm([[0, 0], [.72, .005], [.95, .05], [1.1, .28], [1.04, .6], [.96, .9], [.75, .995], [0, 1]], 22, 3));
    S.mesh('head', sm([[0, -1], [.3, -.985], [.52, -.86], [.7, -.55], [.88, -.12], [1, .28], [.93, .64], [.68, .88], [.36, .985], [0, 1]], 30));
    S.mesh('chest', sm([[0, -1], [.4, -.99], [.62, -.86], [.76, -.4], [.93, .1], [1, .5], [.86, .82], [.5, .97], [.2, 1], [0, 1]], 36));
    S.mesh('hips', sm([[0, -1], [.42, -.95], [.84, -.6], [1, -.1], [.95, .4], [.74, .85], [.3, 1], [0, 1]], 32));
    S.mesh('skin', lathe([[0, 0], [1, 0], [1, .01]], 40)); S.mesh('disc', lathe([[0, 0], [1, 0], [1, .7], [.985, 1], [0, 1]], 72));
  }
  // ---- the figure
  ball(p, r) { this.S.ball(p, r, JOINT); }
  bone(a, b, r0, r1, m = BODY) { const d = V.sub(b, a), l = V.len(d); if (l < 1e-4) return; this.S.put('limb', frame(a, d, [1, 0, 0], [r0, l, r0]), m, r1 / r0); }
  limb(a, b, r0, r1, m) { const u = V.norm(V.sub(b, a)); if (m) { this.bone(a, b, r0 * 1.12, r1 * 1.2, m); this.S.ball(a, r0 * 1.12, m); return; } this.bone(V.mad(a, u, r0 * .55), V.mad(b, u, -r1 * .55), r0, r1); this.ball(a, r0 * 1.02); this.ball(b, r1 * 1.06); }
  bend(a, b, l0, l1, hint) {          // elbow or knee position, bending towards the hint
    const d = V.sub(b, a), n = Math.min(V.len(d), (l0 + l1) * .999), u = V.norm(d), x = (l0 * l0 - l1 * l1 + n * n) / (2 * n), y = Math.sqrt(Math.max(0, l0 * l0 - x * x));
    return V.mad(V.mad(a, u, x), V.norm(V.mad(hint, u, -V.dot(hint, u))), y);
  }
  // grip: direction of what the hand holds. dir: where the hand points (wrist to fingers); left out, it follows the forearm.
  arm(sh, hand, hint, grip, dir, big = 1) {
    let w = dir ? V.mad(hand, V.norm(dir), -.062) : hand, k = Math.max(1, V.len(V.sub(w, sh)) / .585) * big, e = this.bend(sh, w, .3 * k, .29 * k, hint);
    if (!dir) { dir = V.norm(V.sub(hand, e)); w = V.mad(hand, dir, -.062); e = this.bend(sh, w, .3 * k, .29 * k, hint); }
    this.limb(sh, e, .046, .035, this.cloth); this.limb(e, w, .036, .022, this.cloth); this.hand(w, hand, grip, V.norm(dir));
  }
  hand(w, h, grip, d) {
    const S = this.S, up = [0, 1, 0];
    if (grip) {                       // wrapped around a stick, bow or strap that runs through h along g
      const g = V.norm(grip); let f = V.mad(d, g, -V.dot(d, g)); if (V.len(f) < .15) f = V.cross(g, up); f = V.norm(f); let n = V.norm(V.cross(g, f)); if (V.dot(n, [0, 1, .35]) < 0) n = V.mul(n, -1);
      const palm = V.mad(V.mad(h, n, .017), f, -.022); this.bone(V.mad(w, d, -.004), V.mad(palm, f, .01), .019, .02);
      S.put('ball', frame(palm, f, g, [.036, .035, .015]), BODY);
      for (let i = 0; i < 4; i++) { const o = V.mad(h, g, (i - 1.5) * .0175), a = V.mad(V.mad(o, f, .004), n, .021), b = V.mad(V.mad(o, f, .023), n, .008), c = V.mad(V.mad(o, f, .02), n, -.013), e = V.mad(V.mad(o, f, .002), n, -.019); S.pill(a, b, .0088, BODY, .0083); S.pill(b, c, .0083, BODY, .0078); S.cyl(c, e, .0078, BODY, .0068); S.ball(e, .0068, BODY); }
      const t = V.mad(V.mad(h, g, .03), f, -.024), u = V.mad(V.mad(h, g, .038), f, -.013); S.pill(V.mad(t, n, .008), V.mad(u, n, -.006), .0105, BODY, .0092); S.pill(V.mad(u, n, -.006), V.mad(V.mad(h, g, .034), n, -.018), .0092, BODY, .0075);
    } else {                          // relaxed, fingertips a little below the palm
      let g = V.cross(d, up); if (V.len(g) < .2) g = [1, 0, 0]; g = V.norm(g); let n = V.norm(V.cross(g, d)); if (n[1] < 0) n = V.mul(n, -1); this.bone(V.mad(w, d, -.004), V.mad(h, d, -.012), .019, .021); S.put('ball', frame(V.mad(h, d, -.008), d, g, [.037, .042, .0165]), BODY);
      for (let i = 0; i < 4; i++) { const s = i - 1.5, l = [.92, 1.06, 1, .8][i], a = V.mad(V.mad(h, g, s * .0175), d, .022), b = V.mad(V.mad(V.mad(h, g, s * .02), d, .022 + .027 * l), n, .002), c = V.mad(V.mad(V.mad(h, g, s * .021), d, .022 + .05 * l), n, -.011); S.pill(a, b, .0088, BODY, .008); S.cyl(b, c, .008, BODY, .0066); S.ball(c, .0066, BODY); }
      const q = this.side || 1, a = V.mad(V.mad(h, g, -.03 * q), d, -.016), b = V.mad(V.mad(V.mad(h, g, -.05 * q), d, .012), n, -.007); S.pill(a, b, .0105, BODY, .0085); S.pill(b, V.mad(V.mad(V.mad(h, g, -.05 * q), d, .032), n, -.014), .0085, BODY, .007);
    }
  }
  leg(hip, foot, hint) {
    const an = V.add(foot, [0, .075, 0]), kn = this.bend(hip, an, .43, .42, hint), S = this.S; this.limb(hip, kn, .072, .05, this.cloth); this.limb(kn, an, .052, .03, this.cloth); const z = this.fz || 1, B = this.cloth ? BLACK : BODY;
    S.ball(V.add(foot, [0, .03, .055 * z]), [.041, .03, .09], B); S.ball(V.add(foot, [0, .038, -.005 * z]), [.035, .038, .042], B);
  }
  // o: { hip, lean:[x,z], feet:[l,r], hands:[l,r], hints, grips, dirs, nod, look }. Mirror view: the right hand is on the right of the screen.
  figure(o) {
    this.cloth = o.cloth; const S = this.S, s = this.s, br = Math.sin(this.t / 1150), fz = this.fz = o.face || 1, W = o.cloth || BODY, lean = o.lean || [0, 0], hip = V.add(o.hip, [s.sway * .012, 0, 0]);
    let chest = V.add(hip, [lean[0] + s.sway * .035, .365 + br * .003 + s.air * .006, lean[1] + s.air * .012 * fz]);
    for (let i = 0; i < 2; i++) { const q = o.hands[i]; if (!q) continue; const d = V.sub(q, V.add(chest, [(i * 2 - 1) * .185, .1, 0])), l = V.len(d); if (l > .56) chest = V.mad(chest, d, (l - .56) / l * .6); }   // lean into a long reach instead of pulling the arm off
    const up = V.norm(V.sub(chest, hip)), neck = V.mad(chest, up, .185), nod = o.nod || 0, head = V.add(neck, [nod * .05 + lean[0] * .25 + s.sway * .012, .175, .03 * fz + lean[1] * .3]), hu = V.norm([nod * .4 + s.sway * .12, 1, (-.12 - s.air * .06) * fz]);
    if (o.coat) S.put('coat', frame(V.add(hip, [o.coat[0], -.5, .01]), V.norm([-o.coat[0] * 1.5, 1, 0]), [1, 0, 0], [.205, 1.045, .15]), o.cloth); else if (o.cloth) S.put('jacket', frame(V.mad(hip, up, -.1), up, [1, 0, 0], [.186, .62, .128]), o.cloth); else S.put('hips', frame(hip, up, [1, 0, 0], [.138, .1, .1]), W); if (!o.cloth) S.ball(V.mix(hip, chest, .42), [.095, .1, .078], JOINT, up); if (!o.cloth) S.put('chest', frame(chest, up, [1, 0, 0], [.172 + br * .0015, .185, .11 + br * .003]), W);
    S.cyl(V.mad(chest, up, .14), neck, .058, W, .036); S.cyl(V.mad(neck, up, -.02), V.mad(head, hu, -.07), .034, JOINT, .032); S.ball(V.mad(head, hu, -.085), .04, JOINT); S.put('head', frame(head, hu, [1, 0, 0], [.083, .122, .097]), BODY);
    [-1, 1].forEach((q, i) => {
      const sh = V.add(chest, [q * .188, .105, 0]); this.bone(V.add(chest, [q * .08, .115, 0]), sh, .052, .046, W);
      this.side = q; if (o.hands[i]) this.arm(sh, o.hands[i], (o.hints && o.hints[i]) || [q * .7, -1, -.1], o.grips && o.grips[i], o.dirs && o.dirs[i]);
      if (o.feet) this.leg(V.add(hip, [q * .085, -.035, 0]), o.feet[i], [q * .3, .25, fz]);
    });
    this.side = 1; this.cloth = null; this.fz = 1; return { hip, chest, neck, head, hu };
  }
  stool(y, z, x = 0) { const S = this.S; S.put('disc', frame([x, y - .055, z], [0, 1, 0], [1, 0, 0], [.17, .05, .17]), { c: '#2a2024', r: .5 }); S.ring([x, y - .052, z], .168, STEEL); S.cyl([x, .1, z], [x, y - .05, z], .022, STEEL); S.ring([x, .19, z], .12, STEEL); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .5; S.cyl([x, .22, z], [x + Math.sin(a) * .21, .016, z + Math.cos(a) * .21], .012, STEEL); S.ball([x + Math.sin(a) * .21, .016, z + Math.cos(a) * .21], .017, RUBBER); } }
  riser(r, x = 0, z = 0) { this.S.put('disc', frame([x, .001, z], [0, 1, 0], [1, 0, 0], [r, .012, r]), { c: this.floor, r: 1 }); }
  // ---- light effects
  struck(key, ms = 300) { const l = this.I.glow(key, ms), w = this.was[key] || 0; this.was[key] = l; return l > .2 && l > w + .02; }
  burst(p, n, speed, up = 1, size = .02) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, q = speed * (.35 + Math.random() * .65); this.bits.push({ p: p.slice(), v: [Math.cos(a) * q, up * speed * (.6 + Math.random() * .9), Math.sin(a) * q], t: 0, life: .45 + Math.random() * .45, size: size * (.5 + Math.random() * .7), g: 1.8 }); } }
  wave(p, r, n = [0, 1, 0], to = 2.1, life = .55) { this.waves.push({ p, r, n, to, life, t: 0 }); }
  drift(p, dir, rate, size = .022) {    // notes floating off a sounding instrument
    this.drip += this.dt * rate * 9; while (this.drip > 1) { this.drip--; const j = () => Math.random() - .5; this.bits.push({ p: V.add(p, [j() * .05, j() * .05, j() * .03]), v: V.add(V.mul(dir, .28 + Math.random() * .2), [j() * .16, j() * .1, j() * .1]), t: 0, life: 1 + Math.random() * .7, size: size * (.5 + Math.random() * .8), g: -.12, soft: 1 }); }
  }
  effects() {
    const S = this.S, dt = this.dt; if (this.bits.length > 160) this.bits.splice(0, this.bits.length - 160);
    this.bits = this.bits.filter(b => (b.t += dt) < b.life); for (const b of this.bits) { b.v[1] -= b.g * dt; for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * dt; const k = b.t / b.life; S.speck(b.p, b.size * (b.soft ? .7 + k : 1 - .5 * k), this.I.hot, (b.dim || (b.soft ? .8 * Math.min(1, k * 6) : 1)) * (1 - k) ** (b.soft ? 1 : .6)); }
    this.waves = this.waves.filter(w => (w.t += dt) < w.life); for (const w of this.waves) { const k = w.t / w.life; S.halo(w.p, w.r * (1 + (w.to - 1) * (1 - (1 - k) ** 2.2)), this.I.hot, .75 * (1 - k) ** 1.6, w.n, .35 * (1 - k)); }
  }
  draw(id, g, P, info, now) {         // info: { air, glow(key, ms), bg, hot, notes, played }
    const s = this.s, dt = this.dt = clamp((now - this.then) / 1000, 0, .05); this.then = now; this.t = now; this.I = info; this.floor = tint(info.bg, .87);
    if (id !== this.id) { this.id = id; this.wasNight = false; this.bits = []; this.waves = []; this.was = {}; }
    const ease = ms => 1 - Math.exp(-dt * 1000 / ms), e = (n, v, q) => s[n] += (v - s[n]) * q, fast = 1 - .2 ** (dt * 60);
    e('p', g.pitch, fast); e('h', g.heading, fast); e('ap', g.aim, ease(55)); e('ah', g.aimHeading, ease(55)); e('press', P.pressure || 0, ease(60)); e('bend', P.bend ?? .5, ease(25)); e('twist', P.twist(g), fast); e('open', clamp(.5 + g.heading / 75, .04, 1), fast);
    e('air', clamp(info.air || 0, 0, 1), ease(90)); e('sway', clamp(g.heading / 45, -1, 1), ease(240)); e('stop', P.stop ?? 0, ease(45)); e('str', P.string ?? 1, ease(50)); e('note', P.note ?? 0, ease(40)); if (s.level == null) { s.level = 0; s.bend01 = .5; } e('level', clamp(P.level ?? 0, 0, 1), ease(70)); e('bend01', clamp(P.bend ?? .5, 0, 1), ease(25));
    this.labels = []; if (!this[id]) id = 'drums'; this.S.begin(id === 'orchestra' ? .05 : .022); const cam = this[id](s, P, info, now); this.effects(); this.S.end(cam, info.bg, now); return this.labels;
  }
  label(t, p, on) { if (t != null) this.labels.push({ t, p, on }); }
  // The notes beside the player, low to high, with a bead at the current one.
  ladder(notes, note, x, y, h, z = 0) { const n = notes.length, S = this.S; if (n < 2) return; const Y = i => y + i / (n - 1) * h; S.pill([x + .075, y, z], [x + .075, y + h, z], .004, { c: tint(this.I.bg, .55), r: .5 }); for (let i = 0; i < n; i++) { S.ball([x + .075, Y(i), z], .011, { c: tint(this.I.bg, .55), r: .5 }); this.label(notes[i], [x, Y(i), z], i === note); } if (note != null) S.ball([x + .075, Y(clamp(this.s.note, 0, n - 1)), z], .024, { c: this.I.hot, r: .25, g: .25 + this.s.air * .6 }); }
  // Chord names in a row above the player, left to right like the swing.
  row(names, note, y, x0, x1, z = 0) { const n = names.length; for (let i = 0; i < n; i++) this.label(names[i], [x0 + (x1 - x0) * (n > 1 ? i / (n - 1) : .5), y, z], i === note); }
  wire(a, b, r, m) { const d = V.sub(b, a), l = V.len(d); if (l > 1e-4) this.S.put('wire', frame(a, d, [1, 0, 0], [r, l * 1.06, r]), m); }
  path(P, r, m, k = 4) { for (let i = 0, q = P[0]; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let j = 1; j <= k; j++) { const t = j / k, p = [0, 1, 2].map(x => .5 * (2 * b[x] + (c[x] - a[x]) * t + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * t * t + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * t * t * t)); this.S.cyl(q, p, r, m); this.S.ball(p, r, m); q = p; } } }
  // A bendy cable between two plugs.
  cable(a, b, sag, r, m, n = 8) { let q = a; for (let i = 1; i <= n; i++) { const t = i / n, p = V.add(V.mix(a, b, t), [0, -sag * 4 * t * (1 - t), 0]); this.S.cyl(q, p, r, m); q = p; } }
  sound(P) { try { return P.choices ? (P.choices() || {}).value | 0 : 0; } catch { return 0; } }
}
