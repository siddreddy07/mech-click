// The app's sound engine (src/ui/engine.js), rewritten for the browser.
import manifest from "./samples.json"

export type SoundSettings = { volume: number; pitch: number; tone: number; room: number }
export const DEFAULT_SOUND: SoundSettings = { volume: 0.7, pitch: 0, tone: 0, room: 0 }

type Clip = { buffer: AudioBuffer; offset: number }
type Bank = { clips: Record<string, Clip>; gain: number }

const filesFor = (id: string) =>
  ((manifest as Record<string, string[]>)[id] ?? []).map((name) => ({ name, url: `/sounds/switches/${id}/${name}` }))

// Download a switch ahead of the first key press. Decoding waits until sound is allowed.
export function warm(id: string) {
  for (const { url } of filesFor(id)) fetch(url).catch(() => {})
}

export function createEngine() {
  let ctx: AudioContext | null = null
  let bus: GainNode, low: BiquadFilterNode, high: BiquadFilterNode, cut: BiquadFilterNode
  let wet: GainNode, master: GainNode
  let settings = DEFAULT_SOUND
  const loading = new Map<string, Promise<void>>()
  const ready = new Map<string, Bank>()

  function context() {
    if (ctx) return ctx
    ctx = new AudioContext({ latencyHint: "interactive" })
    bus = ctx.createGain()
    low = new BiquadFilterNode(ctx, { type: "lowshelf", frequency: 320 })
    high = new BiquadFilterNode(ctx, { type: "highshelf", frequency: 2400 })
    cut = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 20000, Q: 0.5 })
    wet = ctx.createGain()
    const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const data = impulse.getChannelData(c)
      for (let i = 0; i < data.length; i++)
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / ctx.sampleRate / 0.09)
    }
    const reverb = new ConvolverNode(ctx, { buffer: impulse })
    master = ctx.createGain()
    bus.connect(low).connect(high).connect(cut)
    cut.connect(master)
    cut.connect(reverb).connect(wet).connect(master)
    master.connect(ctx.destination)
    apply(settings)
    return ctx
  }

  function apply(next: SoundSettings) {
    settings = next
    const audio = ctx
    if (!audio) return
    const set = (param: AudioParam, value: number) =>
      param.setTargetAtTime(value, audio.currentTime, 0.02)
    set(master.gain, next.volume * next.volume * 1.4)
    set(low.gain, -next.tone * 8)
    set(high.gain, next.tone * 9)
    set(cut.frequency, next.tone < 0 ? 20000 * 2 ** (next.tone * 2.4) : 20000)
    set(wet.gain, next.room * 0.4)
  }

  function load(id: string) {
    const running = loading.get(id)
    if (running) return running
    const audio = context()
    const job = (async () => {
      const clips: Record<string, Clip> = {}
      let loudest = 0
      await Promise.all(
        filesFor(id).map(async ({ name: file, url }) => {
          const response = await fetch(url)
          if (!response.ok) throw new Error(`${file}: ${response.status}`)
          const buffer = await audio.decodeAudioData(await response.arrayBuffer())
          const data = buffer.getChannelData(0)
          let peak = 0
          for (const v of data) peak = Math.max(peak, Math.abs(v))
          // Skip the silence at the start of an MP3, which would feel like lag.
          let first = 0
          while (first < data.length && Math.abs(data[first]) <= peak * 0.02) first++
          loudest = Math.max(loudest, peak)
          clips[file.replace(/\.\w+$/, "")] = {
            buffer,
            offset: Math.max(0, first / buffer.sampleRate - 0.001),
          }
        })
      )
      ready.set(id, { clips, gain: loudest ? 0.7 / loudest : 0 })
    })().catch((error) => {
      loading.delete(id)
      console.warn("Could not load switch", id, error)
    })
    loading.set(id, job)
    return job
  }

  // Call from a click, tap or key press: browsers only allow sound after one.
  function wake() {
    const audio = context()
    if (audio.state !== "running") audio.resume().catch(() => {})
  }

  function play(id: string, up: boolean, sample: string, pan: number, key: number) {
    const bank = ready.get(id)
    if (!ctx || !bank) return
    const clip = up
      ? (bank.clips[`release/${sample}`] ?? bank.clips["release/GENERIC"])
      : (bank.clips[`press/${sample}`] ?? bank.clips["press/GENERIC_R2"])
    if (!clip) return
    // Each key keeps its own slight pitch, like a real board.
    const own = (((key * 37) % 11) - 5) * 0.06
    const drift = (Math.random() - 0.5) * 0.4
    const source = new AudioBufferSourceNode(ctx, {
      buffer: clip.buffer,
      playbackRate: 2 ** ((settings.pitch + own + drift) / 12),
    })
    const gain = new GainNode(ctx, { gain: bank.gain * (0.9 + Math.random() * 0.1) })
    const panner = new StereoPannerNode(ctx, { pan: pan * 0.55 })
    source.connect(gain).connect(panner).connect(bus)
    source.onended = () => panner.disconnect()
    source.start(0, clip.offset)
  }

  return { load, wake, play, apply, context }
}

export type Engine = ReturnType<typeof createEngine>
