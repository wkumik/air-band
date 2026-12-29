# Air Band

Tape a small motion sensor to a stick, wave it, and play 15 instruments in the browser. Each one has a 3D musician who copies your movements.

![The Dune scene: a robed figure on a dune, a sandworm and an ornithopter](docs/dune.jpg)

## Try it

**https://wkumik.github.io/air-band/**

- **Phone:** open it, allow motion, and wave the phone. The sound comes from the phone.
- **Computer:** drag on the picture with the mouse.
- **With a baton:** in Chrome or Edge, on a computer or an Android phone, press "Connect a wireless baton". On a computer you can also use USB. iPhones don't allow Bluetooth in the browser.

Nothing leaves your device. The page has no server behind it.

## Build the baton

You need a [Seeed XIAO nRF52840 Sense](https://wiki.seeedstudio.com/XIAO_BLE/) taped to a stick about 30 cm long, and a USB cable. For wireless playing, power it from a small power bank. Some power banks switch off by themselves because the baton uses so little; pick one with a low-current mode. Upload the firmware once with `firmware/flash.ps1`, on Windows with the Arduino IDE and Seeed's nRF52 boards installed.

## Run it on your own computer

```
pip install -r requirements.txt
python app/serve.py
```

On Windows, `Air Band.bat` does the same. The page opens at http://127.0.0.1:8377 and finds the baton by itself. Point the stick at the screen and press Start. If your aim drifts, press C.

## Instruments

| Instrument | How to play it |
|---|---|
| Drums | Strike down. The drum you point at is the drum you hit. |
| Shaker, tambourine | Shake up and down, or side to side. |
| Handpan | Tap the note under your hand. |
| Bells, gong | Point at a bell and pull down. Swing sideways for the gong. |
| Harp | Sweep across the strings. |
| Guitar | Point for the chord, strum up and down. |
| Cello | Bow left and right, tilt for the note. |
| Orchestra | Conduct. Each downbeat plays the next beat, so your tempo is theirs. |
| Accordion | Squeeze sideways, tilt for the chord. |
| Bagpipes | Pump, and twist for the note. |
| Singing saw | Bow it, and tilt to bend the note. |
| Synth | Lift to play, higher for more of the band. Point for the chord, twist to chop or slow it, strike for a fill, swing for a riser. Seven sounds, starting with synthwave. |
| Dune | Lift for the desert, higher to sing. Strike, swing and knock for effects. |
| Night city | Lift for a chord in the rain. Strike, swing and knock for effects. |
| Lightsaber | Swing it. |

The keys A to K play notes or effects on many of them. Space starts the drum loop, which keeps playing when you change instrument. M mutes.

The microphone button (V) lets you blow into the bagpipes, talk through the synth, speak with the Voice in Dune, or use the radio in Night city. It uses the baton's microphone when the baton is connected wirelessly, and your device's own otherwise. The baton shows a red light while it listens. Anyone nearby can connect to a free baton, so unplug it when you're done.

Bluetooth speakers add a noticeable delay. For drums, use a cable or the laptop's own speakers.

## How it works

```
firmware/     reads the motion sensor and sends it about 100 times a second, over USB and Bluetooth
app/serve.py  passes those lines to the page (the online version reads USB or the phone directly)
app/web/
  play/       stick movement in, notes out
  audio/      the sound engine, in the browser's audio thread
  draw/       a small WebGL 2 renderer, the figure and the scenes
  samples/    the recordings
tools/        scripts that made the sample packs, and an early accordion test
tests/        node --test
```

To update the online version, run `git subtree push --prefix app/web origin gh-pages`.

The page uses no libraries and has no build step.

## Credits

The recordings come from CC0 sample libraries, listed in [app/web/samples/CREDITS.txt](app/web/samples/CREDITS.txt). The orchestra plays Beethoven, Grieg and Pachelbel, in arrangements made for this project. Dune and Night city are built from recordings too: a singer, a didgeridoo, strings, drums, scraped metal and a real Roland SH-2. The synth, the saw and the lightsaber are synthesised. There is no film audio.

Dune and Lightsaber are names that belong to their owners. This is a fan project with no connection to them.
