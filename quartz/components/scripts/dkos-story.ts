// DK-OS Story Mode: an animated story about DK-01, a robot standing in for Donat's path in
// tech, from digital school through RIT Kosovo and ICDC 2026 to what comes next. It plays
// by itself like a short film. Between scenes a mini-game unlocks the next chapter, and in
// Watch mode DK-01 plays the games itself, so the whole thing also works as a film.

import { el, esc } from "./cvshell"
import { isLite, onFx, sfxEnabled, signal, themed } from "./dkos-fx"
import { Floaters, Game, IO, Particles, Sound, Stage, World, botTop, clamp, newBot, tickBot } from "./dkos-story-kit"
import { CHAPTERS, Line, Mem, buildShots, drawEnd, drawTitle, partsAt, patchesAt } from "./dkos-story-scenes"

export interface StoryHooks {
  reduceMotion: boolean
  openApp: (app: string) => void
}

export interface StoryHandle {
  destroy: () => void
  setPaused: (p: boolean) => void
  focus: () => void
}

const SAVE_KEY = "dk-story"
const SOUND_KEY = "dk-story-sound"
const SPEED_KEY = "dk-story-speed"
// cinematic scenes run this much faster than their keyframes were written at
const PACE = 1.45
const SPEEDS = [1, 1.5, 2]
const GAME_NAMES: Record<string, string> = {
  catch: "Code Catch",
  run: "Semester Run",
  stack: "Study Stack",
  defend: "Hold the Line",
  vlan: "VLAN Switch",
  climb: "Cloud Climb",
}
const CH_WEIGHT = [30, 80, 90, 112, 135, 100, 112]

interface Save {
  reached: number
  done: number[]
}

function loadSave(): Save {
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || "null")
    if (v && typeof v.reached === "number" && Array.isArray(v.done)) return v
  } catch {}
  return { reached: 0, done: [] }
}

function storeSave(s: Save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s))
  } catch {}
}

function speedPref(): number {
  try {
    const v = Number(localStorage.getItem(SPEED_KEY))
    if (SPEEDS.includes(v)) return v
  } catch {}
  return 1
}

function soundPref(): boolean {
  try {
    const v = localStorage.getItem(SOUND_KEY)
    if (v === "1" || v === "0") return v === "1"
  } catch {}
  return sfxEnabled()
}

let grain = ""
function grainUrl(): string {
  if (grain) return grain
  const g = document.createElement("canvas")
  g.width = g.height = 128
  const x = g.getContext("2d")
  if (!x) return ""
  const img = x.createImageData(128, 128)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v
    img.data[i + 3] = 255
  }
  x.putImageData(img, 0, 0)
  grain = `url(${g.toDataURL("image/png")})`
  return grain
}

export function mountStory(host: HTMLElement, hooks: StoryHooks): StoryHandle {
  if (!document.getElementById("dkos-story-style")) {
    const s = document.createElement("style")
    s.id = "dkos-story-style"
    s.setAttribute("data-persist", "")
    s.textContent = themed(STORY_CSS)
    document.head.appendChild(s)
  }
  const shots = buildShots()
  const save = loadSave()
  const transcript = (() => {
    const sample = { pick: "linux", auto: false } as World
    let html = ""
    let ch = -1
    for (const s of shots) {
      const ls = typeof s.lines === "function" ? s.lines(sample) : s.lines ?? []
      for (const l of ls) {
        if (l.auto) continue
        if (s.ch !== ch) {
          ch = s.ch
          html += `<h4>${CHAPTERS[ch].n} · ${esc(CHAPTERS[ch].title)} <span>${esc(CHAPTERS[ch].sub)}</span></h4>`
        }
        html += l.who === "dk" ? `<p class="dk"><b>DK-01</b>${esc(l.text)}</p>` : l.who === "log" ? `<p class="log">› ${esc(l.text)}</p>` : `<p>${esc(l.text)}</p>`
      }
    }
    return html
  })()

  const root = el("div", "app-story on-title")
  root.tabIndex = 0
  root.setAttribute("role", "application")
  root.setAttribute("aria-roledescription", "animated story")
  root.setAttribute("aria-label", "DK-01 Story Mode, an animated story of Donat's path in tech")
  root.style.setProperty("--grain", grainUrl())
  root.innerHTML = `
    <div class="st-stage"><canvas></canvas></div>
    <div class="st-vig" aria-hidden="true"></div>
    <div class="st-grain" aria-hidden="true"></div>
    <div class="st-bar t" aria-hidden="true"></div><div class="st-bar b" aria-hidden="true"></div>
    <div class="st-card" aria-hidden="true"></div>
    <div class="st-say" hidden aria-hidden="true"></div>
    <div class="st-cap off"><span class="st-cap-v" aria-hidden="true"></span><i class="st-cap-go" aria-hidden="true">▸</i><span class="st-sr" aria-live="polite"></span></div>
    <div class="st-ghud" hidden></div>
    <div class="st-hint" hidden></div>
    <div class="st-gbtns" hidden></div>
    <div class="st-choice" hidden></div>
    <div class="st-ready" hidden aria-hidden="true"><small>mini-game</small><b></b><span></span><em>get ready</em></div>
    <div class="st-rank" hidden><i></i><div><b></b><span></span></div></div>
    <div class="st-top">
      <div class="st-chip"><b data-chn>00</b><span data-cht>${esc(CHAPTERS[0].title)}</span></div>
      <div class="st-prog" role="group" aria-label="Chapters">${CHAPTERS.map(
        (c, i) => `<button type="button" data-go="${i}" style="flex:${CH_WEIGHT[i]}" aria-label="Chapter ${c.n}: ${esc(c.title)}"><i></i></button>`,
      ).join("")}</div>
      <div class="st-ctl">
        <button type="button" data-c="auto" aria-pressed="false"><span class="lg">Let DK-01 play</span><span class="sm">Auto</span></button>
        <button type="button" data-c="pause" aria-label="Pause">❚❚</button>
        <button type="button" data-c="speed" aria-label="Story speed">1×</button>
        <button type="button" data-c="skip" aria-label="Skip this part">Skip ›</button>
        <button type="button" data-c="sound" aria-label="Sound" aria-pressed="false">♪</button>
        <button type="button" data-c="menu" aria-label="Chapters and transcript">☰</button>
      </div>
    </div>
    <div class="st-pause" hidden><b>PAUSED</b><span>press P or click to continue</span></div>
    <div class="st-title">
      <div class="st-t-k">DK-OS presents</div>
      <h2 class="st-t-n">DK-01</h2>
      <p class="st-t-s">A career story in six chapters · about 7 minutes</p>
      <div class="st-t-b">
        <button type="button" class="st-btn main" data-t="play">▶ Play</button>
        <button type="button" class="st-btn" data-t="watch">Watch</button>
      </div>
      <p class="st-t-m"><b>Play</b>: you play a short mini-game in most chapters. <b>Watch</b>: DK-01 plays them for you.</p>
      <div class="st-t-r">
        <button type="button" class="st-lnk" data-t="cont" hidden></button>
        <button type="button" class="st-lnk" data-t="sound"></button>
        <button type="button" class="st-lnk" data-t="menu">Chapters and transcript</button>
      </div>
      <p class="st-t-f">Every fact in the narration comes from Donat's own notes. The mini-games are playful illustrations, not records of real events.</p>
    </div>
    <div class="st-menu" hidden>
      <div class="st-m-h"><b>Chapters</b><button type="button" class="st-x" data-m="close" aria-label="Close">×</button></div>
      <div class="st-chs">${CHAPTERS.map(
        (c, i) =>
          `<button type="button" class="st-ch" data-go="${i}"><span class="n">${c.n}</span><span class="t">${esc(c.title)}</span><span class="s">${esc(c.sub)}</span><i class="ok" hidden>✓</i></button>`,
      ).join("")}</div>
      <div class="st-m-h"><b>Transcript</b></div>
      <div class="st-tr">${transcript}</div>
    </div>
    <div class="st-end" hidden>
      <div class="st-e-box">
        <div class="st-t-k">to be continued</div>
        <h2 class="st-e-n"></h2>
        <p class="st-e-s"></p>
        <ul class="st-e-r"></ul>
        <div class="st-t-b">
          <button type="button" class="st-btn main" data-e="cv">Open the Quick CV</button>
          <button type="button" class="st-btn" data-e="contact">Contact</button>
        </div>
        <div class="st-t-r">
          <button type="button" class="st-lnk" data-e="replay">↺ Watch again</button>
          <button type="button" class="st-lnk" data-e="menu">Chapters and transcript</button>
        </div>
      </div>
    </div>`
  host.appendChild(root)

  const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector(s) as T
  const canvas = $<HTMLCanvasElement>("canvas")
  const ctx = canvas.getContext("2d")!
  const cardEl = $(".st-card")
  const sayEl = $(".st-say")
  const capEl = $(".st-cap")
  const capV = $(".st-cap-v")
  const capSr = $(".st-sr")
  const ghud = $(".st-ghud")
  const hintEl = $(".st-hint")
  const gbtns = $(".st-gbtns")
  const choiceEl = $(".st-choice")
  const readyEl = $(".st-ready")
  const rankEl = $(".st-rank")
  const speedBtn = $("[data-c=speed]")
  const pauseEl = $(".st-pause")
  const titleEl = $(".st-title")
  const menuEl = $(".st-menu")
  const endEl = $(".st-end")
  const progBtns = [...root.querySelectorAll<HTMLElement>(".st-prog button")]
  const autoBtn = $("[data-c=auto]")
  const pauseBtn = $("[data-c=pause]")
  const soundBtn = $("[data-c=sound]")
  const titleSound = $("[data-t=sound]")
  const contBtn = $("[data-t=cont]")

  const reduce = hooks.reduceMotion
  let lite = isLite()
  const sound = new Sound()
  let soundOn = soundPref()
  const world: World = {
    bot: newBot(),
    fx: new Particles(lite || reduce ? 140 : 420),
    fl: new Floaters(),
    sound,
    auto: false,
    pick: "",
    results: {},
    shake: 0,
    flash: 0,
    cam: { z: 1, cx: 0, cy: 0 },
    botShown: false,
  }
  let speed = speedPref()
  let readyT = 0
  let ranked = false
  const ranks: Record<string, string> = {}
  // adaptive resolution: the canvas drops to a lower pixel scale when frames run slow
  let rs = 1
  let ftAvg = 16.7
  let rsFrames = 0
  let rsCalm = 0
  let rsUps = 0

  let mode: "title" | "story" | "end" = "title"
  let si = 0
  let st = 0
  let mem: Mem = {}
  let game: Game | null = null
  let doneT = 0
  let skipped = false
  let lines: Line[] = []
  let lineIdx = -1
  let pickT = 0
  let paused = false
  let hidden = false
  let destroyed = false
  let raf = 0
  let last = 0
  let clock = 0
  let titleT = 0
  let endT = 0
  let endMem: Mem = {}
  let vw = 800
  let vh = 540
  let k = 1
  let dpr = 1
  let lastHud = ""
  let lastSel = ""
  let hintT = 0
  let menuWasPaused = false
  let idleTimer = 0
  const byBot: Record<string, boolean> = {}

  // captions and the speech bubble
  let capText = ""
  let capShown = 0
  let capHold = 0
  let sayText = ""
  let sayShown = 0
  let sayHold = 0
  let blipT = 0

  const io: IO = { px: 0, py: 0, pointer: false, down: false, tap: false, click: false, left: false, right: false, up: false, dn: false, num: 0, step: 0, auto: false }
  const held = new Set<string>()

  const stage = (): Stage => ({ c: ctx, vw, vh, px: k * dpr, t: clock, lite, reduce, phone: vw < 520 })

  // ------------------------------------------------------------ sizing

  const resize = () => {
    const w = root.clientWidth
    const h = root.clientHeight
    if (!w || !h) return
    dpr = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5) * rs
    k = Math.min(h / 540, w / 420)
    vw = w / k
    vh = h / k
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    root.classList.toggle("narrow", w < 640)
    if (paused || hidden || !raf) render()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(root)

  const offFx = onFx((m) => {
    lite = m === "lite"
    world.fx.cap = lite || reduce ? 140 : 420
    resize()
  })

  // ------------------------------------------------------------ chrome

  const renderSound = () => {
    soundBtn.classList.toggle("mute", !soundOn)
    soundBtn.setAttribute("aria-pressed", String(soundOn))
    titleSound.textContent = soundOn ? "♪ Sound: on" : "♪ Sound: off (music and effects)"
  }
  const toggleSound = () => {
    soundOn = !soundOn
    try {
      localStorage.setItem(SOUND_KEY, soundOn ? "1" : "0")
    } catch {}
    sound.setOn(soundOn)
    renderSound()
  }
  const renderSpeed = () => {
    speedBtn.textContent = `${speed}×`
    speedBtn.classList.toggle("on", speed > 1)
    speedBtn.title = "Story speed (f)"
  }
  const cycleSpeed = () => {
    speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]
    try {
      localStorage.setItem(SPEED_KEY, String(speed))
    } catch {}
    renderSpeed()
  }
  const renderAuto = () => {
    autoBtn.classList.toggle("on", world.auto)
    autoBtn.setAttribute("aria-pressed", String(world.auto))
    autoBtn.querySelector(".lg")!.textContent = world.auto ? "Take control" : "Let DK-01 play"
    if (game) renderHint()
  }
  const renderHint = () => {
    if (!game) return
    hintEl.classList.remove("fade")
    hintT = 0
    hintEl.innerHTML = world.auto ? `<b>DK-01 is playing.</b><button type="button" data-c="auto">Take control</button>` : `${esc(game.hint)}<button type="button" data-c="auto">Let DK-01 play</button>`
  }
  const renderTitle = () => {
    contBtn.hidden = save.reached < 1
    contBtn.textContent = `Continue from chapter ${CHAPTERS[Math.min(save.reached, 6)].n}`
    renderSound()
  }
  const renderMenu = () => {
    root.querySelectorAll<HTMLElement>(".st-ch").forEach((b, i) => {
      b.classList.toggle("cur", mode === "story" && shots[si].ch === i)
      ;(b.querySelector(".ok") as HTMLElement).hidden = !save.done.includes(i)
    })
  }
  const setChapter = (ch: number) => {
    $("[data-chn]").textContent = CHAPTERS[ch].n
    $("[data-cht]").textContent = CHAPTERS[ch].title
  }
  const renderProgress = () => {
    if (mode !== "story") return
    const s = shots[si]
    const inCh = shots.filter((x) => x.ch === s.ch)
    const idx = inCh.indexOf(s)
    const part = game ? game.progress() : s.choice ? (world.pick ? 1 : 0.5) : s.dur ? clamp(st / s.dur) : 0
    const frac = (idx + part) / inCh.length
    progBtns.forEach((b, i) => b.style.setProperty("--p", String(i < s.ch ? 1 : i === s.ch ? frac : 0)))
  }

  const wake = () => {
    root.classList.remove("idle")
    window.clearTimeout(idleTimer)
    idleTimer = window.setTimeout(() => {
      if (mode === "story" && !paused && menuEl.hidden) root.classList.add("idle")
    }, 2600)
  }

  // ------------------------------------------------------------ captions

  const textOf = (l: Line) => (world.auto && l.auto ? l.auto : l.text)

  const showLine = (l: Line) => {
    const text = textOf(l)
    capSr.textContent = (l.who === "dk" ? "DK-01: " : "") + text
    if (l.who === "dk") {
      sayText = text
      sayShown = 0
      sayHold = 2.2 + text.length * 0.05
      capText = ""
      capEl.classList.add("off")
      return
    }
    capText = text
    capShown = 0
    capHold = 2.2 + text.length * 0.05
    capEl.classList.toggle("log", l.who === "log")
    capEl.classList.remove("off", "ready")
    capV.innerHTML = ""
  }

  const clearCaptions = () => {
    capText = ""
    sayText = ""
    capEl.classList.add("off")
    capEl.classList.remove("ready")
    sayEl.hidden = true
  }

  const renderSay = (n: number) => {
    if (world.botShown) {
      sayEl.hidden = false
      sayEl.textContent = sayText.slice(0, n)
    } else {
      capEl.classList.remove("off", "log")
      capV.innerHTML = `<span class="who">DK-01</span>${esc(sayText.slice(0, n))}`
    }
  }

  const typeTick = (dt: number) => {
    if (capText) {
      const before = Math.floor(capShown)
      capShown = Math.min(capText.length, capShown + dt * 70 * speed)
      if (Math.floor(capShown) !== before) capV.textContent = capText.slice(0, Math.floor(capShown))
      if (capShown >= capText.length) {
        capEl.classList.add("ready")
        capHold -= dt
        if (capHold <= 0) {
          capText = ""
          capEl.classList.add("off")
        }
      }
    }
    if (sayText) {
      const before = Math.floor(sayShown)
      sayShown = Math.min(sayText.length, sayShown + dt * 42 * speed)
      const n = Math.floor(sayShown)
      if (n !== before) {
        renderSay(n)
        blipT -= 1
        if (blipT <= 0) {
          sound.sfx("blip")
          blipT = 2
        }
      }
      if (sayShown >= sayText.length) {
        sayHold -= dt
        if (sayHold <= 0) {
          sayText = ""
          sayEl.hidden = true
          if (!capText) capEl.classList.add("off")
        }
      }
    }
  }

  const placeBubble = () => {
    if (sayEl.hidden || !world.botShown) return
    const p = botTop(world.bot)
    const cam = world.cam
    const x = ((p.x - cam.cx) * cam.z + cam.cx) * k
    const y = ((p.y - cam.cy) * cam.z + cam.cy) * k
    const W = root.clientWidth
    const half = Math.min(sayEl.offsetWidth / 2, W / 2 - 8)
    sayEl.style.left = clamp(x, half + 8, W - half - 8) + "px"
    sayEl.style.top = clamp(y, sayEl.offsetHeight + 24, root.clientHeight - 20) + "px"
  }

  // click, Enter or →: finish the line being typed, then jump to the next one
  const advance = () => {
    if (mode !== "story" || game || paused) return
    const s = shots[si]
    if (s.choice || s.card) return
    if (capText && capShown < capText.length) {
      capShown = capText.length
      capV.textContent = capText
      return
    }
    if (sayText && sayShown < sayText.length) {
      sayShown = sayText.length
      renderSay(sayText.length)
      return
    }
    const next = lines[lineIdx + 1]
    st = Math.max(st, next ? next.at : s.dur - 0.45)
    sound.sfx("tick")
  }

  // ------------------------------------------------------------ shots

  const enter = (i: number) => {
    si = i
    st = 0
    mem = {}
    doneT = 0
    skipped = false
    ranked = false
    lineIdx = -1
    rankEl.hidden = true
    readyEl.hidden = true
    const s = shots[i]
    if (s.choice) world.pick = ""
    game = s.game ? s.game(world) : null
    lines = typeof s.lines === "function" ? s.lines(world) : s.lines ?? []
    root.classList.toggle("bars", !game)
    root.classList.toggle("in-game", !!game)
    sound.setTune(s.tune)
    setChapter(s.ch)
    clearCaptions()
    world.fl.clear()
    // chapter title card
    if (s.card) {
      const c = CHAPTERS[s.ch]
      cardEl.innerHTML = `<div class="st-c-in"><div class="n">${c.n}</div><div class="ti">${[...c.title]
        .map((ch, n) => `<span style="animation-delay:${(0.25 + n * 0.035).toFixed(3)}s">${ch === " " ? "&nbsp;" : esc(ch)}</span>`)
        .join("")}</div><div class="su">${esc(c.sub)}</div></div>`
      cardEl.className = "st-card on"
      sound.sfx("whoosh")
    } else cardEl.className = "st-card"
    // choice
    if (s.choice) {
      choiceEl.hidden = false
      choiceEl.innerHTML = `<h3>${esc(s.choice.q)}</h3><div class="opts">${s.choice.opts
        .map((o) => `<button type="button" data-pick="${o.id}"><b>${esc(o.label)}</b><span>${esc(o.sub)}</span></button>`)
        .join("")}</div><div class="auto">${world.auto ? "DK-01 will choose in a moment" : "click one, or press 1 or 2"}</div>`
    } else choiceEl.hidden = true
    // game chrome
    if (game) {
      ghud.hidden = false
      lastHud = ""
      lastSel = ""
      hintEl.hidden = false
      renderHint()
      // a short "get ready" beat before the game starts moving
      readyT = world.auto ? 1.1 : 2
      readyEl.hidden = false
      readyEl.classList.remove("go")
      readyEl.querySelector("b")!.textContent = GAME_NAMES[game.id] ?? ""
      readyEl.querySelector("span")!.textContent = world.auto ? "DK-01 plays this one. You can take over at any time." : game.hint
      readyEl.querySelector("em")!.textContent = "get ready"
      if (game.buttons.length) {
        gbtns.hidden = false
        gbtns.innerHTML = game.buttons.map((b) => `<button type="button" data-gb="${b.id}" style="--c:${b.color}">${esc(b.label)}</button>`).join("")
      } else gbtns.hidden = true
    } else {
      ghud.hidden = true
      hintEl.hidden = true
      gbtns.hidden = true
    }
    if (s.ch > save.reached) {
      save.reached = s.ch
      storeSave(save)
    }
    renderProgress()
  }

  const finishShot = () => {
    const s = shots[si]
    world.bot.parts |= s.gives ?? 0
    if (game) {
      world.results[game.id] = skipped ? "skipped" : game.summary()
      byBot[game.id] = world.auto && !skipped
      ranks[game.id] = skipped ? "" : game.rank()
      if (!skipped && !world.auto) signal("player")
    }
    const nxt = shots[si + 1]
    if (!nxt || nxt.ch !== s.ch) {
      if (!save.done.includes(s.ch)) save.done.push(s.ch)
      storeSave(save)
    }
    if (!nxt) toEnd()
    else enter(si + 1)
  }

  const pick = (id: string) => {
    if (world.pick) return
    world.pick = id
    pickT = st
    sound.sfx("select")
    choiceEl.hidden = true
  }

  const goChapter = (ch: number) => {
    const i = shots.findIndex((s) => s.ch === ch)
    if (i < 0) return
    if (ch === 0) world.results = {}
    world.bot.parts = partsAt(shots, i)
    world.bot.patches = patchesAt(shots, i)
    world.fx.clear()
    world.fl.clear()
    mode = "story"
    root.classList.remove("on-title", "on-end")
    titleEl.hidden = true
    endEl.hidden = true
    closeMenu(false)
    enter(i)
    setPaused(false)
    wake()
  }

  const toEnd = () => {
    mode = "end"
    endT = 0
    endMem = {}
    game = null
    clearCaptions()
    root.classList.remove("bars", "in-game")
    root.classList.add("on-end")
    ghud.hidden = hintEl.hidden = gbtns.hidden = choiceEl.hidden = readyEl.hidden = rankEl.hidden = true
    const ids = Object.keys(GAME_NAMES).filter((id) => world.results[id])
    const played = ids.filter((id) => world.results[id] !== "skipped")
    const allBot = played.length > 0 && played.every((id) => byBot[id])
    const someBot = played.some((id) => byBot[id])
    $(".st-e-n").innerHTML = `${allBot || !played.length ? "Thanks for watching" : "Thanks for playing"} <span class="nw">DK-01</span>`
    $(".st-e-s").textContent = allBot ? "DK-01 played the mini-games for you:" : played.length ? "Your run:" : ""
    $(".st-e-r").innerHTML = ids
      .map(
        (id) =>
          `<li>${ranks[id] ? `<i class="rk rk-${ranks[id]}">${ranks[id]}</i>` : ""}<b>${GAME_NAMES[id]}</b> · ${esc(world.results[id])}${someBot && !allBot && byBot[id] ? " (DK-01)" : ""}</li>`,
      )
      .join("")
    endEl.hidden = false
    sound.setTune("end")
    sound.sfx("win")
    signal("story")
  }

  const skip = () => {
    if (mode !== "story") return
    const s = shots[si]
    if (game) {
      if (!game.done) {
        skipped = true
        game.finish()
      }
      finishShot()
    } else if (s.choice) {
      if (!world.pick) pick(s.choice.auto)
      finishShot()
    } else finishShot()
  }

  // ------------------------------------------------------------ pause, menu, visibility

  const setPaused = (p: boolean) => {
    paused = p && mode === "story"
    pauseEl.hidden = !paused || !menuEl.hidden
    root.classList.toggle("paused", paused)
    pauseBtn.textContent = paused ? "▶" : "❚❚"
    pauseBtn.setAttribute("aria-label", paused ? "Play" : "Pause")
    sound.hold(paused || hidden || document.hidden)
    if (!paused) loop()
    else wake()
  }

  const openMenu = () => {
    renderMenu()
    menuWasPaused = paused
    menuEl.hidden = false
    if (mode === "story") setPaused(true)
    pauseEl.hidden = true
    ;(menuEl.querySelector(".st-ch.cur, .st-ch") as HTMLElement | null)?.focus()
  }

  const closeMenu = (resume = true) => {
    if (menuEl.hidden) return
    menuEl.hidden = true
    if (resume && mode === "story" && !menuWasPaused) setPaused(false)
    else pauseEl.hidden = !paused
    root.focus({ preventScroll: true })
  }

  const onVis = () => sound.hold(paused || hidden || document.hidden)
  document.addEventListener("visibilitychange", onVis)

  // ------------------------------------------------------------ input

  const setPointer = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    const sx = r.width ? canvas.clientWidth / r.width : 1
    io.px = ((e.clientX - r.left) * sx) / k
    io.py = ((e.clientY - r.top) * sx) / k
  }
  canvas.addEventListener("pointerdown", (e) => {
    root.focus({ preventScroll: true })
    setPointer(e)
    io.pointer = true
    io.down = true
    io.tap = true
    io.click = true
    if (mode === "story" && !game) advance()
    wake()
    try {
      canvas.setPointerCapture(e.pointerId)
    } catch {}
  })
  canvas.addEventListener("pointermove", (e) => {
    setPointer(e)
    if (e.pointerType === "mouse" || io.down) io.pointer = true
    wake()
  })
  const up = () => {
    io.down = false
  }
  canvas.addEventListener("pointerup", up)
  canvas.addEventListener("pointercancel", up)
  root.addEventListener("pointermove", wake)

  const key = (e: KeyboardEvent, down: boolean) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const kk = e.key.length === 1 ? e.key.toLowerCase() : e.key
    const onButton = (e.target as HTMLElement).tagName === "BUTTON"
    if (!down) {
      held.delete(kk)
      io.left = held.has("ArrowLeft") || held.has("a")
      io.right = held.has("ArrowRight") || held.has("d")
      return
    }
    if (kk === "Escape") {
      if (!menuEl.hidden) {
        closeMenu()
        e.preventDefault()
        e.stopPropagation()
      }
      return
    }
    if (onButton && (kk === "Enter" || kk === " ")) return
    let used = true
    if (kk === "ArrowLeft" || kk === "a" || kk === "ArrowRight" || kk === "d") {
      held.add(kk)
      io.left = held.has("ArrowLeft") || held.has("a")
      io.right = held.has("ArrowRight") || held.has("d")
      io.pointer = false
      if (kk === "ArrowRight" && !e.repeat) advance()
    } else if (kk === "ArrowUp" || kk === "w") {
      if (!e.repeat) {
        io.tap = true
        io.step = -1
      }
    } else if (kk === "ArrowDown" || kk === "s") {
      if (!e.repeat) io.step = 1
    } else if (kk === " " || kk === "Enter") {
      if (mode === "story" && !game && !shots[si].choice) {
        if (!e.repeat) {
          if (kk === " ") setPaused(!paused)
          else advance()
        }
      } else if (!e.repeat) io.tap = true
    } else if (/^[1-4]$/.test(kk)) {
      const n = Number(kk)
      const s = mode === "story" ? shots[si] : null
      if (s?.choice && n <= s.choice.opts.length) pick(s.choice.opts[n - 1].id)
      else io.num = n
    } else if (kk === "p") setPaused(!paused)
    else if (kk === "f") cycleSpeed()
    else if (kk === "m") toggleSound()
    else if (kk === "n") skip()
    else if (kk === "c") (menuEl.hidden ? openMenu : closeMenu)()
    else used = false
    if (used) {
      e.preventDefault()
      e.stopPropagation()
      wake()
    }
  }
  root.addEventListener("keydown", (e) => key(e, true))
  root.addEventListener("keyup", (e) => key(e, false))
  root.addEventListener("blur", () => {
    held.clear()
    io.left = io.right = false
  })

  root.addEventListener("click", (e) => {
    const t = e.target as HTMLElement
    const btn = t.closest("button") as HTMLElement | null
    if (!btn) {
      if (t.closest(".st-pause")) setPaused(false)
      return
    }
    const d = btn.dataset
    if (d.go !== undefined) goChapter(Number(d.go))
    else if (d.pick) pick(d.pick)
    else if (d.gb && game) game.press(d.gb)
    else if (d.c === "auto") {
      world.auto = !world.auto
      renderAuto()
    } else if (d.c === "pause") setPaused(!paused)
    else if (d.c === "speed") cycleSpeed()
    else if (d.c === "skip") skip()
    else if (d.c === "sound") toggleSound()
    else if (d.c === "menu") openMenu()
    else if (d.m === "close") closeMenu()
    else if (d.t === "play" || d.t === "watch") {
      world.auto = d.t === "watch"
      renderAuto()
      sound.setOn(soundOn)
      goChapter(0)
    } else if (d.t === "cont") {
      sound.setOn(soundOn)
      goChapter(Math.min(save.reached, 6))
    } else if (d.t === "sound") toggleSound()
    else if (d.t === "menu" || d.e === "menu") openMenu()
    else if (d.e === "cv" || d.e === "contact") hooks.openApp(d.e)
    else if (d.e === "replay") goChapter(0)
    // keep keyboard focus inside the story when the pressed button has just disappeared
    if (!btn.isConnected || btn.offsetParent === null) root.focus({ preventScroll: true })
  })

  // ------------------------------------------------------------ loop

  const update = (dt: number) => {
    clock += dt
    tickBot(world.bot, dt)
    world.fx.update(dt)
    world.fl.update(dt)
    world.shake = Math.max(0, world.shake - dt * 18)
    world.flash = Math.max(0, world.flash - dt * 2.4)
    if (mode === "title") {
      titleT += dt
      return
    }
    if (mode === "end") {
      endT += dt
      return
    }
    const s = shots[si]
    st += game ? dt : dt * (s.rate ?? PACE) * (s.card ? 1 : speed)
    io.auto = world.auto
    if (game) {
      if (readyT > 0) {
        // hold the game still (no taps, no time) while the "get ready" card is up
        readyT -= dt
        game.update(stage(), { ...io, tap: false, click: false, num: 0, step: 0, left: false, right: false, pointer: false }, 0)
        if (readyT <= 0.5 && !readyEl.classList.contains("go")) {
          readyEl.classList.add("go")
          readyEl.querySelector("em")!.textContent = "go!"
          sound.sfx("select")
        }
        if (readyT <= 0) readyEl.hidden = true
      } else game.update(stage(), io, dt)
      const h = game.hud()
      if (h !== lastHud) {
        ghud.innerHTML = h
        lastHud = h
      }
      const sel = game.selected()
      if (sel !== lastSel) {
        lastSel = sel
        gbtns.querySelectorAll<HTMLElement>("button").forEach((b) => b.classList.toggle("on", b.dataset.gb === sel))
      }
      hintT += dt
      if (hintT > 7) hintEl.classList.add("fade")
      if (game.done) {
        if (!ranked) {
          ranked = true
          const r = game.rank()
          rankEl.hidden = false
          rankEl.className = `st-rank rk-${r}`
          rankEl.querySelector("i")!.textContent = r
          rankEl.querySelector("b")!.textContent = `${GAME_NAMES[game.id] ?? ""} · rank ${r}`
          rankEl.querySelector("span")!.textContent = game.summary()
        }
        doneT += dt
        if (doneT > 2.2) finishShot()
      }
    } else if (s.choice) {
      if (world.auto && !world.pick && st > 3.5) pick(s.choice.auto)
      if (world.pick && st - pickT > 1.5) finishShot()
    } else {
      if (s.card && st > s.dur - 0.8 && !cardEl.classList.contains("out")) cardEl.classList.add("out")
      if (st >= s.dur) finishShot()
    }
    if (mode === "story") {
      while (lineIdx + 1 < lines.length && st >= lines[lineIdx + 1].at) showLine(lines[++lineIdx])
      typeTick(dt)
      renderProgress()
    }
  }

  const fade = (): number => {
    if (mode === "title") return clamp(1 - titleT / 1.2)
    if (mode === "end") return clamp(1 - endT / 0.8) * 0.6
    const s = shots[si]
    const first = si === 0 || shots[si - 1].ch !== s.ch
    let a = clamp(1 - st / (first ? 0.8 : 0.4))
    if (!game && !s.choice && s.dur > 0) a = Math.max(a, clamp((st - (s.dur - 0.4)) / 0.4))
    if (game && game.done) a = Math.max(a, clamp((doneT - 1.8) / 0.4))
    if (s.choice && world.pick) a = Math.max(a, clamp((st - pickT - 1.1) / 0.4))
    return a
  }

  const render = () => {
    const S = stage()
    const c = ctx
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.globalAlpha = 1
    c.globalCompositeOperation = "source-over"
    c.fillStyle = "#000"
    c.fillRect(0, 0, canvas.width, canvas.height)
    c.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
    world.botShown = false
    world.cam = { z: 1, cx: 0, cy: 0 }
    c.save()
    if (world.shake > 0.3 && !reduce) c.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake)
    if (mode === "title") drawTitle(S, world, titleT)
    else if (mode === "end") drawEnd(S, world, endT, endMem)
    else if (game) game.draw(S)
    else shots[si].draw(S, world, st, mem)
    world.fx.draw(c, lite)
    world.fl.draw(c)
    c.restore()
    if (world.flash > 0.01 && !reduce) {
      c.fillStyle = `rgba(255,255,255,${world.flash * 0.45})`
      c.fillRect(-20, -20, vw + 40, vh + 40)
    }
    const f = fade()
    if (f > 0.002) {
      c.fillStyle = `rgba(0,0,0,${f})`
      c.fillRect(-20, -20, vw + 40, vh + 40)
    }
    placeBubble()
  }

  const frame = (now: number) => {
    raf = 0
    if (destroyed || hidden) return
    const dt = last ? Math.max(0, Math.min(0.05, (now - last) / 1000)) : 1 / 60
    // slow frames lower the canvas resolution a step; steady fast frames raise it again (twice at most)
    if (last && now - last < 250) ftAvg = ftAvg * 0.92 + (now - last) * 0.08
    if (++rsFrames >= 90) {
      rsFrames = 0
      if (ftAvg > 27 && rs > 0.5) {
        rs = Math.max(0.5, rs - 0.17)
        rsCalm = 0
        resize()
      } else if (ftAvg < 18.5 && rs < 1 && rsUps < 2 && ++rsCalm >= 8) {
        rs = Math.min(1, rs + 0.17)
        rsCalm = 0
        rsUps++
        resize()
      }
    }
    last = now
    if (paused) {
      render()
      return
    }
    update(dt)
    if (destroyed) return
    render()
    raf = requestAnimationFrame(frame)
  }

  function loop() {
    if (raf || destroyed || hidden) return
    last = 0
    raf = requestAnimationFrame(frame)
  }

  renderTitle()
  renderAuto()
  renderSpeed()
  sound.setTune("title")
  resize()
  loop()

  return {
    destroy: () => {
      destroyed = true
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect()
      offFx()
      document.removeEventListener("visibilitychange", onVis)
      window.clearTimeout(idleTimer)
      sound.destroy()
      root.remove()
    },
    setPaused: (p: boolean) => {
      hidden = p
      sound.hold(paused || hidden || document.hidden)
      if (!p) loop()
    },
    focus: () => root.focus({ preventScroll: true }),
  }
}

const STORY_CSS = `
#dkos .app-story { position: relative; flex: 1; min-height: 0; overflow: hidden; background: #000; color: #e9f1fb; font-family: var(--os-sans); user-select: none; -webkit-user-select: none; outline: none; isolation: isolate; container-type: size; }
#dkos .app-story:focus-visible { box-shadow: inset 0 0 0 2px rgba(46,242,160,0.45); }
#dkos .app-story button { font-family: inherit; cursor: pointer; }
#dkos .st-stage, #dkos .st-stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#dkos .st-stage canvas { touch-action: none; }
#dkos .st-vig { position: absolute; inset: 0; z-index: 1; pointer-events: none; background: radial-gradient(ellipse at 50% 46%, transparent 58%, rgba(0,0,0,0.5) 100%); }
#dkos .st-grain { position: absolute; inset: -40%; z-index: 1; pointer-events: none; opacity: 0.07; background-image: var(--grain); animation: st-grain 0.7s steps(3) infinite; }
@keyframes st-grain { 0% { transform: translate(0,0) } 33% { transform: translate(-4%,3%) } 66% { transform: translate(3%,-4%) } 100% { transform: translate(0,0) } }
#dkos .st-bar { position: absolute; left: 0; right: 0; height: 8.5%; z-index: 2; pointer-events: none; background: #000; transition: transform 0.8s cubic-bezier(.6,0,.2,1); }
#dkos .st-bar.t { top: 0; transform: translateY(-101%); }
#dkos .st-bar.b { bottom: 0; transform: translateY(101%); }
#dkos .app-story.bars .st-bar { transform: none; }
#dkos .st-cap { position: absolute; left: 50%; bottom: 2.2%; z-index: 4; width: min(92%, 880px); transform: translateX(-50%); text-align: center; pointer-events: none; font-size: clamp(14px, 1.3cqw + 7px, 21px); line-height: 1.42; font-weight: 500; color: #fff; text-shadow: 0 2px 12px rgba(0,0,0,0.95), 0 0 3px #000; transition: opacity 0.35s; }
#dkos .st-cap.off { opacity: 0; }
#dkos .st-cap.log { font-family: var(--os-mono); font-size: clamp(12px, 0.9cqw + 7px, 16px); color: var(--mint); }
#dkos .st-cap.log .st-cap-v::before { content: "› "; opacity: 0.7; }
#dkos .st-cap .who { margin-right: 0.55em; font-family: var(--os-mono); font-weight: 700; color: var(--mint); }
#dkos .st-cap-go { display: none; margin-left: 0.5em; font-style: normal; font-size: 0.8em; color: var(--mint); animation: st-blink 0.9s steps(2) infinite; }
#dkos .st-cap.ready .st-cap-go { display: inline; }
@keyframes st-blink { 50% { opacity: 0; } }
#dkos .st-ready { position: absolute; inset: 0; z-index: 5; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 20px; text-align: center; pointer-events: none; background: radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.62), rgba(0,0,0,0.2) 70%); animation: st-in 0.25s both; }
@keyframes st-in { from { opacity: 0; } }
#dkos .st-ready[hidden], #dkos .st-rank[hidden] { display: none; }
#dkos .st-ready small { font: 600 11px var(--os-mono); letter-spacing: 0.3em; text-transform: uppercase; color: var(--mint); }
#dkos .st-ready b { font: 800 clamp(30px, 6cqw, 64px)/1 var(--os-sans); color: #fff; letter-spacing: -0.01em; animation: st-slam 0.45s cubic-bezier(.2,1.5,.4,1) both; }
#dkos .st-ready span { max-width: 560px; font: 500 clamp(12.5px, 1.5cqw, 15px)/1.45 var(--os-sans); color: #cfdbe9; }
#dkos .st-ready em { margin-top: 8px; padding: 6px 16px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.25); font: 800 13px var(--os-mono); font-style: normal; letter-spacing: 0.24em; text-transform: uppercase; color: #fff; }
#dkos .st-ready.go em { border-color: var(--mint); background: var(--mint); color: #03231a; animation: st-slam 0.3s cubic-bezier(.2,1.6,.4,1) both; }
@keyframes st-slam { from { opacity: 0; transform: scale(1.5); } }
#dkos .st-rank { position: absolute; left: 50%; top: 22%; z-index: 5; display: flex; align-items: center; gap: 14px; max-width: calc(100% - 24px); padding: 12px 18px 12px 12px; border-radius: 16px; border: 1px solid rgba(255,255,255,0.14); background: rgba(5,9,15,0.84); transform: translateX(-50%); pointer-events: none; animation: st-rank-in 0.5s cubic-bezier(.2,1.5,.4,1) both; }
@keyframes st-rank-in { from { opacity: 0; transform: translateX(-50%) scale(0.7) rotate(-4deg); } }
#dkos .st-rank i { flex: none; display: grid; place-items: center; width: 58px; height: 58px; border-radius: 14px; font: 800 34px var(--os-mono); font-style: normal; color: #03231a; background: var(--mint); box-shadow: 0 0 34px -4px var(--mint); }
#dkos .st-rank.rk-S i, #dkos .st-e-r .rk-S { background: linear-gradient(145deg, #fff3b0, #ffb547); box-shadow: 0 0 34px -4px #ffb547; color: #3a2300; }
#dkos .st-rank.rk-B i, #dkos .st-e-r .rk-B { background: #8fb4d9; box-shadow: none; color: #0b1a2a; }
#dkos .st-rank b { display: block; font: 700 15px var(--os-sans); color: #fff; }
#dkos .st-rank span { display: block; font: 500 11.5px/1.4 var(--os-mono); color: #a9b8ca; }
#dkos .st-e-r .rk { display: inline-grid; place-items: center; width: 18px; height: 18px; margin-right: 8px; border-radius: 5px; font: 800 11px var(--os-mono); font-style: normal; color: #03231a; background: var(--mint); vertical-align: -2px; }
#dkos .st-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
#dkos .st-say { position: absolute; left: 0; top: 0; z-index: 4; max-width: min(300px, 72%); padding: 9px 13px; border-radius: 14px; background: rgba(244,249,255,0.97); color: #08121e; font: 600 13.5px/1.38 var(--os-mono); box-shadow: 0 10px 30px -8px rgba(0,0,0,0.6); transform: translate(-50%, calc(-100% - 12px)); pointer-events: none; animation: st-pop 0.28s cubic-bezier(.2,1.4,.4,1); }
#dkos .st-say::after { content: ""; position: absolute; left: 50%; bottom: -7px; margin-left: -7px; border: 7px solid transparent; border-bottom: 0; border-top-color: rgba(244,249,255,0.97); }
@keyframes st-pop { from { opacity: 0; transform: translate(-50%, calc(-100% - 2px)) scale(0.85); } }
#dkos .st-top { position: absolute; top: 0; left: 0; right: 0; z-index: 6; display: flex; align-items: center; gap: 10px; padding: 8px 10px 16px; background: linear-gradient(rgba(0,0,0,0.72), rgba(0,0,0,0)); transition: opacity 0.4s; }
#dkos .app-story.idle .st-top { opacity: 0; pointer-events: none; }
#dkos .app-story.idle .st-top:focus-within { opacity: 1; pointer-events: auto; }
#dkos .app-story.on-title .st-top, #dkos .app-story.on-end .st-top { display: none; }
#dkos .st-chip { display: flex; align-items: baseline; gap: 7px; min-width: 0; font: 600 11px var(--os-mono); white-space: nowrap; }
#dkos .st-chip b { color: var(--mint); }
#dkos .st-chip span { overflow: hidden; text-overflow: ellipsis; color: #cdd8e6; }
#dkos .st-prog { flex: 1; display: flex; gap: 4px; min-width: 60px; }
#dkos .st-prog button { position: relative; height: 5px; padding: 0; border: 0; border-radius: 3px; overflow: hidden; background: rgba(255,255,255,0.16); }
#dkos .st-prog button:hover, #dkos .st-prog button:focus-visible { background: rgba(255,255,255,0.34); }
#dkos .st-prog i { position: absolute; inset: 0; transform-origin: left; transform: scaleX(var(--p, 0)); background: linear-gradient(90deg, var(--mint), var(--cyan)); }
#dkos .st-ctl { display: flex; gap: 4px; }
#dkos .st-ctl button { height: 28px; min-width: 28px; padding: 0 9px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.14); background: rgba(10,14,20,0.6); color: #fff; font: 600 11.5px var(--os-mono); white-space: nowrap; }
#dkos .st-ctl button:hover { background: rgba(255,255,255,0.14); }
#dkos .st-ctl button.on { border-color: rgba(46,242,160,0.55); background: rgba(46,242,160,0.12); color: var(--mint); }
#dkos .st-ctl button.mute { color: #6f7c8f; text-decoration: line-through; }
#dkos .st-ctl .sm, #dkos .app-story.narrow .st-ctl .lg, #dkos .app-story.narrow .st-chip span { display: none; }
#dkos .app-story.narrow .st-ctl .sm { display: inline; }
#dkos .st-ghud { position: absolute; top: 48px; left: 12px; z-index: 5; display: flex; flex-direction: column; gap: 6px; width: min(272px, calc(100% - 24px)); padding: 10px 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); background: rgba(5,9,15,0.68); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); font: 500 11.5px/1.4 var(--os-mono); color: #cfdbe9; pointer-events: none; }
#dkos .st-ghud[hidden], #dkos .st-hint[hidden], #dkos .st-gbtns[hidden], #dkos .st-choice[hidden] { display: none; }
#dkos .sg-big { font-size: 13px; color: #fff; }
#dkos .sg-big b { font-size: 17px; color: var(--mint); }
#dkos .sg-row { display: flex; justify-content: space-between; gap: 10px; }
#dkos .sg-row b { color: #fff; text-align: right; }
#dkos .sg-meter { display: grid; grid-template-columns: 78px 1fr 30px; align-items: center; gap: 8px; }
#dkos .sg-meter i { height: 7px; border-radius: 4px; overflow: hidden; background: rgba(255,255,255,0.1); }
#dkos .sg-meter u { display: block; height: 100%; border-radius: 4px; transition: width 0.25s; }
#dkos .sg-meter b { color: #fff; text-align: right; }
#dkos .sg-slots { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
#dkos .sg-slots span { padding: 4px 0; border: 1px dashed rgba(255,255,255,0.2); border-radius: 6px; font-size: 8.5px; line-height: 1.15; text-align: center; color: #6d7a8c; }
#dkos .sg-slots span.on { border: 1px solid var(--c); background: var(--c); color: #04121a; font-weight: 700; }
#dkos .sg-phase { display: flex; justify-content: space-between; gap: 8px; color: var(--c); }
#dkos .sg-phase span { color: #8b98aa; }
#dkos .sg-list { display: flex; flex-direction: column; gap: 3px; margin: 0; padding: 0; list-style: none; }
#dkos .sg-list li { position: relative; padding-left: 18px; color: #b9c6d6; }
#dkos .sg-list li::before { content: ""; position: absolute; left: 2px; top: 5px; width: 8px; height: 8px; border: 1px solid var(--c, rgba(255,255,255,0.4)); border-radius: 2px; }
#dkos .sg-list li.ok { color: #fff; }
#dkos .sg-list li.ok::before { border-color: var(--c, var(--mint)); background: var(--c, var(--mint)); }
#dkos .sg-note { padding-left: 8px; border-left: 2px solid var(--amber); font-size: 10.5px; color: #ffe2b0; }
#dkos .st-hint { position: absolute; top: 48px; left: 50%; z-index: 5; display: flex; align-items: center; gap: 10px; max-width: min(600px, calc(100% - 320px)); padding: 7px 8px 7px 15px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.12); background: rgba(5,9,15,0.78); transform: translateX(-50%); font: 500 12px/1.35 var(--os-sans); color: #e9f1fb; transition: opacity 0.6s; }
#dkos .st-hint.fade { opacity: 0.0; }
#dkos .st-hint.fade:hover, #dkos .st-hint.fade:focus-within { opacity: 1; }
#dkos .st-hint button { flex: none; padding: 4px 11px; border-radius: 999px; border: 1px solid rgba(46,242,160,0.5); background: rgba(46,242,160,0.1); color: var(--mint); font: 600 11px var(--os-mono); white-space: nowrap; }
#dkos .app-story.narrow .st-hint { top: auto; bottom: 62px; max-width: calc(100% - 20px); border-radius: 14px; }
#dkos .app-story.narrow .st-ghud { top: 44px; right: 12px; width: auto; gap: 3px; padding: 7px 10px; font-size: 10px; line-height: 1.3; }
#dkos .app-story.narrow .sg-big { font-size: 11px; }
#dkos .app-story.narrow .sg-big b { font-size: 14px; }
#dkos .app-story.narrow .sg-note { display: none; }
#dkos .st-gbtns { position: absolute; bottom: 14px; left: 50%; z-index: 5; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; width: max-content; max-width: calc(100% - 20px); transform: translateX(-50%); }
#dkos .st-gbtns button { padding: 8px 12px; border-radius: 10px; border: 1px solid var(--c); background: rgba(5,9,15,0.78); color: var(--c); font: 700 12px var(--os-mono); }
#dkos .st-gbtns button.on { background: var(--c); color: #04121a; }
#dkos .app-story.narrow.in-game .st-hint { bottom: 112px; }
#dkos .st-choice { position: absolute; top: 14%; left: 50%; z-index: 5; display: flex; flex-direction: column; align-items: center; gap: 12px; width: min(660px, calc(100% - 24px)); transform: translateX(-50%); text-align: center; }
#dkos .st-choice h3 { margin: 0; font: 700 clamp(17px, 2.4cqw, 26px) var(--os-sans); color: #fff; text-shadow: 0 2px 14px #000; }
#dkos .st-choice .opts { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; width: 100%; }
#dkos .st-choice .opts button { flex: 1 1 230px; max-width: 310px; display: flex; flex-direction: column; gap: 4px; padding: 12px 14px; border-radius: 14px; border: 1px solid rgba(255,255,255,0.18); background: rgba(6,10,18,0.84); color: #fff; text-align: left; transition: transform 0.15s, border-color 0.2s; }
#dkos .st-choice .opts button b { font: 700 14px var(--os-mono); }
#dkos .st-choice .opts button span { font-size: 12px; color: #9fb0c4; }
#dkos .st-choice .opts button:hover, #dkos .st-choice .opts button:focus-visible { transform: translateY(-2px); border-color: var(--mint); }
#dkos .st-choice .auto { font: 500 11px var(--os-mono); color: #8b98aa; }
#dkos .st-card { position: absolute; inset: 0; z-index: 3; display: none; place-items: center; padding: 20px; text-align: center; pointer-events: none; }
#dkos .st-card.on { display: grid; }
#dkos .st-c-in { display: flex; flex-direction: column; align-items: center; gap: 10px; }
#dkos .st-card .n { font: 800 clamp(56px, 13cqw, 150px)/0.9 var(--os-mono); color: transparent; -webkit-text-stroke: 1.5px rgba(46,242,160,0.85); opacity: 0; animation: st-num 1s 0.05s cubic-bezier(.2,.8,.2,1) forwards; }
#dkos .st-card .ti { font: 700 clamp(24px, 5cqw, 56px)/1.05 var(--os-sans); color: #fff; }
#dkos .st-card .ti span { display: inline-block; opacity: 0; transform: translateY(18px); filter: blur(6px); animation: st-let 0.6s cubic-bezier(.2,.8,.2,1) forwards; }
#dkos .st-card .su { font: 600 clamp(11px, 1.4cqw, 15px) var(--os-mono); letter-spacing: 0.16em; text-transform: uppercase; color: #9fb2c8; opacity: 0; animation: st-fade 0.8s 0.9s forwards; }
#dkos .st-card.out .st-c-in { animation: st-out 0.7s forwards; }
@keyframes st-num { from { opacity: 0; transform: scale(1.25); letter-spacing: 0.2em; } to { opacity: 1; transform: none; letter-spacing: 0; } }
@keyframes st-let { to { opacity: 1; transform: none; filter: none; } }
@keyframes st-fade { to { opacity: 1; } }
@keyframes st-out { to { opacity: 0; transform: scale(0.96); filter: blur(4px); } }
#dkos .st-pause { position: absolute; inset: 0; z-index: 7; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; background: rgba(0,0,0,0.45); cursor: pointer; }
#dkos .st-pause[hidden], #dkos .st-title[hidden], #dkos .st-end[hidden], #dkos .st-menu[hidden] { display: none; }
#dkos .st-pause b { font: 800 26px var(--os-mono); letter-spacing: 0.24em; color: #fff; }
#dkos .st-pause span { font: 500 12px var(--os-mono); color: #9fb0c4; }
#dkos .st-title, #dkos .st-end { position: absolute; inset: 0; z-index: 8; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 24px 18px; overflow: auto; text-align: center; background: radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0.25), rgba(0,0,0,0.78) 82%); }
#dkos .st-title { align-items: flex-start; padding-left: max(6%, 28px); text-align: left; background: linear-gradient(90deg, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.55) 42%, rgba(0,0,0,0) 72%); }
#dkos .st-title > * { max-width: min(540px, 56%); }
#dkos .st-title .st-t-b, #dkos .st-title .st-t-r { justify-content: flex-start; }
#dkos .app-story.narrow .st-title { align-items: center; justify-content: flex-start; padding: 7% 18px 24px; text-align: center; background: linear-gradient(rgba(0,0,0,0.82), rgba(0,0,0,0.5) 62%, rgba(0,0,0,0)); }
#dkos .app-story.narrow .st-title > * { max-width: 100%; }
#dkos .app-story.narrow .st-title .st-t-b, #dkos .app-story.narrow .st-title .st-t-r { justify-content: center; }
#dkos .st-t-k { font: 600 11px var(--os-mono); letter-spacing: 0.3em; text-transform: uppercase; color: var(--mint); }
#dkos .st-t-n { margin: 0; font: 800 clamp(64px, 14cqw, 160px)/0.88 var(--os-mono); letter-spacing: -0.03em; color: transparent; background: linear-gradient(180deg, #ffffff 30%, #8fa3bb); -webkit-background-clip: text; background-clip: text; filter: drop-shadow(0 0 28px rgba(46,242,160,0.35)); animation: st-glow 3.4s ease-in-out infinite; }
@keyframes st-glow { 50% { filter: drop-shadow(0 0 46px rgba(46,242,160,0.55)); } }
#dkos .st-t-s { margin: 0; font: 500 clamp(13px, 1.6cqw, 16px) var(--os-sans); color: #cdd8e6; }
#dkos .st-t-b { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 6px; }
#dkos .st-btn { min-width: 128px; padding: 12px 22px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.22); background: rgba(10,15,22,0.72); color: #fff; font: 700 14px var(--os-mono); letter-spacing: 0.04em; transition: transform 0.15s, background-color 0.2s, box-shadow 0.2s; }
#dkos .st-btn:hover { transform: translateY(-2px); background: rgba(255,255,255,0.12); }
#dkos .st-btn.main { border-color: var(--mint); background: var(--mint); color: #03231a; box-shadow: 0 0 30px -4px rgba(46,242,160,0.65); }
#dkos .st-btn.main:hover { background: #5dfcbc; }
#dkos .st-btn:focus-visible, #dkos .st-lnk:focus-visible, #dkos .st-ch:focus-visible, #dkos .st-ctl button:focus-visible { outline: 2px solid var(--cyan); outline-offset: 2px; }
#dkos .st-t-m { max-width: 470px; margin: 0; font-size: 12.5px; line-height: 1.5; color: #9fb0c4; }
#dkos .st-t-m b { color: #e6eef8; }
#dkos .st-t-r { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 18px; }
#dkos .st-lnk { padding: 4px 2px; border: 0; border-bottom: 1px dashed rgba(207,224,242,0.35); background: none; color: #cfe0f2; font: 600 12px var(--os-mono); }
#dkos .st-lnk:hover { border-color: var(--mint); color: var(--mint); }
#dkos .st-t-f { max-width: 520px; margin: 6px 0 0; font-size: 11px; line-height: 1.5; color: #7d8aa0; }
#dkos .st-end { background: radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.35), rgba(0,0,0,0.72) 85%); }
#dkos .st-e-box { display: flex; flex-direction: column; align-items: center; gap: 12px; width: min(640px, 100%); padding: 26px 28px; border-radius: 20px; border: 1px solid rgba(255,255,255,0.1); background: rgba(5,8,13,0.78); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); box-shadow: 0 30px 80px -30px rgba(0,0,0,0.9); animation: st-rise 0.7s cubic-bezier(.2,.8,.2,1); }
@keyframes st-rise { from { opacity: 0; transform: translateY(16px); } }
#dkos .st-e-n { margin: 0; font: 800 clamp(24px, 4cqw, 42px)/1.1 var(--os-sans); color: #fff; }
#dkos .st-e-n .nw { white-space: nowrap; }
#dkos .st-e-s { margin: 0; font: 500 12px var(--os-mono); color: #8b98aa; }
#dkos .st-e-s:empty { display: none; }
#dkos .st-e-r { display: flex; flex-direction: column; gap: 4px; margin: 0; padding: 0; list-style: none; font: 500 12px/1.45 var(--os-mono); color: #b9c6d6; }
#dkos .st-e-r:empty { display: none; }
#dkos .st-e-r b { color: var(--mint); }
html[data-fx="lite"] #dkos .st-e-box { backdrop-filter: none; -webkit-backdrop-filter: none; background: rgba(5,8,13,0.94); }
#dkos .st-menu { position: absolute; inset: 0; z-index: 9; display: flex; flex-direction: column; gap: 12px; padding: 18px 18px 28px; overflow: auto; background: rgba(3,6,10,0.92); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
#dkos .st-m-h { display: flex; align-items: center; justify-content: space-between; margin-top: 6px; font: 700 13px var(--os-mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--mint); }
#dkos .st-x { width: 32px; height: 32px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.16); background: none; color: #fff; font-size: 18px; }
#dkos .st-chs { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 8px; }
#dkos .st-ch { position: relative; display: flex; flex-direction: column; gap: 3px; padding: 12px 14px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.04); color: #fff; text-align: left; transition: border-color 0.2s, background-color 0.2s; }
#dkos .st-ch:hover { border-color: rgba(46,242,160,0.5); background: rgba(46,242,160,0.07); }
#dkos .st-ch.cur { border-color: var(--mint); }
#dkos .st-ch .n { font: 800 11px var(--os-mono); color: var(--mint); }
#dkos .st-ch .t { font: 700 14px var(--os-sans); }
#dkos .st-ch .s { font: 500 11px var(--os-mono); color: #8b98aa; }
#dkos .st-ch .ok { position: absolute; top: 10px; right: 12px; font-style: normal; font-weight: 700; color: var(--mint); }
#dkos .st-tr { display: flex; flex-direction: column; gap: 6px; max-width: 760px; font-size: 13px; line-height: 1.55; color: #cfdbe9; user-select: text; -webkit-user-select: text; }
#dkos .st-tr h4 { margin: 12px 0 2px; font: 700 12px var(--os-mono); color: var(--mint); }
#dkos .st-tr h4 span { margin-left: 6px; font-weight: 500; color: #7d8aa0; }
#dkos .st-tr p { margin: 0; }
#dkos .st-tr .log { font-family: var(--os-mono); font-size: 12px; color: #9fe9c8; }
#dkos .st-tr .dk b { margin-right: 6px; font-family: var(--os-mono); font-size: 12px; color: var(--mint); }
html[data-fx="lite"] #dkos .st-grain { display: none; }
html[data-fx="lite"] #dkos .st-ghud, html[data-fx="lite"] #dkos .st-menu { backdrop-filter: none; -webkit-backdrop-filter: none; background: rgba(4,7,12,0.94); }
`
