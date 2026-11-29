"use client"

import Matter from "matter-js"
import * as React from "react"

import { useSound } from "@/components/site/sound"
import type { SwitchType } from "@/lib/site"

// Each candy colour with the shade of its lower edge.
const COLORS = [
  ["#ffe066", "#e0ba2f"],
  ["#2ec4a6", "#1e9379"],
  ["#fff4f7", "#f0b9cb"],
  ["#ffb8ca", "#e87f9d"],
] as const
const INK = "#4a1630"
const LIMIT = 70
const WORD = "MECHCLICK"

type Letter = { body: Matter.Body; text: string; color: (typeof COLORS)[number]; size: number; w: number; h: number; bumped: boolean; feel: SwitchType }

// How each kind of switch lets a letter fall.
const FEELS: Record<SwitchType, { restitution: number; frictionAir: number; push: number }> = {
  Linear: { restitution: 0.04, frictionAir: 0.022, push: 2 },
  Tactile: { restitution: 0.32, frictionAir: 0.012, push: 3 },
  Clicky: { restitution: 0.72, frictionAir: 0.004, push: 9 },
}

/*
  The field behind the headline. Typing drops letters, Space drops a bar, Backspace takes the
  last one away and Enter throws the pile in the air. Letters exist only on this screen.
*/
export function Letters({ dropRef }: { dropRef: React.RefObject<(key: string, x?: number) => void> }) {
  const { current, tap } = useSound()
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const feelRef = React.useRef(current.type)
  const tapped = React.useRef(0)

  React.useEffect(() => {
    feelRef.current = current.type
  }, [current])

  React.useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-display") || "sans-serif"
    const engine = Matter.Engine.create({ enableSleeping: true })
    engine.gravity.y = 1.15
    const letters: Letter[] = []
    let walls: Matter.Body[] = []
    let width = 0
    let height = 0
    let frame = 0
    let visible = true
    let count = 0
    let calm = 0
    // The part of the field covered by the words.
    let words = { right: 0, bottom: 0 }
    // How many letters fit in the space the words leave free.
    let room = LIMIT

    const font = (size: number) => `700 ${size}px ${family}`
    const base = () => Math.max(52, Math.min(118, width / 10.5))

    // A tile with its letter and a small face. The eyes stay open and look where it is going.
    function tile(item: Letter) {
      const { w, h, body, text } = item
      const [top, edge] = item.color
      const round = Math.min(w, h) * 0.32
      ctx!.fillStyle = edge
      ctx!.beginPath()
      ctx!.roundRect(-w / 2, -h / 2, w, h, round)
      ctx!.fill()
      ctx!.fillStyle = top
      ctx!.beginPath()
      ctx!.roundRect(-w / 2, -h / 2, w, h * 0.9, round)
      ctx!.fill()
      ctx!.strokeStyle = INK
      ctx!.lineWidth = Math.max(2, Math.min(w, h) * 0.035)
      ctx!.beginPath()
      ctx!.roundRect(-w / 2, -h / 2, w, h, round)
      ctx!.stroke()
      ctx!.fillStyle = "#ffffffb3"
      ctx!.beginPath()
      ctx!.ellipse(-w * 0.28, -h * 0.34, w * 0.1, h * 0.05, -0.5, 0, Math.PI * 2)
      ctx!.fill()

      const bar = text === " "
      const unit = bar ? h : w
      const faceY = bar ? -h * 0.06 : h * 0.19
      if (!bar) {
        ctx!.fillStyle = INK
        ctx!.font = font(Math.round(h * 0.52))
        ctx!.fillText(text, 0, -h * 0.02)
      }
      const falling = body.speed > 3
      const lookX = Math.max(-1, Math.min(1, body.velocity.x / 4)) * unit * 0.025
      const lookY = Math.max(-1, Math.min(1, body.velocity.y / 8)) * unit * 0.025
      for (const side of [-1, 1]) {
        ctx!.fillStyle = "#ff6f6f80"
        ctx!.beginPath()
        ctx!.ellipse(side * unit * 0.3, faceY + unit * 0.08, unit * 0.09, unit * 0.055, 0, 0, Math.PI * 2)
        ctx!.fill()
        ctx!.fillStyle = INK
        ctx!.beginPath()
        ctx!.arc(side * unit * 0.16 + lookX, faceY + lookY, unit * 0.058, 0, Math.PI * 2)
        ctx!.fill()
        ctx!.fillStyle = "#fff"
        ctx!.beginPath()
        ctx!.arc(side * unit * 0.16 + lookX + unit * 0.018, faceY + lookY - unit * 0.02, unit * 0.02, 0, Math.PI * 2)
        ctx!.fill()
      }
      ctx!.strokeStyle = INK
      ctx!.fillStyle = INK
      ctx!.lineWidth = Math.max(1.5, unit * 0.032)
      ctx!.lineCap = "round"
      ctx!.beginPath()
      // A round mouth while tumbling, a smile once it has landed.
      if (falling) {
        ctx!.ellipse(0, faceY + unit * 0.1, unit * 0.045, unit * 0.06, 0, 0, Math.PI * 2)
        ctx!.fill()
      } else {
        ctx!.arc(0, faceY + unit * 0.05, unit * 0.065, 0.15 * Math.PI, 0.85 * Math.PI)
        ctx!.stroke()
      }
    }

    function draw() {
      ctx!.clearRect(0, 0, width, height)
      ctx!.textAlign = "center"
      ctx!.textBaseline = "middle"
      for (const item of letters) {
        ctx!.save()
        ctx!.translate(item.body.position.x, item.body.position.y)
        ctx!.rotate(item.body.angle)
        tile(item)
        ctx!.restore()
      }
    }

    function step() {
      frame = 0
      Matter.Engine.update(engine, 1000 / 60)
      for (const item of letters) {
        // A tactile switch has a bump half way down.
        if (item.feel === "Tactile" && !item.bumped && item.body.position.y > height * 0.4) {
          item.bumped = true
          Matter.Body.setVelocity(item.body, { x: item.body.velocity.x, y: -3.5 })
        }
      }
      draw()
      calm = letters.every((l) => l.body.isSleeping) ? calm + 1 : 0
      if (visible && calm < 30) frame = requestAnimationFrame(step)
    }
    const run = () => {
      calm = 0
      if (!still && !frame && visible) frame = requestAnimationFrame(step)
    }

    function remove(item: Letter) {
      Matter.Composite.remove(engine.world, item.body)
      letters.splice(letters.indexOf(item), 1)
      for (const other of letters) Matter.Sleeping.set(other.body, false)
    }

    function add(text: string, x?: number, quietly = false) {
      const size = Math.round(base() * (quietly ? 1.25 : 0.8 + Math.random() * 0.45))
      const bar = text === " "
      const w = bar ? size * 1.7 : size * 0.9
      const h = bar ? size * 0.45 : size * 0.9
      const feel = feelRef.current
      // Typed letters mostly fall beside the words, where there is space.
      const beside = width - words.right > w * 2 && Math.random() < 0.75
      const anywhere = beside ? words.right + Math.random() * (width - words.right) : Math.random() * width
      const at = Math.min(width - w / 2 - 4, Math.max(w / 2 + 4, x ?? anywhere))
      let y = -h
      if (still) {
        // Without motion the letters are set in rows from the bottom.
        const perRow = Math.max(4, Math.floor(width / (base() * 0.9)))
        const i = count % (perRow * 2)
        y = height - h / 2 - 6 - Math.floor(i / perRow) * base() * 0.85
      }
      const body = Matter.Bodies.rectangle(still ? ((count % Math.max(4, Math.floor(width / (base() * 0.9)))) + 0.6) * base() * 0.9 : at, y, w, h, {
        restitution: FEELS[feel].restitution,
        frictionAir: FEELS[feel].frictionAir,
        friction: 0.45,
        angle: still ? 0 : (Math.random() - 0.5) * 0.7,
        chamfer: { radius: Math.min(w, h) * 0.3 },
      })
      Matter.Body.setVelocity(body, { x: (Math.random() - 0.5) * 2, y: FEELS[feel].push })
      const item = { body, text, size, w, h, feel, bumped: false, color: COLORS[count++ % COLORS.length] }
      letters.push(item)
      Matter.Composite.add(engine.world, body)
      while (letters.length > room) remove(letters[0])
      if (still) draw()
      else run()
    }

    dropRef.current = (key, x) => {
      if (key === "Backspace") {
        const last = letters.at(-1)
        if (last) remove(last)
      } else if (key === "Enter") {
        for (const item of letters) {
          Matter.Sleeping.set(item.body, false)
          Matter.Body.setVelocity(item.body, { x: (Math.random() - 0.5) * 14, y: -10 - Math.random() * 12 })
          Matter.Body.setAngularVelocity(item.body, (Math.random() - 0.5) * 0.35)
        }
      } else if (key.length === 1) add(key.toUpperCase(), x)
      else return
      if (still) draw()
      else run()
    }

    function resize() {
      const box = canvas!.getBoundingClientRect()
      const scale = Math.min(2, window.devicePixelRatio || 1)
      width = box.width
      height = box.height
      canvas!.width = Math.round(width * scale)
      canvas!.height = Math.round(height * scale)
      ctx!.setTransform(scale, 0, 0, scale, 0, 0)
      const section = canvas!.parentElement!
      const title = section.querySelector("h1")?.getBoundingClientRect()
      const last = [...section.querySelectorAll(".hero-words > :not(h1), .hero-words .btn")]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.height)
      words = { right: (title?.right ?? 0) - box.left, bottom: Math.max(title?.bottom ?? 0, ...last.map((r) => r.bottom)) - box.top }
      const free = width * Math.max(0, height - words.bottom) + Math.max(0, width - words.right) * Math.min(height, words.bottom)
      room = Math.round(Math.max(16, Math.min(LIMIT, (free * 0.75) / (base() * base()))))
      Matter.Composite.remove(engine.world, walls)
      const edge = { isStatic: true }
      walls = [
        Matter.Bodies.rectangle(width / 2, height + 100, width + 400, 200, edge),
        Matter.Bodies.rectangle(-100, height / 2 - height, 200, height * 4, edge),
        Matter.Bodies.rectangle(width + 100, height / 2 - height, 200, height * 4, edge),
      ]
      Matter.Composite.add(engine.world, walls)
      for (const item of letters) {
        Matter.Sleeping.set(item.body, false)
        if (item.body.position.x > width) Matter.Body.setPosition(item.body, { x: width - item.w, y: item.body.position.y })
      }
      draw()
      run()
    }

    const sizes = new ResizeObserver(resize)
    sizes.observe(canvas)
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) run()
    })
    seen.observe(canvas)

    const key = (e: KeyboardEvent) => {
      if (!visible || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      // The phone typing box reports its own letters.
      if (e.target instanceof Element && e.target.closest("[data-typer], [role=listbox]")) return
      if (e.key === "Enter" && e.target instanceof Element && e.target.closest("button, a")) return
      if (e.key === " " && e.target !== document.body) return
      dropRef.current(e.key)
    }
    window.addEventListener("keydown", key)

    // The one entrance: the name drops in, silently.
    let gone = false
    const timers: number[] = []
    document.fonts.load(font(100)).finally(() => {
      if (gone) return
      resize()
      const letterWidth = width / (WORD.length + 1)
      ;[...WORD].forEach((c, i) =>
        timers.push(window.setTimeout(() => add(c, letterWidth * (i + 1), true), still ? 0 : 350 + i * 110))
      )
    })

    return () => {
      gone = true
      timers.forEach(clearTimeout)
      cancelAnimationFrame(frame)
      sizes.disconnect()
      seen.disconnect()
      window.removeEventListener("keydown", key)
      Matter.Engine.clear(engine)
    }
  }, [dropRef])

  return (
    <canvas
      ref={canvasRef}
      className="field"
      aria-hidden="true"
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect()
        dropRef.current(WORD[tapped.current++ % WORD.length], e.clientX - box.left)
        tap()
      }}
    />
  )
}
