'use strict';
// Plays the switch recordings through pitch, tone, room and volume controls.

window.MechEngine = (() => {
  let ctx, bus, low, high, cut, wet, master;
  let settings = null;
  const banks = new Map(); // switch id -> promise of a decoded bank
  const ready = new Map(); // switch id -> decoded bank

  // Short room impulse for the echo effect.
  function room() {
    const sr = ctx.sampleRate;
    const buffer = ctx.createBuffer(2, Math.floor(sr * 0.5), sr);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / sr / 0.09);
    }
    return buffer;
  }

  function build() {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    bus = ctx.createGain();
    low = new BiquadFilterNode(ctx, { type: 'lowshelf', frequency: 320 });
    high = new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 2400 });
    cut = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 20000, Q: 0.5 });
    wet = ctx.createGain();
    const reverb = new ConvolverNode(ctx, { buffer: room() });
    master = ctx.createGain();
    bus.connect(low).connect(high).connect(cut);
    cut.connect(master);
    cut.connect(reverb).connect(wet).connect(master);
    master.connect(ctx.destination);
  }

  // Peak level, and where the sound begins: leading silence in an MP3 feels like lag.
  function measure(buffer) {
    const channels = [];
    for (let c = 0; c < buffer.numberOfChannels; c++) channels.push(buffer.getChannelData(c));
    let peak = 0;
    for (const data of channels) for (const v of data) peak = Math.max(peak, Math.abs(v));
    let first = buffer.length;
    for (const data of channels) {
      for (let i = 0; i < first; i++) if (Math.abs(data[i]) > peak * 0.02) first = i;
    }
    return { peak, offset: Math.max(0, first / buffer.sampleRate - 0.001) };
  }

  async function decode(id) {
    const files = await window.mech.samples(id);
    const buffers = {};
    let loudest = 0;
    await Promise.all(Object.entries(files).map(async ([name, bytes]) => {
      const buffer = await ctx.decodeAudioData(new Uint8Array(bytes).buffer);
      const { peak, offset } = measure(buffer);
      loudest = Math.max(loudest, peak);
      buffers[name] = { buffer, offset };
    }));
    // One gain per switch: evens out the switches but keeps each one's own dynamics.
    return { buffers, peak: loudest, gain: loudest ? 0.7 / loudest : 0 };
  }

  function load(id) {
    if (!ctx) build();
    if (!banks.has(id)) {
      banks.set(id, decode(id).then((bank) => {
        ready.set(id, bank);
        return bank;
      }).catch((err) => {
        banks.delete(id);
        console.error('Could not load switch', id, err);
      }));
    }
    return banks.get(id);
  }

  function apply(next) {
    settings = next;
    if (!ctx) build();
    const t = ctx.currentTime;
    const set = (param, value) => param.setTargetAtTime(value, t, 0.02);
    set(master.gain, next.volume * next.volume * 1.4);
    set(low.gain, -next.tone * 8);
    set(high.gain, next.tone * 9);
    set(cut.frequency, next.tone < 0 ? 20000 * 2 ** (next.tone * 2.4) : 20000);
    set(wet.gain, next.room * 0.4);
    load(next.sound);
    if (next.mouse) load('mouse');
  }

  // Some switches have fewer recordings, so fall back to the generic one.
  function pick(bank, up, sample) {
    const b = bank.buffers;
    if (up) return b[`release/${sample}`] || b['release/GENERIC'];
    return b[`press/${sample}`] || b['press/GENERIC_R2'];
  }

  function play({ device = 'key', type = 'down', pan = 0, sample = 'GENERIC_R2', key = 0, button = 1 }) {
    if (!settings || !settings.enabled) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    const mouse = device === 'mouse';
    if (mouse) {
      sample = button === 2 ? 'right' : 'left'; // middle and side buttons sound like left
      pan = button === 2 ? 0.7 : 0.5;
    }
    const bank = ready.get(mouse ? 'mouse' : settings.sound);
    const found = bank && pick(bank, type === 'up', sample);
    if (!found) return;
    // Each physical key keeps its own slight pitch, like a real board.
    const own = mouse ? 0 : (((key * 37) % 11) - 5) * 0.06;
    const drift = settings.humanize ? (Math.random() - 0.5) * 0.4 : 0;
    const source = new AudioBufferSourceNode(ctx, {
      buffer: found.buffer,
      playbackRate: 2 ** ((settings.pitch + own + drift) / 12),
    });
    const level = settings.humanize ? 0.9 + Math.random() * 0.1 : 1;
    const gain = new GainNode(ctx, { gain: bank.gain * level });
    const panner = new StereoPannerNode(ctx, { pan: settings.spatial ? pan * 0.55 : 0 });
    source.connect(gain).connect(panner).connect(bus);
    source.onended = () => panner.disconnect();
    source.start(0, found.offset);
  }

  return { apply, play, load };
})();
