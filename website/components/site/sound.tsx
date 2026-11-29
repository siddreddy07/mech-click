"use client"

import * as React from "react"

import { createEngine, DEFAULT_SOUND, warm, type Engine, type SoundSettings } from "@/lib/engine"
import { describe } from "@/lib/keys"
import { SWITCHES, type Switch } from "@/lib/site"

type Sound = {
  current: Switch
  choose: (id: string) => void
  settings: SoundSettings
  change: (patch: Partial<SoundSettings>) => void
  muted: boolean
  setMuted: (value: boolean) => void
  quiet: boolean
  setQuiet: (value: boolean) => void
  pressed: ReadonlySet<string>
  press: (code: string) => void
  release: (code: string) => void
  tap: () => void
  strokes: number
  engine: () => Engine
}

const Context = React.createContext<Sound | null>(null)

export function useSound() {
  const value = React.useContext(Context)
  if (!value) throw new Error("useSound needs SoundProvider")
  return value
}

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const engineRef = React.useRef<Engine | null>(null)
  const engine = React.useCallback(() => (engineRef.current ??= createEngine()), [])
  const [id, setId] = React.useState("holypanda")
  const [settings, setSettings] = React.useState(DEFAULT_SOUND)
  const [muted, setMuted] = React.useState(false)
  const [quiet, setQuiet] = React.useState(false)
  const [pressed, setPressed] = React.useState<ReadonlySet<string>>(new Set<string>())
  const [strokes, setStrokes] = React.useState(0)
  // Latest values for the key listeners.
  const live = React.useRef({ id, silent: false })
  React.useEffect(() => {
    live.current = { id, silent: muted || quiet }
  }, [id, muted, quiet])

  const sound = React.useCallback(
    (code: string, up: boolean) => {
      if (live.current.silent) return
      const audio = engine()
      audio.wake()
      const now = live.current.id
      const { pan, sample, number } = describe(code)
      const asked = performance.now()
      audio.load(now).then(() => {
        // On a slow connection, skip presses that would arrive in a late burst.
        if (performance.now() - asked < 700) audio.play(now, up, sample, pan, number)
      })
    },
    [engine]
  )

  const press = React.useCallback(
    (code: string) => {
      setPressed((old) => new Set(old).add(code))
      setStrokes((n) => n + 1)
      sound(code, false)
    },
    [sound]
  )

  const release = React.useCallback(
    (code: string) => {
      setPressed((old) => {
        const next = new Set(old)
        next.delete(code)
        return next
      })
      sound(code, true)
    },
    [sound]
  )

  const tap = React.useCallback(() => {
    press("KeyG")
    setTimeout(() => release("KeyG"), 110)
  }, [press, release])

  React.useEffect(() => warm(live.current.id), [])

  React.useEffect(() => {
    const held = new Set<string>()
    const down = (e: KeyboardEvent) => {
      // Browser shortcuts, key repeat and Tab navigation stay silent.
      if (e.repeat || e.ctrlKey || e.metaKey || !e.code || e.code === "Tab") return
      // The phone typing box plays its own sounds, so they are not heard twice.
      if (e.target instanceof Element && e.target.closest("[data-typer]")) return
      // Space would scroll the page away from the keyboard being tried.
      if (e.code === "Space" && e.target === document.body && window.scrollY < window.innerHeight / 2) e.preventDefault()
      held.add(e.code)
      press(e.code)
    }
    const up = (e: KeyboardEvent) => {
      if (held.delete(e.code)) release(e.code)
    }
    const blur = () => {
      held.clear()
      setPressed(new Set<string>())
    }
    window.addEventListener("keydown", down)
    window.addEventListener("keyup", up)
    window.addEventListener("blur", blur)
    return () => {
      window.removeEventListener("keydown", down)
      window.removeEventListener("keyup", up)
      window.removeEventListener("blur", blur)
    }
  }, [press, release])

  const choose = React.useCallback(
    (next: string) => {
      setId(next)
      live.current.id = next
      if (live.current.silent) return
      const audio = engine()
      audio.wake()
      audio.load(next).then(() => {
        audio.play(next, false, "GENERIC_R2", 0, 33)
        setTimeout(() => audio.play(next, true, "GENERIC_R2", 0, 33), 110)
      })
    },
    [engine]
  )

  const change = React.useCallback(
    (patch: Partial<SoundSettings>) =>
      setSettings((old) => {
        const next = { ...old, ...patch }
        engine().apply(next)
        return next
      }),
    [engine]
  )

  const current = SWITCHES.find((s) => s.id === id) ?? SWITCHES[0]
  const value = { current, choose, settings, change, muted, setMuted, quiet, setQuiet, pressed, press, release, tap, strokes, engine }
  return <Context.Provider value={value}>{children}</Context.Provider>
}
