// Public-domain pieces for the orchestra, written out beat by beat. The conductor's downbeat plays the next beat.
const S = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = t => S[t[0]] + (t[1] === '#' ? 1 : t[1] === 'b' ? -1 : 0) + 12 * (+t.slice(-1) + 1);
const chord = c => { const m = c.match(/^([A-G][#b]?)(m?)$/), r = (S[m[1][0]] + (m[1][1] === '#' ? 1 : m[1][1] === 'b' ? -1 : 0) + 12) % 12; return { r, t: (r + (m[2] ? 3 : 4)) % 12, f: (r + 7) % 12 }; };
const near = (pc, lo) => lo + (((pc - lo) % 12) + 12) % 12;                    // the lowest note with this name at or above lo
// "F#4 F#4:2 E4:.5" -> notes with a start and a length in beats
const line = s => { let at = 0; const out = []; for (const w of s.split(/[\s|]+/).filter(Boolean)) { const [n, d] = w.split(':'), dur = d ? +d : 1; if (n !== '-') out.push({ m: midi(n), at, dur }); at += dur; } return { notes: out, len: at }; };
const bars = s => s.split(/[\s|]+/).filter(Boolean);

function build(sections) {                       // each section: { tune, chords, parts: [[part, octave shift, loudness]], pad, bass, drum, chordBeats }
  const beats = [];
  for (const s of sections) {
    const tune = line(s.tune), base = beats.length, per = s.chordBeats || 1, ch = bars(s.chords), add = (at, n) => { const b = base + Math.floor(at + 1e-6); (beats[b] = beats[b] || []).push({ ...n, at: at - Math.floor(at + 1e-6) }); };
    for (let i = 0; i < tune.len; i++) beats[base + i] = beats[base + i] || [];
    for (const [part, oct, v] of s.parts) for (const n of tune.notes) add(n.at, { part, m: n.m + 12 * oct, dur: n.dur, v });
    for (let i = 0; i < tune.len; i += per) {
      const c = chord(ch[(i / per) % ch.length]), fresh = !i || ch[(i / per) % ch.length] !== ch[((i / per) - 1) % ch.length], bar = i % 4 === 0;
      if (s.bass) { add(i, { part: 'bass', m: near(c.r, 33), dur: per, v: s.bass }); add(i, { part: 'celli', m: near(per === 1 && i % 2 ? c.f : c.r, 41), dur: per, v: s.bass }); }
      if (s.pad) { add(i, { part: 'viola', m: near(c.t, 57), dur: per, v: s.pad }); add(i, { part: 'viola', m: near(c.f, 53), dur: per, v: s.pad * .8 }); }
      if (s.horn && (bar || fresh)) { let d = per; while ((i + d) % 4 && ch[((i + d) / per) % ch.length] === ch[(i / per) % ch.length]) d += per; add(i, { part: 'horn', m: near(c.r, 50), dur: d, v: s.horn }); add(i, { part: 'horn', m: near(c.t, 55), dur: d, v: s.horn * .85 }); }
      if (s.drum && (bar || (s.drum > .7 && i % 2 === 0))) add(i, { part: 'timpani', m: near(c.r, 41), dur: 1, v: s.drum });
    }
    if (s.counter) for (const [part, oct, v, t] of s.counter) for (const n of line(t).notes) add(n.at, { part, m: n.m + 12 * oct, dur: n.dur, v });
  }
  return beats;
}

const A1 = 'F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | F#4:1.5 E4:.5 E4:2', A2 = 'F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | E4:1.5 D4:.5 D4:2', B = 'E4 E4 F#4 D4 | E4 F#4:.5 G4:.5 F#4 D4 | E4 F#4:.5 G4:.5 F#4 E4 | D4 E4 A3:2';
const cA1 = 'D D D D | D D A A | D D D D | D A A A', cA2 = 'D D D D | D D A A | D D D D | A A D D', cB = 'A A D D | A A D D | A A D A | Bm E A A';
const ode = [
  { tune: A1, chords: cA1, parts: [['celli', -1, .7]] , bass: .3 }, { tune: A2, chords: cA2, parts: [['celli', -1, .7], ['viola', 0, .5]], bass: .4 },
  { tune: B, chords: cB, parts: [['violin', 0, .75]], bass: .5, pad: .4 }, { tune: A2, chords: cA2, parts: [['violin', 0, .8], ['flute', 1, .5]], bass: .5, pad: .5 },
  { tune: B, chords: cB, parts: [['violin', 1, .8], ['violin', 0, .6]], bass: .6, pad: .5, horn: .5, drum: .4 }, { tune: A1, chords: cA1, parts: [['violin', 1, .9], ['trumpet', 1, .75], ['flute', 1, .5]], bass: .75, pad: .6, horn: .65, drum: .8 }, { tune: A2, chords: cA2, parts: [['violin', 1, 1], ['violin', 0, .7], ['trumpet', 1, .85], ['flute', 1, .5]], bass: .85, pad: .6, horn: .75, drum: 1 }
];
const K = t => t.replace(/\b([A-G]#?\d)\b(?!:)/g, '$1:.5');                    // plain notes here are half a beat
const M1 = K('B3 C#4 D4 E4 F#4 D4 F#4:1 | F4 C#4 F4:1 E4 C4 E4:1 | B3 C#4 D4 E4 F#4 D4 F#4 B4 | A4 F#4 D4 F#4 A4:2'), M2 = K('F#4 G#4 A#4 B4 C#5 A#4 C#5:1 | D5 A#4 D5:1 C#5 A#4 C#5:1 | F#4 G#4 A#4 B4 C#5 A#4 C#5:1 | D5 A#4 D5:1 C#5:2');
const m1 = 'Bm Bm Bm Bm | C# C# C C | Bm Bm Bm Bm | D D D D', m2 = 'F# F# F# F#';
const king = [
  { tune: M1, chords: m1, parts: [['celli', -1, .5]], bass: .25 }, { tune: M1, chords: m1, parts: [['celli', -1, .6], ['viola', 0, .4]], bass: .35 }, { tune: M2, chords: m2, parts: [['viola', 0, .55]], bass: .4 }, { tune: M2, chords: m2, parts: [['viola', 0, .6], ['violin', 0, .5]], bass: .45 },
  { tune: M1, chords: m1, parts: [['violin', 1, .7], ['viola', 0, .5]], bass: .6, drum: .5 }, { tune: M1, chords: m1, parts: [['violin', 1, .8], ['flute', 1, .6], ['celli', -1, .7]], bass: .7, drum: .6 }, { tune: M2, chords: m2, parts: [['violin', 0, .85], ['trumpet', 0, .7]], bass: .8, drum: .85, horn: .6 }, { tune: M2, chords: m2, parts: [['violin', 0, .9], ['violin', 1, .7], ['trumpet', 0, .8]], bass: .9, drum: .9, horn: .7 },
  { tune: M1, chords: m1, parts: [['violin', 1, 1], ['trumpet', 1, .9], ['flute', 1, .6], ['celli', -1, .9]], bass: 1, drum: 1, horn: .85 }, { tune: 'B4 - B4 - | B4 F#4 B4:2', chords: 'Bm Bm Bm Bm Bm F# Bm Bm', parts: [['violin', 0, 1], ['violin', 1, .9], ['trumpet', 0, 1]], bass: 1, drum: 1, horn: 1, pad: .8 }
];
const P1 = 'F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2', P2 = 'D5:2 C#5:2 B4:2 A4:2 G4:2 F#4:2 G4:2 E4:2', P3 = 'D4 F#4 A4 G4 F#4 D4 F#4 E4 D4 B3 D4 A4 G4 B4 A4 G4', P4 = 'F#5 D5:.5 E5:.5 F#5 D5:.5 E5:.5 F#5:.5 F#4:.5 G4:.5 A4:.5 B4:.5 C#5:.5 D5:.5 E5:.5 D5 F#4:.5 G4:.5 A4 B4:.5 A4:.5 G4:.5 A4:.5 F#4:.5 G4:.5 A4 D5:1';
const cC = 'D A Bm F#m G D G A';
const canon = [
  { tune: '-:2 -:2 -:2 -:2 -:2 -:2 -:2 -:2', chords: cC, parts: [], bass: .55, chordBeats: 2 }, { tune: P1, chords: cC, parts: [['violin', 0, .6]], bass: .55, chordBeats: 2 }, { tune: P2, chords: cC, parts: [['violin', 0, .7]], bass: .55, pad: .35, chordBeats: 2, counter: [['violin', 0, .5, P1]] },
  { tune: P3, chords: cC, parts: [['violin', 0, .8]], bass: .6, pad: .4, chordBeats: 2, counter: [['flute', 0, .5, P2]] }, { tune: P4, chords: cC, parts: [['violin', 0, .85]], bass: .7, pad: .45, horn: .45, chordBeats: 2, counter: [['flute', 0, .5, P1], ['viola', 0, .5, P3]] }, { tune: P1, chords: cC, parts: [['violin', 0, .95], ['trumpet', -1, .6]], bass: .85, pad: .55, horn: .65, drum: .6, chordBeats: 2, counter: [['flute', 0, .6, P4], ['viola', 0, .6, P2]] }, { tune: 'D5:4', chords: 'D D', parts: [['violin', 0, .9], ['violin', -1, .7]], bass: .8, pad: .6, horn: .6, drum: .6, chordBeats: 2 }
];
export const Score = [{ name: 'Ode to Joy', beats: build(ode), bar: 4 }, { name: 'Mountain King', beats: build(king), bar: 4 }, { name: 'Canon in D', beats: build(canon), bar: 4 }];
