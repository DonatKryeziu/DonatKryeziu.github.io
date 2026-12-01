// DK-OS companion: DK-01, the robot from Story Mode, lives on the desktop. It stands on the
// dock, watches the pointer, wanders, perches on the active window, dozes off when nothing
// happens, can be picked up and thrown, and leads the guided tour. It is drawn by the same
// code as in the story, on a small canvas of its own.

import { el } from "./cvshell"
import { isLite, play } from "./dkos-fx"
import { Bot, Face, MONO, PART, clamp, drawBot, easeInOut, lerp, newBot, pose, tickBot, txt } from "./dkos-story-kit"

export interface BuddyOpts {
  root: HTMLElement
  dock: HTMLElement
  reduceMotion: boolean
  phone: () => boolean
  // the title bar DK-01 may sit on, or null when there is no suitable window
  perch: () => HTMLElement | null
  // true when a window covers the point, so DK-01 fades and lets clicks through
  covered: (x: number, y: number) => boolean
  onAction: (action: string) => void
  onToss: () => void
  onLand: (x: number, y: number) => void
}

export interface BuddyHandle {
  destroy: () => void
  show: (on: boolean, drop?: boolean) => void
  shown: () => boolean
  say: (text: string, ms?: number) => void
  hush: () => void
  react: (kind: "look" | "happy" | "alarm") => void
  flyTo: (x: number, y: number) => Promise<void>
  goHome: () => Promise<void>
  // true while the tour drives DK-01: no wandering, no sleeping
  control: (on: boolean) => void
}

type Mode = "stand" | "walk" | "fly" | "fall" | "drag" | "sit" | "sleep"

const CW = 170
const CH = 204
const OX = 85
const OY = 178
const TIPS = [
  "Psst. Right-click the desktop.",
  "Ctrl K searches everything.",
  "Drag the globe. It spins.",
  "You can pick me up. Gently!",
  "Press t to tile the windows.",
  "The control center changes the colours.",
]
const OUCH = ["Wheee!", "Again!", "I meant to do that.", "Nice throw.", "Ten out of ten landing."]
const MENU = `<b>Hi, I'm DK-01.</b><span>Donat's guide robot. What shall we do?</span>
<div class="bb-acts">
  <button type="button" data-b="tour">▶ Quick tour</button>
  <button type="button" data-b="story">My story</button>
  <button type="button" data-b="cv">Quick CV</button>
  <button type="button" data-b="surprise">Surprise me</button>
  <button type="button" data-b="hide" class="wide">Hide me</button>
</div>`

export function mountBuddy(o: BuddyOpts): BuddyHandle {
  const wrap = el("div", "os-buddy")
  wrap.innerHTML = `<canvas aria-hidden="true"></canvas><button class="os-buddy-hit" type="button" aria-label="DK-01, the guide robot. Press Enter for options, or drag it around."></button>`
  const bubble = el("div", "os-buddy-say")
  bubble.hidden = true
  bubble.setAttribute("role", "status")
  o.root.append(wrap, bubble)
  const canvas = wrap.querySelector("canvas") as HTMLCanvasElement
  const hit = wrap.querySelector(".os-buddy-hit") as HTMLElement
  const ctx = canvas.getContext("2d")!
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(CW * dpr)
  canvas.height = Math.round(CH * dpr)

  const bot: Bot = newBot()
  bot.parts = PART.LINUX | PART.PACK | PART.DISH | PART.JETS
  bot.patches = 7
  const S = () => (o.phone() ? 0.5 : 0.62)

  let x = 0
  let y = 0
  let vx = 0
  let vy = 0
  let mode: Mode = "stand"
  let face = -1
  let walkTo = 0
  let walkPh = 0
  let t = 0
  let nextAct = 5
  let lastMove = 0
  let visible = false
  let placed = false
  let controlled = false
  let raf = 0
  let last = 0
  let odd = false
  let destroyed = false
  const ptr = { x: 0, y: 0, seen: false }
  let expr: Face = "idle"
  let exprUntil = 0
  let waveUntil = 0
  let hopT = -9
  let squashT = -9
  let dizzyUntil = 0
  let thrown = false
  let perchEl: HTMLElement | null = null
  let perchRx = 0
  let sway = 0
  let fly: { x0: number; y0: number; x1: number; y1: number; t0: number; dur: number; done: () => void } | null = null
  let drag: { id: number; sx: number; sy: number; moved: boolean; lx: number; ly: number; lt: number; vx: number; vy: number } | null = null
  let tips = 0
  let lastTip = -99
  let sayText = ""
  let sayShown = 0
  let sayUntil = 0
  let menuOpen = false
  let ghostT = 0

  const rr = () => o.root.getBoundingClientRect()
  const dockTop = () => o.dock.getBoundingClientRect().top - rr().top + 6
  const dockRange = (): [number, number] => {
    const r = o.dock.getBoundingClientRect()
    const left = rr().left
    return [r.left - left + 24, r.right - left - 24]
  }
  const floorY = () => o.root.clientHeight - 6

  // ------------------------------------------------------------ speech bubble

  const placeBubble = () => {
    if (bubble.hidden) return
    const W = o.root.clientWidth
    const half = bubble.offsetWidth / 2
    const top = y - (mode === "sit" ? 128 : 158) * S() - 12
    bubble.style.left = clamp(x, half + 8, W - half - 8) + "px"
    bubble.style.top = Math.max(bubble.offsetHeight + 38, top) + "px"
  }

  const hush = () => {
    bubble.hidden = true
    bubble.classList.remove("menu")
    sayText = ""
    sayUntil = 0
    menuOpen = false
  }

  const say = (text: string, ms = 4200) => {
    if (!visible) return
    menuOpen = false
    bubble.classList.remove("menu")
    bubble.textContent = ""
    bubble.hidden = false
    sayText = text
    sayShown = 0
    sayUntil = t + ms / 1000
    if (o.reduceMotion) {
      bubble.textContent = text
      sayShown = text.length
    }
    placeBubble()
  }

  const toggleMenu = () => {
    if (menuOpen) return hush()
    wake()
    sayText = ""
    bubble.innerHTML = MENU
    bubble.classList.add("menu")
    bubble.hidden = false
    menuOpen = true
    sayUntil = t + 14
    waveUntil = t + 1.4
    placeBubble()
  }

  bubble.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest("[data-b]") as HTMLElement | null
    if (!b) return
    hush()
    o.onAction(b.dataset.b!)
  })

  // ------------------------------------------------------------ movement

  const wake = () => {
    lastMove = t
    if (mode === "sleep") {
      mode = "stand"
      expr = "wow"
      exprUntil = t + 0.9
      hopT = t
    }
  }

  const cancelFly = () => {
    if (!fly) return
    const f = fly
    fly = null
    f.done()
  }

  const flyTo = (tx: number, ty: number): Promise<void> =>
    new Promise((resolve) => {
      cancelFly()
      perchEl = null
      if (!visible || o.reduceMotion) {
        x = tx
        y = ty
        mode = "stand"
        resolve()
        return
      }
      const dist = Math.hypot(tx - x, ty - y)
      fly = { x0: x, y0: y, x1: tx, y1: ty, t0: t, dur: 0.45 + dist / 950, done: resolve }
      mode = "fly"
    })

  const goHome = () => {
    const [d0, d1] = dockRange()
    return flyTo(lerp(d0, d1, 0.72 + Math.random() * 0.22), dockTop())
  }

  const perchOn = (bar: HTMLElement) => {
    const r = bar.getBoundingClientRect()
    if (r.width < 200 || r.top < 96) return
    const rx = r.width * (0.3 + Math.random() * 0.4)
    void flyTo(r.left - rr().left + rx, r.top - rr().top + 3).then(() => {
      if (mode !== "stand" || controlled || !bar.isConnected) return
      const now = bar.getBoundingClientRect()
      if (Math.abs(now.top - rr().top + 3 - y) > 30) return void goHome()
      perchEl = bar
      perchRx = rx
      mode = "sit"
    })
  }

  const think = () => {
    if (t < nextAct) return
    nextAct = t + 7 + Math.random() * 9
    const r = Math.random()
    if (mode === "sit") {
      if (r < 0.3) void goHome()
      else if (r < 0.55) waveUntil = t + 1.3
      return
    }
    const bar = o.perch()
    if (r < 0.38) {
      const [d0, d1] = dockRange()
      walkTo = lerp(d0, d1, Math.random())
      mode = "walk"
    } else if (r < 0.6 && bar && !o.phone()) perchOn(bar)
    else if (r < 0.78) {
      if (Math.random() < 0.5) waveUntil = t + 1.4
      else hopT = t
    } else if (tips < TIPS.length && t - lastTip > 38 && t - lastMove > 5 && bubble.hidden) {
      lastTip = t
      say(TIPS[tips++], 5200)
    }
  }

  const landed = () => {
    o.onLand(x, y)
    play("click")
    if (thrown) {
      thrown = false
      dizzyUntil = t + 1.1
      say(OUCH[Math.floor(Math.random() * OUCH.length)], 2400)
    }
    const [d0, d1] = dockRange()
    const onDock = x > d0 - 12 && x < d1 + 12
    if (!onDock) nextAct = t + 1.1
    else nextAct = Math.max(nextAct, t + 3)
    homeSoon = !onDock
  }
  let homeSoon = false
  let lastW = 0

  const update = (dt: number) => {
    // the dock moves when the window changes size (also on phones that rotate)
    const curW = o.root.clientWidth
    if (lastW && curW !== lastW) onResize()
    lastW = curW
    t += dt
    tickBot(bot, dt)
    const W = o.root.clientWidth
    const [d0, d1] = dockRange()
    if (mode === "fly" && fly) {
      const p = clamp((t - fly.t0) / fly.dur)
      const e = easeInOut(p)
      const arc = Math.sin(p * Math.PI) * Math.min(90, Math.hypot(fly.x1 - fly.x0, fly.y1 - fly.y0) * 0.22)
      const nx = lerp(fly.x0, fly.x1, e)
      vx = (nx - x) / Math.max(dt, 0.001)
      x = nx
      y = lerp(fly.y0, fly.y1, e) - arc
      if (Math.abs(fly.x1 - fly.x0) > 8) face = fly.x1 > fly.x0 ? 1 : -1
      if (p >= 1) {
        const f = fly
        fly = null
        mode = "stand"
        squashT = t
        vx = 0
        f.done()
      }
    } else if (mode === "fall") {
      vy += 2600 * dt
      x += vx * dt
      y += vy * dt
      if (x < 26) {
        x = 26
        vx = Math.abs(vx) * 0.5
      } else if (x > W - 26) {
        x = W - 26
        vx = -Math.abs(vx) * 0.5
      }
      if (y < 130 && vy < 0) {
        y = 130
        vy = Math.abs(vy) * 0.4
      }
      const gy = x > d0 - 12 && x < d1 + 12 ? dockTop() : floorY()
      if (y >= gy && vy > 0) {
        y = gy
        if (vy > 560) {
          vy = -vy * 0.36
          vx *= 0.65
          squashT = t
          o.onLand(x, y)
        } else {
          vy = 0
          vx = 0
          mode = "stand"
          squashT = t
          landed()
        }
      }
    } else if (mode === "sit") {
      const bar = perchEl
      if (!bar || !bar.isConnected || bar.closest(".is-min, .is-closing") || controlled) {
        perchEl = null
        mode = "fall"
        vx = 0
        vy = 0
      } else {
        const r = bar.getBoundingClientRect()
        const nx = clamp(r.left + perchRx, r.left + 26, r.right - 26) - rr().left
        sway = lerp(sway, clamp((nx - x) / Math.max(dt, 0.001) / 1400, -0.4, 0.4), 0.2)
        x = nx
        y = r.top - rr().top + 3
        if (r.top < 60) void goHome()
      }
    } else if (mode === "walk") {
      const dir = Math.sign(walkTo - x)
      if (dir) face = dir
      const step = 56 * dt
      walkPh += step * 0.15
      if (Math.abs(walkTo - x) <= step) {
        x = walkTo
        mode = "stand"
      } else x += dir * step
      y = dockTop()
    } else if (mode === "stand" || mode === "sleep") {
      if (homeSoon && t > nextAct) {
        homeSoon = false
        void goHome()
      } else if (!homeSoon && Math.abs(y - dockTop()) < 40) {
        y = dockTop()
        x = clamp(x, d0, d1)
      }
    }
    if (!controlled && !o.reduceMotion && !drag && !menuOpen && (mode === "stand" || mode === "sit")) think()
    if (mode === "stand" && !controlled && !homeSoon && t - lastMove > 75 && bubble.hidden) mode = "sleep"
    // the bubble types itself out, then leaves
    if (sayText && sayShown < sayText.length) {
      const before = Math.floor(sayShown)
      sayShown = Math.min(sayText.length, sayShown + dt * 46)
      const n = Math.floor(sayShown)
      if (n !== before) {
        bubble.textContent = sayText.slice(0, n)
        if (n % 3 === 0) play("key")
      }
    }
    if (sayUntil && t > sayUntil && !bubble.matches(":hover")) hush()
    // fade and let clicks through while a window covers DK-01
    if (t - ghostT > 0.4) {
      ghostT = t
      const ghost = mode !== "drag" && mode !== "sit" && mode !== "fly" && o.covered(x, y - 46 * S())
      wrap.classList.toggle("ghost", ghost)
    }
  }

  // ------------------------------------------------------------ drawing

  const draw = () => {
    const s = S()
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, CW, CH)
    pose(bot, OX, OY, s)
    bot.face = face
    const air = mode === "fly" || mode === "fall" || mode === "drag"
    if (air) bot.gy = OY + 500
    const hop = t - hopT < 0.42 ? Math.sin(((t - hopT) / 0.42) * Math.PI) * 16 : 0
    if (hop) {
      bot.y = OY - hop * s
      bot.gy = OY
    }
    const sq = t - squashT
    if (sq < 0.3) bot.squash = Math.sin((sq / 0.3) * Math.PI) * 0.5
    if (ptr.seen && mode !== "sleep") {
      bot.look = clamp((ptr.x - x) / 220, -1, 1) * face
      bot.lookY = clamp((ptr.y - (y - 100 * s)) / 220, -1, 1)
    }
    bot.expr = t < exprUntil ? expr : "idle"
    if (t < waveUntil) {
      bot.wave = 1
      bot.armF = 0.9
      bot.expr = "happy"
    }
    if (mode === "walk") {
      bot.moving = 1
      bot.walk = walkPh
    } else if (mode === "fly") {
      bot.jet = 1
      bot.tilt = 0.26 * clamp(Math.abs(vx) / 400)
      bot.armF = bot.armB = 0.12
      bot.expr = "determined"
    } else if (mode === "fall") {
      bot.expr = "wow"
      bot.armF = bot.armB = 1
      bot.tilt = clamp(vx / 1800, -0.4, 0.4) * face
    } else if (mode === "drag") {
      bot.expr = "wow"
      bot.armF = bot.armB = 1
      bot.tilt = clamp((drag?.vx ?? 0) / 1700, -0.55, 0.55) * face
    } else if (mode === "sit") {
      bot.sit = 1
      bot.tilt = sway * face
      if (bot.expr === "idle" && Math.sin(t * 0.7) > 0.6) bot.expr = "happy"
    } else if (mode === "sleep") {
      bot.expr = "off"
      bot.power = 0.5
      bot.tilt = 0.14
    }
    if (t < dizzyUntil) {
      bot.expr = "wow"
      bot.look = Math.sin(t * 16)
      bot.lookY = Math.cos(t * 16) * 0.6
    }
    // parked in mid-air (during the tour): hover on the rocket boots
    if (mode === "stand" && Math.abs(y - dockTop()) > 40 && Math.abs(y - floorY()) > 10) {
      bot.jet = 0.75
      bot.gy = OY + 500
      bot.y = OY + Math.sin(t * 3) * 3
    }
    drawBot(ctx, bot, t, isLite())
    if (mode === "sleep")
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.45 + i / 3) % 1
        txt(ctx, "z", OX + 26 * s + k * 26, OY - 150 * s - k * 34, 9 + k * 9, `rgba(190,215,255,${(1 - k) * 0.9})`, { font: MONO, weight: 800 })
      }
  }

  const frame = (now: number) => {
    raf = 0
    if (destroyed || !visible) return
    const dt = clamp(last ? (now - last) / 1000 : 1 / 60, 0, 0.05)
    last = now
    update(dt)
    odd = !odd
    // one bad frame must not stop DK-01 for good
    try {
      if (!isLite() || odd) draw()
    } catch {}
    wrap.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    placeBubble()
    raf = requestAnimationFrame(frame)
  }
  const loop = () => {
    if (raf || destroyed || !visible) return
    last = 0
    raf = requestAnimationFrame(frame)
  }

  // ------------------------------------------------------------ input

  const onPtr = (e: PointerEvent) => {
    const r = rr()
    ptr.x = e.clientX - r.left
    ptr.y = e.clientY - r.top
    ptr.seen = true
    if (Math.hypot(ptr.x - x, ptr.y - y + 50) < 260) wake()
    else lastMove = t
  }
  o.root.addEventListener("pointermove", onPtr, { passive: true })
  o.root.addEventListener("pointerdown", onPtr, { passive: true })

  hit.addEventListener("pointerdown", (e: PointerEvent) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    try {
      hit.setPointerCapture(e.pointerId)
    } catch {}
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, lx: e.clientX, ly: e.clientY, lt: performance.now(), vx: 0, vy: 0 }
    wake()
  })
  hit.addEventListener("pointermove", (e: PointerEvent) => {
    const d = drag
    if (!d || e.pointerId !== d.id) return
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return
    if (!d.moved) {
      d.moved = true
      cancelFly()
      perchEl = null
      homeSoon = false
      mode = "drag"
      hush()
    }
    const now = performance.now()
    const ms = Math.max(8, now - d.lt)
    d.vx = lerp(d.vx, ((e.clientX - d.lx) / ms) * 1000, 0.5)
    d.vy = lerp(d.vy, ((e.clientY - d.ly) / ms) * 1000, 0.5)
    d.lx = e.clientX
    d.ly = e.clientY
    d.lt = now
    const r = rr()
    x = e.clientX - r.left
    y = e.clientY - r.top + 100 * S()
  })
  const release = (e: PointerEvent) => {
    const d = drag
    if (!d || e.pointerId !== d.id) return
    drag = null
    if (!d.moved) return toggleMenu()
    const stale = performance.now() - d.lt > 90
    vx = stale ? 0 : clamp(d.vx, -2400, 2400)
    vy = stale ? 0 : clamp(d.vy, -2400, 2400)
    mode = "fall"
    thrown = Math.hypot(vx, vy) > 700
    if (thrown) o.onToss()
  }
  hit.addEventListener("pointerup", release)
  hit.addEventListener("pointercancel", release)
  hit.addEventListener("click", (e) => {
    if (e.detail === 0) toggleMenu()
  })
  const onDown = (e: PointerEvent) => {
    if (menuOpen && !(e.target as HTMLElement).closest(".os-buddy-say, .os-buddy-hit")) hush()
  }
  o.root.addEventListener("pointerdown", onDown, true)
  const onVis = () => {
    if (!document.hidden) loop()
  }
  document.addEventListener("visibilitychange", onVis)
  // after a resize or a phone rotation, step back onto the dock wherever it now is
  const onResize = () => {
    if (!placed || mode === "drag" || mode === "fly" || mode === "sit" || controlled) return
    const [d0, d1] = dockRange()
    x = clamp(x, d0, d1)
    y = dockTop()
    if (mode === "fall") mode = "stand"
    homeSoon = false
    wrap.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
  }
  window.addEventListener("resize", onResize)

  return {
    destroy: () => {
      destroyed = true
      if (raf) cancelAnimationFrame(raf)
      cancelFly()
      o.root.removeEventListener("pointermove", onPtr)
      o.root.removeEventListener("pointerdown", onPtr)
      o.root.removeEventListener("pointerdown", onDown, true)
      document.removeEventListener("visibilitychange", onVis)
      window.removeEventListener("resize", onResize)
      wrap.remove()
      bubble.remove()
    },
    show: (on, drop = false) => {
      visible = on
      wrap.classList.toggle("on", on)
      if (!on) {
        hush()
        cancelFly()
        return
      }
      if (!placed) {
        placed = true
        const [d0, d1] = dockRange()
        x = lerp(d0, d1, 0.86)
        y = dockTop()
        if (drop && !o.reduceMotion) {
          y = -40
          vx = 0
          vy = 200
          mode = "fall"
        }
      }
      draw()
      wrap.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      loop()
    },
    shown: () => visible,
    say,
    hush,
    react: (kind) => {
      if (!visible || mode === "sleep" || mode === "drag") return
      if (kind === "look") {
        expr = "wow"
        exprUntil = t + 0.9
      } else if (kind === "happy") {
        expr = "happy"
        exprUntil = t + 2.6
        waveUntil = t + 1.6
        if (mode === "stand") hopT = t
      } else {
        expr = "wow"
        exprUntil = t + 2
        if (mode === "stand") hopT = t
      }
    },
    flyTo,
    goHome,
    control: (on) => {
      controlled = on
      if (on) {
        wake()
        homeSoon = false
      } else nextAct = t + 6
    },
  }
}
