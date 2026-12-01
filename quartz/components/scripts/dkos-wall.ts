// DK-OS wallpaper: four live backgrounds drawn on one canvas, no libraries.
//  globe:  a network globe lit by the real sun. Drag it to spin it, click it to send a pulse
//          through the network. Satellites orbit it and arcs link home to two cloud regions.
//  aurora: slow curtains of light over a starfield and a mountain line.
//  warp:   a starfield flying past, steered by the pointer.
//  flow:   thousands of particles riding a slow current. They swirl around the pointer and
//          scatter from a click.

export type WallKind = "globe" | "aurora" | "warp" | "flow"
const WALL_KEY = "dk-wall"

export function wallKind(): WallKind {
  try {
    const v = localStorage.getItem(WALL_KEY)
    return v === "aurora" || v === "warp" || v === "flow" ? v : "globe"
  } catch {
    return "globe"
  }
}

function saveWallKind(k: WallKind) {
  try {
    localStorage.setItem(WALL_KEY, k)
  } catch {}
}

interface P3 {
  x: number
  y: number
  z: number
}

interface Marker {
  label: string
  lat: number
  lon: number
  color: string
  home?: boolean
}

const MARKERS: Marker[] = [
  { label: "kosovo · home", lat: 42.6, lon: 21.2, color: "#2ef2a0", home: true },
  { label: "eu-central-1", lat: 50.1, lon: 8.7, color: "#4cc9ff" },
  { label: "us-east-1", lat: 38.9, lon: -77.4, color: "#4cc9ff" },
]

const SATS = [
  { inc: 0.95, node: 0.4, speed: 0.21, phase: 0, r: 1.3, color: "76,201,255" },
  { inc: -0.55, node: 2.0, speed: 0.15, phase: 2.2, r: 1.42, color: "255,95,210" },
  { inc: 0.3, node: 4.1, speed: 0.27, phase: 4.3, r: 1.2, color: "46,242,160" },
]

const WARP_COLORS = ["235,245,255", "120,220,255", "120,255,200", "190,170,255"]
const FLOW_COLORS = ["46,242,160", "76,201,255", "155,123,255"]

function ll(lat: number, lon: number): P3 {
  const la = (lat * Math.PI) / 180
  const lo = (lon * Math.PI) / 180
  return { x: Math.cos(la) * Math.cos(lo), y: Math.sin(la), z: Math.cos(la) * Math.sin(lo) }
}

function slerp(a: P3, b: P3, t: number): P3 {
  const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z))
  const th = Math.acos(dot)
  if (th < 1e-6) return { ...a }
  const s = Math.sin(th)
  const wa = Math.sin((1 - t) * th) / s
  const wb = Math.sin(t * th) / s
  return { x: a.x * wa + b.x * wb, y: a.y * wa + b.y * wb, z: a.z * wa + b.z * wb }
}

// Where the sun is overhead right now (declination from the day of the year, longitude from
// UTC time), so the globe's day and night sides match the real world.
function sunVector(d: Date): P3 {
  const start = Date.UTC(d.getUTCFullYear(), 0, 0)
  const day = (d.getTime() - start) / 86400000
  const decl = -23.44 * Math.cos(((2 * Math.PI) / 365) * (day + 10))
  const hours = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600
  return ll(decl, (12 - hours) * 15)
}

let kosovoFmt: Intl.DateTimeFormat | null = null
function kosovoTime(d: Date): string {
  try {
    kosovoFmt = kosovoFmt ?? new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Belgrade" })
    return kosovoFmt.format(d)
  } catch {
    return d.toTimeString().slice(0, 5)
  }
}

export interface WallHandle {
  setLite: (on: boolean) => void
  setKind: (k: WallKind) => void
  kind: () => WallKind
  hitGlobe: (clientX: number, clientY: number) => boolean
  // a click from code: ripple, and a pulse through the globe when it lands on it
  poke: (clientX: number, clientY: number) => void
  rebuild: () => void
  destroy: () => void
}

export function mountWallpaper(
  canvas: HTMLCanvasElement,
  opts: { reduceMotion: boolean; phone: () => boolean; lite?: boolean },
): WallHandle {
  const ctx = canvas.getContext("2d")!
  let kind: WallKind = wallKind()
  let lite = !!opts.lite
  const still = () => opts.reduceMotion || lite
  let w = 0
  let h = 0
  let dpr = 1
  let pts: P3[] = []
  let edges: [number, number][] = []
  let adj: number[][] = []
  let stars: { x: number; y: number; r: number; p: number }[] = []
  let packets: { e: number; t: number; v: number; c: string }[] = []
  let warp: { x: number; y: number; z: number; pz: number; c: number }[] = []
  let flow: { x: number; y: number; age: number; life: number }[] = []
  let flowCv: HTMLCanvasElement | null = null
  let flowWarm = false
  const flowBursts: { x: number; y: number; t0: number }[] = []
  let ptrX = -9999
  let ptrY = -9999
  let ridge: number[] = []
  let yaw = -0.35
  let spin = 0
  let tiltOff = 0
  let mx = 0
  let my = 0
  let tmx = 0
  let tmy = 0
  let raf = 0
  let last = performance.now()
  let running = true
  let animUntil = 0
  let hover = -1
  let projected: { x: number; y: number; z: number }[] = []
  const G = { cx: 0, cy: 0, R: 0 }
  let drag: { id: number; x: number; y: number; sx: number; sy: number; t: number; moved: boolean; globe: boolean } | null = null
  const pulses: { t0: number; depth: Int16Array; max: number }[] = []
  const ripples: { x: number; y: number; t0: number; big: boolean }[] = []
  const trails: { x: number; y: number }[][] = SATS.map(() => [])

  const arcs = MARKERS.filter((m) => !m.home).map((m, i) => ({
    a: ll(MARKERS[0].lat, MARKERS[0].lon),
    b: ll(m.lat, m.lon),
    phase: i * 0.45,
  }))
  const marks = MARKERS.map((m) => ({ ...m, p: ll(m.lat, m.lon) }))

  const newWarp = (anyDepth: boolean) => {
    const z = anyDepth ? 0.05 + Math.random() * 0.95 : 1
    return { x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z, pz: z, c: Math.floor(Math.random() * WARP_COLORS.length) }
  }

  const newFlow = () => ({ x: Math.random() * (w || 1200), y: Math.random() * (h || 800), age: 0, life: 2.5 + Math.random() * 5 })

  function newPacket() {
    const palette = ["#2ef2a0", "#4cc9ff", "#4cc9ff", "#9b7bff"]
    return {
      e: Math.floor(Math.random() * Math.max(1, edges.length)),
      t: Math.random(),
      v: 0.25 + Math.random() * 0.55,
      c: palette[Math.floor(Math.random() * palette.length)],
    }
  }

  function build() {
    const phone = opts.phone()
    const n = phone ? 150 : 280
    pts = []
    const ga = Math.PI * (3 - Math.sqrt(5))
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2
      const r = Math.sqrt(1 - y * y)
      const th = ga * i
      const jitter = 0.035
      pts.push({
        x: Math.cos(th) * r + (Math.random() - 0.5) * jitter,
        y: y + (Math.random() - 0.5) * jitter,
        z: Math.sin(th) * r + (Math.random() - 0.5) * jitter,
      })
    }
    edges = []
    adj = pts.map(() => [])
    const seen = new Set<string>()
    for (let i = 0; i < n; i++) {
      const d: [number, number][] = []
      for (let j = 0; j < n; j++) {
        if (i === j) continue
        const dx = pts[i].x - pts[j].x
        const dy = pts[i].y - pts[j].y
        const dz = pts[i].z - pts[j].z
        d.push([dx * dx + dy * dy + dz * dz, j])
      }
      d.sort((a, b) => a[0] - b[0])
      for (let k = 0; k < 3; k++) {
        const j = d[k][1]
        const key = i < j ? i + ":" + j : j + ":" + i
        if (!seen.has(key)) {
          seen.add(key)
          edges.push([i, j])
          adj[i].push(j)
          adj[j].push(i)
        }
      }
    }
    stars = Array.from({ length: phone ? 70 : 150 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.1 + 0.2,
      p: Math.random() * Math.PI * 2,
    }))
    packets = Array.from({ length: phone ? 14 : 30 }, () => newPacket())
    warp = Array.from({ length: phone ? 220 : 460 }, () => newWarp(true))
    flow = Array.from({ length: phone ? 520 : 1500 }, () => newFlow())
    flowWarm = false
    const ph = [Math.random() * 6, Math.random() * 6, Math.random() * 6]
    ridge = Array.from({ length: 120 }, (_, i) => {
      const t = i / 119
      return 0.5 + 0.28 * Math.sin(t * 6.3 + ph[0]) + 0.14 * Math.sin(t * 15.7 + ph[1]) + 0.07 * Math.sin(t * 39 + ph[2])
    })
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.6)
    w = canvas.clientWidth
    h = canvas.clientHeight
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    flowCv = null
    flowWarm = false
    if (pts.length) draw(performance.now() / 1000, 0)
  }

  // ---------------------------------------------------------- loop
  function frame(now: number) {
    raf = 0
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const auto = !still()
    if (kind === "globe") {
      if (auto && !drag) yaw += dt * 0.07
      if (!drag && Math.abs(spin) > 0.00005) {
        yaw += spin
        spin *= Math.pow(0.93, dt * 60)
      }
      if (!drag) tiltOff *= Math.pow(0.985, dt * 60)
    }
    mx += (tmx - mx) * 0.04
    my += (tmy - my) * 0.04
    draw(now / 1000, auto ? dt : 0)
    if (running && (auto || drag || Math.abs(spin) > 0.0004 || now < animUntil)) raf = requestAnimationFrame(frame)
  }

  const ensureLoop = () => {
    if (raf || !running) return
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
  const kick = (ms: number) => {
    animUntil = Math.max(animUntil, performance.now() + ms)
    ensureLoop()
  }

  // ---------------------------------------------------------- drawing helpers
  function glows(time: number) {
    const g = (x: number, y: number, r: number, c: string) => {
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r)
      grad.addColorStop(0, c)
      grad.addColorStop(1, "rgba(0,0,0,0)")
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)
    }
    const m = Math.max(w, h)
    g(w * (0.15 + 0.05 * Math.sin(time * 0.05)) - mx * 30, h * 1.05 - my * 20, m * 0.7, "rgba(46,242,160,0.13)")
    g(w * (0.92 + 0.04 * Math.cos(time * 0.04)) + mx * 25, h * (-0.08 + 0.05 * Math.sin(time * 0.06)), m * 0.65, "rgba(155,123,255,0.16)")
    g(w * 0.55, h * 0.45, m * 0.45, "rgba(76,201,255,0.06)")
  }

  function drawStars(time: number, k: number) {
    for (const s of stars) {
      const a = (0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 1.3 + s.p))) * k
      ctx.fillStyle = `rgba(200,220,255,${a})`
      ctx.fillRect(s.x * w + mx * 6 * s.r, s.y * h + my * 6 * s.r, s.r, s.r)
    }
  }

  function drawRipples(time: number) {
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i]
      const k = (time - r.t0) / 0.9
      if (k >= 1) {
        ripples.splice(i, 1)
        continue
      }
      ctx.strokeStyle = `rgba(46,242,160,${(1 - k) * 0.7})`
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(r.x, r.y, 4 + k * (r.big ? 130 : 60), 0, Math.PI * 2)
      ctx.stroke()
      if (k < 0.5) {
        ctx.strokeStyle = `rgba(76,201,255,${(0.5 - k) * 0.8})`
        ctx.beginPath()
        ctx.arc(r.x, r.y, 2 + k * (r.big ? 70 : 30), 0, Math.PI * 2)
        ctx.stroke()
      }
    }
  }

  function draw(time: number, dt: number) {
    ctx.clearRect(0, 0, w, h)
    if (kind === "aurora") drawAurora(time)
    else if (kind === "warp") drawWarp(time, dt)
    else if (kind === "flow") drawFlow(time, dt)
    else drawGlobe(time, dt)
    drawRipples(time)
  }

  // ---------------------------------------------------------- globe
  function drawGlobe(time: number, dt: number) {
    const phone = opts.phone()
    ctx.fillStyle = "#04060a"
    ctx.fillRect(0, 0, w, h)
    glows(time)
    drawStars(time, 1)

    const R = phone ? Math.min(w * 0.46, h * 0.26) : Math.min(w, h) * 0.36
    const cx = phone ? w * 0.5 : w * 0.64 + mx * 14
    const cy = phone ? h * 0.8 : h * 0.54 + my * 10
    G.cx = cx
    G.cy = cy
    G.R = R
    const tilt = 0.32 + my * 0.12 + tiltOff
    const ry = yaw + mx * 0.25
    const cyw = Math.cos(ry)
    const syw = Math.sin(ry)
    const ct = Math.cos(tilt)
    const st = Math.sin(tilt)
    const proj = (p: P3, lift = 1) => {
      const x1 = p.x * cyw - p.z * syw
      const z1 = p.x * syw + p.z * cyw
      const y2 = p.y * ct - z1 * st
      const z2 = p.y * st + z1 * ct
      return { x: cx + x1 * R * lift, y: cy - y2 * R * lift, z: z2 }
    }

    const atm = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 1.25)
    atm.addColorStop(0, "rgba(76,201,255,0.0)")
    atm.addColorStop(0.35, "rgba(76,201,255,0.10)")
    atm.addColorStop(1, "rgba(76,201,255,0)")
    ctx.fillStyle = atm
    ctx.beginPath()
    ctx.arc(cx, cy, R * 1.25, 0, Math.PI * 2)
    ctx.fill()
    const core = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R)
    core.addColorStop(0, "rgba(20,40,60,0.55)")
    core.addColorStop(1, "rgba(5,10,18,0.85)")
    ctx.fillStyle = core
    ctx.beginPath()
    ctx.arc(cx, cy, R, 0, Math.PI * 2)
    ctx.fill()

    // sunlight: warm glow under the sun, shade on the far side
    const now = new Date()
    const S = sunVector(now)
    const sun = proj(S, 1)
    const anti = proj({ x: -S.x, y: -S.y, z: -S.z }, 1)
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, R, 0, Math.PI * 2)
    ctx.clip()
    if (sun.z > -0.3) {
      const sg = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, R * 1.05)
      sg.addColorStop(0, `rgba(255,232,180,${0.2 * Math.min(1, sun.z + 0.3)})`)
      sg.addColorStop(0.55, `rgba(120,210,255,${0.06 * Math.min(1, sun.z + 0.3)})`)
      sg.addColorStop(1, "rgba(0,0,0,0)")
      ctx.fillStyle = sg
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2)
    }
    if (anti.z > -0.3) {
      const ng = ctx.createRadialGradient(anti.x, anti.y, 0, anti.x, anti.y, R * 1.1)
      ng.addColorStop(0, `rgba(1,3,10,${0.42 * Math.min(1, anti.z + 0.3)})`)
      ng.addColorStop(1, "rgba(1,3,10,0)")
      ctx.fillStyle = ng
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2)
    }
    ctx.restore()

    ctx.lineWidth = 1
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath()
      for (let lon = 0; lon <= 360; lon += 6) {
        const q = proj(ll(lat, lon))
        if (lon === 0) ctx.moveTo(q.x, q.y)
        else ctx.lineTo(q.x, q.y)
      }
      ctx.strokeStyle = "rgba(76,201,255,0.06)"
      ctx.stroke()
    }

    const P = pts.map((p) => proj(p))
    projected = P
    for (const [i, j] of edges) {
      const a = P[i]
      const b = P[j]
      const z = (a.z + b.z) / 2
      const pi = pts[i]
      const pj = pts[j]
      const lit = (pi.x + pj.x) * S.x + (pi.y + pj.y) * S.y + (pi.z + pj.z) * S.z > 0
      const alpha = (z > 0 ? 0.07 + z * 0.22 : 0.03 + (z + 1) * 0.03) * (lit ? 1.15 : 0.6)
      ctx.strokeStyle = lit ? `rgba(130,215,240,${alpha})` : `rgba(90,130,205,${alpha})`
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()
    }
    for (let i = 0; i < P.length; i++) {
      const q = P[i]
      const p = pts[i]
      const light = p.x * S.x + p.y * S.y + p.z * S.z
      const front = q.z > 0
      const r = front ? 1 + q.z * 1.4 : 0.8
      if (!front) ctx.fillStyle = "rgba(120,160,200,0.12)"
      else if (Math.abs(light) < 0.07) ctx.fillStyle = `rgba(255,190,110,${0.55 + q.z * 0.4})`
      else if (light > 0) ctx.fillStyle = `rgba(205,245,255,${0.42 + q.z * 0.56})`
      else ctx.fillStyle = `rgba(110,150,215,${0.16 + q.z * 0.3})`
      ctx.beginPath()
      ctx.arc(q.x, q.y, r, 0, Math.PI * 2)
      ctx.fill()
    }

    // pulses travelling through the network after a click
    for (let pi = pulses.length - 1; pi >= 0; pi--) {
      const pu = pulses[pi]
      const age = time - pu.t0
      if (age > pu.max * 0.05 + 0.8) {
        pulses.splice(pi, 1)
        continue
      }
      const glow = (i: number) => {
        const d = pu.depth[i]
        if (d < 0) return 0
        const local = age - d * 0.05
        return local >= 0 && local < 0.65 ? 1 - local / 0.65 : 0
      }
      ctx.lineWidth = 1.6
      for (const [i, j] of edges) {
        const a = Math.min(glow(i), glow(j))
        if (a <= 0) continue
        const qa = P[i]
        const qb = P[j]
        const f = qa.z > 0 && qb.z > 0 ? 1 : 0.25
        ctx.strokeStyle = `rgba(46,242,160,${a * 0.85 * f})`
        ctx.beginPath()
        ctx.moveTo(qa.x, qa.y)
        ctx.lineTo(qb.x, qb.y)
        ctx.stroke()
      }
      for (let i = 0; i < P.length; i++) {
        const a = glow(i)
        if (a <= 0) continue
        const q = P[i]
        const f = q.z > 0 ? 1 : 0.3
        ctx.fillStyle = `rgba(190,255,230,${a * f})`
        ctx.beginPath()
        ctx.arc(q.x, q.y, (1.6 + 3.2 * a) * (q.z > 0 ? 1 : 0.6), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.lineWidth = 1
    }

    for (const pk of packets) {
      pk.t += pk.v * dt
      if (pk.t >= 1) Object.assign(pk, newPacket(), { t: 0 })
      const e = edges[pk.e]
      if (!e) continue
      const a = P[e[0]]
      const b = P[e[1]]
      const z = a.z + (b.z - a.z) * pk.t
      if (z < -0.1) continue
      const x = a.x + (b.x - a.x) * pk.t
      const y = a.y + (b.y - a.y) * pk.t
      ctx.fillStyle = pk.c
      ctx.shadowColor = pk.c
      ctx.shadowBlur = 10
      ctx.beginPath()
      ctx.arc(x, y, 1.8 + Math.max(0, z), 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
    }

    for (const arc of arcs) {
      const steps = 48
      const pts2: { x: number; y: number; z: number }[] = []
      for (let s = 0; s <= steps; s++) {
        const t = s / steps
        const p = slerp(arc.a, arc.b, t)
        pts2.push(proj(p, 1 + Math.sin(Math.PI * t) * 0.22))
      }
      ctx.lineWidth = 1.4
      for (let s = 1; s < pts2.length; s++) {
        const a = pts2[s - 1]
        const b = pts2[s]
        ctx.strokeStyle = `rgba(76,201,255,${(a.z > -0.15 ? 0.55 : 0.12) * 0.5})`
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
      }
      const head = ((time * 0.35 + arc.phase) % 1.4) / 1.4
      const hi = Math.floor(head * steps)
      for (let k = 0; k < 10; k++) {
        const idx = hi - k
        if (idx < 1) break
        const a = pts2[idx - 1]
        const b = pts2[idx]
        if (a.z < -0.15) continue
        ctx.strokeStyle = `rgba(46,242,160,${0.9 - k * 0.085})`
        ctx.lineWidth = 2.2 - k * 0.15
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
      }
    }
    ctx.lineWidth = 1

    // satellites with fading trails
    SATS.forEach((s, si) => {
      const a = s.phase + time * s.speed
      const x = Math.cos(a) * s.r
      const z = Math.sin(a) * s.r
      const yi = -z * Math.sin(s.inc)
      const zi = z * Math.cos(s.inc)
      const q = proj({ x: x * Math.cos(s.node) - zi * Math.sin(s.node), y: yi, z: x * Math.sin(s.node) + zi * Math.cos(s.node) }, 1)
      const behind = q.z < 0 && (q.x - cx) ** 2 + (q.y - cy) ** 2 < R * R
      const tr = trails[si]
      tr.push({ x: q.x, y: q.y })
      if (tr.length > 28) tr.shift()
      ctx.lineWidth = 1.3
      for (let k = 1; k < tr.length; k++) {
        ctx.strokeStyle = `rgba(${s.color},${(k / tr.length) * (behind ? 0.1 : 0.42)})`
        ctx.beginPath()
        ctx.moveTo(tr[k - 1].x, tr[k - 1].y)
        ctx.lineTo(tr[k].x, tr[k].y)
        ctx.stroke()
      }
      if (behind) return
      ctx.save()
      ctx.translate(q.x, q.y)
      ctx.rotate(a)
      ctx.fillStyle = `rgba(${s.color},0.95)`
      ctx.shadowColor = `rgba(${s.color},1)`
      ctx.shadowBlur = 8
      ctx.fillRect(-2, -2, 4, 4)
      ctx.shadowBlur = 0
      ctx.strokeStyle = `rgba(${s.color},0.7)`
      ctx.beginPath()
      ctx.moveTo(-7, 0)
      ctx.lineTo(-3, 0)
      ctx.moveTo(3, 0)
      ctx.lineTo(7, 0)
      ctx.stroke()
      ctx.restore()
    })
    ctx.lineWidth = 1

    // hovered node: ring and coordinates
    if (hover >= 0 && P[hover] && P[hover].z > 0.05) {
      const q = P[hover]
      const p = pts[hover]
      const lat = (Math.asin(Math.max(-1, Math.min(1, p.y))) * 180) / Math.PI
      const lon = (Math.atan2(p.z, p.x) * 180) / Math.PI
      ctx.strokeStyle = "rgba(76,201,255,0.9)"
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.arc(q.x, q.y, 7 + Math.sin(time * 6) * 1.2, 0, Math.PI * 2)
      ctx.stroke()
      const label = `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? "N" : "S"} ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? "E" : "W"}`
      ctx.font = "600 10.5px 'JetBrains Mono', ui-monospace, monospace"
      const tw = ctx.measureText(label).width
      ctx.fillStyle = "rgba(4,6,10,0.78)"
      ctx.fillRect(q.x + 11, q.y - 21, tw + 10, 16)
      ctx.fillStyle = "#bfe8ff"
      ctx.fillText(label, q.x + 16, q.y - 9)
      ctx.lineWidth = 1
    }

    ctx.font = "600 11px 'JetBrains Mono', ui-monospace, monospace"
    for (const m of marks) {
      const q = proj(m.p, 1.01)
      if (q.z < 0.02) continue
      const pulse = (time * (m.home ? 0.8 : 0.6)) % 1
      ctx.strokeStyle = m.color
      ctx.globalAlpha = (1 - pulse) * 0.8
      ctx.beginPath()
      ctx.arc(q.x, q.y, 3 + pulse * (m.home ? 22 : 14), 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = 1
      ctx.fillStyle = m.color
      ctx.shadowColor = m.color
      ctx.shadowBlur = 14
      ctx.beginPath()
      ctx.arc(q.x, q.y, m.home ? 4 : 3, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
      if (phone) continue
      const label = m.home
        ? `kosovo · ${kosovoTime(now)} ${m.p.x * S.x + m.p.y * S.y + m.p.z * S.z > 0 ? "day" : "night"}`
        : m.label
      const tw = ctx.measureText(label).width
      const lx = q.x + 10
      const ly = q.y - 12
      ctx.fillStyle = "rgba(4,6,10,0.72)"
      ctx.fillRect(lx - 5, ly - 11, tw + 10, 16)
      ctx.strokeStyle = m.home ? "rgba(46,242,160,0.5)" : "rgba(76,201,255,0.4)"
      ctx.strokeRect(lx - 5 + 0.5, ly - 11 + 0.5, tw + 9, 15)
      ctx.fillStyle = m.color
      ctx.fillText(label, lx, ly + 1)
    }
  }

  // ---------------------------------------------------------- aurora
  function drawAurora(time: number) {
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, "#04060f")
    sky.addColorStop(0.62, "#06101a")
    sky.addColorStop(1, "#071a16")
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)
    drawStars(time, 0.8)
    ctx.globalCompositeOperation = "lighter"
    // curtains: brightest along the lower edge, fading upward in rays, like a real aurora
    const bands = [
      { c: "46,242,160", y: 0.52, amp: 0.06, f: 1.3, s: 0.05, H: 0.36, a: 0.24 },
      { c: "76,201,255", y: 0.6, amp: 0.07, f: 0.9, s: -0.035, H: 0.3, a: 0.15 },
      { c: "155,123,255", y: 0.44, amp: 0.05, f: 1.9, s: 0.06, H: 0.26, a: 0.12 },
      { c: "255,95,210", y: 0.66, amp: 0.035, f: 2.4, s: -0.05, H: 0.16, a: 0.06 },
    ]
    const step = Math.max(10, w / 110)
    for (const b of bands) {
      const yAt = (x: number) =>
        h * (b.y + b.amp * Math.sin((x / w) * b.f * Math.PI * 2 + time * b.s * Math.PI * 2) + 0.02 * Math.sin((x / w) * 9 + time * 0.7)) + my * 18
      const bottom = h * (b.y + b.amp + 0.03)
      const top = h * (b.y - b.amp - b.H)
      const g = ctx.createLinearGradient(0, bottom, 0, top)
      g.addColorStop(0, `rgba(${b.c},${b.a})`)
      g.addColorStop(0.2, `rgba(${b.c},${b.a * 0.75})`)
      g.addColorStop(1, `rgba(${b.c},0)`)
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(0, yAt(0))
      for (let x = step; x <= w + step; x += step) ctx.lineTo(x, yAt(x))
      for (let x = w + step; x >= 0; x -= step) ctx.lineTo(x, yAt(x) - h * b.H)
      ctx.closePath()
      ctx.fill()
      ctx.lineWidth = 1.2
      for (let x = 0; x < w; x += step * 1.3) {
        const y0 = yAt(x)
        const k = 0.5 + 0.5 * Math.sin(x * 0.045 + time * 1.1)
        const len = h * b.H * (0.35 + 0.65 * k)
        const ray = ctx.createLinearGradient(0, y0, 0, y0 - len)
        ray.addColorStop(0, `rgba(${b.c},${b.a * 0.9 * k})`)
        ray.addColorStop(1, `rgba(${b.c},0)`)
        ctx.strokeStyle = ray
        ctx.beginPath()
        ctx.moveTo(x, y0)
        ctx.lineTo(x, y0 - len)
        ctx.stroke()
      }
      ctx.strokeStyle = `rgba(${b.c},${Math.min(0.75, b.a * 2.2)})`
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(0, yAt(0))
      for (let x = step; x <= w + step; x += step) ctx.lineTo(x, yAt(x))
      ctx.stroke()
    }
    ctx.globalCompositeOperation = "source-over"
    const hg = ctx.createLinearGradient(0, h * 0.7, 0, h)
    hg.addColorStop(0, "rgba(46,242,160,0)")
    hg.addColorStop(1, "rgba(46,242,160,0.1)")
    ctx.fillStyle = hg
    ctx.fillRect(0, h * 0.7, w, h * 0.3)
    const ridgeAt = (i: number, depth: number) => h * (0.9 - ridge[i] * 0.13 * depth) + my * 6 * depth
    ;[
      { d: 0.75, c: "#04090c" },
      { d: 1, c: "#020406" },
    ].forEach((layer, li) => {
      ctx.fillStyle = layer.c
      ctx.beginPath()
      ctx.moveTo(0, h)
      for (let i = 0; i < ridge.length; i++) {
        const k = (i + li * 37) % ridge.length
        ctx.lineTo((i / (ridge.length - 1)) * w, ridgeAt(k, layer.d))
      }
      ctx.lineTo(w, h)
      ctx.closePath()
      ctx.fill()
    })
    ctx.lineWidth = 1
  }

  // ---------------------------------------------------------- warp
  function drawWarp(time: number, dt: number) {
    ctx.fillStyle = "#03050a"
    ctx.fillRect(0, 0, w, h)
    glows(time)
    const cx = w / 2 + mx * w * 0.12
    const cy = h / 2 + my * h * 0.12
    const scale = Math.max(w, h) * 0.55
    ctx.lineCap = "round"
    for (const s of warp) {
      s.pz = s.z
      s.z -= dt * 0.16
      if (s.z <= 0.03) {
        Object.assign(s, newWarp(false))
        continue
      }
      const x = cx + (s.x / s.z) * scale
      const y = cy + (s.y / s.z) * scale
      if (x < -60 || x > w + 60 || y < -60 || y > h + 60) {
        Object.assign(s, newWarp(false))
        continue
      }
      const px = cx + (s.x / s.pz) * scale
      const py = cy + (s.y / s.pz) * scale
      const near = 1 - s.z
      ctx.strokeStyle = `rgba(${WARP_COLORS[s.c]},${Math.min(1, near * 1.3)})`
      ctx.lineWidth = near * 2.2 + 0.4
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(x + 0.01, y)
      ctx.stroke()
    }
    ctx.lineCap = "butt"
    ctx.lineWidth = 1
  }

  // ---------------------------------------------------------- flow
  // One simulation step, drawn onto an off-screen canvas that is only ever faded, never
  // cleared, so every particle leaves a trail.
  function stepFlow(f: CanvasRenderingContext2D, time: number, dt: number) {
    f.globalCompositeOperation = "source-over"
    f.fillStyle = "rgba(3,5,10,0.075)"
    f.fillRect(0, 0, w, h)
    f.globalCompositeOperation = "lighter"
    const paths = [new Path2D(), new Path2D(), new Path2D()]
    for (const p of flow) {
      const a = Math.sin(p.x * 0.0042 + time * 0.11) * 1.7 + Math.cos(p.y * 0.0051 - time * 0.09) * 1.7 + Math.sin((p.x + p.y) * 0.0023 + time * 0.05) * 1.2
      let ax = Math.cos(a)
      let ay = Math.sin(a)
      const dx = p.x - ptrX
      const dy = p.y - ptrY
      const d2 = dx * dx + dy * dy
      if (d2 < 48400) {
        const d = Math.sqrt(d2) + 0.01
        const k = 1 - d / 220
        ax += (-dy / d) * k * 2.6 + (dx / d) * k * 0.5
        ay += (dx / d) * k * 2.6 + (dy / d) * k * 0.5
      }
      for (const b of flowBursts) {
        const age = time - b.t0
        const bx = p.x - b.x
        const by = p.y - b.y
        const bd = Math.hypot(bx, by) + 0.01
        const reach = 60 + age * 520
        if (bd < reach && bd > reach - 190) {
          const k = (1 - age / 0.9) * 6
          ax += (bx / bd) * k
          ay += (by / bd) * k
        }
      }
      const px = p.x
      const py = p.y
      p.x += ax * 52 * dt
      p.y += ay * 52 * dt
      p.age += dt
      const path = paths[Math.floor((((a / 6.2832) % 1) + 1) * 3) % 3]
      path.moveTo(px, py)
      path.lineTo(p.x, p.y)
      if (p.age > p.life || p.x < -20 || p.x > w + 20 || p.y < -20 || p.y > h + 20) Object.assign(p, newFlow())
    }
    f.lineWidth = 1.15
    f.lineCap = "round"
    paths.forEach((path, i) => {
      f.strokeStyle = `rgba(${FLOW_COLORS[i]},0.5)`
      f.stroke(path)
    })
    for (let i = flowBursts.length - 1; i >= 0; i--) if (time - flowBursts[i].t0 > 0.9) flowBursts.splice(i, 1)
  }

  function drawFlow(time: number, dt: number) {
    if (!flowCv) {
      flowCv = document.createElement("canvas")
      flowCv.width = canvas.width
      flowCv.height = canvas.height
      flowWarm = false
    }
    const f = flowCv.getContext("2d")!
    f.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (!flowWarm) {
      // run the current for a moment first, so the wallpaper never starts empty
      flowWarm = true
      f.fillStyle = "#03050a"
      f.fillRect(0, 0, w, h)
      for (let i = 0; i < 90; i++) stepFlow(f, time - (90 - i) / 30, 1 / 30)
    }
    if (dt > 0) stepFlow(f, time, dt)
    ctx.fillStyle = "#03050a"
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(flowCv, 0, 0, w, h)
    glows(time)
  }

  // ---------------------------------------------------------- pointer
  const localPoint = (cxp: number, cyp: number) => {
    const r = canvas.getBoundingClientRect()
    return { x: cxp - r.left, y: cyp - r.top }
  }
  const inGlobe = (x: number, y: number) => kind === "globe" && G.R > 0 && (x - G.cx) ** 2 + (y - G.cy) ** 2 <= (G.R * 1.04) ** 2

  function pulseFrom(x: number, y: number) {
    let best = -1
    let bd = Infinity
    projected.forEach((q, i) => {
      if (q.z <= 0) return
      const d = (q.x - x) ** 2 + (q.y - y) ** 2
      if (d < bd) {
        bd = d
        best = i
      }
    })
    if (best < 0) return
    const depth = new Int16Array(pts.length).fill(-1)
    depth[best] = 0
    const queue = [best]
    let max = 0
    while (queue.length) {
      const c = queue.shift()!
      for (const nb of adj[c]) {
        if (depth[nb] >= 0) continue
        depth[nb] = depth[c] + 1
        if (depth[nb] > max) max = depth[nb]
        queue.push(nb)
      }
    }
    pulses.push({ t0: performance.now() / 1000, depth, max })
    if (pulses.length > 4) pulses.shift()
    kick((max * 0.05 + 1) * 1000)
  }

  function onDown(e: PointerEvent) {
    if (e.button !== 0) return
    const p = localPoint(e.clientX, e.clientY)
    const globe = inGlobe(p.x, p.y)
    drag = { id: e.pointerId, x: p.x, y: p.y, sx: p.x, sy: p.y, t: performance.now(), moved: false, globe }
    if (globe) {
      canvas.setPointerCapture(e.pointerId)
      spin = 0
      canvas.style.cursor = "grabbing"
    }
  }

  function onPointerMove(e: PointerEvent) {
    const p = localPoint(e.clientX, e.clientY)
    if (drag && e.pointerId === drag.id) {
      const dx = p.x - drag.x
      const dy = p.y - drag.y
      if (Math.abs(p.x - drag.sx) + Math.abs(p.y - drag.sy) > 5) drag.moved = true
      if (drag.globe) {
        yaw += dx * 0.006
        tiltOff = Math.max(-0.7, Math.min(0.7, tiltOff + dy * 0.004))
        spin = dx * 0.006
        kick(300)
      }
      drag.x = p.x
      drag.y = p.y
      return
    }
    if (kind !== "globe") return
    const over = inGlobe(p.x, p.y)
    canvas.style.cursor = over ? "grab" : ""
    let best = -1
    let bd = 22 * 22
    if (over)
      projected.forEach((q, i) => {
        if (q.z <= 0.05) return
        const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2
        if (d < bd) {
          bd = d
          best = i
        }
      })
    if (best !== hover) {
      hover = best
      kick(250)
    }
  }

  function onUp(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return
    const d = drag
    drag = null
    if (d.globe) {
      canvas.style.cursor = "grab"
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId)
    }
    if (!d.moved && performance.now() - d.t < 500) {
      ripples.push({ x: d.sx, y: d.sy, t0: performance.now() / 1000, big: d.globe })
      if (d.globe) pulseFrom(d.sx, d.sy)
      if (kind === "flow") flowBursts.push({ x: d.sx, y: d.sy, t0: performance.now() / 1000 })
      kick(1200)
    } else if (d.globe) {
      kick(2500)
      document.dispatchEvent(new CustomEvent("dkos:ach", { detail: "globe" }))
    }
  }

  function onLeave() {
    if (hover >= 0) {
      hover = -1
      kick(100)
    }
  }

  function onMove(ev: PointerEvent) {
    tmx = (ev.clientX / Math.max(1, w)) * 2 - 1
    tmy = (ev.clientY / Math.max(1, h)) * 2 - 1
    const p = localPoint(ev.clientX, ev.clientY)
    ptrX = p.x
    ptrY = p.y
  }

  const onVis = () => {
    if (document.hidden) {
      running = false
      cancelAnimationFrame(raf)
      raf = 0
    } else if (!running) {
      running = true
      if (!still()) ensureLoop()
      else draw(performance.now() / 1000, 0)
    }
  }

  resize()
  build()
  window.addEventListener("resize", resize)
  window.addEventListener("pointermove", onMove, { passive: true })
  canvas.addEventListener("pointerdown", onDown)
  canvas.addEventListener("pointermove", onPointerMove)
  canvas.addEventListener("pointerup", onUp)
  canvas.addEventListener("pointercancel", onUp)
  canvas.addEventListener("pointerleave", onLeave)
  document.addEventListener("visibilitychange", onVis)
  draw(performance.now() / 1000, 0)
  if (!still()) ensureLoop()
  const minuteId = window.setInterval(() => {
    if (still() && running && !raf) draw(performance.now() / 1000, 0)
  }, 60000)

  return {
    rebuild: () => {
      resize()
      build()
    },
    setLite: (on: boolean) => {
      if (on === lite) return
      lite = on
      if (still()) draw(performance.now() / 1000, 0)
      else ensureLoop()
    },
    setKind: (k: WallKind) => {
      kind = k
      saveWallKind(k)
      hover = -1
      canvas.style.cursor = ""
      draw(performance.now() / 1000, 0)
      kick(400)
    },
    kind: () => kind,
    hitGlobe: (x: number, y: number) => {
      const p = localPoint(x, y)
      return inGlobe(p.x, p.y)
    },
    poke: (x: number, y: number) => {
      const p = localPoint(x, y)
      const globe = inGlobe(p.x, p.y)
      ripples.push({ x: p.x, y: p.y, t0: performance.now() / 1000, big: globe })
      if (globe) pulseFrom(p.x, p.y)
      if (kind === "flow") flowBursts.push({ x: p.x, y: p.y, t0: performance.now() / 1000 })
      kick(1500)
    },
    destroy: () => {
      running = false
      cancelAnimationFrame(raf)
      clearInterval(minuteId)
      window.removeEventListener("resize", resize)
      window.removeEventListener("pointermove", onMove)
      canvas.removeEventListener("pointerdown", onDown)
      canvas.removeEventListener("pointermove", onPointerMove)
      canvas.removeEventListener("pointerup", onUp)
      canvas.removeEventListener("pointercancel", onUp)
      canvas.removeEventListener("pointerleave", onLeave)
      document.removeEventListener("visibilitychange", onVis)
    },
  }
}
