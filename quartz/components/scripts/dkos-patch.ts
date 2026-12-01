// DK-OS "Patch Panel": a network puzzle. Rotate the cable tiles until every server is wired
// to the router; tiles light up as they join the network. Each board is a random spanning
// tree, so there is always a solution and always a fresh board.

import { el } from "./cvshell"
import { play, signal } from "./dkos-fx"

const N = 1
const E = 2
const S = 4
const W = 8
const DIRS = [
  { bit: N, dx: 0, dy: -1, opp: S },
  { bit: E, dx: 1, dy: 0, opp: W },
  { bit: S, dx: 0, dy: 1, opp: N },
  { bit: W, dx: -1, dy: 0, opp: E },
]
const BEST_KEY = "dk-patch-best"
const COLORS = ["#2ef2a0", "#4cc9ff", "#9b7bff", "#ff5fd2", "#ffb547"]

const rotMask = (m: number, r: number) => {
  let x = m
  for (let i = 0; i < ((r % 4) + 4) % 4; i++) x = ((x << 1) | (x >> 3)) & 15
  return x
}
const bits = (m: number) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1)
const clock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

interface Cell {
  base: number
  r: number
  kind: "router" | "server" | "wire"
  btn: HTMLButtonElement
}

function generate(n: number): number[] {
  const m = new Array(n * n).fill(0)
  const root = Math.floor(n / 2) * n + Math.floor(n / 2)
  const inTree = new Array(n * n).fill(false)
  inTree[root] = true
  const frontier: [number, number][] = []
  const grow = (c: number) => {
    const x = c % n
    const y = Math.floor(c / n)
    DIRS.forEach((d, di) => {
      const nx = x + d.dx
      const ny = y + d.dy
      if (nx >= 0 && ny >= 0 && nx < n && ny < n && !inTree[ny * n + nx]) frontier.push([c, di])
    })
  }
  grow(root)
  while (frontier.length) {
    const [c, di] = frontier.splice(Math.floor(Math.random() * frontier.length), 1)[0]
    const d = DIRS[di]
    const t = (Math.floor(c / n) + d.dy) * n + (c % n) + d.dx
    if (inTree[t]) continue
    // prefer bends and T-joints over four-way crossings: they read better
    if (c !== root && bits(m[c]) >= 3 && frontier.some(([fc]) => fc !== c) && Math.random() < 0.6) {
      frontier.push([c, di])
      continue
    }
    m[c] |= d.bit
    m[t] |= d.opp
    inTree[t] = true
    grow(t)
  }
  return m
}

export function mountPatch(host: HTMLElement, hooks: { reduceMotion: boolean; phone: boolean }): { destroy: () => void } {
  host.classList.add("app-patch")
  host.innerHTML = `
    <div class="pp-head">
      <div class="pp-title"><b>Patch Panel</b><span>Rotate the cables until every server is wired to the router.</span></div>
      <div class="pp-stats">
        <span><small>online</small><b data-pp="online">0/0</b></span>
        <span><small>moves</small><b data-pp="moves">0</b></span>
        <span><small>time</small><b data-pp="time">0:00</b></span>
      </div>
      <div class="pp-sizes" role="group" aria-label="Board size">
        <button type="button" data-size="5">5×5</button><button type="button" data-size="6">6×6</button><button type="button" data-size="7">7×7</button>
      </div>
      <button type="button" class="os-btn" data-pp-new>new board</button>
    </div>
    <div class="pp-stage"><div class="pp-board" role="grid" aria-label="Patch panel"></div><div class="pp-fx" aria-hidden="true"></div><div class="pp-done" hidden></div></div>
    <div class="pp-foot">click a tile to rotate it · right-click turns it back · arrow keys and Enter work too</div>`

  const board = host.querySelector(".pp-board") as HTMLElement
  const fx = host.querySelector(".pp-fx") as HTMLElement
  const done = host.querySelector(".pp-done") as HTMLElement
  const stat = (k: string) => host.querySelector(`[data-pp="${k}"]`) as HTMLElement
  let size = hooks.phone ? 5 : 6
  let cells: Cell[] = []
  let root = 0
  let moves = 0
  let started = 0
  let solved = false
  let focusIdx = 0
  const timer = window.setInterval(() => {
    if (started && !solved) stat("time").textContent = clock(Date.now() - started)
  }, 500)

  const best = (): Record<string, number> => {
    try {
      return JSON.parse(localStorage.getItem(BEST_KEY) ?? "{}") ?? {}
    } catch {
      return {}
    }
  }

  const cableSvg = (m: number) => {
    const seg = (bit: number, x: number, y: number) => (m & bit ? `<line x1="50" y1="50" x2="${x}" y2="${y}"/>` : "")
    const lines = seg(N, 50, -2) + seg(E, 102, 50) + seg(S, 50, 102) + seg(W, -2, 50)
    return `<svg class="pp-rot" viewBox="0 0 100 100" aria-hidden="true"><g class="pp-under">${lines}</g><g class="pp-cable">${lines}</g><g class="pp-flow">${lines}</g></svg>`
  }
  const iconSvg = (kind: Cell["kind"]) => {
    if (kind === "router")
      return `<svg class="pp-ico" viewBox="0 0 100 100" aria-hidden="true"><polygon class="pp-router" points="50,20 76,35 76,65 50,80 24,65 24,35"/><circle class="pp-core" cx="50" cy="50" r="9"/></svg>`
    if (kind === "server")
      return `<svg class="pp-ico" viewBox="0 0 100 100" aria-hidden="true"><rect class="pp-server" x="29" y="34" width="42" height="32" rx="7"/><circle class="pp-led" cx="40" cy="50" r="4.5"/><line class="pp-slot" x1="50" y1="45" x2="62" y2="45"/><line class="pp-slot" x1="50" y1="55" x2="62" y2="55"/></svg>`
    return `<svg class="pp-ico" viewBox="0 0 100 100" aria-hidden="true"><circle class="pp-joint" cx="50" cy="50" r="8"/></svg>`
  }

  function computeLit(): boolean[] {
    const lit = new Array(cells.length).fill(false)
    const q = [root]
    lit[root] = true
    while (q.length) {
      const c = q.shift()!
      const x = c % size
      const y = Math.floor(c / size)
      const mc = rotMask(cells[c].base, cells[c].r)
      for (const d of DIRS) {
        if (!(mc & d.bit)) continue
        const nx = x + d.dx
        const ny = y + d.dy
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue
        const t = ny * size + nx
        if (lit[t]) continue
        if (!(rotMask(cells[t].base, cells[t].r) & d.opp)) continue
        lit[t] = true
        q.push(t)
      }
    }
    return lit
  }

  function depths(): number[] {
    const dep = new Array(cells.length).fill(0)
    const seen = new Array(cells.length).fill(false)
    const q = [root]
    seen[root] = true
    while (q.length) {
      const c = q.shift()!
      const x = c % size
      const y = Math.floor(c / size)
      const mc = rotMask(cells[c].base, cells[c].r)
      for (const d of DIRS) {
        if (!(mc & d.bit)) continue
        const nx = x + d.dx
        const ny = y + d.dy
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue
        const t = ny * size + nx
        if (seen[t] || !(rotMask(cells[t].base, cells[t].r) & d.opp)) continue
        seen[t] = true
        dep[t] = dep[c] + 1
        q.push(t)
      }
    }
    return dep
  }

  function refresh() {
    const lit = computeLit()
    let servers = 0
    let online = 0
    cells.forEach((c, i) => {
      c.btn.classList.toggle("lit", lit[i])
      if (c.kind === "server") {
        servers++
        if (lit[i]) online++
      }
    })
    stat("online").textContent = `${online}/${servers}`
    stat("moves").textContent = String(moves)
    if (!solved && lit.every(Boolean)) win()
  }

  function newBoard(n = size) {
    size = n
    solved = false
    moves = 0
    started = 0
    done.hidden = true
    fx.innerHTML = ""
    board.classList.remove("win")
    host.querySelectorAll<HTMLElement>("[data-size]").forEach((b) => b.classList.toggle("on", Number(b.dataset.size) === n))
    const masks = generate(n)
    root = Math.floor(n / 2) * n + Math.floor(n / 2)
    board.style.setProperty("--n", String(n))
    board.innerHTML = ""
    cells = masks.map((m, i) => {
      const kind: Cell["kind"] = i === root ? "router" : bits(m) === 1 ? "server" : "wire"
      const btn = el("button", `pp-tile kind-${kind}`) as HTMLButtonElement
      btn.type = "button"
      btn.tabIndex = i === root ? 0 : -1
      btn.setAttribute("aria-label", kind === "router" ? "router" : kind === "server" ? "server" : "cable")
      btn.innerHTML = cableSvg(m) + iconSvg(kind)
      board.appendChild(btn)
      return { base: m, r: 0, kind, btn }
    })
    focusIdx = root
    // scramble until the board is not already solved
    for (let tries = 0; tries < 20; tries++) {
      cells.forEach((c) => {
        c.r = Math.floor(Math.random() * 4)
        c.btn.style.setProperty("--r", String(c.r))
      })
      if (!computeLit().every(Boolean)) break
    }
    cells.forEach((c, i) => {
      c.btn.style.animationDelay = `${(i % n) * 25 + Math.floor(i / n) * 25}ms`
    })
    board.classList.remove("deal")
    void board.offsetWidth
    board.classList.add("deal")
    stat("time").textContent = "0:00"
    refresh()
  }

  function rotate(i: number, dir: 1 | -1) {
    if (solved) return
    const c = cells[i]
    if (!c) return
    if (!started) started = Date.now()
    c.r += dir
    c.btn.style.setProperty("--r", String(c.r))
    moves++
    play("click")
    refresh()
  }

  function burst() {
    if (hooks.reduceMotion) return
    const rb = cells[root].btn
    const sr = (host.querySelector(".pp-stage") as HTMLElement).getBoundingClientRect()
    const r = rb.getBoundingClientRect()
    const ox = r.left + r.width / 2 - sr.left
    const oy = r.top + r.height / 2 - sr.top
    for (let k = 0; k < 36; k++) {
      const p = el("i")
      const a = (Math.PI * 2 * k) / 36 + Math.random() * 0.3
      const dist = 120 + Math.random() * 220
      p.style.left = ox + "px"
      p.style.top = oy + "px"
      p.style.setProperty("--tx", Math.cos(a) * dist + "px")
      p.style.setProperty("--ty", Math.sin(a) * dist + "px")
      p.style.setProperty("--rot", Math.random() * 540 + "deg")
      p.style.setProperty("--c", COLORS[k % COLORS.length])
      p.style.animationDelay = Math.random() * 120 + "ms"
      fx.appendChild(p)
    }
    window.setTimeout(() => (fx.innerHTML = ""), 1800)
  }

  function win() {
    solved = true
    const ms = started ? Date.now() - started : 0
    const dep = depths()
    cells.forEach((c, i) => (c.btn.style.animationDelay = dep[i] * 45 + "ms"))
    board.classList.remove("deal")
    board.classList.add("win")
    play("success")
    signal("patch")
    burst()
    const b = best()
    const key = String(size)
    const record = !b[key] || ms < b[key]
    if (record && ms > 0) {
      b[key] = ms
      try {
        localStorage.setItem(BEST_KEY, JSON.stringify(b))
      } catch {}
    }
    const maxD = Math.max(...dep)
    window.setTimeout(
      () => {
        done.innerHTML = `<div class="pp-card">
          <div class="pp-ok">network online</div>
          <div class="pp-big">${clock(ms)}</div>
          <div class="pp-sub">${moves} moves · ${size}×${size}${record && ms > 0 ? " · new best" : b[key] ? ` · best ${clock(b[key])}` : ""}</div>
          <div class="pp-act"><button type="button" class="os-btn primary" data-pp-next>next board</button>${size < 7 ? `<button type="button" class="os-btn" data-pp-bigger>bigger board</button>` : ""}</div>
        </div>`
        done.hidden = false
        ;(done.querySelector("[data-pp-next]") as HTMLElement | null)?.focus({ preventScroll: true })
      },
      hooks.reduceMotion ? 0 : 700 + maxD * 45,
    )
  }

  board.addEventListener("click", (ev) => {
    const btn = (ev.target as HTMLElement).closest(".pp-tile") as HTMLElement | null
    if (!btn) return
    const i = cells.findIndex((c) => c.btn === btn)
    focusIdx = i
    rotate(i, 1)
  })
  board.addEventListener("contextmenu", (ev) => {
    const btn = (ev.target as HTMLElement).closest(".pp-tile") as HTMLElement | null
    if (!btn) return
    ev.preventDefault()
    ev.stopPropagation()
    rotate(
      cells.findIndex((c) => c.btn === btn),
      -1,
    )
  })
  board.addEventListener("keydown", (ev) => {
    const moveTo = (i: number) => {
      cells[focusIdx].btn.tabIndex = -1
      focusIdx = i
      cells[i].btn.tabIndex = 0
      cells[i].btn.focus()
    }
    const x = focusIdx % size
    const y = Math.floor(focusIdx / size)
    if (ev.key === "ArrowRight" && x < size - 1) moveTo(focusIdx + 1)
    else if (ev.key === "ArrowLeft" && x > 0) moveTo(focusIdx - 1)
    else if (ev.key === "ArrowDown" && y < size - 1) moveTo(focusIdx + size)
    else if (ev.key === "ArrowUp" && y > 0) moveTo(focusIdx - size)
    else if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault()
      rotate(focusIdx, ev.shiftKey ? -1 : 1)
      return
    } else return
    ev.preventDefault()
  })
  host.addEventListener("click", (ev) => {
    const t = ev.target as HTMLElement
    const sz = (t.closest("[data-size]") as HTMLElement | null)?.dataset.size
    if (sz) newBoard(Number(sz))
    else if (t.closest("[data-pp-new]") || t.closest("[data-pp-next]")) newBoard(size)
    else if (t.closest("[data-pp-bigger]")) newBoard(Math.min(7, size + 1))
  })

  newBoard(size)
  return { destroy: () => clearInterval(timer) }
}
