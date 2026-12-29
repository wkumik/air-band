"""Turns the raw CC0 recordings into one sound pack per instrument for Air Band. Run make_more_samples.py after it.
Usage: python make_samples.py <raw folder> <output folder>     (needs ffmpeg, numpy, scipy)"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sample_tools import *

index = {}
# ---- drums: blend the microphones
D = os.path.join(RAW, 'virtuosity_drums'); p = Pack('drums', 2)
MIX = {'kick': {'kickmic': 1, 'mid': .45, 'oh': .3, 'room': .35}, 'snare': {'snaremic': .9, 'mid': .5, 'oh': .7, 'room': .5},
       'ltom': {'kickmic': .4, 'mid': .8, 'oh': .7}, 'htom': {'kickmic': .3, 'mid': .8, 'oh': .7}, 'hh': {'oh': 1, 'mid': .5}, 'crash': {'oh': 1, 'mid': .4}, 'ride': {'oh': 1, 'mid': .5}}
SEC = {'kick': .9, 'snare': 1.1, 'ltom': 1.7, 'htom': 1.3, 'hh': .6, 'crash': 4, 'ride': 3}
APP = {'ltom': 'floor', 'htom': 'tom', 'hh': 'hat'}
DRIVE = {'kick': 2.6, 'snare': 1.9, 'ltom': 1.9, 'htom': 1.7, 'hh': 1.2, 'crash': 1.3, 'ride': 1.2}
for kind, mix in MIX.items():
    names = sorted({os.path.basename(f).split('_', 1)[1] for f in glob.glob(os.path.join(D, f'*_{kind}_*.flac'))}); layers = sorted({int(re.search(r'vl(\d+)', n)[1]) for n in names})
    for n in names:
        parts = [(load(os.path.join(D, f'{m}_{n}'), 2), g) for m, g in mix.items() if os.path.exists(os.path.join(D, f'{m}_{n}'))]
        x = np.zeros((max(len(a) for a, _ in parts), 2))
        for a, g in parts: x[:len(a)] += a * g
        x = hp(x, {'hh': 250, 'crash': 180, 'ride': 180}.get(kind, 35))
        lay = layers.index(int(re.search(r'vl(\d+)', n)[1]))
        x = shot(sat(x, 1 + (DRIVE[kind] - 1) * (lay + 1) / len(layers)), SEC[kind], .03)
        p.add(x * .95 / np.abs(x).max(), kind=APP.get(kind, kind), lay=lay)
index['drums'] = p.save()

# ---- harp and hang: single notes that ring out
p = Pack('harp', 2)
for f in sorted(glob.glob(os.path.join(RAW, 'VCSL', '*.wav'))):
    m = re.match(r'KSHarp_(\w\d)_(m?f)', os.path.basename(f)); x = hp(load(f, 2), 40); fr = pitch(x, 440 * 2 ** ((midi(m[1]) - 69) / 12))
    x = shot(x, 4.5, .03, .5); p.add(x * .9 / np.abs(x).max(), f=round(fr, 2), lay=0 if m[2] == 'mf' else 1); print('  harp', m[1], round(69 + 12 * np.log2(fr / 440), 2), midi(m[1]))
index['harp'] = p.save()
p = Pack('handpan', 2)
for f in sorted(glob.glob(os.path.join(RAW, 'x_Hang', '*', 'samples', '*.flac'))):
    m = os.path.basename(f).split('_'); x = hp(load(f, 2), 60); fr = 440 * 2 ** ((midi(m[0]) - 69) / 12)   # never retuned: the other notes ring along
    x = shot(x, 5, .03, .45); p.add(x * .9 / np.abs(x).max(), f=round(fr, 2), note=midi(m[0]))
    if '01' in m[1]: print('  hang', m[0], round(69 + 12 * np.log2(fr / 440), 2), midi(m[0]), f'{len(x) / SR:.1f} s')
index['handpan'] = p.save()


p = Pack('cello', 1)
for f in sorted(glob.glob(os.path.join(RAW, 'karoryfer-bigcat.cello', '*.wav'))):
    m = re.match(r'(\w+\d)_f_(.)', os.path.basename(f)); sustained(p, f, 440 * 2 ** ((midi(m[1]) - 57) / 12), search=40000, fade=12000, bow=1 if m[2] == 'g' else -1)
index['cello'] = p.save()


def regions(folder):
    s = open(glob.glob(os.path.join(RAW, folder, '*', '*.sfz'))[0], encoding='utf-8').read(); base = os.path.dirname(glob.glob(os.path.join(RAW, folder, '*', '*.sfz'))[0])
    for r in s.split('<region>')[1:]:
        r = r.split('<group>')[0]; q = re.search(r'sample=(.+?\.flac)', r); a = re.search(r'loop_start=(\d+)', r); b = re.search(r'loop_end=(\d+)', r)
        if q and a:
            t = re.search(r'tune=(-?\d+)', r); yield os.path.join(base, q[1]), int(a[1]), int(b[1]), int(t[1]) if t else 0


def rate(f): return int(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout)


for name, folder in (('accordion', 'x_ButtonAccordionHN'), ('bagpipes', 'x_Bagpipe')):
    p = Pack(name, 1)
    for f, a, b, tune in regions(folder):
        n = re.search(r'([A-G][#b]?\d)(_\d+)?\.flac$', f)[1]; q = SR / rate(f); drone = 'drone' in f
        sustained(p, f, 440 * 2 ** ((midi(n) - (81 if name == 'accordion' else 69)) / 12), round(a * q), round(b * q), 0, 2400, trim=1, tune=tune, drone=int(drone))
    index[name] = p.save()
json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
