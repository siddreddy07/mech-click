"use client"

import * as React from "react"

import type { Counts } from "@/lib/stats"

const KEY = "mech-click-visitor"

// A random number kept in this browser, so a return visit is not counted again.
function visitorId() {
  try {
    let id = localStorage.getItem(KEY)
    if (!id) {
      // Not randomUUID: it is missing over plain http, as when testing from a phone.
      id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("")
      localStorage.setItem(KEY, id)
    }
    return id
  } catch {
    // Storage is blocked: show the counts without adding to them.
    return null
  }
}

const say = (n: number, one: string) => ({ number: n.toLocaleString("en-GB"), word: n === 1 ? one : `${one}s`, key: one })

// Downloads and visitors. Nothing shows when they cannot be read.
export function SiteCounts() {
  const [counts, setCounts] = React.useState<Counts | null>(null)
  React.useEffect(() => {
    fetch("/api/visit", { method: "POST", body: JSON.stringify({ id: visitorId() }) })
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
