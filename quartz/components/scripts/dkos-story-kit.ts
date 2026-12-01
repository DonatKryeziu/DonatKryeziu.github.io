// DK-OS Story Mode kit: math helpers, seeded random numbers, glow sprites, particles,
// floating labels, a small synthesiser for the soundtrack and sound effects, and DK-01,
// the robot the story follows. Scenes draw in logical units: the stage is scaled so it is
// at least 540 units tall and 420 wide, whatever the size of the window.

export const TAU = Math.PI * 2
export const MINT = "#2ef2a0"
export const CYAN = "#4cc9ff"
export const VIOLET = "#9b7bff"
export const PINK = "#ff5fd2"
export const AMBER = "#ffb547"
export const RED = "#ff5f57"
export const MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Consolas, monospace'
export const SANS = '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif'

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
export const easeOut = (t: number) => 1 - (1 - t) ** 3
export const easeIn = (t: number) => t * t * t
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
export const easeBack = (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2
export function angDiff(a: number, b: number): number {
  let d = (a - b) % TAU
  if (d > Math.PI) d -= TAU
  if (d < -Math.PI) d += TAU
  return d
}
// the value of the last key at or before t
export function at<T>(t: number, keys: [number, T][]): T {
  let v = keys[0][1]
  for (const [k, x] of keys) if (t >= k) v = x
  return v
}

export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

export function mix(h1: string, h2: string, t: number): string {
  const a = parseInt(h1.slice(1), 16)
  const b = parseInt(h2.slice(1), 16)
  const ch = (s: number) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, clamp(t)))
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`
}

export const shade = (hex: string, k: number) => mix(hex, "#000000", k)

// colours of the seven Fall 2025 class badges, also worn as patches on DK-01's strap
export const PATCH_COLORS = [MINT, CYAN, "#7fe0ff", AMBER, PINK, VIOLET, "#ffffff"]

// ---------------------------------------------------------------- stage

export interface Stage {
  c: CanvasRenderingContext2D
  vw: number
  vh: number
  px: number
  t: number
  lite: boolean
  reduce: boolean
  phone: boolean
}

export const groundY = (st: Stage) => Math.round(st.vh * 0.8)

// ---------------------------------------------------------------- drawing helpers

const glowCache = new Map<string, HTMLCanvasElement>()

function glowSprite(color: string): HTMLCanvasElement {
  let g = glowCache.get(color)
  if (!g) {
    g = document.createElement("canvas")
    g.width = g.height = 96
    const x = g.getContext("2d")!
    const r = x.createRadialGradient(48, 48, 0, 48, 48, 48)
    r.addColorStop(0, rgba(color, 1))
    r.addColorStop(0.18, rgba(color, 0.55))
    r.addColorStop(0.5, rgba(color, 0.15))
    r.addColorStop(1, rgba(color, 0))
    x.fillStyle = r
    x.fillRect(0, 0, 96, 96)
    glowCache.set(color, g)
  }
  return g
}

export function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a = 1) {
  if (a <= 0.004 || r <= 0.5) return
  const op = c.globalCompositeOperation
  const ga = c.globalAlpha
  c.globalCompositeOperation = "lighter"
  c.globalAlpha = ga * Math.min(1, a)
  c.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2)
  c.globalAlpha = ga
  c.globalCompositeOperation = op
}

export function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const q = Math.max(0, Math.min(r, w / 2, h / 2))
  c.beginPath()
  c.moveTo(x + q, y)
  c.arcTo(x + w, y, x + w, y + h, q)
  c.arcTo(x + w, y + h, x, y + h, q)
  c.arcTo(x, y + h, x, y, q)
  c.arcTo(x, y, x + w, y, q)
  c.closePath()
}

export interface TxtOpts {
  font?: string
  weight?: number
  align?: CanvasTextAlign
  base?: CanvasTextBaseline
  spacing?: number
}

export function txt(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, o: TxtOpts = {}) {
  c.font = `${o.weight ?? 600} ${size}px ${o.font ?? SANS}`
  c.fillStyle = color
  c.textBaseline = o.base ?? "middle"
  if (!o.spacing) {
    c.textAlign = o.align ?? "center"
    c.fillText(s, x, y)
    return
  }
  const chars = [...s]
  const widths = chars.map((ch) => c.measureText(ch).width)
  const total = widths.reduce((a, b) => a + b, 0) + o.spacing * (chars.length - 1)
  let cx = o.align === "left" ? x : o.align === "right" ? x - total : x - total / 2
  c.textAlign = "left"
  chars.forEach((ch, i) => {
    c.fillText(ch, cx, y)
    cx += widths[i] + o.spacing!
  })
}

export function wrap(c: CanvasRenderingContext2D, s: string, maxW: number): string[] {
  const out: string[] = []
  let line = ""
  for (const word of s.split(" ")) {
    const next = line ? line + " " + word : word
    if (line && c.measureText(next).width > maxW) {
      out.push(line)
      line = word
    } else line = next
  }
  if (line) out.push(line)
  return out
}

// ---------------------------------------------------------------- particles

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  size: number
  color: string
  g: number
  drag: number
  kind: number
}

export interface BurstOpts {
  speed?: number
  g?: number
  size?: number
  life?: number
  angle?: number
  spread?: number
  kind?: number
  drag?: number
}

export class Particles {
  list: Particle[] = []
  cap: number
  constructor(cap: number) {
    this.cap = cap
  }
  burst(x: number, y: number, n: number, color: string, o: BurstOpts = {}) {
    for (let i = 0; i < n && this.list.length < this.cap; i++) {
      const a = (o.angle ?? 0) + (Math.random() - 0.5) * (o.spread ?? TAU)
      const v = (o.speed ?? 160) * (0.3 + Math.random() * 0.7)
      const life = (o.life ?? 0.8) * (0.6 + Math.random() * 0.6)
      this.list.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life,
        max: life,
        size: (o.size ?? 3) * (0.6 + Math.random() * 0.7),
        color,
        g: o.g ?? 0,
        drag: o.drag ?? 1.6,
        kind: o.kind ?? 0,
      })
    }
  }
  update(dt: number) {
    const keep: Particle[] = []
    for (const p of this.list) {
      p.life -= dt
      if (p.life <= 0) continue
      const k = Math.exp(-p.drag * dt)
      p.vx *= k
      p.vy = p.vy * k + p.g * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      keep.push(p)
    }
    this.list = keep
  }
  draw(c: CanvasRenderingContext2D, lite: boolean) {
    if (!this.list.length) return
    c.save()
    c.globalCompositeOperation = "lighter"
    for (const p of this.list) {
      const a = clamp(p.life / p.max)
      if (p.kind === 1) {
        c.strokeStyle = rgba(p.color, a)
        c.lineWidth = p.size * 0.6
        c.lineCap = "round"
        c.beginPath()
        c.moveTo(p.x, p.y)
        c.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04)
        c.stroke()
      } else {
        if (!lite) glow(c, p.x, p.y, p.size * 3.2, p.color, a * 0.55)
        c.fillStyle = rgba(p.color, a)
        c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size)
      }
    }
    c.restore()
  }
  clear() {
    this.list = []
  }
}

export interface Floater {
  x: number
  y: number
  text: string
  sub: string
  color: string
  size: number
  life: number
  max: number
}

export class Floaters {
  list: Floater[] = []
  add(x: number, y: number, text: string, color: string, size = 16, life = 1.2, sub = "") {
    this.list.push({ x, y, text, sub, color, size, life, max: life })
    if (this.list.length > 14) this.list.shift()
  }
  update(dt: number) {
    for (const f of this.list) {
      f.life -= dt
      f.y -= dt * (22 + f.size)
    }
    this.list = this.list.filter((f) => f.life > 0)
  }
  draw(c: CanvasRenderingContext2D) {
    for (const f of this.list) {
      const age = f.max - f.life
      const a = clamp(f.life / (f.max * 0.4))
      const pop = age < 0.14 ? easeBack(age / 0.14) : 1
      c.save()
      c.globalAlpha = a
      c.translate(f.x, f.y)
      c.scale(pop, pop)
      c.font = `800 ${f.size}px ${MONO}`
      c.textAlign = "center"
      c.textBaseline = "middle"
      c.lineJoin = "round"
      c.lineWidth = Math.max(3, f.size * 0.22)
      c.strokeStyle = "rgba(0,0,0,0.7)"
      c.strokeText(f.text, 0, 0)
      c.fillStyle = f.color
      c.fillText(f.text, 0, 0)
      if (f.sub) {
        c.font = `600 ${Math.round(f.size * 0.62)}px ${SANS}`
        c.lineWidth = 3
        c.strokeText(f.sub, 0, f.size * 0.95)
        c.fillStyle = "#e9f1fb"
        c.fillText(f.sub, 0, f.size * 0.95)
      }
      c.restore()
    }
  }
  clear() {
    this.list = []
  }
}

// ---------------------------------------------------------------- sound

interface Tune {
  bpm: number
  chords: number[][]
  arp: number[]
  rate: 1 | 2
  wave: OscillatorType
  arpGain: number
  padGain: number
  cutoff: number
  bass: 0 | 1 | 2
  kick: 0 | 1 | 2
  hat: 0 | 1 | 2
}

const AM_F_C_G = [
  [57, 60, 64],
  [53, 57, 60],
  [48, 52, 55],
  [55, 59, 62],
]
const C_G_AM_F = [
  [48, 52, 55],
  [55, 59, 62],
  [57, 60, 64],
  [53, 57, 60],
]
const D_A_BM_G = [
  [50, 54, 57],
  [57, 61, 64],
  [59, 62, 66],
  [55, 59, 62],
]
const EM_C_G_D = [
  [52, 55, 59],
  [48, 52, 55],
  [55, 59, 62],
  [50, 54, 57],
]
const DM_BB_C_A = [
  [50, 53, 57],
  [46, 50, 53],
  [48, 52, 55],
  [45, 49, 52],
]
const FM_DB_AB_EB = [
  [53, 56, 60],
  [49, 53, 56],
  [56, 60, 63],
  [51, 55, 58],
]
const C_AM_F_G = [
  [60, 64, 67],
  [57, 60, 64],
  [53, 57, 60],
  [55, 59, 62],
]
const F_G_EM_AM = [
  [53, 57, 60],
  [55, 59, 62],
  [52, 55, 59],
  [57, 60, 64],
]
const UP8 = [0, 2, 1, 2, 3, 2, 1, 2]
const RUN16 = [0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 4, 5, 4, 2, 1, 2]
const SPARSE = [0, -1, 2, -1, 4, -1, 2, -1]

const TUNES: Record<string, Tune> = {
  title: { bpm: 68, chords: AM_F_C_G, arp: SPARSE, rate: 2, wave: "sine", arpGain: 0.02, padGain: 0.05, cutoff: 900, bass: 0, kick: 0, hat: 0 },
  dawn: { bpm: 84, chords: AM_F_C_G, arp: UP8, rate: 2, wave: "triangle", arpGain: 0.032, padGain: 0.045, cutoff: 1100, bass: 1, kick: 0, hat: 0 },
  play: { bpm: 116, chords: C_G_AM_F, arp: RUN16, rate: 1, wave: "square", arpGain: 0.016, padGain: 0.03, cutoff: 1500, bass: 2, kick: 2, hat: 2 },
  campus: { bpm: 100, chords: D_A_BM_G, arp: UP8, rate: 2, wave: "triangle", arpGain: 0.03, padGain: 0.045, cutoff: 1300, bass: 1, kick: 1, hat: 1 },
  run: { bpm: 124, chords: D_A_BM_G, arp: RUN16, rate: 1, wave: "square", arpGain: 0.015, padGain: 0.03, cutoff: 1600, bass: 2, kick: 2, hat: 2 },
  night: { bpm: 78, chords: EM_C_G_D, arp: SPARSE, rate: 2, wave: "triangle", arpGain: 0.03, padGain: 0.05, cutoff: 950, bass: 1, kick: 0, hat: 0 },
  stack: { bpm: 108, chords: EM_C_G_D, arp: RUN16, rate: 1, wave: "triangle", arpGain: 0.022, padGain: 0.035, cutoff: 1300, bass: 2, kick: 1, hat: 1 },
  arena: { bpm: 96, chords: DM_BB_C_A, arp: UP8, rate: 2, wave: "square", arpGain: 0.014, padGain: 0.045, cutoff: 800, bass: 1, kick: 1, hat: 1 },
  battle: { bpm: 132, chords: DM_BB_C_A, arp: RUN16, rate: 1, wave: "square", arpGain: 0.014, padGain: 0.03, cutoff: 1200, bass: 2, kick: 2, hat: 2 },
  lab: { bpm: 104, chords: FM_DB_AB_EB, arp: RUN16, rate: 1, wave: "triangle", arpGain: 0.02, padGain: 0.04, cutoff: 1100, bass: 1, kick: 1, hat: 2 },
  route: { bpm: 118, chords: FM_DB_AB_EB, arp: RUN16, rate: 1, wave: "square", arpGain: 0.014, padGain: 0.03, cutoff: 1400, bass: 2, kick: 2, hat: 2 },
  sky: { bpm: 92, chords: C_AM_F_G, arp: UP8, rate: 2, wave: "triangle", arpGain: 0.03, padGain: 0.05, cutoff: 1600, bass: 1, kick: 1, hat: 1 },
  climb: { bpm: 120, chords: C_AM_F_G, arp: RUN16, rate: 1, wave: "triangle", arpGain: 0.022, padGain: 0.035, cutoff: 1800, bass: 2, kick: 2, hat: 2 },
  end: { bpm: 72, chords: F_G_EM_AM, arp: UP8, rate: 2, wave: "sine", arpGain: 0.03, padGain: 0.055, cutoff: 1300, bass: 1, kick: 0, hat: 0 },
}

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

export class Sound {
  on = false
  private ac: AudioContext | null = null
  private master: GainNode | null = null
  private music: GainNode | null = null
  private fx: GainNode | null = null
  private send: GainNode | null = null
  private noiseBuf: AudioBuffer | null = null
  private tune: Tune | null = null
  private want = ""
  private playing = ""
  private step = 0
  private nextT = 0
  private timer = 0
  private held = false

  setOn(on: boolean) {
    this.on = on
    if (on) {
      if (!this.init()) return
      if (!this.held) void this.ac!.resume()
      this.ramp(0.9, 0.5)
    } else if (this.ac) this.ramp(0, 0.25)
  }

  // pause the whole soundtrack (window minimised, tab hidden, story paused)
  hold(h: boolean) {
    this.held = h
    if (!this.ac) return
    if (h) void this.ac.suspend()
    else if (this.on) void this.ac.resume()
  }

  setTune(name: string) {
    this.want = name
    if (!this.tune) this.swap()
  }

  private swap() {
    this.playing = this.want
    this.tune = TUNES[this.want] ?? null
    this.step = 0
  }

  private ramp(v: number, s: number) {
    const ac = this.ac
    if (!ac || !this.master) return
    const g = this.master.gain
    g.cancelScheduledValues(ac.currentTime)
    g.setValueAtTime(g.value, ac.currentTime)
    g.linearRampToValueAtTime(v, ac.currentTime + s)
  }

  private init(): boolean {
    if (this.ac) return true
    const Ctx: typeof AudioContext | undefined = window.AudioContext || (window as any).webkitAudioContext
    if (!Ctx) return false
    try {
      const ac = new Ctx()
      this.ac = ac
      const master = ac.createGain()
      master.gain.value = 0
      master.connect(ac.destination)
      const music = ac.createGain()
      music.gain.value = 0.6
      music.connect(master)
      const fx = ac.createGain()
      fx.gain.value = 0.85
      fx.connect(master)
      const verb = ac.createConvolver()
      const len = Math.floor(ac.sampleRate * 2.2)
      const ir = ac.createBuffer(2, len, ac.sampleRate)
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch)
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2)
      }
      verb.buffer = ir
      const wet = ac.createGain()
      wet.gain.value = 0.3
      verb.connect(wet)
      wet.connect(master)
      const send = ac.createGain()
      send.gain.value = 1
      send.connect(verb)
      const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
      const nd = nb.getChannelData(0)
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
      Object.assign(this, { master, music, fx, send, noiseBuf: nb })
      this.timer = window.setInterval(() => this.pump(), 40)
      return true
    } catch {
      this.ac = null
      return false
    }
  }

  private pump() {
    const ac = this.ac
    if (!ac || !this.on || this.held || ac.state !== "running") return
    if (this.nextT < ac.currentTime) this.nextT = ac.currentTime + 0.05
    while (this.nextT < ac.currentTime + 0.16) {
      if (this.step % 16 === 0 && this.want !== this.playing) this.swap()
      const m = this.tune
      const spb = m ? 60 / m.bpm / 4 : 0.125
      if (m) this.playStep(m, this.step, this.nextT, spb)
      this.nextT += spb
      this.step++
    }
  }

  private playStep(m: Tune, step: number, t: number, spb: number) {
    const s = step % 16
    const chord = m.chords[Math.floor(step / 16) % m.chords.length]
    if (s === 0) chord.forEach((n) => this.pad(mtof(n), t, spb * 16, m))
    if (m.arp.length && (m.rate === 1 || s % 2 === 0)) {
      const ai = m.arp[(m.rate === 2 ? s >> 1 : s) % m.arp.length]
      if (ai >= 0) {
        const tones = [...chord, ...chord.map((n) => n + 12)]
        this.pluck(mtof(tones[ai % tones.length] + 12), t, m)
      }
    }
    if ((m.bass === 1 && s % 4 === 0) || (m.bass === 2 && s % 2 === 0)) this.bass(mtof(chord[0] - 12), t, spb * (m.bass === 1 ? 3.6 : 1.8))
    if ((m.kick === 1 && s % 8 === 0) || (m.kick === 2 && s % 4 === 0)) this.kick(t)
    if ((m.hat === 1 && s % 4 === 2) || (m.hat === 2 && s % 2 === 1)) this.hat(t, m.hat === 1 ? 0.05 : 0.03)
  }

  private pad(f: number, t: number, dur: number, m: Tune) {
    const ac = this.ac!
    const g = ac.createGain()
    const lp = ac.createBiquadFilter()
    lp.type = "lowpass"
    lp.frequency.value = m.cutoff
    lp.Q.value = 0.6
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(m.padGain, t + Math.min(0.9, dur * 0.3))
    g.gain.setValueAtTime(m.padGain, t + dur - 0.05)
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 1)
    for (const d of [-8, 8]) {
      const o = ac.createOscillator()
      o.type = "sawtooth"
      o.frequency.value = f
      o.detune.value = d
      o.connect(lp)
      o.start(t)
      o.stop(t + dur + 1.05)
    }
    lp.connect(g)
    g.connect(this.music!)
    g.connect(this.send!)
  }

  private pluck(f: number, t: number, m: Tune) {
    const ac = this.ac!
    const o = ac.createOscillator()
    o.type = m.wave
    o.frequency.value = f
    const lp = ac.createBiquadFilter()
    lp.type = "lowpass"
    lp.frequency.setValueAtTime(m.cutoff * 2.4, t)
    lp.frequency.exponentialRampToValueAtTime(m.cutoff * 0.8, t + 0.25)
    const g = ac.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(m.arpGain, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32)
    o.connect(lp)
    lp.connect(g)
    g.connect(this.music!)
    g.connect(this.send!)
    o.start(t)
    o.stop(t + 0.36)
  }

  private bass(f: number, t: number, dur: number) {
    const ac = this.ac!
    const o = ac.createOscillator()
    o.type = "triangle"
    o.frequency.value = f
    const g = ac.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.15, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g)
    g.connect(this.music!)
    o.start(t)
    o.stop(t + dur + 0.02)
  }

  private kick(t: number) {
    const ac = this.ac!
    const o = ac.createOscillator()
    o.type = "sine"
    o.frequency.setValueAtTime(150, t)
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14)
    const g = ac.createGain()
    g.gain.setValueAtTime(0.42, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
    o.connect(g)
    g.connect(this.music!)
    o.start(t)
    o.stop(t + 0.32)
  }

  private hat(t: number, gain: number) {
    const ac = this.ac!
    const s = ac.createBufferSource()
    s.buffer = this.noiseBuf
    const hp = ac.createBiquadFilter()
    hp.type = "highpass"
    hp.frequency.value = 7500
    const g = ac.createGain()
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
    s.connect(hp)
    hp.connect(g)
    g.connect(this.music!)
    s.start(t, Math.random() * 0.5, 0.06)
  }

  private tone(f: number, t: number, dur: number, type: OscillatorType, gain: number, to?: number) {
    const ac = this.ac!
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g)
    g.connect(this.fx!)
    o.start(t)
    o.stop(t + dur + 0.03)
  }

  private noise(t: number, dur: number, freq: number, type: BiquadFilterType, gain: number, to?: number) {
    const ac = this.ac!
    const s = ac.createBufferSource()
    s.buffer = this.noiseBuf
    const f = ac.createBiquadFilter()
    f.type = type
    f.frequency.setValueAtTime(freq, t)
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur)
    const g = ac.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.03, dur / 3))
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    s.connect(f)
    f.connect(g)
    g.connect(this.fx!)
    s.start(t, Math.random() * 0.3, dur + 0.05)
  }

  sfx(kind: string, v = 0) {
    if (!this.on || this.held || !this.ac || this.ac.state !== "running") return
    const t = this.ac.currentTime + 0.005
    switch (kind) {
      case "jump":
        this.tone(330, t, 0.14, "square", 0.035, 720)
        break
      case "coin": {
        const f = 880 * Math.pow(2, Math.min(v, 12) / 12)
        this.tone(f, t, 0.08, "square", 0.03)
        this.tone(f * 1.5, t + 0.06, 0.16, "square", 0.026)
        break
      }
      case "hit":
        this.noise(t, 0.22, 800, "lowpass", 0.3)
        this.tone(160, t, 0.2, "sine", 0.2, 50)
        break
      case "block":
        this.tone(1500, t, 0.09, "triangle", 0.05, 700)
        this.noise(t, 0.06, 4000, "highpass", 0.07)
        break
      case "ping":
        this.tone(1568, t, 0.12, "sine", 0.045)
        this.tone(2093, t + 0.07, 0.18, "sine", 0.035)
        break
      case "error":
        this.tone(240, t, 0.22, "sawtooth", 0.03, 130)
        break
      case "win":
        ;[523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, t + i * 0.08, 0.38, "triangle", 0.042))
        break
      case "upgrade":
        this.tone(220, t, 0.6, "sawtooth", 0.022, 880)
        this.noise(t, 0.6, 600, "bandpass", 0.06, 3000)
        ;[659, 880, 1318].forEach((f, i) => this.tone(f, t + 0.5 + i * 0.07, 0.55, "triangle", 0.04))
        break
      case "whoosh":
        this.noise(t, 0.45, 300, "bandpass", 0.12, 2600)
        break
      case "boot":
        ;[262, 392, 523, 784].forEach((f, i) => this.tone(f, t + i * 0.12, 0.5, "triangle", 0.04))
        break
      case "blip": {
        const scale = [0, 2, 4, 7, 9, 12, 14]
        const f = 540 * Math.pow(2, scale[Math.floor(Math.random() * scale.length)] / 12)
        this.tone(f, t, 0.045, "square", 0.014, f * (Math.random() < 0.5 ? 1.25 : 0.8))
        break
      }
      case "tick":
        this.tone(2200, t, 0.015, "square", 0.008)
        break
      case "drop":
        this.tone(420, t, 0.12, "sine", 0.08, 160)
        this.noise(t, 0.06, 1200, "lowpass", 0.08)
        break
      case "perfect":
        this.tone(1046, t, 0.16, "sine", 0.05)
        this.tone(1568, t + 0.05, 0.26, "sine", 0.045)
        this.tone(2093, t + 0.1, 0.3, "sine", 0.03)
        break
      case "zap":
        this.noise(t, 0.25, 2500, "bandpass", 0.16)
        this.tone(900, t, 0.2, "sawtooth", 0.028, 120)
        break
      case "select":
        this.tone(660, t, 0.06, "sine", 0.05, 990)
        break
      case "alarm":
        this.tone(880, t, 0.14, "square", 0.022)
        this.tone(660, t + 0.15, 0.14, "square", 0.022)
        break
      case "ban":
        this.tone(330, t, 0.09, "square", 0.028)
        this.tone(220, t + 0.09, 0.16, "square", 0.028)
        break
      case "land":
        this.noise(t, 0.08, 500, "lowpass", 0.16)
        this.tone(120, t, 0.1, "sine", 0.12, 70)
        break
    }
  }

  destroy() {
    window.clearInterval(this.timer)
    if (this.ac) void this.ac.close().catch(() => undefined)
    this.ac = null
  }
}

// ---------------------------------------------------------------- DK-01

export const PART = { CODE: 1, PACK: 2, LINUX: 4, SHIELD: 8, DISH: 16, JETS: 32 }

export type Face = "off" | "idle" | "happy" | "focus" | "wow" | "sad" | "determined"

export interface Bot {
  x: number
  y: number
  s: number
  face: number
  walk: number
  moving: number
  look: number
  lookY: number
  expr: Face
  armF: number
  armB: number
  wave: number
  jet: number
  parts: number
  power: number
  tilt: number
  squash: number
  gy: number | null
  patches: number
  shieldUp: number
  sit: number
  blinkT: number
  blink: number
}

export function newBot(): Bot {
  return {
    x: 0,
    y: 0,
    s: 1,
    face: 1,
    walk: 0,
    moving: 0,
    look: 0,
    lookY: 0,
    expr: "idle",
    armF: 0,
    armB: 0,
    wave: 0,
    jet: 0,
    parts: 0,
    power: 1,
    tilt: 0,
    squash: 0,
    gy: null,
    patches: 0,
    shieldUp: 0,
    sit: 0,
    blinkT: 2,
    blink: 0,
  }
}

// back to a neutral pose: every scene and game sets only what it needs on top of this
export function pose(b: Bot, x: number, y: number, s = 1) {
  Object.assign(b, { x, y, s, face: 1, moving: 0, look: 0, lookY: 0, expr: "idle", armF: 0, armB: 0, wave: 0, jet: 0, power: 1, tilt: 0, squash: 0, gy: null, shieldUp: 0, sit: 0 })
}

export function tickBot(b: Bot, dt: number) {
  b.blinkT -= dt
  if (b.blinkT <= 0) {
    b.blink = 0.13
    b.blinkT = 2.2 + Math.random() * 3.2
  }
  if (b.blink > 0) b.blink = Math.max(0, b.blink - dt)
}

// where a speech bubble should point: just above the antenna
export const botTop = (b: Bot) => ({ x: b.x, y: b.y - 156 * b.s })

const JOINT = "#8d9db2"

function limb(c: CanvasRenderingContext2D, sx: number, sy: number, a1: number, a2: number): [number, number] {
  const ex = sx + Math.sin(a1) * 15
  const ey = sy + Math.cos(a1) * 15
  const hx = ex + Math.sin(a1 + a2) * 14
  const hy = ey + Math.cos(a1 + a2) * 14
  c.strokeStyle = "#9eb0c4"
  c.lineWidth = 7
  c.lineCap = "round"
  c.lineJoin = "round"
  c.beginPath()
  c.moveTo(sx, sy)
  c.lineTo(ex, ey)
  c.lineTo(hx, hy)
  c.stroke()
  c.fillStyle = "#e9eff6"
  c.strokeStyle = JOINT
  c.lineWidth = 1.4
  c.beginPath()
  c.arc(hx, hy, 5.6, 0, TAU)
  c.fill()
  c.stroke()
  return [hx, hy]
}

function shield(c: CanvasRenderingContext2D, x: number, y: number, k: number, lite: boolean, t: number) {
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  if (!lite) glow(c, 0, 0, 34, MINT, 0.35 + 0.1 * Math.sin(t * 5))
  c.beginPath()
  c.moveTo(0, -16)
  c.quadraticCurveTo(13, -15, 14, -7)
  c.lineTo(14, 2)
  c.quadraticCurveTo(12, 13, 0, 19)
  c.quadraticCurveTo(-12, 13, -14, 2)
  c.lineTo(-14, -7)
  c.quadraticCurveTo(-13, -15, 0, -16)
  c.closePath()
  const g = c.createLinearGradient(0, -16, 0, 19)
  g.addColorStop(0, "#7dffd0")
  g.addColorStop(1, "#13817a")
  c.fillStyle = g
  c.fill()
  c.strokeStyle = "#dafff2"
  c.lineWidth = 1.8
  c.stroke()
  c.strokeStyle = "#04261c"
  c.lineWidth = 2.6
  c.lineCap = "round"
  c.lineJoin = "round"
  c.beginPath()
  c.moveTo(-6, 1)
  c.lineTo(-1.5, 6)
  c.lineTo(7, -5)
  c.stroke()
  c.restore()
}

export function drawBot(c: CanvasRenderingContext2D, b: Bot, t: number, lite = false) {
  const m = b.moving
  const ph = b.walk
  const breathe = Math.sin(t * 2.2) * 0.9 * b.power
  const bob = Math.abs(Math.sin(ph)) * 2.4 * m + breathe * (1 - m)
  const ground = b.gy ?? b.y
  const lift = Math.max(0, ground - b.y)
  c.save()
  if (b.sit < 0.5) {
    c.fillStyle = `rgba(0,0,0,${0.34 * clamp(1 - lift / 280)})`
    c.beginPath()
    c.ellipse(b.x, ground + 2 * b.s, 34 * b.s * (1 - clamp(lift / 420) * 0.5), 6.5 * b.s, 0, 0, TAU)
    c.fill()
  }
  c.translate(b.x, b.y)
  c.scale(b.s * b.face, b.s)
  if (b.tilt) c.rotate(b.tilt)
  if (b.squash) c.scale(1 + b.squash * 0.12, 1 - b.squash * 0.14)
  // sitting on an edge: the body drops so the legs dangle below the feet point
  if (b.sit) c.translate(0, 27 * b.sit)
  const y0 = -bob

  // back arm
  const swing = Math.sin(ph) * 0.5 * m
  limb(c, -26, -64 + y0, lerp(-0.2 - swing, -2.5, b.armB), lerp(-0.25, -0.6, b.armB))

  // legs and feet (rocket boots once DK-01 has them)
  for (const i of [0, 1]) {
    const hx = i ? 11 : -11
    const p = ph + (i ? Math.PI : 0)
    const fx = hx + Math.sin(p) * 9 * m + Math.sin(t * 2.4 + i * Math.PI) * 3.5 * b.sit
    const fy = -Math.max(0, -Math.cos(p)) * 7 * m
    c.strokeStyle = JOINT
    c.lineWidth = 8
    c.lineCap = "round"
    c.beginPath()
    c.moveTo(hx, -31 + y0 * 0.5)
    c.quadraticCurveTo((hx + fx) / 2 + 4, (-31 + fy) / 2, fx, fy - 6)
    c.stroke()
    if (b.parts & PART.JETS && b.jet > 0) {
      const L = (16 + 34 * b.jet) * (0.82 + 0.18 * Math.sin(t * 47 + i * 2.1))
      const fg = c.createLinearGradient(0, fy, 0, fy + L)
      fg.addColorStop(0, "rgba(255,255,255,0.95)")
      fg.addColorStop(0.3, "rgba(255,196,90,0.9)")
      fg.addColorStop(1, "rgba(255,80,40,0)")
      c.fillStyle = fg
      c.beginPath()
      c.moveTo(fx - 4, fy)
      c.quadraticCurveTo(fx + 1.5, fy + L * 1.15, fx + 7, fy)
      c.fill()
      glow(c, fx + 1.5, fy + 8, 22 * b.jet, AMBER, 0.75)
    }
    rr(c, fx - 9, fy - 9, 21, 9, 4)
    c.fillStyle = b.parts & PART.JETS ? "#3a2a22" : "#334154"
    c.fill()
    if (b.parts & PART.JETS) {
      c.fillStyle = "#ff9a3c"
      c.fillRect(fx - 7, fy - 3, 17, 2.4)
    } else {
      c.fillStyle = "rgba(46,242,160,0.55)"
      c.fillRect(fx - 7, fy - 1.6, 17, 1.4)
    }
  }

  // backpack peeking out behind the body
  if (b.parts & PART.PACK) {
    rr(c, -37, -71 + y0, 20, 40, 7)
    c.fillStyle = "#2d4f9e"
    c.fill()
    c.strokeStyle = "rgba(0,0,0,0.3)"
    c.lineWidth = 1.2
    c.stroke()
    rr(c, -40, -58 + y0, 9, 19, 4)
    c.fillStyle = "#3e68c4"
    c.fill()
  }

  // torso
  const tg = c.createLinearGradient(0, -74 + y0, 0, -28 + y0)
  tg.addColorStop(0, "#f4f8fc")
  tg.addColorStop(1, "#a9b8cb")
  rr(c, -25, -74 + y0, 50, 46, 14)
  c.fillStyle = tg
  c.fill()
  c.strokeStyle = "rgba(15,25,40,0.35)"
  c.lineWidth = 1.4
  c.stroke()
  rr(c, 9, -71 + y0, 13, 40, 9)
  c.fillStyle = "rgba(20,35,55,0.09)"
  c.fill()
  if (b.parts & PART.PACK) {
    c.strokeStyle = "#24427f"
    c.lineWidth = 4.5
    c.beginPath()
    c.moveTo(-16, -73 + y0)
    c.lineTo(-13, -31 + y0)
    c.stroke()
    for (let i = 0; i < Math.min(7, b.patches); i++) {
      c.fillStyle = PATCH_COLORS[i]
      c.beginPath()
      c.arc(-14.6 + i * 0.4, -68 + y0 + i * 5.2, 1.9, 0, TAU)
      c.fill()
    }
  }
  // chest screen
  rr(c, -12, -67 + y0, 27, 20, 5)
  c.fillStyle = "#06121b"
  c.fill()
  c.save()
  c.scale(b.face, 1)
  const gx = 1.5 * b.face
  if (b.parts & PART.LINUX) {
    txt(c, Math.floor(t * 2) % 2 ? "$_" : "$ ", gx, -56.5 + y0, 10, MINT, { font: MONO, weight: 800 })
  } else if (b.parts & PART.CODE) {
    txt(c, "</>", gx, -56.5 + y0, 9, MINT, { font: MONO, weight: 800 })
  } else {
    const p = 0.5 + 0.5 * Math.sin(t * 3)
    c.fillStyle = rgba(MINT, 0.35 + 0.5 * p * b.power)
    c.beginPath()
    c.arc(gx, -57 + y0, 2.6, 0, TAU)
    c.fill()
  }
  c.restore()
  if (!lite && b.power > 0.1) glow(c, 1.5, -57 + y0, 16, MINT, 0.25 * b.power)

  // neck and head
  c.fillStyle = "#5d6d82"
  c.fillRect(-6, -81 + y0, 12, 8)
  const hy = -102 + y0
  c.fillStyle = JOINT
  rr(c, -37, hy - 9, 7, 18, 3)
  c.fill()
  rr(c, 30, hy - 9, 7, 18, 3)
  c.fill()
  const hg = c.createLinearGradient(0, hy - 24, 0, hy + 24)
  hg.addColorStop(0, "#ffffff")
  hg.addColorStop(1, "#c3d0df")
  rr(c, -32, hy - 24, 64, 48, 16)
  c.fillStyle = hg
  c.fill()
  c.strokeStyle = "rgba(15,25,40,0.35)"
  c.lineWidth = 1.4
  c.stroke()
  rr(c, -25, hy - 16, 50, 32, 11)
  c.fillStyle = "#04101a"
  c.fill()
  if (!lite && b.power > 0.05) glow(c, b.look * 4, hy, 30, "#1b8f9e", 0.22 * b.power)
  c.strokeStyle = "rgba(255,255,255,0.11)"
  c.lineWidth = 3
  c.lineCap = "round"
  c.beginPath()
  c.moveTo(-19, hy - 9)
  c.quadraticCurveTo(-12, hy - 14, -2, hy - 13)
  c.stroke()

  // eyes
  if (b.expr === "off" || b.power <= 0.03) {
    c.fillStyle = "rgba(46,242,160,0.12)"
    c.fillRect(-14, hy, 28, 1.5)
  } else {
    const col = b.expr === "sad" ? "#86c5ff" : MINT
    const a = b.power
    const open = b.blink > 0 ? 0.12 : 1
    for (const i of [0, 1]) {
      const ex = (i ? 11 : -11) + b.look * 4.5
      const ey = hy - 1 + b.lookY * 3.5
      if (!lite) glow(c, ex, ey, 15, col, 0.55 * a)
      c.fillStyle = rgba(col, a)
      c.strokeStyle = rgba(col, a)
      if (b.expr === "happy") {
        c.lineWidth = 3
        c.lineCap = "round"
        c.beginPath()
        c.arc(ex, ey + 3.5, 5, Math.PI * 1.12, Math.PI * 1.88)
        c.stroke()
      } else if (b.expr === "wow") {
        c.beginPath()
        c.arc(ex, ey, 6.2 * Math.max(0.15, open), 0, TAU)
        c.fill()
        c.fillStyle = "rgba(4,16,26,0.75)"
        c.beginPath()
        c.arc(ex + 1.6, ey - 1.6, 1.8, 0, TAU)
        c.fill()
      } else if (b.expr === "focus") {
        rr(c, ex - 5.5, ey - 2.5, 11, 5 * open + 0.5, 2)
        c.fill()
      } else if (b.expr === "determined") {
        const inner = i ? -1 : 1
        c.beginPath()
        c.moveTo(ex - 5, ey - 6 + (inner > 0 ? 0 : 3) * open)
        c.lineTo(ex + 5, ey - 6 + (inner > 0 ? 3 : 0) * open)
        c.lineTo(ex + 5, ey + 6 * open)
        c.lineTo(ex - 5, ey + 6 * open)
        c.closePath()
        c.fill()
      } else if (b.expr === "sad") {
        rr(c, ex - 4.5, ey - 2, 9, 8 * open, 3)
        c.fill()
      } else {
        rr(c, ex - 4.5, ey - 6.5 * open, 9, 13 * open, 4)
        c.fill()
      }
    }
    if (b.expr === "happy") {
      c.fillStyle = "rgba(255,95,160,0.38)"
      c.beginPath()
      c.ellipse(-18.5, hy + 8, 4.5, 2.6, 0, 0, TAU)
      c.ellipse(18.5, hy + 8, 4.5, 2.6, 0, 0, TAU)
      c.fill()
    }
    if (b.expr === "wow") {
      c.strokeStyle = rgba(col, a * 0.8)
      c.lineWidth = 1.8
      c.beginPath()
      c.arc(b.look * 3, hy + 10, 2.4, 0, TAU)
      c.stroke()
    }
  }

  // antenna, or the network dish from chapter 5 on
  c.strokeStyle = JOINT
  c.lineWidth = 2.6
  c.beginPath()
  c.moveTo(0, hy - 24)
  c.lineTo(0, hy - 37)
  c.stroke()
  if (b.parts & PART.DISH) {
    c.save()
    c.translate(0, hy - 40)
    c.rotate(-0.55)
    c.fillStyle = "#e9eff6"
    c.strokeStyle = JOINT
    c.lineWidth = 1.3
    c.beginPath()
    c.ellipse(0, 0, 11, 5, 0, 0, Math.PI)
    c.closePath()
    c.fill()
    c.stroke()
    c.fillStyle = CYAN
    c.beginPath()
    c.arc(0, -4, 2.2, 0, TAU)
    c.fill()
    c.restore()
    for (let k = 0; k < 3; k++) {
      const r = (((t * 24 + k * 10) % 30) + 30) % 30
      c.strokeStyle = rgba(CYAN, (1 - r / 30) * 0.8 * b.power)
      c.lineWidth = 1.8
      c.beginPath()
      c.arc(5, hy - 47, 5 + r, -1.25, -0.15)
      c.stroke()
    }
  } else {
    const pulse = 0.6 + 0.4 * Math.sin(t * 3)
    if (b.power > 0.1) glow(c, 0, hy - 41, 13, MINT, 0.6 * pulse * b.power)
    c.fillStyle = b.power > 0.1 ? MINT : "#3a4a5a"
    c.beginPath()
    c.arc(0, hy - 41, 4.6, 0, TAU)
    c.fill()
  }

  // front arm, with the shield from chapter 4 on
  const raise = b.shieldUp > 0 ? Math.max(b.armF, 0.55 * b.shieldUp) : b.armF
  const [hx, hy2] = limb(c, 26, -64 + y0, lerp(0.2 + swing, 2.5, raise), lerp(0.25, 0.6, raise) + b.wave * Math.sin(t * 14) * 0.7)
  if (b.parts & PART.SHIELD) shield(c, hx + 6, hy2 - 2, 0.8 + 0.55 * b.shieldUp, lite, t)
  c.restore()
}

// ---------------------------------------------------------------- shared world and games

export interface World {
  bot: Bot
  fx: Particles
  fl: Floaters
  sound: Sound
  auto: boolean
  pick: string
  results: Record<string, string>
  shake: number
  flash: number
  cam: { z: number; cx: number; cy: number }
  botShown: boolean
}

export interface IO {
  px: number
  py: number
  pointer: boolean
  down: boolean
  tap: boolean
  click: boolean
  left: boolean
  right: boolean
  up: boolean
  dn: boolean
  num: number
  step: number
  auto: boolean
}

export interface GameButton {
  id: string
  label: string
  color: string
}

export abstract class Game {
  done = false
  t = 0
  buttons: GameButton[] = []
  abstract readonly id: string
  abstract readonly hint: string
  protected w: World
  constructor(w: World) {
    this.w = w
  }
  abstract update(st: Stage, io: IO, dt: number): void
  abstract draw(st: Stage): void
  abstract hud(): string
  abstract progress(): number
  abstract summary(): string
  // S, A or B: how cleanly the game was played (it can never be lost)
  abstract rank(): string
  // the Skip button: finish at once with a plausible end state
  abstract finish(): void
  press(_id: string) {}
  selected(): string {
    return ""
  }
}
