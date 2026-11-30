"use client"

import * as React from "react"

import { Jump } from "@/components/site/jump"
import type { Downloads } from "@/lib/releases"

type System = "windows" | "mac" | "other"

const subscribe = () => () => {}
function detect(): System {
  const ua = navigator.userAgent
  if (/iPhone|iPad|Android/i.test(ua)) return "other"
  if (/Mac/i.test(ua)) return "mac"
  return /Win/i.test(ua) ? "windows" : "other"
}

// One button for the visitor's system; Macs, phones and Linux are shown the choices.
export function DownloadButton({ downloads }: { downloads: Downloads }) {
  const system = React.useSyncExternalStore(subscribe, detect, () => "other" as const)
  const target = {
    windows: { href: downloads.windows, text: "Download for Windows" },
    mac: { href: "", text: "Download for Mac" },
    other: { href: "", text: "Get the app" },
  }[system]
  // Without one file to hand over, show the install choices.
  if (!target.href)
    return (
      <Jump className="btn btn-main" to="install">
        {target.text}
      </Jump>
    )
  return (
    <a className="btn btn-main" href={target.href} rel="nofollow">
      {target.text}
    </a>
  )
}
