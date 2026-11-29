"use client"

import * as React from "react"

import { DownloadButton } from "@/components/site/download"
import { Letters } from "@/components/site/letters"
import { PhoneTry } from "@/components/site/phone-try"
import { useSound } from "@/components/site/sound"
import type { Downloads } from "@/lib/releases"
import { SWITCHES } from "@/lib/site"

export function Hero({ downloads }: { downloads: Downloads }) {
  const { current, choose, muted, setMuted, quiet } = useSound()

  const drop = React.useRef<(key: string, x?: number) => void>(() => {})

  let hint = "Type anything, or tap the pink."
  if (muted) hint = "Sound is off."
  else if (quiet) hint = "Quiet while the demo sound plays."

  return (
    <section className="hero" id="try">
      <div className="stage">
        <Letters dropRef={drop} />
        <div className="wrap hero-words">
          <h1>Mechanical keyboard sounds for Windows and Mac</h1>
          <p>13 recorded switches play as you type in any app. Free and open source.</p>
          <PhoneTry onKey={(key) => drop.current(key)} />
          <div className="actions">
            <DownloadButton downloads={downloads} />
            <button type="button" className="btn btn-plain" onClick={() => setMuted(!muted)}>
              {muted ? "Turn sound on" : "Turn sound off"}
            </button>
          </div>
          <p className="hint">
            <b aria-live="polite">{hint}</b>
          </p>
        </div>
      </div>
      <div className="rail" role="group" aria-label="Choose a switch">
        {SWITCHES.map((s) => (
          <button
            key={s.id}
            type="button"
            className="tab"
            aria-pressed={s.id === current.id}
            style={{ "--switch": s.color } as React.CSSProperties}
            onClick={() => choose(s.id)}
          >
            {s.name}
          </button>
        ))}
      </div>
    </section>
  )
}
