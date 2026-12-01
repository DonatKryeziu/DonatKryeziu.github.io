// DK-OS System Monitor: live numbers about this page, all measured in the visitor's own
// browser: frames per second, frame time, JavaScript memory where the browser reports it,
// DOM size, and the open windows, which can be focused or closed from here like processes.

import { esc } from "./cvshell"
import { fxMode } from "./dkos-fx"

export interface MonitorHooks {
  wins: () => { id: string; app: string; title: string; min: boolean }[]
  close: (id: string) => void
  focus: (id: string) => void
  tile: (app: string) => string
  booted: number
}

export function mountMonitor(host: HTMLElement, hooks: MonitorHooks): { destroy: () => void; setPaused: (p: boolean) => void } {
  host.classList.add("app-mon")
  host.innerHTML = `
    <div class="mon-top">
      <div class="mon-fps"><b data-m="fps">--</b><span>frames per second</span></div>
      <canvas class="mon-graph" aria-hidden="true"></canvas>
    </div>
    <dl class="mon-stats">
      <div><dt>frame time</dt><dd data-m="ms">--</dd></div>
      <div><dt>JS memory</dt><dd data-m="mem">--</dd></div>
      <div><dt>DOM nodes</dt><dd data-m="dom">--</dd></div>
      <div><dt>viewport</dt><dd data-m="view">--</dd></div>
      <div><dt>effects</dt><dd data-m="fx">--</dd></div>
      <div><dt>uptime</dt><dd data-m="up">--</dd></div>
    </dl>
    <div class="mon-h"><span>open windows</span><span data-m="count"></span></div>
    <div class="mon-list os-scroll" role="list"></div>
    <div class="mon-foot">Measured live in your browser. Nothing is sent anywhere.</div>`
  const $ = (k: string) => host.querySelector(`[data-m="${k}"]`) as HTMLElement
  const list = host.querySelector(".mon-list") as HTMLElement
  const canvas = host.querySelector("canvas") as HTMLCanvasElement
  const ctx = canvas.getContext("2d")!
  const hist: number[] = []
  let raf = 0
  let last = 0
  let acc = 0
  let frames = 0
  let slow = 0
  let paused = false
  let destroyed = false
  let lastList = ""

  const draw = () => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    if (canvas.width !== Math.round(w * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const top = Math.max(60, ...hist) * 1.1
    ctx.strokeStyle = "rgba(255,255,255,0.07)"
    ctx.lineWidth = 1
    ctx.beginPath()
    for (const f of [30, 60]) {
      const y = h - (f / top) * h
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
    }
    ctx.stroke()
    if (hist.length < 2) return
    const step = w / 79
    const x0 = w - (hist.length - 1) * step
    const css = getComputedStyle(host)
    const rgb = css.getPropertyValue("--acc").trim() || "46,242,160"
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, `rgba(${rgb},0.35)`)
    g.addColorStop(1, `rgba(${rgb},0)`)
    ctx.beginPath()
    hist.forEach((f, i) => {
      const x = x0 + i * step
      const y = h - (Math.min(f, top) / top) * h
      if (i) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    })
    ctx.strokeStyle = `rgb(${rgb})`
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.lineTo(w, h)
    ctx.lineTo(x0, h)
    ctx.closePath()
    ctx.fillStyle = g
    ctx.fill()
  }

  const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`

  const sample = () => {
    const fps = frames / Math.max(acc, 0.001)
    hist.push(fps)
    if (hist.length > 80) hist.shift()
    $("fps").textContent = String(Math.round(fps))
    $("ms").textContent = `${(1000 / Math.max(fps, 1)).toFixed(1)} ms`
    const mem = (performance as any).memory
    $("mem").textContent = mem ? `${(mem.usedJSHeapSize / 1048576).toFixed(0)} MB` : "not reported"
    $("view").textContent = `${window.innerWidth} × ${window.innerHeight} @${(window.devicePixelRatio || 1).toFixed(2)}x`
    $("fx").textContent = fxMode()
    $("up").textContent = clock((performance.now() - hooks.booted) / 1000)
    if (++slow % 4 === 1) $("dom").textContent = String(document.getElementsByTagName("*").length)
    const ws = hooks.wins()
    $("count").textContent = String(ws.length)
    const key = ws.map((w) => w.id + w.title + w.min).join("|")
    if (key !== lastList) {
      lastList = key
      list.innerHTML = ws
        .map(
          (w) =>
            `<div class="mon-row" role="listitem"><button type="button" class="mon-name" data-focus="${esc(w.id)}">${hooks.tile(w.app)}<span>${esc(w.title)}</span>${w.min ? "<small>minimised</small>" : ""}</button><button type="button" class="mon-kill" data-kill="${esc(w.id)}" aria-label="Close ${esc(w.title)}">end</button></div>`,
        )
        .join("")
    }
    draw()
  }

  const frame = (now: number) => {
    raf = 0
    if (destroyed || paused) return
    if (last) {
      acc += (now - last) / 1000
      frames++
      if (acc >= 0.5) {
        sample()
        acc = 0
        frames = 0
      }
    }
    last = now
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)

  list.addEventListener("click", (e) => {
    const t = e.target as HTMLElement
    const kill = t.closest("[data-kill]") as HTMLElement | null
    const focus = t.closest("[data-focus]") as HTMLElement | null
    if (kill) hooks.close(kill.dataset.kill!)
    else if (focus) hooks.focus(focus.dataset.focus!)
  })

  return {
    destroy: () => {
      destroyed = true
      if (raf) cancelAnimationFrame(raf)
    },
    setPaused: (p) => {
      paused = p
      if (!p && !raf) {
        last = 0
        raf = requestAnimationFrame(frame)
      }
    },
  }
}
