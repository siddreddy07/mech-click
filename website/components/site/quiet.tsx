"use client"

import { Play, Square } from "lucide-react"
import * as React from "react"

import { useSound } from "@/components/site/sound"
import { Tumble } from "@/components/site/tumble"

const NOTES = [262, 330, 392, 494, 440, 392, 330, 294]

// A stand-in for a video: it plays a short tune, and the keys go quiet meanwhile.
export function Quiet() {
  const { quiet, setQuiet, engine } = useSound()
  const root = React.useRef<HTMLElement>(null)
  const stop = React.useRef<(() => void) | null>(null)

  const end = React.useCallback(() => {
    stop.current?.()
    stop.current = null
    setQuiet(false)
  }, [setQuiet])

  const start = () => {
    const audio = engine()
    audio.wake()
    const ctx = audio.context()
    const out = new GainNode(ctx, { gain: 0.12 })
    out.connect(ctx.destination)
    let i = 0
    const note = () => {
      const osc = new OscillatorNode(ctx, { type: "triangle", frequency: NOTES[i++ % NOTES.length] })
      const envelope = new GainNode(ctx, { gain: 0 })
      envelope.gain.setTargetAtTime(1, ctx.currentTime, 0.02)
      envelope.gain.setTargetAtTime(0, ctx.currentTime + 0.25, 0.08)
      osc.connect(envelope).connect(out)
      osc.start()
      osc.stop(ctx.currentTime + 0.6)
    }
    note()
    const beat = setInterval(note, 320)
    const limit = setTimeout(end, 20000)
    stop.current = () => {
      clearInterval(beat)
      clearTimeout(limit)
      out.disconnect()
    }
    setQuiet(true)
  }

  // Stop when the section leaves the screen, so the keyboard is never silent without a reason in view.
  React.useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && stop.current) end()
    })
    if (root.current) watcher.observe(root.current)
    return () => {
      watcher.disconnect()
      stop.current?.()
    }
  }, [end])

  return (
    <section ref={root} className="band band-plum" id="quiet">
      <div className="wrap quiet">
        <div>
          <h2>Auto-quiet keeps clicks out of your videos</h2>
          <p className="lead">Switch it on, and key sounds stop while another app plays a video, music or a call. They come back a few seconds after it ends.</p>
          <p className="fine">Windows 10 and 11, and macOS 14.2 or newer. It is off until you turn it on.</p>
        </div>
        <div className="screen" data-playing={quiet || undefined}>
          <div className="scene">
            <Tumble mood={quiet ? "sleep" : "wow"} />
            {quiet && (
              <span className="zzz" aria-hidden="true">
                <i>z</i>
                <i>z</i>
                <i>z</i>
              </span>
            )}
          </div>
          <div className="player">
            <button type="button" className="playbtn" onClick={quiet ? end : start} aria-label={quiet ? "Stop the demo sound" : "Play the demo sound"}>
              {quiet ? <Square aria-hidden="true" /> : <Play aria-hidden="true" />}
            </button>
            <p role="status">{quiet ? "Playing. Type now and the keys stay silent." : "Press play, then type."}</p>
            <span className="bars" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <i key={i} style={{ animationDelay: `${i * -0.17}s` }} />
              ))}
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
