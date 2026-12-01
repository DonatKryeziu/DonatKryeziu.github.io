// DK-BOOT: a GRUB-style boot menu shown on the first visit of a session. The visitor
// picks how to read the CV: the desktop, the server console, the quick CV or the
// classic pages. The default entry starts by itself after a short countdown.

import { HOST, el, esc } from "./cvshell"
import { play } from "./dkos-fx"

export interface BootEntry {
  id: string
  title: string
  hint: string
  desc: string
}

export function showBootMenu(o: {
  entries: BootEntry[]
  timeout: number
  reduceMotion: boolean
  onPick: (id: string) => void
}): { destroy: () => void } {
  ensureStyle()
  const touch = window.matchMedia("(pointer: coarse)").matches
  const root = el("div")
  root.id = "dk-grub"
  root.setAttribute("role", "dialog")
  root.setAttribute("aria-modal", "true")
  root.setAttribute("aria-label", "Choose how to view this CV")
  root.innerHTML = `
    <div class="gr-screen">
      <div class="gr-top"><span>DK-BOOT 2.6</span><span>${esc(HOST)} · x86_64</span></div>
      <div class="gr-box" role="listbox" aria-label="Boot entries">
        ${o.entries
          .map(
            (e, i) => `<button type="button" class="gr-item" role="option" aria-selected="false" data-i="${i}">
              <span class="gr-n">${i + 1}</span><span class="gr-t">${esc(e.title)}</span><span class="gr-h">${esc(e.hint)}</span></button>`,
          )
          .join("")}
      </div>
      <div class="gr-desc" aria-live="polite"></div>
      <div class="gr-help">
        <p>${touch ? "Tap an entry to start it." : "Use the <kbd>↑</kbd> <kbd>↓</kbd> keys and <kbd>Enter</kbd>, press <kbd>1</kbd>–<kbd>4</kbd>, or click."}</p>
        <p class="gr-count"></p>
      </div>
    </div>`
  document.documentElement.appendChild(root)
  document.documentElement.classList.add("dk-grub-on")

  const items = [...root.querySelectorAll<HTMLElement>(".gr-item")]
  const desc = root.querySelector(".gr-desc") as HTMLElement
  const count = root.querySelector(".gr-count") as HTMLElement
  let sel = 0
  let left = o.timeout
  let counting = true
  let done = false

  const mark = (focus = false) => {
    items.forEach((b, i) => {
      b.classList.toggle("on", i === sel)
      b.setAttribute("aria-selected", String(i === sel))
    })
    desc.textContent = o.entries[sel].desc
    if (focus) items[sel].focus({ preventScroll: true })
  }
  const renderCount = () => {
    count.textContent = counting
      ? `The highlighted entry starts automatically in ${left}s.`
      : touch
        ? ""
        : "Press Enter to start the highlighted entry."
  }
  const stopCount = () => {
    if (!counting) return
    counting = false
    renderCount()
  }
  const pick = (i: number) => {
    if (done) return
    done = true
    clearInterval(timer)
    sel = i
    mark()
    play("boot")
    const e = o.entries[i]
    root.classList.add("is-booting")
    const box = root.querySelector(".gr-screen") as HTMLElement
    box.innerHTML = `<div class="gr-booting">Booting \`${esc(e.title)}'<span class="gr-cur"></span></div>`
    setTimeout(() => o.onPick(e.id), o.reduceMotion ? 0 : 420)
  }

  const timer = window.setInterval(() => {
    if (!counting || done) return
    left--
    renderCount()
    if (left <= 0) pick(sel)
  }, 1000)

  const onKey = (e: KeyboardEvent) => {
    if (done) return
    const k = e.key
    if (k === "ArrowDown" || k === "ArrowUp" || k === "Home" || k === "End") {
      e.preventDefault()
      stopCount()
      if (k === "ArrowDown") sel = (sel + 1) % items.length
      else if (k === "ArrowUp") sel = (sel - 1 + items.length) % items.length
      else sel = k === "Home" ? 0 : items.length - 1
      play("click")
      mark(true)
    } else if (k === "Enter" || k === " ") {
      e.preventDefault()
      pick(sel)
    } else if (/^[1-9]$/.test(k) && Number(k) <= items.length) {
      e.preventDefault()
      pick(Number(k) - 1)
    } else if (k === "Tab") stopCount()
  }
  window.addEventListener("keydown", onKey, true)
  items.forEach((b, i) => {
    b.addEventListener("click", () => pick(i))
    b.addEventListener("pointerenter", (ev) => {
      if ((ev as PointerEvent).pointerType !== "mouse" || done) return
      stopCount()
      sel = i
      mark()
    })
  })
  mark(true)
  renderCount()

  return {
    destroy: () => {
      clearInterval(timer)
      window.removeEventListener("keydown", onKey, true)
      root.remove()
      document.documentElement.classList.remove("dk-grub-on")
    },
  }
}

const GRUB_CSS = String.raw`
#dk-grub { position: fixed; inset: 0; z-index: 10010; background: #020305; color: #b8c4d4; font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 14px; line-height: 1.5; display: flex; align-items: center; justify-content: center; padding: 20px 16px; }
#dk-grub::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(to bottom, rgba(0,0,0,0.3) 0 1px, transparent 1px 3px), radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.7) 100%); }
html.dk-grub-on, html.dk-grub-on body { overflow: hidden !important; }
html.dk-grub-on #dk-status, html.dk-grub-on #dk-launch { display: none !important; }
#dk-grub .gr-screen { width: min(760px, 100%); display: flex; flex-direction: column; gap: 18px; animation: gr-in 0.35s ease both; }
#dk-grub .gr-top { display: flex; justify-content: space-between; gap: 12px; color: #6f7f94; font-size: 12px; letter-spacing: 0.04em; }
#dk-grub .gr-top span:first-child { color: #e6edf6; font-weight: 700; letter-spacing: 0.12em; }
#dk-grub .gr-box { border: 1px solid #8c9bb0; padding: 6px; display: flex; flex-direction: column; gap: 2px; box-shadow: 0 0 0 1px #020305, 0 0 0 2px rgba(140,155,176,0.35); }
#dk-grub .gr-item { all: unset; box-sizing: border-box; display: flex; align-items: baseline; gap: 14px; padding: 7px 12px; cursor: pointer; color: #c9d3e0; }
#dk-grub .gr-item .gr-n { color: #56657a; width: 1ch; }
#dk-grub .gr-item .gr-t { flex: 1; min-width: 0; }
#dk-grub .gr-item .gr-h { color: #6f7f94; font-size: 12px; text-align: right; }
#dk-grub .gr-item.on { background: #2ef2a0; color: #02140b; }
#dk-grub .gr-item.on .gr-n, #dk-grub .gr-item.on .gr-h { color: #0b4d34; }
#dk-grub .gr-item:focus-visible { outline: 2px solid #4cc9ff; outline-offset: 1px; }
#dk-grub .gr-desc { min-height: 3em; color: #9fb0c6; padding: 0 2px; }
#dk-grub .gr-help { color: #6f7f94; font-size: 12.5px; padding: 0 2px; }
#dk-grub .gr-help p { margin: 0 0 4px; }
#dk-grub .gr-count { color: #b8c4d4; }
#dk-grub kbd { font: inherit; border: 1px solid #3a475a; border-radius: 4px; padding: 0 5px; color: #c9d3e0; }
#dk-grub .gr-booting { color: #e6edf6; }
#dk-grub .gr-cur { display: inline-block; width: 0.6em; height: 1.05em; margin-left: 4px; transform: translateY(0.18em); background: #e6edf6; animation: gr-blink 0.8s steps(1) infinite; }
@keyframes gr-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes gr-blink { 50% { opacity: 0; } }
@media (max-width: 640px) {
  #dk-grub { font-size: 13px; align-items: flex-start; padding-top: 12vh; }
  #dk-grub .gr-item { flex-wrap: wrap; padding: 12px 12px; row-gap: 2px; }
  #dk-grub .gr-item .gr-h { width: 100%; text-align: left; padding-left: calc(1ch + 14px); }
}
@media (prefers-reduced-motion: reduce) { #dk-grub * { animation: none !important; } }
`

function ensureStyle() {
  if (document.getElementById("dk-grub-style")) return
  const st = document.createElement("style")
  st.id = "dk-grub-style"
  st.setAttribute("data-persist", "")
  st.textContent = GRUB_CSS
  document.head.appendChild(st)
}
