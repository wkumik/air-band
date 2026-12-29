// The page: picks instruments, passes the baton to them, and sends what they play to the sound engine and the scene.
import { Gestures } from './play/gestures.js';
import { FINGERS, Players } from './play/players.js';
import { Stage } from './draw/stage3d.js';
import { Saber3D } from './draw/saber3d.js';
import { Scenes } from './draw/scenes.js';
import { INST, PADS } from './instruments.js';
import { Packs } from './audio/packs.js';
import { isLocal, isPhone, hasUSB, listenToServer, listenToPhone, connectUSB } from './play/sources.js';
import { Baton, hasBluetooth } from './play/bluetooth.js';

const $ = i => document.getElementById(i), body = document.body;
const g = new Gestures(), P = new Players(), glow = {};
let inst = INST[0], node = null, played = null, lastSeen = -1e9, err = '', loopOn = false, loopStep = -1, steps = [], clash = 0, mouse = null, loading = '', muted = false, picks = {}, packs = null, asked = false, micFrom = '', stream = null, notice = -1e9;

const send = m => node && node.port.postMessage(m);
const hz = m => 440 * 2 ** ((m - 69) / 12);
function choose(i) {
  inst = INST[(i + INST.length) % INST.length]; P.start(inst.id, g); for (const k in glow) delete glow[k];
  const st = document.documentElement.style; st.setProperty('--bg', inst.bg); st.setProperty('--ink', inst.ink); st.setProperty('--hot', inst.hot);
  $('name').textContent = inst.name; $('say').innerHTML = inst.say; $('hint').innerHTML = inst.hint;
  [...$('tabs').children].forEach((b, j) => b.setAttribute('aria-pressed', INST[j] === inst));
  const full = inst.id === 'drums' || inst.id === 'shaker', mini = inst.id === 'synth';     // the synth only needs the tempo
  $('loopbar').hidden = !full && !mini; $('loopbar').classList.toggle('mini', mini); showPads(); $('todo').hidden = !inst.todo; $('scalebox').hidden = !P.hasScale;
  send({ inst: inst.id }); sendRoot(); packs?.want(inst.id); if (picks[inst.id] != null) emit(P.pick?.(picks[inst.id]));
  showChoices(); showBacking(); save(); layout();
  const tab = $('tabs').children[INST.indexOf(inst)], n = $('tabs'); if (tab && n.scrollWidth > n.clientWidth) n.scrollTo({ left: tab.offsetLeft - (n.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' });
}
function sendRoot() { if (P.notes().length) send({ root: hz(P.root()) }); }
// Send messages to the sound engine and light up what they play.
function emit(list, t = performance.now()) {
  for (const m of list || []) {
    if (m.hit) { glow[m.key ?? m.hit] = t; if (m.hit === 'clash') clash = t; }
    for (const k of m.glow || []) glow[k] = t;
    send(m);
  }
}
const picked = o => typeof o.value === 'number' ? o.value : o.items.indexOf(o.value);
function showChoices() {
  const o = P.choices?.(), box = $('choice'); box.hidden = !o; if (!o) return;
  box.setAttribute('aria-label', o.label); box.innerHTML = '<span></span>' + o.items.map((_, i) => `<button data-i="${i}" aria-pressed="${i === picked(o)}"></button>`).join('');
  box.firstChild.textContent = o.label; o.items.forEach((t, i) => { box.children[i + 1].textContent = t; });
}
function pick(i) {
  const o = P.choices?.(); if (!o) return; const n = o.items.length; i = (i + n) % n;
  emit(P.pick(i)); picks[inst.id] = i; const f = document.activeElement?.closest?.('#choice'); showChoices(); if (f) $('choice').children[i + 1].focus(); save();
  $('choice').children[i + 1].scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function press(i) { const m = P.press?.(i); if (m) emit(m); flashPad(i); }
function flashPad(i) { const b = $('pads').children[i]; if (b) { b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); } }
function showBacking() { $('backing').hidden = !loopOn || !$('loopbar').hidden; }
function centre() { P.centre(g); const b = $('centre'); b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); }

function play(s, t) {
  const events = g.update(s, t);
  emit(P.update(g, events), t);
  if (events.some(e => e.type === 'next')) choose(INST.indexOf(inst) + 1);
}

// ---- drawing
const c = $('c'), x = c.getContext('2d'), saber = new Saber3D($('c3')), stage = new Stage($('c4')), scenes = stage.ok && new Scenes(stage);
let near = { p: 0, y: 0, r: 0 };
const lit = (k, ms) => Math.max(0, 1 - (performance.now() - (glow[k] ?? -1e9)) / ms);
const fit = (v, r) => { const q = devicePixelRatio || 1, W = v.clientWidth, H = v.clientHeight; if (v.width !== Math.round(W * q) || v.height !== Math.round(H * q)) { v.width = Math.round(W * q); v.height = Math.round(H * q); } r.setTransform(q, 0, 0, q, 0, 0); r.clearRect(0, 0, W, H); return [W, H]; };
// Tell the stage which part of the window is free, so nothing important hides behind the controls.
function layout() {
  const W = innerWidth, H = innerHeight, small = W <= 720, i = { top: 18, right: 0, bottom: 0, left: 0 }, box = e => $(e).getBoundingClientRect();
  if (body.classList.contains('starting')) { if (small) i.bottom = H - box('start').top - Math.max(0, box('start').height - $('start').scrollHeight); else i.left = box('start').right * .92; }
  else {
    const bar = ['loopbar', 'pads'].find(b => !$(b).hidden), lift = bar ? box('tabs').top - box(bar).top : 0; body.style.setProperty('--lift', lift + 'px');
    i.bottom = box('tabs').height + (bar && (small || !$(bar).classList.contains('mini')) ? lift : 0) + (small ? 34 : 8);
    if (small) i.top = box('intro').bottom; else if (W < 1500) i.left = Math.min(box('intro').width * .75, W * .22);
  }
  stage.inset = i; saber.inset = i;
}
function tag(text, p, size, on) {
  const q = p && stage.screen(p); if (!q) return;
  x.font = `600 ${size}px "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  const w = x.measureText(text).width + size * .95, h = size * 1.6; x.globalAlpha = on ? 1 : .7;
  x.fillStyle = on ? inst.ink : inst.bg; x.beginPath(); x.roundRect(q[0] - w / 2, q[1] - h / 2, w, h, h / 2); x.fill();
  x.globalAlpha = 1; x.fillStyle = on ? inst.bg : inst.ink; x.fillText(text, q[0], q[1] + 1);
}
const LANES = ['crash', 'ride', 'hat', 'tamb', 'shaker', 'tom', 'floor', 'snare', 'kick'], gx = $('grid').getContext('2d');
function drawLoop() {
  const [W, H] = fit($('grid'), gx), w = W / 32, h = H / LANES.length; gx.fillStyle = inst.ink;
  for (let i = 0; i < 32; i++) {
    gx.globalAlpha = loopOn && i === loopStep ? .38 : i % 16 === 0 ? .24 : i % 4 === 0 ? .17 : .09; gx.fillRect(i * w + 1, 0, w - 2, H);
    gx.globalAlpha = 1; for (const k of steps[i] || []) { const l = LANES.indexOf(k), now = loopOn && i === loopStep; if (l < 0) continue; gx.fillStyle = now ? inst.hot : inst.ink; gx.beginPath(); gx.roundRect(i * w + 3, l * h + 1, w - 6, h - 2, 2); gx.fill(); gx.fillStyle = inst.ink; }
  }
}
function draw() {
  requestAnimationFrame(draw);
  const now = performance.now(), live = now - lastSeen < 400, is3 = inst.id === 'saber', [W, H] = fit(c, x);
  $('c3').hidden = !is3; $('c4').hidden = is3 || !scenes || typeof scenes[inst.id] !== 'function';
  if (is3 && saber.ok) {
    const k = .7, turn = ((g.roll - near.r + 540) % 360) - 180;
    near = { p: near.p + (g.pitch - near.p) * k, y: near.y + (g.heading - near.y) * k, r: near.r + turn * k };
    saber.draw({ pitch: near.p, yaw: near.y, roll: near.r, air: live ? g.air : 0, flash: Math.max(0, 1 - (now - clash) / 260), on: true }, now);
  } else {
    saber.len = 0;
    if (scenes && typeof scenes[inst.id] === 'function') {
      const f = live ? 1 : 0, bowed = inst.id === 'cello' || inst.id === 'accordion', air = f * ({ bagpipes: P.blowing ? .4 + .6 * P.pressure : 0, saw: P.energy, cello: 1, accordion: 1 }[inst.id] ?? g.air) * (bowed ? Math.min(1, Math.abs(g.yaw) / 120) : 1);
      const labels = scenes.draw(inst.id, g, P, { air, glow: lit, bg: inst.bg, hot: inst.hot, notes: P.labels(), played }, now), size = Math.max(13, Math.min(20, W / 80));
      labels.sort((a, b) => a.on - b.on).forEach(l => tag(l.t, l.p, size, l.on));
    } else if (!scenes) { x.fillStyle = inst.ink; x.font = '18px "Segoe UI",sans-serif'; x.textAlign = 'center'; x.fillText('This browser has no WebGL 2, so there is no picture. The sound still works.', W / 2, H / 2); }
  }
  if (node && !$('loopbar').hidden && !$('loopbar').classList.contains('mini')) drawLoop();
  const say = now - notice < 5000 ? err : micFrom && !loading && !muted ? MIC[inst.id] || 'Microphone on. Try it with the bagpipes, synth, Dune or Night city.' : mouse ? 'Playing with the mouse. Scroll to twist.' : muted && live ? 'Muted' : live ? loading || (baton.on ? 'Baton connected' : isPhone && !isLocal ? 'Wave your phone' : 'Stick connected') : err || (isPhone ? 'Drag on the picture to play.' : isLocal ? 'No stick yet. Drag on the picture to play with the mouse.' : 'Drag on the picture to play with the mouse.');
  if ($('statustext').textContent !== say) $('statustext').textContent = say; $('dot').classList.toggle('live', live);
}

// ---- inputs
const reading = (d, t = performance.now()) => { if (performance.now() - notice > 5000) err = ''; if (mouse) return; lastSeen = performance.now(); play(d, t); };
const take = d => { if (!baton.on) reading(d); }, fail = e => { if (!baton.on) err = e; };          // the wireless baton wins over USB and the phone's own motion
const baton = new Baton({ take: reading, sound: x => { if (micFrom === 'baton') node?.port.postMessage({ heard: x, rate: 16000 }, [x.buffer]); }, change: (on, say) => { err = say; if (!on && micFrom === 'baton') mic(false); for (const b of ['ble', 'ble2']) $(b).hidden = on; if (on) centre(); } });
async function wireless(b) {
  const was = b.textContent; b.textContent = 'Connecting'; b.disabled = true;
  try { await baton.pick(); }
  catch (e) { if (e.name !== 'NotFoundError') err = "Couldn't connect to the baton. Check that Bluetooth is on and the baton has power, then try again."; }       // NotFoundError: nothing was picked
  b.textContent = was; b.disabled = false;
}
// The microphone: the baton's own if it's connected wirelessly, otherwise the one in this device.
const MIC = { bagpipes: 'Blow into the microphone to fill the bag', synth: 'Talk or sing to shape the synth', dune: 'Say something. The Voice repeats it', night: 'Talk over the radio' };
async function mic(v) {
  const b = $('mic'); if (!node || b.disabled) return; b.disabled = true;
  try {
    if (micFrom === 'baton' && baton.on) await baton.mic(false); if (stream) { stream.src.disconnect(); stream.getTracks().forEach(t => t.stop()); stream = null; } micFrom = '';
    if (v && baton.on) { await baton.mic(true); micFrom = 'baton'; }
    else if (v) { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } }); stream.src = airband.ac.createMediaStreamSource(stream); stream.src.connect(node); micFrom = 'device'; }
  } catch (e) { micFrom = ''; err = e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it in the browser, then try again.' : "Couldn't turn on the microphone."; notice = performance.now(); }
  b.disabled = false; const on = !!micFrom; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Turn off the microphone' : 'Turn on the microphone'); b.title = on ? `Microphone on, ${micFrom === 'baton' ? 'in the baton' : 'in this device'} (V)` : 'Microphone (V)'; P.breathIn = 0; send({ mic: on });
}
$('mic').onclick = () => mic(!micFrom);
$('ble').onclick = $('ble2').onclick = e => wireless(e.currentTarget);
async function usb(ask) {
  try { if (await connectUSB(take, fail, ask)) $('usb').hidden = $('usb2').hidden = true; }
  catch (e) { if (e.name !== 'NotFoundError') fail("The baton's port is busy. Close Air Band.bat if it's running."); }       // NotFoundError: nothing was picked
}
// The start screen depends on how this visitor can play.
function welcome() {
  $('ble').hidden = $('ble2').hidden = !hasBluetooth;
  if (isLocal) { listenToServer(take, fail); return; }
  if (isPhone) { $('how1').textContent = 'Your phone is the stick. Hold it screen up, point its top edge ahead of you, then start. Keep a firm grip.'; $('startnote').textContent = 'Turn silent mode off and the volume up.'; return; }
  $('how1').textContent = 'Scan the code to play by waving your phone. Or start here and drag with the mouse.'; $('startnote').hidden = true; $('qr').removeAttribute('hidden');
  if (hasUSB) { $('usb').hidden = $('usb2').hidden = false; usb(false); }
}
$('usb').onclick = $('usb2').onclick = () => usb(true);
c.addEventListener('pointerdown', e => { panel(false); if (isPhone && performance.now() - lastSeen < 400 && !mouse) return;      // a thumb on the screen of a waving phone isn't playing
  c.setPointerCapture(e.pointerId); mouse = { x: e.clientX, y: e.clientY, tx: e.clientX, ty: e.clientY, p: g.flip ? -g.pitch : g.pitch, r: g.roll, tr: g.roll }; });
c.addEventListener('wheel', e => { if (mouse) mouse.tr += Math.sign(e.deltaY) * 9; }, { passive: true });
c.addEventListener('pointermove', e => { if (mouse) { mouse.tx = e.clientX; mouse.ty = e.clientY; } });
for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { mouse = null; });
setInterval(() => {                      // the mouse pretends to be the stick
  if (!mouse) return;
  const dx = mouse.tx - mouse.x, dy = mouse.ty - mouse.y; mouse.x = mouse.tx; mouse.y = mouse.ty;
  const b = c.getBoundingClientRect(), target = Math.max(-60, Math.min(60, (b.top + b.height / 2 - mouse.ty) / b.height * 120)), dp = target - mouse.p; mouse.p = target;
  const dr = (mouse.tr - mouse.r) * .3, up = -dp / .016, side = -dx / b.width * 120 / .016; mouse.r += dr;
  const sn = Math.sin(mouse.r * Math.PI / 180), cs = Math.cos(mouse.r * Math.PI / 180), roll = ((mouse.r + 540) % 360 + 360) % 360 - 180;
  lastSeen = performance.now(); play([target, roll, 0, 0, 0, side * sn + up * cs, side * cs - up * sn, 1], lastSeen);
}, 16);
function loopSay() { $('gridsay').textContent = steps.some(s => s.length) ? '' : loopOn ? 'Play now. Your hits repeat every two bars.' : 'Turn on the loop and build a beat, one sound at a time.'; }
function setLoop(v) { loopOn = v; $('loop').setAttribute('aria-pressed', v); $('loop').firstElementChild.textContent = v ? 'Looping' : 'Loop'; send({ loop: v }); if (!v) loopStep = -1; loopSay(); showBacking(); }
function panel(v) { $('panel').hidden = !v; $('gear').setAttribute('aria-expanded', v); }
$('centre').onclick = centre;
function mute(v) { muted = v; const b = $('mute'); b.setAttribute('aria-pressed', v); b.setAttribute('aria-label', v ? 'Unmute' : 'Mute'); b.title = v ? 'Unmute (M)' : 'Mute (M)'; apply(); }
$('mute').onclick = () => mute(!muted);
$('vol').addEventListener('input', () => { if (muted) mute(false); });     // moving the volume means you want to hear it
$('gear').onclick = () => panel($('panel').hidden);
$('backing').onclick = () => setLoop(false);
$('choice').onclick = e => { const b = e.target.closest('button'); if (b) pick(+b.dataset.i); };
function showPads() { const names = PADS[inst.id]; $('pads').hidden = !names; if (names) $('pads').innerHTML = names.map((t, i) => `<button class="btn" data-i="${i}">${t} <kbd>${FINGERS[i].toUpperCase()}</kbd></button>`).join(''); }
$('pads').onclick = e => { const b = e.target.closest('button'); if (b) press(+b.dataset.i); };
$('loop').onclick = () => setLoop(!loopOn);
$('clear').onclick = () => { steps = []; send({ clear: 1 }); loopSay(); };
addEventListener('pointerup', e => { const b = e.target.closest?.('button'); if (b) setTimeout(() => b.blur()); });   // so Space and the keys go back to playing
addEventListener('keydown', e => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.target.tagName === 'SELECT' || !node) return;
  const k = e.key.toLowerCase(), n = +k; if (k !== ' ' && n >= 1 && n <= 9) choose(n - 1);
  else if (k === ' ' && e.target.tagName !== 'BUTTON' && e.target.type !== 'checkbox') { e.preventDefault(); if (!e.repeat) setLoop(!loopOn); }
  else if ((k === 'arrowleft' || k === 'arrowright') && e.target.type !== 'range') {
    const d = k === 'arrowleft' ? -1 : 1, tab = e.target.closest?.('#tabs button'), o = P.choices?.();
    if (tab) $('tabs').children[(+tab.dataset.n + d + INST.length) % INST.length].focus(); else if (o) { e.preventDefault(); pick(picked(o) + d); }
  }
  else if (k === 'c') { if (!e.repeat) centre(); }
  else if (k === 'm') { if (!e.repeat) mute(!muted); }
  else if (k === 'v') { if (!e.repeat) mic(!micFrom); }
  else if (k === 'escape') { if (!$('panel').hidden) { panel(false); $('gear').focus(); } }
  else if (k === 'k' && inst.id === 'drums') { if (!e.repeat) { send({ hit: 'kick', freq: 0, vel: .85 }); glow.kick = performance.now(); } }
  else if (FINGERS.includes(k) && !e.repeat) { P.keys.push(FINGERS.indexOf(k)); if (PADS[inst.id]) flashPad(FINGERS.indexOf(k)); }
  else if (k === 'backspace') $('clear').click();
});
addEventListener('keyup', e => { P.keys = P.keys.filter(k => k !== FINGERS.indexOf(e.key.toLowerCase())); });
addEventListener('blur', () => { P.keys = []; });
addEventListener('resize', layout);
$('tabs').innerHTML = INST.map((i, n) => `<button data-n="${n}" style="--b:${i.bg};--i:${i.ink}" title="${i.full || i.name}${n < 9 ? ` (${n + 1})` : ''}" aria-label="${i.full || i.name}"><svg viewBox="0 0 48 48" aria-hidden="true">${i.icon}</svg>${i.tab || i.name}</button>`).join('');
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) choose(+b.dataset.n); };
const FIELDS = ['vol', 'sens', 'scale', 'flip', 'bpm'];
function save() { try { localStorage.airband = JSON.stringify({ v: 2, inst: inst.id, picks, ...Object.fromEntries(FIELDS.map(f => [f, f === 'flip' ? $(f).checked : $(f).value])) }); } catch {} }
function apply() {
  g.sens = +$('sens').value; g.flip = $('flip').checked; P.scale = $('scale').value; $('bpmv').textContent = $('bpm').value;
  for (const f of ['vol', 'sens']) document.querySelector(`output[for=${f}]`).textContent = Math.round($(f).value * 100) + '%';
  for (const f of ['vol', 'sens', 'bpm']) { const r = $(f); r.style.setProperty('--v', (r.value - r.min) / (r.max - r.min) * 100 + '%'); }
  send({ vol: muted ? 0 : +$('vol').value, bpm: +$('bpm').value }); sendRoot(); save();
}
FIELDS.forEach(f => $(f).addEventListener('input', apply));
let first = 0;
try { const o = JSON.parse(localStorage.airband || '{}'); FIELDS.forEach(f => { if (o[f] != null) f === 'flip' ? $(f).checked = o[f] : $(f).value = o[f]; }); picks = o.picks || {}; if (!o.v) delete picks.synth; first = Math.max(0, INST.findIndex(i => i.id === o.inst)); } catch {}
apply(); choose(first); loopSay(); welcome(); draw();
new ResizeObserver(layout).observe($('intro'));

$('go').onclick = async () => {
  if (node) return;
  $('go').textContent = 'Starting'; if (isPhone && !isLocal && !asked && !baton.on) { asked = true; listenToPhone(take, fail); }
  try {
    const ac = new AudioContext({ latencyHint: 0 }); ac.resume();
    await ac.audioWorklet.addModule('audio/engine.js');
    node = new AudioWorkletNode(ac, 'band', { numberOfInputs: 1, outputChannelCount: [2] });
    node.port.onmessage = ({ data: d }) => {
      if (d.level != null) $('dot').style.setProperty('--level', d.level);
      if (d.breath != null) { P.breathIn = micFrom ? d.breath : 0; $('mic').style.setProperty('--talk', inst.id === 'bagpipes' ? d.breath : d.talk); }
      if (d.played) { glow[d.played] = performance.now(); played = { k: d.played, t: performance.now() }; }
      if (d.step != null) { loopStep = d.step; steps = d.steps; loopSay(); }
    };
    node.connect(ac.destination); await ac.resume();
    body.classList.remove('starting'); $('start').hidden = true;
    choose(INST.indexOf(inst)); apply(); centre();
    window.airband = { ac, delay: () => Math.round((ac.baseLatency + (ac.outputLatency || 0)) * 1000) };
    setInterval(() => { const d = airband.delay(), l = $('late'); l.hidden = d < 90; l.textContent = `Sound arrives ${Math.round(d / 10) * 10} ms late on this speaker. Bluetooth does that. For drums, use a cable or the laptop speakers.`; }, 2000);
    let bad = false;
    packs = new Packs(ac, node, (busy, e) => { if (e) { bad = true; console.warn('Sound pack', e); } loading = busy ? 'Loading the recorded sounds' : bad ? 'Some recordings are missing. Those instruments use a built-in sound.' : ''; });
    packs.want(inst.id).then(() => { if (isLocal) packs.all().catch(() => {}); });      // over the internet, only fetch what gets played
  } catch (e) { node = null; $('go').textContent = 'Try again'; $('startnote').textContent = 'The sound could not start: ' + e.message; }
};
