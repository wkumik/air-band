// Dune and Night city: a figure in front of a painted backdrop.
import { clamp } from '../play/players.js';
import { V, frame } from './stage3d.js';
import { CITY, DESERT } from './backdrops.js';
import { R, BLACK, point } from './materials.js';

export default {
  // A wet roof over a neon city. The city is painted by one shader; the figure in the raincoat is real 3D.
  dune(s, P, I, now) {
    const S = this.S, t = now / 1000 % 1000, G = (k, ms) => I.glow(k, ms); if (!this.desert) this.desert = S.paint(DESERT); const lv = s.level, th = G('thopter', 3000), wo = G('worm', 6000), tp = G('thumper', 5500), sh = G('shield', 1100), dr = G('wardrum', 900), ho = G('horn', 3600), ch = G('chant', 3400);
    if (this.struck('thopter', 3000)) this.flySide = P.side || 1; const robe = { c: '#4a3526', r: .9 }, cloth = { c: '#7d5a3a', r: .9 }, iron = { c: '#3b3430', r: .4, m: .7 }, shake = wo > 0 ? Math.sin(Math.PI * (1 - wo)) * .012 : dr * .008, jx = Math.sin(now / 19) * shake, jy = Math.sin(now / 13) * shake;
    S.put('sand', frame([.3, -1.0, .1], [0, 1, 0], [1, 0, 0], [5.2, 1.0, 1.9]), { c: '#d08a4a', r: 1 });
    // the thumper, planted in the sand and pounding while you hear it
    const T = [.98, -.02, -.12], w = tp > 0 ? ((1 - tp) * 5.5 % .68) / .68 : 1, drop = tp > 0 ? (w < .12 ? 1 - w / .12 : w > .5 ? (w - .5) / .5 : 0) : .35; S.cyl(V.add(T, [0, -.1, 0]), V.add(T, [0, .62, 0]), .03, iron); S.cyl(V.add(T, [0, .1, 0]), V.add(T, [0, .17, 0]), .062, iron); const hd = V.add(T, [0, .56 + .2 * drop, 0]); S.cyl(hd, V.add(hd, [0, .14, 0]), .055, { c: '#8a6236', r: .35, m: .6 }); S.cyl(V.add(hd, [0, .14, 0]), V.add(hd, [0, .2, 0]), .018, iron); for (let i = 0; i < 3; i++) { const a = i * 2.09; S.cyl(V.add(T, [0, .3, 0]), V.add(T, [Math.cos(a) * .2, -.04, Math.sin(a) * .2]), .009, iron); }
    if (tp > 0 && w < .06 && this.beatW > .5) { this.wave(V.add(T, [0, .03, 0]), .12, [0, 1, 0], 5, .6); this.burst(V.add(T, [0, .04, 0]), 6, .3, .8, .03); } this.beatW = w;
    // a robed figure on the crest, holding a pale curved blade
    const fx = -.16, d = point(s.h, clamp(s.p + 34, -30, 100)), hand = [fx + .33 - Math.sin(s.h * R) * .28 + jx, 1.2 + Math.sin(s.p * R) * .34 + jy, -.02 - .2 * Math.cos(s.h * R)], wind = Math.sin(now / 620) * .03 + .03, f = this.figure({ face: -1, cloth: robe, coat: [wind], hip: [fx + jx, .93 + jy, .14], lean: [-s.h * .0006, -.02], nod: -s.h * .008, feet: [[fx - .1, 0, .14], [fx + .11, 0, .12]], hands: [[fx - .27, .84, .12], hand], hints: [[-1, -.2, .4], [1, -.6, .3]], grips: [null, d], dirs: [V.norm([-.05, -1, -.15]), V.norm(V.add(V.mul(d, .8), [-.35, -.1, 0]))] });
    S.put('hood', frame(V.mad(f.head, f.hu, -.015), f.hu, [1, 0, 0], [.112, .155, .128]), cloth); S.put('coat', frame(V.add(f.chest, [wind * .4, -.36, .012]), V.norm([-wind * 2, 1, 0]), [1, 0, 0], [.232, .56, .176]), cloth);
    for (let i = 0; i < 15; i++) { const k = i / 14, a = now / 260 - k * 4.2, q = V.add(f.neck, [.06 + k * .52, -.06 - k * .2 + Math.sin(a) * .035 * (1 + k * 2), .12 + Math.cos(a) * .02]); S.ball(q, [.05, .012, .05 - k * .02], cloth, V.norm([Math.sin(a) * .4, 1, .3])); }
    const side = V.norm(V.cross(d, [0, 0, 1])); let a = V.mad(hand, d, .06); S.cyl(V.mad(hand, d, -.075), a, .014, { c: '#c9b48c', r: .5 }); for (let i = 0; i < 9; i++) { const k = (i + 1) / 9, b = V.mad(V.mad(hand, d, .06 + .4 * k), side, .05 * k * k); S.cyl(a, b, .0135 * (1 - (i / 9) ** 2 * .9), { c: '#f1f3e6', r: .15, g: .12 + .7 * s.level * s.bend01 }, .0135 * (1 - k * k * .9)); a = b; }
    if (P.wob > .05) S.speck(V.mad(hand, d, .3), .4, '#fff2d0', .22 * P.wob);
    if (sh > 0) for (let i = 0; i < 9; i++) { const y = .12 + i * .2, k = Math.sin((y - .05) / 1.85 * Math.PI) ** .5; S.halo([fx, y + Math.sin(now / 40 + i) * .012, .1], .46 * k + .02, i % 2 ? '#8fd4ff' : '#ff7a4a', sh * (.35 + .3 * Math.sin(now / 23 + i * 2)), [0, 1, 0], .4); }
    if (this.struck('voice', 700)) for (let i = 0; i < 3; i++) this.wave(V.add(f.head, [0, -.02, -.1 - i * .1]), .12 + i * .1, [0, .15, 1], 7, .8 + i * .25);
    if (this.struck('wardrum', 900)) { this.wave([fx, .03, .1], .4, [0, 1, 0], 6, .8); this.burst([fx, .06, .3], 16, .9, .6, .035); }
    if (Math.random() < .5 + lv) this.bits.push({ p: [-2.2 + Math.random() * 2, .05 + Math.random() * 1.6, .3 + Math.random() * .8], v: [1.2 + Math.random(), .05, 0], t: 0, life: 1.4, size: .008 + Math.random() * .012, g: -.02, soft: 1 });
    if (P.wob > .05) this.row(I.notes, P.note, 2.02, -.62, .42);
    return { eye: [0, 1.35, 3.5], at: [0, 1.3, -.6], fov: 40, asp: 1.05, lamp: [2.6, 2.6, -1.2], sky: { p: this.desert, v: { time: t, pan: s.h * R * .35, tip: s.p * R * .1 + jy, bend: s.bend01, level: lv, drum: dr, thop: th > 0 ? 1 - th : -1, dir: -(this.flySide || 1), worm: wo > 0 ? 1 - wo : -1, horn: ho > .85 ? (1 - ho) / .15 : ho, chant: ch, wind: Math.min(1, lv * .4 + dr + (wo > 0 ? .5 : 0)) } } };
  },

  night(s, P, I, now) {
    const S = this.S, t = now / 1000 % 1000, G = (k, ms) => I.glow(k, ms); if (!this.city) this.city = S.paint(CITY); const lv = s.level, fly = G('flyby', 2600), side = P.side || 1;
    if (this.struck('flyby', 2600)) this.flySide = side; const boom = G('boom', 1500), bl = G('blaster', 420), si = G('siren', 2200), th = G('thunder', 1100), sp = G('spark', 700), sc = G('scanner', 1800), sw = G('swell', 3200); if (this.struck('blaster', 420)) this.shotY = Math.random();
    if (sp > .35) for (let i = 0; i < 4; i++) this.bits.push({ p: [1.16, 1.62, -.5], v: [(Math.random() - .7) * 1.5, Math.random() * 1.2, (Math.random() - .3) * .8], t: 0, life: .3 + Math.random() * .5, size: .02 + Math.random() * .02, g: 4.5 });
    const wet = { c: '#14161f', r: .16 }, coat = { c: '#d99a14', r: .3 }, metal = { c: '#30343f', r: .35, m: .6 }, amber = '#ff9a3c';
    // the parapet, an air vent, and a pole with a broken tube light
    S.box([0, .12, -.62], [9, .24, .14], { c: '#1a1c27', r: .4 }); S.box([0, .255, -.62], [9, .03, .2], wet); for (let i = 0; i < 9; i++) S.box([-3.2 + i * .8, .12, -.545], [.03, .2, .012], metal); S.box([-1.3, .24, -.2], [.44, .48, .4], metal); for (let i = 0; i < 6; i++) S.box([-1.3, .1 + i * .06, .005], [.36, .012, .02], BLACK, V.norm([0, 1, .6])); S.put('hoop', frame([-1.3, .48, -.2], [0, 1, 0], [1, 0, 0], [.15, .07, .15]), BLACK); const fa = now / 160; for (let i = 0; i < 3; i++) S.box(V.add([-1.3, .52, -.2], [Math.cos(fa + i * 2.09) * .07, 0, Math.sin(fa + i * 2.09) * .07]), [.13, .008, .035], metal, [0, 1, 0], [Math.cos(fa + i * 2.09), 0, Math.sin(fa + i * 2.09)]); if (Math.random() < .2) this.bits.push({ p: [-1.3, .56, -.2], v: [.1 + Math.random() * .1, .35, 0], t: 0, life: 1.6, size: .16, g: -.05, soft: .1, dim: .1 });
    S.cyl([1.16, .24, -.6], [1.16, 1.86, -.6], .022, metal); S.pill([1.16, 1.8, -.6], [.86, 1.8, -.55], .014, metal); const fl = sp > 0 ? (Math.sin(now / 13) > 0 ? 1.4 : .1) : .75 + .25 * Math.sin(now / 340) * Math.sin(now / 97); S.pill([1.16, 1.18, -.565], [1.16, 1.66, -.565], .017, { c: '#ff3f7a', r: .3, g: fl }); S.pill([1.08, 1.3, -.565], [1.08, 1.56, -.565], .013, { c: '#35d8ff', r: .3, g: fl * .8 });
    // the figure looks out over the city; the stick is a rod of light
    const fx = -.18, d = point(s.h, clamp(s.p + 38, -30, 100)), hand = [fx + .33 - Math.sin(s.h * R) * .28, 1.2 + Math.sin(s.p * R) * .34, -.02 - .2 * Math.cos(s.h * R)], wind = Math.sin(now / 700) * .02, f = this.figure({ face: -1, cloth: coat, coat: [wind], hip: [fx, .93, .14], lean: [-s.h * .0006, -.02], nod: -s.h * .008, feet: [[fx - .1, 0, .14], [fx + .11, 0, .12]], hands: [[fx - .27, .84, .12], hand], hints: [[-1, -.2, .4], [1, -.6, .3]], grips: [null, d], dirs: [V.norm([-.05, -1, -.15]), V.norm(V.add(V.mul(d, .8), [-.35, -.1, 0]))] });
    const col = P.glowColor || '#7ff0ff'; S.cyl(V.mad(hand, d, -.07), V.mad(hand, d, .09), .013, BLACK); S.pill(V.mad(hand, d, .09), V.mad(hand, d, .52), .0095, { c: col, r: .3, g: 1 + lv }); S.speck(V.mad(hand, d, .32), .55, col, .13 + .16 * lv); S.put('hood', frame(V.mad(f.head, f.hu, -.015), f.hu, [1, 0, 0], [.106, .148, .122]), coat); S.put('ring', frame([fx, 1.0, .15], [0, 1, 0], [1, 0, 0], [.172, .3, .127]), BLACK);
    // where the roof starts in the picture, so the painted reflection lines up with the wall
    let ledge = -.5; if (S.vp) { const q = S.screen([0, 0, -.55]), n = S.inset || {}, cw = S.c.clientWidth, ch = S.c.clientHeight, fw = Math.max(cw * .25, cw - (n.left || 0) - (n.right || 0)), fh = Math.max(ch * .25, ch - (n.top || 0) - (n.bottom || 0)); if (q && this.wasNight) ledge = ((n.top || 0) + fh / 2 - q[1]) * 2 / Math.min(fh, fw * 1.1); } this.wasNight = true;
    const flash = th > .8 ? 1 : th > .55 ? .15 : th * .9;
    return { eye: [0, 1.35, 3.5], at: [0, 1.3, -.6], fov: 40, asp: 1.05, lamp: [2.2, 3.4, .4], sky: { p: this.city, v: { ledge, time: t, pan: s.h * R * .35, tip: s.p * R * .1, bend: s.bend01, level: Math.max(lv, sw * .8), boom, blast: bl > 0 ? 1 - bl : -1, shot: this.shotY || .5, siren: si, flash, bolt: th, scan: sc, spark: fl, fly: fly > 0 ? 1 - fly : -1, dir: -(this.flySide || 1) } } };
  }
};
