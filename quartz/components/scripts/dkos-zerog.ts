// DK-OS Zero-G: switch gravity off and the desktop icons float. They drift, bump into each
// other and the screen edges, and can be grabbed and thrown. Switching it back on sends
// every icon home. The icons keep their place in the layout; only an offset is animated.

interface Body {
  el: HTMLElement
  hx: number
  hy: number
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
}

export interface ZeroG {
  on: () => boolean
  toggle: () => boolean
  destroy: () => void
}

export function mountZeroG(root: HTMLElement, icons: () => HTMLElement[], reduceMotion: boolean): ZeroG {
  let bodies: Body[] = []
  let active = false
  let raf = 0
  let last = 0
  let held: { b: Body; id: number; ox: number; oy: number; lx: number; ly: number; lt: number; moved: number } | null = null
  const R = 38

  const frame = (now: number) => {
    raf = 0
    if (!active) return
    const dt = Math.max(0, Math.min(0.04, last ? (now - last) / 1000 : 1 / 60))
    last = now
    const W = root.clientWidth
    const H = root.clientHeight
    for (const b of bodies) {
      if (held?.b === b) continue
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.rot += b.vr * dt
      b.vx *= 1 - 0.12 * dt
      b.vy *= 1 - 0.12 * dt
      const cx = b.hx + b.x
      const cy = b.hy + b.y
      if (cx < R) {
        b.x = R - b.hx
        b.vx = Math.abs(b.vx) * 0.8
      } else if (cx > W - R) {
        b.x = W - R - b.hx
        b.vx = -Math.abs(b.vx) * 0.8
      }
      if (cy < R + 30) {
        b.y = R + 30 - b.hy
        b.vy = Math.abs(b.vy) * 0.8
      } else if (cy > H - R - 80) {
        b.y = H - R - 80 - b.hy
        b.vy = -Math.abs(b.vy) * 0.8
      }
    }
    for (let i = 0; i < bodies.length; i++)
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i]
        const b = bodies[j]
        const dx = b.hx + b.x - (a.hx + a.x)
        const dy = b.hy + b.y - (a.hy + a.y)
        const d = Math.hypot(dx, dy)
        if (d >= R * 2 || d < 0.01) continue
        const nx = dx / d
        const ny = dy / d
        const push = (R * 2 - d) / 2
        if (held?.b !== a) {
          a.x -= nx * push
          a.y -= ny * push
        }
        if (held?.b !== b) {
          b.x += nx * push
          b.y += ny * push
        }
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
        if (rel < 0) {
          a.vx += nx * rel * 0.9
          a.vy += ny * rel * 0.9
          b.vx -= nx * rel * 0.9
          b.vy -= ny * rel * 0.9
          a.vr += rel * 0.002
          b.vr -= rel * 0.002
        }
      }
    for (const b of bodies) {
      b.el.style.translate = `${b.x.toFixed(1)}px ${b.y.toFixed(1)}px`
      b.el.style.rotate = `${b.rot.toFixed(2)}rad`
    }
    raf = requestAnimationFrame(frame)
  }

  const down = (e: PointerEvent) => {
    if (!active || e.button !== 0) return
    const icon = (e.target as HTMLElement).closest(".os-icon") as HTMLElement | null
    const b = icon && bodies.find((q) => q.el === icon)
    if (!b) return
    held = { b, id: e.pointerId, ox: e.clientX - b.x, oy: e.clientY - b.y, lx: e.clientX, ly: e.clientY, lt: performance.now(), moved: 0 }
    b.vx = b.vy = 0
  }
  const move = (e: PointerEvent) => {
    const h = held
    if (!h || e.pointerId !== h.id) return
    const now = performance.now()
    const ms = Math.max(8, now - h.lt)
    h.b.vx = ((e.clientX - h.lx) / ms) * 1000
    h.b.vy = ((e.clientY - h.ly) / ms) * 1000
    h.moved += Math.abs(e.clientX - h.lx) + Math.abs(e.clientY - h.ly)
    h.lx = e.clientX
    h.ly = e.clientY
    h.lt = now
    h.b.x = e.clientX - h.ox
    h.b.y = e.clientY - h.oy
  }
  const up = (e: PointerEvent) => {
    const h = held
    if (!h || e.pointerId !== h.id) return
    held = null
    if (performance.now() - h.lt > 90) h.b.vx = h.b.vy = 0
    h.b.vx = Math.max(-1800, Math.min(1800, h.b.vx))
    h.b.vy = Math.max(-1800, Math.min(1800, h.b.vy))
    h.b.vr = h.b.vx * 0.0012
    // a drag must not count as the click that opens the app
    if (h.moved > 8) {
      const stop = (ev: Event) => {
        ev.stopPropagation()
        ev.preventDefault()
      }
      window.addEventListener("click", stop, { capture: true, once: true })
      setTimeout(() => window.removeEventListener("click", stop, true), 80)
    }
  }
  root.addEventListener("pointerdown", down)
  window.addEventListener("pointermove", move)
  window.addEventListener("pointerup", up)
  window.addEventListener("pointercancel", up)

  const start = () => {
    const rr = root.getBoundingClientRect()
    bodies = icons().map((el) => {
      const r = el.getBoundingClientRect()
      const a = Math.random() * Math.PI * 2
      const v = 30 + Math.random() * 70
      return { el, hx: r.left - rr.left + r.width / 2, hy: r.top - rr.top + r.height / 2, x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, rot: 0, vr: (Math.random() - 0.5) * 0.5 }
    })
    bodies.forEach((b) => (b.el.style.transition = "none"))
    active = true
    root.classList.add("zero-g")
    last = 0
    if (!reduceMotion) raf = requestAnimationFrame(frame)
  }

  const stop = () => {
    active = false
    held = null
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    root.classList.remove("zero-g")
    for (const b of bodies) {
      b.el.style.transition = "translate 0.7s cubic-bezier(.2,1.3,.4,1), rotate 0.7s cubic-bezier(.2,1.3,.4,1)"
      b.el.style.translate = ""
      b.el.style.rotate = ""
    }
    const done = bodies
    bodies = []
    setTimeout(() => done.forEach((b) => (b.el.style.transition = "")), 760)
  }

  return {
    on: () => active,
    toggle: () => {
      if (active) stop()
      else start()
      return active
    },
    destroy: () => {
      if (active) stop()
      root.removeEventListener("pointerdown", down)
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
    },
  }
}
