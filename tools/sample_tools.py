"""Shared by the make_*.py scripts: load, tune, trim, loop and pack recordings."""
import glob, json, os, re, site, subprocess, sys
sys.path.append(site.getusersitepackages())
import numpy as np
from scipy.signal import butter, sosfilt
RAW, OUT = sys.argv[1:3]
SR = 48000
SEMI = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def load(path, ch):
    d = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(d, np.float32).reshape(-1, ch).astype(np.float64)


def midi(name):
    m = re.match(r'([A-G])([#b]?)(\d)', name)
    return 12 * (int(m[3]) + 1) + SEMI[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]]


def pitch(x, near):
    """Fundamental in Hz, searched within 1.5 semitones of `near` and its octaves (names differ by octave)."""
    m = x.mean(1); a = int(.25 * SR); m = m[a:a + int(1.0 * SR)]; n = 1 << 19
    s = np.abs(np.fft.rfft(m * np.hanning(len(m)), n)); hz = SR / n; best = (0, near)
    for o in (.5, 1, 2):
        fs = near * o * 2 ** (np.arange(-150, 151, 1) / 1200); sc = np.zeros(len(fs))
        for h in range(1, 9):
            sc += np.interp(fs * h, np.arange(len(s)) * hz, s) ** .5 / h ** .3
        # an octave too low only matches every second harmonic; odd ones must be there too
        odd = sum(np.interp(fs * h, np.arange(len(s)) * hz, s) ** .5 for h in (1, 3, 5)); even = sum(np.interp(fs * h, np.arange(len(s)) * hz, s) ** .5 for h in (2, 4, 6))
        i = sc.argmax(); v = sc[i] * (1 if odd[i] > .35 * even[i] else .3)
        if v > best[0]: best = (v, fs[i])
    return float(best[1])


def onset(x, thr, pre=.001):
    e = np.abs(x).max(1); return max(0, int(np.argmax(e > thr * e.max())) - int(pre * SR))


def shot(x, sec, thr=.02, fade=.25):
    x = x[onset(x, thr):][:int(sec * SR)].copy(); f = int(min(fade * len(x) / SR / 1, sec * fade) * SR)
    x[-f:] *= (np.cos(np.linspace(0, np.pi, f)) * .5 + .5)[:, None]; k = 24; x[:k] *= np.linspace(0, 1, k)[:, None]
    return x


def sat(x, d):
    x = x / np.abs(x).max(); return np.tanh(x * d) / np.tanh(d)


def hp(x, f): return sosfilt(butter(2, f, 'high', fs=SR, output='sos'), x, axis=0)


def loop(x, a, b, search, fade):
    """Move the end to where the wave matches the start, then blend so the seam can't be heard."""
    m = x.mean(1); n = 4096; b = min(b, len(m)); fade = min(fade, a, (b - a) // 2)
    def match(e, w): p, q = m[a - w:a], m[e - w:e]; return float(p @ q) / (np.linalg.norm(p) * np.linalg.norm(q) + 1e-9)
    if search: b = max(range(max(a + n, b - search), b + 1), key=lambda e: match(e, min(n, a)))
    r = max(0., min(1., match(b, fade))); t = np.linspace(0, 1, fade)[:, None]; g1, g2 = 1 - t, t; k = 1 / np.sqrt(g1 ** 2 + g2 ** 2 + 2 * r * g1 * g2)
    x = x.copy(); x[b - fade:b] = (x[b - fade:b] * g1 + x[a - fade:a] * g2) * k
    return x[:b], a, b, match(b, n) if a > n else r


class Pack:
    def __init__(s, name, ch): s.name, s.ch, s.parts, s.idx, s.at = name, ch, [], [], 0
    def add(s, x, **k):
        s.idx.append({'at': s.at, 'n': len(x), **k}); s.parts += [x, np.zeros((480, s.ch))]; s.at += len(x) + 480
    def save(s, rate=SR):           # positions stay in 48 kHz samples; the browser resamples the file
        x = np.concatenate(s.parts); p = os.path.join(OUT, s.name + '.flac')
        d = (np.clip(x, -1, 1) * 32767 + np.random.triangular(-1, 0, 1, x.shape)).clip(-32768, 32767).astype('<i2')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', str(s.ch), '-i', '-', '-ar', str(rate), '-compression_level', '10', p], input=d.tobytes(), check=True)
        print(f'{s.name}: {len(s.idx)} sounds, {len(x) / SR:.0f} s, {os.path.getsize(p) / 1e6:.1f} MB')
        return {'ch': s.ch, 'len': len(x), 'list': s.idx}


# ---- bowed and blown notes: attack, then an endless loop
def sustained(p, f, near, a=None, b=None, search=0, fade=2400, thr=.03, tune=None, **k):
    x = hp(load(f, p.ch), 50); fr = pitch(x, near) if tune is None else near * 2 ** (-tune / 1200)   # the library's own tuning, where it has one
    if a is None:
        o = onset(x, thr); x = x[o:]; a, b = int(1.1 * SR), int(min(len(x) / SR - .75, 3.4) * SR)
    x, a, b, c = loop(x, a, b, search, fade); o = 0
    if near and k.pop('trim', 0): o = onset(x, thr); x, a, b = x[o:], a - o, b - o
    r = np.sqrt((x[a:b] ** 2).mean()); g = min(.2 / r, .97 / np.abs(x).max())
    p.add(x * g, f=round(fr, 2), a=a, b=b, g=round(float(.2 / (r * g)), 3), **k)
    print(' ', p.name, os.path.basename(f)[-16:], 'pitch', round(69 + 12 * np.log2(fr / 440), 2), 'seam match', round(c, 3), f'loop {(b - a) / SR:.2f} s')


