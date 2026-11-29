export type Mood = "wow" | "happy" | "sleep"

const INK = "#4a1630"

// The M from the icon. It is decoration, so screen readers skip it.
export function Tumble({ mood = "wow", className }: { mood?: Mood; className?: string }) {
  return (
    <svg className={className} viewBox="180 190 664 570" aria-hidden="true" focusable="false">
      <path
        d="M196 720V292c0-92 108-130 170-62l146 160 146-160c62-68 170-30 170 62v428c0 18-14 32-32 32H228c-18 0-32-14-32-32z"
        fill="#ffe066"
        stroke={INK}
        strokeWidth="16"
        strokeLinejoin="round"
      />
      <path d="M262 300c4-30 26-42 48-30" stroke="#fff7c9" strokeWidth="36" strokeLinecap="round" fill="none" />
      <g transform="translate(512 572) scale(1.12)">
        <ellipse cx="-165" cy="55" rx="50" ry="30" fill="#ff6f6f" opacity=".5" />
        <ellipse cx="165" cy="55" rx="50" ry="30" fill="#ff6f6f" opacity=".5" />
        {mood === "sleep" ? (
          <path d="M-128 0q40 34 80 0M48 0q40 34 80 0" stroke={INK} strokeWidth="18" strokeLinecap="round" fill="none" />
        ) : (
          <g className="eyes">
            <ellipse cx="-88" cy="0" rx="34" ry="42" fill={INK} />
            <ellipse cx="88" cy="0" rx="34" ry="42" fill={INK} />
            <circle cx="-76" cy="-15" r="13" fill="#fff" />
            <circle cx="100" cy="-15" r="13" fill="#fff" />
          </g>
        )}
        {mood === "wow" && <ellipse cx="0" cy="72" rx="28" ry="36" fill={INK} />}
        {mood === "happy" && <path d="M-46 48q46 68 92 0z" fill={INK} stroke={INK} strokeWidth="14" strokeLinejoin="round" />}
        {mood === "sleep" && <ellipse cx="0" cy="70" rx="18" ry="14" fill={INK} />}
      </g>
    </svg>
  )
}
