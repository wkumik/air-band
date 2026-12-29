// Loads the recorded instruments and hands them to the audio thread. Until a pack arrives, the engine plays its own synth version.
export async function loadSounds(ac, node, first, report = () => {}) {
  let index;
  try { const r = await fetch('samples/index.json'); if (!r.ok) throw new Error('samples/index.json is missing'); index = await r.json(); }
  catch (e) { report(null, 0, 0, e); return; }
  const ids = Object.keys(index).sort((a, b) => (b === first) - (a === first)); let done = 0;
  for (const id of ids) {                         // one at a time, so the instrument on screen comes first
    let err;
    try {
      const r = await fetch(`samples/${id}.flac`); if (!r.ok) throw new Error(`samples/${id}.flac is missing`);
      const b = await ac.decodeAudioData(await r.arrayBuffer()), k = b.sampleRate / 48000;
      const ch = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i).slice());
      const list = index[id].list.map(s => ({ ...s, at: Math.round(s.at * k), n: Math.floor(s.n * k), a: s.a && s.a * k, b: s.b && s.b * k }));
      node.port.postMessage({ pack: id, ch, list }, ch.map(c => c.buffer));
    } catch (e) { err = e; }
    report(id, ++done, ids.length, err);
  }
}
