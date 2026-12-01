// DK-OS "Hardening Lab": the visitor configures the ICDC server and plays six scoring
// rounds against simulated attacks. The controls are the ones from my ICDC write-up
// (sshd, fail2ban, firewall, database on localhost, AIDE, daily backups) and the scoring
// matches it (10 points per working service per check). Attackers, timings and outcomes
// are a simplified simulation; IPs come from documentation ranges.

import { el, esc } from "./cvshell"
import { isLite, play, signal } from "./dkos-fx"

export interface LabConfig {
  sshd: boolean
  f2b: boolean
  p22: boolean
  p5000: boolean
  p3306: boolean
  dbLocal: boolean
  aide: boolean
  backups: boolean
}

const FRESH: LabConfig = { sshd: false, f2b: false, p22: true, p5000: true, p3306: true, dbLocal: false, aide: false, backups: false }
const MINE: LabConfig = { sshd: true, f2b: true, p22: true, p5000: true, p3306: false, dbLocal: true, aide: true, backups: true }

const CONTROLS: { key: keyof LabConfig; group: string; title: string; on: string; off: string }[] = [
  { key: "sshd", group: "ssh", title: "Harden sshd", on: "root login off · 3 tries · idle timeout", off: "root can log in with a password" },
  { key: "f2b", group: "ssh", title: "fail2ban", on: "1h ban after 3 failed logins", off: "no brute-force protection" },
  { key: "p22", group: "firewall", title: "Port 22 · ssh", on: "open: scored, team access", off: "closed" },
  { key: "p5000", group: "firewall", title: "Port 5000 · web app", on: "open: scored", off: "closed" },
  { key: "p3306", group: "firewall", title: "Port 3306 · database", on: "open to the network", off: "closed" },
  { key: "dbLocal", group: "database", title: "Database on localhost only", on: "only the app can reach it", off: "listens on every interface" },
  { key: "aide", group: "integrity", title: "AIDE baseline + daily check", on: "file changes get flagged", off: "no integrity monitoring" },
  { key: "backups", group: "recovery", title: "Daily backups to /backup", on: "app, database and configs", off: "no backups" },
]

const A = "198.51.100.23"
const B = "203.0.113.54"
const S = "192.0.2.77"
const ROUNDS = 6
const MAX = ROUNDS * 20

type Gate = "ssh" | "app" | "db"
type Vis =
  | { k: "scan" }
  | { k: "brute"; ip: string; n: number }
  | { k: "ban"; ip: string }
  | { k: "deny"; ip: string }
  | { k: "breach"; ip: string }
  | { k: "drop22" }
  | { k: "probe"; outcome: "drop" | "refused" | "wiped" }
  | { k: "deface" }
  | { k: "aide" }
  | { k: "restore"; what: "app" | "box" | "db" }
  | { k: "check"; svc: "ssh" | "app"; pass: boolean }

interface LabEvent {
  round: number
  at: number
  cls: "ok" | "bad" | "ban" | "info" | "warn"
  text: string
  vis?: Vis
}

interface LabResult {
  checks: { ssh: boolean; app: boolean }[]
  events: LabEvent[]
  score: number
  lessons: { good: boolean; text: string }[]
}

function ymd(): string {
  const d = new Date()
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`
}

export function simulate(c: LabConfig): LabResult {
  const ev: LabEvent[] = []
  const add = (round: number, at: number, cls: LabEvent["cls"], text: string, vis?: Vis) =>
    ev.push({ round, at, cls, text, vis })
  const span = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
  const sshDown = new Set<number>()
  const appDown = new Set<number>()
  const lessons: { good: boolean; text: string }[] = []
  const day = ymd()

  const open = [c.p22 && "22", c.p5000 && "5000", c.p3306 && "3306"].filter(Boolean).join(", ") || "none"
  add(1, 0.06, "info", `scan from ${S}: open ports ${open}`, { k: "scan" })

  let rooted = false
  if (!c.p22) {
    add(1, 0.3, "warn", "firewall: SSH brute force dropped, port 22 is closed (and the team is locked out too)", { k: "drop22" })
  } else if (c.f2b) {
    add(1, 0.26, "bad", `sshd: 3 failed passwords for root from ${A}`, { k: "brute", ip: A, n: 3 })
    add(1, 0.42, "ban", `fail2ban: banned ${A} for 1h`, { k: "ban", ip: A })
    add(1, 0.5, "bad", `sshd: 3 failed passwords for admin from ${B}`, { k: "brute", ip: B, n: 3 })
    add(1, 0.66, "ban", `fail2ban: banned ${B} for 1h`, { k: "ban", ip: B })
    add(2, 0.15, "ok", "sshd: quiet, both brute-force sources are banned")
  } else {
    for (const r of [1, 2, 3]) {
      add(r, 0.24, "bad", `sshd: failed passwords for root from ${A} (${r * 40} tries so far)`, { k: "brute", ip: A, n: 4 })
      if (c.sshd) add(r, 0.42, "ok", "sshd: root login refused, connection closed after 3 tries", { k: "deny", ip: A })
    }
    if (!c.sshd) {
      rooted = true
      add(3, 0.5, "bad", `sshd: Accepted password for root from ${A}`, { k: "breach", ip: A })
      add(3, 0.58, "bad", "incident: the attacker has a root shell and wipes the app and the database")
    }
  }

  let dbWiped = false
  if (!c.p3306) add(2, 0.42, "ok", `firewall: dropped a probe on 3306 from ${S}`, { k: "probe", outcome: "drop" })
  else if (c.dbLocal) add(2, 0.42, "ok", `database: probe from ${S} refused, it only listens on localhost`, { k: "probe", outcome: "refused" })
  else {
    dbWiped = true
    add(2, 0.42, "bad", `database: remote login from ${S}, tables dropped`, { k: "probe", outcome: "wiped" })
  }
  if (dbWiped) {
    if (c.backups) {
      appDown.add(2)
      add(3, 0.1, "ok", `restore: db_backup_${day}.sql loaded from /backup, the app works again`, { k: "restore", what: "db" })
    } else span(2, ROUNDS).forEach((r) => appDown.add(r))
  }

  if (rooted) {
    if (c.backups) {
      ;[3, 4].forEach((r) => {
        sshDown.add(r)
        appDown.add(r)
      })
      add(4, 0.66, "ok", "rebuild: clean install, hardening redone, app and database restored from /backup", { k: "restore", what: "box" })
    } else
      span(3, ROUNDS).forEach((r) => {
        sshDown.add(r)
        appDown.add(r)
      })
  }

  const appAliveAt4 = c.p5000 && !appDown.has(4)
  if (appAliveAt4) {
    add(4, 0.22, "bad", "app: the home page was replaced by an attacker (defacement)", { k: "deface" })
    if (c.aide) {
      add(4, 0.36, "ok", "aide: app files changed since the baseline", { k: "aide" })
      if (c.backups) add(4, 0.5, "ok", `restore: app_backup_${day}.tar.gz unpacked before the scoring check`, { k: "restore", what: "app" })
      else {
        appDown.add(4)
        appDown.add(5)
        add(5, 0.4, "warn", "rebuild: no backup to restore, the app is repaired by hand")
        add(6, 0.12, "ok", "app: repaired by hand, back online", { k: "restore", what: "app" })
      }
    } else if (c.backups) {
      appDown.add(4)
      add(5, 0.14, "ok", "restore: a failed check gave it away, app restored from /backup", { k: "restore", what: "app" })
    } else {
      span(4, ROUNDS).forEach((r) => appDown.add(r))
      add(5, 0.3, "warn", "app: still defaced, nobody noticed and there is no backup")
    }
  }

  const checks = span(1, ROUNDS).map((r) => ({ ssh: c.p22 && !sshDown.has(r), app: c.p5000 && !appDown.has(r) }))
  checks.forEach((ch, i) => {
    add(i + 1, 0.84, ch.ssh ? "ok" : "bad", `scoring: ssh :22 check ${ch.ssh ? "passed +10" : "failed +0"}`, { k: "check", svc: "ssh", pass: ch.ssh })
    add(i + 1, 0.9, ch.app ? "ok" : "bad", `scoring: http :5000 check ${ch.app ? "passed +10" : "failed +0"}`, { k: "check", svc: "app", pass: ch.app })
  })
  const score = checks.reduce((s, ch) => s + (ch.ssh ? 10 : 0) + (ch.app ? 10 : 0), 0)

  if (!c.p22) lessons.push({ good: false, text: "Port 22 closed: the scoring engine could not check SSH and the team lost access. Over-hardening costs points too." })
  else if (rooted)
    lessons.push({ good: false, text: `Root could log in with a password and nothing banned the bot, so it guessed the root password in round 3.${c.backups ? " The backups made a rebuild possible." : " With no backups the server never came back."}` })
  else if (c.f2b) lessons.push({ good: true, text: "fail2ban banned both brute-force sources after 3 failed logins." })
  else lessons.push({ good: true, text: "Root login off and 3 tries per connection kept the bot out, though without fail2ban it kept hammering the server." })

  if (!c.p3306) lessons.push({ good: true, text: "The firewall dropped the database probe: only the scored ports need to be open." })
  else if (c.dbLocal) lessons.push({ good: true, text: "Port 3306 was open, but the database only listened on localhost, so the probe got nothing. Closing the port is cleaner." })
  else lessons.push({ good: false, text: `The database was reachable from the network and got wiped in round 2.${c.backups ? " The daily backup brought it back a round later." : " With no backup the app never recovered."}` })

  if (!c.p5000) lessons.push({ good: false, text: "Port 5000 closed: the app was safe but unreachable, so every app check failed." })
  else if (appAliveAt4) {
    if (c.aide && c.backups) lessons.push({ good: true, text: "AIDE caught the defacement and the backup restored the page before the scoring check." })
    else if (c.aide) lessons.push({ good: false, text: "AIDE caught the defacement, but with no backup the fix took two rounds." })
    else if (c.backups) lessons.push({ good: false, text: "Without AIDE the defacement was only noticed when a check failed; the backup fixed it a round later." })
    else lessons.push({ good: false, text: "No AIDE and no backups: the defaced page stayed up until the end." })
  }

  ev.sort((a, b) => a.round - b.round || a.at - b.at)
  return { checks, events: ev, score, lessons }
}

function grade(s: number): string {
  if (s === MAX) return "Flawless defense"
  if (s >= 100) return "Solid defense"
  if (s >= 70) return "Shaky"
  return "Owned"
}

// ---------------------------------------------------------------- player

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

interface Fx {
  x: number
  y: number
  t: number
  life: number
  kind: "ring" | "spark" | "text" | "sweep"
  color: string
  text?: string
  big?: boolean
}

export interface LabHandle {
  destroy: () => void
  setPaused: (p: boolean) => void
}

const MINT = "#2ef2a0"
const CYAN = "#4cc9ff"
const PINK = "#ff5fd2"
const RED = "#ff5f57"
const AMBER = "#ffb547"
const VIOLET = "#b48cff"

export function mountLab(
  host: HTMLElement,
  hooks: { reduceMotion: boolean; openWriteup: () => void; onFinish?: (score: number) => void },
): LabHandle {
  host.classList.add("app-lab")
  const groups = [...new Set(CONTROLS.map((c) => c.group))]
  host.innerHTML = `
    <div class="lab-head">
      <span class="os-pill warn">SIMULATION</span>
      <span class="note"><b>Defend mgmt-backend yourself.</b> Pick the controls, then survive six scoring rounds. The controls come from my ICDC write-up; the attacks are simulated.</span>
    </div>
    <div class="lab-cfg os-scroll">
      ${groups
        .map(
          (g) => `<div class="lab-g"><div class="lab-gh">${esc(g)}</div>${CONTROLS.filter((c) => c.group === g)
            .map(
              (c) => `<button type="button" class="lab-t" role="switch" aria-checked="false" data-key="${c.key}">
                <span class="sw" aria-hidden="true"><i></i></span>
                <span class="tx"><b>${esc(c.title)}</b><small></small></span></button>`,
            )
            .join("")}</div>`,
        )
        .join("")}
      <div class="lab-actions">
        <button type="button" class="os-btn primary" data-lab="run">▶ run 6 rounds</button>
        <button type="button" class="os-btn" data-lab="mine">load my ICDC config</button>
        <button type="button" class="os-btn" data-lab="fresh">reset to fresh install</button>
      </div>
    </div>
    <div class="lab-stage">
      <canvas aria-label="Animated view of the defended server"></canvas>
      <div class="lab-round" aria-hidden="true"></div>
      <div class="lab-ctrl"><button type="button" class="os-btn" data-lab="speed">speed 1×</button><button type="button" class="os-btn" data-lab="skip">skip ⏭</button></div>
      <div class="lab-result" hidden></div>
    </div>
    <div class="lab-bottom">
      <div class="lab-board">
        <div class="lab-score"><b data-k="score">0</b><span>/ ${MAX}</span></div>
        <table><thead><tr><th></th>${Array.from({ length: ROUNDS }, (_, i) => `<th>R${i + 1}</th>`).join("")}</tr></thead>
        <tbody><tr><td>ssh :22</td>${"<td data-c></td>".repeat(ROUNDS)}</tr><tr><td>app :5000</td>${"<td data-c></td>".repeat(ROUNDS)}</tr></tbody></table>
      </div>
      <div class="lab-log os-scroll" aria-live="off"></div>
    </div>`

  const canvas = host.querySelector("canvas") as HTMLCanvasElement
  const stage = host.querySelector(".lab-stage") as HTMLElement
  const ctx = canvas.getContext("2d")!
  const logEl = host.querySelector(".lab-log") as HTMLElement
  const resultEl = host.querySelector(".lab-result") as HTMLElement
  const roundEl = host.querySelector(".lab-round") as HTMLElement
  const scoreEl = host.querySelector('[data-k="score"]') as HTMLElement
  const ctrlEl = host.querySelector(".lab-ctrl") as HTMLElement
  const speedBtn = host.querySelector('[data-lab="speed"]') as HTMLButtonElement
  const runBtn = host.querySelector('[data-lab="run"]') as HTMLButtonElement
  const cells = [...host.querySelectorAll<HTMLElement>("td[data-c]")]

  let cfg: LabConfig = { ...FRESH }
  let w = 0
  let h = 0
  let raf = 0
  let destroyed = false
  let paused = false
  let running = false
  let speed = 1
  let simT = 0
  let clock = 0
  let last = performance.now()
  let frameSkip = false
  let result: LabResult | null = null
  let queue: LabEvent[] = []
  let timers: { t: number; fn: () => void }[] = []
  let score = 0
  const pkts: Pkt[] = []
  const fx: Fx[] = []
  const banned = new Set<string>()
  let svc = { ssh: "up", app: "up", db: "up" } as Record<Gate, string>
  let breached = false
  const ROUND_DUR = 3.2
  const INTRO = 0.5

  // ---------------------------------------------------------- config panel
  const renderCfg = () => {
    host.querySelectorAll<HTMLElement>(".lab-t").forEach((b) => {
      const k = b.dataset.key as keyof LabConfig
      const c = CONTROLS.find((x) => x.key === k)!
      b.setAttribute("aria-checked", String(cfg[k]))
      b.classList.toggle("on", cfg[k])
      ;(b.querySelector("small") as HTMLElement).textContent = cfg[k] ? c.on : c.off
    })
    if (!running) {
      draw()
      kick()
    }
  }
  host.querySelector(".lab-cfg")!.addEventListener("click", (ev) => {
    const t = ev.target as HTMLElement
    const sw = t.closest(".lab-t") as HTMLElement | null
    if (sw && !running) {
      const k = sw.dataset.key as keyof LabConfig
      cfg[k] = !cfg[k]
      play("click")
      hideResult()
      renderCfg()
      return
    }
    const act = (t.closest("[data-lab]") as HTMLElement | null)?.dataset.lab
    if (act === "run") start()
    else if (act === "mine" && !running) {
      cfg = { ...MINE }
      hideResult()
      renderCfg()
    } else if (act === "fresh" && !running) {
      cfg = { ...FRESH }
      hideResult()
      renderCfg()
    }
  })
  speedBtn.addEventListener("click", () => {
    speed = speed === 1 ? 3 : 1
    speedBtn.textContent = `speed ${speed}×`
  })
  host.querySelector('[data-lab="skip"]')!.addEventListener("click", () => finishNow())

  // ---------------------------------------------------------- geometry
  const geo = () => {
    const m = Math.min(w, h)
    const rS = Math.max(20, m * 0.075)
    const rF = Math.max(m * 0.27, rS + 54)
    const rO = Math.max(m * 0.42, rF + 36)
    const rFx = Math.min(w / 2 - 40, Math.max(rF, rS + 96))
    return { cx: w / 2, cy: h / 2 + 12, rS, rF, rFx, rO }
  }
  const ANG: Record<Gate, number> = { ssh: Math.PI, app: 0, db: Math.PI / 2 }
  const gatePos = (g: Gate) => {
    const G = geo()
    return { x: G.cx + Math.cos(ANG[g]) * G.rFx, y: G.cy + Math.sin(ANG[g]) * G.rF * 0.88 }
  }
  const svcPos = (g: Gate) => {
    const G = geo()
    const r = (G.rS + G.rF) / 2 + 2
    return { x: G.cx + Math.cos(ANG[g]) * r, y: G.cy + Math.sin(ANG[g]) * r * 0.88 }
  }
  const ATT: Record<string, number> = { [A]: -2.3, [B]: 2.5, [S]: 0.8 }
  const attPos = (ip: string) => {
    const G = geo()
    return { x: G.cx + Math.cos(ATT[ip]) * G.rO, y: G.cy + Math.sin(ATT[ip]) * G.rO * 0.84 }
  }
  const scorerPos = () => {
    const G = geo()
    return { x: G.cx, y: Math.max(16, G.cy - G.rO * 0.84) }
  }
  const isOpen = (g: Gate) => (g === "ssh" ? cfg.p22 : g === "app" ? cfg.p5000 : cfg.p3306)

  // ---------------------------------------------------------- effects
  const send = (a: { x: number; y: number }, b: { x: number; y: number }, color: string, dur: number, done: () => void = () => {}) =>
    pkts.push({ x0: a.x, y0: a.y, x1: b.x, y1: b.y, t: 0, dur, color, done, trail: [] })
  const label = (p: { x: number; y: number }, text: string, color: string, big = false) =>
    fx.push({ x: p.x, y: p.y - 14, t: 0, life: big ? 1.8 : 1.1, kind: "text", color, text, big })
  const spark = (p: { x: number; y: number }, color: string) => fx.push({ x: p.x, y: p.y, t: 0, life: 0.5, kind: "spark", color })
  const ring = (p: { x: number; y: number }, color: string, big = false) =>
    fx.push({ x: p.x, y: p.y, t: 0, life: big ? 1.4 : 1, kind: "ring", color, big })
  const later = (delay: number, fn: () => void) => timers.push({ t: simT + delay, fn })

  const knock = (g: Gate, from: { x: number; y: number }, color: string, onOpen: () => void) => {
    const gp = gatePos(g)
    send(from, gp, color, 0.55, () => {
      if (!isOpen(g)) {
        spark(gp, color)
        label(gp, "DROP", PINK)
      } else send(gp, svcPos(g), color, 0.3, onOpen)
    })
  }

  const applyVis = (e: LabEvent) => {
    const v = e.vis
    if (!v) return
    const G = geo()
    const center = { x: G.cx, y: G.cy }
    switch (v.k) {
      case "scan":
        ;(["ssh", "app", "db"] as Gate[]).forEach((g, i) =>
          later(i * 0.12, () => knock(g, attPos(S), PINK, () => label(svcPos(g), "open", CYAN))),
        )
        break
      case "drop22":
        for (let i = 0; i < 3; i++) later(i * 0.14, () => knock("ssh", attPos(A), RED, () => {}))
        break
      case "brute":
        for (let i = 0; i < v.n; i++) later(i * 0.13, () => knock("ssh", attPos(v.ip), RED, () => spark(svcPos("ssh"), RED)))
        break
      case "ban":
        banned.add(v.ip)
        ring(attPos(v.ip), AMBER)
        label(attPos(v.ip), "BANNED 1h", AMBER)
        play("ban")
        break
      case "deny":
        label(svcPos("ssh"), "denied", MINT)
        break
      case "breach":
        later(0.05, () => {
          breached = true
          svc.ssh = "down"
          svc.app = "down"
          ring(center, RED, true)
          label(center, "ROOT SHELL", RED, true)
          play("error")
        })
        break
      case "probe":
        if (v.outcome === "drop") knock("db", attPos(S), PINK, () => {})
        else
          knock("db", attPos(S), PINK, () => {
            if (v.outcome === "refused") label(svcPos("db"), "refused", MINT)
            else {
              svc.db = "down"
              svc.app = "down"
              ring(svcPos("db"), RED, true)
              label(svcPos("db"), "DB WIPED", RED, true)
              play("error")
            }
          })
        break
      case "deface":
        knock("app", attPos(S), VIOLET, () => {
          svc.app = "defaced"
          ring(svcPos("app"), VIOLET, true)
          label(svcPos("app"), "DEFACED", VIOLET, true)
        })
        break
      case "aide":
        fx.push({ x: G.cx, y: G.cy, t: 0, life: 1.2, kind: "sweep", color: MINT })
        later(0.3, () => label(center, "AIDE: change detected", MINT))
        break
      case "restore":
        later(0.05, () => {
          if (v.what === "box") {
            breached = false
            svc = { ssh: "up", app: "up", db: "up" }
          } else if (v.what === "db") {
            svc.db = "up"
            svc.app = "up"
          } else svc.app = "up"
          ring(center, CYAN, true)
          label(center, "RESTORED", CYAN)
        })
        break
      case "check": {
        const g: Gate = v.svc
        const gp = gatePos(g)
        send(scorerPos(), gp, CYAN, 0.5, () => {
          if (!isOpen(g)) {
            spark(gp, CYAN)
            label(gp, "✗ closed", RED)
            return
          }
          send(gp, svcPos(g), CYAN, 0.25, () => label(svcPos(g), v.pass ? "+10" : "✗", v.pass ? MINT : RED))
        })
        break
      }
    }
  }

  // ---------------------------------------------------------- log + board
  const log = (e: LabEvent) => {
    const line = el("div", "", `<span class="t">R${e.round}</span> <span class="${e.cls}">${esc(e.text)}</span>`)
    logEl.appendChild(line)
    while (logEl.children.length > 80) logEl.firstChild?.remove()
    logEl.scrollTop = logEl.scrollHeight
  }
  const markCell = (e: LabEvent) => {
    if (e.vis?.k !== "check") return
    const row = e.vis.svc === "ssh" ? 0 : 1
    const cell = cells[row * ROUNDS + (e.round - 1)]
    if (!cell) return
    cell.textContent = e.vis.pass ? "✓" : "✗"
    cell.className = e.vis.pass ? "pass" : "fail"
    if (e.vis.pass) score += 10
    scoreEl.textContent = String(score)
  }
  const resetBoard = () => {
    cells.forEach((c) => {
      c.textContent = ""
      c.className = ""
    })
    score = 0
    scoreEl.textContent = "0"
    logEl.innerHTML = ""
  }

  const hideResult = () => {
    resultEl.hidden = true
    resultEl.innerHTML = ""
  }

  const showResult = () => {
    if (!result) return
    const r = result
    resultEl.innerHTML = `<div class="lab-card">
      <div class="lab-big"><b>${r.score}</b><span>/ ${MAX}</span></div>
      <div class="lab-grade ${r.score === MAX ? "top" : r.score >= 100 ? "good" : "bad"}">${grade(r.score)}</div>
      <ul>${r.lessons.map((l) => `<li class="${l.good ? "g" : "b"}">${esc(l.text)}</li>`).join("")}</ul>
      <div class="lab-card-act">
        <button type="button" class="os-btn primary" data-res="again">run again</button>
        <button type="button" class="os-btn" data-res="mine">try my ICDC config</button>
        <button type="button" class="os-btn" data-res="writeup">read the write-up</button>
      </div>
      <p class="lab-fine">A simulation of the controls in my write-up, not a record of the real competition scores.</p>
    </div>`
    resultEl.hidden = false
    resultEl.querySelector('[data-res="again"]')!.addEventListener("click", () => start())
    resultEl.querySelector('[data-res="mine"]')!.addEventListener("click", () => {
      cfg = { ...MINE }
      renderCfg()
      start()
    })
    resultEl.querySelector('[data-res="writeup"]')!.addEventListener("click", () => hooks.openWriteup())
    play(r.score === MAX ? "success" : "notify")
    signal(r.score === MAX ? "lab-max" : "lab")
    hooks.onFinish?.(r.score)
  }

  // ---------------------------------------------------------- run
  const setRunning = (on: boolean) => {
    running = on
    host.classList.toggle("is-running", on)
    runBtn.disabled = on
    ctrlEl.classList.toggle("on", on)
    host.querySelectorAll<HTMLButtonElement>(".lab-t, [data-lab='mine'], [data-lab='fresh']").forEach((b) => (b.disabled = on))
  }

  function start() {
    hideResult()
    resetBoard()
    pkts.length = 0
    fx.length = 0
    timers = []
    banned.clear()
    svc = { ssh: "up", app: "up", db: "up" }
    breached = false
    result = simulate(cfg)
    queue = result.events.slice()
    simT = 0
    setRunning(true)
    play("open")
    if (host.scrollHeight > host.clientHeight + 20)
      stage.scrollIntoView({ block: "center", behavior: hooks.reduceMotion ? "auto" : "smooth" })
    if (hooks.reduceMotion) {
      finishNow()
      return
    }
    kick()
  }

  function finishNow() {
    if (!result) return
    timers.sort((a, b) => a.t - b.t).forEach((t) => t.fn())
    timers = []
    for (const e of queue) {
      log(e)
      markCell(e)
    }
    queue = []
    timers = []
    pkts.length = 0
    fx.length = 0
    const r = result
    banned.clear()
    if (cfg.f2b && cfg.p22) {
      banned.add(A)
      banned.add(B)
    }
    const lastRound = r.checks[ROUNDS - 1]
    svc = { ssh: lastRound.ssh ? "up" : "down", app: lastRound.app ? "up" : "down", db: lastRound.app ? "up" : "down" }
    breached = !lastRound.ssh && cfg.p22
    roundEl.textContent = `round ${ROUNDS}/${ROUNDS} · done`
    setRunning(false)
    draw()
    showResult()
  }

  const step = (dt: number) => {
    clock += dt
    if (running) {
      simT += dt * speed
      const round = Math.min(ROUNDS, Math.max(1, Math.floor((simT - INTRO) / ROUND_DUR) + 1))
      roundEl.textContent = `round ${round}/${ROUNDS}`
      while (queue.length) {
        const e = queue[0]
        const at = INTRO + (e.round - 1 + e.at) * ROUND_DUR
        if (simT < at) break
        queue.shift()
        log(e)
        applyVis(e)
        if (e.vis?.k === "check") {
          const ev2 = e
          later(0.8, () => markCell(ev2))
        }
      }
      for (let i = timers.length - 1; i >= 0; i--) {
        if (simT >= timers[i].t) {
          const fn = timers[i].fn
          timers.splice(i, 1)
          fn()
        }
      }
      if (!queue.length && !timers.length && !pkts.length) {
        setRunning(false)
        roundEl.textContent = `round ${ROUNDS}/${ROUNDS} · done`
        showResult()
      }
    }
    const k = dt * (running ? speed : 1)
    for (let i = pkts.length - 1; i >= 0; i--) {
      const p = pkts[i]
      p.t += k
      if (p.t >= p.dur) {
        pkts.splice(i, 1)
        p.done()
      }
    }
    for (let i = fx.length - 1; i >= 0; i--) {
      fx[i].t += k
      if (fx[i].t >= fx[i].life) fx.splice(i, 1)
    }
  }

  // ---------------------------------------------------------- drawing
  const rr = (x: number, y: number, ww: number, hh: number, r: number) => {
    ctx.beginPath()
    if (ctx.roundRect) ctx.roundRect(x, y, ww, hh, r)
    else ctx.rect(x, y, ww, hh)
  }
  const hex = (x: number, y: number, r: number) => {
    ctx.beginPath()
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6
      if (i === 0) ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
      else ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
    }
    ctx.closePath()
  }

  function draw() {
    if (!w || !h) return
    const G = geo()
    ctx.clearRect(0, 0, w, h)
    ctx.strokeStyle = "rgba(76,201,255,0.045)"
    ctx.lineWidth = 1
    for (let x = (G.cx % 28) - 28; x < w; x += 28) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
      ctx.stroke()
    }
    for (let y = (G.cy % 28) - 28; y < h; y += 28) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }
    ctx.textAlign = "center"
    ctx.font = "600 10px 'JetBrains Mono', ui-monospace, monospace"

    // firewall ring
    ctx.save()
    ctx.setLineDash([6, 7])
    ctx.lineDashOffset = -clock * 16
    ctx.strokeStyle = "rgba(46,242,160,0.45)"
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.ellipse(G.cx, G.cy, G.rFx, G.rF * 0.88, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    ctx.fillStyle = "rgba(46,242,160,0.6)"
    ctx.fillText("firewall", G.cx + G.rFx * 0.62, G.cy - G.rF * 0.7)

    // links server -> services
    ;(["ssh", "app", "db"] as Gate[]).forEach((g) => {
      const s = svcPos(g)
      ctx.strokeStyle = "rgba(76,201,255,0.18)"
      ctx.beginPath()
      ctx.moveTo(G.cx, G.cy)
      ctx.lineTo(s.x, s.y)
      ctx.stroke()
    })

    // scorer
    const sp = scorerPos()
    ctx.fillStyle = "rgba(76,201,255,0.14)"
    ctx.strokeStyle = "rgba(76,201,255,0.6)"
    rr(sp.x - 54, sp.y - 10, 108, 20, 6)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = CYAN
    ctx.fillText("scoring engine", sp.x, sp.y + 3.5)

    // gates
    ;(["ssh", "app", "db"] as Gate[]).forEach((g) => {
      const p = gatePos(g)
      const open = isOpen(g)
      const port = g === "ssh" ? "22" : g === "app" ? "5000" : "3306"
      const label2 = open ? `${port} open` : `${port} closed`
      const tw = ctx.measureText(label2).width + 14
      ctx.fillStyle = open ? "rgba(46,242,160,0.16)" : "rgba(120,130,145,0.16)"
      ctx.strokeStyle = open ? "rgba(46,242,160,0.85)" : "rgba(140,150,165,0.6)"
      ctx.lineWidth = 1.2
      rr(p.x - tw / 2, p.y - 9, tw, 18, 5)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = open ? MINT : "#8a94a3"
      ctx.fillText(label2, p.x, p.y + 3.5)
    })

    // services
    ;(["ssh", "app", "db"] as Gate[]).forEach((g) => {
      const s = svcPos(g)
      const st = svc[g]
      const col = st === "up" ? MINT : st === "defaced" ? VIOLET : RED
      const name = g === "ssh" ? "sshd" : g === "app" ? "app" : "db"
      ctx.fillStyle = "rgba(10,16,24,0.95)"
      ctx.strokeStyle = col
      ctx.lineWidth = 1.3
      rr(s.x - 23, s.y - 9, 46, 18, 6)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = col
      ctx.fillText(name, s.x, s.y + 3.5)
    })

    // server
    const pulse = 0.5 + 0.5 * Math.sin(clock * 2.2)
    const srvCol = breached ? RED : MINT
    ctx.shadowColor = breached ? "rgba(255,95,87,0.9)" : "rgba(46,242,160,0.8)"
    ctx.shadowBlur = isLite() ? 0 : 14 + pulse * 10
    hex(G.cx, G.cy, G.rS)
    ctx.fillStyle = breached ? "#2a0f12" : "#0d241e"
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.strokeStyle = srvCol
    ctx.lineWidth = 1.8
    ctx.stroke()
    ctx.fillStyle = "#eef4fb"
    ctx.font = "700 10px 'JetBrains Mono', ui-monospace, monospace"
    ctx.fillText("mgmt-backend", G.cx, G.cy + 3.5)
    ctx.font = "600 10px 'JetBrains Mono', ui-monospace, monospace"

    // attackers
    for (const ip of [A, B, S]) {
      const p = attPos(ip)
      const isBanned = banned.has(ip)
      const col = isBanned ? "#6b7685" : ip === S ? PINK : RED
      ctx.fillStyle = col
      ctx.shadowColor = col
      ctx.shadowBlur = isBanned || isLite() ? 0 : 10
      ctx.beginPath()
      ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
      if (isBanned) {
        ctx.strokeStyle = AMBER
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(p.x - 5, p.y - 5)
        ctx.lineTo(p.x + 5, p.y + 5)
        ctx.moveTo(p.x + 5, p.y - 5)
        ctx.lineTo(p.x - 5, p.y + 5)
        ctx.stroke()
      }
      ctx.fillStyle = "rgba(220,230,245,0.72)"
      ctx.fillText(ip, p.x, p.y + 18)
      ctx.fillStyle = "rgba(140,150,165,0.8)"
      ctx.fillText(ip === S ? "recon + web" : "brute force", p.x, p.y + 30)
    }

    // packets
    for (const p of pkts) {
      const k = Math.min(1, p.t / p.dur)
      const e = 1 - Math.pow(1 - k, 2)
      const x = p.x0 + (p.x1 - p.x0) * e
      const y = p.y0 + (p.y1 - p.y0) * e
      p.trail.push({ x, y })
      if (p.trail.length > 8) p.trail.shift()
      for (let i = 0; i < p.trail.length; i++) {
        ctx.globalAlpha = (i / p.trail.length) * 0.5
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.trail[i].x, p.trail[i].y, 1.5, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.arc(x, y, 2.6, 0, Math.PI * 2)
      ctx.fill()
    }

    // effects
    for (const f of fx) {
      const k = f.t / f.life
      ctx.globalAlpha = Math.max(0, 1 - k)
      if (f.kind === "ring") {
        ctx.strokeStyle = f.color
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(f.x, f.y, 6 + k * (f.big ? 46 : 26), 0, Math.PI * 2)
        ctx.stroke()
      } else if (f.kind === "spark") {
        ctx.strokeStyle = f.color
        ctx.lineWidth = 1.4
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i
          ctx.beginPath()
          ctx.moveTo(f.x + Math.cos(a) * (3 + k * 6), f.y + Math.sin(a) * (3 + k * 6))
          ctx.lineTo(f.x + Math.cos(a) * (6 + k * 12), f.y + Math.sin(a) * (6 + k * 12))
          ctx.stroke()
        }
      } else if (f.kind === "sweep") {
        const a0 = k * Math.PI * 2 - Math.PI / 2
        if (ctx.createConicGradient) {
          const gr = ctx.createConicGradient(a0 - 0.9, f.x, f.y)
          gr.addColorStop(0, "rgba(46,242,160,0)")
          gr.addColorStop(0.14, "rgba(46,242,160,0.25)")
          gr.addColorStop(0.145, "rgba(46,242,160,0)")
          ctx.fillStyle = gr
          ctx.beginPath()
          ctx.arc(f.x, f.y, G.rF - 6, 0, Math.PI * 2)
          ctx.fill()
        }
      } else {
        ctx.fillStyle = f.color
        ctx.font = `700 ${f.big ? 12.5 : 10.5}px 'JetBrains Mono', ui-monospace, monospace`
        ctx.fillText(f.text ?? "", f.x, f.y - k * 14)
        ctx.font = "600 10px 'JetBrains Mono', ui-monospace, monospace"
      }
      ctx.globalAlpha = 1
    }

    if (!running && !result) {
      ctx.fillStyle = "rgba(200,212,228,0.55)"
      ctx.font = "500 11px 'JetBrains Mono', ui-monospace, monospace"
      ctx.fillText("choose your controls, then press ▶ run", G.cx, h - 14)
    }
    ctx.textAlign = "start"
  }

  // ---------------------------------------------------------- loop
  const busy = () => running || pkts.length > 0 || fx.length > 0
  const idleMotion = () => !hooks.reduceMotion && !isLite()
  const loop = (now: number) => {
    raf = 0
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (paused || destroyed) return
    step(dt)
    frameSkip = !frameSkip
    if (!isLite() || !frameSkip) draw()
    if (busy() || idleMotion()) raf = requestAnimationFrame(loop)
    else draw()
  }
  const kick = () => {
    if (raf || destroyed || paused) return
    last = performance.now()
    raf = requestAnimationFrame(loop)
  }

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    w = Math.max(10, stage.clientWidth)
    h = Math.max(10, stage.clientHeight)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    draw()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(stage)
  resize()
  renderCfg()
  kick()
  log({ round: 1, at: 0, cls: "info", text: "fresh install: every control is off. Harden it, or press run and watch it fall." })
  logEl.querySelector(".t")!.textContent = "--"

  return {
    destroy: () => {
      destroyed = true
      cancelAnimationFrame(raf)
      ro.disconnect()
    },
    setPaused: (p: boolean) => {
      paused = p
      if (!p) kick()
    },
  }
}
