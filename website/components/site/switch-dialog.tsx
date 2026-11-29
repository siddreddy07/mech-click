"use client"

import { Check, ChevronDown, X } from "lucide-react"
import * as React from "react"

import { useSound } from "@/components/site/sound"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { SWITCHES, type SwitchType } from "@/lib/site"

const HINTS: Record<SwitchType, string> = {
  Linear: "Smooth, soft and deep",
  Tactile: "A bump, then a thock",
  Clicky: "Sharp and loud",
}

// Phones and tablets pick a switch from a dialog, grouped by feel.
export function SwitchDialog() {
  const { current, choose } = useSound()
  const [open, setOpen] = React.useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="switch-open">
        <i className="dot" style={{ "--switch": current.color } as React.CSSProperties} />
        <span>
          <b>{current.name}</b>
          Change switch
        </span>
        <ChevronDown aria-hidden="true" />
      </DialogTrigger>
      <DialogContent className="switch-sheet" showCloseButton={false}>
        <div className="sheet-head">
          <div>
            <DialogTitle>Choose a switch</DialogTitle>
            <DialogDescription>Tap one to hear it.</DialogDescription>
          </div>
          <DialogClose className="sheet-close" aria-label="Close">
            <X aria-hidden="true" />
          </DialogClose>
        </div>
        <div className="sheet-body">
          {(Object.keys(HINTS) as SwitchType[]).map((type) => (
            <section key={type} aria-label={`${type} switches`}>
              <h3>
                {type} <small>{HINTS[type]}</small>
              </h3>
              <div>
                {SWITCHES.filter((s) => s.type === type).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={s.id === current.id}
                    style={{ "--switch": s.color } as React.CSSProperties}
                    onClick={() => {
                      choose(s.id)
                      setOpen(false)
                    }}
                  >
                    <i className="dot" />
                    {s.name}
                    {s.id === current.id && <Check aria-hidden="true" />}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
