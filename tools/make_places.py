"""Builds the Dune and Night city packs. Everything starts as a recording: voices, didgeridoo, strings, drums, gongs, metal, rain, a Roland SH-2.
Usage: python make_places.py <raw folder> <output folder>     Run it after the other two: it borrows their cello, orchestra and bagpipes."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sample_tools import *
from scipy.signal import fftconvolve
rng = np.random.default_rng(7); np.random.seed(7)
index = json.load(open(os.path.join(OUT, 'index.json')))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
find = lambda pat: sorted(glob.glob(os.path.join(glob.escape(RAW), pat), recursive=True))


# ---- tools
def lp(x, f, n=2): return sosfilt(butter(n, f, 'low', fs=SR, output='sos'), x, axis=0)
def norm(x, peak=.95): return x * peak / (np.abs(x).max() + 1e-9)
def level(x, rms): return x * rms / (np.sqrt((x ** 2).mean()) + 1e-9)
def st(x): return x if x.shape[1] == 2 else np.repeat(x, 2, 1)
def pan(x, p): return st(x) * [min(1, 1 - p), min(1, 1 + p)]                    # -1 left, 1 right
def warp(x, rate):                                                               # tape speed: a number, or a curve with one value per output sample
    if np.isscalar(rate): rate = np.full(int((len(x) - 2) / rate), float(rate))
    p = np.cumsum(rate) - rate[0]; p = p[p < len(x) - 2]; x = lp(x, min(.45 * SR, .45 * SR / max(rate.max(), 1e-3)), 4) if rate.max() > 1.01 else x
    return np.stack([np.interp(p, np.arange(len(x)), c) for c in x.T], 1)
def fades(x, a, b):
    x = x.copy(); a, b = int(a * SR), int(b * SR); x[:a] *= np.sin(np.linspace(0, np.pi / 2, a))[:, None]; x[len(x) - b:] *= np.cos(np.linspace(0, np.pi / 2, b))[:, None]; return x
def mix(sec, *parts):                                                            # (sound, start in seconds, gain)
    o = np.zeros((int(sec * SR), 2))
    for x, t, g in parts: x = st(x); i = int(t * SR); n = min(len(x), len(o) - i); o[i:i + n] += x[:n] * g
    return o
def hall(x, sec, wet, top=5000):                                                 # a big stone room
    n = int(sec * SR); t = np.arange(n) / SR; r = rng.standard_normal((n, 2)) * np.exp(-6.9 * t / sec)[:, None]; r = lp(hp(r, 60), top); r /= np.sqrt((r ** 2).sum(0)); x = st(x)
    y = np.stack([fftconvolve(x[:, c], r[:, c]) for c in (0, 1)], 1); y[:len(x)] = y[:len(x)] * wet + x * (1 - wet * .5); y[len(x):] *= wet; return y
def seamless(x, fade):                                                           # fold the end over the start, so it loops
    n = int(fade * SR); L = len(x) - n; t = np.linspace(0, np.pi / 2, n)[:, None]; y = x[:L].copy(); y[:n] = x[:n] * np.sin(t) + x[L:] * np.cos(t); return y


# ---- sources
packs = {}
def pack(name):
    if name not in packs: packs[name] = load(os.path.join(OUT, name + '.flac'), 1)
    return packs[name], index[name]['list']
def hold(name, m, sec, detune=0, skip=0., pick=0, **want):                       # a looped note from another pack, as long as needed
    x, all_ = pack(name); f = hz(m) * 2 ** (detune / 1200); c = [s for s in all_ if s.get('b') and all(s.get(k) == v for k, v in want.items())]
    s = sorted(c, key=lambda s: abs(np.log2(s['f'] / f)))[pick]; p = skip * SR + np.arange(int(sec * SR)) * f / s['f']; a, b = s['a'], s['b']; p = np.where(p >= b - 1, a + (p - a) % (b - 1 - a), p)
    return np.interp(p, np.arange(b), x[s['at']:s['at'] + b, 0])[:, None] * s['g']
VOX = {}
for f in find('x_legato-vocal/**/vowel_sustain/a/*.wav'):                        # one man, singing "a". His files are named an octave higher than he sings
    n = os.path.basename(f)[8:-4]; m = midi(n[0].upper() + n[1:]) - 12; x = hp(load(f, 1), 45); VOX[m] = (level(x, .15), pitch(x, hz(m)))
print('voice', {m: round(1200 * np.log2(f / hz(m))) for m, (x, f) in VOX.items()}, 'cents from the name')
def man(m, sec, detune=0, other=0, start=.0):                                    # other = use a neighbouring note, so a crowd isn't one man copied
    k = min(VOX, key=lambda q: abs(q - m - other)); x, f = VOX[k]; r = hz(m) * 2 ** (detune / 1200) / f; x = x[int(start * SR):]; need = int(sec * SR * r) + 8
    while len(x) < need:
        n = SR; t = np.linspace(0, np.pi / 2, n)[:, None]; y = x[int(.6 * SR):]; x = np.concatenate([x[:-n], x[-n:] * np.cos(t) + y[:n] * np.sin(t), y[n:]])
    return warp(x[:need], r)[:int(sec * SR)]
def crowd(m, sec, n=5, wide=.8):
    o = np.zeros((int(sec * SR), 2))
    for i in range(n): x = man(m, sec, rng.uniform(-14, 14), int(rng.integers(-2, 3)), rng.uniform(0, .5)); o[:len(x)] += pan(x, wide * (2 * i / max(1, n - 1) - 1)) / n ** .5
    return o
D = lambda n: load(find(f'vcsl/{n}')[0], 2)
didg = hp(D('Didgeridoo__Didgeridoo1_Sus8*'), 40)[int(1 * SR):int(13 * SR)]; DIDG = pitch(didg, 71.5); print('didgeridoo', round(DIDG, 1), 'Hz')
def drone(m, sec, start=0.):
    x = warp(level(didg, .15), hz(m) / DIDG); x = seamless(x, 2); x = np.roll(x, -int(start * SR), 0); return np.tile(x, (int(sec * SR) // len(x) + 1, 1))[:int(sec * SR)]
metal = lambda n: load(find(f'x_black-lodge-metal/**/{n}_44k*')[0], 2)
rain = load(find('x_window-rain/**/*.wav')[0], 2)
SH = {}
for f in find('x_sh2/**/open env pwm/**/*.wav'): SH[int(re.match(r'\d+', os.path.basename(f))[0])] = load(f, 1)
def roland(m, sec, detune=0, start=0.):
    k = min(SH, key=lambda q: abs(q - m)); r = 2 ** ((m - k) / 12 + detune / 1200); return warp(SH[k][int(start * SR):], r)[:int(sec * SR)]


# ================ Dune
p = Pack('dune', 2)
def fx(kind, x, g=1., **k): x = norm(hp(x, 28)); p.add(fades(x, .002, min(.4, len(x) / SR / 5)), kind=kind, g=g, **k); print(f'  {kind} {len(x) / SR:.1f} s, rms {np.sqrt((x ** 2).mean()):.3f}')

SAND = [[38, 45, 50, 57], [38, 46, 51, 55], [38, 43, 50, 55]]                    # the same chords as in players.js
for c, notes in enumerate(SAND):
    T = 14
    dark = mix(T, (drone(38, T, c * 2.5), 0, 1.), (drone(26, T, 5 + c), 0, .5), *[(pan(hold('orchestra', notes[0] - 12 * k, T, d, part='bass'), q), 0, .9) for k, d, q in ((0, -5, -.5), (0, 6, .5), (1, 0, 0))], (lp(st(hold('cello', notes[1], T, 0)), 700), 0, .5))
    # cellos driven into distortion, and a crowd of one man
    cel = sum(pan(hold('cello', m, T, d, .2 * i, i % 2), q) for m in notes for i, (d, q) in enumerate(((-9, -.8), (8, .8), (1, 0)))); cel = np.tanh(level(cel, .3) * 3) * .3
    men = sum(crowd(m, T, 5) * g for m, g in zip(notes, (1, .8, .8, .55)))
    bright = mix(T, (lp(hp(cel, 90), 3800), 0, .55), (level(men, .15), 0, 1.), (np.tanh(hp(drone(38, T, 3), 300) * 9) * .1, 0, .6))
    for name, x, r in (('dark', dark, .16), ('bright', bright, .16)): x = seamless(hall(x, 3.5, .45)[:T * SR], 3); p.add(level(x, r), kind=name, chord=c); print('  bed', c, name, round(np.abs(level(x, r)).max(), 2))

sand = seamless(lp(hp(warp(rain, .42), 350), 3200)[:14 * SR], 2)                   # rain on a window at less than half speed is sand in the wind
p.add(level(sand, .1), kind='wind')

WAIL = [45, 46, 50, 51, 54, 55, 57, 58, 60]                                      # the lone voice, note by note, and how he really slides between them
for m in WAIL:
    k = min(VOX, key=lambda q: abs(q - m)); x, f = VOX[k]; x = x[int(.1 * SR):]; n = min(len(x), int(5 * SR)); y, a, b, q = loop(x[:n], int(1.3 * SR), n, 40000, 20000); p.add(st(level(y, .15)), kind='sing', f=round(float(f), 2), m=m, a=a, b=b, g=1.); print('  sing', m, 'from', k, 'seam', round(q, 3))
name = lambda m: ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b'][m % 12] + str(m // 12)
for i, a in enumerate(WAIL):
    for b in WAIL[max(0, i - 2):i + 3]:
        f = find(f'x_legato-vocal/**/vowel_transition/a/vowel_a_{name(b)}_from{name(a)}.wav')
        if a == b or not f: continue
        x = hp(load(f[0], 1), 45); fr = pitch(x[-int(.7 * SR):].repeat(3, 0) if len(x) < 1.3 * SR else x, hz(b)); fr = VOX[b][1] if abs(np.log2(fr / hz(b))) > .06 else fr; p.add(st(level(x, .15)), kind='slide', f=round(float(VOX[b][1]), 2), m=b, was=a)

BD = [D('Bass_Drum_1__BDrumNew_hit_v7_rr1*'), D('Bass_Drum_1__BDrumNew_hit_v7_rr2*'), D('Bass_Drum_1__BDrumNew_hit_v5_rr1*')]; FD = [D(f'Frame_Drum__HDrumL_Hit_v3_rr{i}*') for i in (1, 2)] + [D('Frame_Drum__HDrumL_Hit_v2_rr1*')]
for i in range(3):
    x = mix(2.6, (norm(warp(BD[i], .68)), 0, 1.), (norm(warp(FD[i], .55)), .012, .7), (norm(warp(FD[(i + 1) % 3], .74)), .031, .4), (norm(warp(D(f'Brake_Drum__BrakeDrum1_Hammer_v{i + 1}*'), .5)), .004, .16)); fx('wardrum', hall(np.tanh(norm(x) * 2.4), 2.2, .3, 3000)[:int(3.6 * SR)])

# ornithopter: hand drums beaten 21 times a second as wings, with a didgeridoo for the engine
T = 3.8; t = np.arange(int(T * SR)) / SR; wing = norm(D('Frame_Drum__HDrumS_HitMuted_v3_rr1*'))[:int(.09 * SR)]; wing2 = norm(D('Frame_Drum__HDrumL_HitMuted_v3_rr1*'))[:int(.09 * SR)]; beats = [(fades(warp(w, .8 + .1 * rng.random()), .002, .03), k / 21, .8 + .2 * rng.random()) for k in range(int(T * 21) - 3) for w in ((wing if k % 2 else wing2),)]
eng = level(np.tanh(drone(45, T) * 8), .2) * (.45 + .55 * np.abs(np.sin(np.pi * 21 * t)) ** 3)[:, None]; x = mix(T + .6, *beats) + mix(T + .6, (eng, 0, 1.1), (level(warp(rain, .8)[:int(T * SR)], .1) * (np.abs(np.sin(np.pi * 21 * t)) ** 2)[:, None], 0, 1.))
def pass_by(x, T, at, speed, doppler):                                           # comes from the left, leaves to the right
    t = np.arange(int((T + .5) * SR)) / SR; z = (t - at) * speed; k = z / np.sqrt(1 + z * z); y = warp(x, 1 - doppler * k)[:int(T * SR)]; k = k[:len(y)]; near = (1 / np.sqrt(1 + z * z))[:len(y)]
    far = lp(y, 900); y = far * (1 - near[:, None]) + y * near[:, None]; return y * (near ** 1.5)[:, None] * np.stack([np.minimum(1, 1 - k), np.minimum(1, 1 + k)], 1)
fx('thopter', hall(pass_by(x, T, 1.7, 2.1, .14), 1.5, .2))

# the Voice: the man slowed down, stacked, with his own echo sucked in backwards first
def bark(m, sec, rate): x = warp(man(m, sec * rate + .2, start=.05), rate)[:int(sec * SR)]; return fades(x, .03, sec * .5)
for a, b in ((45, 43), (50, 45)):
    x = mix(2.4, *[(pan(bark(m + d, s, r), q), t0 + dt, g) for m, s, t0 in ((a, .5, .55), (b, 1.3, 1.0)) for d, r, q, dt, g in ((0, .72, 0, 0, 1.), (0, .5, -.5, .012, .9), (3, .8, .7, .03, .4), (-5, .6, .4, .02, .6))]); x = np.tanh(norm(x) * 2.2)
    suck = hall(x[int(.55 * SR):int(1.1 * SR)], 1.2, 1.)[::-1][-int(.6 * SR):]; fx('voice', hall(mix(2.6, (x, 0, 1.), (norm(suck), 0, .4), (norm(warp(BD[0], .45)), .98, .55)), 2.4, .4, 3500)[:int(4 * SR)])

thud = mix(.68, (norm(warp(BD[1], .8)), 0, 1.), (norm(warp(D('Brake_Drum__BrakeDrum2_Hammer1_v2*'), .6)), .4, .14), (norm(warp(metal('dull_metal_collision_06_'.rstrip('_')), .7)), .002, .2)); thud = fades(np.tanh(norm(thud) * 1.8), .001, .08)
fx('thumper', hall(mix(5.6, *[(thud, .68 * k, 1. - .03 * (k % 2)) for k in range(8)]), 1.4, .2, 2500))

g = lambda n: D(f'Gong_1__{n}.wav'); T = 7; t = np.linspace(0, 1, int(T * SR))[:, None]; rise = np.sin(np.pi * t ** 1.3) ** 1.3
growl = np.tanh(level(warp(D('Didgeridoo__Didgeridoo1_Phrase5*'), .42)[:int(T * SR)], .2) * 4); x = mix(T, (norm(warp(g('gong_scrape_mf'), .5)), 0, .8), (norm(warp(g('gong_fff'), .3)), 1.2, .8), (norm(growl), 0, .55), (level(lp(warp(rain, .25), 1800), .16), 0, 1.6), (norm(warp(metal('metal_grit_02'), .3)), 1.6, .35), (level(drone(26, T), .2), 0, 1.2))
fx('worm', hall(np.tanh(norm(x * rise) * 1.8), 3, .3, 3500)[:int(8.5 * SR)])

for i, (w, b) in enumerate((('wobble_05', 1), ('wobble_08', 2))):
    x = mix(1.6, (norm(metal(w)), .05, .8), (norm(D('Brake_Drum__BrakeDrum1_Bowed*'))[int(.6 * SR):int(2 * SR)], 0, .5), (norm(D(f'Brake_Drum__BrakeDrum{b}_Susp_v1*')), .05, .7), (norm(warp(D('Anvil__Anvil_Hit1_v2*'), .5)), .05, .4)); u = np.arange(len(x)) / SR; fx('shield', hall(x * (.7 + .3 * np.sin(2 * np.pi * 47 * u) * np.exp(-u * 2))[:, None], 1.2, .3)[:int(2 * SR)])

T = 4.2; env = lambda x, a: x * np.minimum(1, np.arange(len(x)) / SR / a)[:, None]
x = mix(T, *[(pan(hold('orchestra', m, T, d, .25, part=q), w), 0, g) for q, m, d, w, g in (('horn', 38, 0, -.4, 1.2), ('horn', 45, 5, .5, 1.), ('horn', 50, -4, -.6, 1.), ('trumpet', 50, 3, .3, .6), ('trumpet', 57, -5, .7, .5), ('bass', 26, 0, 0, 1.4), ('bass', 38, 7, .2, 1.))], (drone(38, T, 2), 0, 1.), (drone(26, T, 6), 0, .8), (pan(hold('bagpipes', 62, T, 0, drone=0), .2), .9, .22), (pan(hold('bagpipes', 57, T, 0, drone=0), -.2), .9, .16))
x = np.tanh(level(env(x, .07), .3) * 3.2); fx('horn', hall(fades(mix(T, (x, 0, .5), (norm(warp(BD[0], .5)), 0, .6)), .005, 1.3), 3.5, .4, 4000)[:int(6 * SR)])

# chant: six men, a low D, a hard rhythm
def shout(m, sec):
    o = np.zeros((int((sec + .1) * SR), 2))
    for i in range(6): x = fades(man(m, sec, rng.uniform(-25, 25), int(rng.integers(0, 4)), rng.uniform(.0, .06)), .012, .07); k = int(rng.uniform(0, .018) * SR); n = min(len(x), len(o) - k); o[k:k + n] += pan(x[:n], .9 * (i / 2.5 - 1))
    return o
for v, tune in enumerate(((38, 38, 38, 39, 38, 38, 36), (38, 41, 38, 38, 39, 36, 38))):
    x = mix(3.4, *[(shout(m, s), a, 1.) for m, (a, s) in zip(tune, ((0, .3), (.5, .16), (.75, .16), (1, .34), (1.5, .16), (1.75, .16), (2, .8)))], *[(shout(m - 12, s), a, .5) for m, (a, s) in zip(tune, ((0, .3), (.5, .16), (.75, .16), (1, .34), (1.5, .16), (1.75, .16), (2, .8)))]); x = np.tanh(norm(x) * 2)
    fx('chant', hall(mix(3.4, (x, 0, .8), *[(norm(warp(BD[1], .6)), a, .7) for a in (0, 1, 2)]), 2.5, .35, 3500)[:int(4.6 * SR)])
index['dune'] = p.save(rate=32000)


# ================ Night city
p = Pack('night', 2)
for k in sorted(SH):                                                             # the Roland's own notes, for chords you hold
    x = level(hp(SH[k], 30), .15)[int(.02 * SR):int(5 * SR)]; y, a, b, q = loop(x, int(1.2 * SR), len(x), 60000, 24000); p.add(st(y), kind='pad', f=round(hz(k) * 2 ** 0, 2), a=a, b=b, g=1.); print('  pad', k, 'seam', round(q, 3))
p.add(level(seamless(rain, 1), .1), kind='rain')
x = mix(5, (norm(warp(BD[0], .5)), 0, 1.), (norm(warp(BD[1], .33)), .02, .7), (lp(roland(39, 4, -100) * np.exp(-np.arange(4 * SR) / SR / .9)[:, None], 300), 0, .5), (norm(warp(g('gong_fff'), .4)), 0, .25)); fx('boom', hall(np.tanh(norm(x) * 2), 4.5, .45, 2500)[:int(6 * SR)])
T = 3.6; x = sum(pan(roland(m, T + .6, d), q) for m, d, q in ((42, 0, 0), (42, 11, -.5), (49, -7, .5), (57.4, 0, 0))); x = lp(np.tanh(level(x, .3) * 2), 2600) + level(warp(rain, 1.3)[:len(x)], .25); fx('flyby', hall(pass_by(x, T, 1.5, 2.5, .2), 2, .3))
for m in ('dull_metal_collision_14', 'dull_metal_collision_08'):
    n = int(.6 * SR); u = np.arange(n) / SR; zap = warp(roland(60, 4), .5 + 5 * np.exp(-u / .06) + np.exp(-u / .2)) * np.exp(-u / .16)[:, None]; fx('blaster', hall(np.tanh(mix(.9, (norm(zap), 0, 1.), (norm(warp(metal(m), .7)), 0, .7), (norm(warp(BD[2], .9)), 0, .8)) * 1.8), 1.6, .3))
fx('scanner', hall(mix(1.6, *[(pan(fades(roland(84 + int(rng.choice([0, 3, 5, 7, 10, 12])) - 12, .06, 0, 1), .003, .04), rng.uniform(-.7, .7)), .075 * k, .8) for k in range(19) if rng.random() > .2]), 1.4, .3))
T = 4; u = np.arange(int(T * SR)) / SR; x = warp(roland(69, 9), 1 + .27 * np.sin(2 * np.pi * .55 * u - 1.2)); x = lp(x, 1300) * np.sin(np.pi * np.linspace(0, 1, len(x)))[:, None]; q = np.linspace(-.8, .8, len(x)); fx('siren', hall(st(x) * np.stack([np.minimum(1, 1 - q), np.minimum(1, 1 + q)], 1), 3, .55, 3000)[:int(5 * SR)], .5)
x = mix(6, (norm(warp(BD[0], .3)), 0, 1.), (norm(warp(BD[1], .26)), .35, .8), (norm(warp(BD[0], .22)), .9, .7), (norm(warp(g('gong_f'), .22)), 0, .5), (norm(warp(metal('dull_metal_collision_10'), .25)), 0, .35), (level(lp(warp(rain, .2), 400), .2) * np.exp(-np.arange(int(5 * SR)) / SR / 1.6)[:, None] if len(warp(rain, .2)) == 5 * SR else level(lp(warp(rain, .2)[:5 * SR], 400), .2) * np.exp(-np.arange(5 * SR) / SR / 1.6)[:, None], 0, 1.)); fx('thunder', hall(np.tanh(norm(x) * 1.6), 4, .4, 2000)[:int(7 * SR)])
for m in ('metal_grit_01', 'rapid_clangs_01'): x = hp(warp(metal(m), 1.9), 2200)[:int(.7 * SR)]; u = np.arange(len(x)) / SR; fx('spark', hall(mix(.8, (norm(x * (np.sin(2 * np.pi * 50 * u) > -.2)[:, None]), 0, 1.), (hp(roland(39, .3, 0), 900), 0, .3)), .8, .2), .7)
SKY = [[50, 57, 60, 64, 65], [46, 53, 57, 62, 65], [43, 55, 58, 62, 69], [45, 52, 57, 62, 67]]
for c, notes in enumerate(SKY):                                                  # brass swell: the filter opens and closes over a chord
    T = 4.2; u = np.arange(int(T * SR)) / SR; x = sum(pan(np.pad(y, ((0, max(0, int(T * SR) - len(y))), (0, 0))), q) for m in [notes[0] - 12] + notes for d, q in ((-7, -.7), (6, .7)) for y in (roland(m, T, d, .2 * rng.random()),)); o = np.minimum(1, u / .8) ** 2 * np.where(u > 2.2, np.exp(-(u - 2.2) / .6), 1); y = np.zeros_like(x); cuts = [250, 600, 1300, 2600, 5200]; w = o * 4
    for i, f in enumerate(cuts): y += lp(x, f) * np.maximum(0, 1 - np.abs(w - i))[:, None]
    fx('swell', hall(y * np.minimum(1, o * 1.4 + .05)[:, None], 4, .45)[:int(6 * SR)], .9, chord=c)
index['night'] = p.save(rate=32000)
json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
