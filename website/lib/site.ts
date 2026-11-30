export const REPO = "siddreddy07/mech-click"

export const LINKS = {
  repo: `https://github.com/${REPO}`,
  releases: `https://github.com/${REPO}/releases`,
  latest: `https://github.com/${REPO}/releases/latest`,
  issues: `https://github.com/${REPO}/issues`,
  newIssue: `https://github.com/${REPO}/issues/new`,
  license: `https://github.com/${REPO}/blob/main/LICENSE`,
  maker: `https://github.com/${REPO.split("/")[0]}`,
  coffee: "https://buymeacoffee.com/siddharthreddy",
  kbsim: "https://github.com/tplai/kbsim",
}

export type SwitchType = "Linear" | "Tactile" | "Clicky"
export type Switch = { id: string; name: string; type: SwitchType; color: string }

// The same 13 switches, in the same colours, as the app (src/settings.js).
export const SWITCHES: Switch[] = [
  { id: "cream", name: "NK Cream", type: "Linear", color: "#f1dfb8" },
  { id: "blackink", name: "Black Ink", type: "Linear", color: "#2b2b33" },
  { id: "redink", name: "Red Ink", type: "Linear", color: "#d9434e" },
  { id: "turquoise", name: "Tealios", type: "Linear", color: "#35c4bd" },
  { id: "alpaca", name: "Alpaca", type: "Linear", color: "#f5a9bd" },
  { id: "mxblack", name: "MX Black", type: "Linear", color: "#17171a" },
  { id: "holypanda", name: "Holy Panda", type: "Tactile", color: "#f08a3c" },
  { id: "topre", name: "Topre", type: "Tactile", color: "#9a9aa5" },
  { id: "mxbrown", name: "MX Brown", type: "Tactile", color: "#8a5a3b" },
  { id: "mxblue", name: "MX Blue", type: "Clicky", color: "#3478e5" },
  { id: "boxnavy", name: "Box Navy", type: "Clicky", color: "#1f3a78" },
  { id: "buckling", name: "Buckling Spring", type: "Clicky", color: "#b9bec7" },
  { id: "bluealps", name: "Blue Alps", type: "Clicky", color: "#6fb6e8" },
]

export const FEEL: Record<SwitchType, string> = {
  Linear: "Smooth all the way down, with a soft, deep knock. Letters glide and settle.",
  Tactile: "A small bump on the way down, and a rounder thock. Letters catch, then drop.",
  Clicky: "A sharp click you can hear across the room. Letters bounce.",
}
