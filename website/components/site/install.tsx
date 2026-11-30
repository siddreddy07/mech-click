"use client"

import * as React from "react"

import { Tumble } from "@/components/site/tumble"
import type { Downloads } from "@/lib/releases"
import { LINKS } from "@/lib/site"

const MAC_COMMAND = "curl -fsSL https://raw.githubusercontent.com/siddreddy07/mech-click/main/install.sh | bash"

// One copy a visit counts as a download.
let counted = false
function countCopy() {
  if (counted) return
  counted = true
  fetch("/api/copy", { method: "POST", keepalive: true }).catch(() => {})
}

function Command({ text }: { text: string }) {
  const [done, setDone] = React.useState(false)
  return (
    <div className="command">
      <code>{text}</code>
      <button
        type="button"
        onClick={() =>
          navigator.clipboard?.writeText(text).then(() => {
            setDone(true)
            countCopy()
          })
        }
      >
        {done ? "Copied" : "Copy command"}
      </button>
    </div>
  )
}

type System = "windows" | "mac"
type Step = { title: string; body: React.ReactNode }

function steps(system: System, downloads: Downloads): Step[] {
  if (system === "windows")
    return [
      {
        title: "Download the installer",
        body: (
          <>
            <p>No administrator rights are needed.</p>
            <a className="btn btn-main" href={downloads.windows} rel="nofollow">Download for Windows</a>
          </>
        ),
      },
      {
        title: "Run the setup file",
        body: <p>If SmartScreen appears, choose More info, then Run anyway. Smart App Control may block unsigned apps entirely.</p>,
      },
      { title: "Start typing", body: <p>The icon sits near the clock. Click it to open the settings.</p> },
    ]
  return [
    {
      title: "Paste this into Terminal",
      body: (
        <>
          <p>It downloads the newest version, checks it, installs it and opens it.</p>
          <Command text={MAC_COMMAND} />
        </>
      ),
    },
    {
      title: "Allow Accessibility access",
      body: <p>Find it under Privacy &amp; Security. The app needs it to hear your keys in other apps.</p>,
    },
    {
      title: "Prefer the disk image?",
      body: (
        <>
          <p>Drag the app to Applications, open it once, then choose Open Anyway under Privacy &amp; Security.</p>
          <div className="mini">
            <a href={downloads.macArm} rel="nofollow">Apple silicon download</a>
            <a href={downloads.macIntel} rel="nofollow">Intel download</a>
          </div>
        </>
      ),
    },
  ]
}

const subscribe = () => () => {}
const onApple = () => /Mac|iPhone|iPad/i.test(navigator.userAgent)

// Three stepping stones; the M hops onto whichever step you are reading.
export function Install({ downloads }: { downloads: Downloads }) {
  const apple = React.useSyncExternalStore(subscribe, onApple, () => false)
  const [picked, setPicked] = React.useState<System | null>(null)
  const [at, setAt] = React.useState(0)
  const system = picked ?? (apple ? "mac" : "windows")
  return (
    <section className="band band-sun" id="install">
      <div className="wrap">
        <div className="install-head">
          <div>
            <h2>Install Mech Click in three hops</h2>
            <p className="lead">
              {downloads.version ? `Version ${downloads.version} is free. ` : "It is free. "}
              There is no paid developer certificate, so each system needs one extra step.
            </p>
          </div>
          <div className="pick" role="group" aria-label="Choose your system">
            {(["windows", "mac"] as System[]).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={system === s}
                onClick={() => {
                  setPicked(s)
                  setAt(0)
                }}
              >
                {s === "mac" ? "macOS" : "Windows"}
              </button>
            ))}
          </div>
        </div>
        <div className="stones">
          <span className="hopper" style={{ left: `${(at * 100) / 3 + 100 / 6}%` }} aria-hidden="true">
            <Tumble key={`${system}${at}`} mood="happy" />
          </span>
          <ol>
            {steps(system, downloads).map((step, i) => (
              <li key={step.title} data-at={at === i || undefined} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => setAt(i)}>
                <span className="number">{i + 1}</span>
                <h3>{step.title}</h3>
                {step.body}
              </li>
            ))}
          </ol>
        </div>
        <p className="fine">Older versions are on the <a href={LINKS.releases}>releases page</a>.</p>
      </div>
    </section>
  )
}
