// DK-OS "SOC Monitor": an animated replay of the Linux Defender B role at ICDC 2026.
// The setup mirrors the real write-up (SSH hardening, fail2ban 3 strikes / 1h ban, AIDE,
// rkhunter, Lynis 64 -> 70, daily backups, scored services on 22 and 5000).
// Traffic, IPs and timings are generated; IPs come from documentation ranges.

import { el } from "./cvshell"
import { isLite } from "./dkos-fx"

interface Pkt {
  x0: number
  y0: number
  x1: number
  y1: number
  t: number
  dur: number
  color: string
  done: () => void
  trail: { x: number; y: number }[]
}

interface Actor {
  kind: "brute" | "scan" | "green"
  ip: string
  ang: number
  rad: number
  fails: number
  banned: boolean
  bannedAt: number
  next: number
  born: number
  dead: boolean
  shots: number
}

interface Fx {
  x: number
  y: number
  t: number
  life: number
  kind: "ring" | "spark" | "text"
  color: string
  text?: string
}

const SCAN_PORTS = [23, 445, 3389, 3306, 8080, 21, 25]

function rndIp(): string {
  const nets = ["203.0.113.", "198.51.100.", "192.0.2."]
  return nets[Math.floor(Math.random() * nets.length)] + (2 + Math.floor(Math.random() * 250))
}

function ts(): string {
  return new Date().toTimeString().slice(0, 8)
}

function ymd(): string {
  const d = new Date()
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`
}

export interface SocHandle {
  destroy: () => void
  setPaused: (p: boolean) => void
}

export function mountSOC(
  host: HTMLElement,
  hooks: { onBan?: (ip: string) => void; reduceMotion: boolean },
): SocHandle {
  host.classList.add("app-soc")
  host.innerHTML = `
    <div class="soc-head">
      <span class="os-pill live">REPLAY</span>
      <span class="note"><b>Simulation of my ICDC 2026 role</b>, Linux Defender B on Team 22. The hardening is what I did; the traffic is generated.</span>
      <button class="os-btn danger" data-act="wave" type="button">⚡ launch attack wave</button>
      <button class="os-btn" data-act="pause" type="button">pause</button>
    </div>
    <div class="soc-stage"><canvas aria-label="Animated network defense map"></canvas></div>
    <div class="soc-side os-scroll">
      <div class="soc-card"><div class="k">services · scored</div>
        <div class="soc-svc"><span>ssh :22</span><b data-k="ssh">● up</b></div>
        <div class="soc-svc"><span>app :5000</span><b data-k="app">● up</b></div>
      </div>
      <div class="soc-grid2">
        <div class="soc-card"><div class="k">score</div><div class="v" data-k="score">0</div></div>
        <div class="soc-card"><div class="k">banned</div><div class="v" data-k="banned">0</div></div>
        <div class="soc-card"><div class="k">dropped</div><div class="v" data-k="dropped">0</div></div>
        <div class="soc-card"><div class="k">uptime</div><div class="v">100<small>%</small></div></div>
      </div>
      <div class="soc-card soc-gauge">
        <svg viewBox="0 0 74 44" aria-hidden="true"><path d="M7 40 A30 30 0 0 1 67 40" stroke="rgba(255,255,255,0.08)" stroke-width="7" fill="none" stroke-linecap="round"/><path data-k="arc" d="M7 40 A30 30 0 0 1 67 40" stroke="url(#socg)" stroke-width="7" fill="none" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100"/><defs><linearGradient id="socg"><stop offset="0" stop-color="#ffb547"/><stop offset="1" stop-color="#2ef2a0"/></linearGradient></defs></svg>
        <div><div class="k">lynis hardening</div><div class="v" data-k="lynis">64</div></div>
      </div>
      <div class="soc-card"><div class="k">integrity · aide</div><div class="soc-svc"><span data-k="aide">baseline taken</span><b>0 changes</b></div></div>
      <div class="soc-card"><div class="k">rootkits · rkhunter</div><div class="soc-svc"><span>first scan</span><b>clean</b></div></div>
      <div class="soc-card"><div class="k">backups · cron</div><div class="soc-svc"><span>/backup daily</span><b data-k="bk">ok</b></div></div>
    </div>
    <div class="soc-log os-scroll" aria-live="off"></div>`

  const canvas = host.querySelector("canvas") as HTMLCanvasElement
  const stage = host.querySelector(".soc-stage") as HTMLElement
  const logEl = host.querySelector(".soc-log") as HTMLElement
  const q = (k: string) => host.querySelector(`[data-k="${k}"]`) as HTMLElement
  const ctx = canvas.getContext("2d")!
  let w = 0
  let h = 0
  let raf = 0
  let paused = false
  let destroyed = false
  let last = performance.now()
  let clock = 0
  const actors: Actor[] = []
  const pkts: Pkt[] = []
  const fx: Fx[] = []
  let score = 0
  let banned = 0
  let dropped = 0
  let lynis = 64
  let sweep = -1
  let nextSpawn = 0.6
  let nextGreen = 2.2
  let nextScore = 1.5
  let nextAide = 9
  let nextBackup = 16

  const log = (cls: string, text: string) => {
    const line = el("div", "", `<span class="t">${ts()}</span> <span class="${cls}">${text}</span>`)
    logEl.appendChild(line)
    while (logEl.children.length > 60) logEl.firstChild?.remove()
    logEl.scrollTop = logEl.scrollHeight
  }

  const geo = () => {
    const m = Math.min(w, h)
    const rSrv = Math.max(24, m * 0.075)
    const rSvc = Math.max(m * 0.2, rSrv + 52)
    const rFw = Math.max(m * 0.31, rSvc + 34)
    return {
      cx: w / 2,
      cy: h / 2 + 8,
      rSrv,
      rSvc,
      rFw,
      rOut: Math.max(m * 0.46, rFw + 30),
    }
  }
  const svcPos = (which: "ssh" | "app") => {
    const g = geo()
    const a = which === "ssh" ? Math.PI * 0.82 : Math.PI * 0.18
    return { x: g.cx + Math.cos(a) * g.rSvc, y: g.cy + Math.sin(a) * g.rSvc * 0.95 }
  }
  const scorerPos = () => {
    const g = geo()
    return { x: g.cx, y: Math.max(18, g.cy - g.rOut) }
  }
  const actorPos = (a: Actor) => {
    const g = geo()
    return { x: g.cx + Math.cos(a.ang) * g.rOut * a.rad, y: g.cy + Math.sin(a.ang) * g.rOut * a.rad * 0.92 }
  }

  const send = (x0: number, y0: number, x1: number, y1: number, color: string, dur: number, done: () => void) => {
    pkts.push({ x0, y0, x1, y1, t: 0, dur, color, done, trail: [] })
  }

  const spawn = (kind: Actor["kind"]) => {
    let ang = Math.random() * Math.PI * 2
    if (kind === "green") ang = Math.PI * (0.35 + Math.random() * 0.3)
    else if (Math.abs(Math.sin(ang) + 1) < 0.25) ang += 0.8
    const a: Actor = {
      kind,
      ip: kind === "green" ? `10.0.22.${10 + Math.floor(Math.random() * 40)}` : rndIp(),
      ang,
      rad: 0.86 + Math.random() * 0.12,
      fails: 0,
      banned: false,
      bannedAt: 0,
      next: 0.3 + Math.random() * 0.6,
      born: clock,
      dead: false,
      shots: 0,
    }
    actors.push(a)
    if (kind === "scan") log("info", `nmap-style scan from ${a.ip}`)
    if (kind === "brute") log("info", `new SSH connections from ${a.ip}`)
  }

  const fire = (a: Actor) => {
    const p = actorPos(a)
    const g = geo()
    a.shots++
    if (a.kind === "green") {
      const s = svcPos("app")
      send(p.x, p.y, s.x, s.y, "#2ef2a0", 0.9, () => {
        log("ok", `app[5000]: 200 GET /dashboard from ${a.ip} (green team user)`)
        send(s.x, s.y, p.x, p.y, "rgba(46,242,160,0.7)", 0.7, () => {})
      })
      if (a.shots >= 2) a.dead = true
      return
    }
    if (a.kind === "scan") {
      const ang = Math.atan2(p.y - g.cy, p.x - g.cx)
      const tx = g.cx + Math.cos(ang) * g.rFw
      const ty = g.cy + Math.sin(ang) * g.rFw * 0.92
      const port = SCAN_PORTS[Math.floor(Math.random() * SCAN_PORTS.length)]
      send(p.x, p.y, tx, ty, "#ff5fd2", 0.75, () => {
        dropped++
        fx.push({ x: tx, y: ty, t: 0, life: 0.6, kind: "spark", color: "#ff5fd2" })
        fx.push({ x: tx, y: ty - 10, t: 0, life: 0.9, kind: "text", color: "#ff5fd2", text: `DROP :${port}` })
        log("bad", `kernel: [UFW BLOCK] SRC=${a.ip} DST=10.0.22.5 PROTO=TCP DPT=${port}`)
      })
      if (a.shots >= 4) a.dead = true
      return
    }
    const s = svcPos("ssh")
    send(p.x, p.y, s.x, s.y, "#ff5f57", 0.85, () => {
      if (a.banned) return
      a.fails++
      const users = ["root", "admin", "ubuntu", "test", "oracle"]
      const u = users[Math.floor(Math.random() * users.length)]
      log("bad", `sshd: Failed password for ${u === "root" ? "root" : "invalid user " + u} from ${a.ip} port ${40000 + Math.floor(Math.random() * 20000)} ssh2`)
      fx.push({ x: s.x, y: s.y, t: 0, life: 0.5, kind: "spark", color: "#ff5f57" })
      if (a.fails >= 3) {
        a.banned = true
        a.bannedAt = clock
        banned++
        const ap = actorPos(a)
        fx.push({ x: ap.x, y: ap.y, t: 0, life: 1.2, kind: "ring", color: "#ffb547" })
        fx.push({ x: ap.x, y: ap.y - 16, t: 0, life: 1.6, kind: "text", color: "#ffb547", text: "BANNED 1h" })
        log("ban", `fail2ban.actions [sshd] Ban ${a.ip} (3 failures, bantime 1h)`)
        hooks.onBan?.(a.ip)
      }
    })
  }

  const scoringRound = () => {
    const sp = scorerPos()
    ;(["ssh", "app"] as const).forEach((k, i) => {
      const s = svcPos(k)
      setTimeout(() => {
        if (destroyed) return
        send(sp.x, sp.y, s.x, s.y, "#4cc9ff", 0.8, () => {
          score += 10
          fx.push({ x: s.x, y: s.y - 14, t: 0, life: 1.1, kind: "text", color: "#4cc9ff", text: "+10" })
          log("ok", `scoring: ${k === "ssh" ? "ssh :22" : "http :5000"} check passed +10`)
        })
      }, i * 160)
    })
  }

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    w = Math.max(10, stage.clientWidth)
    h = Math.max(10, stage.clientHeight)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  const hex = (x: number, y: number, r: number) => {
    ctx.beginPath()
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6
      const px = x + Math.cos(a) * r
      const py = y + Math.sin(a) * r
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
  }

  const draw = () => {
    const g = geo()
    ctx.clearRect(0, 0, w, h)
    // grid
    ctx.strokeStyle = "rgba(76,201,255,0.05)"
    ctx.lineWidth = 1
    for (let x = (g.cx % 28) - 28; x < w; x += 28) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
      ctx.stroke()
    }
    for (let y = (g.cy % 28) - 28; y < h; y += 28) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }
    // firewall ring
    ctx.save()
    ctx.setLineDash([6, 7])
    ctx.lineDashOffset = -clock * 18
    ctx.strokeStyle = "rgba(46,242,160,0.5)"
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.ellipse(g.cx, g.cy, g.rFw, g.rFw * 0.92, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    ctx.fillStyle = "rgba(46,242,160,0.75)"
    ctx.font = "600 10px 'JetBrains Mono', ui-monospace, monospace"
    ctx.textAlign = "center"
    ctx.fillText("firewall · only 22 + 5000 open", g.cx, g.cy + g.rFw * 0.92 + 16)
    // service ring
    ctx.strokeStyle = "rgba(76,201,255,0.16)"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.ellipse(g.cx, g.cy, g.rSvc, g.rSvc * 0.95, 0, 0, Math.PI * 2)
    ctx.stroke()
    // AIDE sweep
    if (sweep >= 0) {
      const a0 = sweep * Math.PI * 2 - Math.PI / 2
      const grad = ctx.createConicGradient ? ctx.createConicGradient(a0 - 0.9, g.cx, g.cy) : null
      if (grad) {
        grad.addColorStop(0, "rgba(46,242,160,0)")
        grad.addColorStop(0.14, "rgba(46,242,160,0.22)")
        grad.addColorStop(0.145, "rgba(46,242,160,0)")
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(g.cx, g.cy, g.rFw - 4, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    // scorer
    const sp = scorerPos()
    ctx.fillStyle = "rgba(76,201,255,0.14)"
    ctx.strokeStyle = "rgba(76,201,255,0.6)"
    ctx.beginPath()
    ctx.roundRect ? ctx.roundRect(sp.x - 54, sp.y - 10, 108, 20, 6) : ctx.rect(sp.x - 54, sp.y - 10, 108, 20)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = "#4cc9ff"
    ctx.fillText("scoring engine", sp.x, sp.y + 3.5)
    // services
    ;(["ssh", "app"] as const).forEach((k) => {
      const s = svcPos(k)
      ctx.fillStyle = "rgba(10,16,24,0.95)"
      ctx.strokeStyle = "rgba(46,242,160,0.8)"
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.roundRect ? ctx.roundRect(s.x - 30, s.y - 11, 60, 22, 7) : ctx.rect(s.x - 30, s.y - 11, 60, 22)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = "#2ef2a0"
      ctx.fillText(k === "ssh" ? "ssh :22" : "app :5000", s.x, s.y + 3.5)
    })
    // server
    const pulse = 0.5 + 0.5 * Math.sin(clock * 2.2)
    ctx.shadowColor = "rgba(46,242,160,0.8)"
    ctx.shadowBlur = 18 + pulse * 10
    hex(g.cx, g.cy, g.rSrv)
    const sg = ctx.createLinearGradient(g.cx - g.rSrv, g.cy - g.rSrv, g.cx + g.rSrv, g.cy + g.rSrv)
    sg.addColorStop(0, "#0f2a22")
    sg.addColorStop(1, "#0a1c2a")
    ctx.fillStyle = sg
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.strokeStyle = "#2ef2a0"
    ctx.lineWidth = 1.8
    ctx.stroke()
    ctx.fillStyle = "#eef4fb"
    ctx.font = "700 10.5px 'JetBrains Mono', ui-monospace, monospace"
    ctx.fillText("mgmt-backend", g.cx, g.cy - 1)
    ctx.fillStyle = "#8494a9"
    ctx.font = "500 9px 'JetBrains Mono', ui-monospace, monospace"
    ctx.fillText("linux · team 22", g.cx, g.cy + 11)
    // actors
    for (const a of actors) {
      const p = actorPos(a)
      const age = clock - a.born
      const fadeIn = Math.min(1, age / 0.4)
      let alpha = fadeIn
      if (a.banned) alpha *= Math.max(0, 1 - (clock - a.bannedAt - 2.2) / 1.2)
      if (alpha <= 0) continue
      ctx.globalAlpha = alpha
      const col = a.kind === "green" ? "#2ef2a0" : a.banned ? "#6b7685" : a.kind === "scan" ? "#ff5fd2" : "#ff5f57"
      ctx.fillStyle = col
      ctx.shadowColor = col
      ctx.shadowBlur = a.banned ? 0 : 12
      ctx.beginPath()
      ctx.arc(p.x, p.y, a.kind === "green" ? 4.5 : 5.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
      if (a.banned) {
        ctx.strokeStyle = "#ffb547"
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(p.x - 5, p.y - 5)
        ctx.lineTo(p.x + 5, p.y + 5)
        ctx.moveTo(p.x + 5, p.y - 5)
        ctx.lineTo(p.x - 5, p.y + 5)
        ctx.stroke()
      }
      ctx.fillStyle = a.kind === "green" ? "rgba(46,242,160,0.85)" : "rgba(220,230,245,0.75)"
      ctx.font = "500 9.5px 'JetBrains Mono', ui-monospace, monospace"
      const label = a.kind === "brute" && !a.banned && a.fails ? `${a.ip}  ${a.fails}/3` : a.ip
      ctx.fillText(label, p.x, p.y + 17)
      ctx.globalAlpha = 1
    }
    // packets
    for (const p of pkts) {
      const k = Math.min(1, p.t / p.dur)
      const e = 1 - Math.pow(1 - k, 2)
      const x = p.x0 + (p.x1 - p.x0) * e
      const y = p.y0 + (p.y1 - p.y0) * e
      p.trail.push({ x, y })
      if (p.trail.length > 9) p.trail.shift()
      for (let i = 0; i < p.trail.length; i++) {
        const tr = p.trail[i]
        ctx.globalAlpha = (i / p.trail.length) * 0.5
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(tr.x, tr.y, 1.6, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      ctx.fillStyle = p.color
      ctx.shadowColor = p.color
      ctx.shadowBlur = 10
      ctx.beginPath()
      ctx.arc(x, y, 2.6, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
    }
    // effects
    for (const f of fx) {
      const k = f.t / f.life
      ctx.globalAlpha = Math.max(0, 1 - k)
      if (f.kind === "ring") {
        ctx.strokeStyle = f.color
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(f.x, f.y, 6 + k * 28, 0, Math.PI * 2)
        ctx.stroke()
      } else if (f.kind === "spark") {
        ctx.strokeStyle = f.color
        ctx.lineWidth = 1.5
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i + f.x
          ctx.beginPath()
          ctx.moveTo(f.x + Math.cos(a) * (3 + k * 6), f.y + Math.sin(a) * (3 + k * 6))
          ctx.lineTo(f.x + Math.cos(a) * (6 + k * 12), f.y + Math.sin(a) * (6 + k * 12))
          ctx.stroke()
        }
      } else {
        ctx.fillStyle = f.color
        ctx.font = "700 10.5px 'JetBrains Mono', ui-monospace, monospace"
        ctx.fillText(f.text ?? "", f.x, f.y - k * 14)
      }
      ctx.globalAlpha = 1
    }
    ctx.textAlign = "start"
  }

  const step = (dt: number) => {
    clock += dt
    nextSpawn -= dt
    nextGreen -= dt
    nextScore -= dt
    nextAide -= dt
    nextBackup -= dt
    const hostile = actors.filter((a) => a.kind !== "green" && !a.banned && !a.dead).length
    if (nextSpawn <= 0) {
      if (hostile < 6) spawn(Math.random() < 0.62 ? "brute" : "scan")
      nextSpawn = 2.2 + Math.random() * 2.4
    }
    if (nextGreen <= 0) {
      spawn("green")
      nextGreen = 4.5 + Math.random() * 3
    }
    if (nextScore <= 0) {
      scoringRound()
      nextScore = 6
    }
    if (nextAide <= 0) {
      sweep = 0
      nextAide = 24
    }
    if (sweep >= 0) {
      sweep += dt / 1.8
      if (sweep >= 1) {
        sweep = -1
        log("ok", "aide: integrity check passed, 0 files changed since baseline")
        const a = q("aide")
        if (a) a.textContent = "checked " + ts().slice(0, 5)
      }
    }
    if (nextBackup <= 0) {
      log("info", `cron: backup.sh wrote /backup/app_backup_${ymd()}.tar.gz and db_backup_${ymd()}.sql`)
      const b = q("bk")
      if (b) b.textContent = "ok " + ts().slice(0, 5)
      nextBackup = 40
    }
    for (const a of actors) {
      if (a.banned || a.dead) continue
      a.next -= dt
      if (a.next <= 0) {
        fire(a)
        a.next = a.kind === "green" ? 2 : 0.9 + Math.random() * 0.8
      }
    }
    for (let i = actors.length - 1; i >= 0; i--) {
      const a = actors[i]
      if ((a.banned && clock - a.bannedAt > 3.6) || (a.dead && clock - a.born > 6)) actors.splice(i, 1)
    }
    for (let i = pkts.length - 1; i >= 0; i--) {
      const p = pkts[i]
      p.t += dt
      if (p.t >= p.dur) {
        pkts.splice(i, 1)
        p.done()
      }
    }
    for (let i = fx.length - 1; i >= 0; i--) {
      fx[i].t += dt
      if (fx[i].t >= fx[i].life) fx.splice(i, 1)
    }
    if (lynis < 70) lynis = Math.min(70, lynis + dt * 2.2)
  }

  let uiTick = 0
  let odd = false
  const updateUi = () => {
    q("score").textContent = String(score)
    q("banned").textContent = String(banned)
    q("dropped").textContent = String(dropped)
    q("lynis").textContent = String(Math.round(lynis))
    q("arc").setAttribute("stroke-dasharray", `${Math.round(lynis)} 100`)
  }

  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!paused) {
      step(dt)
      odd = !odd
      if (!isLite() || odd) draw()
      uiTick += dt
      if (uiTick > 0.25) {
        uiTick = 0
        updateUi()
      }
    }
    if (!destroyed) raf = requestAnimationFrame(loop)
  }

  host.querySelector('[data-act="wave"]')!.addEventListener("click", () => {
    log("bad", "alert: burst of new connections, possible coordinated attack")
    for (let i = 0; i < 5; i++) setTimeout(() => !destroyed && spawn(i % 2 ? "scan" : "brute"), i * 140)
  })
  const pauseBtn = host.querySelector('[data-act="pause"]') as HTMLButtonElement
  pauseBtn.addEventListener("click", () => {
    paused = !paused
    pauseBtn.textContent = paused ? "resume" : "pause"
  })

  const ro = new ResizeObserver(() => {
    resize()
    if (paused || hooks.reduceMotion) draw()
  })
  ro.observe(stage)
  resize()

  log("info", "systemd: mgmt-backend reached multi-user.target")
  log("ok", "sshd: root login off · 3 auth tries · idle sessions closed after 5 min")
  log("ok", "fail2ban: jail 'sshd' started (maxretry 3, bantime 1h)")
  log("ok", "lynis: hardening index 64 → fixes: login banners, safer umask, 90-day password aging, core dumps off")
  log("info", "database: listening on localhost only, not reachable from the network")
  log("ok", "rkhunter: first scan complete, no rootkits found")

  if (hooks.reduceMotion) {
    lynis = 70
    for (let i = 0; i < 3; i++) spawn(i ? "scan" : "brute")
    draw()
    updateUi()
  } else raf = requestAnimationFrame(loop)

  return {
    destroy: () => {
      destroyed = true
      cancelAnimationFrame(raf)
      ro.disconnect()
    },
    setPaused: (p: boolean) => {
      if (p === paused) return
      paused = p
      pauseBtn.textContent = paused ? "resume" : "pause"
      last = performance.now()
    },
  }
}

