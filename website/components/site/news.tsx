"use client"

import * as React from "react"

import { Tumble } from "@/components/site/tumble"
import type { Release } from "@/lib/releases"
import { LINKS } from "@/lib/site"

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })

// The newest release first, with earlier ones one tap away.
export function News({ releases }: { releases: Release[] }) {
  const [at, setAt] = React.useState(0)
  const release = releases[at]
  if (!release) return null
  return (
    <section className="band band-blush" id="new">
      <div className="wrap news">
        <div>
          <h2>{at === 0 ? "New in" : "Changes in"} version {release.version}</h2>
          <p className="lead">Released {date(release.date)}.</p>
          <div className="versions" role="group" aria-label="Choose a version">
            {releases.map((r, i) => (
              <button key={r.version} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>
                {r.version}
              </button>
            ))}
          </div>
          <a className="btn btn-plain" href={LINKS.releases}>See all releases</a>
        </div>
        <div className="log">
          <Tumble key={release.version} mood="happy" className="log-m" />
          <ul key={release.version}>
            {release.notes.map((note, i) => (
              <li key={note} style={{ animationDelay: `${i * 60}ms` }}>
                {note}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
