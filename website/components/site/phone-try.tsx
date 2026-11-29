"use client"

import * as React from "react"

import { useSound } from "@/components/site/sound"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SWITCHES, type SwitchType } from "@/lib/site"

// On phones and tablets: pick a sound, then type with the device's own keyboard.
export function PhoneTry({ onKey }: { onKey: (key: string) => void }) {
  const { current, choose, press, release, engine } = useSound()
  const [text, setText] = React.useState("")

  // Browsers allow sound only after a touch, so get ready as soon as the box is touched.
  const ready = () => {
    const audio = engine()
    audio.wake()
    audio.load(current.id)
  }

  return (
    <div className="phone-try">
      <div className="field-name">
        <span id="sound-label">Sound</span>
        <Select
          value={current.id}
          items={SWITCHES.map((s) => ({ value: s.id, label: s.name }))}
          onValueChange={(id) => id && choose(id as string)}
        >
          <SelectTrigger className="picker" aria-labelledby="sound-label">
            <i className="dot" style={{ "--switch": current.color } as React.CSSProperties} />
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="menu" alignItemWithTrigger={false} sideOffset={10}>
            {(["Linear", "Tactile", "Clicky"] as SwitchType[]).map((type) => (
              <SelectGroup key={type}>
                <SelectLabel>{type}</SelectLabel>
                {SWITCHES.filter((s) => s.type === type).map((s) => (
                  <SelectItem value={s.id} key={s.id}>
                    <i className="dot" style={{ "--switch": s.color } as React.CSSProperties} />
                    {s.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </div>
      <label>
        Type with your keyboard
        {/* Sounds follow the text, because phone keyboards often report no key. */}
        <textarea
          data-typer
          rows={2}
          value={text}
          placeholder="Tap here and write anything"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onFocus={ready}
          onTouchEnd={ready}
          onKeyDown={() => engine().wake()}
          onChange={(e) => {
            const next = e.target.value
            setText(next)
            let key = "Backspace"
            if (next.length >= text.length) key = (e.nativeEvent as InputEvent).data?.slice(-1) ?? next.slice(-1)
            if (key === "\n") key = "Enter"
            const codes: Record<string, string> = { " ": "Space", Enter: "Enter", Backspace: "Backspace" }
            const code = codes[key] ?? (/^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : "KeyG")
            press(code)
            setTimeout(() => release(code), 80)
            onKey(key)
          }}
        />
      </label>
      <p>No sound on an iPhone? Turn silent mode off. Nothing you type leaves this page.</p>
    </div>
  )
}
