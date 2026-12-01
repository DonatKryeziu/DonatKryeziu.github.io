// cv-server: decides how the home page is shown (DK-OS desktop, server console, quick CV or
// the classic pages) and adds terminal chrome to the classic pages: window title bar, status
// bar, a slide-up shell and the neofetch hero on the classic home.

import {
  ART,
  HOST,
  USER,
  createShell,
  currentSlug,
  el,
  esc,
  fetchRows,
  go,
  loadIndex,
  noteCount,
  onIndex,
  reduceMotion,
  setHtmlSource,
  slugToUrl,
  uptimeText,
  Shell,
} from "./cvshell"
import { mountDKOS, DKOSHandle } from "./dkos"
import { showBootMenu } from "./dkos-grub"
import { mountTTY } from "./dkos-tty"
import { mountCvOverlay } from "./dkos-cv"
import { applyFxAttr } from "./dkos-fx"
import { isStandalone, setupApp } from "./dkos-app"

const root = document.documentElement
const MODE_KEY = "dk-mode"
type Mode = "desktop" | "console" | "cv" | "classic"
const MODES: Mode[] = ["desktop", "console", "cv", "classic"]

applyFxAttr()
setupApp()

function storedMode(): Mode | null {
  try {
    const m = sessionStorage.getItem(MODE_KEY) as Mode | null
    return m && MODES.includes(m) ? m : null
  } catch {
    return null
  }
}

function storeMode(m: Mode | null) {
  try {
    if (m) sessionStorage.setItem(MODE_KEY, m)
    else sessionStorage.removeItem(MODE_KEY)
  } catch {}
}

function hashTarget(): { mode: Mode; app?: string } | null {
  const h = location.hash.replace(/^#/, "").toLowerCase()
  if (h === "cv" || h === "resume") return { mode: "cv" }
  if (h === "desktop" || h === "dkos") return { mode: "desktop" }
  if (h === "console" || h === "tty") return { mode: "console" }
  if (h === "classic") return { mode: "classic" }
  if (h === "oncall" || h === "lab" || h === "soc" || h === "arch" || h === "story") return { mode: "desktop", app: h }
  return null
}

function clearHash() {
  history.replaceState(history.state, "", location.pathname + location.search)
}

// ---------------------------------------------------------------- note html for the readers

const htmlCache = new Map<string, Promise<string>>()

function getNoteHtml(slug: string): Promise<string> {
  let p = htmlCache.get(slug)
  if (!p) {
    const url = slugToUrl(slug)
    p = fetch(url)
      .then((r) => (r.ok ? r.text() : ""))
      .then((text) => {
        if (!text) return ""
        const doc = new DOMParser().parseFromString(text, "text/html")
        const art = doc.querySelector("article.popover-hint") ?? doc.querySelector("article")
        if (!art) return ""
        const base = new URL(url, window.location.origin)
        art.querySelectorAll("[src],[href]").forEach((n) => {
          for (const at of ["src", "href"]) {
            const v = n.getAttribute(at)
            if (v && !v.startsWith("#") && !/^[a-z][a-z0-9+.-]*:/i.test(v)) n.setAttribute(at, new URL(v, base).href)
          }
        })
        return art.innerHTML
      })
      .catch(() => "")
    htmlCache.set(slug, p)
  }
  return p
}

setHtmlSource(getNoteHtml)

// ---------------------------------------------------------------- modes

let os: DKOSHandle | null = null
let tty: { destroy: () => void } | null = null
let cv: { destroy: () => void } | null = null
let grub: { destroy: () => void } | null = null

function closeOverlays(keep?: "os" | "tty" | "cv") {
  if (keep !== "os") {
    os?.destroy()
    os = null
  }
  if (keep !== "tty") {
    tty?.destroy()
    tty = null
  }
  if (keep !== "cv") {
    cv?.destroy()
    cv = null
  }
  grub?.destroy()
  grub = null
}

function openNotePage(slug: string) {
  if (slug === "index") enter("classic")
  else go(slugToUrl(slug))
}

function enter(m: Mode, how: "boot" | "quiet" = "quiet", app?: string, fromNav = false) {
  storeMode(m)
  if (currentSlug() !== "index") {
    go(slugToUrl("index"))
    return
  }
  closeTerm()
  if (m === "desktop") {
    closeOverlays("os")
    if (os && app) os.openApp(app)
    if (!os)
      os = mountDKOS({
        getNoteHtml,
        reduceMotion,
        boot: how === "boot" ? "short" : "none",
        initialApp: app,
        openClassic: (slug?: string) => {
          storeMode("classic")
          closeOverlays()
          if (slug && slug !== currentSlug()) go(slugToUrl(slug))
          else decoratePage()
        },
        openCv: () => enter("cv"),
        openConsole: () => enter("console", "boot"),
        reboot: () => reboot(),
      })
  } else if (m === "console") {
    closeOverlays("tty")
    if (!tty)
      tty = mountTTY({
        boot: how === "boot" ? "full" : "none",
        reduceMotion,
        onStartx: (a?: string) => enter("desktop", "quiet", a),
        onCv: () => enter("cv"),
        onClassic: () => enter("classic"),
        onReboot: () => reboot(),
        openNote: (slug) => openNotePage(slug),
      })
  } else if (m === "cv") {
    closeOverlays("cv")
    if (!cv)
      cv = mountCvOverlay({
        getNoteHtml,
        onDesktop: () => enter("desktop"),
        onConsole: () => enter("console", "boot"),
        onClassic: () => enter("classic"),
        openNote: (slug) => openNotePage(slug),
      })
  } else {
    closeOverlays()
    if (!fromNav) decoratePage()
  }
}

function showGrub() {
  if (grub) return
  closeOverlays()
  closeTerm()
  grub = showBootMenu({
    entries: [
      {
        id: "desktop",
        title: "DK-OS · graphical desktop",
        hint: "recommended",
        desc: "Windows, a dock and apps: the ICDC replay, a hands-on hardening lab, a terminal and all my notes.",
      },
      {
        id: "console",
        title: "cv-server · text console",
        hint: "tty1",
        desc: "The server way in: log in to a full-screen shell and read my notes with ls, cat and grep.",
      },
      {
        id: "cv",
        title: "Quick CV · one page",
        hint: "fastest, printable",
        desc: "Just the facts on one page, assembled from my notes. Prints to a clean PDF.",
      },
      {
        id: "classic",
        title: "Classic site · notes as web pages",
        hint: "search, graph",
        desc: "My notes as normal web pages, with search, backlinks and a graph.",
      },
    ],
    timeout: 7,
    reduceMotion,
    onPick: (id) => {
      grub?.destroy()
      grub = null
      enter(id as Mode, "boot")
    },
  })
}

function reboot() {
  storeMode(null)
  closeOverlays()
  if (currentSlug() !== "index") go(slugToUrl("index"))
  else showGrub()
}

// ---------------------------------------------------------------- cursor light

function mountSpot() {
  if (document.getElementById("dk-spot") || reduceMotion) return
  const s = el("div")
  s.id = "dk-spot"
  root.appendChild(s)
  let raf = 0
  let x = 0
  let y = 0
  window.addEventListener(
    "pointermove",
    (ev) => {
      x = ev.clientX
      y = ev.clientY
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        root.style.setProperty("--mx", x + "px")
        root.style.setProperty("--my", y + "px")
      })
    },
    { passive: true },
  )
}

// ---------------------------------------------------------------- reading progress

function mountReadBar() {
  if (document.getElementById("dk-read")) return
  const bar = el("div")
  bar.id = "dk-read"
  bar.setAttribute("aria-hidden", "true")
  root.appendChild(bar)
  let raf = 0
  const update = () => {
    raf = 0
    const max = root.scrollHeight - window.innerHeight
    root.style.setProperty("--read", String(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0))
  }
  window.addEventListener(
    "scroll",
    () => {
      if (!raf) raf = requestAnimationFrame(update)
    },
    { passive: true },
  )
  document.addEventListener("nav", () => setTimeout(update, 60))
  update()
}

// ---------------------------------------------------------------- status bar

function mountStatus() {
  if (document.getElementById("dk-status")) return
  const bar = el("div")
  bar.id = "dk-status"
  bar.innerHTML =
    `<span class="dk-s-host">[${HOST}]</span>` +
    `<button class="dk-s-os" type="button" title="Back to the DK-OS desktop">◆ DK-OS</button>` +
    `<button class="dk-s-cv" type="button" title="The one-page CV">▤ CV</button>` +
    `<span class="dk-s-path"></span>` +
    `<span class="dk-s-seg">notes<b class="dk-s-notes">·</b></span>` +
    `<span class="dk-s-seg">up<b class="dk-s-up">0m</b></span>` +
    `<span class="dk-s-seg dk-s-clock"></span>` +
    `<button class="dk-s-term" type="button" aria-label="Open terminal"><span>terminal</span><kbd>\`</kbd></button>`
  root.appendChild(bar)
  bar.querySelector(".dk-s-term")!.addEventListener("click", () => toggleTerm())
  bar.querySelector(".dk-s-os")!.addEventListener("click", () => enter("desktop"))
  bar.querySelector(".dk-s-cv")!.addEventListener("click", () => enter("cv"))
  const tick = () => {
    const c = bar.querySelector(".dk-s-clock")
    if (c) c.textContent = new Date().toTimeString().slice(0, 5)
    const up = bar.querySelector(".dk-s-up")
    if (up) up.textContent = uptimeText(true)
  }
  tick()
  window.setInterval(tick, 20000)
}

function updateStatus() {
  const p = document.querySelector("#dk-status .dk-s-path")
  if (p) {
    const slug = currentSlug()
    p.innerHTML = `${USER}@${HOST}:<b>~/${esc(slug === "index" ? "" : slug)}</b>`
  }
  const n = document.querySelector("#dk-status .dk-s-notes")
  if (n && noteCount()) n.textContent = String(noteCount())
}

// ---------------------------------------------------------------- classic page chrome

function decorateWindow() {
  const center = document.querySelector(".page > #quartz-body .center")
  if (!center || center.querySelector(":scope > .dk-titlebar")) return
  const slug = currentSlug()
  const bar = el("div", "dk-titlebar")
  bar.setAttribute("aria-hidden", "true")
  bar.innerHTML =
    `<span class="dk-dots"><i></i><i></i><i></i></span>` +
    `<span class="dk-path"><span class="dk-host">${USER}@${HOST}</span>:<span class="dk-dir">~/${esc(
      slug === "index" ? "" : slug,
    )}</span> · bash</span>` +
    `<span class="dk-live">online</span>`
  center.insertBefore(bar, center.firstChild)
}

const GLYPHS = "!<>-_\\/[]{}=+*^?#01ABCDEFXYZ"

function scrambleTitle() {
  const h = document.querySelector("h1.article-title") as HTMLElement | null
  if (!h || reduceMotion || h.dataset.dkScrambled) return
  const final = h.textContent ?? ""
  if (final.length === 0 || final.length > 80) return
  h.dataset.dkScrambled = "1"
  const frames = 14
  let f = 0
  const step = () => {
    f++
    const reveal = Math.floor((f / frames) * final.length)
    let out = ""
    for (let i = 0; i < final.length; i++) {
      const ch = final[i]
      out += i < reveal || ch === " " ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
    }
    h.textContent = out
    if (f < frames) requestAnimationFrame(() => setTimeout(step, 16))
    else h.textContent = final
  }
  step()
}

function riseContent() {
  if (reduceMotion) return
  const article = document.querySelector(".center > article")
  if (!article) return
  const kids = Array.from(
    article.querySelectorAll(":scope > :not(.markdown-rendered), :scope > .markdown-rendered > *"),
  ).slice(0, 28) as HTMLElement[]
  kids.forEach((k, i) => {
    k.classList.remove("dk-rise")
    k.style.animationDelay = Math.min(i * 40, 700) + "ms"
    void k.offsetWidth
    k.classList.add("dk-rise")
  })
}

function buildHero() {
  if (currentSlug() !== "index") return
  const article = document.querySelector(".center > article")
  if (!article || article.querySelector("#dk-hero")) return
  const hero = el("section")
  hero.id = "dk-hero"
  const rows = fetchRows()
    .map(
      ([k, v]) =>
        `<div class="dk-row"><span class="dk-k">${esc(k)}</span><span class="dk-v">${
          k === "Notes" ? `<span class="dk-notes-count">${noteCount() || "·"}</span> markdown files` : esc(v)
        }</span></div>`,
    )
    .join("")
  const swatches = ["#06080c", "#ff5f57", "#2ef2a0", "#febc2e", "#4cc9ff", "#ff5fd2", "#9fb0c6", "#eef4fb"]
    .map((c) => `<i style="background:${c}"></i>`)
    .join("")
  hero.innerHTML =
    `<div class="dk-cmd"><span class="dk-u">${USER}@${HOST}</span>:<span class="dk-d">~</span>$ <span class="dk-typed"></span><span class="dk-caret"></span></div>` +
    `<div class="dk-fetch">` +
    `<pre class="dk-art" aria-hidden="true">${ART}</pre>` +
    `<div class="dk-info">` +
    `<div class="dk-who"><b>donat</b>@${HOST}</div>` +
    `<div class="dk-sep">${"─".repeat(40)}</div>` +
    rows +
    `<div class="dk-swatches" aria-hidden="true">${swatches}</div>` +
    `<div class="dk-actions">` +
    `<button class="dk-chip dk-primary" type="button" data-dk-os>◆ open DK-OS desktop</button>` +
    `<button class="dk-chip" type="button" data-dk-cv>▤ quick CV</button>` +
    `<button class="dk-chip" type="button" data-dk-run="experience">cat experience</button>` +
    `<button class="dk-chip" type="button" data-dk-run="skills">cat skills</button>` +
    `<button class="dk-chip" type="button" data-dk-run="tree">tree</button>` +
    `<button class="dk-chip" type="button" data-dk-run="contact">contact</button>` +
    `</div></div></div>`
  article.insertBefore(hero, article.firstChild)
  hero.querySelector("[data-dk-os]")!.addEventListener("click", () => enter("desktop", "boot"))
  hero.querySelector("[data-dk-cv]")!.addEventListener("click", () => enter("cv"))
  hero.querySelectorAll("[data-dk-run]").forEach((b) =>
    b.addEventListener("click", () => {
      openTerm()
      shell?.run((b as HTMLElement).dataset.dkRun ?? "help", true)
    }),
  )
  const typed = hero.querySelector(".dk-typed") as HTMLElement
  const fetchBox = hero.querySelector(".dk-fetch") as HTMLElement
  const cmd = "neofetch"
  if (reduceMotion) {
    typed.textContent = cmd
    fetchBox.classList.add("dk-on")
    return
  }
  let i = 0
  const type = () => {
    i++
    typed.textContent = cmd.slice(0, i)
    if (i < cmd.length) setTimeout(type, 55 + Math.random() * 60)
    else setTimeout(() => fetchBox.classList.add("dk-on"), 180)
  }
  setTimeout(type, 350)
}

// ---------------------------------------------------------------- slide-up shell

let term: HTMLElement | null = null
let shell: Shell | null = null
let greeted = false

function mountTerm() {
  if (document.getElementById("dk-term")) return
  term = el("div")
  term.id = "dk-term"
  term.setAttribute("role", "dialog")
  term.setAttribute("aria-label", "Interactive terminal")
  term.innerHTML =
    `<div class="dk-t-bar"><span class="dk-dots"><i></i><i></i><i></i></span>` +
    `<span class="dk-t-title"><b>${USER}@${HOST}</b> · bash · interactive CV shell</span>` +
    `<button type="button" data-dk-act="clear">clear</button>` +
    `<button type="button" data-dk-act="close" aria-label="Close terminal">esc ✕</button></div>` +
    `<div class="dk-t-chips">` +
    ["help", "whoami", "neofetch", "ls", "tree", "experience", "skills", "projects", "timeline", "contact"]
      .map((c) => `<button type="button" data-dk-cmd="${c}">${c}</button>`)
      .join("") +
    `</div>` +
    `<div class="dk-t-out" aria-live="polite"></div>` +
    `<label class="dk-t-in"><span class="dk-t-prompt"></span><input type="text" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Command" /></label>`
  root.appendChild(term)
  const out = term.querySelector(".dk-t-out") as HTMLElement
  const input = term.querySelector("input") as HTMLInputElement
  const prompt = term.querySelector(".dk-t-prompt") as HTMLElement
  shell = createShell(out, input, prompt, {
    openEntry: (e) => {
      go(slugToUrl(e.slug))
      if (window.matchMedia("(max-width: 800px)").matches) closeTerm()
    },
    close: () => closeTerm(),
    extra: {
      dkos: { desc: "open the DK-OS desktop", run: () => enter("desktop") },
      startx: { desc: "", hidden: true, run: () => enter("desktop") },
      cv: { desc: "open the one-page CV", run: () => enter("cv") },
      tty: { desc: "full-screen text console", run: () => enter("console", "boot") },
      theme: {
        desc: "switch dark / light",
        run: (_a, sh) => {
          const btn = document.querySelector(".darkmode") as HTMLElement | null
          if (btn) btn.click()
          else {
            const next = root.getAttribute("saved-theme") === "dark" ? "light" : "dark"
            root.setAttribute("saved-theme", next)
            try {
              localStorage.setItem("theme", next)
            } catch {}
          }
          setTimeout(() => sh.print(`theme: <span class="dk-c-mint">${esc(root.getAttribute("saved-theme") ?? "")}</span>`), 30)
        },
      },
    },
  })
  term.querySelector('[data-dk-act="close"]')!.addEventListener("click", () => closeTerm())
  term.querySelector('[data-dk-act="clear"]')!.addEventListener("click", () => {
    shell?.clear()
    shell?.focus()
  })
  term.querySelectorAll("[data-dk-cmd]").forEach((b) =>
    b.addEventListener("click", () => shell?.run((b as HTMLElement).dataset.dkCmd ?? "", true)),
  )
  input.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      ev.preventDefault()
      closeTerm()
    }
  })

  const launch = el("button", "", "&gt;_")
  launch.id = "dk-launch"
  launch.setAttribute("type", "button")
  launch.setAttribute("aria-label", "Open interactive terminal")
  launch.title = "Open the shell ( ` )"
  launch.addEventListener("click", () => openTerm())
  root.appendChild(launch)
}

function openTerm() {
  mountTerm()
  if (!term) return
  term.classList.add("dk-open")
  root.classList.add("dk-term-open")
  loadIndex().then(() => {
    if (!greeted) {
      greeted = true
      shell?.setCwdForSlug(currentSlug())
      shell?.greet()
    }
  })
  setTimeout(() => shell?.focus(), 60)
}

function closeTerm() {
  term?.classList.remove("dk-open")
  root.classList.remove("dk-term-open")
}

function toggleTerm() {
  if (term && term.classList.contains("dk-open")) closeTerm()
  else openTerm()
}

function isTypingTarget(t: EventTarget | null): boolean {
  if (!t || !(t instanceof HTMLElement)) return false
  if (term && term.contains(t)) return false
  const tag = t.tagName
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t.isContentEditable
}

window.addEventListener("keydown", (ev) => {
  if (os || tty || cv || grub) return
  if (ev.key === "`" && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !isTypingTarget(ev.target)) {
    ev.preventDefault()
    toggleTerm()
  } else if (ev.key === "Escape" && term?.classList.contains("dk-open")) {
    closeTerm()
  }
})

// ---------------------------------------------------------------- lifecycle

function decoratePage() {
  decorateWindow()
  buildHero()
  scrambleTitle()
  riseContent()
  updateStatus()
}

mountSpot()
mountReadBar()
mountStatus()
mountTerm()
loadIndex()
onIndex(() => {
  updateStatus()
  document.querySelectorAll(".dk-notes-count").forEach((n) => (n.textContent = String(noteCount())))
})

document.addEventListener("nav", () => {
  applyFxAttr()
  if (currentSlug() === "index") {
    const target = hashTarget()
    if (target) {
      storeMode(target.mode)
      clearHash()
    }
    const m = storedMode()
    if (m) enter(m, "quiet", target?.app, true)
    else if (isStandalone()) enter("desktop", "boot", undefined, true)
    else showGrub()
  } else closeOverlays()
  decoratePage()
  if (shell && term && !term.classList.contains("dk-open") && greeted) shell.setCwdForSlug(currentSlug())
})

window.addEventListener("hashchange", () => {
  if (currentSlug() !== "index") return
  const target = hashTarget()
  if (!target) return
  clearHash()
  enter(target.mode, "quiet", target.app)
})
