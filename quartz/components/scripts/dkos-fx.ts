// Effects level (full / lite) and optional UI sounds, shared by DK-OS, the console
// and the classic pages. Lite mode drops blur, scanlines and continuous animation
// so slow laptops and phones stay smooth. Sounds are synthesised, off by default.

export type FxMode = "full" | "lite"
export type Sfx = "open" | "close" | "click" | "notify" | "error" | "boot" | "toggle" | "ban" | "success" | "key"

const FX_KEY = "dk-fx"
const SFX_KEY = "dk-sfx"

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {}
}

const reduced =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

function autoMode(): FxMode {
  const conn = (navigator as any).connection
  return reduced || conn?.saveData ? "lite" : "full"
}

const stored = read(FX_KEY)
let mode: FxMode = stored === "lite" || stored === "full" ? stored : autoMode()
const listeners = new Set<(m: FxMode) => void>()

export function fxMode(): FxMode {
  return mode
}

export function isLite(): boolean {
  return mode === "lite"
}

export function fxChosenByUser(): boolean {
  const v = read(FX_KEY)
  return v === "lite" || v === "full"
}

export function applyFxAttr() {
  document.documentElement.dataset.fx = mode
}

export function setFx(next: FxMode, remember = true) {
  mode = next
  if (remember) write(FX_KEY, next)
  applyFxAttr()
  listeners.forEach((fn) => fn(next))
}

export function onFx(fn: (m: FxMode) => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

// Frames per second over `ms`, from the median frame time so one slow frame (a font
// loading, a note being parsed) does not count as a slow device. Resolves -1 if the tab
// was hidden meanwhile, because a paused tab would look like a slow device.
export function probeFps(ms = 2000): Promise<number> {
  return new Promise((resolve) => {
    const gaps: number[] = []
    let hidden = document.hidden
    let prev = 0
    const t0 = performance.now()
    const onVis = () => {
      if (document.hidden) hidden = true
    }
    document.addEventListener("visibilitychange", onVis)
    const step = (t: number) => {
      if (prev) gaps.push(t - prev)
      prev = t
      if (hidden) {
        document.removeEventListener("visibilitychange", onVis)
        resolve(-1)
      } else if (t - t0 < ms) requestAnimationFrame(step)
      else {
        document.removeEventListener("visibilitychange", onVis)
        gaps.sort((a, b) => a - b)
        const median = gaps[Math.floor(gaps.length / 2)] || 16.7
        resolve(1000 / median)
      }
    }
    requestAnimationFrame(step)
  })
}

// ---------------------------------------------------------------- accent colour and signals

export const ACCENTS = [
  { id: "mint", name: "Mint", rgb: "46,242,160" },
  { id: "cyan", name: "Cyan", rgb: "76,201,255" },
  { id: "violet", name: "Violet", rgb: "167,139,255" },
  { id: "pink", name: "Pink", rgb: "255,110,199" },
  { id: "amber", name: "Amber", rgb: "255,190,84" },
  { id: "lime", name: "Lime", rgb: "190,242,100" },
]
const ACCENT_KEY = "dk-accent"

export function accent(): { id: string; name: string; rgb: string } {
  const v = read(ACCENT_KEY)
  return ACCENTS.find((a) => a.id === v) ?? ACCENTS[0]
}

export function saveAccent(id: string) {
  write(ACCENT_KEY, id)
}

// The stylesheets are written with the mint accent spelled out. This swaps every mint for
// the --acc variable, so one custom property recolours the whole desktop.
export function themed(css: string): string {
  return css.replace(/46,\s?242,\s?160/g, "var(--acc)").replace(/#2ef2a0/gi, "rgb(var(--acc))")
}

// Apps announce moments worth an achievement (a solved puzzle, a fixed outage) with this.
export function signal(id: string) {
  document.dispatchEvent(new CustomEvent("dkos:ach", { detail: id }))
}

// ---------------------------------------------------------------- sounds

let audio: AudioContext | null = null
let sfxOn = read(SFX_KEY) === "1"

export function sfxEnabled(): boolean {
  return sfxOn
}

export function setSfx(on: boolean) {
  sfxOn = on
  write(SFX_KEY, on ? "1" : "0")
  if (on) play("toggle")
}

export function play(kind: Sfx) {
  if (!sfxOn) return
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext
    if (!Ctx) return
    audio = audio ?? new Ctx()
    const ac = audio
    if (ac.state === "suspended") ac.resume()
    const t = ac.currentTime
    const tone = (freq: number, start: number, dur: number, type: OscillatorType, gain: number, to?: number) => {
      const o = ac.createOscillator()
      const g = ac.createGain()
      o.type = type
      o.frequency.setValueAtTime(freq, t + start)
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + start + dur)
      g.gain.setValueAtTime(0.0001, t + start)
      g.gain.exponentialRampToValueAtTime(gain, t + start + 0.012)
      g.gain.exponentialRampToValueAtTime(0.0001, t + start + dur)
      o.connect(g)
      g.connect(ac.destination)
      o.start(t + start)
      o.stop(t + start + dur + 0.03)
    }
    switch (kind) {
      case "open":
        tone(520, 0, 0.09, "sine", 0.04, 780)
        break
      case "close":
        tone(620, 0, 0.08, "sine", 0.035, 400)
        break
      case "click":
        tone(1400, 0, 0.025, "square", 0.012)
        break
      case "key":
        tone(1900 + Math.random() * 400, 0, 0.018, "square", 0.006)
        break
      case "notify":
        tone(880, 0, 0.12, "sine", 0.04)
        tone(1320, 0.09, 0.16, "sine", 0.032)
        break
      case "error":
        tone(190, 0, 0.18, "sawtooth", 0.028, 120)
        break
      case "ban":
        tone(320, 0, 0.09, "square", 0.022)
        tone(230, 0.09, 0.14, "square", 0.022)
        break
      case "success":
        ;[523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.07, 0.2, "sine", 0.032))
        break
      case "boot":
        ;[392, 523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.09, 0.55 - i * 0.05, "triangle", 0.03))
        break
      case "toggle":
        tone(700, 0, 0.06, "sine", 0.04, 1000)
        break
    }
  } catch {}
}
