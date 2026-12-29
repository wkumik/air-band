"""Motor choir, stage 0: play the baton through the PC speakers, as an accordion.

Point up or down to choose one of 8 notes.  Swing it to push air: faster is louder, still is silent.

  python baton_accordion.py            play
  python baton_accordion.py --flip     if pointing up makes the notes go down
  python baton_accordion.py --check 5  no sound, print what the board sends for 5 seconds
"""
import argparse, math, sys, threading, time
import numpy as np
import serial
from serial.tools import list_ports

SCALE = [60, 62, 64, 65, 67, 69, 71, 72]      # C major, C4 to C5
STEP = 10.0                        # degrees of tilt per note
STICKY = 2.0                       # extra degrees before leaving a note, so it doesn't flutter
QUIET, LOUD = 12.0, 160.0          # turn rate in deg/s where the sound starts and where it is full
ATTACK, RELEASE = 0.012, 0.25      # seconds
GLIDE = 0.006                      # seconds; just enough to avoid clicks
MAJOR = np.array([1, 5 / 4, 3 / 2, 2])
MINOR = np.array([1, 6 / 5, 3 / 2, 2])
NAMES = "C D E F G A B C'".split()


class Baton:
    pitch = roll = rate = 0.0
    flicks = 0
    seen = 0.0                     # time of the last good line
    error = ""


def find_port():
    for p in list_ports.comports():
        if p.vid == 0x2886:
            return p.device
    return None


def reader(b, stop):
    """Keeps reading, and reconnects if the cable is pulled."""
    while not stop.is_set():
        port = find_port()
        if not port:
            b.error = "XIAO not found, plug it in"
            time.sleep(0.5)
            continue
        try:
            with serial.Serial(port, 115200, timeout=0.5) as s:
                while not stop.is_set():
                    f = s.readline().decode("ascii", "ignore").strip().split(",")
                    try:
                        if f[0] == "B" and len(f) >= 5:
                            b.pitch, b.roll, b.rate = map(float, f[1:4])
                            b.flicks = int(f[4])
                            b.seen, b.error = time.monotonic(), ""
                        elif f[0] == "E":
                            b.error = f[1]
                    except ValueError:
                        pass           # half a line at start-up
        except (serial.SerialException, OSError) as e:
            b.error = str(e)
            time.sleep(0.5)


def pick_note(pitch, current):
    """Tilt -> index in SCALE. Level sits in the middle; the current note is slightly sticky."""
    x = pitch / STEP + len(SCALE) / 2                # note i covers i..i+1
    if current is not None and current - STICKY / STEP <= x <= current + 1 + STICKY / STEP:
        return current
    return max(0, min(len(SCALE) - 1, math.floor(x)))


def air(rate):
    return max(0.0, min(1.0, (rate - QUIET) / (LOUD - QUIET))) ** 0.6


SIZE = 2048


def reed_table(harmonics):
    """One cycle of a buzzy reed: strong upper harmonics with a nasal bump around the 3rd-6th."""
    x = np.arange(SIZE + 1) / SIZE * 2 * np.pi
    w = np.zeros(SIZE + 1)
    for n in range(1, harmonics + 1):
        w += (1 + 0.9 * math.exp(-((n - 4) / 2.0) ** 2)) / n ** 0.95 * np.sin(n * x + 0.35 * n * n)
    return w / np.sqrt(np.mean(w ** 2))


TABLES = {n: reed_table(n) for n in (3, 6, 10, 16, 28, 45)}
# Each voice is three reeds: one in tune, one slightly sharp (the musette wobble), one an octave down.
REEDS = np.array([1.0, 2 ** (11 / 1200), 0.5])
REED_LEVEL = np.array([1.0, 0.8, 0.55])


class Accordion:
    def __init__(self, b, args, rate):
        self.b, self.args, self.rate = b, args, rate
        self.note = None
        self.freq = 262.0
        self.phase = np.array([0.0, 0.3, 0.7])       # in cycles
        self.gain = 0.0

    def block(self, n):
        b = self.b
        alive = time.monotonic() - b.seen < 0.3      # silence if the signal is lost
        self.note = pick_note(-b.pitch if self.args.flip else b.pitch, self.note)
        goal = 440 * 2 ** ((SCALE[self.note] - 69) / 12)
        new = self.freq + (goal - self.freq) * (1 - math.exp(-n / self.rate / GLIDE))
        cycles = np.cumsum(self.freq + (new - self.freq) * np.arange(1, n + 1) / n) / self.rate
        self.freq = new
        out = np.zeros(n)
        for k in range(3):
            ph = self.phase[k] + cycles * REEDS[k]
            self.phase[k] = ph[-1] % 1
            table = TABLES[max(h for h in TABLES if h * new * REEDS[k] < 15000)]
            x = (ph % 1) * SIZE
            i = x.astype(int)
            out += (table[i] + (table[i + 1] - table[i]) * (x - i)) * REED_LEVEL[k]
        want = air(b.rate) if alive else 0.0
        tau = ATTACK if want > self.gain else RELEASE
        g = self.gain + (want - self.gain) * (1 - math.exp(-n / self.rate / tau))
        env = np.linspace(self.gain, g, n)
        self.gain = g
        return (np.tanh(out * 0.45) * env * self.args.volume).astype(np.float32)


def open_audio(sd, make):
    """Prefer WASAPI, which has much less delay than the Windows default. Fall back if it refuses."""
    tries = []
    for api in sd.query_hostapis():
        if "WASAPI" in api["name"] and api["default_output_device"] >= 0:
            tries.append(api["default_output_device"])
    tries.append(None)
    for dev in tries:
        try:
            info = sd.query_devices(dev, "output")
            rate = int(info["default_samplerate"])
            ch = min(2, info["max_output_channels"])
            box = make(rate)

            def callback(out, frames, _time, _status):
                out[:] = box.block(frames)[:, None]

            st = sd.OutputStream(device=dev, samplerate=rate, channels=ch, callback=callback,
                                 latency="low", blocksize=0)
            st.start()
            return st, box
        except sd.PortAudioError:
            if dev is None:
                raise


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--flip", action="store_true")
    ap.add_argument("--volume", type=float, default=0.3)
    ap.add_argument("--check", type=float, metavar="SECONDS")
    args = ap.parse_args()
    args.volume = max(0.0, min(0.6, args.volume))
    b, stop = Baton(), threading.Event()
    threading.Thread(target=reader, args=(b, stop), daemon=True).start()

    if args.check:
        end = time.monotonic() + args.check
        while time.monotonic() < end:
            time.sleep(0.5)
            print(b.error or f"pitch {b.pitch:6.1f}  roll {b.roll:6.1f}  turn {b.rate:4.0f}/s  flicks {b.flicks}")
        stop.set()
        return 0 if b.seen else 1

    import sounddevice as sd
    stream, choir = open_audio(sd, lambda rate: Accordion(b, args, rate))
    print("Point up or down = note. Swing = sound. Hold still = silence. Ctrl+C quits.")
    print(f"Sound delay: about {stream.latency * 1000:.0f} ms\n")
    with stream:
        try:
            while True:
                time.sleep(0.05)
                row = " ".join(f"[{x}]" if i == choir.note else f" {x} " for i, x in enumerate(NAMES))
                print(f"\r{row}   air {'#' * round(choir.gain * 20):<20} {b.error:<30}", end="", flush=True)
        except KeyboardInterrupt:
            print()
    stop.set()
    return 0


if __name__ == "__main__":
    sys.exit(main())
