"use client"

import * as React from "react"

// Scrolls to a part of the page and leaves the address as it is (no #section).
export function Jump({ to, children, ...props }: { to: string } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      onClick={() => {
        const target = document.getElementById(to)
        if (!target) return
        // Keyboard and screen reader users carry on from where they land.
        target.tabIndex = -1
        target.focus({ preventScroll: true })
        target.scrollIntoView()
      }}
    >
      {children}
    </button>
  )
}

// Old links that still end in #section land in the right place, then lose the ending.
export function CleanAddress() {
  React.useEffect(() => {
    if (location.hash) history.replaceState(history.state, "", location.pathname + location.search)
  }, [])
  return null
}
