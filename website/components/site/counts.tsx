"use client"

import * as React from "react"

import type { Counts } from "@/lib/stats"

const say = (n: number, one: string) => ({ number: n.toLocaleString("en-GB"), word: n === 1 ? one : `${one}s`, key: one })

// Downloads and visitors. Nothing shows when they cannot be read.
export function SiteCounts() {
  const [counts, setCounts] = React.useState<Counts | null>(null)
  React.useEffect(() => {
    fetch("/api/visit", { method: "POST" })
      .then((response) => (response.ok ? response.json() : null))
      .then(setCounts)
      .catch(() => {})
  }, [])
  if (!counts) return null
  return (
    <ul className="counts">
      {[say(counts.downloads, "download"), say(counts.visitors, "visitor")].map(({ number, word, key }) => (
        <li key={key}>
          <b>{number}</b> {word}
        </li>
      ))}
    </ul>
  )
}
