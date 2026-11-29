"use client"

import * as React from "react"

import { useSound } from "@/components/site/sound"
import { Tumble } from "@/components/site/tumble"
import { Slider } from "@/components/ui/slider"
import { DEFAULT_SOUND } from "@/lib/engine"

const percent = (v: number) => `${Math.round(v * 100)}%`
const pitchText = (v: number) => (v === 0 ? "Normal" : `${v > 0 ? "+" : ""}${v}`)
const toneText = (v: number) => (Math.abs(v) < 0.03 ? "Natural" : `${v < 0 ? "Warm" : "Bright"} ${Math.round(Math.abs(v) * 100)}`)
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

// Drag the M: left and right changes pitch, up and down changes tone. Its size is the volume.
export function Tune() {
  const { current, settings, change, tap } = useSound()
  const dragging = React.useRef(false)
  const lastTap = React.useRef(0)

  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    // The usable area is inset so the M never leaves the pad.
    const x = clamp(((e.clientX - box.left) / box.width - 0.16) / 0.68, 0, 1)
    const y = clamp(((e.clientY - box.top) / box.height - 0.16) / 0.68, 0, 1)
    const tone = Math.round((1 - y * 2) * 20) / 20
    change({ pitch: Math.round(x * 24 - 12), tone: tone || 0 })
    if (e.timeStamp - lastTap.current > 220) {
      lastTap.current = e.timeStamp
      tap()
    }
  }

  const arrows = (e: React.KeyboardEvent) => {
    const step: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }
    const by = step[e.key]
    if (!by) return
    e.preventDefault()
    change({ pitch: clamp(settings.pitch + by[0], -12, 12), tone: Math.round(clamp(settings.tone + by[1], -1, 1) * 20) / 20 })
  }

  const bar = (key: "volume" | "room", name: string, show: string) => (
    <div className="dial">
      <span>{name}</span>
      <output>{show}</output>
      <Slider
        aria-label={name}
        value={[settings[key]]}
        min={0}
        max={1}
        step={0.01}
        onValueChange={(v) => change({ [key]: Array.isArray(v) ? v[0] : v })}
        onValueCommitted={tap}
      />
    </div>
  )

  return (
    <section className="band band-teal" id="tune">
      <div className="wrap tune">
        <div>
          <h2>Drag the M to shape your sound</h2>
          <p className="lead">Sideways changes the pitch. Up and down makes it brighter or warmer. The app has the same four controls.</p>
          <dl className="readout">
            <div>
              <dt>Pitch</dt>
              <dd data-testid="pitch">{pitchText(settings.pitch)}</dd>
            </div>
            <div>
              <dt>Tone</dt>
              <dd data-testid="tone">{toneText(settings.tone)}</dd>
            </div>
          </dl>
          {bar("volume", "Volume", percent(settings.volume))}
          {bar("room", "Room echo", settings.room === 0 ? "Off" : percent(settings.room))}
          <div className="actions">
            <button type="button" className="btn btn-ink" onClick={tap}>
              Hear {current.name}
            </button>
            <button
              type="button"
              className="btn btn-plain"
              onClick={() => {
                change(DEFAULT_SOUND)
                tap()
              }}
            >
              Reset sound
            </button>
          </div>
        </div>

        <div
          className="xy"
          role="application"
          tabIndex={0}
          aria-label="Pitch and tone pad. Use the arrow keys."
          onKeyDown={arrows}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            dragging.current = true
            move(e)
          }}
          onPointerMove={(e) => dragging.current && move(e)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          <span className="axis axis-top">Brighter</span>
          <span className="axis axis-bottom">Warmer</span>
          <span className="axis axis-left">Lower</span>
          <span className="axis axis-right">Higher</span>
          <span
            className="puck"
            style={
              {
                left: `${16 + ((settings.pitch + 12) / 24) * 68}%`,
                top: `${16 + ((1 - settings.tone) / 2) * 68}%`,
                "--size": 0.55 + settings.volume * 0.65,
                "--echo": settings.room,
              } as React.CSSProperties
            }
          >
            <i />
            <i />
            <Tumble mood={settings.volume === 0 ? "sleep" : "happy"} />
          </span>
        </div>
      </div>
    </section>
  )
}
