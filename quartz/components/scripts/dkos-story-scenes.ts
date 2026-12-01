// DK-OS Story Mode script: the chapters, the shots that make them up, and the narration.
// Every fact in the narration comes from Donat's notes (Timeline, the three semester notes,
// the ICDC write-up and preparation notes, Projects, Skills and the home page). The
// pictures around the facts are an animated interpretation.

import {
  AMBER,
  Bot,
  CYAN,
  Face,
  Game,
  MINT,
  MONO,
  PART,
  PATCH_COLORS,
  PINK,
  Stage,
  TAU,
  VIOLET,
  World,
  at,
  clamp,
  drawBot,
  easeIn,
  easeInOut,
  easeOut,
  glow,
  groundY,
  lerp,
  pose,
  rgba,
  rr,
  seg,
  txt,
} from "./dkos-story-kit"
import {
  PHASE_COLORS,
  bgArena,
  bgCampus,
  bgDigital,
  bgLab,
  bgNight,
  bgSky,
  bgWorkshop,
  calendar,
  cloudLayer,
  cloudSprite,
  hexBadge,
  holo,
  holoText,
  iconChip,
  server,
  signpost,
} from "./dkos-story-bg"
import { CloudClimb, CodeCatch, FALL25, HoldTheLine, PHASES, SemesterRun, StudyStack, VlanSwitch } from "./dkos-story-games"

export interface Line {
  at: number
  text: string
  who?: "dk" | "log"
  // a game instruction: what to say instead when DK-01 is playing (left out of the transcript)
  auto?: string
}

export interface Choice {
  q: string
  opts: { id: string; label: string; sub: string }[]
  auto: string
}

export type Mem = Record<string, boolean>

export interface Shot {
  id: string
  ch: number
  dur: number
  tune: string
  // playback speed for this shot when the default pace would rush its captions
  rate?: number
  card?: boolean
  gives?: number
  lines?: Line[] | ((w: World) => Line[])
  choice?: Choice
  game?: (w: World) => Game
  draw: (st: Stage, w: World, t: number, mem: Mem) => void
}

export const CHAPTERS = [
  { n: "00", title: "Power on", sub: "Prologue" },
  { n: "01", title: "Before RIT Kosovo", sub: "Four years at a digital school" },
  { n: "02", title: "RIT Kosovo", sub: "Fall 2025 · semester 1" },
  { n: "03", title: "The choice", sub: "Spring 2026 · semester 2" },
  { n: "04", title: "ICDC 2026", sub: "February 2026 · Team 22" },
  { n: "05", title: "Networks", sub: "Fall 2026 · semester 3, in progress" },
  { n: "06", title: "What's next", sub: "The road ahead" },
]

// ---------------------------------------------------------------- helpers

const once = (mem: Mem, key: string, cond: boolean) => {
  if (!cond || mem[key]) return false
  mem[key] = true
  return true
}

function flick(t: number, a: number, b: number): number {
  if (t < a) return 0
  if (t > b) return 1
  const h = Math.sin(Math.floor(t * 14) * 12.9898) * 43758.5453
  return h - Math.floor(h) > 0.45 ? 1 : 0.12
}

// walk between keyframes [time, x]; standing still where two keys share the same x
function path(b: Bot, t: number, keys: [number, number][]) {
  if (t <= keys[0][0]) {
    b.x = keys[0][1]
    return
  }
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, xa] = keys[i]
    const [tb, xb] = keys[i + 1]
    if (t >= tb) continue
    if (xa === xb) {
      b.x = xa
      return
    }
    b.x = lerp(xa, xb, easeInOut(seg(t, ta, tb)))
    b.moving = clamp(Math.min(t - ta, tb - t) * 3)
    b.walk = b.x * 0.09
    b.face = xb > xa ? 1 : -1
    return
  }
  b.x = keys[keys.length - 1][1]
}

function camera(st: Stage, w: World, z: number, fx: number, fy: number) {
  const zz = st.reduce ? 1 : z
  w.cam = { z: zz, cx: fx, cy: fy }
  st.c.translate(fx, fy)
  st.c.scale(zz, zz)
  st.c.translate(-fx, -fy)
}

function show(st: Stage, w: World, b: Bot) {
  drawBot(st.c, b, st.t, st.lite)
  w.botShown = true
}

function dim(st: Stage, a: number) {
  st.c.fillStyle = `rgba(0,0,0,${a})`
  st.c.fillRect(-60, -60, st.vw + 120, st.vh + 120)
}

function pill(c: CanvasRenderingContext2D, x: number, y: number, text: string, color: string, a = 1, size = 11) {
  if (a <= 0.01) return
  c.save()
  c.globalAlpha *= clamp(a)
  c.font = `700 ${size}px ${MONO}`
  const w = c.measureText(text).width + size * 2
  const h = size * 2.1
  glow(c, x, y, w * 0.6, color, 0.14)
  rr(c, x - w / 2, y - h / 2, w, h, h / 2)
  c.fillStyle = "rgba(6,10,18,0.86)"
  c.fill()
  c.strokeStyle = rgba(color, 0.85)
  c.lineWidth = 1.3
  c.stroke()
  txt(c, text, x, y + 0.5, size, "#eef4fb", { font: MONO, weight: 700 })
  c.restore()
}

function card(ch: number, tune: string, bg: (st: Stage, t: number) => void): Shot {
  return {
    id: `card${ch}`,
    ch,
    dur: 4.4,
    tune,
    card: true,
    draw: (st, _w, t) => {
      bg(st, t)
      dim(st, 0.55)
    },
  }
}

function upgrade(id: string, ch: number, part: number, name: string, desc: string, lines: Line[], tune: string, bg: (st: Stage, t: number) => void): Shot {
  const dur = 7.5
  return {
    id,
    ch,
    dur,
    tune,
    gives: part,
    lines,
    draw(st, w, t, mem) {
      const { c, vw } = st
      const gy = groundY(st)
      const cx = vw / 2
      bg(st, t)
      dim(st, 0.45)
      const k = easeOut(seg(t, 0.4, 1.4))
      if (k > 0) {
        c.save()
        c.globalCompositeOperation = "lighter"
        c.translate(cx, gy - 80)
        c.rotate(t * 0.25)
        for (let i = 0; i < 12; i++) {
          c.rotate(TAU / 12)
          const g = c.createLinearGradient(0, 0, 0, -440)
          g.addColorStop(0, rgba(MINT, 0.15 * k))
          g.addColorStop(1, rgba(MINT, 0))
          c.fillStyle = g
          c.beginPath()
          c.moveTo(0, 0)
          c.lineTo(-32, -440)
          c.lineTo(32, -440)
          c.closePath()
          c.fill()
        }
        c.restore()
      }
      glow(c, cx, gy - 80, 230, MINT, 0.3 * k)
      if (t > 0.3 && t < 1.1 && !st.lite)
        for (let i = 0; i < 10; i++) {
          const a = i * 0.628 + t * 3
          const r = (1.1 - t) * 260
          glow(c, cx + Math.cos(a) * r, gy - 70 + Math.sin(a) * r * 0.6, 10, MINT, 0.9)
        }
      const b = w.bot
      pose(b, cx, gy, 1.12)
      if (t >= 1.1) b.parts |= part
      b.expr = t < 1.1 ? "wow" : "happy"
      b.lookY = t < 1.1 ? 0.8 : 0
      b.squash = t > 1.1 && t < 1.5 ? -Math.sin(seg(t, 1.1, 1.5) * Math.PI) * 0.6 : 0
      b.armF = b.armB = t > 1.4 && t < 4 ? 1 : 0
      if (part === PART.JETS && t > 1.1) b.jet = 0.5 + 0.3 * Math.sin(t * 9)
      if (part === PART.SHIELD && t > 1.1) b.shieldUp = 1
      show(st, w, b)
      if (once(mem, "sfx", t > 0.5)) w.sound.sfx("upgrade")
      if (once(mem, "burst", t > 1.1)) {
        w.fx.burst(cx, gy - 70, 60, MINT, { speed: 340, life: 1.1 })
        w.shake = Math.max(w.shake, 4)
      }
      c.save()
      c.globalAlpha = easeOut(seg(t, 1.3, 2)) * clamp((dur - t) / 0.6)
      const y = st.vh * 0.17
      txt(c, "UPGRADE INSTALLED", cx, y, 13, MINT, { font: MONO, weight: 800, spacing: 4 })
      txt(c, name, cx, y + 36, Math.min(40, vw * 0.08), "#ffffff", { weight: 700 })
      txt(c, desc, cx, y + 70, 13, "#9fb2c8", { font: MONO, weight: 600 })
      c.restore()
    },
  }
}

// ---------------------------------------------------------------- prologue

const BOOT_LOG = ["$ boot dk-01", "[ ok ] power", "[ ok ] motors", "[ ok ] optics", "[ ok ] reading /vault/notes", "[ ok ] timeline loaded", "[ ok ] dk-01 online", "$ _"]

// the title screen: DK-01 asleep under the lamp, to the right of the title on wide screens
export function drawTitle(st: Stage, w: World, t: number) {
  const gy = groundY(st)
  const wide = st.vw > 640
  const x = wide ? 0.7 : 0.5
  camera(st, w, 1.05 + Math.sin(t * 0.2) * 0.02, st.vw * x, gy - 80)
  bgWorkshop(st, t, 0.75, ["$ dk-01 --story", "standby", "$ _"], x, wide ? 0.8 : 0.72)
  const b = w.bot
  pose(b, st.vw * x, gy, wide ? 1.05 : 0.8)
  b.expr = "off"
  b.power = 0.6
  b.tilt = 0.18
  b.lookY = 1.5
  show(st, w, b)
}

const prologue: Shot = {
  id: "boot",
  ch: 0,
  dur: 30,
  tune: "dawn",
  lines: [
    { at: 1.4, who: "log", text: "dk-01 · boot sequence started" },
    { at: 5.6, text: "This is DK-01, a robot version of Donat Kryeziu's path in tech so far." },
    { at: 12.2, text: "Everything that happens in this story comes from Donat's own notes." },
    { at: 18.6, who: "dk", text: "Systems online. Where do I start?" },
    { at: 24.2, text: "Every robot starts somewhere. This one started at school." },
  ],
  draw(st, w, t, mem) {
    const gy = groundY(st)
    const cx = st.vw * 0.46
    const lamp = flick(t, 0.8, 2.2)
    camera(st, w, lerp(1, 1.08, easeInOut(seg(t, 0, 27))), cx, gy - 90)
    bgWorkshop(st, t, lamp, BOOT_LOG.slice(0, Math.floor(seg(t, 1.2, 9) * BOOT_LOG.length)))
    const b = w.bot
    pose(b, cx, gy, 1.05)
    b.power = flick(t, 3.2, 4.6)
    b.expr = b.power < 0.5 ? "off" : "idle"
    const up = easeOut(seg(t, 4.8, 5.6))
    b.tilt = lerp(0.2, 0, up)
    b.lookY = lerp(1.5, 0, up)
    b.squash = t > 4.8 && t < 5.4 ? -Math.sin(seg(t, 4.8, 5.4) * Math.PI) * 0.5 : 0
    if (t > 6) {
      b.look = at(t, [
        [6, -1],
        [7.6, 1],
        [9.2, 0],
      ])
      b.expr = at<Face>(t, [
        [6, "focus"],
        [9.2, "wow"],
        [10.6, "idle"],
      ])
    }
    path(b, t, [
      [13, cx],
      [15.5, cx + st.vw * 0.04],
      [26.5, cx + st.vw * 0.04],
      [30, st.vw + 90],
    ])
    if (t > 18.6 && t < 22) {
      b.wave = 1
      b.armF = 0.9
      b.expr = "happy"
    }
    if (t > 24.2 && t < 26.5) b.look = 1
    show(st, w, b)
    if (once(mem, "boot", t > 3.2)) w.sound.sfx("boot")
    if (once(mem, "spark", t > 4.6)) w.fx.burst(b.x, gy - 105, 18, MINT, { speed: 120, life: 0.7 })
  },
}

// ---------------------------------------------------------------- chapter 1

const SNIPS = [
  { lang: "JavaScript", code: 'console.log("Hello, world")', color: "#f7df1e" },
  { lang: "Python", code: 'print("Hello, world")', color: "#4b8bbe" },
  { lang: "PHP", code: '<?php echo "Hello, world"; ?>', color: "#8892bf" },
]
const TOKEN_COLORS = ["#f7df1e", "#3776ab", "#777bb4"]

const school: Shot = {
  id: "school",
  ch: 1,
  dur: 31,
  tune: "dawn",
  lines: [
    { at: 0.8, text: "Before university, Donat spent four years at a digital school." },
    { at: 7.4, text: "Three languages came first: JavaScript, Python and PHP. Junior level, the basics." },
    { at: 15, who: "dk", text: "Hello, world! Hello, world? Hello… world." },
    { at: 20.4, who: "dk", text: "Note to self: semicolons are optional in two of these." },
    { at: 25.6, text: "Catch the code. Dodge the bugs." },
  ],
  draw(st, w, t, mem) {
    const { c, vw, vh } = st
    const gy = groundY(st)
    camera(st, w, lerp(1.05, 1, easeOut(seg(t, 0, 6))), vw / 2, gy - 100)
    bgDigital(st, t, 0.6 + seg(t, 25, 31) * 1.4)
    const narrow = vw < 640
    SNIPS.forEach((s, i) => {
      const appear = seg(t, 8 + i * 1.5, 8.6 + i * 1.5)
      const typed = seg(t, 8.3 + i * 1.5, 9.8 + i * 1.5)
      const gone = seg(t, 25.5, 26.3)
      if (appear <= 0 || gone >= 1) return
      const cw = narrow ? Math.min(300, vw * 0.84) : Math.min(260, vw * 0.28)
      const x = narrow ? vw / 2 : vw * [0.2, 0.5, 0.8][i]
      const y0 = narrow ? vh * (0.13 + i * 0.12) : vh * [0.3, 0.17, 0.3][i]
      const y = y0 + (1 - easeOut(appear)) * 20 + Math.sin(t * 1.4 + i) * 4
      const a = easeOut(appear) * (1 - gone)
      holo(c, x - cw / 2, y - 26, cw, 52, s.color, a)
      c.save()
      c.globalAlpha = a
      txt(c, s.lang, x - cw / 2 + 14, y - 12, 9, s.color, { font: MONO, weight: 700, align: "left" })
      const code = s.code.slice(0, Math.floor(typed * s.code.length))
      txt(c, code + (typed < 1 && Math.floor(t * 4) % 2 ? "▍" : ""), x - cw / 2 + 14, y + 8, 11.5, "#e6eef8", { font: MONO, weight: 500, align: "left" })
      c.restore()
      if (once(mem, `pop${i}`, t > 25.5)) w.fx.burst(x, y, 26, s.color, { speed: 200, life: 0.7 })
    })
    if (t > 26)
      for (let i = 0; i < 9; i++) {
        const y = (t - 26) * (130 + i * 14) - i * 55 - 40
        if (y < -40 || y > vh) continue
        const x = vw * ((i * 0.618 + 0.1) % 1)
        const col = TOKEN_COLORS[i % 3]
        glow(c, x, y, 26, col, 0.4)
        rr(c, x - 12, y - 12, 24, 24, 6)
        c.fillStyle = col
        c.fill()
      }
    const b = w.bot
    pose(b, 0, gy, 0.95)
    path(b, t, [
      [0, -70],
      [4.2, vw * 0.5],
    ])
    b.look = at(t, [
      [0, 0],
      [9, -0.9],
      [10.5, 0],
      [12, 0.9],
      [14.8, 0],
    ])
    b.lookY = at(t, [
      [0, 0],
      [8, -0.8],
      [14.8, 0],
      [26, -1],
    ])
    b.expr = at<Face>(t, [
      [0, "idle"],
      [8, "wow"],
      [14.8, "happy"],
      [20, "idle"],
      [25.5, "determined"],
    ])
    if (t > 15 && t < 18.5) {
      b.wave = 1
      b.armF = 0.85
    }
    if (t > 26) b.armF = b.armB = 0.85
    show(st, w, b)
  },
}

// ---------------------------------------------------------------- chapter 2

const campus: Shot = {
  id: "campus",
  ch: 2,
  dur: 33,
  tune: "campus",
  gives: PART.PACK,
  lines: [
    { at: 0.8, text: "Fall 2025. DK-01 starts at RIT Kosovo as a CIT student." },
    { at: 8.6, who: "dk", text: "New backpack. Very official." },
    { at: 13.2, text: "Semester one: six courses and a lab, from software development to visual arts." },
    { at: 20.6, who: "log", text: "GCIS.123 · NSSA.102 + lab · MATH.131 · UWRT.150 · VISL.100 · YOPS.10" },
    { at: 27.4, text: "Tap or press Space to jump. Collect every class.", auto: "Next: DK-01 runs through the semester and collects every class." },
  ],
  draw(st, w, t, mem) {
    const { c, vw, vh } = st
    const gy = groundY(st)
    const sun = 0.1 + easeOut(seg(t, 0, 16)) * 0.9
    const run = seg(t, 27.5, 33)
    const scroll = t * 18 + run * run * 900
    camera(st, w, lerp(1.06, 1, easeInOut(seg(t, 0, 10))), vw * 0.45, gy - 120)
    bgCampus(st, t, scroll, sun)
    const b = w.bot
    pose(b, 0, gy, 0.95)
    path(b, t, [
      [0.4, -80],
      [5.4, vw * 0.42],
    ])
    if (t >= 8) b.parts |= PART.PACK
    else if (t > 7) {
      const px = vw * 0.42 - 26
      const py = lerp(-70, gy - 50, easeIn(seg(t, 7, 8)))
      c.save()
      c.translate(px, py)
      c.rotate((1 - seg(t, 7, 8)) * 2.4)
      rr(c, -11, -20, 22, 40, 7)
      c.fillStyle = "#2d4f9e"
      c.fill()
      rr(c, -13, -6, 9, 18, 4)
      c.fillStyle = "#3e68c4"
      c.fill()
      c.restore()
    }
    if (once(mem, "land", t >= 8)) {
      w.sound.sfx("land")
      w.fx.burst(b.x - 24, gy - 50, 14, CYAN, { speed: 130, life: 0.5 })
    }
    b.squash = t > 8 && t < 8.35 ? Math.sin(seg(t, 8, 8.35) * Math.PI) * 0.5 : 0
    if (t > 8.4 && t < 11.5) {
      b.face = -1
      b.look = 1
    }
    b.expr = at<Face>(t, [
      [0, "idle"],
      [7.2, "wow"],
      [8.4, "happy"],
      [12, "idle"],
      [27.5, "determined"],
    ])
    b.lookY = t > 13.4 && t < 21 ? -0.8 : 0
    const fadeB = 1 - seg(t, 27.5, 29)
    FALL25.forEach((f, i) => {
      const ap = seg(t, 13.4 + i * 0.5, 14.2 + i * 0.5)
      if (ap <= 0 || fadeB <= 0) return
      const ang = Math.PI * (1.12 + (i / 6) * 0.76)
      const rx = Math.min(vw * 0.42, 330)
      const ry = Math.min(vh * 0.36, 210)
      const x = vw / 2 + Math.cos(ang) * rx
      const y = gy - 120 + Math.sin(ang) * ry + Math.sin(t * 2 + i) * 5 - (1 - easeOut(ap)) * 30
      hexBadge(c, x, y, 23, f[0], f[1], PATCH_COLORS[i], easeOut(ap) * fadeB)
    })
    if (t > 27.5) {
      b.moving = 1
      b.walk = scroll * 0.09
      b.tilt = 0.08
    }
    show(st, w, b)
  },
}

const sem1: Shot = {
  id: "sem1",
  ch: 2,
  dur: 7,
  tune: "campus",
  lines: [{ at: 0.6, text: "Semester one: completed." }],
  draw(st, w, t, mem) {
    const { c, vw, vh } = st
    const gy = groundY(st)
    bgCampus(st, t, 600 + t * 20, 1)
    const b = w.bot
    pose(b, vw / 2, gy, 1)
    b.patches = 7
    b.expr = "happy"
    if (t > 1.2 && t < 3.6) b.armF = b.armB = 1
    show(st, w, b)
    const k = seg(t, 1.1, 1.45)
    if (k > 0) {
      c.save()
      c.translate(vw / 2, vh * 0.27)
      c.rotate(-0.12)
      const s = lerp(2.4, 1, easeOut(k)) * Math.min(1, vw / 420)
      c.scale(s, s)
      c.globalAlpha = k * clamp((7 - t) / 0.6)
      glow(c, 0, 0, 180, MINT, 0.18)
      rr(c, -150, -36, 300, 72, 10)
      c.fillStyle = "rgba(4,20,14,0.6)"
      c.fill()
      c.strokeStyle = MINT
      c.lineWidth = 4
      c.stroke()
      txt(c, "SEMESTER 1", 0, -10, 22, MINT, { font: MONO, weight: 800, spacing: 3 })
      txt(c, "COMPLETED", 0, 17, 15, MINT, { font: MONO, weight: 800, spacing: 6 })
      c.restore()
    }
    if (once(mem, "stamp", t > 1.45)) {
      w.sound.sfx("land")
      w.shake = Math.max(w.shake, 6)
      w.fx.burst(vw / 2, vh * 0.27, 30, MINT, { speed: 260, life: 0.8 })
    }
  },
}

// ---------------------------------------------------------------- chapter 3

const SPRING = [
  ["MATH.161", "Applied Calculus"],
  ["GCIS.124", "Software Dev & Problem Solving II"],
  ["POLS.120", "Intro International Relations"],
  ["COMM.142", "Intro Technical Communication"],
  ["CSEC.140", "Introduction to Cybersecurity"],
]
const ROLES = ["Linux Defender B", "Windows Defender A", "Windows Defender B", "Network/Firewall Engineer", "Monitoring/IDS Analyst", "Documentation Lead", "Floater/Incident Responder"]

function forkPath(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, a: number) {
  c.save()
  c.lineCap = "round"
  c.strokeStyle = rgba(color, 0.18 * a)
  c.lineWidth = 16
  c.beginPath()
  c.moveTo(x0, y0)
  c.quadraticCurveTo((x0 + x1) / 2, y0 + 26, x1, y1)
  c.stroke()
  c.strokeStyle = rgba(color, 0.85 * a)
  c.lineWidth = 2.5
  c.setLineDash([2, 9])
  c.stroke()
  c.restore()
}

const spring: Shot = {
  id: "spring",
  ch: 3,
  dur: 31,
  tune: "night",
  lines: [
    { at: 0.8, text: "Spring 2026, semester two." },
    { at: 4.4, who: "log", text: "MATH.161 · GCIS.124 · POLS.120 · COMM.142 · CSEC.140" },
    { at: 10.6, text: "Among them: CSEC.140, Introduction to Cybersecurity." },
    { at: 16, text: "That semester, the ICDC cyber defense competition was coming up." },
    { at: 20.4, text: "Donat's team listed seven roles." },
    { at: 25, text: "He had little experience in any of them, and two options." },
  ],
  draw(st, w, t) {
    const { c, vw, vh } = st
    const gy = groundY(st)
    bgNight(st, t)
    const narrow = vw < 700
    const out = seg(t, 15.6, 16.6)
    SPRING.forEach(([code, name], i) => {
      const ap = seg(t, 4.6 + i * 0.6, 5.4 + i * 0.6)
      if (ap <= 0 || out >= 1) return
      const hl = i === 4 ? easeOut(seg(t, 10.6, 11.4)) : 0
      const cw = narrow ? Math.min(300, vw * 0.82) : Math.min(170, (vw - 60) / 5 - 10)
      const x = narrow ? vw / 2 : vw / 2 + (i - 2) * (cw + 10)
      const y = (narrow ? vh * 0.1 + i * 58 : vh * 0.25 - hl * 16) + (1 - easeOut(ap)) * 16
      if (hl) glow(c, x, y, 130, MINT, 0.35 * hl)
      holoText(c, x, y, cw, code, name, i === 4 ? (hl ? MINT : VIOLET) : VIOLET, easeOut(ap) * (1 - out) * (hl || i === 4 || t < 10.6 ? 1 : 0.55), narrow ? 11 : 10.5)
    })
    const rIn = seg(t, 16.4, 17.6)
    const rDim = seg(t, 25.2, 26.4)
    const rMove = easeInOut(seg(t, 26.4, 29.5))
    if (rIn > 0)
      ROLES.forEach((role, i) => {
        const keep = i === 0 || i === 6
        const ang = (i / 7) * TAU + t * 0.35
        const ox = vw / 2 + Math.cos(ang) * Math.min(vw * 0.38, 310)
        const oy = gy - 236 + Math.sin(ang) * Math.min(vh * 0.15, 80)
        const tx = i === 6 ? vw * 0.2 : vw * 0.8
        const ty = gy - 132
        const x = keep ? lerp(ox, tx, rMove) : ox
        const y = keep ? lerp(oy, ty, rMove) : oy + rDim * 70
        pill(c, x, y, role, keep ? (i === 0 ? MINT : AMBER) : CYAN, easeOut(rIn) * (keep ? 1 - seg(t, 29.5, 31) : 1 - rDim), narrow ? 9.5 : 10.5)
      })
    const b = w.bot
    pose(b, 0, gy, 0.92)
    path(b, t, [
      [0.3, -80],
      [4.6, vw * 0.5],
    ])
    b.lookY = t > 4.6 && t < 16 ? -0.9 : 0
    if (t > 16.4) b.look = Math.sin(t * 1.2) * 0.8
    b.expr = at<Face>(t, [
      [0, "idle"],
      [10.6, "wow"],
      [13, "idle"],
      [16.4, "wow"],
      [19, "focus"],
    ])
    show(st, w, b)
  },
}

const choice: Shot = {
  id: "choice",
  ch: 3,
  dur: 0,
  tune: "night",
  choice: {
    q: "Which role would you take?",
    opts: [
      { id: "floater", label: "Floater / Incident Responder", sub: "option 1 of 2" },
      { id: "linux", label: "Linux Defender B", sub: "option 2 of 2 · in the team's words: databases, backups and file integrity" },
    ],
    auto: "linux",
  },
  draw(st, w, t) {
    const { c, vw } = st
    const gy = groundY(st)
    bgNight(st, t)
    const p = w.pick
    const lx = vw * 0.2
    const rx = vw * 0.8
    forkPath(c, vw / 2, gy, lx, gy - 4, AMBER, p === "floater" ? 1 : p ? 0.2 : 0.6)
    forkPath(c, vw / 2, gy, rx, gy - 4, MINT, p === "linux" ? 1 : p ? 0.2 : 0.6)
    signpost(c, lx, gy, "Floater / Incident Responder", AMBER, p === "floater" ? 1 : p ? 0.15 : 0.5 + 0.5 * Math.sin(t * 2), -1)
    signpost(c, rx, gy, "Linux Defender B", MINT, p === "linux" ? 1 : p ? 0.15 : 0.5 + 0.5 * Math.sin(t * 2 + Math.PI), 1)
    const b = w.bot
    pose(b, vw / 2, gy, 0.92)
    b.expr = p ? "happy" : "focus"
    b.look = p === "linux" ? 1 : p === "floater" ? 1 : Math.sin(t * 1.6)
    b.face = p === "floater" ? -1 : 1
    show(st, w, b)
  },
}

const plan: Shot = {
  id: "plan",
  ch: 3,
  dur: 25,
  tune: "night",
  lines: (w) => [
    w.pick === "floater"
      ? { at: 0.5, who: "dk", text: "Good pick too! Donat went with Linux Defender B." }
      : { at: 0.5, who: "dk", text: "Linux Defender B. Same pick as Donat." },
    { at: 5.4, text: "He wanted the role that would teach him the most for a cybersecurity career, and Linux is where he is strongest." },
    { at: 13.2, text: "The competition was 17 days away. Starting from zero on the role, he built a 17-day study plan with an AI assistant." },
    { at: 21.4, text: "Tap or press Space to drop each day onto the stack.", auto: "Next: DK-01 stacks all 17 days." },
  ],
  draw(st, w, t) {
    const { c, vw, vh } = st
    const gy = groundY(st)
    bgNight(st, t)
    const fade = 1 - seg(t, 3.5, 5.5)
    if (fade > 0) {
      c.save()
      c.globalAlpha = fade
      forkPath(c, vw / 2, gy, vw * 0.8, gy - 4, MINT, 1)
      signpost(c, vw * 0.8, gy, "Linux Defender B", MINT, 1, 1)
      c.restore()
    }
    const wide = vw > 700
    const cw = Math.min(360, vw * 0.72)
    const cx = wide ? vw * 0.42 : vw / 2
    const cy = vh * 0.1
    const cIn = easeOut(seg(t, 12.8, 13.8))
    calendar(c, cx, cy, cw, seg(t, 14, 21) * 17, t, cIn)
    if (cIn > 0)
      PHASES.forEach((ph, i) => {
        const k = seg(t, 14 + [0, 2.9, 5.8][i], 14.6 + [0, 2.9, 5.8][i])
        txt(c, `${ph.name} · ${ph.days}`, cx, cy + (cw / 6) * 3 + 18 + i * 17, 11, rgba(PHASE_COLORS[i], cIn * (0.3 + 0.7 * k)), { font: MONO, weight: 700 })
      })
    const b = w.bot
    pose(b, vw / 2, gy, 0.92)
    path(b, t, [
      [0.8, vw / 2],
      [5, wide ? vw * 0.74 : vw * 0.66],
    ])
    b.expr = at<Face>(t, [
      [0, "happy"],
      [5, "idle"],
      [13, "wow"],
      [16, "focus"],
      [21.4, "determined"],
    ])
    if (t > 13) {
      b.face = -1
      b.lookY = -1
      b.look = 0.6
    }
    show(st, w, b)
  },
}

// ---------------------------------------------------------------- chapter 4

function board(c: CanvasRenderingContext2D, x: number, y: number, vw: number, t: number) {
  const w = Math.min(440, vw - 40)
  const h = 56
  rr(c, x - w / 2, y - h / 2, w, h, 8)
  c.fillStyle = "#060a11"
  c.fill()
  c.strokeStyle = rgba(CYAN, 0.45)
  c.lineWidth = 1.2
  c.stroke()
  glow(c, x, y, w * 0.5, CYAN, 0.08)
  txt(c, "ICDC 2026", x - w / 2 + 16, y - 10, 12, CYAN, { font: MONO, weight: 800, align: "left", spacing: 2 })
  txt(c, "TEAM 22 · LINUX DEFENDER B", x - w / 2 + 16, y + 11, 10, "#cfe0f2", { font: MONO, weight: 600, align: "left" })
  if (w > 340) {
    txt(c, "SERVICES", x + w / 2 - 92, y - 10, 9, "#7d8aa0", { font: MONO, weight: 700, align: "left" })
    ;[":22", ":5000"].forEach((p, i) => {
      const on = Math.sin(t * 3 + i) > -0.9
      c.fillStyle = on ? MINT : "#145c45"
      c.beginPath()
      c.arc(x + w / 2 - 88 + i * 42, y + 11, 3.5, 0, TAU)
      c.fill()
      txt(c, p, x + w / 2 - 80 + i * 42, y + 11.5, 9.5, "#e6eef8", { font: MONO, weight: 700, align: "left" })
    })
  }
}

function drone(c: CanvasRenderingContext2D, x: number, y: number, t: number) {
  glow(c, x, y, 40, CYAN, 0.35)
  c.strokeStyle = rgba(CYAN, 0.7)
  c.lineWidth = 1.5
  c.beginPath()
  c.ellipse(x, y - 12, 18 + Math.sin(t * 40) * 1.5, 3, 0, 0, TAU)
  c.stroke()
  c.fillStyle = "#cfd9e6"
  c.beginPath()
  c.arc(x, y, 10, 0, TAU)
  c.fill()
  c.fillStyle = "#0a1220"
  c.beginPath()
  c.arc(x, y + 1, 5.5, 0, TAU)
  c.fill()
  c.fillStyle = CYAN
  c.beginPath()
  c.arc(x + Math.sin(t * 2) * 1.5, y + 1, 2.4, 0, TAU)
  c.fill()
  c.strokeStyle = "#8d9db2"
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(x, y - 10)
  c.lineTo(x, y - 12)
  c.stroke()
}

function dome(c: CanvasRenderingContext2D, x: number, y: number, r: number, k: number, t: number) {
  if (k <= 0) return
  c.save()
  glow(c, x, y - r * 0.5, r * 1.3, MINT, 0.12 * k)
  c.beginPath()
  c.arc(x, y, r, Math.PI, 0)
  c.closePath()
  const g = c.createLinearGradient(x, y - r, x, y)
  g.addColorStop(0, rgba(MINT, 0.12 * k))
  g.addColorStop(1, rgba(MINT, 0.03 * k))
  c.fillStyle = g
  c.fill()
  c.strokeStyle = rgba(MINT, 0.45 * k)
  c.lineWidth = 1.5
  c.stroke()
  c.clip()
  c.strokeStyle = rgba(MINT, 0.1 * k)
  c.lineWidth = 1
  c.beginPath()
  const s = 18
  for (let yy = y - r, row = 0; yy < y; yy += s * 0.87, row++)
    for (let xx = x - r + (row % 2 ? s / 2 : 0); xx < x + r; xx += s) {
      c.moveTo(xx + 6, yy)
      c.arc(xx, yy, 6, 0, TAU)
    }
  c.stroke()
  const sweep = (t * 0.6) % 1
  c.fillStyle = rgba(MINT, 0.12 * k)
  c.fillRect(x - r, y - r + sweep * r, r * 2, 3)
  c.restore()
}

const arena: Shot = {
  id: "arena",
  ch: 4,
  dur: 32,
  tune: "arena",
  lines: [
    { at: 0.8, text: "February 2026. ICDC, a cyber defense competition." },
    { at: 6, text: "DK-01 is Linux Defender B on Team 22, responsible for hardening and protecting the Management Backend server." },
    { at: 14.6, who: "log", text: "scoring engine · checks every service on a schedule · working = 10 points · failed = 0" },
    { at: 21.4, text: "Two services must stay up: SSH on port 22 and the backend web app on port 5000." },
    { at: 28, who: "dk", text: "First, lock it down." },
  ],
  draw(st, w, t, mem) {
    const { c, vw } = st
    const gy = groundY(st)
    camera(st, w, lerp(1.08, 1, easeInOut(seg(t, 0, 8))), vw * 0.55, gy - 120)
    bgArena(st, t, 0)
    board(c, vw / 2, 74, vw, t)
    const sx = vw * 0.66
    server(c, sx, gy - 4, 0.9, t, { ports: t > 21.2 })
    if (t > 13.5) {
      const d = t - 13.5
      const dx = sx + Math.cos(d * 0.9) * Math.min(130, vw * 0.2)
      const dy = gy - 220 + Math.sin(d * 1.7) * 18
      const ph = (d % 3) / 3
      if (ph < 0.25) {
        c.strokeStyle = rgba(CYAN, 0.8 * (1 - ph / 0.25))
        c.lineWidth = 1.5
        c.setLineDash([4, 4])
        c.beginPath()
        c.moveTo(dx, dy)
        c.lineTo(sx - 30, gy + 14)
        c.moveTo(dx, dy)
        c.lineTo(sx + 30, gy + 14)
        c.stroke()
        c.setLineDash([])
      }
      drone(c, dx, dy, t)
      if (once(mem, `ping${Math.floor(d / 3)}`, d > 0.3 && ph < 0.06)) {
        w.fl.add(sx + 50, gy - 150, "+10", MINT, 18, 1.1)
        w.sound.sfx("ping")
      }
    }
    const b = w.bot
    pose(b, 0, gy, 0.92)
    path(b, t, [
      [0.5, -80],
      [5.5, vw * 0.34],
    ])
    if (t > 6) b.look = 1
    b.expr = at<Face>(t, [
      [0, "idle"],
      [6, "focus"],
      [14.6, "wow"],
      [18, "focus"],
      [27.8, "determined"],
    ])
    show(st, w, b)
  },
}

const STEPS = [
  { at: 0.3, icon: "lock", label: "SSH", color: MINT },
  { at: 3.1, icon: "db", label: "database", color: CYAN },
  { at: 5.9, icon: "eye", label: "AIDE", color: VIOLET },
  { at: 8.7, icon: "ban", label: "fail2ban", color: AMBER },
  { at: 11.5, icon: "box", label: "/backup", color: "#7fe0ff" },
  { at: 14.3, icon: "scan", label: "rkhunter", color: PINK },
  { at: 17.1, icon: "gauge", label: "Lynis", color: MINT },
]

const harden: Shot = {
  id: "harden",
  ch: 4,
  dur: 23,
  rate: 1.05,
  tune: "arena",
  gives: PART.SHIELD,
  lines: [
    { at: 0.3, who: "log", text: "sshd · root login off · 3 attempts · idle users out after 5 minutes" },
    { at: 3.1, who: "log", text: "database · local machine only · strong passwords · test databases removed" },
    { at: 5.9, who: "log", text: "AIDE · baseline snapshot + daily integrity checks" },
    { at: 8.7, who: "log", text: "fail2ban · 3 failed SSH logins → banned for 1 hour" },
    { at: 11.5, who: "log", text: "backups · app code, database and configs, daily, into /backup" },
    { at: 14.3, who: "log", text: "sysctl · protection against IP spoofing and redirects · rkhunter first scan: clean" },
    { at: 17.1, who: "log", text: "Lynis hardening score · 64 → 70" },
    { at: 19.9, text: "Lock things down, but never lock out the scoring checks or your own team." },
  ],
  draw(st, w, t, mem) {
    const { c, vw } = st
    const gy = groundY(st)
    const wide = vw > 700
    bgArena(st, t, 0)
    dim(st, 0.3)
    const sx = wide ? vw * 0.56 : vw * 0.6
    const done = STEPS.filter((s) => t >= s.at).length
    dome(c, sx, gy - 4, Math.min(170, vw * 0.3), done / STEPS.length, t)
    server(c, sx, gy - 4, 0.95, t, { ports: true })
    const R = Math.min(vw * 0.36, 220)
    STEPS.forEach((s, i) => {
      const k = easeOut(seg(t, s.at, s.at + 0.6))
      if (k <= 0) return
      const ang = -Math.PI / 2 + (i - 3) * 0.36
      const x = sx + Math.cos(ang) * R * (0.6 + 0.4 * k)
      const y = gy - 96 + Math.sin(ang) * R * 0.78 * (0.6 + 0.4 * k)
      iconChip(c, x, y, wide ? 20 : 16, s.icon, s.color, k)
      const label = i === 6 ? (t > 19.2 ? "Lynis 64 → 70" : `Lynis ${Math.round(lerp(64, 70, easeOut(seg(t, 17.5, 19.2))))}`) : s.label
      c.save()
      c.globalAlpha = k
      txt(c, label, x, y + (wide ? 32 : 27), wide ? 10 : 9, s.color, { font: MONO, weight: 700 })
      c.restore()
      if (once(mem, `s${i}`, t >= s.at)) {
        w.sound.sfx("select")
        w.fx.burst(x, y, 14, s.color, { speed: 140, life: 0.5 })
      }
    })
    const b = w.bot
    pose(b, wide ? sx - 300 : vw * 0.17, gy, wide ? 0.85 : 0.62)
    b.look = 1
    b.expr = t > 19.9 ? "determined" : "focus"
    if (t < 19.9) {
      b.armF = 0.45 + 0.08 * Math.sin(t * 18)
      b.armB = 0.4 + 0.08 * Math.sin(t * 18 + 1.5)
      holo(c, b.x + 8 * b.s, gy - 92 * b.s, 54 * b.s, 26 * b.s, MINT, 0.85)
      for (let i = 0; i < 3; i++) {
        c.fillStyle = rgba(MINT, 0.6)
        c.fillRect(b.x + 14 * b.s, gy - 86 * b.s + i * 6 * b.s, (20 + ((i * 13 + Math.floor(t * 8)) % 22)) * b.s, 2 * b.s)
      }
    } else {
      b.parts |= PART.SHIELD
      b.shieldUp = easeOut(seg(t, 19.9, 20.6))
    }
    if (once(mem, "shield", t >= 19.9)) {
      w.sound.sfx("upgrade")
      w.fx.burst(b.x + 30 * b.s, gy - 70 * b.s, 40, MINT, { speed: 260, life: 0.8 })
    }
    show(st, w, b)
  },
}

const icdcEnd: Shot = {
  id: "icdc-end",
  ch: 4,
  dur: 17,
  rate: 1.15,
  tune: "arena",
  lines: [
    {
      at: 0.6,
      text: "From Donat's write-up: SSH locked down, fail2ban against brute force, AIDE watching for file changes, a clean rkhunter scan, and daily backups with a written restore plan.",
    },
    { at: 9.8, text: "The job was to keep the scored services online while securing them, working as a team." },
  ],
  draw(st, w, t) {
    const { c, vw, vh } = st
    const gy = groundY(st)
    const wide = vw > 700
    bgArena(st, t, 0)
    dim(st, 0.25)
    const sx = wide ? vw * 0.7 : vw * 0.66
    dome(c, sx, gy - 4, Math.min(160, vw * 0.3), 1, t)
    server(c, sx, gy - 4, 0.85, t, { ports: true })
    const CARDS: [string, string, string][] = [
      ["SSH", "root login off, 3 attempts, fail2ban bans for 1 hour", MINT],
      ["Files", "AIDE baseline with daily checks, rkhunter scan: clean", VIOLET],
      ["Backups", "daily, with a written restore plan", CYAN],
      ["Lynis", "hardening score 64 → 70", AMBER],
    ]
    CARDS.forEach(([title, body, col], i) => {
      const k = easeOut(seg(t, 0.8 + i * 0.7, 1.4 + i * 0.7))
      const cw = wide ? Math.min(250, vw * 0.27) : Math.min(320, vw * 0.84)
      const x = wide ? vw * 0.3 + (i % 2 ? cw / 2 + 8 : -cw / 2 - 8) : vw / 2
      const y = wide ? vh * 0.2 + Math.floor(i / 2) * 84 : vh * 0.1 + i * 70
      holoText(c, x, y + (1 - k) * 14, cw, title, body, col, k, 11.5)
    })
    const b = w.bot
    pose(b, wide ? vw * 0.44 : vw * 0.3, gy, 0.9)
    b.shieldUp = 0.6
    b.expr = "happy"
    b.look = 1
    show(st, w, b)
  },
}

// ---------------------------------------------------------------- chapter 5

const TOPICS = ["VLANs", "802.1Q trunks", "inter-VLAN routing", "ACLs", "DHCP", "DNS", "HTTP", "NTP", "SSH"]
const VLAN_COLS = [MINT, CYAN, VIOLET]

function rack(c: CanvasRenderingContext2D, x: number, y: number, t: number) {
  const w = 120
  const h = 150
  glow(c, x, y - h / 2, 140, CYAN, 0.12)
  rr(c, x - w / 2, y - h, w, h, 6)
  c.fillStyle = "#0a1718"
  c.fill()
  c.strokeStyle = rgba(CYAN, 0.35)
  c.lineWidth = 1.2
  c.stroke()
  for (let u = 0; u < 4; u++) {
    const uy = y - h + 12 + u * 34
    rr(c, x - w / 2 + 8, uy, w - 16, 24, 3)
    c.fillStyle = "#0f2224"
    c.fill()
    for (let p = 0; p < 8; p++) {
      const px = x - w / 2 + 14 + p * 12
      c.fillStyle = "#04090a"
      c.fillRect(px, uy + 8, 8, 7)
      const on = Math.sin(t * (3 + p) + u * 2 + p) > -0.3
      c.fillStyle = on ? VLAN_COLS[(p + u) % 3] : "#16302f"
      c.fillRect(px + 2, uy + 4, 4, 2)
    }
  }
  c.lineWidth = 2
  for (let k = 0; k < 6; k++) {
    c.strokeStyle = rgba(VLAN_COLS[k % 3], 0.75)
    c.beginPath()
    const px = x - w / 2 + 18 + k * 17
    c.moveTo(px, y - h + 30)
    c.bezierCurveTo(px, y - h + 70, px + 20, y - 40, px - 30 - k * 8, y + 4)
    c.stroke()
  }
  txt(c, "SWITCH · ROUTER", x, y - h - 12, 9, rgba(CYAN, 0.8), { font: MONO, weight: 700, spacing: 1 })
}

const lab: Shot = {
  id: "lab",
  ch: 5,
  dur: 31,
  tune: "lab",
  gives: PART.DISH,
  lines: [
    { at: 0.8, text: "Fall 2026: semester three, in progress right now." },
    { at: 5.8, text: "NSSA.241, Intro to Routing and Switching: a Cisco Packet Tracer lab every week." },
    { at: 12.4, who: "log", text: "VLANs · 802.1Q trunks · inter-VLAN routing · ACLs · DHCP · DNS · HTTP · NTP · SSH" },
    { at: 19, text: "Alongside it: Task Automation, Web & Mobile I, Digital Design, Public Speaking and the second-year seminar." },
    { at: 26.4, who: "dk", text: "Antenna upgraded. Let's move some frames." },
  ],
  draw(st, w, t, mem) {
    const { c, vw } = st
    const gy = groundY(st)
    camera(st, w, lerp(1.06, 1, easeInOut(seg(t, 0, 8))), vw / 2, gy - 120)
    bgLab(st, t)
    const rx = vw * 0.68
    rack(c, rx, gy - 2, t)
    const out = seg(t, 25, 26)
    TOPICS.forEach((tp, i) => {
      const k = easeOut(seg(t, 12.6 + i * 0.55, 13.2 + i * 0.55))
      if (k <= 0 || out >= 1) return
      const ang = -Math.PI * (0.92 - (i / (TOPICS.length - 1)) * 0.84)
      const x = rx + Math.cos(ang) * Math.min(vw * 0.3, 250)
      const y = gy - 190 + Math.sin(ang) * 120 + Math.sin(t * 1.5 + i) * 3
      pill(c, x, y, tp, [MINT, CYAN, VIOLET][i % 3], k * (1 - out), vw < 640 ? 9 : 10.5)
    })
    const b = w.bot
    pose(b, 0, gy, 0.92)
    path(b, t, [
      [0.4, -80],
      [5, vw * 0.3],
    ])
    if (t > 5) b.look = 1
    b.lookY = t > 12.4 && t < 19 ? -0.6 : 0
    const dk = seg(t, 23.8, 25)
    if (t >= 25) b.parts |= PART.DISH
    else if (dk > 0) {
      const hx = b.x
      const hy = lerp(-40, gy - 140 * b.s, easeIn(dk))
      c.save()
      c.translate(hx, hy)
      c.rotate(-0.55 + (1 - dk) * 3)
      c.fillStyle = "#e9eff6"
      c.beginPath()
      c.ellipse(0, 0, 11, 5, 0, 0, Math.PI)
      c.closePath()
      c.fill()
      c.restore()
    }
    if (once(mem, "dish", t >= 25)) {
      w.sound.sfx("upgrade")
      w.fx.burst(b.x, gy - 150 * b.s, 30, CYAN, { speed: 200, life: 0.7 })
    }
    b.expr = at<Face>(t, [
      [0, "idle"],
      [5.5, "focus"],
      [12.4, "wow"],
      [16, "focus"],
      [25, "happy"],
    ])
    show(st, w, b)
  },
}

const PINS = [
  { x: 0.24, y: 0.34, kind: 0 },
  { x: 0.62, y: 0.26, kind: 1 },
  { x: 0.44, y: 0.68, kind: 2 },
  { x: 0.8, y: 0.6, kind: 0 },
  { x: 0.14, y: 0.76, kind: 2 },
  { x: 0.7, y: 0.86, kind: 1 },
]
const PIN_COLS = [AMBER, MINT, CYAN]
const PIN_NAMES = ["pothole", "trash", "street lighting"]

function pinIcon(c: CanvasRenderingContext2D, x: number, y: number, kind: number) {
  c.strokeStyle = "#04121a"
  c.fillStyle = "#04121a"
  c.lineWidth = 1.6
  c.lineCap = "round"
  c.beginPath()
  if (kind === 0) {
    c.ellipse(x, y, 5.5, 3, 0, 0, TAU)
    c.moveTo(x - 2, y - 3)
    c.lineTo(x + 1, y - 6)
    c.moveTo(x + 2, y + 3)
    c.lineTo(x + 5, y + 5)
    c.stroke()
  } else if (kind === 1) {
    c.rect(x - 4, y - 3, 8, 8)
    c.moveTo(x - 5.5, y - 4.5)
    c.lineTo(x + 5.5, y - 4.5)
    c.moveTo(x - 1.5, y - 6.5)
    c.lineTo(x + 1.5, y - 6.5)
    c.stroke()
  } else {
    c.moveTo(x - 2, y + 6)
    c.lineTo(x - 2, y - 4)
    c.quadraticCurveTo(x - 2, y - 7, x + 3, y - 6)
    c.stroke()
    c.beginPath()
    c.arc(x + 4, y - 4, 2.2, 0, TAU)
    c.fill()
  }
}

const fixks: Shot = {
  id: "fixks",
  ch: 5,
  dur: 19,
  rate: 1.2,
  tune: "lab",
  lines: [
    { at: 0.6, text: "Also this semester: FixKS, a course project." },
    { at: 4.6, text: "A web app where citizens in Kosovo report neighbourhood problems, like potholes, trash and broken street lighting, and follow the status of each report." },
    { at: 13.6, who: "log", text: "FixKS · status: design and planning" },
  ],
  draw(st, w, t, mem) {
    const { c, vw, vh } = st
    const gy = groundY(st)
    c.fillStyle = "#0a2342"
    c.fillRect(-60, -60, vw + 120, vh + 120)
    c.strokeStyle = "rgba(160,210,255,0.07)"
    c.lineWidth = 1
    c.beginPath()
    for (let x = 0; x < vw; x += 20) {
      c.moveTo(x, 0)
      c.lineTo(x, vh)
    }
    for (let y = 0; y < vh; y += 20) {
      c.moveTo(0, y)
      c.lineTo(vw, y)
    }
    c.stroke()
    const mw = Math.min(vw * 0.86, 640)
    const mh = Math.min(vh * 0.5, 320)
    const mx = vw / 2 - mw / 2
    const my = vh * 0.16
    const draw = easeInOut(seg(t, 0.2, 3.2))
    c.save()
    c.beginPath()
    c.rect(mx - 4, my - 4, (mw + 8) * draw, mh + 8)
    c.clip()
    c.strokeStyle = "rgba(190,225,255,0.55)"
    c.lineWidth = 1.4
    c.strokeRect(mx, my, mw, mh)
    c.lineWidth = 6
    c.strokeStyle = "rgba(190,225,255,0.22)"
    c.beginPath()
    ;[0.3, 0.62].forEach((f) => {
      c.moveTo(mx, my + mh * f)
      c.lineTo(mx + mw, my + mh * f)
    })
    ;[0.22, 0.5, 0.78].forEach((f) => {
      c.moveTo(mx + mw * f, my)
      c.lineTo(mx + mw * f, my + mh)
    })
    c.moveTo(mx, my + mh)
    c.quadraticCurveTo(mx + mw * 0.4, my + mh * 0.75, mx + mw, my + mh * 0.9)
    c.stroke()
    c.restore()
    txt(c, "FixKS", mx + 10, my - 14, 13, "#e6f2ff", { font: MONO, weight: 800, align: "left", spacing: 1 })
    txt(c, "blueprint", mx + mw - 6, my - 14, 10, "rgba(190,225,255,0.6)", { font: MONO, align: "right" })
    PINS.forEach((p, i) => {
      const k = seg(t, 5 + i * 0.7, 5.5 + i * 0.7)
      if (k <= 0) return
      const x = mx + p.x * mw
      const y = my + p.y * mh - (1 - easeOut(k)) * 60
      const col = PIN_COLS[p.kind]
      glow(c, x, y - 14, 30, col, 0.4)
      c.fillStyle = col
      c.beginPath()
      c.arc(x, y - 18, 11, Math.PI * 0.85, Math.PI * 2.15)
      c.lineTo(x, y)
      c.closePath()
      c.fill()
      pinIcon(c, x, y - 18, p.kind)
      const sk = seg(t, 9 + i * 0.4, 9.5 + i * 0.4)
      if (sk > 0) {
        c.save()
        c.globalAlpha = sk
        rr(c, x + 12, y - 30, 40, 14, 7)
        c.fillStyle = "rgba(4,16,30,0.85)"
        c.fill()
        c.strokeStyle = rgba(col, 0.7)
        c.lineWidth = 1
        c.stroke()
        for (let d = 0; d < 3; d++) {
          c.fillStyle = d <= Math.floor(t * 1.5 + i) % 3 ? col : "rgba(255,255,255,0.2)"
          c.beginPath()
          c.arc(x + 21 + d * 9, y - 23, 2.4, 0, TAU)
          c.fill()
        }
        c.restore()
      }
      if (once(mem, `pin${i}`, k >= 1)) w.sound.sfx("tick")
    })
    const lk = easeOut(seg(t, 8, 9))
    if (lk > 0)
      PIN_NAMES.forEach((n, i) => {
        const lx = vw / 2 + (i - 1) * Math.min(150, vw * 0.3)
        c.save()
        c.globalAlpha = lk
        c.fillStyle = PIN_COLS[i]
        c.beginPath()
        c.arc(lx - 40, my + mh + 26, 5, 0, TAU)
        c.fill()
        txt(c, n, lx - 30, my + mh + 26.5, 11, "#d8e8fb", { font: MONO, weight: 600, align: "left" })
        c.restore()
      })
    const sk = seg(t, 13.6, 14)
    if (sk > 0) {
      c.save()
      c.translate(vw / 2 + mw * 0.22, my + mh * 0.5)
      c.rotate(-0.14)
      const s = lerp(2, 1, easeOut(sk)) * Math.min(1, vw / 460)
      c.scale(s, s)
      c.globalAlpha = sk
      rr(c, -128, -24, 256, 48, 6)
      c.fillStyle = "rgba(10,35,66,0.85)"
      c.fill()
      c.strokeStyle = "#e6f2ff"
      c.lineWidth = 2.5
      c.setLineDash([7, 4])
      c.stroke()
      c.setLineDash([])
      txt(c, "DESIGN & PLANNING", 0, 1, 15, "#e6f2ff", { font: MONO, weight: 800, spacing: 2 })
      c.restore()
    }
    if (once(mem, "stamp", t >= 14)) {
      w.sound.sfx("land")
      w.shake = Math.max(w.shake, 4)
    }
    const b = w.bot
    pose(b, vw < 640 ? vw * 0.18 : vw * 0.1, gy + 4, vw < 640 ? 0.55 : 0.72)
    b.look = 1
    b.lookY = -0.5
    b.expr = t > 13.6 ? "happy" : "focus"
    show(st, w, b)
  },
}

// ---------------------------------------------------------------- chapter 6

const LEARN = ["AWS Cloud Practitioner", "Terraform", "Log monitoring and alerting", "CCNA"]

const next: Shot = {
  id: "next",
  ch: 6,
  dur: 31,
  tune: "sky",
  gives: PART.JETS,
  lines: [
    { at: 0.8, text: "What's next? Fall 2027: a co-op, required for the degree." },
    { at: 6.8, text: "The next step Donat is aiming for: an entry co-op in IT or cloud, such as sysadmin, support, NOC/SOC or a DevOps internship." },
    { at: 15.2, text: "Learning next: AWS Cloud Practitioner, Terraform, log monitoring and alerting, and CCNA." },
    { at: 22.6, who: "dk", text: "Rocket boots online. Up we go!" },
    { at: 27, text: "Steer through the clouds and collect what's next.", auto: "Next: up through the clouds, collecting what's next." },
  ],
  draw(st, w, t, mem) {
    const { c, vw, vh } = st
    const gy = groundY(st)
    const lift = easeIn(seg(t, 28, 31))
    bgSky(st, t, 0.04 + seg(t, 0, 31) * 0.08)
    cloudLayer(st, t * 8, 51, 5, 260, 0.45, "#f5c4b8", 0.3)
    c.fillStyle = "#1b1838"
    c.beginPath()
    c.moveTo(-60, vh + 60)
    c.lineTo(-60, gy + 30)
    c.quadraticCurveTo(vw / 2, gy - 40, vw + 60, gy + 30)
    c.lineTo(vw + 60, vh + 60)
    c.closePath()
    c.fill()
    c.strokeStyle = rgba("#ffb07a", 0.35)
    c.lineWidth = 1.5
    c.beginPath()
    c.moveTo(-60, gy + 30)
    c.quadraticCurveTo(vw / 2, gy - 40, vw + 60, gy + 30)
    c.stroke()
    LEARN.forEach((l, i) => {
      const k = easeOut(seg(t, 15.4 + i * 0.8, 16.2 + i * 0.8)) * (1 - seg(t, 26, 27))
      if (k <= 0) return
      const x = vw * (vw < 640 ? 0.5 : [0.2, 0.4, 0.62, 0.82][i])
      const y = vw < 640 ? vh * (0.12 + i * 0.09) : vh * (0.2 + (i % 2) * 0.1)
      glow(c, x, y, 50, [AMBER, VIOLET, CYAN, "#7fe0ff"][i], 0.5 * k)
      pill(c, x, y + Math.sin(t * 2 + i) * 4, l, [AMBER, VIOLET, CYAN, "#7fe0ff"][i], k, vw < 640 ? 10 : 11)
    })
    const b = w.bot
    pose(b, vw / 2, gy - 5 - lift * (vh + 200), 0.95)
    b.gy = gy - 5
    b.lookY = t > 2 && t < 20 ? -1 : 0
    if (t >= 21.2) b.parts |= PART.JETS
    if (once(mem, "boots", t >= 21.2)) {
      w.sound.sfx("upgrade")
      w.fx.burst(b.x, gy - 5, 40, AMBER, { speed: 220, life: 0.8 })
    }
    b.squash = t > 26.5 && t < 28 ? seg(t, 26.5, 27.6) * 0.6 : t >= 28 && t < 28.4 ? -0.5 : 0
    b.jet = t > 22 ? (t > 28 ? 1 : 0.25 + 0.15 * Math.sin(t * 12)) : 0
    b.expr = at<Face>(t, [
      [0, "idle"],
      [2, "wow"],
      [7, "focus"],
      [15.2, "wow"],
      [21.2, "happy"],
      [26.5, "determined"],
    ])
    if (once(mem, "launch", t >= 28)) {
      w.sound.sfx("whoosh")
      w.shake = Math.max(w.shake, 6)
      w.fx.burst(b.x, gy - 5, 50, AMBER, { speed: 260, g: 300, life: 0.9 })
    }
    show(st, w, b)
  },
}

function finaleDraw(st: Stage, w: World, t: number, mem: Mem) {
  const { c, vw, vh } = st
  const gy = groundY(st)
  camera(st, w, lerp(1.12, 1, easeInOut(seg(t, 0, 26))), vw / 2, gy - 120)
  bgSky(st, t, 0.97, vh * 0.5)
  const mx = vw * 0.74
  const peak = vh * 0.38
  const mg = c.createLinearGradient(0, peak, 0, gy + 40)
  mg.addColorStop(0, "#8d7bb8")
  mg.addColorStop(1, "#4a3f72")
  c.fillStyle = mg
  c.beginPath()
  c.moveTo(mx - vw * 0.5, gy + 40)
  c.lineTo(mx - 40, peak + 40)
  c.lineTo(mx, peak)
  c.lineTo(mx + 46, peak + 50)
  c.lineTo(mx + vw * 0.5, gy + 40)
  c.closePath()
  c.fill()
  c.fillStyle = "rgba(255,226,190,0.55)"
  c.beginPath()
  c.moveTo(mx, peak)
  c.lineTo(mx + 46, peak + 50)
  c.lineTo(mx + 30, peak + 60)
  c.lineTo(mx + 6, peak + 30)
  c.closePath()
  c.fill()
  const sp = easeOut(seg(t, 1, 3))
  if (sp > 0) {
    c.fillStyle = "#e6ecf8"
    c.fillRect(mx - 2.5, peak - 70 * sp, 5, 70 * sp)
    const pulse = 0.7 + 0.3 * Math.sin(t * 3)
    glow(c, mx, peak - 74 * sp, 70, MINT, 0.6 * sp * pulse)
    glow(c, mx, peak - 74 * sp, 24, "#ffffff", 0.8 * sp)
    c.save()
    c.globalAlpha = sp
    c.font = `800 15px ${MONO}`
    const tw = c.measureText("CLOUD SECURITY ENGINEER").width
    const lx = Math.min(mx, vw - tw / 2 - 14)
    txt(c, "long term", lx, peak - 120, 10, "#ffe2b0", { font: MONO, weight: 600, spacing: 2 })
    txt(c, "CLOUD SECURITY ENGINEER", lx, peak - 101, 15, "#ffffff", { font: MONO, weight: 800 })
    c.restore()
  }
  for (let i = 0; i < 9; i++) {
    const cw = 300 + (i % 3) * 40
    const x = (i / 8) * vw * 1.2 - vw * 0.1 + Math.sin(t * 0.15 + i) * 12
    const y = gy + 30 + (i % 3) * 16
    c.drawImage(cloudSprite(700 + i, cw, Math.round(cw * 0.42), st.px, "#ffc99a"), x - cw / 2, y - cw * 0.21, cw, cw * 0.42)
  }
  const fg = c.createLinearGradient(0, gy + 50, 0, vh)
  fg.addColorStop(0, "rgba(255,214,170,0)")
  fg.addColorStop(0.4, "#ffd6aa")
  fg.addColorStop(1, "#f7c08f")
  c.fillStyle = fg
  c.fillRect(-60, gy + 50, vw + 120, vh - gy + 60)
  const b = w.bot
  const bx = vw * 0.34
  c.drawImage(cloudSprite(777, 230, 96, st.px, "#ffc99a"), bx - 115, gy - 22, 230, 96)
  const land = easeOut(seg(t, 0, 3))
  const pk = easeOut(seg(t, 6, 9.5))
  if (pk > 0) {
    c.save()
    c.strokeStyle = rgba(MINT, 0.8)
    c.lineWidth = 2.5
    c.setLineDash([2, 10])
    c.lineDashOffset = -t * 20
    c.beginPath()
    const ex = lerp(bx + 40, mx - 4, pk)
    const ey = lerp(gy - 30, peak + 4, pk)
    c.moveTo(bx + 40, gy - 30)
    c.quadraticCurveTo(lerp(bx + 40, (bx + mx) / 2, pk), lerp(gy - 30, peak - 60, pk), ex, ey)
    c.stroke()
    c.restore()
  }
  pose(b, bx, lerp(-120, gy - 6, land), 0.95)
  b.gy = gy - 6
  b.jet = t < 3 ? 0.6 : 0
  b.squash = t > 3 && t < 3.4 ? Math.sin(seg(t, 3, 3.4) * Math.PI) * 0.5 : 0
  b.look = t < 12.4 || t > 18 ? 1 : 0
  b.lookY = t < 12.4 ? -0.5 : 0
  b.expr = at<Face>(t, [
    [0, "determined"],
    [3.2, "wow"],
    [6, "idle"],
    [12.4, "happy"],
    [18, "idle"],
    [25, "happy"],
  ])
  if (t > 12.4 && t < 16) {
    b.wave = 1
    b.armF = 0.9
  }
  show(st, w, b)
  if (once(mem, "land", t > 3)) w.sound.sfx("land")
}

const finale: Shot = {
  id: "finale",
  ch: 6,
  dur: 31,
  tune: "end",
  lines: [
    { at: 1, text: "Long term: cloud security engineer." },
    { at: 6, text: "Right now: building a Linux homelab, cloud projects and certifications." },
    { at: 12.4, who: "dk", text: "Still a long way up. I'm not done upgrading." },
    { at: 18.4, text: "This story is a living CV. It gets a new chapter every semester." },
    { at: 25, who: "log", text: "to be continued" },
  ],
  draw: finaleDraw,
}

// the closing frame behind the end card keeps the finale running quietly
export function drawEnd(st: Stage, w: World, t: number, mem: Mem) {
  finaleDraw(st, w, 31 + t, mem)
}

// ---------------------------------------------------------------- the whole story

const game = (id: string, ch: number, tune: string, make: (w: World) => Game): Shot => ({ id, ch, dur: 0, tune, game: make, draw: () => undefined })

export function buildShots(): Shot[] {
  return [
    prologue,
    card(1, "dawn", (st, t) => bgDigital(st, t, 0.4)),
    school,
    game("g-catch", 1, "play", (w) => new CodeCatch(w)),
    upgrade("up-code", 1, PART.CODE, "Scripting chip", "JavaScript · Python · PHP", [{ at: 2.4, text: "Basics installed. Next stop: university." }], "dawn", (st, t) => bgDigital(st, t, 0.5)),
    card(2, "campus", (st, t) => bgCampus(st, t, t * 20, 0.3)),
    campus,
    game("g-run", 2, "run", (w) => new SemesterRun(w)),
    sem1,
    card(3, "night", (st, t) => bgNight(st, t)),
    spring,
    choice,
    plan,
    game("g-stack", 3, "stack", (w) => new StudyStack(w)),
    upgrade("up-linux", 3, PART.LINUX, "Linux core", "17-day plan · 3 phases", [{ at: 2.4, text: "Day 17: rest before the day. Then, the competition." }], "night", (st, t) => bgNight(st, t)),
    card(4, "arena", (st, t) => bgArena(st, t, 0)),
    arena,
    harden,
    game("g-defend", 4, "battle", (w) => new HoldTheLine(w)),
    icdcEnd,
    card(5, "lab", (st, t) => bgLab(st, t)),
    lab,
    game("g-vlan", 5, "route", (w) => new VlanSwitch(w)),
    fixks,
    card(6, "sky", (st, t) => bgSky(st, t, 0.05)),
    next,
    game("g-climb", 6, "climb", (w) => new CloudClimb(w)),
    finale,
  ]
}

// the robot parts DK-01 has collected before shot i
export function partsAt(shots: Shot[], i: number): number {
  let p = 0
  for (let k = 0; k < i && k < shots.length; k++) p |= shots[k].gives ?? 0
  return p
}

export function patchesAt(shots: Shot[], i: number): number {
  const k = shots.findIndex((s) => s.id === "sem1")
  return k >= 0 && i > k ? 7 : 0
}

