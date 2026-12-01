// Shared core for the cv-server shell and DK-OS: site facts, the notes "filesystem"
// built from the content index, and a shell that can live in any container.

export const HOST = "cv-server"
export const USER = "guest"
export const OWNER_NAME = "Donat Kryeziu"
export const LINKEDIN = "https://www.linkedin.com/in/donat-kryeziu-208b59396/"
export const GITHUB = "https://github.com/DonatKryeziu"
export const SITE = "donatkryeziu.github.io"
const STUDY_START_YEAR = 2025

export const ART = [
  "██████╗ ██╗  ██╗",
  "██╔══██╗██║ ██╔╝",
  "██║  ██║█████╔╝ ",
  "██║  ██║██╔═██╗ ",
  "██████╔╝██║  ██╗",
  "╚═════╝ ╚═╝  ╚═╝",
].join("\n")

export function studyYear(): string {
  const now = new Date()
  let y = now.getFullYear() - STUDY_START_YEAR + (now.getMonth() >= 8 ? 1 : 0)
  y = Math.max(1, Math.min(4, y))
  return ["1st", "2nd", "3rd", "4th"][y - 1] + " year"
}

export function fetchRows(): [string, string][] {
  return [
    ["Student", "RIT Kosovo · " + studyYear()],
    ["Focus", "Cloud + Cybersecurity"],
    ["Shell", "bash, Linux is home"],
    ["Last op", "ICDC 2026 · Linux Defender B · Team 22"],
    ["Learning", "CCNA, AWS, Terraform"],
    ["Next", "co-op · Fall 2027"],
    ["Location", "Kosovo"],
    ["Notes", noteCount() + " markdown files"],
  ]
}

// ---------------------------------------------------------------- helpers

export function esc(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

export function el(tag: string, cls?: string, html?: string): HTMLElement {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (html !== undefined) e.innerHTML = html
  return e
}

export function basePath(): string {
  return document.body?.dataset.basepath ?? ""
}

export function currentSlug(): string {
  return document.body?.dataset.slug ?? "index"
}

export function slugToUrl(slug: string): string {
  let p = slug
  if (p === "index") p = ""
  else if (p.endsWith("/index")) p = p.slice(0, -5)
  return basePath() + "/" + p
}

export function go(url: string) {
  const u = new URL(url, window.location.origin)
  const nav = (window as any).spaNavigate
  if (typeof nav === "function") nav(u, false)
  else window.location.assign(u)
}

export function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/\.md$/, "")
    .replace(/[\s_\-]+/g, "-")
}

export const reduceMotion =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

// ---------------------------------------------------------------- notes filesystem

export interface Entry {
  slug: string
  title: string
  content: string
  tags: string[]
  name: string
  dir: Dir
}

export interface Dir {
  name: string
  slug: string
  dirs: Map<string, Dir>
  files: Map<string, Entry>
  parent: Dir | null
}

function newDir(name: string, slug: string, parent: Dir | null): Dir {
  return { name, slug, dirs: new Map(), files: new Map(), parent }
}

export const fs = {
  root: newDir("~", "", null) as Dir,
  entries: [] as Entry[],
}

let indexPromise: Promise<void> | null = null
let indexSource: (() => Promise<any>) | null = null
const indexListeners: (() => void)[] = []

export function noteCount(): number {
  return fs.entries.length
}

export function setIndexSource(src: () => Promise<any>) {
  indexSource = src
}

export function onIndex(fn: () => void) {
  indexListeners.push(fn)
  if (fs.entries.length) fn()
}

const decoder = typeof document !== "undefined" ? document.createElement("textarea") : null

function decodeEntities(s: string): string {
  if (!decoder || !s.includes("&")) return s
  decoder.innerHTML = s
  return decoder.value
}

// Optional source of rendered note HTML, so `cat` can format headings, lists and tables.
let htmlSource: ((slug: string) => Promise<string>) | null = null

export function setHtmlSource(fn: (slug: string) => Promise<string>) {
  htmlSource = fn
}

export function htmlToTerm(html: string): string {
  const box = el("div", "", html)
  const root = (box.querySelector(".markdown-rendered") as HTMLElement | null) ?? box
  const out: string[] = []
  const T = (n: Element | null | undefined) => (n?.textContent ?? "").replace(/\s+/g, " ").trim()
  const walk = (n: Element, depth = 0) => {
    const tag = n.tagName
    if (tag === "H1") return
    if (tag === "H2") out.push(`\n<span class="dk-c-mint">## ${esc(T(n))}</span>`)
    else if (tag === "H3" || tag === "H4") out.push(`<span class="dk-c-cyan">### ${esc(T(n))}</span>`)
    else if (tag === "P") {
      const t = T(n)
      if (t) out.push(esc(t))
    } else if (tag === "UL" || tag === "OL") {
      let i = 0
      n.querySelectorAll(":scope > li").forEach((li) => {
        i++
        const own = [...li.childNodes]
          .filter((c) => !(c instanceof Element && (c.tagName === "UL" || c.tagName === "OL")))
          .map((c) => c.textContent ?? "")
          .join(" ")
          .replace(/\s+/g, " ")
          .trim()
        out.push(`${"  ".repeat(depth + 1)}<span class="dk-c-mint">${tag === "OL" ? i + "." : "•"}</span> ${esc(own)}`)
        li.querySelectorAll(":scope > ul, :scope > ol").forEach((sub) => walk(sub, depth + 1))
      })
    } else if (tag === "TABLE") {
      const heads = [...n.querySelectorAll("thead th")].map(T)
      n.querySelectorAll("tbody tr").forEach((tr) => {
        const cells = [...tr.querySelectorAll("td")].map(T)
        if (!cells.length) return
        out.push(`<span class="dk-c-bright">▸ ${esc(cells[0])}</span>`)
        cells.slice(1).forEach((c, i) => {
          if (c) out.push(`    <span class="dk-c-dim">${esc((heads[i + 1] ?? "").toLowerCase())}:</span> ${esc(c)}`)
        })
      })
    } else if (tag === "PRE") {
      const lines = [...n.querySelectorAll("[data-line]")]
      const code = lines.length ? lines.map((l) => l.textContent ?? "").join("\n") : n.textContent ?? ""
      out.push(`<span class="dk-c-amber">${esc(code.replace(/\n+$/, ""))}</span>`)
    } else if (tag === "BLOCKQUOTE") {
      const title = T(n.querySelector(".callout-title"))
      const body = n.classList.contains("callout") ? T(n.querySelector(".callout-content")) : T(n)
      if (title) out.push(`<span class="dk-c-cyan">│ ${esc(title)}</span>`)
      if (body) out.push(`<span class="dk-c-cyan">│</span> ${esc(body)}`)
    } else if (tag === "HR") out.push(`<span class="dk-c-dim">${"─".repeat(30)}</span>`)
    else if (tag === "DIV" || tag === "SECTION") [...n.children].forEach((c) => walk(c, depth))
  }
  ;[...root.children].forEach((c) => walk(c))
  return out.join("\n").replace(/^\n+/, "")
}

function buildIndex(data: Record<string, any>) {
  const root = newDir("~", "", null)
  const entries: Entry[] = []
  for (const [slug, d] of Object.entries(data ?? {})) {
    if (!d || typeof slug !== "string" || slug.startsWith("tags/")) continue
    if (slug.endsWith("/index") && !String(d.content ?? "").trim()) continue
    const slugParts = slug.split("/")
    let fileParts = slugParts.slice()
    if (typeof d.filePath === "string" && d.filePath.length > 0) {
      const fp = d.filePath
        .replace(/\\/g, "/")
        .replace(/^\.?\/?content\//, "")
        .replace(/\.md$/i, "")
      const parts = fp.split("/")
      if (parts.length === slugParts.length) fileParts = parts
    }
    let dir = root
    for (let i = 0; i < fileParts.length - 1; i++) {
      const key = norm(fileParts[i])
      let next = dir.dirs.get(key)
      if (!next) {
        next = newDir(fileParts[i], slugParts.slice(0, i + 1).join("/"), dir)
        dir.dirs.set(key, next)
      }
      dir = next
    }
    const name = fileParts[fileParts.length - 1] + ".md"
    const title = decodeEntities(String(d.title ?? name))
    let content = decodeEntities(String(d.content ?? ""))
    if (content.startsWith(title + "\n")) content = content.slice(title.length + 1)
    const entry: Entry = {
      slug,
      title,
      content,
      tags: Array.isArray(d.tags) ? d.tags : [],
      name,
      dir,
    }
    dir.files.set(norm(name), entry)
    entries.push(entry)
  }
  fs.root = root
  fs.entries = entries
}

export function loadIndex(): Promise<void> {
  if (indexPromise) return indexPromise
  const fallback = () => fetch(basePath() + "/static/contentIndex.json").then((r) => r.json())
  let source: Promise<any>
  try {
    if (indexSource) source = indexSource()
    else
      source =
        typeof (globalThis as any).fetchData !== "undefined"
          ? (globalThis as any).fetchData
          : typeof fetchData !== "undefined"
            ? fetchData
            : fallback()
  } catch {
    source = fallback()
  }
  indexPromise = Promise.resolve(source)
    .then((data) => buildIndex(data))
    .catch(() => buildIndex({}))
    .then(() => indexListeners.forEach((fn) => fn()))
  return indexPromise
}

export function dirPath(d: Dir): string {
  const parts: string[] = []
  let cur: Dir | null = d
  while (cur && cur.parent) {
    parts.unshift(cur.name)
    cur = cur.parent
  }
  return parts.length ? "~/" + parts.join("/") : "~"
}

export function entryPath(e: Entry): string {
  const d = dirPath(e.dir)
  return (d === "~" ? "~/" : d + "/") + e.name
}

export function dirForSlug(slug: string): Dir {
  const e = fs.entries.find((x) => x.slug === slug)
  return e ? e.dir : fs.root
}

export function entryBySlug(slug: string): Entry | undefined {
  return fs.entries.find((x) => x.slug === slug)
}

function matchIn<T>(map: Map<string, T>, seg: string): T | undefined {
  const n = norm(seg)
  if (map.has(n)) return map.get(n)
  const hits = [...map.entries()].filter(([k]) => k.startsWith(n))
  return hits.length === 1 ? hits[0][1] : undefined
}

export function resolvePath(input: string, from: Dir): { dir?: Dir; file?: Entry } | null {
  let p = input.trim()
  if (p === "") return { dir: from }
  let cur: Dir = from
  if (p.startsWith("~")) {
    cur = fs.root
    p = p.slice(1)
  } else if (p.startsWith("/")) {
    cur = fs.root
  }
  const segs = p.split("/").filter((s) => s.length > 0)
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i]
    const last = i === segs.length - 1
    if (s === ".") continue
    if (s === "..") {
      cur = cur.parent ?? cur
      continue
    }
    const d = matchIn(cur.dirs, s)
    if (d) {
      cur = d
      continue
    }
    if (last) {
      const f = matchIn(cur.files, s)
      if (f) return { file: f }
    }
    return null
  }
  return { dir: cur }
}

export function findEntry(...keys: string[]): Entry | undefined {
  for (const k of keys) {
    const n = norm(k)
    if (!n) continue
    const exact = fs.entries.find((e) => norm(e.name) === n)
    if (exact) return exact
    const part = fs.entries.find((e) => norm(e.name).includes(n) || norm(e.title).includes(n))
    if (part) return part
  }
  return undefined
}

export function searchEntries(q: string, limit = 8): { entry: Entry; snippet: string }[] {
  const lc = q.trim().toLowerCase()
  if (!lc) return []
  const scored: { entry: Entry; score: number; snippet: string }[] = []
  for (const e of fs.entries) {
    const t = e.title.toLowerCase()
    const text = e.content.replace(/\s+/g, " ")
    const at = text.toLowerCase().indexOf(lc)
    let score = 0
    if (t.includes(lc)) score += t.startsWith(lc) ? 30 : 20
    if (e.name.toLowerCase().includes(lc)) score += 10
    if (at >= 0) score += 5
    if (!score) continue
    let snippet = ""
    if (at >= 0) {
      const s = Math.max(0, at - 40)
      const raw = text.slice(s, at + lc.length + 60)
      const rel = at - s
      snippet =
        (s > 0 ? "…" : "") +
        esc(raw.slice(0, rel)) +
        `<mark>${esc(raw.slice(rel, rel + lc.length))}</mark>` +
        esc(raw.slice(rel + lc.length)) +
        "…"
    }
    scored.push({ entry: e, score, snippet })
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit)
}

// ---------------------------------------------------------------- shell

export interface ShellCmd {
  desc: string
  hidden?: boolean
  run: (args: string[], sh: Shell) => void | Promise<void>
}

export interface ShellHooks {
  openEntry: (e: Entry) => void
  openDir?: (d: Dir) => void
  close?: () => void
  extra?: Record<string, ShellCmd>
  title?: string
}

export interface Shell {
  run: (line: string, echo?: boolean) => Promise<void>
  print: (html: string, cls?: string) => HTMLElement
  err: (msg: string) => void
  clear: () => void
  focus: () => void
  greet: () => void
  setCwdForSlug: (slug: string) => void
  catEntry: (e: Entry) => Promise<void>
}

function tokenize(line: string): string[] {
  const out: string[] = []
  let cur = ""
  let q: string | null = null
  let has = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q) {
      if (c === q) q = null
      else cur += c
      continue
    }
    if (c === '"' || c === "'") {
      q = c
      has = true
      continue
    }
    if (c === "\\" && i + 1 < line.length) {
      cur += line[++i]
      has = true
      continue
    }
    if (/\s/.test(c)) {
      if (cur.length || has) out.push(cur)
      cur = ""
      has = false
      continue
    }
    cur += c
  }
  if (cur.length || has) out.push(cur)
  return out
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) dp[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
  return dp[a.length][b.length]
}

function lastTokenStart(value: string): number {
  let start = 0
  let q: string | null = null
  for (let i = 0; i < value.length; i++) {
    const c = value[i]
    if (q) {
      if (c === q) q = null
      continue
    }
    if (c === '"' || c === "'") q = c
    else if (c === "\\") i++
    else if (/\s/.test(c)) start = i + 1
  }
  return start
}

function escSpaces(s: string): string {
  return s.replace(/ /g, "\\ ")
}

function quote(p: string): string {
  return /\s/.test(p) ? `"${p}"` : p
}

function commonPrefix(list: string[]): string {
  if (!list.length) return ""
  let p = list[0]
  for (const s of list) while (!s.toLowerCase().startsWith(p.toLowerCase())) p = p.slice(0, -1)
  return p
}

const startedAt = Date.now()

export function uptimeText(short: boolean): string {
  const mins = Math.floor((Date.now() - startedAt) / 60000)
  if (short) return mins < 60 ? mins + "m" : Math.floor(mins / 60) + "h" + (mins % 60) + "m"
  return mins === 1 ? "1 min" : mins + " min"
}

export function createShell(
  out: HTMLElement,
  input: HTMLInputElement,
  promptEl: HTMLElement,
  hooks: ShellHooks,
): Shell {
  let cwd: Dir = fs.root
  const history: string[] = []
  let histPos = 0
  let greeted = false

  const promptHtml = () =>
    `<span class="dk-p-u">${USER}@${HOST}</span><span class="dk-p-s">:</span><span class="dk-p-d">${esc(
      dirPath(cwd),
    )}</span><span class="dk-p-s">$</span>`

  const renderPrompt = () => {
    promptEl.innerHTML = promptHtml()
  }

  const print = (html: string, cls?: string): HTMLElement => {
    const line = el("div", cls ?? "", html)
    out.appendChild(line)
    out.scrollTop = out.scrollHeight
    return line
  }

  const err = (msg: string) => {
    print(`<span class="dk-c-red">${esc(msg)}</span>`)
  }

  const fileLink = (e: Entry, label?: string) =>
    `<span class="dk-link dk-file" data-cmd="cat ${esc(quote(entryPath(e)))}" title="${esc(e.title)}">${esc(
      label ?? e.name,
    )}</span>`

  const dirLink = (d: Dir, label?: string) =>
    `<span class="dk-link dk-folder" data-cmd="cd ${esc(quote(dirPath(d)))} &amp;&amp; ls">${esc(
      label ?? d.name + "/",
    )}</span>`

  const catEntry = async (e: Entry) => {
    const body = e.content.replace(/\n{3,}/g, "\n\n").trim()
    const limit = 1100
    let shown = body.slice(0, limit)
    if (body.length > limit) shown = shown.slice(0, shown.lastIndexOf(" ")) + " …"
    print(
      `<span class="dk-c-dim">──</span> <span class="dk-c-bright">${esc(e.title)}</span> <span class="dk-c-dim">· ${esc(
        entryPath(e),
      )}</span>`,
    )
    if (e.tags.length)
      print(
        `<span class="dk-c-dim">tags:</span> ${e.tags
          .map((t) => `<span class="dk-c-pink">#${esc(t)}</span>`)
          .join(" ")}`,
      )
    const holder = print(htmlSource ? `<span class="dk-c-dim">reading ${esc(e.name)} …</span>` : esc(shown || "(empty note)"), "dk-preview")
    if (htmlSource) {
      const html = await htmlSource(e.slug).catch(() => "")
      const formatted = html ? htmlToTerm(html) : ""
      holder.className = formatted ? "dk-cat" : "dk-preview"
      holder.innerHTML = formatted || esc(shown || "(empty note)")
    }
    print(`<span class="dk-link" data-open="${esc(e.slug)}">[ open full note → ]</span>`)
    out.scrollTop = out.scrollHeight
  }

  const catByKeys = async (label: string, ...keys: string[]) => {
    const e = findEntry(...keys)
    if (e) await catEntry(e)
    else err(`${label}: note not found`)
  }

  const commands: Record<string, ShellCmd> = {
    help: {
      desc: "list the commands",
      run: () => {
        print(`<span class="dk-c-bright">${HOST} shell</span> <span class="dk-c-dim">· commands you can run</span>`)
        for (const [name, c] of Object.entries(commands)) {
          if (c.hidden) continue
          print(
            `  <span class="dk-link dk-c-mint" data-cmd="${name}">${name.padEnd(11, " ")}</span><span class="dk-c-dim">${esc(
              c.desc,
            )}</span>`,
          )
        }
        print(`<span class="dk-c-dim">paths work like bash: cd "MY JOURNEY", cat ~/Skills.md, cd .., ls -la</span>`)
      },
    },
    whoami: {
      desc: "who runs this server",
      run: () => {
        print(`<span class="dk-c-mint">${USER}</span> <span class="dk-c-dim">(you, a visitor)</span>`)
        print(
          `Server owner: <span class="dk-c-bright">${OWNER_NAME}</span>, CIT student at RIT Kosovo heading for cloud and cybersecurity. Most at home in a Linux terminal.`,
        )
      },
    },
    neofetch: {
      desc: "system summary",
      run: () => {
        const rows = fetchRows()
          .map(([k, v]) => `<span class="dk-c-mint">${esc(k.padEnd(9, " "))}</span> ${esc(v)}`)
          .join("\n")
        print(
          `<div class="dk-fetch-t"><div class="dk-art-t">${ART}</div><div><span class="dk-c-bright">donat</span>@${HOST}\n<span class="dk-c-dim">${"─".repeat(
            26,
          )}</span>\n${rows}</div></div>`,
        )
      },
    },
    ls: {
      desc: "list files and folders",
      run: (args) => {
        const target = args.find((a) => !a.startsWith("-")) ?? ""
        const r = resolvePath(target, cwd)
        if (!r) return err(`ls: cannot access '${target}': No such file or directory`)
        if (r.file) {
          print(fileLink(r.file))
          return
        }
        const d = r.dir!
        const items: string[] = []
        if (d.parent) items.push(dirLink(d.parent, "../"))
        ;[...d.dirs.values()].sort((a, b) => a.name.localeCompare(b.name)).forEach((x) => items.push(dirLink(x)))
        ;[...d.files.values()].sort((a, b) => a.name.localeCompare(b.name)).forEach((f) => items.push(fileLink(f)))
        if (items.length === 0) print(`<span class="dk-c-dim">(empty)</span>`)
        else print(`<div class="dk-grid">${items.map((i) => `<span>${i}</span>`).join("")}</div>`)
      },
    },
    cd: {
      desc: "change folder",
      run: (args) => {
        const target = args[0] ?? "~"
        const r = resolvePath(target, cwd)
        if (!r) return err(`cd: ${target}: No such file or directory`)
        if (r.file) return err(`cd: ${target}: Not a directory (try: cat ${target})`)
        cwd = r.dir!
        renderPrompt()
      },
    },
    pwd: {
      desc: "print current folder",
      run: () => {
        print(esc(dirPath(cwd).replace(/^~/, "/home/donat")))
      },
    },
    cat: {
      desc: "read a note right here",
      run: async (args) => {
        if (!args.length) return err("cat: missing file operand (try: ls)")
        for (const a of args) {
          const r = resolvePath(a, cwd)
          if (!r) err(`cat: ${a}: No such file or directory`)
          else if (r.dir) err(`cat: ${a}: Is a directory`)
          else await catEntry(r.file!)
        }
      },
    },
    open: {
      desc: "open a note in a full view",
      run: (args) => {
        const a = args[0] ?? "."
        const r = resolvePath(a, cwd)
        if (!r) return err(`open: ${a}: No such file or directory`)
        if (r.file) {
          print(`<span class="dk-c-dim">opening</span> ${esc(entryPath(r.file))}`)
          hooks.openEntry(r.file)
        } else if (hooks.openDir) {
          hooks.openDir(r.dir!)
        } else {
          const idx = r.dir!.files.get("index")
          if (idx) hooks.openEntry(idx)
        }
      },
    },
    tree: {
      desc: "show every note as a tree",
      run: (args) => {
        const r = resolvePath(args[0] ?? "~", cwd)
        if (!r || !r.dir) return err("tree: not a folder")
        const lines: string[] = [`<span class="dk-c-cyan">${esc(dirPath(r.dir))}</span>`]
        let nd = 0
        let nf = 0
        const walk = (d: Dir, prefix: string) => {
          const ds = [...d.dirs.values()].sort((a, b) => a.name.localeCompare(b.name))
          const fl = [...d.files.values()].sort((a, b) => a.name.localeCompare(b.name))
          const all: (Dir | Entry)[] = [...ds, ...fl]
          all.forEach((item, i) => {
            const last = i === all.length - 1
            const branch = `<span class="dk-c-dim">${prefix}${last ? "└── " : "├── "}</span>`
            if ("dirs" in item) {
              nd++
              lines.push(branch + dirLink(item))
              walk(item, prefix + (last ? "    " : "│   "))
            } else {
              nf++
              lines.push(branch + fileLink(item))
            }
          })
        }
        walk(r.dir, "")
        lines.push(`\n<span class="dk-c-dim">${nd} directories, ${nf} files</span>`)
        print(lines.join("\n"))
      },
    },
    grep: {
      desc: "search every note: grep linux",
      run: (args) => {
        const term = args.filter((a) => !a.startsWith("-")).join(" ").trim()
        if (!term) return err("usage: grep <word>")
        const hits = searchEntries(term, 10)
        if (!hits.length) {
          print(`<span class="dk-c-dim">no matches for "${esc(term)}"</span>`)
          return
        }
        hits.forEach((h) =>
          print(
            `${fileLink(h.entry, entryPath(h.entry))}${h.snippet ? `\n  <span class="dk-c-dim">${h.snippet}</span>` : ""}`,
          ),
        )
      },
    },
    experience: { desc: "competition and work experience", run: () => catByKeys("experience", "cyber-defense-competition", "icdc") },
    skills: { desc: "what I can do", run: () => catByKeys("skills", "skills") },
    projects: { desc: "what I am building", run: () => catByKeys("projects", "projects") },
    timeline: { desc: "where I have been and where I am going", run: () => catByKeys("timeline", "timeline") },
    contact: {
      desc: "how to reach me",
      run: () => {
        print(`<span class="dk-c-mint">linkedin</span>  <a href="${LINKEDIN}" target="_blank" rel="noopener">${LINKEDIN}</a>`)
        print(`<span class="dk-c-mint">github  </span>  <a href="${GITHUB}" target="_blank" rel="noopener">${GITHUB}</a>`)
      },
    },
    history: {
      desc: "commands you ran",
      run: () => {
        history.forEach((h, i) => print(`<span class="dk-c-dim">${String(i + 1).padStart(4, " ")}</span>  ${esc(h)}`))
      },
    },
    clear: {
      desc: "clear the screen",
      run: () => {
        out.innerHTML = ""
      },
    },
    exit: {
      desc: "close this terminal",
      run: () => hooks.close?.(),
    },
    date: { desc: "", hidden: true, run: () => void print(esc(new Date().toString())) },
    uptime: {
      desc: "",
      hidden: true,
      run: () => void print(`up ${uptimeText(false)}, 1 user, load average: 0.42, 0.37, 0.31`),
    },
    uname: {
      desc: "",
      hidden: true,
      run: (args) => void print(args.includes("-a") ? `DK-OS ${HOST} 6.18.0-cv #2026 SMP x86_64 GNU/Linux` : "DK-OS"),
    },
    echo: { desc: "", hidden: true, run: (args) => void print(esc(args.join(" "))) },
    sudo: {
      desc: "",
      hidden: true,
      run: () => {
        print(`[sudo] password for ${USER}: `)
        print(`<span class="dk-c-red">${USER} is not in the sudoers file. This incident will be reported.</span>`)
      },
    },
    rm: {
      desc: "",
      hidden: true,
      run: () =>
        void print(
          `<span class="dk-c-red">rm: permission denied.</span> <span class="dk-c-dim">This box was hardened by a Linux Defender. Try: experience</span>`,
        ),
    },
    ssh: {
      desc: "",
      hidden: true,
      run: (args) =>
        void print(
          `<span class="dk-c-dim">ssh: connect to host ${esc(args[0] ?? "")} port 22:</span> <span class="dk-c-red">Connection refused</span> <span class="dk-c-dim">(fail2ban is watching)</span>`,
        ),
    },
  }

  if (hooks.extra) Object.assign(commands, hooks.extra)

  const aliases: Record<string, string> = {
    ll: "ls",
    la: "ls",
    dir: "ls",
    man: "help",
    "?": "help",
    find: "grep",
    search: "grep",
    less: "cat",
    more: "cat",
    view: "cat",
    quit: "exit",
    cls: "clear",
    about: "whoami",
    icdc: "experience",
    skill: "skills",
    project: "projects",
  }

  const shell: Shell = {
    print,
    err,
    catEntry,
    clear: () => {
      out.innerHTML = ""
    },
    focus: () => input.focus({ preventScroll: true }),
    setCwdForSlug: (slug: string) => {
      cwd = dirForSlug(slug)
      renderPrompt()
    },
    greet: () => {
      if (greeted) return
      greeted = true
      print(`<div class="dk-art-t">${ART}</div>`)
      print(`Welcome to <span class="dk-c-bright">${HOST}</span>, the interactive side of ${OWNER_NAME}'s CV.`)
      print(
        `Type <span class="dk-link dk-c-mint" data-cmd="help">help</span> for commands, or click any <span class="dk-c-cyan">folder/</span> or <span class="dk-c-mint">file.md</span>. <span class="dk-c-dim">Tab completes, ↑ ↓ for history.</span>`,
      )
      print("")
    },
    run: async (line: string, echo = true) => {
      await loadIndex()
      if (echo) print(`${promptHtml()} ${esc(line)}`)
      const trimmed = line.trim()
      if (!trimmed) return
      history.push(trimmed)
      histPos = history.length
      document.dispatchEvent(new CustomEvent("dkos:ach", { detail: "cmd" }))
      for (const part of trimmed.split("&&")) {
        const toks = tokenize(part)
        if (!toks.length) continue
        let name = toks[0].toLowerCase()
        name = aliases[name] ?? name
        const cmd = commands[name]
        if (!cmd) {
          const visible = Object.keys(commands).filter((k) => !commands[k].hidden)
          const best = visible
            .map((k) => [k, levenshtein(name, k)] as [string, number])
            .sort((a, b) => a[1] - b[1])[0]
          err(`bash: ${toks[0]}: command not found`)
          if (best && best[1] <= 2)
            print(
              `<span class="dk-c-dim">did you mean</span> <span class="dk-link dk-c-mint" data-cmd="${best[0]}">${best[0]}</span><span class="dk-c-dim">?</span>`,
            )
          break
        }
        try {
          await cmd.run(toks.slice(1), shell)
        } catch (e) {
          err(`${name}: ${String(e)}`)
        }
      }
      out.scrollTop = out.scrollHeight
    },
  }

  const completions = (value: string) => {
    const from = lastTokenStart(value)
    const head = tokenize(value.slice(0, from))
    const partial = tokenize(value.slice(from))[0] ?? ""
    if (head.length === 0) {
      const pre = partial.toLowerCase()
      const opts = Object.keys(commands).filter((k) => !commands[k].hidden && k.startsWith(pre))
      return { from, options: opts.map((o) => o + " "), display: opts }
    }
    const slash = partial.lastIndexOf("/")
    const dirPart = slash >= 0 ? partial.slice(0, slash + 1) : ""
    const namePart = slash >= 0 ? partial.slice(slash + 1) : partial
    const r = resolvePath(dirPart, cwd)
    if (!r || !r.dir) return { from, options: [] as string[], display: [] as string[] }
    const n = norm(namePart)
    const options: string[] = []
    const display: string[] = []
    r.dir.dirs.forEach((d, k) => {
      if (k.startsWith(n)) {
        options.push(escSpaces(dirPart + d.name + "/"))
        display.push(d.name + "/")
      }
    })
    r.dir.files.forEach((f, k) => {
      if (k.startsWith(n)) {
        options.push(escSpaces(dirPart + f.name) + " ")
        display.push(f.name)
      }
    })
    return { from, options, display }
  }

  input.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault()
      const v = input.value
      input.value = ""
      shell.run(v, true)
    } else if (ev.key === "Tab") {
      ev.preventDefault()
      const v = input.value
      const c = completions(v)
      if (!c.options.length) return
      if (c.options.length === 1) input.value = v.slice(0, c.from) + c.options[0]
      else {
        const pre = commonPrefix(c.options)
        if (pre.length > v.length - c.from) input.value = v.slice(0, c.from) + pre
        print(`${promptHtml()} ${esc(v)}`)
        print(`<div class="dk-grid">${c.display.map((d) => `<span>${esc(d)}</span>`).join("")}</div>`)
      }
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault()
      if (histPos > 0) histPos--
      input.value = history[histPos] ?? input.value
    } else if (ev.key === "ArrowDown") {
      ev.preventDefault()
      if (histPos < history.length) histPos++
      input.value = history[histPos] ?? ""
    } else if (ev.key === "l" && ev.ctrlKey) {
      ev.preventDefault()
      out.innerHTML = ""
    } else if (ev.key === "c" && ev.ctrlKey && !window.getSelection()?.toString()) {
      ev.preventDefault()
      print(`${promptHtml()} ${esc(input.value)}^C`)
      input.value = ""
    }
  })

  out.addEventListener("click", (ev) => {
    const t = (ev.target as HTMLElement).closest("[data-cmd],[data-open]") as HTMLElement | null
    if (!t) return
    ev.preventDefault()
    if (t.dataset.cmd) shell.run(t.dataset.cmd, true)
    else if (t.dataset.open) {
      const e = entryBySlug(t.dataset.open)
      if (e) hooks.openEntry(e)
    }
  })

  renderPrompt()
  onIndex(() => {
    if (!history.length) {
      cwd = fs.root
      renderPrompt()
    }
  })
  return shell
}
