"use client"

import { useGSAP } from "@gsap/react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { Bug, Coffee, Lightbulb } from "lucide-react"
import * as React from "react"

import { SiteCounts } from "@/components/site/counts"
import { DownloadButton } from "@/components/site/download"
import { Jump } from "@/components/site/jump"
import { useSound } from "@/components/site/sound"
import { StarLink } from "@/components/site/stars"
import { Tumble } from "@/components/site/tumble"
import type { Downloads } from "@/lib/releases"
import { LINKS } from "@/lib/site"

gsap.registerPlugin(useGSAP, ScrollTrigger)

const WAYS = [
  { href: LINKS.newIssue, icon: Bug, title: "Report a problem", text: "Say which system you use and what happened. You need a GitHub account." },
  { href: LINKS.issues, icon: Lightbulb, title: "Suggest an idea", text: "Ask for a switch or feature, or read what others have asked for." },
  { href: LINKS.coffee, icon: Coffee, title: "Buy me a coffee", text: "Mech Click is free. A coffee helps keep it going." },
]

export function Closing({ downloads, stars }: { downloads: Downloads; stars: number | null }) {
  const root = React.useRef<HTMLElement>(null)
  const { tap } = useSound()

  // The name tumbles back in as the page ends.
  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".word button", {
          y: -160,
          rotation: () => gsap.utils.random(-50, 50),
          opacity: 0,
          duration: 0.9,
          ease: "bounce.out",
          stagger: 0.07,
          scrollTrigger: { trigger: ".word", start: "top 92%" },
        })
      })
    },
    { scope: root }
  )

  return (
    <footer ref={root} className="end" id="contact">
      <div className="wrap">
        <h2>Say hello, report a bug or help out</h2>
        <ul className="ways">
          {WAYS.map(({ href, icon: Icon, title, text }) => (
            <li key={title}>
              <a href={href}>
                <Icon aria-hidden="true" />
                <b>{title}</b>
                <span>{text}</span>
              </a>
            </li>
          ))}
        </ul>
        <div className="maker">
          <Tumble mood="happy" className="maker-m" />
          <div>
            <p>Made by</p>
            <h3>N Siddharth Reddy</h3>
            <p>Mech Click is free and open source. A star on GitHub helps other people find it.</p>
          </div>
          <div className="maker-links">
            <StarLink stars={stars} label="Star on GitHub" className="btn-main" />
            <a className="btn btn-plain" href={LINKS.maker}>My GitHub profile</a>
          </div>
        </div>
        <div className="close">
          <DownloadButton downloads={downloads} />
          <nav aria-label="Footer">
            <Jump to="try">Back to the top</Jump>
            <a href={LINKS.repo}>GitHub</a>
            <a href={LINKS.releases}>Releases</a>
            <a href={LINKS.license}>MIT license</a>
          </nav>
        </div>
        <div className="word" role="group" aria-label="Mech Click, tap a letter to hear it">
          {["Mech", "Click"].map((part) => (
            <span key={part}>
              {[...part].map((c, i) => (
                <button type="button" key={`${c}${i}`} tabIndex={-1} onClick={tap}>
                  {c}
                </button>
              ))}
            </span>
          ))}
        </div>
        <SiteCounts />
        <p className="fine">
          Switch recordings from <a href={LINKS.kbsim}>kbsim</a> by Thomas Lai (MIT). Switch names belong to their makers. © 2026 N Siddharth Reddy.
        </p>
      </div>
    </footer>
  )
}
