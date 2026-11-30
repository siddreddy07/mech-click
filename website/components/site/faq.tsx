"use client"

import * as React from "react"

import { Tumble } from "@/components/site/tumble"
import { LINKS } from "@/lib/site"

// Short label, question, answer.
const QUESTIONS: [string, string, React.ReactNode][] = [
  ["Price", "Is Mech Click free?", <>Yes. It is free and open source under the <a href={LINKS.license}>MIT license</a>. The sound recordings keep their own licenses.</>],
  ["App privacy", "Does it record what I type?", "No. It reads which key moved to pick a sound and its left or right position. Nothing you type is saved or sent."],
  ["Site privacy", "Does this website record what I type?", "No. This page plays sounds in your browser, and what you type never leaves it. It counts each browser once as a visitor, and once if it downloads, using a cookie that only says it was counted."],
  ["Warnings", "Why does my computer warn me about it?", "The app has no paid developer certificate. On Windows choose More info, then Run anyway. On a Mac use the Terminal command in the install steps, or choose Open Anyway under Privacy and Security."],
  ["Games", "Does it work in games and other apps?", "It plays as you type in other apps. Some programs run with administrator rights or block key listening, and those stay silent."],
  ["Videos", "Can it stay quiet during videos?", "Yes. Turn on Auto-quiet in the app's settings. It works on Windows and on macOS 14.2 or newer."],
  ["Mute", "How do I turn the sound off quickly?", "Press Ctrl+Alt+Shift+K on Windows, or Control, Option, Command and K on a Mac. The icon in the tray or menu bar does it too."],
  ["Updates", "How do updates work?", "The app checks once a day and tells you. Nothing downloads until you choose it, and the release notes are readable inside the app."],
  ["Uninstall", "How do I remove it?", "On Windows open Settings, Apps, then Installed apps. On a Mac open the Settings tab in Mech Click and choose Uninstall."],
  ["Linux", "Is there a Linux version?", "No. Mech Click runs on Windows 10 and 11 and on macOS."],
]

// Pick a topic and the M answers.
export function Faq() {
  const [at, setAt] = React.useState(0)
  return (
    <section className="band band-rose" id="faq">
      <div className="wrap faq">
        <div>
          <h2>
            Ask{" "}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="inline-icon" src="/icon.svg" alt="the M" width={64} height={64} /> about Mech Click
          </h2>
          <div className="topics" role="group" aria-label="Choose a question">
            {QUESTIONS.map(([label, question], i) => (
              <button key={label} type="button" aria-pressed={i === at} aria-label={question} onClick={() => setAt(i)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="talk">
          <div className="bubbles" aria-live="polite">
            {/* Every answer is in the page; one shows at a time. */}
            {QUESTIONS.map(([label, question, answer], i) => (
              <article key={label} className="bubble" data-on={i === at || undefined}>
                <h3>{question}</h3>
                <p>{answer}</p>
              </article>
            ))}
          </div>
          <Tumble key={at} mood={at % 2 ? "wow" : "happy"} className="talker" />
        </div>
      </div>
    </section>
  )
}
