export type Key = { code: string; label: string; w?: number }

const k = (code: string, label: string, w = 1): Key => ({ code, label, w })
const letters = (text: string) => [...text].map((c) => k(`Key${c}`, c))

// A compact board, 15 units wide.
export const ROWS: Key[][] = [
  [k("Escape", "esc"), ...[..."1234567890"].map((n) => k(`Digit${n}`, n)), k("Minus", "-"), k("Equal", "="), k("Backspace", "delete", 2)],
  [k("Tab", "tab", 1.5), ...letters("QWERTYUIOP"), k("BracketLeft", "["), k("BracketRight", "]"), k("Backslash", "\\", 1.5)],
  [k("CapsLock", "caps", 1.75), ...letters("ASDFGHJKL"), k("Semicolon", ";"), k("Quote", "'"), k("Enter", "enter", 2.25)],
  [k("ShiftLeft", "shift", 2.25), ...letters("ZXCVBNM"), k("Comma", ","), k("Period", "."), k("Slash", "/"), k("ShiftRight", "shift", 2.75)],
  [k("ControlLeft", "ctrl", 1.5), k("MetaLeft", "cmd", 1.25), k("AltLeft", "alt", 1.25), k("Space", "", 7), k("ArrowLeft", "←"), k("ArrowUp", "↑"), k("ArrowDown", "↓"), k("ArrowRight", "→")],
]

// Bigger keys for phones.
export const PHONE_ROWS: Key[][] = [
  letters("QWERTYUIOP"),
  letters("ASDFGHJKL"),
  [...letters("ZXCVBNM"), k("Backspace", "⌫", 2)],
  [k("Space", "space", 6), k("Enter", "enter", 3)],
]

const SPECIAL: Record<string, string> = { Space: "SPACE", Enter: "ENTER", Backspace: "BACKSPACE" }

// Where a key sits (-1 left to 1 right) and which recording it uses.
export function describe(code: string) {
  for (let r = 0; r < ROWS.length; r++) {
    const row = ROWS[r]
    const i = row.findIndex((key) => key.code === code)
    if (i === -1) continue
    const before = row.slice(0, i).reduce((sum, key) => sum + (key.w ?? 1), 0)
    const pan = ((before + (row[i].w ?? 1) / 2) / 15) * 2 - 1
    return { pan, sample: SPECIAL[code] ?? `GENERIC_R${r}`, number: r * 20 + i }
  }
  return { pan: 0.85, sample: "GENERIC_R2", number: code.length }
}
