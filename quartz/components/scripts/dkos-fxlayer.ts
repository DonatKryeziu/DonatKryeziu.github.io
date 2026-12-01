// DK-OS effects layer: one full-screen canvas above the desktop for the small bursts of
// feedback that make the interface feel physical: a ripple under a click, the puff of dust
// when a window closes, confetti for an unlocked achievement. The frame loop only runs
// while something is on screen, and the layer does nothing in lite mode or with reduced
// motion.

import { isLite } from "./dkos-fx"

interface Dot {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  size: number
  color: string
  g: number
  rot: number
  spin: number
  kind: number
}

interface Ring {
  x: number
  y: number
  t: number
  max: number
  r: number
  color: string
}

export interface FxLayer {
  ripple: (x: number, y: number, r?: number) => void
  burst: (x: number, y: number, n?: number, speed?: number, color?: string) => void
  confetti: (x: number, y: number, n?: number) => void
  dissolve: (r: { left: number; top: number; width: number; height: number }) => void
  setAccent: (rgb: string) => void
  destroy: () => void
}

const PARTY = ["76,201,255", "167,139,255", "255,110,199", "255,190,84", "255,255,255"]

export function mountFxLayer(root: HTMLElement, reduceMotion: boolean): FxLayer {
  const canvas = document.createElement("canvas")
  canvas.className = "os-fx"
  canvas.setAttribute("aria-hidden", "true")
  root.appendChild(canvas)
  const ctx = canvas.getContext("2d")!
  let dots: Dot[] = []
  let rings: Ring[] = []
  let acc = "46,242,160"
  let raf = 0
  let last = 0
  let w = 0
  let h = 0
  let dpr = 1
  const off = () => reduceMotion || isLite()

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    w = root.clientWidth
    h = root.clientHeight
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
  }
  resize()
  window.addEventListener("resize", resize)

  const frame = (now: number) => {
    raf = 0
    const dt = Math.max(0, Math.min(0.05, last ? (now - last) / 1000 : 1 / 60))
    last = now
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.globalCompositeOperation = "lighter"
    const keepR: Ring[] = []
    for (const r of rings) {
      r.t += dt
      const k = r.t / r.max
      if (k >= 1) continue
      const e = 1 - (1 - k) ** 3
      ctx.strokeStyle = `rgba(${r.color},${(1 - k) * 0.7})`
      ctx.lineWidth = 2 * (1 - k) + 0.4
      ctx.beginPath()
      ctx.arc(r.x, r.y, 3 + e * r.r, 0, Math.PI * 2)
      ctx.stroke()
      keepR.push(r)
    }
    rings = keepR
    const keep: Dot[] = []
    for (const d of dots) {
      d.life -= dt
      if (d.life <= 0) continue
      const drag = Math.exp(-(d.kind ? 1.1 : 2.4) * dt)
      d.vx *= drag
      d.vy = d.vy * drag + d.g * dt
      d.x += d.vx * dt
      d.y += d.vy * dt
      d.rot += d.spin * dt
      const a = Math.min(1, d.life / (d.max * 0.5))
      if (d.kind) {
        ctx.globalCompositeOperation = "source-over"
        ctx.save()
        ctx.translate(d.x, d.y)
        ctx.rotate(d.rot)
        ctx.fillStyle = `rgba(${d.color},${a})`
        ctx.fillRect(-d.size, -d.size * 0.5 * Math.cos(d.rot * 1.7), d.size * 2, d.size * Math.cos(d.rot * 1.7))
        ctx.restore()
        ctx.globalCompositeOperation = "lighter"
      } else {
        ctx.fillStyle = `rgba(${d.color},${a * 0.22})`
        ctx.beginPath()
        ctx.arc(d.x, d.y, d.size * 3, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = `rgba(${d.color},${a})`
        ctx.beginPath()
        ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2)
        ctx.fill()
      }
      keep.push(d)
    }
    dots = keep
    ctx.globalCompositeOperation = "source-over"
    if (dots.length || rings.length) raf = requestAnimationFrame(frame)
    else ctx.clearRect(0, 0, w, h)
  }

  const kick = () => {
    if (raf) return
    last = 0
    raf = requestAnimationFrame(frame)
  }

  const push = (d: Dot) => {
    if (dots.length < 520) dots.push(d)
  }

  return {
    ripple: (x, y, r = 46) => {
      if (off()) return
      rings.push({ x, y, t: 0, max: 0.55, r, color: acc })
      kick()
    },
    burst: (x, y, n = 14, speed = 220, color) => {
      if (off()) return
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2
        const v = speed * (0.3 + Math.random() * 0.7)
        const life = 0.35 + Math.random() * 0.45
        push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, size: 1 + Math.random() * 1.6, color: color ?? acc, g: 0, rot: 0, spin: 0, kind: 0 })
      }
      kick()
    },
    confetti: (x, y, n = 70) => {
      if (off()) return
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4
        const v = 260 + Math.random() * 420
        const life = 1.1 + Math.random() * 0.9
        push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          life,
          max: life,
          size: 3 + Math.random() * 3,
          color: i % 3 === 0 ? acc : PARTY[i % PARTY.length],
          g: 900,
          rot: Math.random() * 6,
          spin: (Math.random() - 0.5) * 14,
          kind: 1,
        })
      }
      kick()
    },
    dissolve: (r) => {
      if (off()) return
      const n = Math.min(70, Math.round((r.width + r.height) / 16))
      const cx = r.left + r.width / 2
      for (let i = 0; i < n; i++) {
        const x = r.left + Math.random() * r.width
        const y = r.top + Math.random() * r.height
        const life = 0.4 + Math.random() * 0.5
        push({ x, y, vx: ((x - cx) / Math.max(1, r.width)) * 260, vy: -30 - Math.random() * 150, life, max: life, size: 1 + Math.random() * 1.7, color: acc, g: -60, rot: 0, spin: 0, kind: 0 })
      }
      kick()
    },
    setAccent: (rgb) => {
      acc = rgb
    },
    destroy: () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener("resize", resize)
      canvas.remove()
    },
  }
}
