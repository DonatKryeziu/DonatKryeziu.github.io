// DK-OS: a desktop in the browser for the home page. Window manager, dock, boot and
// login, search, and apps that read the real notes through the content index.

import {
  ART,
  GITHUB,
  HOST,
  LINKEDIN,
  OWNER_NAME,
  USER,
  Dir,
  Entry,
  createShell,
  dirPath,
  el,
  entryBySlug,
  entryPath,
  esc,
  fetchRows,
  findEntry,
  fs,
  loadIndex,
  noteCount,
  onIndex,
  searchEntries,
} from "./cvshell"
import { DKOS_CSS } from "./dkos-css"
import { mountWallpaper, WallKind } from "./dkos-wall"
import { mountSOC, SocHandle } from "./dkos-soc"
import { mountLab } from "./dkos-lab"
import { mountArch } from "./dkos-arch"
import { mountOnCall } from "./dkos-oncall"
import { mountPatch } from "./dkos-patch"
import { mountStory } from "./dkos-story"
import { mountFxLayer } from "./dkos-fxlayer"
import { mountBuddy } from "./dkos-buddy"
import { mountZeroG } from "./dkos-zerog"
import { mountMonitor } from "./dkos-monitor"
import { ACHS, Ach, achReset, achUnlock, achUnlocked } from "./dkos-achieve"
import { canPromptInstall, installHelp, isStandalone, onInstallChange, promptInstall } from "./dkos-app"
import { printCv, renderCv } from "./dkos-cv"
import { ACCENTS, accent, fxChosenByUser, fxMode, isLite, onFx, play, probeFps, saveAccent, setFx, setSfx, sfxEnabled, themed } from "./dkos-fx"

export interface DKOSOptions {
  getNoteHtml: (slug: string) => Promise<string>
  openClassic: (slug?: string) => void
  openCv: () => void
  openConsole: () => void
  reboot: () => void
  reduceMotion: boolean
  boot: "short" | "none"
  initialApp?: string
}

export interface DKOSHandle {
  destroy: () => void
  openApp: (app: string) => void
}

// ---------------------------------------------------------------- icons

const I: Record<string, string> = {
  terminal: '<path d="M5 7l5 5-5 5"/><path d="M12.5 17H19"/>',
  files: '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/>',
  soc: '<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="M8 12.5h2l1.2-2.5 1.8 5 1.3-2.5H16"/>',
  skills: '<path d="M4 19.5h16"/><path d="M7 16v-3.5"/><path d="M11 16V8.5"/><path d="M15 16v-5.5"/><path d="M19 16V5.5"/>',
  about: '<circle cx="12" cy="9" r="3.5"/><path d="M5 20c1.2-3.5 4-5 7-5s5.8 1.5 7 5"/>',
  contact: '<circle cx="12" cy="12" r="3.4"/><path d="M15.4 12v1.3a2.3 2.3 0 0 0 4.6 0V12a8 8 0 1 0-3.2 6.4"/>',
  experience: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4"/><path d="M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4"/><path d="M8.5 20h7"/>',
  projects: '<rect x="4" y="4" width="7" height="7" rx="1.6"/><rect x="13" y="4" width="7" height="7" rx="1.6"/><rect x="4" y="13" width="7" height="7" rx="1.6"/><path d="M16.5 13.5v6M13.5 16.5h6"/>',
  timeline: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  certificates: '<rect x="3.5" y="4.5" width="17" height="12" rx="1.6"/><path d="M7 8.5h10M7 11.5h6"/><circle cx="16" cy="16.5" r="2.6"/><path d="M14.6 18.6l-.8 3 2.2-1 2.2 1-.8-3"/>',
  classic: '<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M14 3.5V8h4"/><path d="M10 12h5M10 15.5h5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  note: '<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M14 3.5V8h4"/>',
  cv: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><circle cx="12" cy="9" r="2.3"/><path d="M8.3 14.6c.8-1.3 2.1-2 3.7-2s2.9.7 3.7 2"/><path d="M8.5 17.6h7"/>',
  lab: '<path d="M9.5 3.5h5"/><path d="M10.5 3.5v5.3L5.7 17.3a2 2 0 0 0 1.8 3.2h9a2 2 0 0 0 1.8-3.2l-4.8-8.5V3.5"/><path d="M7.9 14h8.2"/>',
  arch: '<rect x="3.5" y="4" width="6" height="5" rx="1.2"/><rect x="14.5" y="4" width="6" height="5" rx="1.2"/><rect x="9" y="15" width="6" height="5" rx="1.2"/><path d="M6.5 9v2.5h11V9"/><path d="M12 11.5V15"/>',
  keys: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M9 10h.01M12 10h.01M15 10h.01M18 10h.01M7.5 14h9"/>',
  sound: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9.5a3.5 3.5 0 0 1 0 5"/><path d="M18 7a7 7 0 0 1 0 10"/>',
  mute: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  oncall: '<path d="M7 18v-5a5 5 0 0 1 10 0v5"/><path d="M4.5 18h15v2.5h-15z"/><path d="M12 2.8v2.4M4.3 6.1l1.6 1.6M19.7 6.1l-1.6 1.6"/><path d="M10 13.5a2 2 0 0 1 2-2"/>',
  install: '<path d="M12 4v10.5"/><path d="M7.5 10L12 14.5 16.5 10"/><path d="M5 19.5h14"/>',
  patch: '<circle cx="6" cy="6" r="2.3"/><circle cx="18" cy="6" r="2.3"/><circle cx="12" cy="18" r="2.3"/><path d="M8.3 6h7.4M7.1 8l3.8 7.9M16.9 8l-3.8 7.9"/>',
  story: '<rect x="4.5" y="7.5" width="15" height="11" rx="3.4"/><path d="M12 7.5V4.6"/><circle cx="12" cy="3.4" r="1.1"/><path d="M9.3 12.4v1.2M14.7 12.4v1.2"/><path d="M2.5 12v3M21.5 12v3"/>',
  sliders: '<path d="M4 7h8.5M17.5 7H20M4 12h2.5M11.5 12H20M4 17h10.5M19.5 17h.5"/><circle cx="15" cy="7" r="2.4"/><circle cx="9" cy="12" r="2.4"/><circle cx="17" cy="17" r="2.4"/>',
  star: '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.2-4.1 5.8-.8z"/>',
  ach: '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.2-4.1 5.8-.8z"/>',
  orbit: '<circle cx="12" cy="12" r="2.8"/><ellipse cx="12" cy="12" rx="9.5" ry="4.2" transform="rotate(-28 12 12)"/>',
  monitor: '<path d="M3 12.5h3.6L9 6.5l4 11.5 2.6-5.5H21"/>',
}

function svg(name: string): string {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[name] ?? I.note}</svg>`
}

const TILE: Record<string, [string, string, string]> = {
  terminal: ["#1d2736", "#05080d", "#2ef2a0"],
  files: ["#5ad1ff", "#2463d8", "#ffffff"],
  soc: ["#ff6f63", "#b3164f", "#ffffff"],
  skills: ["#ffc35c", "#e0561a", "#ffffff"],
  about: ["#5ff7b8", "#0a9b7c", "#03231a"],
  contact: ["#a98cff", "#5534d1", "#ffffff"],
  experience: ["#ff73da", "#7b2fe6", "#ffffff"],
  projects: ["#4fe8c6", "#1269a6", "#ffffff"],
  timeline: ["#86d8ff", "#5b5be8", "#ffffff"],
  certificates: ["#ffd86b", "#c8860a", "#2a1a00"],
  classic: ["#4a5568", "#1d2430", "#e2e8f0"],
  note: ["#e8eef6", "#9aa9bd", "#1b2330"],
  cv: ["#ffffff", "#c7d2e0", "#0b1220"],
  lab: ["#d8ff6a", "#2f9a3a", "#082008"],
  arch: ["#24364f", "#0a1322", "#4cc9ff"],
  keys: ["#e8eef6", "#9aa9bd", "#1b2330"],
  oncall: ["#ff9a5c", "#d61f3a", "#ffffff"],
  install: ["#2ef2a0", "#1b8f9e", "#03231a"],
  patch: ["#3a3f8f", "#141640", "#2ef2a0"],
  story: ["#fff1a8", "#f59e0b", "#3a2300"],
  ach: ["#ffe9a8", "#e8a013", "#3a2300"],
  monitor: ["#1d2736", "#05080d", "#4cc9ff"],
}

function tile(app: string, size = ""): string {
  const [g1, g2, fg] = TILE[app] ?? TILE.note
  return `<span class="os-tile ${size}" style="--g1:${g1};--g2:${g2};--fg:${fg}">${svg(app)}</span>`
}

const FOLDER_BIG =
  '<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="dkf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd8ff"/><stop offset="1" stop-color="#2f74e0"/></linearGradient></defs><path d="M5 12a3 3 0 0 1 3-3h10l4 4h18a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill="url(#dkf)"/><path d="M5 18h38" stroke="rgba(255,255,255,0.35)" stroke-width="1.5"/></svg>'
const DOC_BIG =
  '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 5h17l9 9v28a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" fill="#e9eef5"/><path d="M29 5v9h9" fill="#c5d0de"/><path d="M15 22h17M15 27h17M15 32h11" stroke="#9aa9bd" stroke-width="2" stroke-linecap="round"/><rect x="14" y="35.5" width="12" height="5" rx="1.5" fill="#2ef2a0"/><text x="20" y="39.6" font-size="4.2" font-family="monospace" font-weight="700" text-anchor="middle" fill="#03231a">MD</text></svg>'

// ---------------------------------------------------------------- mount

export function mountDKOS(opts: DKOSOptions): DKOSHandle {
  if (!document.getElementById("dkos-style")) {
    const st = document.createElement("style")
    st.id = "dkos-style"
    st.setAttribute("data-persist", "")
    st.textContent = themed(DKOS_CSS)
    document.head.appendChild(st)
  }
  const root = el("div")
  root.id = "dkos"
  root.style.setProperty("--acc", accent().rgb)
  root.setAttribute("role", "region")
  root.setAttribute("aria-roledescription", "desktop")
  root.setAttribute("aria-label", "DK-OS, an interactive desktop version of Donat Kryeziu's CV")
  root.innerHTML = `
    <a class="os-skip" href="#" data-skip>Skip the desktop and open the one-page CV</a>
    <canvas class="os-wall" aria-hidden="true"></canvas>
    <div class="os-noise" aria-hidden="true"></div>
    <div class="os-menubar">
      <button class="os-mb-btn os-logo" data-mb="logo" type="button" aria-haspopup="menu"><i></i>DK-OS</button>
      <span class="os-mb-btn os-appname" data-mb-app>Desktop</span>
      <button class="os-mb-btn os-mb-hide" data-mb="notes" type="button" aria-haspopup="menu">Notes</button>
      <button class="os-mb-btn os-mb-hide" data-mb="go" type="button" aria-haspopup="menu">Go</button>
      <button class="os-mb-btn os-mb-hide" data-mb="window" type="button" aria-haspopup="menu">Window</button>
      <span class="os-mb-spacer"></span>
      <span class="os-mb-stat os-mb-hide"><span class="dot"></span>fail2ban <b data-mb-ban>0</b> banned</span>
      <span class="os-mb-stat os-mb-hide">notes <b data-mb-notes>·</b></span>
      <button class="os-mb-btn os-mb-hide os-achbtn" data-mb="ach" type="button" aria-label="Achievements">${svg("star")}<b data-mb-ach></b></button>
      <button class="os-mb-btn os-mb-hide" data-mb="sound" type="button" aria-label="Sound effects" aria-pressed="false"></button>
      <button class="os-mb-btn" data-mb="cc" type="button" aria-label="Control center" aria-haspopup="dialog" aria-expanded="false">${svg("sliders")}</button>
      <button class="os-mb-btn" data-mb="search" type="button" aria-label="Search (Ctrl K)">${svg("search")}</button>
      <button class="os-mb-btn os-cvbtn" data-mb="cv" type="button">${svg("cv")}<span>CV</span></button>
      <button class="os-mb-btn os-classic" data-mb="classic" type="button">classic site</button>
      <span class="os-mb-btn os-clock" data-mb-clock></span>
    </div>
    <div class="os-desk" role="list" aria-label="Desktop apps"></div>
    <div class="os-widget" role="group" aria-label="Start here">
      <div class="wg-id"><div class="wg-ava" aria-hidden="true">DK</div><div class="wg-who"><b>${OWNER_NAME}</b><span>CIT student · RIT Kosovo · cloud + cybersecurity</span></div></div>
      <div class="wg-h">start here</div>
      <div class="wg-list">
        <button class="wg-btn" type="button" data-app="cv">${tile("cv", "md")}<span><b>Quick CV</b><small>one page, printable</small></span></button>
        <button class="wg-btn" type="button" data-app="story">${tile("story", "md")}<span><b>DK-01 Story</b><small>my path as a short animated film</small></span></button>
        <button class="wg-btn wg-desk" type="button" data-app="oncall">${tile("oncall", "md")}<span><b>On-Call</b><small>fix a broken server, live</small></span></button>
        <button class="wg-btn" type="button" data-app="lab">${tile("lab", "md")}<span><b>Hardening Lab</b><small>defend the server yourself</small></span></button>
        <button class="wg-btn wg-desk" type="button" data-app="soc">${tile("soc", "md")}<span><b>ICDC replay</b><small>how I defended it</small></span></button>
      </div>
      <button class="wg-install" type="button" data-install hidden>${svg("install")}<span>Install DK-OS as an app</span></button>
      <div class="wg-keys"><kbd>Ctrl K</kbd> search <kbd>\`</kbd> terminal <kbd>o</kbd> overview <kbd>?</kbd> keys</div>
    </div>
    <div class="os-windows"><div class="os-snap" aria-hidden="true"></div></div>
    <div class="os-dock-wrap"><div class="os-dock" role="toolbar" aria-label="Dock"></div></div>
    <div class="os-toasts" aria-live="polite"></div>`
  document.documentElement.appendChild(root)
  document.documentElement.classList.add("dkos-on")

  const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector(s) as T
  const desk = $(".os-desk")
  const winLayer = $(".os-windows")
  const snapEl = $(".os-snap")
  const widget = $(".os-widget")
  const dock = $(".os-dock")
  const toasts = $(".os-toasts")
  const appNameEl = $("[data-mb-app]")
  const isPhone = () => window.innerWidth < 760
  const cleanups: (() => void)[] = []
  let destroyed = false
  let pendingOrigin: DOMRect | null = null
  let keyboardNav = false
  const layoutPhone = () => {
    if (isPhone()) desk.style.top = widget.offsetTop + widget.offsetHeight + 14 + "px"
    else desk.style.top = ""
  }
  root.querySelector("[data-skip]")!.addEventListener("click", (e) => {
    e.preventDefault()
    opts.openCv()
  })
  const installBtn = root.querySelector("[data-install]") as HTMLElement
  const renderInstall = () => {
    installBtn.hidden = isStandalone()
    installBtn.classList.toggle("ready", canPromptInstall())
  }
  const install = async () => {
    const r = await promptInstall()
    if (r === "unavailable") toast("install", "Install DK-OS", esc(installHelp()), undefined, 9000)
    else if (r === "accepted") toast("install", "DK-OS installed", "Open it from your desktop or Start menu like any other app.")
  }
  installBtn.addEventListener("click", () => void install())
  renderInstall()
  cleanups.push(onInstallChange(renderInstall))
  const listen = (t: EventTarget, ev: string, fn: any, o?: any) => {
    t.addEventListener(ev, fn, o)
    cleanups.push(() => t.removeEventListener(ev, fn, o))
  }
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms)
    cleanups.push(() => clearTimeout(id))
  }
  listen(window, "keydown", () => (keyboardNav = true), true)
  listen(window, "pointerdown", () => (keyboardNav = false), true)
  root.classList.toggle("is-phone", isPhone())

  const wall = mountWallpaper($("canvas.os-wall") as HTMLCanvasElement, {
    reduceMotion: opts.reduceMotion,
    phone: isPhone,
    lite: isLite(),
  })
  cleanups.push(() => wall.destroy())
  cleanups.push(onFx(() => wall.setLite(isLite())))

  // effects layer (ripples, puffs, confetti) and the zero-gravity toy
  const fx = mountFxLayer(root, opts.reduceMotion)
  fx.setAccent(accent().rgb)
  cleanups.push(() => fx.destroy())
  const zerog = mountZeroG(root, () => [...desk.querySelectorAll<HTMLElement>(".os-icon")], opts.reduceMotion)
  cleanups.push(() => zerog.destroy())
  listen(
    root,
    "pointerdown",
    (ev: PointerEvent) => {
      if (ev.button !== 0) return
      if ((ev.target as HTMLElement).closest(".os-win-body, .os-menu, .os-cc, .os-spot, .os-buddy-say, .os-login, .os-boot, input, textarea")) return
      fx.ripple(ev.clientX, ev.clientY)
    },
    true,
  )

  const soundBtn = $('[data-mb="sound"]')
  const renderSound = () => {
    soundBtn.innerHTML = svg(sfxEnabled() ? "sound" : "mute")
    soundBtn.setAttribute("aria-pressed", String(sfxEnabled()))
    soundBtn.title = sfxEnabled() ? "Sound on" : "Sound off"
  }
  renderSound()

  // ------------------------------------------------------------ clock + stats
  const clockEl = $("[data-mb-clock]")
  const tick = () => {
    const d = new Date()
    const day = d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })
    clockEl.textContent = isPhone() ? d.toTimeString().slice(0, 5) : `${day}  ${d.toTimeString().slice(0, 5)}`
  }
  tick()
  const clockId = window.setInterval(tick, 15000)
  cleanups.push(() => clearInterval(clockId))
  let banCount = 0
  let banToasts = 0
  onIndex(() => {
    const n = $("[data-mb-notes]")
    if (n) n.textContent = String(noteCount())
  })

  // ------------------------------------------------------------ window manager
  interface Win {
    id: string
    app: string
    el: HTMLElement
    body: HTMLElement
    titleEl: HTMLElement
    min: boolean
    max: boolean
    snapped: "" | "left" | "right"
    prev: Rect | null
    opener: HTMLElement | null
    destroy?: () => void
    onVisibility?: (visible: boolean) => void
  }
  interface Rect {
    x: number
    y: number
    w: number
    h: number
  }
  const rectOf = (e: HTMLElement): Rect => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight })
  const setRect = (e: HTMLElement, r: Rect) =>
    Object.assign(e.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" })
  const animate = (els: HTMLElement[]) => {
    els.forEach((e) => e.classList.add("is-anim"))
    setTimeout(() => els.forEach((e) => e.classList.remove("is-anim")), 340)
  }
  const snapRect = (kind: "left" | "right" | "max"): Rect => {
    const L = layerSize()
    const bottom = 88
    const g = 8
    if (kind === "max") return { x: 0, y: 0, w: L.w, h: L.h - bottom }
    const half = Math.floor((L.w - g * 3) / 2)
    return { x: kind === "left" ? g : g * 2 + half, y: g, w: half, h: L.h - bottom - g }
  }
  const showSnap = (kind: "" | "left" | "right" | "max") => {
    if (!kind) {
      snapEl.classList.remove("on")
      return
    }
    setRect(snapEl, snapRect(kind))
    snapEl.classList.add("on")
  }
  const wins = new Map<string, Win>()
  let zTop = 10
  let active: Win | null = null
  let cascade = 0

  const layerSize = () => ({ w: winLayer.clientWidth, h: winLayer.clientHeight })
  const deskRight = () => {
    const icons = [...desk.querySelectorAll<HTMLElement>(".os-icon")]
    return icons.reduce((m, i) => Math.max(m, i.offsetLeft + i.offsetWidth), 0) + desk.offsetLeft
  }

  const setActive = (w: Win | null) => {
    wins.forEach((x) => x.el.classList.toggle("is-active", x === w))
    active = w
    appNameEl.textContent = w ? APPS[w.app]?.name ?? (w.app === "note" ? "Reader" : "DK-OS") : "Desktop"
    refreshDock()
  }

  const focusWin = (w: Win) => {
    w.el.style.zIndex = String(++zTop)
    setActive(w)
  }

  const fitPhone = (w: Win) => {
    const L = layerSize()
    Object.assign(w.el.style, { left: "0px", top: "8px", width: L.w + "px", height: L.h - 96 + "px" })
  }

  const openWin = (o: {
    id: string
    app: string
    title: string
    w: number
    h: number
    x?: number
    y?: number
    extra?: string
    render: (body: HTMLElement, win: Win) => void
  }): Win => {
    const ex = wins.get(o.id)
    if (ex) {
      if (ex.min) restoreWin(ex)
      focusWin(ex)
      return ex
    }
    const L = layerSize()
    const wEl = el("section", "os-win")
    wEl.setAttribute("role", "dialog")
    wEl.setAttribute("aria-label", o.title)
    wEl.tabIndex = -1
    wEl.innerHTML = `
      <div class="os-win-bar">
        <div class="os-lights">
          <button class="l-close" type="button" aria-label="Close">×</button>
          <button class="l-min" type="button" aria-label="Minimize">–</button>
          <button class="l-max" type="button" aria-label="Maximize">+</button>
        </div>
        <div class="os-win-title">${tile(o.app, "sm")}<span class="wt">${esc(o.title)}</span></div>
        <div class="os-win-extra">${o.extra ?? ""}</div>
      </div>
      <div class="os-win-body"></div>
      <div class="os-rs" aria-hidden="true"></div>`
    const w: Win = {
      id: o.id,
      app: o.app,
      el: wEl,
      body: wEl.querySelector(".os-win-body") as HTMLElement,
      titleEl: wEl.querySelector(".os-win-title .wt") as HTMLElement,
      min: false,
      max: false,
      snapped: "",
      prev: null,
      opener: document.activeElement instanceof HTMLElement && root.contains(document.activeElement) ? document.activeElement : null,
    }
    const ww = Math.min(o.w, L.w - 24)
    const hh = Math.min(o.h, L.h - 110)
    const off = (cascade++ % 6) * 26
    const x = o.x ?? Math.max(12, (L.w - ww) / 2 + off - 60)
    const y = o.y ?? Math.max(10, Math.min(L.h - hh - 100, 30 + off))
    Object.assign(wEl.style, { left: x + "px", top: y + "px", width: ww + "px", height: hh + "px", zIndex: String(++zTop) })
    if (pendingOrigin && !isPhone() && !opts.reduceMotion) {
      const lr = winLayer.getBoundingClientRect()
      const ox = pendingOrigin.left + pendingOrigin.width / 2 - (lr.left + x + ww / 2)
      const oy = pendingOrigin.top + pendingOrigin.height / 2 - (lr.top + y + hh / 2)
      wEl.style.setProperty("--ox", ox + "px")
      wEl.style.setProperty("--oy", oy + "px")
      wEl.classList.add("from-origin")
      const clear = (ev: AnimationEvent) => {
        if (ev.target !== wEl) return
        wEl.classList.remove("from-origin")
        wEl.removeEventListener("animationend", clear)
      }
      wEl.addEventListener("animationend", clear)
    }
    pendingOrigin = null
    winLayer.appendChild(wEl)
    wins.set(o.id, w)
    if (isPhone()) fitPhone(w)
    o.render(w.body, w)
    play("open")
    buddy.react("look")
    appsOpened.add(o.app)
    if (o.app === "cv") award("cv")
    if (appsOpened.size >= 8) award("explorer")

    wEl.addEventListener("pointerdown", () => {
      if (active !== w) focusWin(w)
    }, true)
    wEl.querySelector(".l-close")!.addEventListener("click", (e) => {
      e.stopPropagation()
      closeWin(w)
    })
    wEl.querySelector(".l-min")!.addEventListener("click", (e) => {
      e.stopPropagation()
      minimizeWin(w)
    })
    wEl.querySelector(".l-max")!.addEventListener("click", (e) => {
      e.stopPropagation()
      toggleMax(w)
    })
    const bar = wEl.querySelector(".os-win-bar") as HTMLElement
    bar.addEventListener("dblclick", (e) => {
      if ((e.target as HTMLElement).closest("button")) return
      toggleMax(w)
    })
    bar.addEventListener("pointerdown", (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("button") || isPhone() || overviewOn || e.button !== 0) return
      e.preventDefault()
      const sx = e.clientX
      const sy = e.clientY
      let ox = wEl.offsetLeft
      let oy = wEl.offsetTop
      const startRect = rectOf(wEl)
      const lr = winLayer.getBoundingClientRect()
      let moved = false
      let snap: "" | "left" | "right" | "max" = ""
      // the window swings from the point where it is held, and springs back on release
      const springy = !opts.reduceMotion && !isLite()
      let lastX = sx
      let lastT = performance.now()
      let lean = 0
      bar.setPointerCapture(e.pointerId)
      const move = (ev: PointerEvent) => {
        if (!moved && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 5) return
        if (springy) {
          const now = performance.now()
          const v = ((ev.clientX - lastX) / Math.max(8, now - lastT)) * 1000
          lastX = ev.clientX
          lastT = now
          lean = lean * 0.7 + Math.max(-3.2, Math.min(3.2, v * 0.0022)) * 0.3
          wEl.style.rotate = lean.toFixed(2) + "deg"
        }
        if (!moved) {
          moved = true
          if (springy) {
            wEl.style.transformOrigin = `${sx - lr.left - wEl.offsetLeft}px 0px`
            wEl.classList.add("is-drag")
          }
          if ((w.max || w.snapped) && w.prev) {
            const ratio = (sx - lr.left - wEl.offsetLeft) / Math.max(1, wEl.offsetWidth)
            wEl.classList.remove("is-max")
            w.max = false
            w.snapped = ""
            wEl.style.width = w.prev.w + "px"
            wEl.style.height = w.prev.h + "px"
            ox = sx - lr.left - w.prev.w * ratio
            oy = Math.max(0, sy - lr.top - 18)
          }
        }
        const L2 = layerSize()
        const nx = Math.min(L2.w - 80, Math.max(80 - wEl.offsetWidth, ox + ev.clientX - sx))
        const ny = Math.min(L2.h - 40, Math.max(0, oy + ev.clientY - sy))
        wEl.style.left = nx + "px"
        wEl.style.top = ny + "px"
        const px = ev.clientX - lr.left
        const py = ev.clientY - lr.top
        snap = py < 4 ? "max" : px < 8 ? "left" : px > L2.w - 8 ? "right" : ""
        showSnap(snap)
      }
      const up = () => {
        bar.removeEventListener("pointermove", move)
        bar.removeEventListener("pointerup", up)
        bar.removeEventListener("pointercancel", up)
        showSnap("")
        if (moved && springy) {
          wEl.classList.remove("is-drag")
          wEl.classList.add("is-settle")
          wEl.style.rotate = ""
          setTimeout(() => {
            wEl.classList.remove("is-settle")
            if (!overviewOn) wEl.style.transformOrigin = ""
          }, 520)
        }
        if (snap) {
          if (!w.max && !w.snapped) w.prev = startRect
          animate([wEl])
          setRect(wEl, snapRect(snap))
          if (snap === "max") {
            wEl.classList.add("is-max")
            w.max = true
          } else w.snapped = snap
          play("click")
          award("tidy")
        }
      }
      bar.addEventListener("pointermove", move)
      bar.addEventListener("pointerup", up)
      bar.addEventListener("pointercancel", up)
    })
    const rs = wEl.querySelector(".os-rs") as HTMLElement
    rs.addEventListener("pointerdown", (e: PointerEvent) => {
      if (isPhone() || w.max) return
      e.preventDefault()
      e.stopPropagation()
      const sx = e.clientX
      const sy = e.clientY
      const ow = wEl.offsetWidth
      const oh = wEl.offsetHeight
      rs.setPointerCapture(e.pointerId)
      const move = (ev: PointerEvent) => {
        wEl.style.width = Math.max(320, ow + ev.clientX - sx) + "px"
        wEl.style.height = Math.max(220, oh + ev.clientY - sy) + "px"
      }
      const up = () => {
        rs.removeEventListener("pointermove", move)
        rs.removeEventListener("pointerup", up)
      }
      rs.addEventListener("pointermove", move)
      rs.addEventListener("pointerup", up)
    })
    focusWin(w)
    setTimeout(() => {
      if (!wins.has(w.id) || wEl.contains(document.activeElement)) return
      const first = keyboardNav
        ? w.body.querySelector<HTMLElement>("input, button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])")
        : null
      ;(first ?? wEl).focus({ preventScroll: true })
    }, 90)
    return w
  }

  const closeWin = (w: Win) => {
    w.destroy?.()
    wins.delete(w.id)
    if (!w.min) fx.dissolve(w.el.getBoundingClientRect())
    w.el.classList.add("is-closing")
    setTimeout(() => w.el.remove(), 230)
    play("close")
    const next = [...wins.values()].filter((x) => !x.min).sort((a, b) => Number(b.el.style.zIndex) - Number(a.el.style.zIndex))[0]
    setActive(next ?? null)
    if (w.opener && w.opener.isConnected && w.el.contains(document.activeElement)) w.opener.focus({ preventScroll: true })
    else if (next && w.el.contains(document.activeElement)) next.el.focus({ preventScroll: true })
  }

  const dockItemFor = (app: string) => dock.querySelector(`[data-app="${app}"]`) as HTMLElement | null

  const minimizeWin = (w: Win) => {
    const target = dockItemFor(w.app) ?? dock
    const r = target.getBoundingClientRect()
    const wr = w.el.getBoundingClientRect()
    w.el.style.setProperty("--min-x", r.left + r.width / 2 - (wr.left + wr.width / 2) + "px")
    w.el.style.setProperty("--min-y", r.top + r.height / 2 - (wr.top + wr.height / 2) + "px")
    w.el.classList.add("is-min")
    w.min = true
    w.onVisibility?.(false)
    setTimeout(() => {
      if (w.min) w.el.style.visibility = "hidden"
    }, 380)
    const next = [...wins.values()].filter((x) => !x.min).sort((a, b) => Number(b.el.style.zIndex) - Number(a.el.style.zIndex))[0]
    setActive(next ?? null)
  }

  const restoreWin = (w: Win) => {
    w.min = false
    w.el.style.visibility = ""
    w.el.classList.remove("is-min")
    w.el.style.animation = "none"
    void w.el.offsetWidth
    w.el.style.animation = ""
    w.onVisibility?.(true)
  }

  const toggleMax = (w: Win) => {
    if (isPhone()) return
    animate([w.el])
    if (!w.max) {
      if (!w.snapped) w.prev = rectOf(w.el)
      w.snapped = ""
      setRect(w.el, snapRect("max"))
      w.el.classList.add("is-max")
      w.max = true
    } else if (w.prev) {
      setRect(w.el, w.prev)
      w.el.classList.remove("is-max")
      w.max = false
    }
  }

  // ------------------------------------------------------------ tiling + overview
  let tiled: Map<string, Rect> | null = null
  const visibleWins = () =>
    [...wins.values()].filter((x) => !x.min).sort((a, b) => Number(b.el.style.zIndex) - Number(a.el.style.zIndex))
  const tileAll = () => {
    if (isPhone()) return
    if (overviewOn) overview(false)
    const vis = visibleWins()
    if (!vis.length) return toast("keys", "Nothing to tile", "Open a few apps first, then press t.")
    if (tiled) {
      vis.forEach((x) => {
        const r = tiled!.get(x.id)
        if (r) setRect(x.el, r)
      })
      tiled = null
    } else {
      tiled = new Map(vis.map((x) => [x.id, rectOf(x.el)]))
      const L = layerSize()
      const g = 10
      const W = L.w - g * 2
      const H = L.h - 88 - g
      const n = vis.length
      let rects: Rect[]
      if (n === 1) rects = [{ x: g, y: g, w: W, h: H }]
      else if (n <= 4) {
        const mw = n === 2 ? Math.floor((W - g) / 2) : Math.round(W * 0.56)
        const k = n - 1
        const sh = (H - g * (k - 1)) / k
        rects = [{ x: g, y: g, w: mw, h: H }]
        for (let i = 0; i < k; i++) rects.push({ x: g * 2 + mw, y: g + i * (sh + g), w: W - mw - g, h: sh })
      } else {
        const cols = Math.ceil(Math.sqrt(n))
        const rows = Math.ceil(n / cols)
        const cw = (W - g * (cols - 1)) / cols
        const ch = (H - g * (rows - 1)) / rows
        rects = vis.map((_, i) => ({ x: g + (i % cols) * (cw + g), y: g + Math.floor(i / cols) * (ch + g), w: cw, h: ch }))
      }
      vis.forEach((x, i) => setRect(x.el, rects[i]))
    }
    vis.forEach((x) => {
      x.el.classList.remove("is-max")
      x.max = false
      x.snapped = ""
    })
    animate(vis.map((x) => x.el))
    play("click")
    award("tidy")
  }

  let overviewOn = false
  function overview(on = !overviewOn) {
    if (isPhone()) return
    const vis = visibleWins()
    if (on && !vis.length) return toast("keys", "No open windows", "Open an app, then press o for the overview.")
    overviewOn = on
    root.classList.add("ov-anim")
    root.classList.toggle("is-overview", on)
    setTimeout(() => root.classList.remove("ov-anim"), 420)
    if (on) {
      closeMenu()
      const L = layerSize()
      const n = vis.length
      const cols = Math.ceil(Math.sqrt(n))
      const rows = Math.ceil(n / cols)
      const pad = 36
      const gap = 30
      const cw = (L.w - pad * 2 - gap * (cols - 1)) / cols
      const ch = (L.h - pad - 110 - gap * (rows - 1)) / rows
      vis.forEach((x, i) => {
        const r = rectOf(x.el)
        const cx = pad + (i % cols) * (cw + gap)
        const cy = pad + Math.floor(i / cols) * (ch + gap)
        const s = Math.min(cw / r.w, ch / r.h, 1)
        x.el.style.transformOrigin = "0 0"
        x.el.style.translate = `${cx + (cw - r.w * s) / 2 - r.x}px ${cy + (ch - r.h * s) / 2 - r.y}px`
        x.el.style.scale = String(s)
      })
      play("click")
    } else {
      wins.forEach((x) => {
        x.el.style.translate = ""
        x.el.style.scale = ""
      })
      setTimeout(() => wins.forEach((x) => (x.el.style.transformOrigin = "")), 420)
    }
  }
  listen(
    winLayer,
    "click",
    (ev: MouseEvent) => {
      if (!overviewOn) return
      const t = (ev.target as HTMLElement).closest(".os-win") as HTMLElement | null
      ev.preventDefault()
      ev.stopPropagation()
      const w = t ? [...wins.values()].find((x) => x.el === t) : undefined
      overview(false)
      if (w) focusWin(w)
    },
    true,
  )
  listen(root, "pointerdown", (ev: PointerEvent) => {
    if (overviewOn && !(ev.target as HTMLElement).closest(".os-win,.os-menubar,.os-dock")) overview(false)
  })

  // ------------------------------------------------------------ toasts
  const toast = (app: string, title: string, body: string, onClick?: () => void, ms = 6000) => {
    const t = el("button", "os-toast", `${tile(app, "md")}<div style="flex:1;min-width:0"><b>${title}</b><span>${body}</span></div><small>now</small>`)
    t.setAttribute("type", "button")
    t.style.setProperty("--dur", ms + "ms")
    toasts.appendChild(t)
    play("notify")
    const hide = () => {
      t.classList.add("out")
      setTimeout(() => t.remove(), 300)
    }
    t.addEventListener("click", () => {
      hide()
      onClick?.()
    })
    setTimeout(hide, ms)
  }

  // ------------------------------------------------------------ achievements
  const appsOpened = new Set<string>()
  const bootedAt = performance.now()
  let cmdCount = 0
  let achRedraw: (() => void) | null = null
  const renderAch = () => {
    $("[data-mb-ach]").textContent = `${achUnlocked().length}/${ACHS.length}`
  }
  renderAch()
  const achToast = (a: Ach) => {
    const t = el(
      "button",
      "os-toast os-toast-ach",
      `<span class="ach-ico">${svg(a.icon)}</span><div style="flex:1;min-width:0"><b>Achievement unlocked</b><span>${esc(a.title)} · ${esc(a.desc)}</span></div>`,
    )
    t.setAttribute("type", "button")
    t.style.setProperty("--dur", "5200ms")
    toasts.appendChild(t)
    play("success")
    const r = t.getBoundingClientRect()
    fx.confetti(r.left + 34, r.top + r.height / 2, 46)
    const hide = () => {
      t.classList.add("out")
      setTimeout(() => t.remove(), 300)
    }
    t.addEventListener("click", () => {
      hide()
      APPS.ach.open()
    })
    setTimeout(hide, 5200)
  }
  const award = (id: string) => {
    if (destroyed || !root.classList.contains("is-live")) return
    const a = achUnlock(id)
    if (!a) return
    renderAch()
    achRedraw?.()
    renderCc()
    achToast(a)
    buddy.react("happy")
    if (id !== "all" && ACHS.every((x) => x.id === "all" || achUnlocked().includes(x.id))) later(() => award("all"), 2200)
  }
  const onAch = (e: Event) => {
    const id = String((e as CustomEvent).detail)
    if (id === "cmd") {
      if (++cmdCount >= 5) award("shell")
    } else award(id)
  }
  document.addEventListener("dkos:ach", onAch)
  cleanups.push(() => document.removeEventListener("dkos:ach", onAch))

  // ------------------------------------------------------------ apps
  interface App {
    name: string
    open: () => void
  }

  const openReader = (entry: Entry) => {
    const id = "reader"
    const existing = wins.get(id)
    if (existing) {
      ;(existing as any).go?.(entry)
      if (existing.min) restoreWin(existing)
      focusWin(existing)
      return
    }
    openWin({
      id,
      app: "note",
      title: entry.name,
      w: 760,
      h: 620,
      x: isPhone() ? 0 : Math.max(12, layerSize().w / 2 - 300),
      y: 24,
      render: (body, w) => {
        body.innerHTML = `<div class="app-reader">
          <div class="rd-tool">
            <button class="os-btn" data-rd="back" type="button" disabled>← back</button>
            <span class="path"></span>
            <button class="os-btn" data-rd="classic" type="button">open on classic site ↗</button>
          </div>
          <div class="rd-body os-scroll"><article class="rd-doc"></article></div>
        </div>`
        const doc = body.querySelector(".rd-doc") as HTMLElement
        const pathEl = body.querySelector(".path") as HTMLElement
        const backBtn = body.querySelector('[data-rd="back"]') as HTMLButtonElement
        const scroller = body.querySelector(".rd-body") as HTMLElement
        const stack: Entry[] = []
        let current: Entry = entry
        const show = async (e: Entry, push: boolean) => {
          if (push && current && current !== e) stack.push(current)
          current = e
          backBtn.disabled = stack.length === 0
          w.titleEl.textContent = e.name
          pathEl.textContent = entryPath(e)
          doc.innerHTML = `<h1 class="rd-title">${esc(e.title)}</h1>
            <div class="rd-meta"><span>${esc(entryPath(e))}</span>${e.tags.map((t) => `<span class="tag">#${esc(t)}</span>`).join("")}</div>
            <div class="rd-html"><div class="rd-loading">reading ${esc(e.name)} …</div></div>`
          scroller.scrollTop = 0
          try {
            const html = await opts.getNoteHtml(e.slug)
            if (current !== e) return
            const box = doc.querySelector(".rd-html") as HTMLElement
            box.innerHTML = html || `<p>${esc(e.content.slice(0, 2000))}</p>`
            box.querySelectorAll("a").forEach((a) => {
              const href = a.getAttribute("href") ?? ""
              if (a.classList.contains("external") || /^https?:/.test(href)) {
                a.setAttribute("target", "_blank")
                a.setAttribute("rel", "noopener")
              }
            })
          } catch {
            const box = doc.querySelector(".rd-html") as HTMLElement
            box.innerHTML = `<p>${esc(e.content.slice(0, 2000))}</p>`
          }
        }
        doc.addEventListener("click", (ev) => {
          const a = (ev.target as HTMLElement).closest("a") as HTMLAnchorElement | null
          if (!a) return
          const slug = a.dataset.slug
          const href = a.getAttribute("href") ?? ""
          if (a.getAttribute("role") === "anchor" || href.startsWith("#") || a.classList.contains("broken")) {
            ev.preventDefault()
            return
          }
          const isInternal = a.classList.contains("internal") || !!slug
          if (!isInternal) return
          ev.preventDefault()
          let target: Entry | undefined
          if (slug) target = entryBySlug(slug.replace(/^\//, ""))
          if (!target) {
            const txt = (a.textContent ?? "").trim()
            target = fs.entries.find((x) => x.title === txt) ?? findEntry(txt)
          }
          if (target) show(target, true)
        })
        backBtn.addEventListener("click", () => {
          const prev = stack.pop()
          if (prev) show(prev, false)
        })
        body.querySelector('[data-rd="classic"]')!.addEventListener("click", () => opts.openClassic(current.slug))
        ;(w as any).go = (e: Entry) => show(e, true)
        show(entry, false)
      },
    })
  }

  const openTerminal = (cmd?: string) => {
    const existed = wins.has("terminal")
    const w = openWin({
      id: "terminal",
      app: "terminal",
      title: `${USER}@${HOST}: ~`,
      w: 760,
      h: 470,
      render: (body, win) => {
        body.innerHTML = `<div class="app-term"><div class="dk-t-out os-scroll"></div><label class="dk-t-in"><span class="dk-t-prompt"></span><input type="text" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Command" /></label></div>`
        const out = body.querySelector(".dk-t-out") as HTMLElement
        const input = body.querySelector("input") as HTMLInputElement
        const prompt = body.querySelector(".dk-t-prompt") as HTMLElement
        const sh = createShell(out, input, prompt, {
          openEntry: (e) => openReader(e),
          openDir: (d) => openFiles(d),
          close: () => closeWin(win),
          extra: {
            apps: {
              desc: "list DK-OS apps",
              run: (_a, s) => {
                Object.entries(APPS).forEach(([k, a]) =>
                  s.print(`  <span class="dk-link dk-c-mint" data-cmd="launch ${k}">${k.padEnd(11, " ")}</span><span class="dk-c-dim">${esc(a.name)}</span>`),
                )
              },
            },
            launch: {
              desc: "open an app: launch soc",
              run: (a, s) => {
                const app = APPS[(a[0] ?? "").toLowerCase()]
                if (!app) return s.err(`launch: unknown app '${a[0] ?? ""}' (try: apps)`)
                app.open()
              },
            },
            soc: { desc: "watch the ICDC defense replay", run: () => APPS.soc.open() },
            story: { desc: "play the DK-01 story (about 7 minutes)", run: () => APPS.story.open() },
            tour: { desc: "let DK-01 show you around", run: () => void tour() },
            top: { desc: "system monitor: frame rate, memory, open windows", run: () => APPS.monitor.open() },
            zerog: { desc: "switch gravity off (or back on)", run: () => void toggleZeroG() },
            classic: { desc: "switch to the classic site", run: () => opts.openClassic() },
            reboot: { desc: "restart DK-OS", run: () => restart() },
            matrix: { desc: "", hidden: true, run: () => matrix() },
          },
        })
        ;(win as any).sh = sh
        loadIndex().then(() => {
          sh.greet()
          if (cmd) sh.run(cmd, true)
        })
        input.addEventListener("focus", () => focusWin(win))
        setTimeout(() => input.focus({ preventScroll: true }), 80)
        body.addEventListener("click", (e) => {
          if (!(e.target as HTMLElement).closest("a,[data-cmd],[data-open]") && !window.getSelection()?.toString())
            input.focus({ preventScroll: true })
        })
      },
    })
    if (existed && cmd) (w as any).sh?.run(cmd, true)
    setTimeout(() => (w.body.querySelector("input") as HTMLInputElement | null)?.focus({ preventScroll: true }), 60)
  }

  const openFiles = (start?: Dir) => {
    const existing = wins.get("files")
    if (existing && start) (existing as any).nav?.(start)
    openWin({
      id: "files",
      app: "files",
      title: "Files",
      w: 760,
      h: 500,
      render: (body, w) => {
        body.innerHTML = `<div class="app-files">
          <nav class="fl-side os-scroll"></nav>
          <div class="fl-main">
            <div class="fl-tool">
              <button class="os-btn" data-fl="up" type="button" aria-label="Up one folder">↑</button>
              <div class="crumbs"></div>
              <input type="search" placeholder="search notes" aria-label="Search notes" />
            </div>
            <div class="fl-view os-scroll" style="flex:1;min-height:0;display:flex;flex-direction:column"></div>
            <div class="fl-status"></div>
          </div>
        </div>`
        const side = body.querySelector(".fl-side") as HTMLElement
        const crumbs = body.querySelector(".crumbs") as HTMLElement
        const view = body.querySelector(".fl-view") as HTMLElement
        const status = body.querySelector(".fl-status") as HTMLElement
        const search = body.querySelector("input") as HTMLInputElement
        let cwd: Dir = start ?? fs.root
        let sel: HTMLElement | null = null

        const renderSide = () => {
          const tops = [...fs.root.dirs.values()].sort((a, b) => a.name.localeCompare(b.name))
          side.innerHTML =
            `<div class="h">places</div>` +
            `<button type="button" data-dir="" class="${cwd === fs.root ? "on" : ""}">${tile("files", "sm")} home</button>` +
            tops
              .map((d) => `<button type="button" data-dir="${esc(d.slug)}" class="${cwd === d ? "on" : ""}">${tile("files", "sm")} ${esc(d.name)}</button>`)
              .join("") +
            `<div class="h">shortcuts</div>` +
            [
              ["experience", "ICDC write-up", "cyber-defense-competition"],
              ["skills", "Skills", "skills"],
              ["projects", "Projects", "projects"],
              ["timeline", "Timeline", "timeline"],
            ]
              .map(([ic, label, key]) => `<button type="button" data-key="${key}">${tile(ic, "sm")} ${label}</button>`)
              .join("")
        }
        const findDir = (slug: string, d: Dir = fs.root): Dir | null => {
          if (d.slug === slug) return d
          for (const c of d.dirs.values()) {
            const r = findDir(slug, c)
            if (r) return r
          }
          return null
        }
        const render = () => {
          renderSide()
          const parts: Dir[] = []
          let c: Dir | null = cwd
          while (c) {
            parts.unshift(c)
            c = c.parent
          }
          crumbs.innerHTML = parts
            .map((d, i) => `<button type="button" data-dir="${esc(d.slug)}">${esc(i === 0 ? "~" : d.name)}</button>`)
            .join(" / ")
          const q = search.value.trim()
          if (q) {
            const hits = searchEntries(q, 30)
            view.innerHTML =
              `<div class="fl-results">` +
              (hits.length
                ? hits
                    .map((h) => `<button class="fl-res" type="button" data-slug="${esc(h.entry.slug)}"><b>${esc(h.entry.title)}</b><span>${esc(entryPath(h.entry))}</span>${h.snippet ? `<span>${h.snippet}</span>` : ""}</button>`)
                    .join("")
                : `<div class="rd-loading" style="padding:12px">no notes match "${esc(q)}"</div>`) +
              `</div>`
            status.textContent = `${hits.length} result${hits.length === 1 ? "" : "s"}`
            return
          }
          const ds = [...cwd.dirs.values()].sort((a, b) => a.name.localeCompare(b.name))
          const fl = [...cwd.files.values()].sort((a, b) => a.name.localeCompare(b.name))
          view.innerHTML =
            `<div class="fl-grid">` +
            ds.map((d) => `<button class="fl-item" type="button" data-dir="${esc(d.slug)}">${FOLDER_BIG}<span>${esc(d.name)}</span><small>${d.files.size + d.dirs.size} items</small></button>`).join("") +
            fl.map((f) => `<button class="fl-item" type="button" data-slug="${esc(f.slug)}">${DOC_BIG}<span>${esc(f.title)}</span><small>${esc(f.name)}</small></button>`).join("") +
            `</div>`
          status.textContent = `${dirPath(cwd)} · ${ds.length} folder${ds.length === 1 ? "" : "s"}, ${fl.length} note${fl.length === 1 ? "" : "s"}`
          w.titleEl.textContent = `Files · ${cwd === fs.root ? "home" : cwd.name}`
        }
        const nav = (d: Dir) => {
          cwd = d
          search.value = ""
          render()
        }
        ;(w as any).nav = nav
        const activate = (t: HTMLElement) => {
          if (t.dataset.dir !== undefined) {
            const d = t.dataset.dir === "" ? fs.root : findDir(t.dataset.dir)
            if (d) nav(d)
          } else if (t.dataset.slug) {
            const e = entryBySlug(t.dataset.slug)
            if (e) openReader(e)
          } else if (t.dataset.key) {
            const e = findEntry(t.dataset.key)
            if (e) openReader(e)
          }
        }
        body.addEventListener("click", (ev) => {
          const t = (ev.target as HTMLElement).closest("[data-dir],[data-slug],[data-key]") as HTMLElement | null
          if (!t) return
          if (t.classList.contains("fl-item") && !isPhone()) {
            if (sel === t) return activate(t)
            sel?.classList.remove("is-sel")
            sel = t
            t.classList.add("is-sel")
            return
          }
          activate(t)
        })
        body.addEventListener("dblclick", (ev) => {
          const t = (ev.target as HTMLElement).closest(".fl-item") as HTMLElement | null
          if (t) activate(t)
        })
        body.querySelector('[data-fl="up"]')!.addEventListener("click", () => cwd.parent && nav(cwd.parent))
        search.addEventListener("input", render)
        loadIndex().then(() => {
          if (!start) cwd = fs.root
          render()
        })
      },
    })
  }

  const openAbout = () =>
    openWin({
      id: "about",
      app: "about",
      title: "README · about donat",
      w: 560,
      h: 560,
      x: isPhone() ? 0 : deskRight() + 14,
      y: 24,
      render: (body) => {
        const rows = fetchRows()
          .map(([k, v]) => `<dt>${esc(k)}</dt><dd${k === "Notes" ? ' data-notes' : ""}>${esc(v)}</dd>`)
          .join("")
        const sw = ["#06080c", "#ff5f57", "#2ef2a0", "#febc2e", "#4cc9ff", "#ff5fd2", "#9b7bff", "#eef4fb"]
          .map((c) => `<i style="background:${c}"></i>`)
          .join("")
        body.innerHTML = `<div class="app-about os-scroll">
          <div class="ab-top"><div class="os-art" aria-hidden="true">${ART}</div>
            <div style="min-width:0;flex:1"><div class="ab-name">${OWNER_NAME}</div>
            <div class="ab-role" data-bio>CIT student at RIT Kosovo, working towards a career in cloud and cybersecurity. I do my best work in the Linux terminal and I like building and securing things.</div></div></div>
          <dl class="ab-rows">${rows}</dl>
          <div class="ab-swatch" aria-hidden="true">${sw}</div>
          <div class="ab-actions">
            <button class="os-btn primary" data-go="oncall" type="button">▶ take the On-Call shift</button>
            <button class="os-btn" data-go="lab" type="button">Hardening Lab</button>
            <button class="os-btn" data-go="soc" type="button">watch the ICDC replay</button>
            <button class="os-btn" data-go="cv" type="button">quick CV</button>
            <button class="os-btn" data-go="experience" type="button">read the write-up</button>
            <button class="os-btn" data-go="terminal" type="button">open terminal</button>
            <button class="os-btn" data-go="contact" type="button">contact</button>
          </div>
        </div>`
        body.querySelectorAll("[data-go]").forEach((b) =>
          b.addEventListener("click", () => APPS[(b as HTMLElement).dataset.go!]?.open()),
        )
        onIndex(() => {
          const n = body.querySelector("[data-notes]")
          if (n) n.textContent = noteCount() + " markdown files"
        })
        opts
          .getNoteHtml("index")
          .then((html) => {
            const tmp = el("div", "", html)
            const p = tmp.querySelector("p")
            const txt = p?.textContent?.trim()
            const bio = body.querySelector("[data-bio]")
            if (bio && txt && txt.length > 30 && txt.length < 400) bio.textContent = txt
          })
          .catch(() => {})
      },
    })

  const openSkills = () =>
    openWin({
      id: "skills",
      app: "skills",
      title: "System Monitor · skills",
      w: 820,
      h: 580,
      render: (body) => {
        body.innerHTML = `<div class="app-skills os-scroll"><div class="rd-loading">reading Skills.md …</div></div>`
        const box = body.querySelector(".app-skills") as HTMLElement
        const e = findEntry("skills")
        const level = (t: string): [number, string] => {
          const s = t.toLowerCase()
          if (s.includes("strongest")) return [5, "running"]
          if (s.includes("hands-on") || s.includes("growing")) return [3, "running"]
          if (s.includes("learning") || s.includes("in progress")) return [2, "learning"]
          if (s.includes("basic")) return [2, "running"]
          if (s.includes("planned") || s.includes("not yet")) return [1, "queued"]
          return [2, "running"]
        }
        const fill = (html: string) => {
          const tmp = el("div", "", html)
          const rows = [...tmp.querySelectorAll("table tbody tr")].map((tr) => [...tr.querySelectorAll("td")])
          const heads = [...tmp.querySelectorAll("h2")]
          const listAfter = (word: string) => {
            const h = heads.find((x) => x.textContent?.toLowerCase().includes(word))
            let n = h?.nextElementSibling
            while (n && n.tagName !== "UL" && n.tagName !== "P" && n.tagName !== "H2") n = n.nextElementSibling
            return n
          }
          const learnEl = listAfter("learning next")
          const toolsEl = listAfter("tools")
          const learn = learnEl && learnEl.tagName === "UL" ? [...learnEl.querySelectorAll("li")].map((li) => li.textContent?.trim() ?? "") : []
          const tools = toolsEl ? (toolsEl.textContent ?? "").split(",").map((s) => s.trim()).filter(Boolean) : []
          const parsed = rows
            .filter((c) => c.length >= 3)
            .map((c) => {
              const [lv, state] = level(c[2].textContent ?? "")
              return { area: c[0].textContent?.trim() ?? "", what: c[1].innerHTML, levelText: c[2].textContent?.trim() ?? "", proof: c[3]?.innerHTML ?? "", lv, state }
            })
          if (!parsed.length) {
            box.innerHTML = `<div class="rd-loading">Could not read the skills table. <button class="os-btn" data-open-skills type="button">open Skills.md</button></div>`
            box.querySelector("[data-open-skills]")?.addEventListener("click", () => e && openReader(e))
            return
          }
          const running = parsed.filter((p) => p.state === "running").length
          box.innerHTML = `
            <div class="sk-head">
              <div class="sk-stat"><b>${parsed.length}</b><span>areas tracked</span></div>
              <div class="sk-stat"><b>${running}</b><span>in use now</span></div>
              <div class="sk-stat"><b>${learn.length}</b><span>queued to learn</span></div>
            </div>
            <div><div class="sk-h">processes · levels in my own words</div>
            <table class="sk-table"><thead><tr><th>process</th><th>state</th><th>level</th><th class="sk-what">what I can do</th><th>proof</th></tr></thead><tbody>
            ${parsed
              .map(
                (p, i) => `<tr><td class="sk-name">${esc(p.area.toLowerCase())}.service<small>pid ${1000 + i * 137}</small></td>
                <td><span class="sk-state ${p.state}">${p.state}</span></td>
                <td><div class="sk-meter" data-lv="${p.lv}">${"<i></i>".repeat(5)}</div><div class="sk-level">${esc(p.levelText)}</div></td>
                <td class="sk-what">${p.what}</td><td class="rd-doc" style="font-size:12.5px">${p.proof}</td></tr>`,
              )
              .join("")}
            </tbody></table></div>
            ${learn.length ? `<div><div class="sk-h">scheduled jobs · learning next</div><div class="sk-jobs">${learn.map((l, i) => `<div class="sk-job"><span class="pid">job ${i + 1}</span><span>${esc(l)}</span><span style="margin-left:auto" class="sk-state queued">queued</span></div>`).join("")}</div></div>` : ""}
            ${tools.length ? `<div><div class="sk-h">installed · tools I have used</div><div class="sk-chips">${tools.map((t) => `<span>${esc(t)}</span>`).join("")}</div></div>` : ""}
            <div><button class="os-btn" data-open-skills type="button">open Skills.md</button></div>`
          box.querySelector("[data-open-skills]")?.addEventListener("click", () => e && openReader(e))
          box.addEventListener("click", (ev) => {
            const a = (ev.target as HTMLElement).closest("a") as HTMLAnchorElement | null
            if (!a || !(a.classList.contains("internal") || a.dataset.slug)) return
            ev.preventDefault()
            const t = (a.dataset.slug && entryBySlug(a.dataset.slug.replace(/^\//, ""))) || findEntry((a.textContent ?? "").trim())
            if (t) openReader(t)
          })
          box.querySelectorAll<HTMLElement>(".sk-meter").forEach((m, mi) => {
            const lv = Number(m.dataset.lv)
            m.querySelectorAll("i").forEach((seg, si) => {
              if (si < lv) setTimeout(() => seg.classList.add("on"), opts.reduceMotion ? 0 : 200 + mi * 90 + si * 110)
            })
          })
        }
        loadIndex().then(() => {
          const s = findEntry("skills")
          if (!s) {
            box.innerHTML = `<div class="rd-loading">Skills.md not found.</div>`
            return
          }
          opts.getNoteHtml(s.slug).then(fill).catch(() => fill(""))
        })
      },
    })

  const openContact = () =>
    openWin({
      id: "contact",
      app: "contact",
      title: "Contact",
      w: 480,
      h: 380,
      render: (body) => {
        body.innerHTML = `<div class="app-contact os-scroll">
          <a class="ct-card" href="${LINKEDIN}" target="_blank" rel="noopener">${tile("contact", "md")}<div style="min-width:0"><b>LinkedIn</b><span>${esc(LINKEDIN.replace("https://www.", ""))}</span></div><span class="go">↗</span></a>
          <a class="ct-card" href="${GITHUB}" target="_blank" rel="noopener">${tile("projects", "md")}<div style="min-width:0"><b>GitHub</b><span>${esc(GITHUB.replace("https://", ""))}</span></div><span class="go">↗</span></a>
          <div class="ct-ssh"><b>$</b> ssh ${USER}@${HOST}<br/>Connection accepted. You are already logged in, welcome.</div>
          <div><button class="os-btn" data-copy type="button">copy LinkedIn link</button></div>
        </div>`
        const btn = body.querySelector("[data-copy]") as HTMLButtonElement
        btn.addEventListener("click", () => {
          const done = () => (btn.textContent = "copied ✓")
          try {
            navigator.clipboard.writeText(LINKEDIN).then(done, () => (btn.textContent = LINKEDIN))
          } catch {
            btn.textContent = LINKEDIN
          }
        })
      },
    })

  let socHandle: SocHandle | null = null
  const openSoc = () => {
    const w = openWin({
      id: "soc",
      app: "soc",
      title: "SOC Monitor · mgmt-backend · ICDC 2026 replay",
      w: 900,
      h: 600,
      x: isPhone() ? 0 : Math.max(12, layerSize().w - 940),
      y: 18,
      render: (body, win) => {
        socHandle = mountSOC(body, {
          reduceMotion: opts.reduceMotion,
          onBan: (ip) => {
            banCount++
            const b = $("[data-mb-ban]")
            if (b) b.textContent = String(banCount)
            const visible = wins.get("soc") && !wins.get("soc")!.min && active?.id === "soc"
            if (!visible && banToasts < 2) {
              banToasts++
              toast("soc", "fail2ban · ban issued", `${esc(ip)} banned for 1h after 3 failed SSH logins.`, () => APPS.soc.open())
            }
          },
        })
        win.destroy = () => {
          socHandle?.destroy()
          socHandle = null
        }
        win.onVisibility = (v) => socHandle?.setPaused(!v)
      },
    })
    return w
  }

  const openNoteByKey = (...keys: string[]) =>
    loadIndex().then(() => {
      const e = findEntry(...keys)
      if (e) openReader(e)
      else toast("classic", "Note not found", `Could not find a note for ${esc(keys[0])}.`)
    })

  const openCvWin = () =>
    openWin({
      id: "cv",
      app: "cv",
      title: "Quick CV · one page",
      w: 900,
      h: 760,
      x: isPhone() ? 0 : Math.max(12, layerSize().w / 2 - 430),
      y: 14,
      render: (body) => {
        body.innerHTML = `<div class="app-cv os-scroll">
          <div class="cvw-tool"><span>Assembled live from my published notes.</span>
            <button class="os-btn primary" data-cvw="print" type="button">print / save PDF</button>
            <button class="os-btn" data-cvw="full" type="button">full page ↗</button></div>
          <div class="cvw-slot"></div></div>`
        let paper = ""
        renderCv(body.querySelector(".cvw-slot") as HTMLElement, opts.getNoteHtml, (slug) => {
          const e = entryBySlug(slug)
          if (e) openReader(e)
        }).then((h) => (paper = h))
        body.querySelector(".cvw-tool")!.addEventListener("click", (ev) => {
          const b = (ev.target as HTMLElement).closest("[data-cvw]") as HTMLElement | null
          if (!b) return
          if (b.dataset.cvw === "print") printCv(paper)
          else opts.openCv()
        })
      },
    })

  const openLab = () =>
    openWin({
      id: "lab",
      app: "lab",
      title: "Hardening Lab · defend mgmt-backend",
      w: 1040,
      h: 680,
      y: 12,
      render: (body, win) => {
        const h = mountLab(body, {
          reduceMotion: opts.reduceMotion,
          openWriteup: () => void openNoteByKey("cyber-defense-competition", "icdc"),
        })
        win.destroy = () => h.destroy()
        win.onVisibility = (v) => h.setPaused(!v)
      },
    })

  const openOnCall = () =>
    openWin({
      id: "oncall",
      app: "oncall",
      title: "On-Call · cv-server",
      w: 1080,
      h: 700,
      y: 10,
      render: (body, win) => {
        const h = mountOnCall(body, {
          reduceMotion: opts.reduceMotion,
          onPage: (sev, title) => {
            const visible = !win.min && active === win
            dockItemFor("oncall")?.classList.add("paged")
            setTimeout(() => dockItemFor("oncall")?.classList.remove("paged"), 4000)
            buddy.react("alarm")
            if (!visible) toast("oncall", `PAGE · ${sev}`, esc(title), () => APPS.oncall.open(), 9000)
          },
          openWriteup: () => void openNoteByKey("cyber-defense-competition", "icdc"),
          openLab: () => APPS.lab.open(),
        })
        win.destroy = () => h.destroy()
        setTimeout(() => h.focus(), 120)
      },
    })

  const openPatch = () =>
    openWin({
      id: "patch",
      app: "patch",
      title: "Patch Panel",
      w: 640,
      h: 720,
      y: 10,
      render: (body, win) => {
        const h = mountPatch(body, { reduceMotion: opts.reduceMotion, phone: isPhone() })
        win.destroy = () => h.destroy()
      },
    })

  const openStory = () =>
    openWin({
      id: "story",
      app: "story",
      title: "DK-01 · Story Mode",
      w: 1120,
      h: 700,
      y: 8,
      render: (body, win) => {
        const h = mountStory(body, { reduceMotion: opts.reduceMotion, openApp: (a) => APPS[a]?.open() })
        win.destroy = () => h.destroy()
        win.onVisibility = (v) => h.setPaused(!v)
        setTimeout(() => h.focus(), 140)
      },
    })

  const openArch = () =>
    openWin({
      id: "arch",
      app: "arch",
      title: "How this site is built",
      w: 860,
      h: 560,
      render: (body, win) => {
        const h = mountArch(body, { reduceMotion: opts.reduceMotion })
        win.destroy = () => h.destroy()
      },
    })

  const KEYS: [string, string][] = [
    ["Ctrl K", "search apps, notes and commands"],
    ["`", "open the terminal"],
    ["/", "search"],
    ["t", "tile the open windows (press again to undo)"],
    ["o", "overview of the open windows"],
    ["?", "this list"],
    ["Esc", "close search, menus or the overview"],
    ["← ↑ → ↓", "move between desktop icons and dock items"],
    ["Enter", "open the focused icon"],
  ]
  const openKeys = () =>
    openWin({
      id: "keys",
      app: "keys",
      title: "Keyboard shortcuts",
      w: 520,
      h: 500,
      render: (body) => {
        body.innerHTML = `<div class="app-keys os-scroll">
          <table>${KEYS.map(([k, d]) => `<tr><td><kbd>${esc(k)}</kbd></td><td>${esc(d)}</td></tr>`).join("")}</table>
          <p>Single-key shortcuts work while you are not typing in a text field. With the mouse: drag a window to the left or right edge to snap it to half the screen, to the top to maximise it, and double-click a title bar to maximise or restore.</p>
        </div>`
      },
    })

  const openAch = () =>
    openWin({
      id: "ach",
      app: "ach",
      title: "Achievements",
      w: 660,
      h: 560,
      render: (body, win) => {
        const draw = () => {
          const have = achUnlocked()
          body.innerHTML = `<div class="app-ach os-scroll">
            <div class="ach-head">
              <div><b>${have.length} / ${ACHS.length}</b><span>Badges for exploring DK-OS. They are kept in this browser only.</span></div>
              <i><u style="width:${(have.length / ACHS.length) * 100}%"></u></i>
              <button type="button" class="os-btn" data-ach-reset>reset</button>
            </div>
            <div class="ach-grid">${ACHS.map((a) => {
              const on = have.includes(a.id)
              const hide = !!a.secret && !on
              return `<div class="ach${on ? " on" : ""}"><span class="ach-ico">${svg(hide ? "keys" : a.icon)}</span><b>${hide ? "???" : esc(a.title)}</b><small>${hide ? "A secret. Keep exploring." : esc(a.desc)}</small></div>`
            }).join("")}</div>
          </div>`
          body.querySelector("[data-ach-reset]")!.addEventListener("click", () => {
            achReset()
            renderAch()
            draw()
          })
        }
        draw()
        achRedraw = draw
        win.destroy = () => (achRedraw = null)
      },
    })

  const openMonitor = () =>
    openWin({
      id: "monitor",
      app: "monitor",
      title: "System Monitor",
      w: 620,
      h: 520,
      render: (body, win) => {
        const h = mountMonitor(body, {
          wins: () => [...wins.values()].map((w) => ({ id: w.id, app: w.app, title: w.titleEl.textContent ?? w.id, min: w.min })),
          close: (id) => {
            const w = wins.get(id)
            if (w) closeWin(w)
          },
          focus: (id) => {
            const w = wins.get(id)
            if (!w) return
            if (w.min) restoreWin(w)
            focusWin(w)
          },
          tile: (app) => tile(app, "sm"),
          booted: bootedAt,
        })
        win.destroy = () => h.destroy()
        win.onVisibility = (v) => h.setPaused(!v)
      },
    })

  const APPS: Record<string, App> = {
    about: { name: "About", open: openAbout },
    cv: { name: "Quick CV", open: openCvWin },
    files: { name: "Files", open: () => openFiles() },
    terminal: { name: "Terminal", open: () => openTerminal() },
    soc: { name: "SOC Monitor", open: () => void openSoc() },
    lab: { name: "Hardening Lab", open: openLab },
    oncall: { name: "On-Call", open: openOnCall },
    patch: { name: "Patch Panel", open: openPatch },
    story: { name: "Story Mode", open: openStory },
    skills: { name: "Skills", open: openSkills },
    experience: { name: "ICDC 2026", open: () => void openNoteByKey("cyber-defense-competition", "icdc") },
    projects: { name: "Projects", open: () => void openNoteByKey("projects") },
    timeline: { name: "Timeline", open: () => void openNoteByKey("timeline") },
    certificates: { name: "Certificates", open: () => void openNoteByKey("certificates") },
    arch: { name: "How it's built", open: openArch },
    contact: { name: "Contact", open: openContact },
    monitor: { name: "System Monitor", open: openMonitor },
    ach: { name: "Achievements", open: openAch },
    keys: { name: "Shortcuts", open: openKeys },
  }

  const openFrom = (t: HTMLElement, app: string) => {
    pendingOrigin = (t.querySelector(".os-tile") ?? t).getBoundingClientRect()
    APPS[app]?.open()
  }

  // roving focus for icon grids: one tab stop, arrow keys move between items
  const roving = (container: HTMLElement, selector: string) => {
    const all = () => [...container.querySelectorAll<HTMLElement>(selector)].filter((n) => n.offsetParent !== null)
    const setCur = (n: HTMLElement) => all().forEach((x) => (x.tabIndex = x === n ? 0 : -1))
    container.addEventListener("focusin", (ev) => {
      const n = (ev.target as HTMLElement).closest(selector) as HTMLElement | null
      if (n) setCur(n)
    })
    container.addEventListener("keydown", (ev) => {
      const dir = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, number[]>)[ev.key]
      const cur = (ev.target as HTMLElement).closest(selector) as HTMLElement | null
      if (!dir || !cur) return
      ev.preventDefault()
      const r0 = cur.getBoundingClientRect()
      let best: HTMLElement | null = null
      let bestD = Infinity
      for (const n of all()) {
        if (n === cur) continue
        const r = n.getBoundingClientRect()
        const dx = r.left + r.width / 2 - (r0.left + r0.width / 2)
        const dy = r.top + r.height / 2 - (r0.top + r0.height / 2)
        if (dir[0] && (Math.sign(dx) !== dir[0] || Math.abs(dx) < 4)) continue
        if (dir[1] && (Math.sign(dy) !== dir[1] || Math.abs(dy) < 4)) continue
        const d = dir[0] ? Math.abs(dx) + Math.abs(dy) * 3 : Math.abs(dy) + Math.abs(dx) * 3
        if (d < bestD) {
          bestD = d
          best = n
        }
      }
      if (best) {
        setCur(best)
        best.focus()
      }
    })
    const first = all()[0]
    if (first) setCur(first)
  }

  // ------------------------------------------------------------ desktop icons
  const DESK = ["about", "cv", "story", "oncall", "experience", "soc", "lab", "patch", "terminal", "files", "skills", "projects", "timeline", "certificates", "arch", "contact"]
  const DESK_LABEL: Record<string, string> = {
    about: "README",
    cv: "Quick CV",
    story: "DK-01 Story",
    oncall: "On-Call",
    patch: "Patch Panel",
    experience: "ICDC 2026",
    soc: "SOC Monitor",
    lab: "Hardening Lab",
    terminal: "Terminal",
    files: "Files",
    skills: "Skills",
    projects: "Projects",
    timeline: "Timeline",
    certificates: "Certificates",
    arch: "How it's built",
    contact: "Contact",
  }
  desk.innerHTML = DESK.map(
    (k, i) =>
      `<button class="os-icon" type="button" role="listitem" data-app="${k}" style="transition-delay:${120 + i * 40}ms">${tile(k)}<span class="lbl">${DESK_LABEL[k]}</span></button>`,
  ).join("")
  let deskSel: HTMLElement | null = null
  desk.addEventListener("click", (ev) => {
    const t = (ev.target as HTMLElement).closest(".os-icon") as HTMLElement | null
    if (!t) return
    if (isPhone() || ev.detail === 0) return openFrom(t, t.dataset.app!)
    deskSel?.classList.remove("is-sel")
    deskSel = t
    t.classList.add("is-sel")
  })
  desk.addEventListener("dblclick", (ev) => {
    const t = (ev.target as HTMLElement).closest(".os-icon") as HTMLElement | null
    if (t) openFrom(t, t.dataset.app!)
  })
  roving(desk, ".os-icon")
  widget.addEventListener("click", (ev) => {
    const t = (ev.target as HTMLElement).closest("[data-app]") as HTMLElement | null
    if (t) openFrom(t, t.dataset.app!)
  })
  listen(root, "pointerdown", (ev: PointerEvent) => {
    if ((ev.target as HTMLElement).closest(".os-icon")) return
    desk.querySelectorAll(".os-icon.is-sel").forEach((i) => i.classList.remove("is-sel"))
    deskSel = null
  })

  // ------------------------------------------------------------ dock
  const DOCK = ["about", "cv", "story", "files", "terminal", "oncall", "lab", "soc", "skills", "contact", "|", "classic"]
  dock.innerHTML = DOCK.map((k) =>
    k === "|"
      ? `<span class="os-dock-sep" aria-hidden="true"></span>`
      : `<button class="os-dock-item" type="button" data-app="${k}" aria-label="${k === "classic" ? "Classic site" : APPS[k].name}">${tile(k)}<span class="tip">${k === "classic" ? "Classic site" : APPS[k].name}</span><span class="run"></span></button>`,
  ).join("")
  const items = [...dock.querySelectorAll<HTMLElement>(".os-dock-item")]
  dock.addEventListener("click", (ev) => {
    const t = (ev.target as HTMLElement).closest(".os-dock-item") as HTMLElement | null
    if (!t) return
    const k = t.dataset.app!
    if (k === "classic") return opts.openClassic()
    const running = [...wins.values()].filter((w) => w.app === k)
    if (running.length) {
      const w = running[0]
      if (w.min) restoreWin(w)
      focusWin(w)
      return
    }
    t.classList.remove("bounce")
    void t.offsetWidth
    t.classList.add("bounce")
    openFrom(t, k)
  })
  roving(dock, ".os-dock-item")
  const BASE = 50
  dock.addEventListener("mousemove", (ev: MouseEvent) => {
    if (isPhone() || opts.reduceMotion) return
    for (const it of items) {
      const r = it.getBoundingClientRect()
      const d = Math.abs(ev.clientX - (r.left + r.width / 2))
      const s = 1 + 0.6 * Math.max(0, 1 - d / 120) ** 1.6
      it.style.width = BASE * s + "px"
      ;(it.firstElementChild as HTMLElement).style.transform = `scale(${s})`
      ;(it.firstElementChild as HTMLElement).style.transformOrigin = "bottom center"
    }
  })
  dock.addEventListener("mouseleave", () => {
    for (const it of items) {
      it.style.transition = "width 0.25s ease"
      it.style.width = BASE + "px"
      const t = it.firstElementChild as HTMLElement
      t.style.transition = "transform 0.25s ease"
      t.style.transform = ""
      setTimeout(() => {
        it.style.transition = ""
        t.style.transition = ""
      }, 260)
    }
  })
  function refreshDock() {
    const runningApps = new Set([...wins.values()].map((w) => w.app))
    items.forEach((it) => it.classList.toggle("is-running", runningApps.has(it.dataset.app!)))
  }

  // ------------------------------------------------------------ DK-01 companion
  const BUDDY_KEY = "dk-buddy"
  const buddyWanted = () => {
    try {
      return localStorage.getItem(BUDDY_KEY) !== "0"
    } catch {
      return true
    }
  }
  const buddy = mountBuddy({
    root,
    dock,
    reduceMotion: opts.reduceMotion,
    phone: isPhone,
    perch: () => {
      const w = active
      if (!w || w.min || w.max || isPhone() || overviewOn) return null
      return w.el.querySelector(".os-win-bar") as HTMLElement
    },
    covered: (x, y) =>
      [...wins.values()].some((w) => {
        if (w.min) return false
        const r = w.el.getBoundingClientRect()
        return x > r.left && x < r.right && y > r.top && y < r.bottom
      }),
    onAction: (a) => buddyAction(a),
    onToss: () => award("toss"),
    onLand: (x, y) => fx.burst(x, y, 10, 120),
  })
  cleanups.push(() => buddy.destroy())
  const setBuddy = (on: boolean) => {
    try {
      localStorage.setItem(BUDDY_KEY, on ? "1" : "0")
    } catch {}
    buddy.show(on, on)
  }

  // ------------------------------------------------------------ appearance and toys
  const WALLS: [WallKind, string][] = [
    ["globe", "Globe"],
    ["aurora", "Aurora"],
    ["warp", "Warp"],
    ["flow", "Flow"],
  ]
  const setAccent = (id: string) => {
    const a = ACCENTS.find((x) => x.id === id)
    if (!a) return
    root.style.setProperty("--acc", a.rgb)
    saveAccent(a.id)
    fx.setAccent(a.rgb)
    award("decor")
  }
  const setWall = (k: WallKind) => {
    wall.setKind(k)
    award("decor")
  }
  const toggleZeroG = () => {
    const on = zerog.toggle()
    if (on) {
      award("zerog")
      toast("orbit", "Zero-G", "Gravity is off. Grab an icon and throw it. The control center switches it back on.", () => void toggleZeroG(), 7000)
    }
    return on
  }

  // ------------------------------------------------------------ guided tour
  let touring = false
  const tour = async () => {
    if (touring) return
    touring = true
    let cancelled = false
    let wakeUp: (() => void) | null = null
    const pause = (ms: number) =>
      new Promise<void>((res) => {
        if (cancelled) return res()
        const id = window.setTimeout(res, ms)
        wakeUp = () => {
          clearTimeout(id)
          res()
        }
      })
    closeMenu()
    closeCc()
    if (overviewOn) overview(false)
    const hadBuddy = buddy.shown()
    if (!hadBuddy) buddy.show(true)
    buddy.control(true)
    const STEPS = 8
    const chip = el("div", "os-tour", `<span><b>Tour</b> <i data-step>1</i> / ${STEPS}</span><button type="button">skip</button>`)
    const ring = el("div", "os-tour-ring")
    root.append(ring, chip)
    const stop = () => {
      cancelled = true
      wakeUp?.()
    }
    chip.querySelector("button")!.addEventListener("click", stop)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") stop()
    }
    window.addEventListener("keydown", onKey)
    let n = 0
    const step = async (target: HTMLElement | null, text: string, base: number, side: "above" | "left" = "above") => {
      if (cancelled) return
      // long lines get more time: typing at ~46 characters a second, then time to read
      const ms = Math.max(base, 1300 + text.length * 40)
      chip.querySelector("[data-step]")!.textContent = String(++n)
      const W = root.clientWidth
      const H = root.clientHeight
      if (target && target.isConnected && target.offsetParent !== null) {
        const r = target.getBoundingClientRect()
        Object.assign(ring.style, { left: r.left - 6 + "px", top: r.top - 6 + "px", width: r.width + 12 + "px", height: r.height + 12 + "px" })
        ring.classList.add("on")
        const bx = side === "left" ? r.left - 50 : r.left + r.width / 2
        const by = side === "left" ? r.top + r.height / 2 + 50 : r.top - 8
        await buddy.flyTo(Math.max(50, Math.min(W - 50, bx)), Math.max(200, Math.min(H - 20, by)))
      } else {
        ring.classList.remove("on")
        await buddy.flyTo(W / 2, H * 0.56)
      }
      if (cancelled) return
      buddy.say(text, ms + 700)
      await pause(ms)
    }
    const openedHere = (id: string) => !wins.has(id)
    await step(null, "Hi, I'm DK-01. Give me 40 seconds and I'll show you around Donat's CV.", 3400)
    await step(widget.querySelector<HTMLElement>('[data-app="cv"]'), "In a hurry? The Quick CV is one page and prints cleanly.", 3600, isPhone() ? "above" : "left")
    await step(dockItemFor("story"), "This is my story: Donat's path so far, as a short film with mini-games.", 3700)
    if (!cancelled) {
      const mine = openedHere("lab")
      APPS.lab.open()
      await pause(650)
      await step(wins.get("lab")?.el.querySelector<HTMLElement>(".os-win-bar") ?? null, "In the Hardening Lab you defend a server like the one Donat hardened at ICDC 2026.", 4200)
      const w = wins.get("lab")
      if (mine && w) closeWin(w)
    }
    if (!cancelled) {
      const mine = openedHere("terminal")
      openTerminal("ls")
      await pause(750)
      await step(wins.get("terminal")?.el.querySelector<HTMLElement>(".os-win-bar") ?? null, "Everything here is built from Donat's real notes. The terminal reads them too.", 4000)
      const w = wins.get("terminal")
      if (mine && w) closeWin(w)
    }
    if (!cancelled) {
      ring.classList.remove("on")
      chip.querySelector("[data-step]")!.textContent = String(++n)
      const gx = root.clientWidth * (isPhone() ? 0.5 : 0.64)
      const gy = root.clientHeight * (isPhone() ? 0.78 : 0.54)
      await buddy.flyTo(gx - 150, Math.max(220, gy + 40))
      if (!cancelled) {
        wall.poke(gx, gy)
        buddy.say("The desktop is alive. Drag the globe, click it, or right-click for other wallpapers.", 4700)
        await pause(4000)
      }
    }
    if (!cancelled) {
      if (!ccEl) openCc()
      await pause(250)
      await step(ccEl, "Colours, effects and a few toys live in the control center.", 3800, isPhone() ? "above" : "left")
      closeCc()
    }
    await step(null, "That's the tour. Poke around, or grab the CV. I'm on the dock if you need me.", 3600)
    window.removeEventListener("keydown", onKey)
    ring.remove()
    chip.remove()
    buddy.hush()
    buddy.control(false)
    touring = false
    if (hadBuddy || buddyWanted()) void buddy.goHome()
    else buddy.show(false)
    if (!cancelled) award("tour")
  }

  const surprises = [
    () => {
      const i = WALLS.findIndex(([k]) => k === wall.kind())
      setWall(WALLS[(i + 1) % WALLS.length][0])
      buddy.say("New view!", 2200)
    },
    () => {
      const i = ACCENTS.findIndex((a) => a.id === accent().id)
      setAccent(ACCENTS[(i + 1) % ACCENTS.length].id)
      buddy.say("New colours. Do you like them?", 2600)
    },
    () => {
      if (!zerog.on()) {
        toggleZeroG()
        later(() => zerog.on() && toggleZeroG(), 14000)
      }
      buddy.say("Gravity is overrated.", 2600)
    },
    () => {
      fx.confetti(root.clientWidth / 2, root.clientHeight * 0.45, 120)
      play("success")
      buddy.say("Party mode.", 2200)
    },
    () => {
      matrix()
      buddy.say("Raining code.", 2400)
    },
    () => {
      APPS.patch.open()
      buddy.say("Fancy a puzzle?", 2600)
    },
  ]
  let surpriseAt = Math.floor(Math.random() * surprises.length)
  const buddyAction = (a: string) => {
    if (a === "tour") void tour()
    else if (a === "story") APPS.story.open()
    else if (a === "cv") APPS.cv.open()
    else if (a === "surprise") surprises[surpriseAt++ % surprises.length]()
    else if (a === "hide") {
      setBuddy(false)
      toast("story", "DK-01 is hiding", "Bring it back from the control center: the sliders icon in the menu bar.", () => setBuddy(true), 7000)
    }
  }

  // ------------------------------------------------------------ control center
  let ccEl: HTMLElement | null = null
  const ccBtn = $('[data-mb="cc"]')
  const renderCc = () => {
    if (!ccEl) return
    const acc = accent().id
    const wk = wall.kind()
    const full = fxMode() === "full"
    ccEl.innerHTML = `
      <div class="cc-h">accent</div>
      <div class="cc-acc">${ACCENTS.map(
        (a) => `<button type="button" data-acc="${a.id}" class="${a.id === acc ? "on" : ""}" aria-label="${a.name} accent" aria-pressed="${a.id === acc}" style="--c:rgb(${a.rgb})"></button>`,
      ).join("")}</div>
      <div class="cc-h">wallpaper</div>
      <div class="cc-wall">${WALLS.map(
        ([k, name]) => `<button type="button" data-wall="${k}" class="${k === wk ? "on" : ""}" aria-pressed="${k === wk}"><i class="w-${k}"></i><span>${name}</span></button>`,
      ).join("")}</div>
      <div class="cc-grid">
        <button type="button" class="cc-t${full ? " on" : ""}" data-cc="fx" aria-pressed="${full}">${svg("star")}<b>Effects</b><span>${fxMode()}</span></button>
        <button type="button" class="cc-t${sfxEnabled() ? " on" : ""}" data-cc="sfx" aria-pressed="${sfxEnabled()}">${svg(sfxEnabled() ? "sound" : "mute")}<b>Sound</b><span>${sfxEnabled() ? "on" : "off"}</span></button>
        <button type="button" class="cc-t${buddy.shown() ? " on" : ""}" data-cc="buddy" aria-pressed="${buddy.shown()}">${svg("story")}<b>DK-01</b><span>${buddy.shown() ? "on the dock" : "hidden"}</span></button>
        <button type="button" class="cc-t${zerog.on() ? " on" : ""}" data-cc="zerog" aria-pressed="${zerog.on()}">${svg("orbit")}<b>Zero-G</b><span>${zerog.on() ? "floating" : "off"}</span></button>
      </div>
      <div class="cc-row">
        <button type="button" data-cc="tour">▶ Take the tour</button>
        <button type="button" data-cc="ach">Achievements ${achUnlocked().length}/${ACHS.length}</button>
        <button type="button" data-cc="monitor">System Monitor</button>
        <button type="button" data-cc="lock">Lock screen</button>
      </div>`
  }
  function closeCc() {
    if (!ccEl) return
    ccEl.remove()
    ccEl = null
    ccBtn.classList.remove("is-open")
    ccBtn.setAttribute("aria-expanded", "false")
  }
  function openCc() {
    if (ccEl) return closeCc()
    closeMenu()
    const panel = el("div", "os-cc")
    ccEl = panel
    panel.setAttribute("role", "dialog")
    panel.setAttribute("aria-label", "Control center")
    root.appendChild(panel)
    renderCc()
    ccBtn.classList.add("is-open")
    ccBtn.setAttribute("aria-expanded", "true")
    panel.addEventListener("click", (ev) => {
      const b = (ev.target as HTMLElement).closest("button") as HTMLElement | null
      if (!b) return
      const d = b.dataset
      const again = d.acc ? `[data-acc="${d.acc}"]` : d.wall ? `[data-wall="${d.wall}"]` : `[data-cc="${d.cc}"]`
      if (d.acc) setAccent(d.acc)
      else if (d.wall) setWall(d.wall as WallKind)
      else if (d.cc === "fx") setFx(fxMode() === "full" ? "lite" : "full")
      else if (d.cc === "sfx") {
        setSfx(!sfxEnabled())
        renderSound()
      } else if (d.cc === "buddy") setBuddy(!buddy.shown())
      else if (d.cc === "zerog") toggleZeroG()
      else {
        closeCc()
        if (d.cc === "tour") void tour()
        else if (d.cc === "ach") APPS.ach.open()
        else if (d.cc === "monitor") APPS.monitor.open()
        else if (d.cc === "lock") lock()
        return
      }
      renderCc()
      if (keyboardNav) (panel.querySelector(again) as HTMLElement | null)?.focus()
    })
    if (keyboardNav) (panel.querySelector("button") as HTMLElement | null)?.focus()
  }
  listen(root, "pointerdown", (ev: PointerEvent) => {
    if (ccEl && !(ev.target as HTMLElement).closest('.os-cc, [data-mb="cc"]')) closeCc()
  })

  // ------------------------------------------------------------ menus
  let menuEl: HTMLElement | null = null
  function closeMenu() {
    menuEl?.remove()
    menuEl = null
    root.querySelectorAll(".os-mb-btn.is-open").forEach((b) => {
      b.classList.remove("is-open")
      b.setAttribute("aria-expanded", "false")
    })
  }
  const openMenu = (btn: HTMLElement, html: string, onPick: (v: string) => void) => {
    if (menuEl && btn.classList.contains("is-open")) return closeMenu()
    closeMenu()
    btn.classList.add("is-open")
    btn.setAttribute("aria-expanded", "true")
    const m = el("div", "os-menu", html)
    menuEl = m
    m.setAttribute("role", "menu")
    m.querySelectorAll("button").forEach((b) => b.setAttribute("role", "menuitem"))
    m.style.left = Math.min(btn.offsetLeft, window.innerWidth - 250) + "px"
    root.appendChild(m)
    m.addEventListener("click", (ev) => {
      const b = (ev.target as HTMLElement).closest("[data-v]") as HTMLElement | null
      if (!b) return
      closeMenu()
      onPick(b.dataset.v!)
    })
    m.addEventListener("keydown", (ev) => {
      const list = [...m.querySelectorAll<HTMLElement>("button")]
      const i = list.indexOf(document.activeElement as HTMLElement)
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault()
        const n = ev.key === "ArrowDown" ? (i + 1) % list.length : (i - 1 + list.length) % list.length
        list[n]?.focus()
      } else if (ev.key === "Escape" || ev.key === "Tab") {
        closeMenu()
        btn.focus()
      }
    })
    if (keyboardNav) (m.querySelector("button") as HTMLElement | null)?.focus()
  }
  listen(root, "pointerdown", (ev: PointerEvent) => {
    if (menuEl && !(ev.target as HTMLElement).closest(".os-menu,.os-mb-btn")) closeMenu()
  })
  const mbAction = (v: string) => {
    if (v.startsWith("note:")) {
      const e = entryBySlug(v.slice(5))
      if (e) openReader(e)
    } else if (v.startsWith("app:")) APPS[v.slice(4)]?.open()
    else if (v === "classic") opts.openClassic()
    else if (v === "console") opts.openConsole()
    else if (v === "restart") restart()
    else if (v === "lock") lock()
    else if (v === "search") openSpot()
    else if (v === "install") void install()
    else if (v.startsWith("wall:")) setWall(v.slice(5) as WallKind)
    else if (v === "tour") void tour()
    else if (v === "zerog") toggleZeroG()
    else if (v === "tile") tileAll()
    else if (v === "overview") overview()
    else if (v === "minall") visibleWins().forEach((w) => minimizeWin(w))
    else if (v === "closeall") [...wins.values()].forEach((w) => closeWin(w))
    else if (v === "fx") {
      setFx(fxMode() === "full" ? "lite" : "full")
      toast("keys", `Effects: ${fxMode()}`, fxMode() === "lite" ? "Blur, glow and constant animation are off." : "Full effects are back on.")
    } else if (v === "sfx") {
      setSfx(!sfxEnabled())
      renderSound()
    }
  }
  root.querySelector(".os-menubar")!.addEventListener("click", (ev) => {
    const b = (ev.target as HTMLElement).closest("[data-mb]") as HTMLElement | null
    if (!b) return
    const k = b.dataset.mb
    if (k === "logo")
      openMenu(
        b,
        `<button type="button" data-v="app:about">About this CV</button>
         <button type="button" data-v="app:cv">Quick CV <kbd>printable</kbd></button>
         <button type="button" data-v="app:terminal">Terminal <kbd>\`</kbd></button>
         <button type="button" data-v="search">Search <kbd>Ctrl K</kbd></button>
         <button type="button" data-v="app:keys">Keyboard shortcuts <kbd>?</kbd></button>
         ${isStandalone() ? "" : `<button type="button" data-v="install">Install DK-OS as an app</button>`}
         <hr/><button type="button" data-v="fx">Effects <kbd>${fxMode()}</kbd></button>
         <button type="button" data-v="sfx">Sound <kbd>${sfxEnabled() ? "on" : "off"}</kbd></button>
         <hr/><button type="button" data-v="console">Switch to the text console</button>
         <button type="button" data-v="classic">Classic site</button>
         <button type="button" data-v="restart">Restart <kbd>boot menu</kbd></button>
         <button type="button" data-v="lock">Lock screen</button>`,
        mbAction,
      )
    else if (k === "window")
      openMenu(
        b,
        `<button type="button" data-v="tile">Tile windows <kbd>t</kbd></button>
         <button type="button" data-v="overview">Overview <kbd>o</kbd></button>
         <hr/><button type="button" data-v="minall">Minimise all</button>
         <button type="button" data-v="closeall">Close all</button>`,
        mbAction,
      )
    else if (k === "cv") {
      pendingOrigin = b.getBoundingClientRect()
      APPS.cv.open()
    } else if (k === "sound") {
      setSfx(!sfxEnabled())
      renderSound()
    }
    else if (k === "notes") {
      const groups = new Map<string, Entry[]>()
      fs.entries.forEach((e) => {
        const g = dirPath(e.dir)
        if (!groups.has(g)) groups.set(g, [])
        groups.get(g)!.push(e)
      })
      openMenu(
        b,
        [...groups.entries()]
          .sort((a, b2) => a[0].localeCompare(b2[0]))
          .map(([g, list]) => `<div class="os-menu-h">${esc(g)}</div>` + list.sort((a, b2) => a.title.localeCompare(b2.title)).map((e) => `<button type="button" data-v="note:${esc(e.slug)}">${esc(e.title)}</button>`).join(""))
          .join("") || `<div class="os-menu-h">loading notes…</div>`,
        mbAction,
      )
    } else if (k === "go")
      openMenu(
        b,
        Object.entries(APPS)
          .map(([key, a]) => `<button type="button" data-v="app:${key}">${a.name}</button>`)
          .join(""),
        mbAction,
      )
    else if (k === "search") openSpot()
    else if (k === "cc") openCc()
    else if (k === "ach") {
      pendingOrigin = b.getBoundingClientRect()
      APPS.ach.open()
    } else if (k === "classic") opts.openClassic()
  })

  // ------------------------------------------------------------ desktop menu, lasso, glass light
  const openMenuAt = (x: number, y: number, html: string, onPick: (v: string) => void) => {
    closeMenu()
    const m = el("div", "os-menu os-ctx", html)
    menuEl = m
    m.setAttribute("role", "menu")
    m.querySelectorAll("button").forEach((b) => b.setAttribute("role", "menuitem"))
    root.appendChild(m)
    const mw = m.offsetWidth
    const mh = m.offsetHeight
    m.style.left = Math.max(6, Math.min(x, window.innerWidth - mw - 6)) + "px"
    m.style.top = Math.max(6, Math.min(y, window.innerHeight - mh - 6)) + "px"
    m.addEventListener("click", (ev) => {
      const b = (ev.target as HTMLElement).closest("[data-v]") as HTMLElement | null
      if (!b) return
      closeMenu()
      onPick(b.dataset.v!)
    })
    m.addEventListener("keydown", (ev) => {
      const list = [...m.querySelectorAll<HTMLElement>("button")]
      const i = list.indexOf(document.activeElement as HTMLElement)
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault()
        list[ev.key === "ArrowDown" ? (i + 1) % list.length : (i - 1 + list.length) % list.length]?.focus()
      } else if (ev.key === "Escape") closeMenu()
    })
    if (keyboardNav) (m.querySelector("button") as HTMLElement | null)?.focus()
  }
  const isDesktopTarget = (t: HTMLElement) =>
    t === root || t.classList.contains("os-wall") || t.classList.contains("os-desk") || t.classList.contains("os-windows")
  listen(root, "contextmenu", (ev: MouseEvent) => {
    const t = ev.target as HTMLElement
    const icon = t.closest(".os-icon") as HTMLElement | null
    if (!icon && !isDesktopTarget(t)) return
    ev.preventDefault()
    if (icon) {
      const k = icon.dataset.app!
      openMenuAt(ev.clientX, ev.clientY, `<button type="button" data-v="app:${k}">Open ${esc(DESK_LABEL[k] ?? APPS[k]?.name ?? k)}</button>`, mbAction)
      return
    }
    const cur = wall.kind()
    const dot = (k: WallKind) => `<i class="ctx-dot${cur === k ? " on" : ""}"></i>`
    openMenuAt(
      ev.clientX,
      ev.clientY,
      `<div class="os-menu-h">wallpaper</div>
       <button type="button" data-v="wall:globe"><span>${dot("globe")}Globe</span><kbd>drag · click</kbd></button>
       <button type="button" data-v="wall:aurora"><span>${dot("aurora")}Aurora</span></button>
       <button type="button" data-v="wall:warp"><span>${dot("warp")}Warp</span></button>
       <button type="button" data-v="wall:flow"><span>${dot("flow")}Flow</span><kbd>move · click</kbd></button>
       <hr/><button type="button" data-v="tour">Take the tour with DK-01</button>
       <button type="button" data-v="app:story">Play the DK-01 story</button>
       <button type="button" data-v="app:patch">Play Patch Panel</button>
       <button type="button" data-v="zerog">${zerog.on() ? "Switch gravity back on" : "Zero-G: float the icons"}</button>
       <hr/><button type="button" data-v="app:terminal">Open terminal <kbd>\`</kbd></button>
       <button type="button" data-v="tile">Tile windows <kbd>t</kbd></button>
       <button type="button" data-v="overview">Overview <kbd>o</kbd></button>
       <hr/><button type="button" data-v="fx">Effects <kbd>${fxMode()}</kbd></button>
       <button type="button" data-v="lock">Lock screen</button>`,
      mbAction,
    )
  })

  let lasso: { x: number; y: number; id: number; box: HTMLElement } | null = null
  listen(root, "pointerdown", (ev: PointerEvent) => {
    const t = ev.target as HTMLElement
    if (ev.button !== 0 || isPhone() || overviewOn || !isDesktopTarget(t)) return
    if (t.classList.contains("os-wall") && wall.hitGlobe(ev.clientX, ev.clientY)) return
    lasso = { x: ev.clientX, y: ev.clientY, id: ev.pointerId, box: el("div", "os-lasso") }
  })
  listen(window, "pointermove", (ev: PointerEvent) => {
    if (!lasso || ev.pointerId !== lasso.id) return
    const x0 = Math.min(lasso.x, ev.clientX)
    const y0 = Math.min(lasso.y, ev.clientY)
    const x1 = Math.max(lasso.x, ev.clientX)
    const y1 = Math.max(lasso.y, ev.clientY)
    if (!lasso.box.isConnected) {
      if (x1 - x0 + y1 - y0 < 8) return
      root.appendChild(lasso.box)
    }
    Object.assign(lasso.box.style, { left: x0 + "px", top: y0 + "px", width: x1 - x0 + "px", height: y1 - y0 + "px" })
    desk.querySelectorAll<HTMLElement>(".os-icon").forEach((ic) => {
      const r = ic.getBoundingClientRect()
      ic.classList.toggle("is-sel", r.right > x0 && r.left < x1 && r.bottom > y0 && r.top < y1)
    })
  })
  listen(window, "pointerup", () => {
    if (!lasso) return
    lasso.box.remove()
    lasso = null
  })

  listen(
    winLayer,
    "pointermove",
    (e: PointerEvent) => {
      if (isLite()) return
      const wEl = (e.target as HTMLElement).closest(".os-win") as HTMLElement | null
      if (!wEl) return
      const r = wEl.getBoundingClientRect()
      wEl.style.setProperty("--wx", e.clientX - r.left + "px")
      wEl.style.setProperty("--wy", e.clientY - r.top + "px")
    },
    { passive: true },
  )

  // ------------------------------------------------------------ spotlight
  let spot: HTMLElement | null = null
  const closeSpot = () => {
    spot?.remove()
    spot = null
  }
  function openSpot() {
    award("search")
    if (spot) return
    closeMenu()
    spot = el(
      "div",
      "os-spot",
      `<div class="os-spot-box" role="dialog" aria-label="Search"><div class="os-spot-in">${svg("search")}<input type="text" placeholder="Search apps, notes, commands…" aria-label="Search" /><kbd>esc</kbd></div><div class="os-spot-list os-scroll"></div></div>`,
    )
    root.appendChild(spot)
    const input = spot.querySelector("input") as HTMLInputElement
    const list = spot.querySelector(".os-spot-list") as HTMLElement
    let items2: { html: string; run: () => void }[] = []
    let idx = 0
    const render = () => {
      const q = input.value.trim().toLowerCase()
      const apps = Object.entries(APPS).filter(([k, a]) => !q || a.name.toLowerCase().includes(q) || k.includes(q))
      const notes = q ? searchEntries(q, 6) : fs.entries.slice(0, 5).map((entry) => ({ entry, snippet: "" }))
      items2 = []
      let html = ""
      if (apps.length) {
        html += `<div class="os-spot-h">apps</div>`
        apps.forEach(([k, a]) => {
          const i = items2.length
          items2.push({ html: "", run: () => a.open() })
          html += `<button class="os-spot-item" type="button" data-i="${i}">${tile(k, "md")}<span class="tx"><b>${a.name}</b><small>application</small></span><span class="ret">↵ open</span></button>`
        })
      }
      if (notes.length) {
        html += `<div class="os-spot-h">notes</div>`
        notes.forEach((n) => {
          const i = items2.length
          items2.push({ html: "", run: () => openReader(n.entry) })
          html += `<button class="os-spot-item" type="button" data-i="${i}">${tile("note", "md")}<span class="tx"><b>${esc(n.entry.title)}</b><small>${n.snippet || esc(entryPath(n.entry))}</small></span><span class="ret">↵ read</span></button>`
        })
      }
      if (q) {
        const i = items2.length
        items2.push({ html: "", run: () => openTerminal(input.value.trim()) })
        html += `<div class="os-spot-h">terminal</div><button class="os-spot-item" type="button" data-i="${i}">${tile("terminal", "md")}<span class="tx"><b>${esc(input.value.trim())}</b><small>run in terminal</small></span><span class="ret">↵ run</span></button>`
      }
      list.innerHTML = html || `<div class="os-spot-h">nothing found</div>`
      idx = Math.min(idx, Math.max(0, items2.length - 1))
      mark()
    }
    const mark = () => list.querySelectorAll(".os-spot-item").forEach((b, i) => b.classList.toggle("on", i === idx))
    const pick = (i: number) => {
      const it = items2[i]
      closeSpot()
      it?.run()
    }
    input.addEventListener("input", () => {
      idx = 0
      render()
    })
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault()
        idx = Math.min(items2.length - 1, idx + 1)
        mark()
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        idx = Math.max(0, idx - 1)
        mark()
      } else if (e.key === "Enter") {
        e.preventDefault()
        pick(idx)
      } else if (e.key === "Escape") closeSpot()
    })
    list.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("[data-i]") as HTMLElement | null
      if (b) pick(Number(b.dataset.i))
    })
    spot.addEventListener("pointerdown", (e) => {
      if (e.target === spot) closeSpot()
    })
    loadIndex().then(render)
    render()
    setTimeout(() => input.focus(), 30)
  }

  // ------------------------------------------------------------ keyboard
  const typing = (t: EventTarget | null) =>
    t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)
  const konami = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"]
  let kpos = 0
  listen(window, "keydown", (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault()
      spot ? closeSpot() : openSpot()
      return
    }
    if (e.key === "Escape") {
      if (overviewOn) overview(false)
      else if (spot) closeSpot()
      else if (menuEl) closeMenu()
      else if (ccEl) closeCc()
      return
    }
    if (typing(e.target) || root.querySelector(".os-boot, .os-login")) return
    if (e.key === "`") {
      e.preventDefault()
      openTerminal()
      return
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      const k = e.key
      if (k === "t" || k === "o" || k === "?" || k === "/") {
        e.preventDefault()
        if (k === "t") tileAll()
        else if (k === "o") overview()
        else if (k === "?") APPS.keys.open()
        else openSpot()
        return
      }
    }
    kpos = e.key === konami[kpos] ? kpos + 1 : e.key === konami[0] ? 1 : 0
    if (kpos === konami.length) {
      kpos = 0
      matrix()
      award("konami")
    }
  })

  listen(window, "resize", () => {
    const phone = isPhone()
    root.classList.toggle("is-phone", phone)
    if (phone) {
      if (overviewOn) overview(false)
      wins.forEach((w) => fitPhone(w))
    }
    layoutPhone()
    tick()
  })

  // ------------------------------------------------------------ easter egg
  function matrix() {
    if (root.querySelector(".os-matrix") || opts.reduceMotion) return
    const c = el("canvas", "os-matrix") as HTMLCanvasElement
    root.appendChild(c)
    const cx = c.getContext("2d")!
    c.width = window.innerWidth
    c.height = window.innerHeight
    const cols = Math.floor(c.width / 16)
    const drops = Array.from({ length: cols }, () => Math.random() * -40)
    const chars = "アイウエオカキクケコサシスセソ0123456789DKOS<>/$#"
    let n = 0
    requestAnimationFrame(() => c.classList.add("on"))
    const id = window.setInterval(() => {
      cx.fillStyle = "rgba(2,4,8,0.12)"
      cx.fillRect(0, 0, c.width, c.height)
      cx.font = "15px 'JetBrains Mono', monospace"
      drops.forEach((y, i) => {
        cx.fillStyle = Math.random() < 0.06 ? "#eafff5" : "#2ef2a0"
        cx.fillText(chars[Math.floor(Math.random() * chars.length)], i * 16, y * 16)
        drops[i] = y * 16 > c.height && Math.random() > 0.975 ? 0 : y + 1
      })
      if (++n > 260) {
        clearInterval(id)
        c.classList.remove("on")
        setTimeout(() => c.remove(), 700)
      }
    }, 33)
    cleanups.push(() => clearInterval(id))
  }

  // ------------------------------------------------------------ boot / login / lock
  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
  let skipBoot: (() => void) | null = null

  const showLogin = (auto: boolean): Promise<void> =>
    new Promise((resolve) => {
      const lg = el(
        "div",
        "os-login",
        `<div class="lg-top"><div class="lg-clock" data-lg-clock></div><div class="lg-date" data-lg-date></div></div>
         <div class="lg-card"><div class="lg-ava"><span>DK</span></div><div class="lg-name">${OWNER_NAME}</div><div class="lg-sub">${HOST} · cv server</div>
         <button class="lg-field" type="button" aria-label="Log in as guest"><span class="u">${USER}</span><span class="pw"></span><span class="go">→</span></button>
         <div class="lg-msg"></div></div>`,
      )
      root.appendChild(lg)
      const pw = lg.querySelector(".pw") as HTMLElement
      const msg = lg.querySelector(".lg-msg") as HTMLElement
      const clockEl2 = lg.querySelector("[data-lg-clock]") as HTMLElement
      const dateEl = lg.querySelector("[data-lg-date]") as HTMLElement
      const tickLock = () => {
        const d = new Date()
        clockEl2.textContent = d.toTimeString().slice(0, 5)
        dateEl.textContent = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })
      }
      tickLock()
      const lockClock = window.setInterval(tickLock, 1000)
      cleanups.push(() => clearInterval(lockClock))
      let done = false
      const finish = () => {
        if (done) return
        done = true
        clearInterval(lockClock)
        msg.textContent = "access granted · welcome, guest"
        setTimeout(() => {
          lg.classList.add("out")
          setTimeout(() => lg.remove(), 700)
          resolve()
        }, auto ? 380 : 200)
      }
      lg.addEventListener("click", finish)
      skipBoot = () => {
        clearInterval(lockClock)
        lg.remove()
        if (!done) {
          done = true
          resolve()
        }
      }
      if (auto) {
        let i = 0
        const typeDot = () => {
          if (done) return
          pw.textContent += "•"
          play("key")
          if (++i < 8) setTimeout(typeDot, 45 + Math.random() * 40)
          else setTimeout(finish, 200)
        }
        setTimeout(typeDot, 300)
      } else msg.textContent = "click to unlock"
    })

  const bootSequence = async () => {
    const boot = el("div", "os-boot")
    boot.innerHTML = `<div class="bt-log"></div><div class="bt-logo"><div class="os-art">${ART}</div><div class="name">DK-OS</div><div class="bt-bar"><i></i></div></div><button class="bt-skip" type="button">skip ›</button>`
    root.appendChild(boot)
    const logEl = boot.querySelector(".bt-log") as HTMLElement
    let skipped = false
    const skip = () => {
      if (skipped) return
      skipped = true
      window.removeEventListener("keydown", keySkip)
      boot.remove()
      skipBoot?.()
    }
    boot.querySelector(".bt-skip")!.addEventListener("click", skip)
    function keySkip(e: KeyboardEvent) {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") skip()
    }
    window.addEventListener("keydown", keySkip)
    const line = (html: string) => {
      const d = el("div", "", html)
      logEl.appendChild(d)
      while (logEl.children.length > 40) logEl.firstChild?.remove()
    }
    const ok = (t: string) => line(`[<span class="ok">  OK  </span>] ${t}`)
    const k = () => `<span class="dim">[${(performance.now() / 1000).toFixed(6).padStart(12, " ")}]</span>`
    const kern = [
      `${k()} Linux version 6.18.0-cv (donat@${HOST}) #2026 SMP`,
      `${k()} Command line: root=/dev/notes ro quiet splash`,
      `${k()} /dev/notes: ${noteCount() || "?"} published markdown files`,
      `${k()} systemd[1]: Detected architecture x86-64.`,
    ]
    for (const t of kern) {
      if (skipped) return
      line(t)
      await sleep(45)
    }
    const units = [
      "Mounted <b>/home/donat</b>",
      "Started <b>sshd.service</b> (root login off, 3 auth tries)",
      "Started <b>fail2ban.service</b>",
      "Started <b>aide-check.timer</b> (daily integrity check)",
      "Started <b>rkhunter.service</b>",
      "Started <b>backup.timer</b> (/backup, daily)",
      "Reached target <b>network-online.target</b> (Kosovo)",
      "Started <b>portfolio.service</b>",
    ]
    for (const u of units) {
      if (skipped) return
      ok(u)
      await sleep(55 + Math.random() * 45)
    }
    if (skipped) return
    await sleep(120)
    logEl.style.transition = "opacity 0.3s ease"
    logEl.style.opacity = "0"
    const logo = boot.querySelector(".bt-logo") as HTMLElement
    logo.classList.add("on")
    await sleep(60)
    ;(boot.querySelector(".bt-bar i") as HTMLElement).style.width = "100%"
    await sleep(800)
    if (skipped) return
    window.removeEventListener("keydown", keySkip)
    const loginP = showLogin(true)
    boot.classList.add("fade")
    setTimeout(() => boot.remove(), 650)
    await loginP
  }

  function lock() {
    wins.forEach((w) => w.el.style.setProperty("filter", "blur(2px)"))
    showLogin(false).then(() => wins.forEach((w) => w.el.style.removeProperty("filter")))
  }

  function restart() {
    root.classList.remove("is-live")
    setTimeout(() => opts.reboot(), 250)
  }

  const goLive = () => {
    root.classList.add("is-live")
    layoutPhone()
    // DK-01 drops onto the dock and says hello once per session
    if (buddyWanted())
      later(() => {
        buddy.show(true, true)
        let greeted = false
        try {
          greeted = sessionStorage.getItem("dk-buddy-hi") === "1"
          sessionStorage.setItem("dk-buddy-hi", "1")
        } catch {}
        if (!greeted) later(() => buddy.say("Hi! I'm DK-01. Click me for a quick tour.", 6500), 1500)
      }, 1300)
    later(() => award("boot"), 7500)
    const L = layerSize()
    const first = opts.initialApp && APPS[opts.initialApp] ? opts.initialApp : ""
    if (first) later(() => APPS[first].open(), 220)
    else if (!isPhone()) {
      later(() => openAbout(), 260)
      later(() => {
        toast(
          "oncall",
          "On-Call",
          "The pager is armed. Take the shift and fix a broken server with real Linux commands.",
          () => APPS.oncall.open(),
          9000,
        )
        dockItemFor("oncall")?.classList.add("bounce")
      }, 1600)
      if (L.w >= 1500) later(() => openSoc(), 900)
    }
    if (!fxChosenByUser() && fxMode() === "full" && !opts.reduceMotion)
      later(async () => {
        const slow = (f: number) => f > 0 && f < 30
        const first = await probeFps(2000)
        if (destroyed || !slow(first)) return
        const second = await probeFps(2000)
        if (destroyed || !slow(second) || fxMode() === "lite") return
        setFx("lite", false)
        toast(
          "keys",
          "Lite mode on",
          `This device drew about ${Math.round(second)} frames per second, so blur and constant animation are off. The DK-OS menu switches them back.`,
        )
      }, 4500)
  }

  async function start() {
    if (opts.boot === "short" && !opts.reduceMotion) {
      await loadIndex().catch(() => {})
      await bootSequence()
    } else loadIndex().catch(() => {})
    if (!destroyed) goLive()
  }

  start()

  return {
    openApp: (app: string) => {
      if (!APPS[app]) return
      if (root.classList.contains("is-live")) APPS[app].open()
      else later(() => APPS[app].open(), 400)
    },
    destroy: () => {
      destroyed = true
      cleanups.forEach((fn) => fn())
      wins.forEach((w) => w.destroy?.())
      wins.clear()
      root.remove()
      document.documentElement.classList.remove("dkos-on")
    },
  }
}
