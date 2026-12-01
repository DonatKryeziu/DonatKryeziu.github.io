// DK-OS Story Mode backgrounds and props: the workshop, the digital school, the campus at
// dawn, the night sky, the competition arena, the network lab and the open sky, plus the
// props several scenes share (glass panels, badges, the server, icons and clouds).

import { AMBER, CYAN, MINT, MONO, PINK, RED, Stage, TAU, VIOLET, clamp, glow, groundY, lerp, mix, rgba, rng, rr, shade, txt, wrap } from "./dkos-story-kit"

// Static parts of a background are painted once into an off-screen layer and blitted after
// that, which is what keeps the scrolling scenes smooth on slower machines.
const layerCache = new Map<string, HTMLCanvasElement>()

function layer(key: string, w: number, h: number, px: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const k = Math.min(px, 2)
  const id = `${key}|${Math.round(w)}|${Math.round(h)}|${k.toFixed(2)}`
  let cv = layerCache.get(id)
  if (!cv) {
    if (layerCache.size > 14) layerCache.clear()
    cv = document.createElement("canvas")
    cv.width = Math.max(1, Math.ceil(w * k))
    cv.height = Math.max(1, Math.ceil(h * k))
    const c = cv.getContext("2d")!
    c.scale(k, k)
    paint(c)
    layerCache.set(id, cv)
  }
  return cv
}

// ---------------------------------------------------------------- workshop (prologue)

const DUST = (() => {
  const r = rng(7)
  return Array.from({ length: 40 }, () => [r(), r(), r(), r()])
})()

export function bgWorkshop(st: Stage, t: number, lamp: number, screen: string[] = [], lampX = 0.46, benchX = 0.7) {
  const { c, vw, vh } = st
  const gy = groundY(st)
  const lx = vw * lampX
  let g = c.createLinearGradient(0, 0, 0, gy)
  g.addColorStop(0, "#03050a")
  g.addColorStop(1, "#0b121d")
  c.fillStyle = g
  c.fillRect(-60, -60, vw + 120, gy + 60)
  c.strokeStyle = "rgba(140,170,210,0.05)"
  c.lineWidth = 1
  c.beginPath()
  for (let x = (lx % 110) - 110; x < vw + 110; x += 110) {
    c.moveTo(x, -60)
    c.lineTo(x, gy)
  }
  c.stroke()
  // a blueprint of DK-01 pinned to the wall
  if (vw > 560 && lampX < 0.6) {
    const bx = vw * 0.08
    const by = gy - 300
    const bw = 150
    const bh = 112
    rr(c, bx, by, bw, bh, 3)
    c.fillStyle = "#0c2442"
    c.fill()
    c.strokeStyle = "rgba(127,200,255,0.12)"
    c.beginPath()
    for (let x = bx + 10; x < bx + bw; x += 10) {
      c.moveTo(x, by)
      c.lineTo(x, by + bh)
    }
    for (let y = by + 10; y < by + bh; y += 10) {
      c.moveTo(bx, y)
      c.lineTo(bx + bw, y)
    }
    c.stroke()
    const cx = bx + bw / 2
    c.strokeStyle = "rgba(160,215,255,0.6)"
    c.lineWidth = 1.2
    c.strokeRect(cx - 18, by + 24, 36, 26)
    c.strokeRect(cx - 14, by + 54, 28, 24)
    c.beginPath()
    c.moveTo(cx, by + 24)
    c.lineTo(cx, by + 14)
    c.moveTo(cx - 7, by + 78)
    c.lineTo(cx - 8, by + 96)
    c.moveTo(cx + 7, by + 78)
    c.lineTo(cx + 8, by + 96)
    c.moveTo(cx - 14, by + 60)
    c.lineTo(cx - 26, by + 74)
    c.moveTo(cx + 14, by + 60)
    c.lineTo(cx + 26, by + 74)
    c.stroke()
    c.beginPath()
    c.arc(cx, by + 11, 2.6, 0, TAU)
    c.stroke()
    txt(c, "DK-01 · rev A", bx + bw - 6, by + bh - 8, 7, "rgba(160,215,255,0.6)", { font: MONO, align: "right" })
    c.fillStyle = RED
    c.beginPath()
    c.arc(cx, by + 4, 3, 0, TAU)
    c.fill()
  }
  // floor
  g = c.createLinearGradient(0, gy, 0, vh)
  g.addColorStop(0, "#121a27")
  g.addColorStop(1, "#04060a")
  c.fillStyle = g
  c.fillRect(-60, gy, vw + 120, vh - gy + 60)
  c.fillStyle = "rgba(160,190,230,0.10)"
  c.fillRect(-60, gy, vw + 120, 1.2)
  // bench and monitor
  const bx = vw * benchX
  const bw2 = 210
  const top = gy - 74
  c.fillStyle = "#0f1622"
  c.fillRect(bx, top, bw2, 10)
  c.fillStyle = "#0a0f18"
  c.fillRect(bx + 10, top + 10, 8, 64)
  c.fillRect(bx + bw2 - 18, top + 10, 8, 64)
  const mx = bx + 28
  const my = top - 102
  const mw = 152
  const mh = 94
  c.fillStyle = "#0b111a"
  c.fillRect(mx + mw / 2 - 6, top - 8, 12, 8)
  rr(c, mx, my, mw, mh, 6)
  c.fillStyle = "#121a26"
  c.fill()
  rr(c, mx + 6, my + 6, mw - 12, mh - 14, 3)
  c.fillStyle = "#02080b"
  c.fill()
  glow(c, mx + mw / 2, my + mh / 2, 120, CYAN, 0.07 + 0.03 * Math.sin(t * 2))
  screen.slice(-7).forEach((l, i) =>
    txt(c, l, mx + 12, my + 15 + i * 10.4, 7.4, l.startsWith("[ ok") ? MINT : "#bfe9ff", { font: MONO, align: "left", weight: 500 }),
  )
  // hanging lamp and its cone of light
  c.strokeStyle = "#1b2433"
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(lx, -60)
  c.lineTo(lx, 64)
  c.stroke()
  c.fillStyle = "#1c2636"
  c.beginPath()
  c.moveTo(lx - 14, 64)
  c.lineTo(lx + 14, 64)
  c.lineTo(lx + 36, 92)
  c.lineTo(lx - 36, 92)
  c.closePath()
  c.fill()
  if (lamp <= 0) return
  c.save()
  c.globalCompositeOperation = "lighter"
  const cg = c.createLinearGradient(0, 92, 0, gy)
  cg.addColorStop(0, `rgba(255,226,170,${0.15 * lamp})`)
  cg.addColorStop(1, `rgba(255,226,170,${0.035 * lamp})`)
  c.fillStyle = cg
  c.beginPath()
  c.moveTo(lx - 32, 92)
  c.lineTo(lx + 32, 92)
  c.lineTo(lx + 200, gy)
  c.lineTo(lx - 200, gy)
  c.closePath()
  c.fill()
  const pg = c.createRadialGradient(lx, gy + 4, 0, lx, gy + 4, 230)
  pg.addColorStop(0, `rgba(255,226,170,${0.14 * lamp})`)
  pg.addColorStop(1, "rgba(255,226,170,0)")
  c.fillStyle = pg
  c.beginPath()
  c.ellipse(lx, gy + 4, 230, 40, 0, 0, TAU)
  c.fill()
  c.restore()
  glow(c, lx, 92, 70, "#ffe2aa", 0.55 * lamp)
  c.fillStyle = `rgba(255,240,210,${lamp})`
  c.beginPath()
  c.ellipse(lx, 92, 16, 3, 0, 0, TAU)
  c.fill()
  const n = st.lite ? 14 : DUST.length
  const span = gy - 96
  for (let i = 0; i < n; i++) {
    const [r1, r2, r3, r4] = DUST[i]
    const y = 96 + ((((r2 * span - t * 9 * (0.3 + r3)) % span) + span) % span)
    const k = (y - 92) / (gy - 92)
    const x = lx + (r1 - 0.5) * 2 * lerp(30, 195, k) * 0.9 + Math.sin(t * 0.7 + i) * 6
    const a = lamp * 0.55 * (0.3 + 0.7 * Math.sin(t * 1.3 + r4 * 9) ** 2)
    c.fillStyle = `rgba(255,236,200,${a})`
    c.fillRect(x, y, 1.6, 1.6)
  }
}

// ---------------------------------------------------------------- digital school (chapter 1)

const GLYPHS = ["console.log()", "print()", "<?php", "echo", "def", "function", "=>", "{ }", "import", "if", "for", "return", "</>", "$x", "let", "elif", "while", "len()", "true", "null", "&&", "#", "===", "class"]
const GF = (() => {
  const r = rng(11)
  return Array.from({ length: 30 }, (_, i) => ({ g: GLYPHS[i % GLYPHS.length], x: r(), y: r(), z: 0.25 + r() * 0.75, col: [MINT, CYAN, VIOLET][Math.floor(r() * 3)] }))
})()

export function bgDigital(st: Stage, t: number, speed = 1, glyphs = 1) {
  const { c, vw, vh } = st
  const hz = vh * 0.58
  let g = c.createLinearGradient(0, 0, 0, hz)
  g.addColorStop(0, "#05071a")
  g.addColorStop(1, "#1a1042")
  c.fillStyle = g
  c.fillRect(-60, -60, vw + 120, hz + 60)
  g = c.createLinearGradient(0, hz, 0, vh)
  g.addColorStop(0, "#140c33")
  g.addColorStop(1, "#05040f")
  c.fillStyle = g
  c.fillRect(-60, hz, vw + 120, vh - hz + 60)
  glow(c, vw * 0.2, vh * 0.28, Math.max(vw, vh) * 0.35, VIOLET, 0.22)
  glow(c, vw * 0.82, vh * 0.18, Math.max(vw, vh) * 0.3, CYAN, 0.14)
  glow(c, vw * 0.5, hz, vw * 0.6, PINK, 0.1)
  c.save()
  c.beginPath()
  c.rect(-60, hz, vw + 120, vh - hz + 60)
  c.clip()
  c.strokeStyle = rgba(CYAN, 0.2)
  c.lineWidth = 1
  c.beginPath()
  for (let k = -16; k <= 16; k++) {
    c.moveTo(vw / 2 + k * 26, hz)
    c.lineTo(vw / 2 + k * 170, vh + 40)
  }
  c.stroke()
  const off = (t * speed * 0.9) % 1
  for (let i = 0; i < 16; i++) {
    const d = i + 1 - off
    const y = hz + ((vh - hz) * 1.25) / d
    if (y > vh + 40) continue
    c.strokeStyle = rgba(CYAN, clamp(0.34 - d * 0.02))
    c.beginPath()
    c.moveTo(-60, y)
    c.lineTo(vw + 60, y)
    c.stroke()
  }
  c.restore()
  c.fillStyle = rgba(PINK, 0.5)
  c.fillRect(-60, hz - 0.5, vw + 120, 1)
  const n = st.lite ? 14 : GF.length
  const span = vh * 1.1
  for (let i = 0; i < n; i++) {
    const f = GF[i]
    const y = ((((f.y * span - t * 16 * f.z * speed) % span) + span) % span) - 30
    txt(c, f.g, f.x * vw + Math.sin(t * 0.4 + i) * 10, y, 8 + f.z * 12, rgba(f.col, (0.08 + 0.24 * f.z) * glyphs), { font: MONO, weight: 500 })
  }
}

// ---------------------------------------------------------------- campus at dawn (chapter 2)

const TW = 1600
interface Bld {
  x: number
  w: number
  h: number
  roof: number
  wins: number[]
}
const cityCache = new Map<number, Bld[]>()

function city(seed: number, minH: number, maxH: number, lit: number): Bld[] {
  const hit = cityCache.get(seed)
  if (hit) return hit
  const r = rng(seed)
  const out: Bld[] = []
  let x = 0
  while (x < TW) {
    const w = 46 + r() * 92
    const h = minH + r() * (maxH - minH)
    const roof = r() < 0.18 ? 1 : r() < 0.25 ? 2 : 0
    const wins: number[] = []
    if (lit > 0) for (let wy = 14; wy < h - 12; wy += 15) for (let wx = 8; wx < w - 12; wx += 12) if (r() < lit) wins.push(wx, wy)
    out.push({ x, w, h, roof, wins })
    x += w + 4 + r() * 16
  }
  cityCache.set(seed, out)
  return out
}

// one tile of skyline with its left edge at x0; buildings outside [lo, hi] are skipped
function cityTile(c: CanvasRenderingContext2D, blds: Bld[], base: number, x0: number, color: string, win: string, lo: number, hi: number) {
  c.fillStyle = color
  c.beginPath()
  for (const b of blds) {
    const x = b.x + x0
    if (x > hi || x + b.w < lo) continue
    c.rect(x, base - b.h, b.w, b.h + 4)
    if (b.roof === 1) {
      c.moveTo(x, base - b.h)
      c.lineTo(x + b.w * 0.5, base - b.h - 18)
      c.lineTo(x + b.w, base - b.h)
    }
    if (b.roof === 2) c.rect(x + b.w * 0.45, base - b.h - 22, 3, 22)
  }
  c.fill()
  if (!win) return
  c.fillStyle = win
  c.beginPath()
  for (const b of blds) {
    const x = b.x + x0
    if (x > hi || x + b.w < lo) continue
    for (let i = 0; i < b.wins.length; i += 2) c.rect(x + b.wins[i], base - b.h + b.wins[i + 1], 5, 7)
  }
  c.fill()
}

const CITY_H = 300

function drawCity(st: Stage, seed: number, minH: number, maxH: number, lit: number, base: number, scroll: number, color: string, win: string, cache: boolean) {
  const { c, vw } = st
  const blds = city(seed, minH, maxH, lit)
  const off = -(((scroll % TW) + TW) % TW)
  if (cache) {
    const cv = layer(`city${seed}${color}${win}`, TW, CITY_H, Math.min(st.px, 1.25), (x) => cityTile(x, blds, CITY_H - 6, 0, color, win, -1e9, 1e9))
    for (let k = 0; off + k * TW < vw + 20; k++) c.drawImage(cv, off + k * TW, base - (CITY_H - 6), TW, CITY_H)
    return
  }
  for (let k = 0; off + k * TW < vw + 20; k++) cityTile(c, blds, base, off + k * TW, color, win, -20, vw + 20)
}

export function bgCampus(st: Stage, t: number, scroll: number, sun: number) {
  const { c, vw, vh } = st
  const gy = groundY(st)
  const g = c.createLinearGradient(0, 0, 0, gy)
  g.addColorStop(0, mix("#0d1238", "#27408f", sun))
  g.addColorStop(0.55, mix("#2b2257", "#c4688a", sun))
  g.addColorStop(1, mix("#3d2b55", "#ffb27a", sun))
  c.fillStyle = g
  c.fillRect(-60, -60, vw + 120, gy + 60)
  if (sun < 0.95) {
    for (let i = 0; i < 40; i++) {
      const h = Math.sin(i * 91.7) * 4375.85
      const f = h - Math.floor(h)
      c.fillStyle = `rgba(230,235,255,${(1 - sun) * (0.3 + 0.5 * f)})`
      c.fillRect(((i * 0.6180339) % 1) * vw, f * gy * 0.55, 1.4, 1.4)
    }
  }
  const sx = vw * 0.7
  const sy = lerp(gy + 30, gy - 170, sun)
  glow(c, sx, sy, 270, "#ffb27a", 0.5 * sun + 0.08)
  glow(c, sx, sy, 90, "#fff0c8", 0.6 * sun)
  c.fillStyle = mix("#ff9d6a", "#fff3d6", sun)
  c.beginPath()
  c.arc(sx, sy, 34, 0, TAU)
  c.fill()
  c.fillStyle = rgba("#ffd2c0", 0.12 + 0.12 * sun)
  for (let i = 0; i < 5; i++) {
    const w = vw + 400
    const x = ((((i * 380 - scroll * 0.05 - t * 4) % w) + w) % w) - 200
    c.beginPath()
    c.ellipse(x, gy * (0.24 + 0.08 * i), 160, 6, 0, 0, TAU)
    c.fill()
  }
  // the skyline only changes colour while the sun rises; after that its tiles are cached
  const still = sun >= 0.999
  drawCity(st, 21, 80, 190, 0, gy - 6, scroll * 0.15, mix("#2a2350", "#8a6390", sun * 0.7), "", still)
  drawCity(st, 22, 100, 250, 0.1, gy - 2, scroll * 0.35, mix("#1b1738", "#4b3561", sun * 0.6), rgba("#ffd27a", 0.55), still)
  drawCity(st, 23, 50, 140, 0.18, gy, scroll * 0.7, mix("#0b0a1a", "#1d1530", sun * 0.5), rgba("#ffcf70", 0.8), still)
  const fg = c.createLinearGradient(0, gy, 0, vh)
  fg.addColorStop(0, "#1a1530")
  fg.addColorStop(1, "#06050d")
  c.fillStyle = fg
  c.fillRect(-60, gy, vw + 120, vh - gy + 60)
  c.fillStyle = rgba("#ffd9a8", 0.18)
  c.fillRect(-60, gy, vw + 120, 1.5)
  c.strokeStyle = "rgba(255,220,180,0.08)"
  c.lineWidth = 1
  const o = -(((scroll % 64) + 64) % 64)
  c.beginPath()
  for (let x = o; x < vw + 64; x += 64) {
    c.moveTo(x, gy + 2)
    c.lineTo(x - 22, vh + 40)
  }
  c.stroke()
  const lo = -(((scroll % 360) + 360) % 360)
  for (let x = lo + 180; x < vw + 360; x += 360) {
    c.fillStyle = "#0a0912"
    c.fillRect(x - 2, gy - 96, 4, 96)
    c.fillRect(x - 12, gy - 98, 24, 5)
    glow(c, x, gy - 92, 50, "#ffd27a", 0.5 * (1 - sun * 0.6))
  }
}

// ---------------------------------------------------------------- night (chapter 3)

const STARS = (() => {
  const r = rng(5)
  return Array.from({ length: 150 }, () => [r(), r(), r(), r()])
})()

function hills(c: CanvasRenderingContext2D, vw: number, base: number, color: string, amp: number, f: number, ph: number) {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(-60, base + 4)
  for (let x = -60; x <= vw + 60; x += 18) c.lineTo(x, base - amp * (0.55 + 0.45 * Math.sin(x * f + ph) * Math.sin(x * f * 0.37 + ph * 2)))
  c.lineTo(vw + 60, base + 4)
  c.closePath()
  c.fill()
}

export function bgNight(st: Stage, t: number, rise = 0) {
  const { c, vw, vh } = st
  const gy = groundY(st) + rise
  const sky = groundY(st)
  const g = c.createLinearGradient(0, 0, 0, sky)
  g.addColorStop(0, "#03050f")
  g.addColorStop(0.6, "#0f0b2a")
  g.addColorStop(1, "#1f1446")
  c.fillStyle = g
  c.fillRect(-60, -60, vw + 120, vh + 120)
  const n = st.lite ? 60 : STARS.length
  const span = sky * 1.05
  for (let i = 0; i < n; i++) {
    const [a, b, s, p] = STARS[i]
    const y = (b * span + rise * (0.15 + s * 0.4)) % span
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + s) + p * 10))
    c.fillStyle = `rgba(220,230,255,${tw * (0.25 + s * 0.6)})`
    c.fillRect(a * vw, y, 1 + s * 1.3, 1 + s * 1.3)
  }
  const mx = vw * 0.82
  const my = sky * 0.24 + rise * 0.3
  glow(c, mx, my, 120, "#b8c8ff", 0.35)
  c.fillStyle = "#e9eeff"
  c.beginPath()
  c.arc(mx, my, 24, 0, TAU)
  c.fill()
  c.fillStyle = "rgba(160,170,210,0.35)"
  c.beginPath()
  c.arc(mx - 7, my - 4, 5, 0, TAU)
  c.arc(mx + 8, my + 6, 3.5, 0, TAU)
  c.arc(mx + 4, my - 9, 2.5, 0, TAU)
  c.fill()
  if (gy - 140 > vh) return
  hills(c, vw, gy - 30, "#1a1238", 70, 0.006, 1.2)
  hills(c, vw, gy - 6, "#120c28", 46, 0.011, 3.1)
  const fg = c.createLinearGradient(0, gy, 0, gy + 120)
  fg.addColorStop(0, "#0d0920")
  fg.addColorStop(1, "#040309")
  c.fillStyle = fg
  c.fillRect(-60, gy, vw + 120, Math.max(0, vh - gy) + 60)
  c.fillStyle = rgba(VIOLET, 0.25)
  c.fillRect(-60, gy, vw + 120, 1.2)
}

// ---------------------------------------------------------------- arena (chapter 4)

let ledCv: HTMLCanvasElement | null = null
let ledSize = ""
let ledTick = -1

export function bgArena(st: Stage, t: number, alert: number) {
  const { c, vw, vh } = st
  const gy = groundY(st)
  const rw = 64
  const gap = 12
  const top = 30
  const bot = gy - 66
  const cols = Math.ceil((vw + 160) / (rw + gap))
  const x0 = (vw - cols * (rw + gap)) / 2
  const k = Math.min(st.px, 1.5)
  // walls, racks and floor never change: painted once
  const base = layer("arena", vw + 120, vh + 120, k, (x) => {
    x.translate(60, 60)
    const g = x.createLinearGradient(0, 0, 0, gy)
    g.addColorStop(0, "#04060b")
    g.addColorStop(1, "#0a0e16")
    x.fillStyle = g
    x.fillRect(-60, -60, vw + 120, gy + 60)
    x.fillStyle = "#0b111a"
    for (let i = 0; i < cols; i++) x.fillRect(x0 + i * (rw + gap), top, rw, bot - top)
    x.strokeStyle = "rgba(255,255,255,0.035)"
    x.lineWidth = 1
    x.beginPath()
    for (let i = 0; i < cols; i++)
      for (let y = top + 6; y < bot - 6; y += 10) {
        x.moveTo(x0 + i * (rw + gap) + 4, y)
        x.lineTo(x0 + i * (rw + gap) + rw - 4, y)
      }
    x.stroke()
    x.fillStyle = rgba(CYAN, 0.5)
    x.fillRect(-60, 14, vw + 120, 2)
    const fg = x.createLinearGradient(0, gy - 66, 0, vh)
    fg.addColorStop(0, "#0b1119")
    fg.addColorStop(1, "#030508")
    x.fillStyle = fg
    x.fillRect(-60, gy - 66, vw + 120, vh - gy + 126)
    x.strokeStyle = rgba(CYAN, 0.08)
    x.beginPath()
    for (let i = -12; i <= 12; i++) {
      x.moveTo(vw / 2 + i * 40, gy - 66)
      x.lineTo(vw / 2 + i * 160, vh + 40)
    }
    for (let i = 1; i < 9; i++) {
      const y = gy - 66 + (vh - gy + 106) * (i / 8) ** 1.8
      x.moveTo(-60, y)
      x.lineTo(vw + 60, y)
    }
    x.stroke()
    x.fillStyle = rgba(CYAN, 0.25)
    x.fillRect(-60, gy - 66, vw + 120, 1)
  })
  c.drawImage(base, -60, -60, vw + 120, vh + 120)
  // the status lights blink in steps, so their layer is repainted eight times a second
  const size = `${Math.round(vw)}|${Math.round(vh)}|${k.toFixed(2)}|${st.lite}`
  const tick = Math.floor(t * 8)
  if (!ledCv) ledCv = document.createElement("canvas")
  if (size !== ledSize || tick !== ledTick) {
    if (size !== ledSize) {
      ledCv.width = Math.max(1, Math.ceil((vw + 120) * k))
      ledCv.height = Math.max(1, Math.ceil((bot - top) * k))
    }
    ledSize = size
    ledTick = tick
    const x = ledCv.getContext("2d")!
    x.setTransform(k, 0, 0, k, 60 * k, -top * k)
    x.clearRect(-60, top, vw + 120, bot - top)
    const leds = { g: new Path2D(), c: new Path2D(), a: new Path2D() }
    const step = st.lite ? 2 : 1
    const tq = tick / 8
    for (let i = 0; i < cols; i++) {
      const rx = x0 + i * (rw + gap)
      for (let u = 0, y = top + 6; y < bot - 6; u += step, y += 10 * step)
        for (let n = 0; n < 3; n++) {
          const h = Math.sin(i * 12.9898 + u * 78.233 + n * 37.719) * 43758.5453
          const fr = h - Math.floor(h)
          if (Math.sin(tq * (1 + fr * 5) + fr * 40) < 0.1 - fr * 0.4) continue
          leds[fr < 0.62 ? "g" : fr < 0.86 ? "c" : "a"].rect(rx + rw - 22 + n * 6, y + 3, 3, 3)
        }
    }
    x.fillStyle = rgba(MINT, 0.85)
    x.fill(leds.g)
    x.fillStyle = rgba(CYAN, 0.85)
    x.fill(leds.c)
    x.fillStyle = rgba(AMBER, 0.85)
    x.fill(leds.a)
  }
  c.drawImage(ledCv, -60, top, vw + 120, bot - top)
  glow(c, vw * 0.25, 16, 160, CYAN, 0.12)
  glow(c, vw * 0.75, 16, 160, CYAN, 0.12)
  if (alert > 0) {
    const p = 0.5 + 0.5 * Math.sin(t * 2.6)
    c.fillStyle = rgba("#ff2a4a", 0.09 * alert * p)
    c.fillRect(-60, -60, vw + 120, vh + 120)
    glow(c, 40, 40, 160, "#ff2a4a", 0.35 * alert * p)
    glow(c, vw - 40, 40, 160, "#ff2a4a", 0.35 * alert * (1 - p))
  }
}

// ---------------------------------------------------------------- network lab (chapter 5)

const NODES = (() => {
  const r = rng(31)
  return Array.from({ length: 13 }, () => ({ x: 0.05 + r() * 0.9, y: 0.07 + r() * 0.6 }))
})()
const EDGES = (() => {
  const e: [number, number][] = []
  NODES.forEach((a, i) => {
    NODES.map((b, j) => [j, (a.x - b.x) ** 2 + (a.y - b.y) ** 2] as [number, number])
      .filter(([j]) => j !== i)
      .sort((p, q) => p[1] - q[1])
      .slice(0, 2)
      .forEach(([j]) => {
        if (!e.some(([p, q]) => (p === i && q === j) || (p === j && q === i))) e.push([i, j])
      })
  })
  return e
})()

export function bgLab(st: Stage, t: number) {
  const { c, vw, vh } = st
  const gy = groundY(st)
  const back = layer(`lab${st.lite}`, vw + 120, gy + 60, Math.min(st.px, 1.5), (x) => {
    x.translate(60, 60)
    const g = x.createLinearGradient(0, 0, 0, gy)
    g.addColorStop(0, "#020c0d")
    g.addColorStop(1, "#06201f")
    x.fillStyle = g
    x.fillRect(-60, -60, vw + 120, gy + 60)
    if (st.lite) return
    x.strokeStyle = rgba(MINT, 0.035)
    x.lineWidth = 1
    x.beginPath()
    const s = 28
    for (let y = 0, row = 0; y < gy + s; y += s * 0.866, row++)
      for (let hx = row % 2 ? s / 2 : 0; hx < vw + s; hx += s) {
        x.moveTo(hx + 8, y)
        x.arc(hx, y, 8, 0, TAU)
      }
    x.stroke()
  })
  c.drawImage(back, -60, -60, vw + 120, gy + 60)
  const pos = NODES.map((n) => [n.x * vw, n.y * gy])
  c.strokeStyle = rgba(CYAN, 0.13)
  c.lineWidth = 1.2
  c.beginPath()
  for (const [a, b] of EDGES) {
    c.moveTo(pos[a][0], pos[a][1])
    c.lineTo(pos[b][0], pos[b][1])
  }
  c.stroke()
  EDGES.forEach(([a, b], k) => {
    const p = (t * 0.22 + k * 0.37) % 1
    const x = lerp(pos[a][0], pos[b][0], p)
    const y = lerp(pos[a][1], pos[b][1], p)
    glow(c, x, y, 9, k % 3 ? CYAN : MINT, 0.7)
  })
  pos.forEach(([x, y], i) => {
    rr(c, x - 9, y - 6, 18, 12, 3)
    c.fillStyle = "#0a1a1c"
    c.fill()
    c.strokeStyle = rgba(CYAN, 0.35)
    c.lineWidth = 1
    c.stroke()
    c.fillStyle = Math.sin(t * 3 + i * 1.7) > 0 ? MINT : "#145c45"
    c.fillRect(x + 3, y - 2, 3, 3)
  })
  const fg = c.createLinearGradient(0, gy, 0, vh)
  fg.addColorStop(0, "#071a1a")
  fg.addColorStop(1, "#020807")
  c.fillStyle = fg
  c.fillRect(-60, gy, vw + 120, vh - gy + 60)
  c.fillStyle = rgba(MINT, 0.22)
  c.fillRect(-60, gy, vw + 120, 1.2)
}

// ---------------------------------------------------------------- open sky (chapter 6)

const SKY = [
  ["#1d1b4a", "#a35a8a", "#ffb07a"],
  ["#2a6fd6", "#5ea4f0", "#c4e8ff"],
  ["#1f2d6b", "#e2876a", "#ffe0a6"],
]

export function bgSky(st: Stage, t: number, alt: number, sunY?: number) {
  const { c, vw, vh } = st
  const a = clamp(alt)
  const [p, q, k] = a < 0.5 ? [SKY[0], SKY[1], a * 2] : [SKY[1], SKY[2], (a - 0.5) * 2]
  const g = c.createLinearGradient(0, 0, 0, vh)
  g.addColorStop(0, mix(p[0], q[0], k))
  g.addColorStop(0.55, mix(p[1], q[1], k))
  g.addColorStop(1, mix(p[2], q[2], k))
  c.fillStyle = g
  c.fillRect(-60, -60, vw + 120, vh + 120)
  if (a < 0.3 || a > 0.8) {
    const sa = a < 0.3 ? 1 - a / 0.3 : (a - 0.8) / 0.2
    for (let i = 0; i < 50; i++) {
      const h = Math.sin(i * 53.1) * 9631.7
      const f = h - Math.floor(h)
      c.fillStyle = `rgba(255,255,255,${sa * 0.5 * (0.3 + 0.7 * Math.abs(Math.sin(t + i)))})`
      c.fillRect(((i * 0.6180339) % 1) * vw, f * vh * 0.4, 1.3, 1.3)
    }
  }
  const sx = vw * 0.72
  const sy = sunY ?? lerp(vh * 0.86, vh * 0.3, a)
  glow(c, sx, sy, Math.max(vw, vh) * 0.5, "#ffc48a", 0.35)
  glow(c, sx, sy, 110, "#fff4d6", 0.7)
  c.fillStyle = "#fff6e0"
  c.beginPath()
  c.arc(sx, sy, 30, 0, TAU)
  c.fill()
}

const cloudCache = new Map<string, HTMLCanvasElement>()

export function cloudSprite(seed: number, w: number, h: number, px: number, tint: string, top = "#ffffff"): HTMLCanvasElement {
  const k = Math.min(px, 1.6)
  const key = `${seed}|${w}|${h}|${k.toFixed(2)}|${tint}|${top}`
  const hit = cloudCache.get(key)
  if (hit) return hit
  const cv = document.createElement("canvas")
  cv.width = Math.max(1, Math.ceil(w * k))
  cv.height = Math.max(1, Math.ceil(h * k))
  const x = cv.getContext("2d")!
  x.scale(k, k)
  const r = rng(seed)
  const g = x.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, top)
  g.addColorStop(0.55, top === "#ffffff" ? "#f1f5ff" : top)
  g.addColorStop(1, tint)
  x.fillStyle = g
  x.beginPath()
  const n = 7 + Math.floor(r() * 5)
  for (let i = 0; i < n; i++) {
    const cx = w * (0.18 + 0.64 * r())
    const cy = h * (0.42 + 0.2 * r())
    const rad = h * (0.2 + 0.18 * r())
    x.moveTo(cx + rad, cy)
    x.arc(cx, cy, rad, 0, TAU)
  }
  x.moveTo(w * 0.88, h * 0.68)
  x.ellipse(w / 2, h * 0.68, w * 0.38, h * 0.17, 0, 0, TAU)
  x.fill()
  if (cloudCache.size > 80) cloudCache.clear()
  cloudCache.set(key, cv)
  return cv
}

export function cloudLayer(st: Stage, scrollY: number, seed: number, count: number, size: number, alpha: number, tint: string, par: number) {
  const { c, vw, vh } = st
  const r = rng(seed)
  const span = vh + size
  c.save()
  c.globalAlpha = alpha
  for (let i = 0; i < count; i++) {
    const x = r() * (vw + size) - size / 2
    const y0 = r() * span
    const w = Math.round(size * (0.7 + r() * 0.6))
    const h = Math.round(w * 0.42)
    const y = ((((y0 + scrollY * par) % span) + span) % span) - size * 0.5
    c.drawImage(cloudSprite(seed * 100 + i, w, h, st.px, tint), x - w / 2, y - h / 2, w, h)
  }
  c.restore()
}

// ---------------------------------------------------------------- props

export function holo(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, a = 1) {
  if (a <= 0.01) return
  c.save()
  c.globalAlpha *= clamp(a)
  rr(c, x, y, w, h, 10)
  c.fillStyle = "rgba(7,12,20,0.8)"
  c.fill()
  c.strokeStyle = rgba(color, 0.55)
  c.lineWidth = 1.2
  c.stroke()
  c.fillStyle = rgba(color, 0.95)
  c.fillRect(x + 12, y - 1, Math.min(46, w * 0.3), 2.4)
  c.restore()
}

// a glass panel holding wrapped text, centred on (x, y)
export function holoText(c: CanvasRenderingContext2D, x: number, y: number, maxW: number, title: string, body: string, color: string, a = 1, size = 12) {
  if (a <= 0.01) return
  c.font = `500 ${size}px ${'"IBM Plex Sans", system-ui, sans-serif'}`
  const lines = body ? wrap(c, body, maxW - 24) : []
  const h = 18 + (title ? size + 8 : 0) + lines.length * (size + 4)
  const w = maxW
  holo(c, x - w / 2, y - h / 2, w, h, color, a)
  c.save()
  c.globalAlpha *= clamp(a)
  let yy = y - h / 2 + 12
  if (title) {
    txt(c, title, x - w / 2 + 12, yy + size / 2, size * 0.92, color, { font: MONO, weight: 700, align: "left" })
    yy += size + 8
  }
  lines.forEach((l) => {
    txt(c, l, x - w / 2 + 12, yy + size / 2, size, "#e6eef8", { weight: 500, align: "left" })
    yy += size + 4
  })
  c.restore()
}

export function hexBadge(c: CanvasRenderingContext2D, x: number, y: number, r: number, top: string, bottom: string, color: string, a = 1) {
  if (a <= 0.01) return
  c.save()
  c.globalAlpha *= clamp(a)
  glow(c, x, y, r * 2.2, color, 0.32)
  c.beginPath()
  for (let i = 0; i < 6; i++) {
    const ang = Math.PI / 6 + (i * Math.PI) / 3
    const px = x + Math.cos(ang) * r
    const py = y + Math.sin(ang) * r
    if (i) c.lineTo(px, py)
    else c.moveTo(px, py)
  }
  c.closePath()
  const g = c.createLinearGradient(x, y - r, x, y + r)
  g.addColorStop(0, color)
  g.addColorStop(1, shade(color, 0.45))
  c.fillStyle = g
  c.fill()
  c.strokeStyle = "rgba(255,255,255,0.8)"
  c.lineWidth = 1.5
  c.stroke()
  txt(c, top, x, y - r * 0.2, r * 0.34, "#04121a", { font: MONO, weight: 800 })
  txt(c, bottom, x, y + r * 0.26, r * 0.34, "#04121a", { font: MONO, weight: 800 })
  c.restore()
}

export interface ServerOpts {
  label?: string
  down?: boolean
  ports?: boolean
}

export function server(c: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, o: ServerOpts = {}) {
  const down = !!o.down
  const col = down ? RED : MINT
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  glow(c, 0, -50, 120, col, 0.16)
  c.fillStyle = "#0e1520"
  c.beginPath()
  c.ellipse(0, 0, 72, 12, 0, 0, TAU)
  c.fill()
  c.strokeStyle = rgba(col, 0.5)
  c.lineWidth = 1.2
  c.stroke()
  const w = 72
  const h = 118
  const d = 14
  c.fillStyle = "#1c2738"
  c.beginPath()
  c.moveTo(-w / 2, -h)
  c.lineTo(-w / 2 + d, -h - d)
  c.lineTo(w / 2 + d, -h - d)
  c.lineTo(w / 2, -h)
  c.closePath()
  c.fill()
  c.fillStyle = "#0a0f17"
  c.beginPath()
  c.moveTo(w / 2, -h)
  c.lineTo(w / 2 + d, -h - d)
  c.lineTo(w / 2 + d, -d - 4)
  c.lineTo(w / 2, -4)
  c.closePath()
  c.fill()
  const fg = c.createLinearGradient(0, -h, 0, 0)
  fg.addColorStop(0, "#162030")
  fg.addColorStop(1, "#0a0f18")
  rr(c, -w / 2, -h, w, h - 4, 4)
  c.fillStyle = fg
  c.fill()
  c.strokeStyle = "rgba(255,255,255,0.09)"
  c.lineWidth = 1
  c.stroke()
  for (let i = 0; i < 7; i++) {
    const uy = -h + 9 + i * 15
    c.fillStyle = "#0e1622"
    c.fillRect(-w / 2 + 6, uy, w - 12, 11)
    const on = Math.sin(t * (2 + i) + i * 1.3) > -0.2
    c.fillStyle = down ? (on ? RED : "#5a1b1b") : on ? MINT : "#145c45"
    c.fillRect(w / 2 - 15, uy + 4, 4, 3)
    c.fillStyle = Math.sin(t * 7 + i * 2.1) > 0.6 ? AMBER : "#3a2a10"
    c.fillRect(w / 2 - 22, uy + 4, 4, 3)
    c.fillStyle = "rgba(255,255,255,0.05)"
    c.fillRect(-w / 2 + 10, uy + 4, 22, 3)
  }
  txt(c, o.label ?? "MGMT-BACKEND", d / 2, -h - d - 12, 9, down ? "#ffb3ad" : "#cfe0f2", { font: MONO, weight: 700, spacing: 1 })
  if (o.ports) {
    const pill = (px: number, label: string) => {
      rr(c, px - 30, 12, 60, 18, 9)
      c.fillStyle = "rgba(6,10,16,0.9)"
      c.fill()
      c.strokeStyle = rgba(col, 0.7)
      c.lineWidth = 1.2
      c.stroke()
      c.fillStyle = col
      c.beginPath()
      c.arc(px - 20, 21, 3, 0, TAU)
      c.fill()
      txt(c, label, px + 5, 21.5, 8.5, "#e6eef8", { font: MONO, weight: 700 })
    }
    pill(-34, ":22 ssh")
    pill(34, ":5000 app")
  }
  c.restore()
}

export function iconChip(c: CanvasRenderingContext2D, x: number, y: number, r: number, kind: string, color: string, a = 1) {
  if (a <= 0.01) return
  c.save()
  c.globalAlpha *= clamp(a)
  glow(c, x, y, r * 2, color, 0.3)
  c.fillStyle = "rgba(6,11,18,0.9)"
  c.strokeStyle = color
  c.lineWidth = 1.6
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
  c.stroke()
  c.translate(x, y)
  c.scale(r / 20, r / 20)
  c.lineWidth = 2.4
  c.lineCap = "round"
  c.lineJoin = "round"
  c.beginPath()
  switch (kind) {
    case "lock":
      c.rect(-7, -1, 14, 11)
      c.moveTo(-4.5, -1)
      c.arc(0, -2, 4.5, Math.PI, 0)
      break
    case "db":
      c.ellipse(0, -7, 8, 3, 0, 0, TAU)
      c.moveTo(-8, -7)
      c.lineTo(-8, 7)
      c.moveTo(8, -7)
      c.lineTo(8, 7)
      c.moveTo(8, 7)
      c.ellipse(0, 7, 8, 3, 0, 0, Math.PI)
      c.moveTo(8, 0)
      c.ellipse(0, 0, 8, 3, 0, 0, Math.PI)
      break
    case "eye":
      c.moveTo(-10, 0)
      c.quadraticCurveTo(0, -10, 10, 0)
      c.quadraticCurveTo(0, 10, -10, 0)
      c.moveTo(3, 0)
      c.arc(0, 0, 3, 0, TAU)
      break
    case "ban":
      c.arc(0, 0, 8, 0, TAU)
      c.moveTo(-5.6, -5.6)
      c.lineTo(5.6, 5.6)
      break
    case "box":
      c.rect(-8, -3, 16, 11)
      c.rect(-9.5, -8, 19, 5)
      c.moveTo(-3, 2)
      c.lineTo(3, 2)
      break
    case "chip":
      c.rect(-6, -6, 12, 12)
      for (const k of [-3, 0, 3]) {
        c.moveTo(k, -6)
        c.lineTo(k, -10)
        c.moveTo(k, 6)
        c.lineTo(k, 10)
        c.moveTo(-6, k)
        c.lineTo(-10, k)
        c.moveTo(6, k)
        c.lineTo(10, k)
      }
      break
    case "gauge":
      c.arc(0, 4, 9, Math.PI, 0)
      c.moveTo(0, 4)
      c.lineTo(5, -3)
      break
    case "scan":
      c.arc(-2, -2, 6, 0, TAU)
      c.moveTo(2.5, 2.5)
      c.lineTo(8, 8)
      break
  }
  c.stroke()
  c.restore()
}

export function signpost(c: CanvasRenderingContext2D, x: number, gy: number, label: string, color: string, lit: number, dir: number) {
  c.fillStyle = "#1a1530"
  c.fillRect(x - 3, gy - 118, 6, 118)
  const w = 150
  const bx = x - w / 2
  const by = gy - 150
  if (lit > 0) glow(c, x, by + 18, 120, color, 0.35 * lit)
  c.beginPath()
  if (dir > 0) {
    c.moveTo(bx, by)
    c.lineTo(bx + w - 12, by)
    c.lineTo(bx + w + 6, by + 18)
    c.lineTo(bx + w - 12, by + 36)
    c.lineTo(bx, by + 36)
  } else {
    c.moveTo(bx + w, by)
    c.lineTo(bx + 12, by)
    c.lineTo(bx - 6, by + 18)
    c.lineTo(bx + 12, by + 36)
    c.lineTo(bx + w, by + 36)
  }
  c.closePath()
  c.fillStyle = mix("#0c0a1c", "#14203a", lit)
  c.fill()
  c.strokeStyle = rgba(color, 0.4 + 0.6 * lit)
  c.lineWidth = 1.6
  c.stroke()
  c.font = `700 11px ${MONO}`
  const lines = wrap(c, label, w - 26)
  lines.forEach((l, i) => txt(c, l, x + dir * 2, by + 18 + (i - (lines.length - 1) / 2) * 13, 10.5, mix("#7d86a8", "#ffffff", lit), { font: MONO, weight: 700 }))
}

export const PHASE_COLORS = [MINT, CYAN, AMBER]
export const phaseOf = (day: number) => (day <= 7 ? 0 : day <= 14 ? 1 : 2)

export function calendar(c: CanvasRenderingContext2D, x: number, y: number, w: number, lit: number, t: number, a = 1) {
  if (a <= 0.01) return
  const cols = 6
  const cell = w / cols
  c.save()
  c.globalAlpha *= clamp(a)
  for (let d = 1; d <= 17; d++) {
    const i = d - 1
    const cx = x - w / 2 + (i % cols) * cell
    const cy = y + Math.floor(i / cols) * cell
    const col = PHASE_COLORS[phaseOf(d)]
    const on = d <= lit
    rr(c, cx + 3, cy + 3, cell - 6, cell - 6, 6)
    c.fillStyle = on ? rgba(col, 0.85) : "rgba(255,255,255,0.05)"
    c.fill()
    c.strokeStyle = rgba(col, on ? 0.9 : 0.25)
    c.lineWidth = 1
    c.stroke()
    if (on && d === Math.ceil(lit)) glow(c, cx + cell / 2, cy + cell / 2, cell, col, 0.4 + 0.2 * Math.sin(t * 6))
    txt(c, String(d), cx + cell / 2, cy + cell / 2, cell * 0.32, on ? "#04121a" : "rgba(255,255,255,0.4)", { font: MONO, weight: 800 })
  }
  c.restore()
}
