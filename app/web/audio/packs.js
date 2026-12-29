// Loads the recorded instruments and hands them to the audio thread. Until a pack arrives, the engine plays its own synth version.
export class Packs {
  constructor(ac, node, report = () => {}) { this.ac = ac; this.node = node; this.report = report; this.asked = new Set(); this.busy = 0; }
  list() { return this.index ||= fetch('samples/index.json').then(r => { if (!r.ok) throw new Error('samples/index.json is missing'); return r.json(); }); }
  async want(id) {
    if (this.asked.has(id)) return; this.asked.add(id); this.busy++; let err;
    try {
      const index = await this.list(); if (!index[id]) return;       // this one is synthesised
      this.report(this.busy);
      const r = await fetch(`samples/${id}.flac`); if (!r.ok) throw new Error(`samples/${id}.flac is missing`);
      const b = await this.ac.decodeAudioData(await r.arrayBuffer()), k = b.sampleRate / 48000;
      const ch = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i).slice());
      const list = index[id].list.map(s => ({ ...s, at: Math.round(s.at * k), n: Math.floor(s.n * k), a: s.a && s.a * k, b: s.b && s.b * k }));
      this.node.port.postMessage({ pack: id, ch, list }, ch.map(c => c.buffer));
    } catch (e) { err = e; this.asked.delete(id); this.index = null; }
    finally { this.busy--; this.report(this.busy, err); }
  }
  async all() { for (const id of Object.keys(await this.list())) await this.want(id); }      // one at a time, so the instrument on screen comes first
}
