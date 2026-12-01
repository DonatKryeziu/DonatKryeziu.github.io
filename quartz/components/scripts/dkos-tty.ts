// cv-server console: the "server" way to read the CV. A full-screen text terminal with a
// boot log, a login, a message of the day and the same shell as DK-OS. `startx` boots the
// desktop, `cv` opens the one-page CV.

import { ART, HOST, OWNER_NAME, USER, Entry, createShell, el, esc, loadIndex, noteCount } from "./cvshell"
import { play } from "./dkos-fx"
import { installHelp, isStandalone, promptInstall } from "./dkos-app"

export interface TtyOptions {
  boot: "full" | "none"
  reduceMotion: boolean
  onStartx: (app?: string) => void
  onCv: () => void
  onClassic: () => void
  onReboot: () => void
  openNote: (slug: string) => void
}

const LAST_KEY = "dk-last-login"

function stamp(d: Date): string {
  const day = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
  return `${day} ${d.toTimeString().slice(0, 8)} ${d.getFullYear()}`
}

export function mountTTY(o: TtyOptions): { destroy: () => void } {
  ensureStyle()
  const root = el("div")
  root.id = "dk-tty"
  root.setAttribute("role", "region")
  root.setAttribute("aria-label", `${HOST} text console`)
  root.innerHTML = `
    <div class="tty-crt">
      <div class="tty-scroll">
        <div class="tty-out dk-t-out" aria-live="polite"></div>
        <label class="tty-in" hidden><span class="tty-prompt"></span><input type="text" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Command" /></label>
      </div>
    </div>
    <div class="tty-bar"><span class="b1">[${HOST}]</span><span class="b2">0:bash*</span><span class="sp"></span><span class="hint">startx = desktop · cv = one-page CV · help</span><span class="clk"></span></div>`
  document.documentElement.appendChild(root)
  document.documentElement.classList.add("dk-tty-on")

  const scroller = root.querySelector(".tty-scroll") as HTMLElement
  const out = root.querySelector(".tty-out") as HTMLElement
  const inLine = root.querySelector(".tty-in") as HTMLElement
  const input = root.querySelector("input") as HTMLInputElement
  const prompt = root.querySelector(".tty-prompt") as HTMLElement
  const clk = root.querySelector(".clk") as HTMLElement
  let destroyed = false
  const timers: number[] = []
  const wait = (ms: number) =>
    new Promise<void>((r) => {
      timers.push(window.setTimeout(r, o.reduceMotion ? 0 : ms))
    })
  const mo = new MutationObserver(() => (scroller.scrollTop = scroller.scrollHeight))
  mo.observe(out, { childList: true, subtree: true })
  const tick = () => {
    const d = new Date()
    clk.textContent = `${d.toTimeString().slice(0, 5)} ${d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}`
  }
  tick()
  const clkId = window.setInterval(tick, 15000)

  const line = (html: string, cls = "") => {
    const d = el("div", cls, html)
    out.appendChild(d)
    return d
  }

  const crtOff = (then: () => void) => {
    if (o.reduceMotion) return then()
    root.classList.add("tty-off")
    timers.push(window.setTimeout(then, 560))
  }

  const sh = createShell(out, input, prompt, {
    openEntry: (e: Entry) => o.openNote(e.slug),
    close: () => logout(),
    extra: {
      startx: {
        desc: "start the DK-OS desktop",
        run: async (_a, s) => {
          s.print(`<span class="dk-c-dim">xinit: starting the DK-OS session on display :0</span>`)
          await wait(260)
          crtOff(() => o.onStartx())
        },
      },
      cv: { desc: "open the one-page CV", run: () => o.onCv() },
      lab: {
        desc: "defend the server yourself (desktop app)",
        run: async (_a, s) => {
          s.print(`<span class="dk-c-dim">the lab is graphical, starting the desktop…</span>`)
          await wait(200)
          crtOff(() => o.onStartx("lab"))
        },
      },
      oncall: {
        desc: "take the on-call shift: fix a broken server (desktop app)",
        run: async (_a, s) => {
          s.print(`<span class="dk-c-dim">the pager lives on the desktop, starting it…</span>`)
          await wait(200)
          crtOff(() => o.onStartx("oncall"))
        },
      },
      install: {
        desc: "install DK-OS as an app on this device",
        run: async (_a, s) => {
          if (isStandalone()) return void s.print(`<span class="dk-c-mint">already running as an installed app</span>`)
          const r = await promptInstall()
          if (r === "unavailable") s.print(esc(installHelp()))
          else s.print(r === "accepted" ? `<span class="dk-c-mint">installed: open DK-OS from your desktop or Start menu</span>` : `<span class="dk-c-dim">install cancelled</span>`)
        },
      },
      story: {
        desc: "watch or play the DK-01 story, about 7 minutes (desktop app)",
        run: async (_a, s) => {
          s.print(`<span class="dk-c-dim">the story is animated, starting the desktop…</span>`)
          await wait(200)
          crtOff(() => o.onStartx("story"))
        },
      },
      soc: {
        desc: "watch the ICDC replay (desktop app)",
        run: async (_a, s) => {
          s.print(`<span class="dk-c-dim">the replay is graphical, starting the desktop…</span>`)
          await wait(200)
          crtOff(() => o.onStartx("soc"))
        },
      },
      classic: { desc: "read the notes as web pages", run: () => o.onClassic() },
      motd: { desc: "show the welcome message again", run: () => motd() },
      reboot: { desc: "back to the boot menu", run: () => o.onReboot() },
      logout: { desc: "log out of this console", run: () => logout() },
    },
  })

  out.addEventListener("click", (ev) => {
    const t = (ev.target as HTMLElement).closest("[data-tty-web]") as HTMLElement | null
    if (t?.dataset.ttyWeb) o.openNote(t.dataset.ttyWeb)
  })
  root.addEventListener("click", (ev) => {
    if (!(ev.target as HTMLElement).closest("a,[data-cmd],[data-open],[data-tty-web]") && !window.getSelection()?.toString())
      input.focus({ preventScroll: true })
  })
  input.addEventListener("keydown", (ev) => {
    if (ev.key.length === 1 || ev.key === "Backspace") play("key")
  })

  function motd() {
    let last: string | null = null
    try {
      last = localStorage.getItem(LAST_KEY)
      localStorage.setItem(LAST_KEY, String(Date.now()))
    } catch {}
    line(`Welcome to DK-OS 6.18.0-cv (GNU/Linux x86_64) on <span class="dk-c-bright">${HOST}</span>`)
    line("")
    line(`<div class="dk-art-t">${ART}</div>`)
    line(`  <span class="dk-c-mint">owner   </span> ${OWNER_NAME}, CIT student at RIT Kosovo`)
    line(`  <span class="dk-c-mint">focus   </span> cloud and cybersecurity`)
    line(`  <span class="dk-c-mint">home    </span> ${noteCount() || "…"} published notes in /home/donat`)
    line(`  <span class="dk-c-mint">last op </span> ICDC 2026, Linux Defender B, Team 22`)
    line("")
    const n = Number(last)
    line(
      n > 0
        ? `<span class="dk-c-dim">Last login: ${esc(stamp(new Date(n)))} from this browser</span>`
        : `<span class="dk-c-dim">First login from this browser. Welcome.</span>`,
    )
    line(
      `Type <span class="dk-link dk-c-mint" data-cmd="help">help</span> for commands, <span class="dk-link dk-c-mint" data-cmd="startx">startx</span> for the desktop, <span class="dk-link dk-c-mint" data-cmd="cv">cv</span> for the one-page CV.`,
    )
    line("")
  }

  async function login() {
    inLine.hidden = true
    line(`DK-OS 6.18.0-cv ${HOST} tty1`)
    line("")
    const l = line(`${HOST} login: `)
    await wait(380)
    for (const ch of USER) {
      if (destroyed) return
      l.textContent += ch
      play("key")
      await wait(70 + Math.random() * 60)
    }
    await wait(160)
    line("Password: ")
    await wait(520)
    line("")
    motd()
    inLine.hidden = false
    input.focus({ preventScroll: true })
  }

  async function logout() {
    inLine.hidden = true
    line("logout")
    await wait(260)
    out.innerHTML = ""
    await login()
  }

  async function boot() {
    const units = [
      "Mounted /home/donat",
      "Started sshd.service: root login off, 3 auth tries",
      "Started fail2ban.service",
      "Started aide-check.timer: daily integrity check",
      "Started backup.timer: /backup, daily",
      "Reached target multi-user.target",
    ]
    line(`<span class="dk-c-dim">[    0.000000] Linux version 6.18.0-cv (donat@${HOST}) #2026 SMP</span>`)
    await wait(120)
    for (const u of units) {
      if (destroyed) return
      line(`[<span class="dk-c-mint">  OK  </span>] ${esc(u)}`)
      await wait(70 + Math.random() * 60)
    }
    await wait(260)
    out.innerHTML = ""
  }

  ;(async () => {
    await loadIndex().catch(() => {})
    if (o.boot === "full") await boot()
    if (destroyed) return
    await login()
  })()

  return {
    destroy: () => {
      destroyed = true
      timers.forEach((t) => clearTimeout(t))
      clearInterval(clkId)
      mo.disconnect()
      root.remove()
      document.documentElement.classList.remove("dk-tty-on")
      sh.clear()
    },
  }
}

const TTY_CSS = String.raw`
#dk-tty { position: fixed; inset: 0; z-index: 10003; display: flex; flex-direction: column; background: #000; color: #b9f5d0; font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 15px; line-height: 1.55; }
html.dk-tty-on, html.dk-tty-on body { overflow: hidden !important; }
html.dk-tty-on #dk-status, html.dk-tty-on #dk-launch, html.dk-tty-on #dk-term { display: none !important; }
#dk-tty .tty-crt { position: relative; flex: 1; min-height: 0; overflow: hidden; background: radial-gradient(ellipse at 50% 45%, #05170e 0%, #020904 65%, #000 100%); transform-origin: center; }
#dk-tty .tty-crt::before { content: ""; position: absolute; inset: 0; z-index: 2; pointer-events: none; background: repeating-linear-gradient(to bottom, rgba(0,0,0,0.3) 0 1px, transparent 1px 3px); }
#dk-tty .tty-crt::after { content: ""; position: absolute; inset: 0; z-index: 3; pointer-events: none; background: radial-gradient(ellipse at center, transparent 58%, rgba(0,0,0,0.7) 100%); animation: tty-flicker 7s infinite; }
#dk-tty .tty-scroll { position: absolute; inset: 0; overflow-y: auto; padding: 22px clamp(14px, 3vw, 34px) 34px; text-shadow: 0 0 6px rgba(46,242,160,0.35); scrollbar-width: thin; scrollbar-color: rgba(46,242,160,0.3) transparent; }
#dk-tty .tty-out.dk-t-out { flex: none; overflow: visible; padding: 0; }
#dk-tty .tty-out > div { white-space: pre-wrap; word-break: break-word; min-height: 1.55em; }
#dk-tty .tty-out .dk-preview { font-family: inherit; font-size: 14px; color: #a9e9c4; border-left: 2px solid rgba(46,242,160,0.35); padding-left: 12px; }
#dk-tty .tty-out .dk-cat { color: #c4f2d8; padding: 2px 0 4px; }
#dk-tty .dk-art-t { font-size: 13px; }
#dk-tty .tty-in { display: flex; align-items: center; gap: 8px; }
#dk-tty .tty-in[hidden] { display: none; }
#dk-tty .tty-in input { flex: 1; min-width: 0; font: inherit; color: #eafff3; background: transparent; border: none; outline: none; caret-color: #2ef2a0; text-shadow: inherit; }
#dk-tty .tty-bar { flex: none; height: 26px; display: flex; align-items: stretch; background: #2ef2a0; color: #02140b; font-size: 12px; font-weight: 600; }
#dk-tty .tty-bar > span { display: flex; align-items: center; padding: 0 10px; white-space: nowrap; }
#dk-tty .tty-bar .b1 { background: #032217; color: #2ef2a0; }
#dk-tty .tty-bar .sp { flex: 1; padding: 0; }
#dk-tty .tty-bar .hint { font-weight: 500; }
#dk-tty.tty-off .tty-crt { animation: tty-off 0.55s cubic-bezier(.7,0,.3,1) forwards; }
#dk-tty.tty-off .tty-bar { opacity: 0; transition: opacity 0.2s ease; }
@keyframes tty-off { 0% { transform: none; filter: brightness(1); } 50% { transform: scaleY(0.006); filter: brightness(3); } 100% { transform: scale(0, 0.006); filter: brightness(5); } }
@keyframes tty-flicker { 0%, 100% { opacity: 1; } 46% { opacity: 0.97; } 47% { opacity: 0.88; } 48% { opacity: 0.99; } }
html[data-fx="lite"] #dk-tty .tty-crt::after { animation: none; }
html[data-fx="lite"] #dk-tty .tty-scroll { text-shadow: none; }
@media (max-width: 640px) { #dk-tty { font-size: 13px; } #dk-tty .tty-bar .hint, #dk-tty .tty-bar .b2 { display: none; } }
@media (prefers-reduced-motion: reduce) { #dk-tty * { animation: none !important; } }
`

function ensureStyle() {
  if (document.getElementById("dk-tty-style")) return
  const st = document.createElement("style")
  st.id = "dk-tty-style"
  st.setAttribute("data-persist", "")
  st.textContent = TTY_CSS
  document.head.appendChild(st)
}
