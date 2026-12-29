"""Adds the orchestra, guitar, bells and shaker packs to the ones made by make_samples.py.
Usage: python make_more_samples.py <raw folder> <output folder>     (needs ffmpeg, numpy, scipy)"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sample_tools import *

index = json.load(open(os.path.join(OUT, 'index.json')))
O, V = os.path.join(RAW, 'VSCO-2-CE'), os.path.join(RAW, 'VCSL')
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---- orchestra: one looped, sustained recording per note, plus timpani hits. These libraries name notes an octave low.
p = Pack('orchestra', 1)
for part, pat in {'violin': 'VlnEns', 'viola': 'ViolaEns', 'celli': 'susvib_', 'bass': 'BKCtbss', 'horn': 'MOHorn', 'flute': 'LDFlute', 'trumpet': 'Sum_SHTrumpet'}.items():
    for f in sorted(glob.glob(os.path.join(O, pat + '*.wav'))):
        near = hz(midi(re.search(r'_([A-G]#?\d)_', os.path.basename(f))[1]) + 12); fr = pitch(load(f, 1), near)
        fr *= 2 ** -round(np.log2(fr / near)); cents = 1200 * np.log2(fr / near)
        if abs(cents) > 60: print('  check', f, round(cents)); fr = near
        sustained(p, f, near, search=30000, fade=12000, tune=float(-1200 * np.log2(fr / near)), part=part)
last = {}
for f in sorted(glob.glob(os.path.join(V, 'Timpani*.wav'))):
    x = hp(load(f, 1), 40); m = x[int(.15 * SR):int(1.4 * SR), 0]; s = np.abs(np.fft.rfft(m * np.hanning(len(m)), 1 << 18)); fq = np.arange(len(s)) * SR / (1 << 18); w = (fq > 60) & (fq < 220); fr = float(fq[w][s[w].argmax()])
    d = os.path.basename(f)[:8]; last[d] = fr = min(fr, last.get(d, fr))      # the loud take of a drum can be fooled by its next overtone, a fifth up
    x = shot(x, 2.6, .03, .5); p.add(x * .9 / np.abs(x).max(), f=round(fr, 2), part='timpani', lay=int('_v4_' in f)); print('  timpani', os.path.basename(f), round(69 + 12 * np.log2(fr / 440), 2))
index['orchestra'] = p.save()

p = Pack('guitar', 1)
for f in sorted(glob.glob(os.path.join(RAW, 'x_guitar', '**', '*.flac'), recursive=True)):
    m = midi(os.path.basename(f).split('_')[0]); x = load(f, 1); fr = pitch(x, hz(m)); fr *= 2 ** -round(np.log2(fr / hz(m))); x = shot(x, 6, .02, .4); p.add(x * .9 / np.abs(x).max(), f=round(fr, 2)); print('  guitar', m, round(69 + 12 * np.log2(fr / 440), 2))
index['guitar'] = p.save()

# ---- bells keep their own names for pitch: a bell's perceived note isn't a frequency you can measure directly
p = Pack('bells', 2)
for f in sorted(glob.glob(os.path.join(V, 'chimes_*.wav'))):
    x = shot(hp(load(f, 2), 60), 7, .03, .6); p.add(x * .9 / np.abs(x).max(), f=round(hz(midi(os.path.basename(f).split('_')[1]) + 12), 2)); print('  bell', os.path.basename(f), f'{len(x) / SR:.1f} s')
for f, lay in (('gong_p', 0), ('gong_mf', 1), ('gong_2_mp', 1), ('gong_f', 2), ('gong_2_f', 2)):
    x = shot(hp(load(os.path.join(V, f + '.wav'), 2), 35), 9, .03, .6); p.add(x * .95 / np.abs(x).max(), kind='gong', lay=lay)
index['bells'] = p.save()

p = Pack('shaker', 2)
for kind, pat in (('shaker', 'LShaker_Shake1*'), ('shaker', 'Mid_Shaker*Faster*'), ('tamb', 'tambourine_*'), ('tamb', 'Tamb1_Hit*'), ('tamb', 'Tamb1_Shake*')):
    for f in sorted(glob.glob(os.path.join(V, pat + '.wav'))):
        x = hp(load(f, 2), 200); e = np.abs(x).max(1); pk = int(e.argmax()) / SR; o = onset(x, .12) / SR; x = shot(x, .55, .12, .5)
        print('  ', kind, os.path.basename(f), f'length {len(e) / SR:.2f} start {o:.3f} peak {pk:.3f}'); p.add(x * .9 / np.abs(x).max(), kind=kind, lay=0)
index['shaker'] = p.save()
json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
