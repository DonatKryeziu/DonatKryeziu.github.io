// Installable app support: registers the service worker (offline use), keeps the browser's
// install prompt so DK-OS can offer its own "Install app" button, and tells the page when it
// is running as an installed app.

import { basePath } from "./cvshell"

let deferred: any = null
const listeners = new Set<() => void>()
let ready = false

export function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches ||
    (navigator as any).standalone === true
  )
}

export function canPromptInstall(): boolean {
  return !!deferred
}

export function onInstallChange(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  if (!deferred) return "unavailable"
  const ev = deferred
  deferred = null
  listeners.forEach((fn) => fn())
  ev.prompt()
  const choice = await ev.userChoice.catch(() => ({ outcome: "dismissed" }))
  return choice?.outcome === "accepted" ? "accepted" : "dismissed"
}

export function installHelp(): string {
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/.test(ua)) return "On iPhone or iPad: tap Share, then Add to Home Screen."
  if (/Android/.test(ua)) return "On Android: open the browser menu (⋮) and tap Install app or Add to Home screen."
  if (/Firefox\//.test(ua)) return "Firefox on a computer cannot install web apps. Open this site in Chrome or Edge and choose Install."
  if (/Safari\//.test(ua) && !/Chrome|Chromium|Edg\//.test(ua)) return "In Safari on a Mac: File, then Add to Dock."
  return "In Chrome or Edge: click the install icon at the right end of the address bar, or open the browser menu and choose Install DK-OS."
}

export function setupApp() {
  if (ready) return
  ready = true
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault()
    deferred = e
    listeners.forEach((fn) => fn())
  })
  window.addEventListener("appinstalled", () => {
    deferred = null
    listeners.forEach((fn) => fn())
  })
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
  if ("serviceWorker" in navigator && (location.protocol === "https:" || local)) {
    const register = () => navigator.serviceWorker.register(basePath() + "/sw.js", { scope: basePath() + "/" }).catch(() => {})
    if (document.readyState === "complete") register()
    else window.addEventListener("load", register, { once: true })
  }
  document.documentElement.classList.toggle("dk-standalone", isStandalone())
}
