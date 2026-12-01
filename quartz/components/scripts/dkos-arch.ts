// DK-OS "How it's built": the real pipeline from the Obsidian vault to the visitor's
// browser, as a live map. The last stage reads numbers from this page load.

import { esc, noteCount, onIndex } from "./cvshell"
import { fxMode, onFx, setFx } from "./dkos-fx"

interface Stage {
  id: string
  badge: string
  title: string
  sub: string
  body: string[]
}

const STAGES: Stage[] = [
  {
    id: "vault",
    badge: "MD",
    title: "Obsidian vault",
    sub: "my notes, in Markdown",
    body: [
      "Every page on this site starts as a Markdown note in my Obsidian vault.",
      "A note goes online only when its properties say <code>publish: true</code>.",
      "The <code>.obsidian</code> folder holds a plugin token, so it never leaves my computer.",
    ],
  },
  {
    id: "sync",
    badge: "BAT",
    title: "sync-notes.bat",
    sub: "vault → content/",
    body: [
      "A small Windows script copies the published notes into the website project.",
      "Unpublished notes, private folders and Obsidian settings are left behind, so nothing private reaches the public repository.",
    ],
  },
  {
    id: "build",
    badge: "TS",
    title: "Quartz v5 build",
    sub: "Node.js + TypeScript",
    body: [
      "A static site generator turns the notes into HTML pages, a search index and the link graph.",
      "DK-OS, this desktop, is plain TypeScript bundled by esbuild into one script: no framework, no tracking code.",
    ],
  },
  {
    id: "repo",
    badge: "GIT",
    title: "GitHub repository",
    sub: "DonatKryeziu.github.io",
    body: ["The project is pushed to the <code>main</code> branch. Every push starts a new deployment."],
  },
  {
    id: "ci",
    badge: "CI",
    title: "GitHub Actions",
    sub: ".github/workflows/deploy.yml",
    body: [
      "A workflow installs the exact dependency versions (<code>npm ci</code>), builds the site and uploads the <code>public/</code> folder.",
      "If the build fails, the live site stays on the last good version.",
    ],
  },
  {
    id: "pages",
    badge: "CDN",
    title: "GitHub Pages",
    sub: "static hosting over HTTPS",
    body: [
      "GitHub serves the finished files over HTTPS from its CDN.",
      "No server code, no database and no login form, so there is very little to attack.",
    ],
  },
  {
    id: "browser",
    badge: "WWW",
    title: "Your browser",
    sub: "DK-OS boots here",
    body: [],
  },
]

export function mountArch(host: HTMLElement, hooks: { reduceMotion: boolean }): { destroy: () => void } {
  host.classList.add("app-arch")
  host.innerHTML = `
    <div class="ar-flow os-scroll" role="list">
      ${STAGES.map(
        (s, i) => `${i ? `<div class="ar-link" aria-hidden="true"><i></i></div>` : ""}<button type="button" class="ar-node" role="listitem" data-i="${i}">
          <span class="ar-badge">${s.badge}</span><span class="ar-tx"><b>${esc(s.title)}</b><small>${esc(s.sub)}</small></span></button>`,
      ).join("")}
    </div>
    <div class="ar-detail os-scroll" aria-live="polite"></div>`
  const nodes = [...host.querySelectorAll<HTMLElement>(".ar-node")]
  const links = [...host.querySelectorAll<HTMLElement>(".ar-link")]
  const detail = host.querySelector(".ar-detail") as HTMLElement
  let cur = 0
  let auto = !hooks.reduceMotion
  let timer = 0

  const browserBody = () => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined
    const ms = nav ? Math.round((nav.loadEventEnd || nav.domContentLoadedEventEnd) - nav.startTime) : 0
    const hostName = location.hostname
    const where = /github\.io$/.test(hostName)
      ? "GitHub Pages"
      : /^(localhost|127\.|\[::1\])/.test(hostName)
        ? "a local preview on this computer"
        : esc(hostName)
    return `<p>Everything you see runs on your device: the desktop, the replays and the lab are drawn by your browser.</p>
      <dl class="ar-stats">
        <dt>served by</dt><dd>${where}</dd>
        ${ms > 0 ? `<dt>page load</dt><dd>${ms} ms</dd>` : ""}
        <dt>notes indexed</dt><dd data-ar-notes>${noteCount() || "…"}</dd>
        <dt>effects</dt><dd><button type="button" class="os-btn" data-ar-fx>${fxMode()}</button></dd>
        <dt>tracking</dt><dd>none: no analytics, no cookies. Fonts load from Google Fonts.</dd>
      </dl>`
  }

  const show = (i: number) => {
    cur = i
    nodes.forEach((n, k) => {
      n.classList.toggle("on", k === i)
      n.classList.toggle("past", k < i)
    })
    links.forEach((l, k) => l.classList.toggle("lit", k < i))
    const s = STAGES[i]
    detail.innerHTML = `<div class="ar-step">step ${i + 1} of ${STAGES.length}</div>
      <h3><span class="ar-badge">${s.badge}</span>${esc(s.title)}</h3>
      ${s.id === "browser" ? browserBody() : s.body.map((p) => `<p>${p}</p>`).join("")}
      <div class="ar-nav">
        <button type="button" class="os-btn" data-ar="prev" ${i === 0 ? "disabled" : ""}>← prev</button>
        <button type="button" class="os-btn" data-ar="next" ${i === STAGES.length - 1 ? "disabled" : ""}>next →</button>
        <button type="button" class="os-btn" data-ar="auto">${auto ? "pause tour" : "play tour"}</button>
      </div>`
  }

  const tick = () => {
    if (!auto) return
    show((cur + 1) % STAGES.length)
    timer = window.setTimeout(tick, cur === STAGES.length - 1 ? 5200 : 2600)
  }
  const stopAuto = () => {
    auto = false
    clearTimeout(timer)
  }

  host.addEventListener("click", (ev) => {
    const t = ev.target as HTMLElement
    const node = t.closest(".ar-node") as HTMLElement | null
    if (node) {
      stopAuto()
      show(Number(node.dataset.i))
      return
    }
    const act = (t.closest("[data-ar]") as HTMLElement | null)?.dataset.ar
    if (act === "prev" && cur > 0) {
      stopAuto()
      show(cur - 1)
    } else if (act === "next" && cur < STAGES.length - 1) {
      stopAuto()
      show(cur + 1)
    } else if (act === "auto") {
      if (auto) stopAuto()
      else {
        auto = true
        tick()
        return
      }
      show(cur)
    } else if (t.closest("[data-ar-fx]")) {
      setFx(fxMode() === "full" ? "lite" : "full")
    }
  })
  const offFx = onFx(() => {
    const b = host.querySelector("[data-ar-fx]")
    if (b) b.textContent = fxMode()
  })
  onIndex(() => {
    const n = host.querySelector("[data-ar-notes]")
    if (n) n.textContent = String(noteCount())
  })

  show(0)
  if (auto) timer = window.setTimeout(tick, 2200)

  return {
    destroy: () => {
      clearTimeout(timer)
      offFx()
    },
  }
}
