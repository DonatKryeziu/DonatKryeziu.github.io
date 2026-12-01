// Quick CV: a one-page résumé assembled at runtime from the published notes. It is shown
// as a full page (the recruiter-friendly mode) or inside a DK-OS window, and it prints to
// a clean PDF. Every line comes from a note, so editing the notes updates the CV.

import { GITHUB, LINKEDIN, OWNER_NAME, SITE, el, esc, fs, loadIndex, studyYear } from "./cvshell"

export interface CvExperience {
  slug: string
  title: string
  when: string
  role: string
  bullets: string[]
}

export interface CvProject {
  title: string
  status: string
  desc: string
  details: string[]
}

export interface CvData {
  summary: string
  heading: { label: string; text: string }[]
  experience: CvExperience[]
  projects: CvProject[]
  planned: { label: string; text: string }[]
  skills: { area: string; what: string; level: string }[]
  tools: string[]
  learning: string[]
  semesters: { label: string; inProgress: boolean; courses: string[]; order: number }[]
  before: string[]
  coop: string
  slugs: Record<string, string>
}

const txt = (n: Element | null | undefined) => (n?.textContent ?? "").replace(/\s+/g, " ").trim()

function section(root: Element | null, re: RegExp): Element[] {
  if (!root) return []
  const kids = [...root.children]
  const i = kids.findIndex((k) => k.tagName === "H2" && re.test(txt(k)))
  if (i < 0) return []
  const out: Element[] = []
  for (let j = i + 1; j < kids.length && kids[j].tagName !== "H2"; j++) out.push(kids[j])
  return out
}

function items(nodes: Element[]): Element[] {
  return nodes.flatMap((n) => (n.tagName === "UL" || n.tagName === "OL" ? [...n.querySelectorAll(":scope > li")] : []))
}

function splitLabel(s: string): { label: string; text: string } {
  const i = s.indexOf(": ")
  return i > 0 && i < 40 ? { label: s.slice(0, i), text: s.slice(i + 2) } : { label: "", text: s }
}

const linkSlug = (a: Element) => ((a as HTMLElement).dataset.slug ?? "").replace(/^\//, "")

let cache: Promise<CvData> | null = null

export function buildCv(getNoteHtml: (slug: string) => Promise<string>): Promise<CvData> {
  if (cache) return cache
  cache = (async () => {
    await loadIndex()
    const parse = async (slug?: string): Promise<HTMLElement | null> => {
      if (!slug) return null
      const html = await getNoteHtml(slug).catch(() => "")
      if (!html) return null
      const box = el("div", "", html)
      return (box.querySelector(".markdown-rendered") as HTMLElement | null) ?? box
    }
    const find = (name: string) => fs.entries.find((e) => e.slug === name || e.slug.endsWith("/" + name))
    const slugs: Record<string, string> = {}
    for (const k of ["timeline", "skills", "projects"]) {
      const e = find(k)
      if (e) slugs[k] = e.slug
    }
    const [home, timeline, skillsDoc, projectsDoc] = await Promise.all([
      parse("index"),
      parse(slugs.timeline),
      parse(slugs.skills),
      parse(slugs.projects),
    ])

    const summary = txt(home?.querySelector(":scope > p"))
    const heading = items(section(home, /heading/i)).map((li) => splitLabel(txt(li)))

    const experience: CvExperience[] = []
    const expEntries = fs.entries.filter((e) => e.tags.some((t) => String(t).toLowerCase() === "experience"))
    const expDocs = await Promise.all(expEntries.map((e) => parse(e.slug)))
    expEntries.forEach((e, i) => {
      const d = expDocs[i]
      const bullets = items(section(d, /key contributions/i)).map(txt).filter(Boolean)
      if (!bullets.length) return
      const roleP = section(d, /one sentence|summary/i).find((n) => n.tagName === "P")
      let when = ""
      if (timeline) {
        const a = [...timeline.querySelectorAll("a")].find((x) => linkSlug(x) === e.slug)
        when = txt(a?.closest("li")?.querySelector("strong"))
      }
      experience.push({ slug: e.slug, title: e.title, when, role: txt(roleP), bullets })
    })

    const projects: CvProject[] = []
    const planned: { label: string; text: string }[] = []
    if (projectsDoc) {
      let status = ""
      let cur: CvProject | null = null
      for (const n of [...projectsDoc.children]) {
        const t = txt(n)
        if (n.tagName === "H2") {
          status = t
          cur = null
        } else if (n.tagName === "H3") {
          cur = { title: t, status, desc: "", details: [] }
          projects.push(cur)
        } else if (cur && n.tagName === "P" && !cur.desc) {
          const pointsAtExperience = [...n.querySelectorAll("a")].some((a) => experience.some((x) => x.slug === linkSlug(a)))
          if (pointsAtExperience) {
            projects.pop()
            cur = null
          } else cur.desc = t
        } else if (cur && n.tagName === "UL") cur.details.push(...items([n]).map(txt))
        else if (!cur && n.tagName === "UL" && /plan/i.test(status)) planned.push(...items([n]).map((li) => splitLabel(txt(li))))
      }
    }

    const skills = skillsDoc
      ? [...skillsDoc.querySelectorAll("table tbody tr")]
          .map((tr) => [...tr.querySelectorAll("td")])
          .filter((c) => c.length >= 3)
          .map((c) => ({ area: txt(c[0]), what: txt(c[1]), level: txt(c[2]) }))
      : []
    const toolsP = section(skillsDoc, /tools/i).find((n) => n.tagName === "P")
    const tools = txt(toolsP)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
    const learning = items(section(skillsDoc, /learning next/i)).map(txt)

    const semEntries = fs.entries.filter((e) => /semester/i.test(e.slug))
    const semDocs = await Promise.all(semEntries.map((e) => parse(e.slug)))
    const seasons: Record<string, number> = { spring: 0.2, summer: 0.5, fall: 0.8, winter: 0.95 }
    const semesters = semEntries
      .map((e, i) => {
        const d = semDocs[i]
        const label = e.title.replace(/^semester\s+/i, "")
        const m = label.match(/(spring|summer|fall|winter)\s+(\d{4})/i)
        const order = m ? Number(m[2]) + seasons[m[1].toLowerCase()] : 0
        const inProgress = /status\s*:\s*in progress/i.test(txt(d))
        const names: string[] = []
        for (const li of d ? [...d.querySelectorAll("li")] : []) {
          const cm = txt(li).match(/^([A-Z]{3,5})\.\d+[^\s-]*\s*-\s*(.+)$/)
          if (!cm || !["NSSA", "CSEC", "GCIS", "ISTE"].includes(cm[1])) continue
          const name = cm[2].replace(/\s*\(.*\)\s*$/, "").trim()
          if (/seminar|connections/i.test(name) || /_|\w&\w/.test(name)) continue
          names.push(name)
        }
        const courses = [...new Set(names)].filter(
          (c) => !(/\slab$/i.test(c) && names.includes(c.replace(/\s+lab$/i, ""))),
        )
        return { label, inProgress, courses, order }
      })
      .sort((a, b) => b.order - a.order)

    const before = items(section(timeline, /before/i)).map(txt)
    const coopLi = timeline ? [...timeline.querySelectorAll("li")].find((li) => /co-op/i.test(txt(li))) : undefined

    return {
      summary,
      heading,
      experience,
      projects,
      planned,
      skills,
      tools,
      learning,
      semesters,
      before,
      coop: txt(coopLi),
      slugs,
    }
  })()
  cache.catch(() => (cache = null))
  return cache
}

// ---------------------------------------------------------------- paper

export function cvHtml(d: CvData): string {
  const note = (slug: string | undefined, label: string) =>
    slug ? `<span data-note="${esc(slug)}">${esc(label)}</span>` : esc(label)
  const since = d.semesters.length ? d.semesters[d.semesters.length - 1].label : ""
  const exp = d.experience
    .map(
      (x) => `<div class="cv-item">
        <div class="cv-item-h"><b>${note(x.slug, x.title)}</b><span>${esc(x.when)}</span></div>
        ${x.role ? `<p class="cv-role">${esc(x.role)}</p>` : ""}
        <ul>${x.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
      </div>`,
    )
    .join("")
  const proj = d.projects
    .map(
      (p) => `<div class="cv-item">
        <div class="cv-item-h"><b>${note(d.slugs.projects, p.title)}${p.status ? `<em class="cv-badge">${esc(p.status.toLowerCase())}</em>` : ""}</b></div>
        ${p.desc ? `<p class="cv-role">${esc(p.desc)}</p>` : ""}
        ${p.details.length ? `<p class="cv-meta">${p.details.map(esc).join(" · ")}</p>` : ""}
      </div>`,
    )
    .join("")
  const next = d.planned.length
    ? `<p class="cv-meta"><b>Next up:</b> ${d.planned.map((p) => esc(p.label || p.text)).join(" · ")}</p>`
    : ""
  const edu = `<div class="cv-item">
      <div class="cv-item-h"><b>RIT Kosovo</b><span>${since ? "since " + esc(since) : ""}</span></div>
      <p class="cv-role">CIT student, ${esc(studyYear())}${d.coop ? `. ${esc(d.coop)}` : ""}</p>
      ${d.semesters
        .filter((s) => s.courses.length)
        .map((s) => `<p class="cv-courses"><i>${esc(s.label)}${s.inProgress ? " · in progress" : ""}</i>${s.courses.map(esc).join(" · ")}</p>`)
        .join("")}
    </div>
    ${d.before.map((b) => `<div class="cv-item"><div class="cv-item-h"><b>Before RIT Kosovo</b></div><p class="cv-role">${esc(b)}</p></div>`).join("")}`
  const skills = d.skills
    .map(
      (s) => `<div class="cv-skill"><div class="cv-skill-h"><b>${esc(s.area)}</b><span>${esc(s.level)}</span></div><p>${esc(s.what)}</p></div>`,
    )
    .join("")
  return `<article class="cv-paper">
    <header class="cv-head">
      <div><h1 class="cv-name">${esc(OWNER_NAME)}</h1>
      <p class="cv-tag">CIT student at RIT Kosovo · cloud and cybersecurity</p></div>
      <ul class="cv-contact">
        <li><a href="https://${SITE}" target="_blank" rel="noopener">${SITE}</a></li>
        <li><a href="${LINKEDIN}" target="_blank" rel="noopener">${esc(LINKEDIN.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, ""))}</a></li>
        <li><a href="${GITHUB}" target="_blank" rel="noopener">${esc(GITHUB.replace(/^https:\/\//, ""))}</a></li>
      </ul>
    </header>
    <div class="cv-cols">
      <div class="cv-main">
        ${d.summary ? `<section><h2>Profile</h2><p>${esc(d.summary)}</p></section>` : ""}
        ${exp ? `<section><h2>Experience</h2>${exp}</section>` : ""}
        ${proj || next ? `<section><h2>Projects</h2>${proj}${next}</section>` : ""}
        <section><h2>Education</h2>${edu}</section>
      </div>
      <aside class="cv-side">
        ${d.heading.length ? `<section><h2>Looking for</h2>${d.heading.map((h) => `<p class="cv-look">${h.label ? `<b>${esc(h.label)}</b>` : ""}${esc(h.text)}</p>`).join("")}</section>` : ""}
        ${skills ? `<section><h2>${note(d.slugs.skills, "Skills")}</h2>${skills}</section>` : ""}
        ${d.tools.length ? `<section><h2>Tools</h2><div class="cv-chips">${d.tools.map((t) => `<span>${esc(t)}</span>`).join("")}</div></section>` : ""}
        ${d.learning.length ? `<section><h2>Learning next</h2><ul>${d.learning.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></section>` : ""}
      </aside>
    </div>
    <footer class="cv-foot">Full write-ups, the ICDC replay and a hands-on hardening lab: ${SITE}</footer>
  </article>`
}

// ---------------------------------------------------------------- render + print

export function renderCv(
  slot: HTMLElement,
  getNoteHtml: (slug: string) => Promise<string>,
  onNote: (slug: string) => void,
): Promise<string> {
  ensureCvStyle()
  slot.innerHTML = `<div class="cv-loading">assembling the CV from my notes …</div>`
  slot.onclick = (ev) => {
    const t = (ev.target as HTMLElement).closest("[data-note]") as HTMLElement | null
    if (t?.dataset.note) onNote(t.dataset.note)
  }
  return buildCv(getNoteHtml)
    .then((d) => {
      const html = cvHtml(d)
      slot.innerHTML = html
      return html
    })
    .catch(() => {
      slot.innerHTML = `<div class="cv-loading">The CV could not be assembled right now. The classic site has every note.</div>`
      return ""
    })
}

function preparePrint(paperHtml: string) {
  ensureCvStyle()
  let box = document.getElementById("dk-cv-print")
  if (!box) {
    box = el("div")
    box.id = "dk-cv-print"
    document.documentElement.appendChild(box)
  }
  box.innerHTML = paperHtml
  document.documentElement.classList.add("dk-printing")
}

function endPrint() {
  document.documentElement.classList.remove("dk-printing")
}

export function printCv(paperHtml: string) {
  if (!paperHtml) return
  preparePrint(paperHtml)
  const done = () => {
    endPrint()
    window.removeEventListener("afterprint", done)
  }
  window.addEventListener("afterprint", done)
  setTimeout(() => {
    window.print()
    setTimeout(done, 1500)
  }, 40)
}

export interface CvOverlayOptions {
  getNoteHtml: (slug: string) => Promise<string>
  onDesktop: () => void
  onConsole: () => void
  onClassic: () => void
  openNote: (slug: string) => void
}

export function mountCvOverlay(o: CvOverlayOptions): { destroy: () => void } {
  ensureCvStyle()
  const root = el("div")
  root.id = "dk-cv"
  root.setAttribute("role", "region")
  root.setAttribute("aria-label", `Quick CV of ${OWNER_NAME}`)
  root.innerHTML = `
    <div class="cvo-bar">
      <span class="cvo-brand"><i></i>Quick CV</span>
      <span class="cvo-sp"></span>
      <button type="button" class="primary" data-cv="print">Print / save PDF</button>
      <button type="button" data-cv="desktop">◆ DK-OS desktop</button>
      <button type="button" data-cv="console">&gt;_ console</button>
      <button type="button" data-cv="classic">classic site</button>
    </div>
    <div class="cvo-scroll"><div class="cvo-wrap">
      <div class="cvo-slot"></div>
      <p class="cvo-note">Built live from my published notes. Click a title to read the full note.</p>
    </div></div>`
  document.documentElement.appendChild(root)
  document.documentElement.classList.add("dk-cv-on")
  let paper = ""
  renderCv(root.querySelector(".cvo-slot") as HTMLElement, o.getNoteHtml, o.openNote).then((h) => (paper = h))
  root.querySelector(".cvo-bar")!.addEventListener("click", (ev) => {
    const b = (ev.target as HTMLElement).closest("[data-cv]") as HTMLElement | null
    if (!b) return
    const k = b.dataset.cv
    if (k === "print") printCv(paper)
    else if (k === "desktop") o.onDesktop()
    else if (k === "console") o.onConsole()
    else if (k === "classic") o.onClassic()
  })
  setTimeout(() => (root.querySelector('[data-cv="print"]') as HTMLElement | null)?.focus({ preventScroll: true }), 50)
  // Ctrl+P on this page prints the CV, not the page behind it
  const before = () => {
    if (paper && !document.documentElement.classList.contains("dk-printing")) preparePrint(paper)
  }
  window.addEventListener("beforeprint", before)
  window.addEventListener("afterprint", endPrint)
  return {
    destroy: () => {
      window.removeEventListener("beforeprint", before)
      window.removeEventListener("afterprint", endPrint)
      root.remove()
      document.documentElement.classList.remove("dk-cv-on")
    },
  }
}

// ---------------------------------------------------------------- styles

const P = ":is(#dkos, #dk-cv, #dk-cv-print) .cv-paper"

const CV_CSS = String.raw`
#dk-cv { position: fixed; inset: 0; z-index: 10002; display: flex; flex-direction: column; background: #05070b; color: #dbe4f0; font-family: "IBM Plex Sans", system-ui, sans-serif; }
#dk-cv::before { content: ""; position: absolute; inset: 0; pointer-events: none; background-image: linear-gradient(rgba(76,201,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(76,201,255,0.05) 1px, transparent 1px); background-size: 44px 44px; -webkit-mask-image: radial-gradient(ellipse 80% 70% at 50% 20%, #000 20%, transparent 80%); mask-image: radial-gradient(ellipse 80% 70% at 50% 20%, #000 20%, transparent 80%); }
html.dk-cv-on, html.dk-cv-on body { overflow: hidden !important; }
html.dk-cv-on #dk-status, html.dk-cv-on #dk-launch, html.dk-cv-on #dk-term { display: none !important; }
#dk-cv .cvo-bar { position: relative; z-index: 1; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 10px 16px; border-bottom: 1px solid rgba(46,242,160,0.18); background: rgba(5,7,11,0.88); font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 12px; }
#dk-cv .cvo-brand { display: inline-flex; align-items: center; gap: 9px; font-weight: 800; color: #eef4fb; letter-spacing: 0.02em; }
#dk-cv .cvo-brand i { width: 9px; height: 9px; border-radius: 2px; transform: rotate(45deg); background: linear-gradient(135deg, #2ef2a0, #4cc9ff); box-shadow: 0 0 10px #2ef2a0; }
#dk-cv .cvo-sp { flex: 1; }
#dk-cv .cvo-bar button { font: inherit; color: #c3cede; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.12); border-radius: 8px; padding: 6px 11px; cursor: pointer; transition: border-color 0.15s ease, color 0.15s ease; }
#dk-cv .cvo-bar button:hover { border-color: rgba(46,242,160,0.5); color: #2ef2a0; }
#dk-cv .cvo-bar button.primary { background: linear-gradient(135deg, #2ef2a0, #4cc9ff); color: #03140c; border-color: transparent; font-weight: 700; }
#dk-cv .cvo-bar button:focus-visible { outline: 2px solid #2ef2a0; outline-offset: 2px; }
#dk-cv .cvo-scroll { position: relative; z-index: 1; flex: 1; overflow: auto; scrollbar-width: thin; scrollbar-color: rgba(46,242,160,0.3) transparent; }
#dk-cv .cvo-wrap { max-width: 920px; margin: 0 auto; padding: 30px 16px 70px; animation: cv-in 0.5s cubic-bezier(.2,.8,.2,1) both; }
#dk-cv .cvo-note { font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 11.5px; color: #5d6b7e; text-align: center; margin: 16px 0 0; }
@keyframes cv-in { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
.cv-loading { font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 12.5px; color: #8494a9; padding: 40px 10px; text-align: center; }
#dk-cv-print { display: none; }

${P} { background: #fff; color: #1a1f27; border-radius: 6px; box-shadow: 0 40px 100px -30px rgba(0,0,0,0.8), 0 0 0 1px rgba(0,0,0,0.4); padding: 44px 48px 34px; font-family: "IBM Plex Sans", system-ui, sans-serif; font-size: 13.5px; line-height: 1.55; text-align: left; user-select: text; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
${P} .cv-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; flex-wrap: wrap; padding-bottom: 16px; border-bottom: 2px solid #11151b; }
${P} .cv-name { font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 30px; line-height: 1.1; font-weight: 800; letter-spacing: -0.02em; margin: 0; color: #0d1117; }
${P} .cv-name::after { content: ""; display: inline-block; width: 0.42em; height: 0.85em; margin-left: 0.14em; transform: translateY(0.1em); background: #0b8a5c; }
${P} .cv-tag { margin: 6px 0 0; font-size: 14px; color: #3b4452; }
${P} .cv-contact { list-style: none; margin: 0; padding: 0; font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 11.5px; line-height: 1.75; text-align: right; }
${P} a { color: #0b6b4a; text-decoration: none; box-shadow: none; background: none; }
${P} .cv-cols { display: grid; grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr); gap: 30px; margin-top: 18px; }
${P} h2 { font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #0b6b4a; margin: 0 0 9px; padding: 0 0 5px; border-bottom: 1px solid #dfe3ea; font-weight: 700; display: block; }
${P} h2::before { content: none; }
${P} section { margin: 0 0 18px; break-inside: avoid; }
${P} p { margin: 0 0 6px; color: inherit; font-size: inherit; line-height: inherit; }
${P} .cv-item { margin: 0 0 13px; break-inside: avoid; }
${P} .cv-item-h { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
${P} .cv-item-h b { font-size: 14px; color: #0d1117; font-weight: 650; }
${P} .cv-item-h > span { font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 11px; color: #5b6575; white-space: nowrap; }
${P} .cv-role { color: #3b4452; margin-top: 2px; }
${P} .cv-meta { font-size: 12.3px; color: #4a5361; }
${P} .cv-meta b { color: #1a1f27; font-weight: 600; }
${P} ul { margin: 5px 0 0; padding-left: 17px; }
${P} li { margin: 3px 0; color: #262c35; font-size: inherit; }
${P} li::marker { color: #0b8a5c; content: initial; }
${P} .cv-badge { font-style: normal; font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 10px; font-weight: 600; padding: 1px 6px; margin-left: 8px; border-radius: 4px; border: 1px solid #b9e3cf; color: #0b6b4a; background: #effaf5; vertical-align: 2px; white-space: nowrap; }
${P} .cv-look { font-size: 12.5px; color: #3b4452; }
${P} .cv-look b { display: block; color: #0d1117; font-weight: 600; font-size: 12px; }
${P} .cv-skill { margin: 0 0 9px; }
${P} .cv-skill-h { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
${P} .cv-skill-h b { font-size: 13px; color: #0d1117; font-weight: 650; }
${P} .cv-skill-h span { font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 10px; color: #5b6575; text-align: right; }
${P} .cv-skill p { font-size: 12.3px; color: #3b4452; margin: 1px 0 0; }
${P} .cv-chips { display: flex; flex-wrap: wrap; gap: 4px; }
${P} .cv-chips span { font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 10.5px; padding: 2px 7px; border-radius: 5px; background: #f1f4f8; border: 1px solid #e1e6ee; color: #2b3340; }
${P} .cv-courses { font-size: 12.3px; color: #3b4452; margin: 4px 0; }
${P} .cv-courses i { font-style: normal; display: block; font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 10.5px; color: #0b6b4a; }
${P} .cv-foot { margin-top: 6px; padding-top: 10px; border-top: 1px solid #dfe3ea; font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 10.5px; color: #8a93a3; text-align: center; }
${P} [data-note] { cursor: pointer; }
${P} [data-note]:hover { color: #0b6b4a; text-decoration: underline; text-underline-offset: 3px; }
@media screen and (max-width: 720px) {
  ${P} { padding: 26px 20px 24px; font-size: 13px; }
  ${P} .cv-cols { grid-template-columns: 1fr; gap: 8px; }
  ${P} .cv-contact { text-align: left; }
  ${P} .cv-name { font-size: 25px; }
}
@media print {
  @page { size: A4; margin: 11mm 12mm; }
  html.dk-printing.dk-printing, html.dk-printing.dk-printing body { background: #fff !important; overflow: visible !important; height: auto !important; }
  html.dk-printing > :not(head):not(#dk-cv-print) { display: none !important; }
  html.dk-printing #dk-cv-print { display: block !important; }
  #dk-cv-print .cv-paper { box-shadow: none; border-radius: 0; padding: 0; font-size: 9.4pt; line-height: 1.45; }
  #dk-cv-print .cv-name { font-size: 21pt; }
  #dk-cv-print .cv-cols { grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr); gap: 7mm; }
  #dk-cv-print .cv-item-h b { font-size: 10.4pt; }
}
`

function ensureCvStyle() {
  if (document.getElementById("dk-cv-style")) return
  const st = document.createElement("style")
  st.id = "dk-cv-style"
  st.setAttribute("data-persist", "")
  st.textContent = CV_CSS
  document.head.appendChild(st)
}
