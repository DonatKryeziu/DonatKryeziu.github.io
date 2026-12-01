// DK-OS Story Mode mini-games. Each one is short and cannot be lost (mistakes only cost
// time), works with a mouse, a finger or the keyboard, and can be played by DK-01 itself.
// They are playful illustrations of each chapter, not records of real events.

import {
  AMBER,
  CYAN,
  Game,
  IO,
  MINT,
  MONO,
  PATCH_COLORS,
  PINK,
  RED,
  Stage,
  TAU,
  VIOLET,
  angDiff,
  clamp,
  drawBot,
  glow,
  groundY,
  lerp,
  mix,
  pose,
  rgba,
  rr,
  shade,
  txt,
} from "./dkos-story-kit"
import { PHASE_COLORS, bgArena, bgCampus, bgDigital, bgLab, bgNight, bgSky, cloudLayer, cloudSprite, hexBadge, phaseOf, server } from "./dkos-story-bg"

// ---------------------------------------------------------------- 1 · Code Catch

const LANGS = [
  { label: "JS", name: "JavaScript", bg: "#f7df1e", fg: "#17150a" },
  { label: "PY", name: "Python", bg: "#3776ab", fg: "#ffd43b" },
  { label: "PHP", name: "PHP", bg: "#777bb4", fg: "#ffffff" },
]
const CATCH_GOAL = 5
const GOLD = "#ffd86b"

interface Tok {
  x: number
  y: number
  vy: number
  kind: number
  rot: number
  vr: number
  dead: boolean
}

export class CodeCatch extends Game {
  readonly id = "catch"
  readonly hint = "Move with the mouse, a finger or ← →. Catch JavaScript, Python and PHP. Dodge the bugs."
  private toks: Tok[] = []
  private meters = [0, 0, 0]
  private x = -1
  private vx = 0
  private walk = 0
  private face = 1
  private spawnT = 0.5
  private stun = 0
  private combo = 0
  private caught = 0
  private bugs = 0

  update(st: Stage, io: IO, dt: number) {
    this.t += dt
    const gy = groundY(st)
    if (this.x < 0) this.x = st.vw / 2
    this.stun = Math.max(0, this.stun - dt)
    if (!this.done) {
      this.spawnT -= dt
      if (this.spawnT <= 0) {
        this.spawn(st)
        this.spawnT = lerp(0.5, 0.33, clamp(this.t / 24)) * (0.75 + Math.random() * 0.5)
      }
    }
    let target = this.x
    if (io.auto) target = this.ai(st)
    else if (io.left || io.right) target = this.x + (io.right ? 1 : -1) * 100
    else if (io.pointer) target = io.px
    const maxV = this.stun > 0 ? 170 : 1000
    this.vx = clamp((target - this.x) * 13, -maxV, maxV)
    const nx = clamp(this.x + this.vx * dt, 26, st.vw - 26)
    this.walk += Math.abs(nx - this.x) * 0.1
    if (Math.abs(this.vx) > 30) this.face = Math.sign(this.vx)
    this.x = nx
    const top = gy - 106
    const bot = gy - 44
    for (const k of this.toks) {
      k.y += k.vy * dt
      k.rot += k.vr * dt
      if (k.dead) continue
      if (!this.done && k.y > top && k.y < bot && Math.abs(k.x - this.x) < 36) {
        k.dead = true
        if (k.kind === 3) this.hitBug(k)
        else if (k.kind === 4) this.catchGold(k)
        else this.catchTok(k)
      } else if (k.y > st.vh + 40) k.dead = true
    }
    this.toks = this.toks.filter((k) => !k.dead)
    if (!this.done && this.meters.every((m) => m >= CATCH_GOAL)) {
      this.done = true
      this.w.flash = 0.6
      this.w.sound.sfx("win")
      this.w.fx.burst(this.x, gy - 80, 50, MINT, { speed: 300, life: 1, g: 200 })
      this.w.fl.add(this.x, gy - 150, "ALL CAUGHT", MINT, 20, 1.6)
    }
    if (!this.done && this.t > 75) this.finish()
  }

  private spawn(st: Stage) {
    let kind = 3
    if (Math.random() > 0.24 || this.t < 2) {
      const wts = this.meters.map((m) => Math.max(0, CATCH_GOAL - m) + 0.6)
      let r = Math.random() * wts.reduce((a, b) => a + b, 0)
      kind = 0
      while (kind < 2 && r > wts[kind]) r -= wts[kind++]
      // now and then a golden token: one of each language at once
      if (this.t > 3 && Math.random() < 0.08) kind = 4
    }
    this.toks.push({
      x: 40 + Math.random() * (st.vw - 80),
      y: -30,
      vy: lerp(185, 270, Math.random()) + this.t * 2.2,
      kind,
      rot: (Math.random() - 0.5) * 0.6,
      vr: (Math.random() - 0.5) * 1.6,
      dead: false,
    })
  }

  private catchTok(k: Tok) {
    const L = LANGS[k.kind]
    const full = this.meters[k.kind] >= CATCH_GOAL
    if (!full) this.meters[k.kind]++
    this.caught++
    this.combo++
    this.w.sound.sfx("coin", Math.min(12, this.combo))
    this.w.fx.burst(k.x, k.y, 16, L.bg, { speed: 170, life: 0.6 })
    this.w.fl.add(k.x, k.y - 20, full ? "+1" : `+1 ${L.name}`, L.bg, 14, 1)
  }

  private catchGold(k: Tok) {
    this.meters = this.meters.map((m) => Math.min(CATCH_GOAL, m + 1))
    this.caught++
    this.combo += 2
    this.w.flash = Math.max(this.w.flash, 0.35)
    this.w.sound.sfx("perfect")
    this.w.fx.burst(k.x, k.y, 40, GOLD, { speed: 280, life: 0.9 })
    this.w.fl.add(k.x, k.y - 22, "{ } +1 EACH", GOLD, 16, 1.3)
  }

  private hitBug(k: Tok) {
    this.stun = 0.7
    this.combo = 0
    this.bugs++
    this.w.shake = Math.max(this.w.shake, 6)
    this.w.sound.sfx("hit")
    this.w.fx.burst(k.x, k.y, 20, RED, { speed: 200, life: 0.6 })
    this.w.fl.add(k.x, k.y - 22, "BUG!", RED, 16, 1)
  }

  private ai(st: Stage): number {
    const catchY = groundY(st) - 80
    let best: Tok | null = null
    let bestT = 1e9
    for (const k of this.toks) {
      if (k.kind === 3 || k.y > catchY || this.meters[k.kind] >= CATCH_GOAL) continue
      const T = (catchY - k.y) / k.vy
      if (Math.abs(k.x - this.x) / 760 > T + 0.05) continue
      const bugNear = this.toks.some((b) => b.kind === 3 && b.y < catchY && Math.abs(b.x - k.x) < 44 && Math.abs((catchY - b.y) / b.vy - T) < 0.35)
      if (!bugNear && T < bestT) {
        bestT = T
        best = k
      }
    }
    let target = best ? best.x : st.vw / 2
    for (const b of this.toks) {
      if (b.kind !== 3) continue
      const T = (catchY - b.y) / b.vy
      if (T > 0 && T < 0.45 && Math.abs(b.x - target) < 46) target = b.x + (target >= b.x ? 64 : -64)
    }
    return clamp(target, 30, st.vw - 30)
  }

  draw(st: Stage) {
    const { c } = st
    const gy = groundY(st)
    bgDigital(st, st.t, 1.4, 0.45)
    for (const k of this.toks) {
      if (k.kind !== 3) {
        const col = k.kind === 4 ? GOLD : LANGS[k.kind].bg
        const g = c.createLinearGradient(k.x, k.y - 70, k.x, k.y)
        g.addColorStop(0, rgba(col, 0))
        g.addColorStop(1, rgba(col, 0.3))
        c.fillStyle = g
        c.fillRect(k.x - 3, k.y - 70, 6, 60)
      }
      c.save()
      c.translate(k.x, k.y)
      c.rotate(k.rot)
      if (k.kind === 3) this.drawBug(c, st)
      else if (k.kind === 4) {
        glow(c, 0, 0, 46 + Math.sin(st.t * 9) * 5, GOLD, 0.6)
        rr(c, -17, -17, 34, 34, 9)
        const gg = c.createLinearGradient(0, -17, 0, 17)
        gg.addColorStop(0, "#fff7cf")
        gg.addColorStop(1, "#f2b03a")
        c.fillStyle = gg
        c.fill()
        c.strokeStyle = "#ffffff"
        c.lineWidth = 1.6
        c.stroke()
        txt(c, "{ }", 0, 1, 13, "#4a2e00", { font: MONO, weight: 800 })
      } else {
        const L = LANGS[k.kind]
        if (!st.lite) glow(c, 0, 0, 36, L.bg, 0.45)
        rr(c, -16, -16, 32, 32, 8)
        c.fillStyle = L.bg
        c.fill()
        c.strokeStyle = "rgba(255,255,255,0.6)"
        c.lineWidth = 1.2
        c.stroke()
        txt(c, L.label, 0, 1, L.label.length > 2 ? 11 : 13, L.fg, { font: MONO, weight: 800 })
      }
      c.restore()
    }
    const b = this.w.bot
    pose(b, this.x, gy, 0.66)
    b.face = this.face
    b.walk = this.walk
    b.moving = Math.abs(this.vx) > 30 ? 1 : 0
    b.armF = b.armB = this.done ? 1 : 0.85
    b.expr = this.stun > 0 ? "sad" : this.done || this.combo >= 3 ? "happy" : "focus"
    b.lookY = -1
    b.tilt = clamp(this.vx / 2400, -0.12, 0.12)
    drawBot(c, b, st.t, st.lite)
    if (this.stun > 0) {
      for (let i = 0; i < 3; i++) {
        const a = st.t * 6 + (i * TAU) / 3
        glow(c, this.x + Math.cos(a) * 26, gy - 104 + Math.sin(a) * 6, 8, AMBER, 0.9)
      }
    }
  }

  private drawBug(c: CanvasRenderingContext2D, st: Stage) {
    if (!st.lite) glow(c, 0, 0, 30, RED, 0.5)
    c.strokeStyle = "#ff8fa3"
    c.lineWidth = 1.6
    c.lineCap = "round"
    c.beginPath()
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const ly = -4 + i * 5
        c.moveTo(s * 7, ly)
        c.lineTo(s * 13, ly - 2 + Math.sin(st.t * 18 + i + s) * 2)
      }
    c.moveTo(-2, -13)
    c.lineTo(-6, -19)
    c.moveTo(2, -13)
    c.lineTo(6, -19)
    c.stroke()
    c.fillStyle = "#ff3d5e"
    c.beginPath()
    c.ellipse(0, 2, 9, 11, 0, 0, TAU)
    c.fill()
    c.strokeStyle = "rgba(60,0,10,0.6)"
    c.beginPath()
    c.moveTo(0, -8)
    c.lineTo(0, 13)
    c.stroke()
    c.fillStyle = "#c81e40"
    c.beginPath()
    c.arc(0, -10, 5, 0, TAU)
    c.fill()
    c.fillStyle = "#fff"
    c.fillRect(-3, -12, 2, 2)
    c.fillRect(1, -12, 2, 2)
  }

  hud() {
    return LANGS.map(
      (l, i) =>
        `<div class="sg-meter"><span>${l.name}</span><i><u style="width:${(Math.min(this.meters[i], CATCH_GOAL) / CATCH_GOAL) * 100}%;background:${l.bg}"></u></i><b>${this.meters[i]}/${CATCH_GOAL}</b></div>`,
    ).join("")
  }
  progress() {
    return this.meters.reduce((a, m) => a + Math.min(m, CATCH_GOAL), 0) / (CATCH_GOAL * 3)
  }
  summary() {
    return `${this.caught} pieces of code caught, ${this.bugs} ${this.bugs === 1 ? "bug" : "bugs"} hit`
  }
  rank() {
    return this.bugs === 0 ? "S" : this.bugs <= 2 ? "A" : "B"
  }
  finish() {
    this.meters = [CATCH_GOAL, CATCH_GOAL, CATCH_GOAL]
    this.done = true
  }
}

// ---------------------------------------------------------------- 2 · Semester Run

export const FALL25: [string, string, string][] = [
  ["GCIS", "123", "Software Dev & Problem Solving I"],
  ["NSSA", "102", "Computer Systems Concepts"],
  ["NSSA", "LAB", "Computer Systems Concepts Lab"],
  ["MATH", "131", "Discrete Mathematics"],
  ["UWRT", "150", "FYW: Writing Seminar"],
  ["VISL", "100", "Introduction to Visual Arts"],
  ["YOPS", "10", "RIT 365: RIT Connections"],
]

interface Obs {
  x: number
  w: number
  h: number
  hit: boolean
}
interface Bdg {
  x: number
  y: number
  idx: number
  gone: boolean
  ph: number
}

export class SemesterRun extends Game {
  readonly id = "run"
  readonly hint = "Tap, click or press Space to jump, and again in the air for a double jump. Collect all seven classes."
  private scroll = 0
  private speed = 320
  private y = 0
  private vy = 0
  private jumps = 0
  private obs: Obs[] = []
  private bdg: Bdg[] = []
  private queue = [0, 1, 2, 3, 4, 5, 6]
  private got: number[] = []
  private gap = 0.8
  private stumble = 0
  private inv = 0
  private pat = 0
  private walk = 0
  private hits = 0

  update(st: Stage, io: IO, dt: number) {
    this.t += dt
    const gy = groundY(st)
    const rx = st.vw * 0.26
    this.stumble = Math.max(0, this.stumble - dt)
    this.inv = Math.max(0, this.inv - dt)
    const target = this.stumble > 0 ? 160 : lerp(320, 410, clamp(this.t / 28))
    this.speed = lerp(this.speed, target, Math.min(1, dt * (this.stumble > 0 ? 8 : 2)))
    const dx = this.speed * dt
    this.scroll += dx
    this.walk += dx * 0.085
    const jump = io.auto ? this.aiJump(st, rx) : io.tap
    if (jump && this.jumps < 2) {
      this.vy = this.jumps === 0 ? 820 : 690
      this.jumps++
      this.w.sound.sfx("jump")
      if (this.jumps === 2) this.w.fx.burst(rx, gy - this.y, 12, CYAN, { speed: 110, angle: Math.PI / 2, spread: 1.8, life: 0.45 })
    }
    this.vy -= 2400 * dt
    this.y += this.vy * dt
    if (this.y <= 0) {
      if (this.jumps && this.vy < -300) this.w.sound.sfx("land")
      this.y = 0
      this.vy = 0
      this.jumps = 0
    }
    if (!this.done) {
      this.gap -= dt * (this.speed / 320)
      if (this.gap <= 0) this.spawn(st)
    }
    for (const o of this.obs) o.x -= dx
    for (const b of this.bdg) b.x -= dx
    for (const o of this.obs) {
      if (o.hit || this.inv > 0) continue
      if (Math.abs(o.x - rx) < o.w / 2 + 13 && this.y < o.h - 4) {
        o.hit = true
        this.stumble = 0.8
        this.inv = 1.3
        this.hits++
        this.w.shake = Math.max(this.w.shake, 5)
        this.w.sound.sfx("hit")
        this.w.fx.burst(rx + 14, gy - 30, 16, AMBER, { speed: 160, life: 0.5 })
      }
    }
    const cy = gy - this.y - 44
    for (const b of this.bdg) {
      if (b.gone) continue
      if (Math.hypot(b.x - rx, b.y - cy) < 48) {
        b.gone = true
        this.got.push(b.idx)
        this.w.bot.patches = this.got.length
        this.w.sound.sfx("coin", this.got.length * 2)
        this.w.fx.burst(b.x, b.y, 24, PATCH_COLORS[b.idx], { speed: 200, life: 0.7 })
        this.w.fl.add(b.x, b.y - 34, `${FALL25[b.idx][0]}.${FALL25[b.idx][1]}`, PATCH_COLORS[b.idx], 15, 1.5, FALL25[b.idx][2])
      } else if (b.x < -50) {
        b.gone = true
        this.queue.push(b.idx)
      }
    }
    this.obs = this.obs.filter((o) => o.x > -80)
    this.bdg = this.bdg.filter((b) => !b.gone)
    if (!this.done && this.got.length >= 7) {
      this.done = true
      this.w.flash = 0.6
      this.w.sound.sfx("win")
      this.w.fl.add(rx, gy - 170, "7 / 7 CLASSES", MINT, 20, 1.8)
    }
    if (!this.done && this.t > 90) this.finish()
  }

  private spawn(st: Stage) {
    const gy = groundY(st)
    const x = st.vw + 60
    const badge = (y: number, off = 0) => {
      const idx = this.queue.shift()
      if (idx !== undefined) this.bdg.push({ x: x + off, y, idx, gone: false, ph: Math.random() * TAU })
    }
    const hurdle = (off = 0) => this.obs.push({ x: x + off, w: 30, h: 40 + Math.random() * 14, hit: false })
    switch (this.pat++ % 6) {
      case 0:
        hurdle()
        badge(gy - 182)
        break
      case 1:
        badge(gy - 62)
        break
      case 2:
        hurdle()
        break
      case 3:
        badge(gy - 262)
        break
      case 4:
        hurdle()
        hurdle(290)
        break
      case 5:
        badge(gy - 62)
        hurdle(280)
        break
    }
    this.gap = 1.0 + Math.random() * 0.5
  }

  private aiJump(st: Stage, rx: number): boolean {
    const gy = groundY(st)
    if (this.jumps === 0) {
      for (const o of this.obs) {
        const d = o.x - rx
        if (!o.hit && d > 0 && d < this.speed * 0.3 + 18) return true
      }
      for (const b of this.bdg) {
        const d = b.x - rx
        const h = gy - b.y
        if (h > 120 && d > 0 && d < this.speed * (h > 220 ? 0.48 : 0.34)) return true
      }
    } else if (this.jumps === 1 && this.vy < 80 && this.vy > -150) {
      for (const b of this.bdg) {
        const d = b.x - rx
        if (gy - b.y > 220 && d > -10 && d < this.speed * 0.4) return true
      }
    }
    return false
  }

  draw(st: Stage) {
    const { c } = st
    const gy = groundY(st)
    const rx = st.vw * 0.26
    bgCampus(st, st.t, this.scroll, 1)
    for (const o of this.obs) {
      const x = o.x - o.w / 2
      const y = gy - o.h
      glow(c, o.x, y + o.h / 2, 54, AMBER, o.hit ? 0.08 : 0.28)
      c.save()
      rr(c, x, y, o.w, o.h, 5)
      c.fillStyle = "#1a1408"
      c.fill()
      c.clip()
      c.strokeStyle = rgba(AMBER, o.hit ? 0.35 : 0.85)
      c.lineWidth = 5
      c.beginPath()
      for (let k = -o.h; k < o.w + o.h; k += 12) {
        c.moveTo(x + k, y + o.h)
        c.lineTo(x + k + o.h, y)
      }
      c.stroke()
      c.restore()
      c.strokeStyle = AMBER
      c.lineWidth = 1.5
      rr(c, x, y, o.w, o.h, 5)
      c.stroke()
      c.fillStyle = "#0d0a04"
      c.beginPath()
      c.arc(o.x, y - 10, 8, 0, TAU)
      c.fill()
      c.stroke()
      c.beginPath()
      c.moveTo(o.x, y - 10)
      c.lineTo(o.x, y - 15)
      c.moveTo(o.x, y - 10)
      c.lineTo(o.x + 3.5, y - 8)
      c.stroke()
    }
    for (const b of this.bdg) hexBadge(c, b.x, b.y + Math.sin(st.t * 3 + b.ph) * 5, 24, FALL25[b.idx][0], FALL25[b.idx][1], PATCH_COLORS[b.idx])
    const bot = this.w.bot
    pose(bot, rx, gy - this.y, 0.7)
    bot.gy = gy
    bot.walk = this.walk
    bot.moving = this.y > 0 ? 0.25 : 1
    bot.armF = this.y > 0 ? 0.7 : 0
    bot.armB = this.y > 0 ? 0.6 : 0
    bot.expr = this.stumble > 0 ? "sad" : this.done ? "happy" : "determined"
    bot.tilt = this.stumble > 0 ? 0.28 : this.y > 0 ? -0.08 : 0.07
    bot.squash = this.y > 0 ? clamp(-this.vy / 2000, -0.4, 0.4) : 0
    c.save()
    if (this.inv > 0 && Math.floor(this.inv * 12) % 2) c.globalAlpha = 0.55
    drawBot(c, bot, st.t, st.lite)
    c.restore()
  }

  hud() {
    return `<div class="sg-slots">${FALL25.map(
      (f, i) => `<span class="${this.got.includes(i) ? "on" : ""}" style="--c:${PATCH_COLORS[i]}">${f[0]}<br>${f[1]}</span>`,
    ).join("")}</div><div class="sg-row">classes <b>${this.got.length} / 7</b></div>`
  }
  progress() {
    return this.got.length / 7
  }
  summary() {
    return `7 of 7 classes collected, ${this.hits} ${this.hits === 1 ? "hurdle" : "hurdles"} hit`
  }
  rank() {
    return this.hits === 0 ? "S" : this.hits <= 2 ? "A" : "B"
  }
  finish() {
    this.got = [0, 1, 2, 3, 4, 5, 6]
    this.w.bot.patches = 7
    this.done = true
  }
}

// ---------------------------------------------------------------- 3 · Study Stack

export const PHASES = [
  { name: "Foundations", days: "days 1-7", focus: ["Command-line survival and permissions", "Users, accounts and sudo", "File integrity: hashes, AIDE", "Backups with tar and cron"] },
  {
    name: "Competition prep",
    days: "days 8-14",
    focus: ["Database security", "Service hardening: SSH, open ports, unneeded services", "Bash scripts for quick audits and backups", "Timed practice on three virtual machines"],
  },
  { name: "Final prep", days: "days 15-17", focus: ["A checklist of commands", "A 60-minute full-defense speed run", "Rest before the day"] },
]

interface Blk {
  x: number
  w: number
  day: number
  land: number
}
interface Chip {
  x: number
  y: number
  w: number
  vx: number
  vy: number
  rot: number
  vr: number
  day: number
}

const BH = 26

function block(c: CanvasRenderingContext2D, x: number, y: number, w: number, day: number, land: number) {
  const col = day === 0 ? "#5a6680" : PHASE_COLORS[phaseOf(day)]
  const dep = 7
  c.fillStyle = mix(col, "#ffffff", 0.35)
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x + dep, y - dep)
  c.lineTo(x + w + dep, y - dep)
  c.lineTo(x + w, y)
  c.closePath()
  c.fill()
  c.fillStyle = shade(col, 0.5)
  c.beginPath()
  c.moveTo(x + w, y)
  c.lineTo(x + w + dep, y - dep)
  c.lineTo(x + w + dep, y + BH - dep)
  c.lineTo(x + w, y + BH)
  c.closePath()
  c.fill()
  const g = c.createLinearGradient(x, y, x, y + BH)
  g.addColorStop(0, col)
  g.addColorStop(1, shade(col, 0.28))
  c.fillStyle = g
  c.fillRect(x, y, w, BH)
  if (land < 1) {
    c.fillStyle = `rgba(255,255,255,${(1 - land) * 0.65})`
    c.fillRect(x, y, w, BH)
  }
  const label = day === 0 ? (w > 130 ? "DAY 0 · FROM ZERO" : "DAY 0") : w > 64 ? `DAY ${day}` : String(day)
  txt(c, label, x + w / 2, y + BH / 2 + 0.5, 11, day === 0 ? "#e6eef8" : "#04121a", { font: MONO, weight: 800 })
}

export class StudyStack extends Game {
  readonly id = "stack"
  readonly hint = "Tap, click or press Space to drop the sliding day onto the stack. Line it up for a perfect drop."
  private stack: Blk[] = []
  private cur: { x: number; w: number; dir: number; age: number } | null = null
  private day = 1
  private perfect = 0
  private combo = 0
  private chips: Chip[] = []
  private cam = 0
  private zoom = 1
  private base = 0
  private aimOff = 0
  private endT = -1

  private cx(st: Stage) {
    return st.vw * (st.vw > 760 ? 0.6 : 0.5)
  }

  update(st: Stage, io: IO, dt: number) {
    this.t += dt
    const gy = groundY(st)
    if (!this.stack.length) {
      this.base = clamp(st.vw * 0.38, 150, 290)
      this.stack.push({ x: -this.base / 2, w: this.base, day: 0, land: 1 })
      this.newCur()
    }
    for (const b of this.stack) b.land = Math.min(1, b.land + dt * 3)
    const speed = lerp(270, 430, clamp(this.day / 17))
    const R = this.base * 0.85
    if (this.cur) {
      const cu = this.cur
      cu.age += dt
      cu.x += cu.dir * speed * dt
      const mid = cu.x + cu.w / 2
      if (mid > R) {
        cu.x = R - cu.w / 2
        cu.dir = -1
      } else if (mid < -R) {
        cu.x = -R - cu.w / 2
        cu.dir = 1
      }
      const top = this.stack[this.stack.length - 1]
      const drop = io.auto ? cu.age > 0.22 && Math.abs(cu.x - (top.x + this.aimOff)) < speed * dt * 1.2 : io.tap
      if (drop) this.drop(st)
    }
    for (const ch of this.chips) {
      ch.vy += 1500 * dt
      ch.x += ch.vx * dt
      ch.y += ch.vy * dt
      ch.rot += ch.vr * dt
    }
    this.chips = this.chips.filter((ch) => ch.y < gy + 400)
    const level = gy - BH - this.stack.length * BH
    let camT = Math.max(0, st.vh * 0.44 - level)
    let zoomT = 1
    if (this.endT >= 0) {
      this.endT += dt
      const towerH = 18 * BH + 170
      zoomT = Math.min(1, (st.vh * 0.74) / towerH)
      camT = 0
      if (this.endT > 2.4 && !this.done) {
        this.done = true
        this.w.sound.sfx("win")
      }
    }
    this.cam = lerp(this.cam, camT, Math.min(1, dt * 5))
    this.zoom = lerp(this.zoom, zoomT, Math.min(1, dt * 3))
  }

  private newCur() {
    const top = this.stack[this.stack.length - 1]
    const R = this.base * 0.85
    const fromLeft = this.day % 2 === 0
    this.cur = { x: (fromLeft ? -R : R) - top.w / 2, w: top.w, dir: fromLeft ? 1 : -1, age: 0 }
    this.aimOff = Math.random() < 0.72 ? 0 : (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 14)
  }

  private drop(st: Stage) {
    const gy = groundY(st)
    const cx = this.cx(st)
    const top = this.stack[this.stack.length - 1]
    const cu = this.cur!
    let x = cu.x
    let w = cu.w
    const d = x - top.x
    const yWorld = gy - BH - this.day * BH
    const sy = (yWorld + this.cam - gy) * this.zoom + gy
    if (Math.abs(d) <= 5) {
      w = Math.min(this.base, top.w + (this.combo >= 2 ? 8 : 0))
      x = top.x - (w - top.w) / 2
      this.perfect++
      this.combo++
      this.w.flash = Math.max(this.w.flash, 0.18)
      this.w.sound.sfx("perfect")
      this.w.fl.add(cx + x + w / 2, sy - 22, this.combo > 1 ? `PERFECT ×${this.combo}` : "PERFECT", "#ffffff", 15, 1)
      this.w.fx.burst(cx + x + w / 2, sy + BH / 2, 22, PHASE_COLORS[phaseOf(this.day)], { speed: 220, life: 0.6 })
    } else {
      this.combo = 0
      const MINW = 46
      const left = Math.max(x, top.x)
      const right = Math.min(x + w, top.x + top.w)
      let ov = right - left
      let kx = left
      if (ov < MINW) {
        ov = MINW
        kx = d > 0 ? top.x + top.w - MINW : top.x
      }
      const cutL = d > 0 ? Math.max(kx + ov, x) : x
      const cutR = d > 0 ? x + w : Math.min(kx, x + w)
      if (cutR - cutL > 1) this.chips.push({ x: cutL, y: yWorld, w: cutR - cutL, vx: d > 0 ? 50 : -50, vy: -60, rot: 0, vr: d > 0 ? 1.8 : -1.8, day: this.day })
      x = kx
      w = ov
      this.w.sound.sfx("drop")
    }
    this.stack.push({ x, w, day: this.day, land: 0 })
    this.day++
    if (this.day > 17) {
      this.cur = null
      this.endT = 0
      this.w.fx.burst(cx + x + w / 2, sy, 50, AMBER, { speed: 300, life: 1.1, g: 120 })
    } else this.newCur()
  }

  draw(st: Stage) {
    const { c } = st
    const gy = groundY(st)
    const cx = this.cx(st)
    bgNight(st, st.t, this.cam * 0.7)
    c.save()
    c.translate(cx, gy)
    c.scale(this.zoom, this.zoom)
    c.translate(-cx, -gy + this.cam)
    // ground under the tower
    c.fillStyle = "#0b0819"
    c.fillRect(cx - 600, gy, 1200, 400)
    c.fillStyle = rgba(VIOLET, 0.3)
    c.fillRect(cx - 600, gy, 1200, 1.2)
    glow(c, cx, gy - this.stack.length * BH * 0.5, 220, VIOLET, 0.12)
    for (const b of this.stack) block(c, cx + b.x, gy - BH - b.day * BH, b.w, b.day, b.land)
    if (this.cur) {
      const y = gy - BH - this.day * BH
      const top = this.stack[this.stack.length - 1]
      c.strokeStyle = "rgba(255,255,255,0.18)"
      c.setLineDash([3, 5])
      c.strokeRect(cx + top.x, y, top.w, BH)
      c.setLineDash([])
      block(c, cx + this.cur.x, y, this.cur.w, this.day, 1)
    }
    for (const ch of this.chips) {
      c.save()
      c.translate(cx + ch.x + ch.w / 2, ch.y + BH / 2)
      c.rotate(ch.rot)
      c.globalAlpha = 0.85
      block(c, -ch.w / 2, -BH / 2, ch.w, ch.day, 1)
      c.restore()
    }
    if (this.endT >= 0) {
      const ty = gy - BH - 17 * BH - 7
      const tx = cx + this.stack[17].x + this.stack[17].w / 2
      c.strokeStyle = "#e6eef8"
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(tx, ty)
      c.lineTo(tx, ty - 46)
      c.stroke()
      const wave = Math.sin(st.t * 6) * 3
      c.fillStyle = AMBER
      c.beginPath()
      c.moveTo(tx, ty - 46)
      c.quadraticCurveTo(tx + 20, ty - 42 + wave, tx + 40, ty - 40)
      c.lineTo(tx + 40, ty - 26)
      c.quadraticCurveTo(tx + 20, ty - 28 + wave, tx, ty - 30)
      c.closePath()
      c.fill()
      txt(c, "rest before the day", tx + 48, ty - 34, 11, "#ffe2b0", { font: MONO, weight: 700, align: "left" })
    }
    const b = this.w.bot
    pose(b, cx - this.base / 2 - 46, gy, 0.6)
    b.lookY = -1.4
    b.look = 0.6
    b.expr = this.endT >= 0 ? "happy" : this.combo >= 2 ? "wow" : "focus"
    if (this.endT >= 0) {
      b.armF = b.armB = 1
      b.wave = 1
    }
    drawBot(c, b, st.t, st.lite)
    c.restore()
  }

  hud() {
    const day = Math.min(this.day, 17)
    const p = phaseOf(day)
    const ph = PHASES[p]
    const complete = this.day > [7, 14, 17][p]
    return `<div class="sg-big">day <b>${this.endT >= 0 ? 17 : day}</b> / 17</div>
      <div class="sg-phase" style="--c:${PHASE_COLORS[p]}"><b>${ph.name}</b><span>${ph.days}</span></div>
      <ul class="sg-list">${ph.focus.map((f) => `<li class="${complete ? "ok" : ""}">${f}</li>`).join("")}</ul>
      ${this.day === 1 ? `<div class="sg-note">Day 1, two hours: install a database, make it listen on localhost only, set strong credentials, create a limited user, find the logs, write a short report.</div>` : ""}
      <div class="sg-row">perfect drops <b>${this.perfect}</b></div>`
  }
  progress() {
    return clamp((this.day - 1) / 17)
  }
  summary() {
    return `17 days stacked, ${this.perfect} perfect ${this.perfect === 1 ? "drop" : "drops"}`
  }
  rank() {
    return this.perfect >= 10 ? "S" : this.perfect >= 5 ? "A" : "B"
  }
  finish() {
    if (!this.stack.length) {
      this.base = 220
      this.stack.push({ x: -110, w: 220, day: 0, land: 1 })
    }
    while (this.day <= 17) {
      const top = this.stack[this.stack.length - 1]
      this.stack.push({ x: top.x, w: top.w, day: this.day++, land: 1 })
    }
    this.cur = null
    this.endT = 3
    this.done = true
  }
}

// ---------------------------------------------------------------- 4 · Hold the Line

interface Pk {
  a: number
  r: number
  v: number
  type: number
  src: number
  label: string
  dead: boolean
  banned: boolean
  fade: number
}

const ATTACKS = ["ssh brute force", "ssh brute force", "ssh brute force", "root login", "port scan", "db port probe"]
// documentation-only address ranges (RFC 5737), so no real host is named
const ipOf = (i: number) => (i % 2 ? "198.51.100." : "203.0.113.") + (((i * 37 + 11) % 250) + 3)
const ARC = 0.56

export class HoldTheLine extends Game {
  readonly id = "defend"
  readonly hint = "Aim the shield with the mouse, a finger or ← →. Block the red attacks. Let green users and white scoring checks through."
  private dur = 42
  private ang = -Math.PI / 2
  private pk: Pk[] = []
  private score = 0
  private checks = 0
  private checksOk = 0
  private blocked = 0
  private down = 0
  private restoreT = 0
  private tries: number[] = []
  private banned = new Set<number>()
  private srcs = [0, 1]
  private nextSrc = 2
  private f2b = false
  private tA = 1.4
  private tU = 2.4
  private tC = 1.4
  private port = 0
  private banMsg = ""
  private banT = 0

  private geo(st: Stage) {
    return {
      cx: st.vw / 2,
      cy: st.vh * (st.vw < 520 ? 0.56 : 0.5),
      R: clamp(Math.min(st.vw, st.vh) * 0.24, 92, 150),
      Rs: Math.hypot(st.vw, st.vh) * 0.56,
    }
  }

  update(st: Stage, io: IO, dt: number) {
    this.t += dt
    const { cx, cy, R, Rs } = this.geo(st)
    this.down = Math.max(0, this.down - dt)
    this.banT = Math.max(0, this.banT - dt)
    if (this.restoreT > 0) {
      this.restoreT -= dt
      if (this.restoreT <= 0) this.w.fl.add(cx, cy - 110, "restored from /backup", MINT, 13, 1.6)
    }
    let tgt = this.ang
    if (io.auto) tgt = this.ai(R)
    else if (io.left || io.right) tgt = this.ang + (io.right ? 1 : -1) * 4.2 * dt
    else if (io.pointer) tgt = Math.atan2(io.py - cy, io.px - cx)
    const step = (io.auto ? 7 : 18) * dt
    this.ang += clamp(angDiff(tgt, this.ang), -step, step)
    if (!this.f2b && this.t > 8) {
      this.f2b = true
      this.w.fl.add(cx, cy - 140, "fail2ban online", AMBER, 15, 1.8)
      this.w.sound.sfx("select")
    }
    if (this.t < this.dur - 2.5) {
      this.tA -= dt
      this.tU -= dt
      this.tC -= dt
      if (this.tA <= 0) {
        this.spawn(0, st)
        this.tA = lerp(1.15, 0.5, clamp(this.t / 32)) * (0.8 + Math.random() * 0.4)
      }
      if (this.tU <= 0) {
        this.spawn(1, st)
        this.tU = 2.2 + Math.random() * 0.8
      }
      if (this.tC <= 0) {
        this.spawn(2, st)
        this.tC = 2.4
      }
    }
    for (const p of this.pk) {
      if (p.dead) continue
      const prev = p.r
      p.r -= p.v * dt
      if (p.banned) {
        p.fade += dt * 1.4
        if (p.r < Rs * 0.62 || p.fade >= 1) {
          p.dead = true
          this.w.fx.burst(cx + Math.cos(p.a) * p.r, cy + Math.sin(p.a) * p.r, 6, "#8a94a6", { speed: 60, life: 0.4 })
        }
        continue
      }
      if (prev > R && p.r <= R && Math.abs(angDiff(p.a, this.ang)) <= ARC) this.onBlock(p, st)
      else if (p.r <= 34) this.onReach(p, st)
    }
    this.pk = this.pk.filter((p) => !p.dead)
    if (!this.done && this.t >= this.dur) {
      this.done = true
      this.w.flash = 0.6
      this.w.sound.sfx("win")
    }
  }

  private spawn(type: number, st: Stage) {
    const { R, Rs } = this.geo(st)
    const v = type === 0 ? lerp(115, 178, clamp(this.t / 32)) + Math.random() * 20 : type === 1 ? 92 + Math.random() * 12 : 118
    const T = (Rs - R) / v
    let best = 0
    let bestScore = -1
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * TAU
      let score = 4
      for (const p of this.pk) {
        if (p.dead || p.banned || (p.type === 0) === (type === 0)) continue
        if (Math.abs((p.r - R) / p.v - T) > 0.9) continue
        score = Math.min(score, Math.abs(angDiff(a, p.a)))
      }
      if (score > bestScore) {
        bestScore = score
        best = a
      }
    }
    let src = -1
    let label = ""
    if (type === 0) {
      const active = this.srcs.filter((s) => !this.banned.has(s))
      if (this.banned.size && Math.random() < 0.15) src = [...this.banned][Math.floor(Math.random() * this.banned.size)]
      else if (!active.length || Math.random() < 0.22) {
        src = this.nextSrc++
        this.srcs.push(src)
      } else src = active[Math.floor(Math.random() * active.length)]
      label = ATTACKS[Math.floor(Math.random() * ATTACKS.length)]
    } else if (type === 2) label = this.port++ % 2 ? ":5000" : ":22"
    this.pk.push({ a: best, r: Rs, v, type, src, label, dead: false, banned: type === 0 && this.banned.has(src), fade: 0 })
  }

  private ban(src: number) {
    if (!this.f2b || this.banned.has(src) || (this.tries[src] ?? 0) < 3) return
    this.banned.add(src)
    this.banMsg = `${ipOf(src)} banned for 1h`
    this.banT = 2.2
    this.w.sound.sfx("ban")
    for (const q of this.pk) if (q.src === src && q.type === 0) q.banned = true
  }

  private onBlock(p: Pk, st: Stage) {
    const { cx, cy, R } = this.geo(st)
    const x = cx + Math.cos(p.a) * R
    const y = cy + Math.sin(p.a) * R
    p.dead = true
    if (p.type === 0) {
      this.blocked++
      this.w.fx.burst(x, y, 14, RED, { speed: 170, life: 0.5 })
      this.w.sound.sfx("block")
      this.tries[p.src] = (this.tries[p.src] ?? 0) + 1
      this.ban(p.src)
    } else if (p.type === 1) {
      this.w.fl.add(x, y - 16, "teammate locked out", AMBER, 12, 1.3)
      this.w.fx.burst(x, y, 10, AMBER, { speed: 120, life: 0.5 })
      this.w.sound.sfx("error")
    } else {
      this.checks++
      this.w.fl.add(x, y - 16, "check blocked · 0", "#ffffff", 12, 1.3)
      this.w.sound.sfx("error")
    }
  }

  private onReach(p: Pk, st: Stage) {
    const { cx, cy } = this.geo(st)
    p.dead = true
    if (p.type === 0) {
      this.tries[p.src] = (this.tries[p.src] ?? 0) + 1
      this.ban(p.src)
      if (this.down <= 0) {
        this.w.fl.add(cx, cy - 90, "AIDE: change flagged", RED, 13, 1.4)
        this.restoreT = 2.2
      }
      this.down = 2.2
      this.w.shake = Math.max(this.w.shake, 7)
      this.w.sound.sfx("hit")
      this.w.fx.burst(cx, cy - 10, 26, RED, { speed: 220, life: 0.6 })
    } else if (p.type === 1) {
      this.w.fx.burst(cx, cy - 10, 6, MINT, { speed: 80, life: 0.4 })
    } else {
      this.checks++
      if (this.down > 0) {
        this.w.fl.add(cx + 40, cy - 70, "service down · 0", RED, 13, 1.2)
        this.w.sound.sfx("error")
      } else {
        this.checksOk++
        this.score += 10
        this.w.fl.add(cx + 40, cy - 70, "+10", MINT, 18, 1.1)
        this.w.sound.sfx("ping")
      }
    }
  }

  private ai(R: number): number {
    let best: Pk | null = null
    let bt = 1e9
    for (const p of this.pk) {
      if (p.type !== 0 || p.banned || p.r < R - 4) continue
      const T = (p.r - R) / p.v
      if (T < bt) {
        bt = T
        best = p
      }
    }
    let tgt = best ? best.a : this.ang
    for (const p of this.pk) {
      if (p.type === 0 || p.r < R - 4) continue
      if ((p.r - R) / p.v > 0.55) continue
      const d = angDiff(p.a, tgt)
      if (Math.abs(d) < ARC + 0.12) tgt = p.a - Math.sign(d || 1) * (ARC + 0.16)
    }
    return tgt
  }

  draw(st: Stage) {
    const { c } = st
    const { cx, cy, R, Rs } = this.geo(st)
    bgArena(st, st.t, this.down > 0 ? 1 : 0.12)
    const vg = c.createRadialGradient(cx, cy, R * 0.6, cx, cy, Rs)
    vg.addColorStop(0, "rgba(0,0,0,0)")
    vg.addColorStop(1, "rgba(0,0,0,0.55)")
    c.fillStyle = vg
    c.fillRect(-60, -60, st.vw + 120, st.vh + 120)
    c.save()
    c.strokeStyle = rgba(MINT, 0.2)
    c.lineWidth = 1.2
    c.setLineDash([4, 8])
    c.lineDashOffset = -st.t * 12
    c.beginPath()
    c.arc(cx, cy, R, 0, TAU)
    c.stroke()
    c.restore()
    for (const p of this.pk) {
      const x = cx + Math.cos(p.a) * p.r
      const y = cy + Math.sin(p.a) * p.r
      const col = p.banned ? "#8a94a6" : p.type === 0 ? RED : p.type === 1 ? MINT : "#ffffff"
      const a = p.banned ? 1 - p.fade : 1
      const tx = cx + Math.cos(p.a) * (p.r + 46)
      const ty = cy + Math.sin(p.a) * (p.r + 46)
      const tg = c.createLinearGradient(tx, ty, x, y)
      tg.addColorStop(0, rgba(col, 0))
      tg.addColorStop(1, rgba(col, 0.5 * a))
      c.strokeStyle = tg
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(tx, ty)
      c.lineTo(x, y)
      c.stroke()
      if (!st.lite) glow(c, x, y, 18, col, 0.55 * a)
      c.save()
      c.globalAlpha = a
      c.fillStyle = col
      c.beginPath()
      if (p.type === 0) {
        c.moveTo(x, y - 8)
        c.lineTo(x + 8, y)
        c.lineTo(x, y + 8)
        c.lineTo(x - 8, y)
        c.closePath()
        c.fill()
      } else if (p.type === 1) {
        c.arc(x, y, 6.5, 0, TAU)
        c.fill()
        c.fillStyle = "#04261c"
        c.beginPath()
        c.arc(x, y - 1.8, 2, 0, TAU)
        c.fill()
        c.fillRect(x - 2.8, y + 1, 5.6, 2.4)
      } else {
        rr(c, x - 7, y - 7, 14, 14, 3)
        c.fill()
        txt(c, p.label, x, y - 14, 9, "#ffffff", { font: MONO, weight: 800 })
      }
      if (p.type === 0 && p.r > R + 34) txt(c, p.banned ? "banned" : p.label, x, y - 15, 8.5, p.banned ? "#aab3c2" : "#ffb3ad", { font: MONO, weight: 600 })
      c.restore()
    }
    server(c, cx, cy + 42, 0.58, st.t, { down: this.down > 0, ports: true })
    c.save()
    c.lineCap = "round"
    if (!st.lite)
      for (let k = -2; k <= 2; k++) {
        const a = this.ang + k * ARC * 0.45
        glow(c, cx + Math.cos(a) * R, cy + Math.sin(a) * R, 28, MINT, 0.32)
      }
    c.strokeStyle = rgba(MINT, 0.25)
    c.lineWidth = 18
    c.beginPath()
    c.arc(cx, cy, R, this.ang - ARC, this.ang + ARC)
    c.stroke()
    c.strokeStyle = "#c4ffe9"
    c.lineWidth = 5
    c.beginPath()
    c.arc(cx, cy, R, this.ang - ARC, this.ang + ARC)
    c.stroke()
    c.strokeStyle = rgba(MINT, 0.85)
    c.lineWidth = 2
    c.beginPath()
    for (let k = 0; k <= 6; k++) {
      const a = this.ang - ARC + (k / 6) * 2 * ARC
      c.moveTo(cx + Math.cos(a) * (R - 10), cy + Math.sin(a) * (R - 10))
      c.lineTo(cx + Math.cos(a) * (R + 10), cy + Math.sin(a) * (R + 10))
    }
    c.stroke()
    c.restore()
    const b = this.w.bot
    pose(b, cx + 62, cy + 48, 0.44)
    b.shieldUp = 1
    b.face = Math.cos(this.ang) >= 0 ? 1 : -1
    b.look = Math.abs(Math.cos(this.ang))
    b.lookY = Math.sin(this.ang)
    b.expr = this.down > 0 ? "sad" : this.done ? "happy" : "determined"
    drawBot(c, b, st.t, st.lite)
    if (this.banT > 0) {
      c.save()
      c.globalAlpha = clamp(this.banT)
      rr(c, cx - 120, cy + R + 30, 240, 26, 13)
      c.fillStyle = "rgba(30,20,4,0.9)"
      c.fill()
      c.strokeStyle = AMBER
      c.lineWidth = 1.2
      c.stroke()
      txt(c, `fail2ban · ${this.banMsg}`, cx, cy + R + 43.5, 10.5, "#ffe2b0", { font: MONO, weight: 700 })
      c.restore()
    }
  }

  hud() {
    return `<div class="sg-big">score <b>${this.score}</b></div>
      <div class="sg-row">scoring checks passed <b>${this.checksOk} / ${this.checks}</b></div>
      <div class="sg-row">attacks blocked <b>${this.blocked}</b></div>
      <div class="sg-row">fail2ban <b>${this.f2b ? `${this.banned.size} banned` : "starting"}</b></div>
      <div class="sg-row">time left <b>${Math.max(0, Math.ceil(this.dur - this.t))}s</b></div>`
  }
  progress() {
    return clamp(this.t / this.dur)
  }
  summary() {
    return `${this.checksOk} of ${this.checks} scoring checks passed (${this.score} points), ${this.blocked} attacks blocked, ${this.banned.size} IPs banned by fail2ban`
  }
  rank() {
    const ok = this.checksOk / Math.max(1, this.checks)
    return ok >= 0.95 ? "S" : ok >= 0.75 ? "A" : "B"
  }
  finish() {
    this.t = this.dur
    this.done = true
  }
}

// ---------------------------------------------------------------- 5 · VLAN Switch

const LANES = [
  { label: "VLAN 10", color: MINT },
  { label: "VLAN 20", color: CYAN },
  { label: "VLAN 30", color: VIOLET },
  { label: "ACL deny", color: RED },
]

interface Fr {
  target: number
  s: number
  lane: number
  state: number
}

interface LaneGeo {
  x0: number
  jx: number
  jy: number
  dx: number
  ys: number[]
}

export class VlanSwitch extends Game {
  readonly id = "vlan"
  readonly hint = "Set the switch before each frame reaches it: click a lane, use the buttons or press 1-4 (↑ ↓ work too). Frames marked DENY go to the ACL drop."
  buttons = LANES.map((l, i) => ({ id: String(i), label: `${i + 1} · ${l.label}`, color: l.color }))
  private sel = 0
  private fr: Fr[] = []
  private delivered = 0
  private wrong = 0
  private readonly goal = 14
  private spawnT = 0.5
  private queue: number[] = []
  private flash = [0, 0, 0, 0]
  private last = -1

  private geo(st: Stage): LaneGeo {
    const wide = st.vw > 700
    return {
      x0: -24,
      jx: st.vw * (wide ? 0.42 : 0.34),
      jy: st.vh * 0.5,
      dx: st.vw - (wide ? 96 : 54),
      ys: [0, 1, 2, 3].map((i) => lerp(st.vh * (st.vw < 520 ? 0.32 : 0.2), st.vh * 0.8, i / 3)),
    }
  }

  private pt(g: LaneGeo, i: number, u: number): [number, number] {
    const m = 1 - u
    const x1 = g.jx + (g.dx - g.jx) * 0.45
    const x2 = g.jx + (g.dx - g.jx) * 0.5
    return [m * m * m * g.jx + 3 * m * m * u * x1 + 3 * m * u * u * x2 + u * u * u * g.dx, m * m * m * g.jy + 3 * m * m * u * g.jy + 3 * m * u * u * g.ys[i] + u * u * u * g.ys[i]]
  }

  private len(g: LaneGeo, i: number) {
    return Math.hypot(g.dx - g.jx, g.ys[i] - g.jy) * 1.08
  }

  private setSel(i: number) {
    const n = ((i % 4) + 4) % 4
    if (n === this.sel) return
    this.sel = n
    this.w.sound.sfx("select")
  }

  press(id: string) {
    this.setSel(Number(id))
  }
  selected() {
    return String(this.sel)
  }

  update(st: Stage, io: IO, dt: number) {
    this.t += dt
    const g = this.geo(st)
    const v = lerp(185, 280, clamp(this.delivered / this.goal))
    this.flash = this.flash.map((f) => Math.max(0, f - dt * 2))
    if (!io.auto) {
      if (io.num >= 1 && io.num <= 4) this.setSel(io.num - 1)
      if (io.step) this.setSel(this.sel + io.step)
      if (io.click && io.px > g.jx - 60) {
        let bi = 0
        g.ys.forEach((y, i) => {
          if (Math.abs(y - io.py) < Math.abs(g.ys[bi] - io.py)) bi = i
        })
        this.setSel(bi)
      }
    } else {
      let next: Fr | null = null
      for (const f of this.fr) if (f.state === 0 && (!next || f.s > next.s)) next = f
      if (next && (g.jx - (g.x0 + next.s)) / v < 0.42) this.setSel(next.target)
    }
    if (!this.done) {
      this.spawnT -= dt
      const flying = this.fr.filter((f) => f.state < 2).length
      if (this.spawnT <= 0 && this.delivered + flying < this.goal) {
        let target = this.queue.shift()
        if (target === undefined) {
          target = this.delivered >= 4 && Math.random() < 0.22 ? 3 : Math.floor(Math.random() * 3)
          if (target === this.last && Math.random() < 0.5) target = (target + 1) % 3
        }
        this.last = target
        this.fr.push({ target, s: 0, lane: -1, state: 0 })
        this.spawnT = lerp(1.05, 0.68, clamp(this.delivered / this.goal)) * (0.9 + Math.random() * 0.25)
      }
    }
    for (const f of this.fr) {
      if (f.state === 0) {
        f.s += v * dt
        if (g.x0 + f.s >= g.jx) {
          f.state = 1
          f.lane = this.sel
          f.s = 0
          this.w.sound.sfx("tick")
        }
      } else if (f.state === 1) {
        f.s += v * dt
        if (f.s >= this.len(g, f.lane)) {
          f.state = 2
          f.s = 0
          this.arrive(f, g)
        }
      } else {
        f.s += dt
        if (f.s > 0.5) f.state = 3
      }
    }
    this.fr = this.fr.filter((f) => f.state < 3)
    if (!this.done && this.delivered >= this.goal) {
      this.done = true
      this.w.flash = 0.6
      this.w.sound.sfx("win")
    }
    if (!this.done && this.t > 100) this.finish()
  }

  private arrive(f: Fr, g: LaneGeo) {
    const x = g.dx
    const y = g.ys[f.lane]
    if (f.lane === f.target) {
      this.delivered = Math.min(this.goal, this.delivered + 1)
      this.flash[f.lane] = 1
      this.w.sound.sfx("ping")
      this.w.fx.burst(x, y, 16, LANES[f.lane].color, { speed: 160, life: 0.5 })
      this.w.fl.add(x - 30, y - 26, f.target === 3 ? "dropped by ACL" : `${LANES[f.target].label} ✓`, LANES[f.target].color, 12, 1)
    } else {
      this.wrong++
      this.queue.push(f.target)
      this.w.sound.sfx("error")
      this.w.fl.add(x - 30, y - 26, f.target === 3 ? "denied frame let in" : f.lane === 3 ? "good frame dropped" : "wrong VLAN", RED, 12, 1.1)
    }
  }

  draw(st: Stage) {
    const { c } = st
    const g = this.geo(st)
    bgLab(st, st.t)
    c.fillStyle = "rgba(2,10,10,0.4)"
    c.fillRect(-60, -60, st.vw + 120, st.vh + 120)
    for (let i = 0; i < 4; i++) {
      const on = i === this.sel
      const col = LANES[i].color
      c.strokeStyle = rgba(col, on ? 0.95 : 0.2)
      c.lineWidth = on ? 5 : 3
      c.beginPath()
      c.moveTo(g.jx, g.jy)
      c.bezierCurveTo(g.jx + (g.dx - g.jx) * 0.45, g.jy, g.jx + (g.dx - g.jx) * 0.5, g.ys[i], g.dx, g.ys[i])
      c.stroke()
      if (on && !st.lite) {
        c.save()
        c.strokeStyle = "rgba(255,255,255,0.6)"
        c.lineWidth = 1.5
        c.setLineDash([8, 14])
        c.lineDashOffset = -st.t * 70
        c.stroke()
        c.restore()
      }
      const x = g.dx
      const y = g.ys[i]
      glow(c, x, y, 50, col, 0.2 + this.flash[i] * 0.6)
      if (i < 3) {
        rr(c, x - 4, y - 18, 34, 24, 4)
        c.fillStyle = "#08161a"
        c.fill()
        c.strokeStyle = col
        c.lineWidth = 1.6
        c.stroke()
        c.fillStyle = rgba(col, 0.35 + this.flash[i] * 0.6)
        c.fillRect(x, y - 14, 26, 16)
        c.fillStyle = col
        c.fillRect(x + 10, y + 6, 6, 5)
        c.fillRect(x + 4, y + 11, 18, 2.5)
      } else {
        c.strokeStyle = col
        c.lineWidth = 2
        c.beginPath()
        c.arc(x + 13, y - 3, 14, 0, TAU)
        c.moveTo(x + 4, y - 12)
        c.lineTo(x + 22, y + 6)
        c.stroke()
      }
      txt(c, LANES[i].label, x + 13, y + 26, 9.5, col, { font: MONO, weight: 700 })
    }
    c.strokeStyle = rgba(CYAN, 0.55)
    c.lineWidth = 8
    c.beginPath()
    c.moveTo(g.x0, g.jy)
    c.lineTo(g.jx, g.jy)
    c.stroke()
    c.save()
    c.strokeStyle = "rgba(255,255,255,0.45)"
    c.lineWidth = 1.5
    c.setLineDash([10, 14])
    c.lineDashOffset = -st.t * 60
    c.beginPath()
    c.moveTo(g.x0, g.jy)
    c.lineTo(g.jx, g.jy)
    c.stroke()
    c.restore()
    txt(c, "802.1Q trunk", Math.max(60, g.jx * 0.4), g.jy - 18, 10, rgba(CYAN, 0.9), { font: MONO, weight: 700 })
    // the switch
    rr(c, g.jx - 30, g.jy - 20, 60, 40, 7)
    c.fillStyle = "#0b1d22"
    c.fill()
    c.strokeStyle = LANES[this.sel].color
    c.lineWidth = 2
    c.stroke()
    for (let k = 0; k < 4; k++) {
      c.fillStyle = k === this.sel ? LANES[k].color : "rgba(255,255,255,0.15)"
      c.fillRect(g.jx - 20 + k * 11, g.jy + 8, 7, 5)
    }
    const [ax, ay] = this.pt(g, this.sel, 0.12)
    const ang = Math.atan2(ay - g.jy, ax - g.jx)
    c.save()
    c.translate(g.jx, g.jy - 3)
    c.rotate(ang)
    c.fillStyle = LANES[this.sel].color
    c.beginPath()
    c.moveTo(4, -6)
    c.lineTo(20, 0)
    c.lineTo(4, 6)
    c.closePath()
    c.fill()
    c.restore()
    glow(c, g.jx, g.jy, 46, LANES[this.sel].color, 0.35)
    for (const f of this.fr) {
      let x: number
      let y: number
      let a = 1
      if (f.state === 0) {
        x = g.x0 + f.s
        y = g.jy
      } else if (f.state === 1) {
        ;[x, y] = this.pt(g, f.lane, clamp(f.s / this.len(g, f.lane)))
      } else {
        x = g.dx
        y = g.ys[f.lane]
        a = 1 - f.s / 0.5
      }
      const col = LANES[f.target].color
      c.save()
      c.globalAlpha = clamp(a)
      if (!st.lite) glow(c, x, y, 26, col, 0.5)
      rr(c, x - 19, y - 11, 38, 22, 6)
      c.fillStyle = "rgba(6,12,16,0.95)"
      c.fill()
      c.lineWidth = 2
      c.strokeStyle = col
      c.stroke()
      if (f.target === 3) {
        c.save()
        rr(c, x - 19, y - 11, 38, 22, 6)
        c.clip()
        c.strokeStyle = rgba(RED, 0.45)
        c.lineWidth = 4
        c.beginPath()
        for (let k = -24; k < 40; k += 9) {
          c.moveTo(x - 19 + k, y + 11)
          c.lineTo(x - 19 + k + 22, y - 11)
        }
        c.stroke()
        c.restore()
        txt(c, "DENY", x, y + 0.5, 9, "#ffd6d3", { font: MONO, weight: 800 })
      } else txt(c, String((f.target + 1) * 10), x, y + 0.5, 11, col, { font: MONO, weight: 800 })
      c.restore()
    }
    const b = this.w.bot
    pose(b, g.jx - 8, groundY(st) + 6, 0.52)
    b.armF = 0.55
    b.look = 1
    b.lookY = -0.6
    b.expr = this.done ? "happy" : "focus"
    drawBot(c, b, st.t, st.lite)
  }

  hud() {
    return `<div class="sg-big">frames switched <b>${this.delivered}</b> / ${this.goal}</div>
      <div class="sg-row">sent the wrong way first <b>${this.wrong}</b></div>
      <div class="sg-row">switch set to <b style="color:${LANES[this.sel].color}">${LANES[this.sel].label}</b></div>`
  }
  progress() {
    return clamp(this.delivered / this.goal)
  }
  summary() {
    return `${this.delivered} frames switched, ${this.wrong} sent the wrong way first`
  }
  rank() {
    return this.wrong === 0 ? "S" : this.wrong <= 2 ? "A" : "B"
  }
  finish() {
    this.delivered = Math.max(this.delivered, this.goal)
    this.done = true
  }
}

// ---------------------------------------------------------------- 6 · Cloud Climb

const NEXT = [
  { label: "Linux homelab", color: MINT },
  { label: "AWS Cloud Practitioner", color: AMBER },
  { label: "Terraform", color: VIOLET },
  { label: "Log monitoring", color: CYAN },
  { label: "CCNA", color: "#7fe0ff" },
  { label: "A deployed cloud project", color: PINK },
]

interface Orb {
  x: number
  alt: number
  idx: number
  taken: boolean
}
interface Storm {
  x: number
  alt: number
  vx: number
  w: number
  zap: number
  seed: number
}

export class CloudClimb extends Game {
  readonly id = "climb"
  readonly hint = "Steer with the mouse, a finger or ← →. Collect what's next and fly around the storm clouds."
  private alt = 0
  private x = -1
  private vx = 0
  private speed = 0
  private orbs: Orb[] = []
  private storms: Storm[] = []
  private got: number[] = []
  private knock = 0
  private inv = 0
  private beacon = 0
  private stormAt = 620
  private hits = 0

  private sy(st: Stage, a: number) {
    return st.vh * 0.64 - (a - this.alt)
  }

  update(st: Stage, io: IO, dt: number) {
    this.t += dt
    if (this.x < 0) {
      this.x = st.vw / 2
      this.orbs = NEXT.map((_, i) => ({ idx: i, alt: 470 + i * 540, x: st.vw * (i % 2 ? 0.7 : 0.3) + (Math.random() - 0.5) * st.vw * 0.15, taken: false }))
      this.beacon = 470 + 5 * 540 + 430
    }
    const ry = st.vh * 0.64
    this.knock = Math.max(0, this.knock - dt)
    this.inv = Math.max(0, this.inv - dt)
    const climb = this.done ? 330 : this.knock > 0 ? -220 : lerp(205, 250, clamp(this.t / 18))
    this.speed = lerp(this.speed, climb, Math.min(1, dt * 3))
    this.alt = Math.max(0, this.alt + this.speed * dt)
    let target = this.x
    if (io.auto) target = this.ai(st)
    else if (io.left || io.right) target = this.x + (io.right ? 1 : -1) * 110
    else if (io.pointer) target = io.px
    this.vx = clamp((target - this.x) * 7.5, -640, 640)
    this.x = clamp(this.x + this.vx * dt, 30, st.vw - 30)
    if (!this.done && this.alt + st.vh > this.stormAt) {
      this.storms.push({ x: 60 + Math.random() * (st.vw - 120), alt: this.stormAt + st.vh * 0.4, vx: (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 40), w: 130 + Math.random() * 50, zap: 0, seed: Math.floor(Math.random() * 1000) })
      this.stormAt += 330 + Math.random() * 200
    }
    for (const s of this.storms) {
      s.x += s.vx * dt
      if (s.x < 50 || s.x > st.vw - 50) s.vx *= -1
      s.zap = Math.max(0, s.zap - dt)
      if (this.inv > 0 || this.done) continue
      const dx = (this.x - s.x) / (s.w * 0.48)
      const dy = (ry - 50 - this.sy(st, s.alt)) / (s.w * 0.22)
      if (dx * dx + dy * dy < 1) {
        this.knock = 0.45
        this.inv = 1.4
        this.hits++
        s.zap = 0.35
        this.w.shake = Math.max(this.w.shake, 6)
        this.w.sound.sfx("zap")
        this.w.fx.burst(this.x, ry - 50, 20, "#bfe9ff", { speed: 200, life: 0.5, kind: 1 })
      }
    }
    for (const o of this.orbs) {
      const oy = this.sy(st, o.alt)
      if (Math.hypot(o.x - this.x, oy - (ry - 46)) < 44) {
        o.taken = true
        this.got.push(o.idx)
        this.w.sound.sfx("coin", this.got.length * 2)
        this.w.fx.burst(o.x, oy, 28, NEXT[o.idx].color, { speed: 220, life: 0.8 })
        this.w.fl.add(o.x, oy - 36, NEXT[o.idx].label, NEXT[o.idx].color, 14, 1.6)
      } else if (oy > st.vh + 60) {
        o.alt = this.alt + st.vh * 0.9 + 120
        o.x = 60 + Math.random() * (st.vw - 120)
      }
    }
    this.orbs = this.orbs.filter((o) => !o.taken)
    const need = this.orbs.reduce((m, o) => Math.max(m, o.alt), 0)
    this.beacon = Math.max(this.beacon, need + 420)
    if (!this.done && !this.orbs.length && this.alt >= this.beacon) {
      this.done = true
      this.w.flash = 0.7
      this.w.sound.sfx("win")
      this.w.fx.burst(st.vw / 2, ry - 40, 60, AMBER, { speed: 320, life: 1.1 })
    }
    this.storms = this.storms.filter((s) => this.sy(st, s.alt) < st.vh + 200)
    if (!this.done && this.t > 90) this.finish()
  }

  private ai(st: Stage): number {
    let next: Orb | null = null
    for (const o of this.orbs) if (o.alt > this.alt - 30 && (!next || o.alt < next.alt)) next = o
    let target = next ? next.x : st.vw / 2
    for (const s of this.storms) {
      const ahead = s.alt - this.alt
      if (ahead < -20 || ahead > 300) continue
      if (Math.abs(s.x - target) < s.w * 0.62) {
        const left = s.x - s.w * 0.75
        const right = s.x + s.w * 0.75
        target = (left > 40 && (right > st.vw - 40 || Math.abs(left - this.x) < Math.abs(right - this.x))) ? left : right
      }
    }
    return clamp(target, 40, st.vw - 40)
  }

  draw(st: Stage) {
    const { c } = st
    const ry = st.vh * 0.64
    const p = clamp(this.alt / Math.max(1, this.beacon))
    const tint = p < 0.33 ? "#f5c4b8" : p < 0.7 ? "#c9d8f2" : "#ffd4a3"
    bgSky(st, st.t, 0.05 + p * 0.95)
    cloudLayer(st, this.alt, 41, 6, 240, 0.4, tint, 0.3)
    const by = this.sy(st, this.beacon)
    if (by > -80 && by < st.vh + 80) {
      const bx = st.vw / 2
      glow(c, bx, by, 150, AMBER, 0.45)
      c.strokeStyle = "#ffe2b0"
      c.lineWidth = 4
      c.beginPath()
      c.ellipse(bx, by, 78, 20, 0, 0, TAU)
      c.stroke()
      c.strokeStyle = rgba(AMBER, 0.6)
      c.lineWidth = 10
      c.stroke()
      txt(c, "CO-OP · FALL 2027", bx, by - 38, 13, "#fff3d6", { font: MONO, weight: 800, spacing: 1.5 })
    }
    for (const s of this.storms) {
      const y = this.sy(st, s.alt)
      const w = Math.round(s.w)
      const h = Math.round(w * 0.45)
      if (s.zap > 0 || Math.sin(st.t * 3 + s.seed) > 0.93) {
        c.save()
        c.strokeStyle = "#e6f6ff"
        c.lineWidth = 2.2
        c.beginPath()
        let lx = s.x + (Math.random() - 0.5) * 30
        let ly = y + h * 0.2
        c.moveTo(lx, ly)
        for (let k = 0; k < 5; k++) {
          lx += (Math.random() - 0.5) * 26
          ly += 14
          c.lineTo(lx, ly)
        }
        c.stroke()
        glow(c, s.x, y + h * 0.4, 70, "#bfe9ff", 0.5)
        c.restore()
      }
      c.drawImage(cloudSprite(s.seed, w, h, st.px, "#262a3a", "#5b6178"), s.x - w / 2, y - h / 2, w, h)
    }
    for (const o of this.orbs) {
      const y = this.sy(st, o.alt)
      if (y < -60 || y > st.vh + 60) continue
      const N = NEXT[o.idx]
      const bob = Math.sin(st.t * 2.5 + o.idx) * 4
      glow(c, o.x, y + bob, 60, N.color, 0.55)
      const g = c.createRadialGradient(o.x - 5, y + bob - 6, 2, o.x, y + bob, 18)
      g.addColorStop(0, "#ffffff")
      g.addColorStop(0.4, N.color)
      g.addColorStop(1, shade(N.color, 0.4))
      c.fillStyle = g
      c.beginPath()
      c.arc(o.x, y + bob, 17, 0, TAU)
      c.fill()
      c.strokeStyle = rgba(N.color, 0.7)
      c.lineWidth = 1.5
      c.beginPath()
      c.arc(o.x, y + bob, 24 + Math.sin(st.t * 4) * 2, 0, TAU)
      c.stroke()
      c.font = `800 12px ${MONO}`
      const tw = c.measureText(N.label).width + 18
      rr(c, o.x - tw / 2, y + bob + 30, tw, 20, 10)
      c.fillStyle = "rgba(6,12,20,0.78)"
      c.fill()
      txt(c, N.label, o.x, y + bob + 40.5, 11.5, "#ffffff", { font: MONO, weight: 800 })
    }
    const b = this.w.bot
    pose(b, this.x, ry, 0.62)
    b.jet = this.knock > 0 ? 0.3 : 1
    b.tilt = clamp(this.vx / 1500, -0.3, 0.3)
    b.armF = b.armB = 0.12
    b.face = this.vx >= 0 ? 1 : -1
    b.lookY = -1
    b.expr = this.knock > 0 ? "sad" : this.done ? "happy" : "determined"
    c.save()
    if (this.inv > 0 && Math.floor(this.inv * 12) % 2) c.globalAlpha = 0.6
    drawBot(c, b, st.t, st.lite)
    c.restore()
    if (!st.lite) {
      c.strokeStyle = "rgba(255,255,255,0.18)"
      c.lineWidth = 1
      c.beginPath()
      for (let i = 0; i < 10; i++) {
        const h = Math.sin(i * 77.7) * 999.9
        const fx = (h - Math.floor(h)) * st.vw
        const fy = (((st.t * 600 + i * 97) % (st.vh + 80)) - 40)
        c.moveTo(fx, fy)
        c.lineTo(fx, fy + 30)
      }
      c.stroke()
    }
    cloudLayer(st, this.alt, 43, 3, 320, 0.55, tint, 1.35)
  }

  hud() {
    return `<ul class="sg-list">${NEXT.map((n, i) => `<li class="${this.got.includes(i) ? "ok" : ""}" style="--c:${n.color}">${n.label}</li>`).join("")}</ul>
      <div class="sg-row">next steps <b>${this.got.length} / 6</b></div>`
  }
  progress() {
    return clamp(this.alt / Math.max(1, this.beacon))
  }
  summary() {
    return `6 of 6 next steps collected, ${this.hits} ${this.hits === 1 ? "storm" : "storms"} hit`
  }
  rank() {
    return this.hits === 0 ? "S" : this.hits <= 2 ? "A" : "B"
  }
  finish() {
    this.got = [0, 1, 2, 3, 4, 5]
    this.orbs = []
    this.done = true
  }
}
