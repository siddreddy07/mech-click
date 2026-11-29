"use client"

import * as React from "react"

import { useSound } from "@/components/site/sound"
import { SwitchDialog } from "@/components/site/switch-dialog"
import { Tumble } from "@/components/site/tumble"
import { FEEL, SWITCHES, type SwitchType } from "@/lib/site"

// A sketch of how hard each kind pushes back on the way down.
const CURVES: Record<SwitchType, string> = {
  Linear: "M6 74 L194 16",
  Tactile: "M6 74 C40 60 55 24 80 24 C105 24 102 56 126 54 C150 52 172 34 194 14",
  Clicky: "M6 74 C40 62 62 28 92 16 L96 60 C130 54 165 34 194 12",
}

// Pick one of 13 switches, then hold the M down to hear the press and let go to hear the release.
export function Switches() {
  const { current, choose, press, release, pressed } = useSound()
  const held = React.useRef(false)
  const down = pressed.size > 0

  const lift = () => {
    if (!held.current) return
    held.current = false
    release("KeyG")
  }

  return (
    <section className="band band-blush" id="switches">
      <div className="wrap play">
        <div className="play-pick">
          <h2>13 switches recorded from real keyboards</h2>
          <p className="lead">Pick one, then press the M and hold it. You hear the way down, and the way up when you let go.</p>
          <SwitchDialog />
          {(["Linear", "Tactile", "Clicky"] as SwitchType[]).map((type) => (
            <div className="shelf" key={type} role="group" aria-label={`${type} switches`}>
              <h3>{type}</h3>
              <div>
                {SWITCHES.filter((s) => s.type === type).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="chip"
                    aria-pressed={s.id === current.id}
                    style={{ "--switch": s.color } as React.CSSProperties}
                    onClick={() => choose(s.id)}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="pad" style={{ "--switch": current.color } as React.CSSProperties}>
          <div className="pad-name" aria-live="polite">
            <b>{current.name}</b>
            <span>{current.type}</span>
          </div>
          <button
            type="button"
            className="presser"
            data-down={down || undefined}
            aria-label={`Press ${current.name}`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              held.current = true
              press("KeyG")
            }}
            onPointerUp={lift}
            onPointerCancel={lift}
            onContextMenu={(e) => e.preventDefault()}
            // Keyboard presses already sound through the page's key listener.
          >
            <Tumble mood={down ? "happy" : "wow"} className="presser-m" />
            <span className="stem" />
            <span className="housing" />
          </button>
          <div className="curve">
            <svg viewBox="0 0 200 86" role="img" aria-label={`Sketch of how a ${current.type.toLowerCase()} switch pushes back`}>
              <path d={CURVES[current.type]} />
              <circle r="7" data-down={down || undefined} style={{ offsetPath: `path("${CURVES[current.type]}")` }} />
            </svg>
            <p>{FEEL[current.type]}</p>
          </div>
        </div>
      </div>
    </section>
  )
}
