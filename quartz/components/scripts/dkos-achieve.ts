// DK-OS achievements: small badges for exploring the desktop. They reward curiosity (open
// the CV, solve a puzzle, throw the robot) and say nothing about Donat himself. Progress is
// kept in this browser only.

export interface Ach {
  id: string
  title: string
  desc: string
  icon: string
  secret?: boolean
}

export const ACHS: Ach[] = [
  { id: "boot", title: "First boot", desc: "Start DK-OS.", icon: "about" },
  { id: "cv", title: "Straight to the point", desc: "Open the Quick CV.", icon: "cv" },
  { id: "tour", title: "Guided", desc: "Let DK-01 finish the tour.", icon: "story" },
  { id: "story", title: "Storyteller", desc: "Reach the end of the DK-01 story.", icon: "story" },
  { id: "player", title: "Player one", desc: "Finish a story mini-game yourself.", icon: "patch" },
  { id: "oncall", title: "On-call hero", desc: "Resolve an incident in On-Call.", icon: "oncall" },
  { id: "lab", title: "Blue team", desc: "Play a full round in the Hardening Lab.", icon: "lab" },
  { id: "lab-max", title: "Fully hardened", desc: "Score the maximum in the Hardening Lab.", icon: "soc" },
  { id: "patch", title: "Cable guy", desc: "Solve a Patch Panel board.", icon: "patch" },
  { id: "shell", title: "Terminal native", desc: "Run five commands in the terminal.", icon: "terminal" },
  { id: "search", title: "Spotlight", desc: "Search with Ctrl K.", icon: "search" },
  { id: "tidy", title: "Tidy desk", desc: "Tile or snap a window.", icon: "projects" },
  { id: "globe", title: "Globetrotter", desc: "Spin the globe on the desktop.", icon: "orbit" },
  { id: "decor", title: "Interior designer", desc: "Change the accent colour or the wallpaper.", icon: "sliders" },
  { id: "explorer", title: "Explorer", desc: "Open eight different apps.", icon: "files" },
  { id: "toss", title: "Robot rodeo", desc: "Throw DK-01. It does not mind.", icon: "story" },
  { id: "zerog", title: "Zero-G", desc: "Switch gravity off.", icon: "orbit" },
  { id: "konami", title: "Old school", desc: "Some codes never die.", icon: "keys", secret: true },
  { id: "all", title: "Completionist", desc: "Unlock every other badge.", icon: "star" },
]

const KEY = "dk-ach"

export function achUnlocked(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]")
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []
  } catch {
    return []
  }
}

// returns the badge when it was newly unlocked, or null when it was already held
export function achUnlock(id: string): Ach | null {
  const a = ACHS.find((x) => x.id === id)
  if (!a) return null
  const have = achUnlocked()
  if (have.includes(id)) return null
  have.push(id)
  try {
    localStorage.setItem(KEY, JSON.stringify(have))
  } catch {}
  return a
}

export function achReset() {
  try {
    localStorage.removeItem(KEY)
  } catch {}
}
