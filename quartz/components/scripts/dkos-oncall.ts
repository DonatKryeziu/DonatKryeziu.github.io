// DK-OS "On-Call": an incident-response game. The visitor is on call for cv-server and four
// alerts fire one after another: the web app goes down, the disk fills up, the nightly backup
// fails and fail2ban stops. Each one is found and fixed with real Linux commands (systemctl,
// journalctl, df, du, sed, truncate, logrotate). Everything is a simulation that runs in the
// browser; no real system is involved.

import { el, esc } from "./cvshell"
import { play, signal } from "./dkos-fx"

const HOST = "cv-server"
const BEST_KEY = "dk-oncall-best"

type SvcState = "active" | "failed" | "inactive"
interface Svc {
  unit: string
  desc: string
  state: SvcState
  since: number
  pid: number
  exec: string
  code: string
  oneshot?: boolean
}
interface JLine {
  svc: string
  t: number
  proc: string
  msg: string
  lvl: "" | "err" | "warn" | "ok"
}
interface Incident {
  id: string
  sev: "P1" | "P2"
  title: string
  inject: () => void
  solved: () => boolean
  hints: string[]
  fix: string[]
  lesson: string
}

const pad = (n: number) => String(n).padStart(2, "0")
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const jstamp = (t: number) => {
  const d = new Date(t)
  return `${MON[d.getMonth()]} ${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
const fstamp = (t: number) => {
  const d = new Date(t)
  return `${DOW[d.getDay()]} ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
const ago = (t: number) => {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000))
  if (s < 60) return `${s}s ago`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}min ${s % 60}s ago`
  return `${Math.floor(m / 60)}h ${m % 60}min ago`
}
const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${pad(s % 60)}`
}
const human = (gb: number) =>
  gb >= 10
    ? `${Math.round(gb)}G`
    : gb >= 1
      ? `${gb.toFixed(1)}G`
      : gb >= 0.001
        ? `${Math.max(1, Math.round(gb * 1024))}M`
        : gb > 0
          ? `${Math.max(1, Math.round(gb * 1048576))}K`
          : "0"
const ymd = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
}
const strip = (html: string) => html.replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"')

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
    } else if (c === "\\" && i + 1 < line.length) {
      cur += line[++i]
      has = true
    } else if (/\s/.test(c)) {
      if (cur || has) out.push(cur)
      cur = ""
      has = false
    } else cur += c
  }
  if (cur || has) out.push(cur)
  return out
}

// split a command line on && ; and | while respecting quotes
function splitOps(line: string): { cmd: string; op: string }[] {
  const parts: { cmd: string; op: string }[] = []
  let cur = ""
  let q: string | null = null
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q) {
      if (c === q) q = null
      cur += c
      continue
    }
    if (c === '"' || c === "'") {
      q = c
      cur += c
    } else if (c === "&" && line[i + 1] === "&") {
      parts.push({ cmd: cur.trim(), op: "&&" })
      cur = ""
      i++
    } else if (c === ";") {
      parts.push({ cmd: cur.trim(), op: ";" })
      cur = ""
    } else if (c === "|" && line[i + 1] !== "|") {
      parts.push({ cmd: cur.trim(), op: "|" })
      cur = ""
    } else cur += c
  }
  parts.push({ cmd: cur.trim(), op: "" })
  return parts.filter((p) => p.cmd.length > 0)
}

export interface OnCallHandle {
  destroy: () => void
  focus: () => void
}

export function mountOnCall(
  host: HTMLElement,
  hooks: {
    reduceMotion: boolean
    onPage?: (sev: string, title: string) => void
    openWriteup: () => void
    openLab: () => void
  },
): OnCallHandle {
  host.classList.add("app-oncall")
  host.innerHTML = `
    <div class="oc-head">
      <span class="os-pill warn">SIMULATION · GAME</span>
      <span class="note"><b>You are on call for cv-server tonight.</b> Four alerts will fire. Find the cause with real Linux commands and fix it. Stuck? Use a hint, or let me show you the fix.</span>
    </div>
    <div class="oc-main">
      <div class="oc-pager" hidden></div>
      <div class="oc-out os-scroll" aria-live="polite"></div>
      <label class="oc-in"><span class="oc-prompt">root@${HOST}:~#</span><input type="text" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Command" /></label>
      <div class="oc-bar">
        <button type="button" class="os-btn primary" data-oc="start">▶ start shift</button>
        <button type="button" class="os-btn" data-oc="hint">hint</button>
        <button type="button" class="os-btn" data-oc="demo">watch the fix</button>
        <button type="button" class="os-btn" data-oc="runbook">runbook</button>
        <button type="button" class="os-btn" data-oc="help">help</button>
      </div>
      <div class="oc-report" hidden></div>
    </div>
    <aside class="oc-side os-scroll">
      <div class="oc-card"><div class="k">services · ${HOST}</div><div class="oc-svcs"></div>
        <div class="oc-disk"><span>disk /</span><b data-oc-k="disk">0%</b><i><em></em></i></div></div>
      <div class="oc-card oc-inc"><div class="k">incident</div><div class="oc-inc-t" data-oc-k="inc">no alerts · pager quiet</div>
        <div class="oc-inc-m"><span class="sev" data-oc-k="sev"></span><span data-oc-k="timer"></span></div></div>
      <div class="oc-card"><div class="k">shift</div><dl class="oc-dl">
        <dt>resolved</dt><dd data-oc-k="done">0 / 4</dd>
        <dt>app downtime</dt><dd data-oc-k="down">0:00</dd>
        <dt>hints used</dt><dd data-oc-k="hints">0</dd>
        <dt>your best</dt><dd data-oc-k="best">none yet</dd></dl></div>
      <div class="oc-card oc-tips"><div class="k">try</div>
        <button type="button" data-oc-cmd="systemctl --failed">systemctl --failed</button>
        <button type="button" data-oc-cmd="df -h">df -h</button>
        <button type="button" data-oc-cmd="cat ~/runbook.md">cat ~/runbook.md</button></div>
    </aside>`

  const out = host.querySelector(".oc-out") as HTMLElement
  const input = host.querySelector(".oc-in input") as HTMLInputElement
  const pager = host.querySelector(".oc-pager") as HTMLElement
  const report = host.querySelector(".oc-report") as HTMLElement
  const startBtn = host.querySelector('[data-oc="start"]') as HTMLButtonElement
  const K = (k: string) => host.querySelector(`[data-oc-k="${k}"]`) as HTMLElement
  const svcsEl = host.querySelector(".oc-svcs") as HTMLElement
  const timers: number[] = []
  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms))
  let destroyed = false

  // ---------------------------------------------------------- the simulated server
  const now = () => Date.now()
  const svcBase = (unit: string, desc: string, pid: number, exec: string, oneshot = false): Svc => ({
    unit,
    desc,
    state: oneshot ? "inactive" : "active",
    since: now() - (oneshot ? 6 : 26) * 3600_000,
    pid,
    exec,
    code: "0/SUCCESS",
    oneshot,
  })
  let svc: Record<string, Svc> = {}
  let files: Record<string, string> = {}
  let big: Record<string, number> = {}
  let dirs: Set<string> = new Set()
  let backups: { name: string; gb: number; t: number }[] = []
  let journal: JLine[] = []
  let deletedOpen = 0
  let attempts = 0
  let backupFixedRun = false
  const DISK_TOTAL = 50
  const BASE_USED = 29.4
  let cwd = "/root"

  const backupScript = (dest: string) =>
    [
      "#!/bin/bash",
      "# nightly backup: app code, database and configs",
      "set -euo pipefail",
      `DEST=${dest}`,
      "DAY=$(date +%Y%m%d)",
      'tar -czf "$DEST/app_backup_$DAY.tar.gz" /srv/app',
      'db-dump --all > "$DEST/db_backup_$DAY.sql"',
      'tar -czf "$DEST/config_backup_$DAY.tar.gz" /etc/fail2ban /srv/app/app.env',
    ].join("\n")
  const jail = (bantime: string) =>
    ["[sshd]", "enabled  = true", "port     = 22", "maxretry = 3", "findtime = 10m", `bantime  = ${bantime}`].join("\n")

  const J = (s: string, proc: string, msg: string, secondsAgo = 0, lvl: JLine["lvl"] = "") =>
    journal.push({ svc: s, t: now() - secondsAgo * 1000, proc, msg, lvl })

  function resetSystem() {
    svc = {
      app: svcBase("app.service", "cv-server web app (port 5000)", 2381, "/srv/app/run"),
      db: svcBase("db.service", "database server", 1180, "/usr/sbin/dbd --bind 127.0.0.1"),
      sshd: svcBase("sshd.service", "OpenSSH server daemon", 912, "/usr/sbin/sshd -D"),
      fail2ban: svcBase("fail2ban.service", "Fail2Ban service", 1044, "/usr/bin/fail2ban-server -xf start"),
      backup: svcBase("backup.service", "nightly backup", 3120, "/usr/local/bin/backup.sh", true),
    }
    files = {
      "/root/runbook.md": [
        "# on-call runbook: cv-server",
        "",
        "1. Read the alert, then check the service:     systemctl status <service>",
        "2. Read its log before you restart anything:   journalctl -u <service>",
        "3. Disk alerts: df -h, then du -sh /var/log/*",
        "4. Fix the cause, restart the service, confirm it stays up.",
        "5. Edit config files in place:                 sed -i 's/old/new/' <file>",
        "",
        "services: app (web app, port 5000) · db · sshd · fail2ban · backup (nightly job)",
      ].join("\n"),
      "/srv/app/app.env": ["PORT=5000", "DB_HOST=127.0.0.1", "DB_PORT=3306", "LOG_LEVEL=info", "LOG_FILE=/var/log/app.log"].join("\n"),
      "/srv/app/run": "#!/bin/sh\nexec /srv/app/bin/server --port 5000 --env /srv/app/app.env",
      "/usr/local/bin/backup.sh": backupScript("/backup"),
      "/etc/fail2ban/jail.local": jail("1h"),
      "/etc/fail2ban/jail.conf": "# defaults shipped with fail2ban; local changes go in jail.local\n[DEFAULT]\nbantime  = 10m\nfindtime = 10m\nmaxretry = 5",
      "/etc/logrotate.d/app": "/var/log/app.log {\n    daily\n    rotate 7\n    compress\n    missingok\n    notifempty\n    copytruncate\n}",
    }
    big = { "/var/log/app.log": 0.4, "/var/log/auth.log": 0.012, "/var/log/fail2ban.log": 0.002, "/var/log/syslog": 0.031, "/var/log/journal": 0.084 }
    dirs = new Set(["/", "/root", "/var", "/var/log", "/var/log/journal", "/usr", "/usr/local", "/usr/local/bin", "/etc", "/etc/fail2ban", "/etc/logrotate.d", "/srv", "/srv/app", "/srv/app/templates", "/backup"])
    const day = 86400_000
    backups = [2, 1].flatMap((n) => {
      const t = now() - n * day
      return [
        { name: `app_backup_${ymd(t)}.tar.gz`, gb: 0.21, t },
        { name: `db_backup_${ymd(t)}.sql`, gb: 0.09, t },
        { name: `config_backup_${ymd(t)}.tar.gz`, gb: 0.001, t },
      ]
    })
    journal = []
    J("app", "systemd[1]", "Started app.service - cv-server web app (port 5000).", 26 * 3600, "ok")
    J("db", "systemd[1]", "Started db.service - database server.", 26 * 3600, "ok")
    J("sshd", "sshd[912]", "Server listening on 0.0.0.0 port 22.", 26 * 3600)
    J("fail2ban", "fail2ban-server[1044]", "Server ready", 26 * 3600, "ok")
    J("backup", "systemd[1]", "Finished backup.service - nightly backup.", 22 * 3600, "ok")
    deletedOpen = 0
    attempts = 0
    backupFixedRun = false
    cwd = "/root"
  }

  const diskUsed = () => BASE_USED + Object.values(big).reduce((a, b) => a + b, 0) + deletedOpen
  const diskPct = () => Math.ceil((diskUsed() / DISK_TOTAL) * 100)
  const jailBantime = () => (files["/etc/fail2ban/jail.local"].match(/^bantime\s*=\s*(.+)$/m)?.[1] ?? "").trim()
  const jailValid = () => /^\d+[smhdw]?$/.test(jailBantime())
  const lastNight = () => {
    const d = new Date()
    d.setHours(2, 0, 0, 0)
    if (d.getTime() > now()) d.setDate(d.getDate() - 1)
    return d.getTime()
  }
  const setState = (k: string, state: SvcState, code = "0/SUCCESS") => {
    const s = svc[k]
    s.state = state
    s.since = now()
    s.code = code
    if (state === "active") s.pid = s.pid + 17 + Math.floor(Math.random() * 40)
  }

  // ---------------------------------------------------------- incidents
  const INCIDENTS: Incident[] = [
    {
      id: "app-down",
      sev: "P1",
      title: "app.service is down: health check on :5000 failing",
      inject: () => {
        J("db", "unattended-upgrade[1834]", "Upgrading database server packages", 140)
        J("db", "systemd[1]", "Stopping db.service - database server...", 120)
        J("db", "systemd[1]", "db.service: Deactivated successfully.", 118)
        J("db", "systemd[1]", "Stopped db.service - database server.", 118)
        setState("db", "inactive")
        svc.db.since = now() - 118_000
        J("app", "app[2381]", "ERROR cannot reach database 127.0.0.1:3306: Connection refused", 61, "err")
        J("app", "app[2381]", "ERROR giving up after 5 retries", 60, "err")
        J("app", "systemd[1]", "app.service: Main process exited, code=exited, status=1/FAILURE", 60, "err")
        J("app", "systemd[1]", "app.service: Failed with result 'exit-code'.", 60, "err")
        setState("app", "failed", "1/FAILURE")
        svc.app.since = now() - 60_000
      },
      solved: () => svc.app.state === "active",
      hints: [
        "Start with the service that alerted: <b>systemctl status app</b>",
        "Its log says why it stopped: <b>journalctl -u app</b>",
        "The database is not running. Start it, then the app: <b>systemctl start db && systemctl restart app</b>",
      ],
      fix: ["systemctl status app", "journalctl -u app", "systemctl status db", "systemctl start db", "systemctl restart app", "curl localhost:5000/health"],
      lesson: "The app was fine; the database it needs had stopped during a package upgrade. Read the log before restarting things.",
    },
    {
      id: "disk-full",
      sev: "P2",
      title: "disk / is 97% full: writes will start failing",
      inject: () => {
        files["/srv/app/app.env"] = files["/srv/app/app.env"].replace("LOG_LEVEL=info", "LOG_LEVEL=debug")
        big["/var/log/app.log"] = 18.6
        J("app", "app[" + svc.app.pid + "]", "WARN log level is DEBUG: every request is written to /var/log/app.log", 2 * 86400, "warn")
        J("app", "app[" + svc.app.pid + "]", "WARN disk usage on / above 95%", 30, "warn")
      },
      solved: () => diskPct() < 90,
      hints: [
        "See which filesystem is full: <b>df -h</b>",
        "Find what uses the space: <b>du -sh /var/log/*</b>",
        "Empty the log safely: <b>truncate -s 0 /var/log/app.log</b> (rm does not free space while the app keeps the file open). Bonus: set LOG_LEVEL back to info in /srv/app/app.env.",
      ],
      fix: [
        "df -h",
        "du -sh /var/log/*",
        "tail -n 3 /var/log/app.log",
        "truncate -s 0 /var/log/app.log",
        "sed -i 's/LOG_LEVEL=debug/LOG_LEVEL=info/' /srv/app/app.env",
        "systemctl restart app",
        "df -h",
      ],
      lesson: "A debug log left on filled the disk. Truncate or rotate instead of rm while a process holds the file, then fix why it grew.",
    },
    {
      id: "backup-failed",
      sev: "P2",
      title: "backup.service failed: last night's backup did not run",
      inject: () => {
        files["/usr/local/bin/backup.sh"] = backupScript("/bakcup")
        const t = lastNight()
        const s = (now() - t) / 1000
        journal.push(
          { svc: "backup", t, proc: "systemd[1]", msg: "Starting backup.service - nightly backup...", lvl: "" },
          { svc: "backup", t: t + 900, proc: "backup.sh[3120]", msg: `tar: /bakcup/app_backup_${ymd(t)}.tar.gz: Cannot open: No such file or directory`, lvl: "err" },
          { svc: "backup", t: t + 901, proc: "backup.sh[3120]", msg: "tar: Error is not recoverable: exiting now", lvl: "err" },
          { svc: "backup", t: t + 902, proc: "systemd[1]", msg: "backup.service: Main process exited, code=exited, status=2/INVALIDARGUMENT", lvl: "err" },
          { svc: "backup", t: t + 903, proc: "systemd[1]", msg: "backup.service: Failed with result 'exit-code'.", lvl: "err" },
        )
        journal.sort((a, b) => a.t - b.t)
        setState("backup", "failed", "2/INVALIDARGUMENT")
        svc.backup.since = t + 903
        void s
      },
      solved: () => backupFixedRun,
      hints: [
        "Check the job: <b>systemctl status backup</b>, then <b>journalctl -u backup</b>",
        "Read the script it runs: <b>cat /usr/local/bin/backup.sh</b> and look at DEST",
        "Fix the typo in place, then run the job: <b>sed -i 's/bakcup/backup/' /usr/local/bin/backup.sh && systemctl start backup</b>",
      ],
      fix: ["systemctl status backup", "journalctl -u backup", "cat /usr/local/bin/backup.sh", "sed -i 's/bakcup/backup/' /usr/local/bin/backup.sh", "systemctl start backup", "ls /backup"],
      lesson: "One typo turned the nightly backup into a silent failure. Check that backup jobs succeed and test a restore: a backup only counts if you can restore it.",
    },
    {
      id: "f2b-down",
      sev: "P1",
      title: "fail2ban.service failed: SSH brute-force protection is off",
      inject: () => {
        files["/etc/fail2ban/jail.local"] = jail("one hour")
        J("fail2ban", "systemd[1]", "Stopping fail2ban.service - Fail2Ban service...", 75)
        J("fail2ban", "systemd[1]", "Starting fail2ban.service - Fail2Ban service...", 74)
        J("fail2ban", "fail2ban-server[2210]", "ERROR  Failed during configuration: invalid value for bantime: 'one hour'", 73, "err")
        J("fail2ban", "fail2ban-server[2210]", "ERROR  Async configuration of server failed", 73, "err")
        J("fail2ban", "systemd[1]", "fail2ban.service: Main process exited, code=exited, status=255/EXCEPTION", 73, "err")
        J("fail2ban", "systemd[1]", "fail2ban.service: Failed with result 'exit-code'.", 73, "err")
        setState("fail2ban", "failed", "255/EXCEPTION")
        svc.fail2ban.since = now() - 73_000
        attempts = 6
      },
      solved: () => svc.fail2ban.state === "active",
      hints: [
        "Check the service: <b>systemctl status fail2ban</b>",
        "Its log names the bad setting: <b>journalctl -u fail2ban</b>, then <b>cat /etc/fail2ban/jail.local</b>",
        "Use a valid duration, test, restart: <b>sed -i 's/one hour/1h/' /etc/fail2ban/jail.local && fail2ban-client -t && systemctl restart fail2ban</b>",
      ],
      fix: [
        "systemctl status fail2ban",
        "journalctl -u fail2ban",
        "cat /etc/fail2ban/jail.local",
        "sed -i 's/one hour/1h/' /etc/fail2ban/jail.local",
        "fail2ban-client -t",
        "systemctl restart fail2ban",
        "fail2ban-client status sshd",
      ],
      lesson: "An untested config edit took the brute-force protection down. Test before you restart (fail2ban-client -t). On my ICDC server, fail2ban banned an IP for 1 hour after 3 failed logins.",
    },
  ]

  // ---------------------------------------------------------- game state
  let phase: "intro" | "live" | "gap" | "done" = "intro"
  let idx = -1
  let incStart = 0
  let shiftStart = 0
  let downtime = 0
  let hintsUsed = 0
  let hintLevel = 0
  let demo = false
  let results: { id: string; ms: number; hints: number }[] = []
  let lastTick = now()
  const history: string[] = []
  let histPos = 0

  const best = (): { ms: number; hints: number } | null => {
    try {
      const v = JSON.parse(localStorage.getItem(BEST_KEY) ?? "null")
      return v && typeof v.ms === "number" ? v : null
    } catch {
      return null
    }
  }

  // ---------------------------------------------------------- output
  const print = (html: string, cls = "") => {
    const d = el("div", cls, html)
    out.appendChild(d)
    while (out.children.length > 400) out.firstChild?.remove()
    out.scrollTop = out.scrollHeight
    return d
  }
  const promptHtml = () => `<span class="oc-p">root@${HOST}:${esc(cwd === "/root" ? "~" : cwd)}#</span>`
  const renderPrompt = () => ((host.querySelector(".oc-prompt") as HTMLElement).innerHTML = promptHtml())

  // ---------------------------------------------------------- paths
  const resolve = (p: string): string => {
    if (!p) return cwd
    let path = p.replace(/^~(?=\/|$)/, "/root")
    if (!path.startsWith("/")) path = (cwd === "/" ? "" : cwd) + "/" + path
    const parts: string[] = []
    for (const seg of path.split("/")) {
      if (!seg || seg === ".") continue
      if (seg === "..") parts.pop()
      else parts.push(seg)
    }
    return "/" + parts.join("/")
  }
  const isFile = (p: string) => p in files || p in big || (p.startsWith("/backup/") && backups.some((b) => "/backup/" + b.name === p))
  const children = (dir: string): { name: string; isDir: boolean; gb: number }[] => {
    const set = new Map<string, { name: string; isDir: boolean; gb: number }>()
    const prefix = dir === "/" ? "/" : dir + "/"
    for (const d of dirs) if (d !== dir && d.startsWith(prefix) && !d.slice(prefix.length).includes("/")) set.set(d, { name: d.slice(prefix.length), isDir: true, gb: 0 })
    for (const f of Object.keys(files)) if (f.startsWith(prefix) && !f.slice(prefix.length).includes("/")) set.set(f, { name: f.slice(prefix.length), isDir: false, gb: files[f].length / 1e9 })
    for (const f of Object.keys(big)) if (f.startsWith(prefix) && !f.slice(prefix.length).includes("/") && !dirs.has(f)) set.set(f, { name: f.slice(prefix.length), isDir: false, gb: big[f] })
    if (dir === "/backup") for (const b of backups) set.set("/backup/" + b.name, { name: b.name, isDir: false, gb: b.gb })
    return [...set.values()].sort((a, b) => a.name.localeCompare(b.name))
  }

  // ---------------------------------------------------------- service helpers
  const SVC_ALIAS: Record<string, string> = {
    app: "app", "app.service": "app",
    db: "db", "db.service": "db", database: "db", mysql: "db", mariadb: "db", postgresql: "db",
    sshd: "sshd", ssh: "sshd", "sshd.service": "sshd", "ssh.service": "sshd",
    fail2ban: "fail2ban", "fail2ban.service": "fail2ban",
    backup: "backup", "backup.service": "backup",
  }
  const svcLines = (k: string, n: number) =>
    journal
      .filter((l) => l.svc === k)
      .slice(-n)
      .map((l) => `<span class="oc-${l.lvl === "err" ? "r" : l.lvl === "warn" ? "a" : l.lvl === "ok" ? "g" : "t"}">${esc(`${jstamp(l.t)} ${HOST} ${l.proc}: ${l.msg}`)}</span>`)

  const statusOf = (k: string): string[] => {
    const s = svc[k]
    const dot = s.state === "active" ? `<span class="oc-g">●</span>` : s.state === "failed" ? `<span class="oc-r">×</span>` : `<span class="oc-d">○</span>`
    let active: string
    if (s.state === "active") active = `<span class="oc-g">active (running)</span>`
    else if (s.state === "failed") active = `<span class="oc-r">failed (Result: exit-code)</span>`
    else active = `<span class="oc-d">inactive (dead)</span>`
    const lines = [
      `${dot} ${s.unit} - ${esc(s.desc)}`,
      `     Loaded: loaded (/etc/systemd/system/${s.unit}; enabled; preset: enabled)`,
      `     Active: ${active} since ${fstamp(s.since)}; ${ago(s.since)}`,
    ]
    if (s.state === "active" && !s.oneshot) lines.push(`   Main PID: ${s.pid} (${s.unit.replace(".service", "")})`)
    else if (s.state === "failed" || s.oneshot) lines.push(`    Process: ${s.pid} ExecStart=${esc(s.exec)} (code=exited, status=${s.code})`)
    if (k === "backup") lines.push(`   Triggers: ● backup.timer`)
    lines.push("", ...svcLines(k, 4))
    return lines
  }

  const startSvc = (k: string, restart: boolean): string[] => {
    const s = svc[k]
    if (k === "app") {
      if (svc.db.state !== "active") {
        J("app", `app[${s.pid + 3}]`, "ERROR cannot reach database 127.0.0.1:3306: Connection refused", 0, "err")
        J("app", "systemd[1]", "app.service: Main process exited, code=exited, status=1/FAILURE", 0, "err")
        J("app", "systemd[1]", "app.service: Failed with result 'exit-code'.", 0, "err")
        setState("app", "failed", "1/FAILURE")
        return failJob(s.unit)
      }
      if (restart || s.state !== "active") {
        deletedOpen = 0
        setState("app", "active")
        J("app", "systemd[1]", "Started app.service - cv-server web app (port 5000).", 0, "ok")
        const lvl = /LOG_LEVEL=(\w+)/.exec(files["/srv/app/app.env"])?.[1] ?? "info"
        J("app", `app[${svc.app.pid}]`, `INFO listening on :5000 (log level ${lvl})`, 0, "ok")
      }
      return []
    }
    if (k === "fail2ban") {
      if (!jailValid()) {
        J("fail2ban", "fail2ban-server[" + (s.pid + 9) + "]", `ERROR  Failed during configuration: invalid value for bantime: '${jailBantime()}'`, 0, "err")
        J("fail2ban", "systemd[1]", "fail2ban.service: Failed with result 'exit-code'.", 0, "err")
        setState("fail2ban", "failed", "255/EXCEPTION")
        return failJob(s.unit)
      }
      setState("fail2ban", "active")
      J("fail2ban", "systemd[1]", "Started fail2ban.service - Fail2Ban service.", 0, "ok")
      J("fail2ban", `fail2ban-server[${svc.fail2ban.pid}]`, "Jail 'sshd' started (maxretry 3, bantime " + jailBantime() + ")", 0, "ok")
      return []
    }
    if (k === "backup") return runBackup()
    if (restart || s.state !== "active") {
      setState(k, "active")
      J(k, "systemd[1]", `Started ${s.unit} - ${s.desc}.`, 0, "ok")
    }
    return []
  }

  const failJob = (unit: string) => [
    `<span class="oc-r">Job for ${unit} failed because the control process exited with error code.</span>`,
    `See "systemctl status ${unit}" and "journalctl -xeu ${unit}" for details.`,
  ]

  const runBackup = (): string[] => {
    const dest = /^DEST=(.+)$/m.exec(files["/usr/local/bin/backup.sh"])?.[1]?.trim() ?? "/backup"
    const s = svc.backup
    J("backup", "systemd[1]", "Starting backup.service - nightly backup...", 0)
    if (!dirs.has(dest)) {
      J("backup", "backup.sh[" + (s.pid + 11) + "]", `tar: ${dest}/app_backup_${ymd(now())}.tar.gz: Cannot open: No such file or directory`, 0, "err")
      J("backup", "systemd[1]", "backup.service: Failed with result 'exit-code'.", 0, "err")
      setState("backup", "failed", "2/INVALIDARGUMENT")
      return failJob(s.unit)
    }
    const t = now()
    if (dest === "/backup") {
      backups = backups.filter((b) => !b.name.includes(ymd(t)))
      backups.push(
        { name: `app_backup_${ymd(t)}.tar.gz`, gb: 0.21, t },
        { name: `db_backup_${ymd(t)}.sql`, gb: 0.09, t },
        { name: `config_backup_${ymd(t)}.tar.gz`, gb: 0.001, t },
      )
      if (idx >= 0 && INCIDENTS[idx]?.id === "backup-failed") backupFixedRun = true
    }
    setState("backup", "inactive", "0/SUCCESS")
    s.pid += 11
    J("backup", "systemd[1]", `Finished backup.service - nightly backup (${dest}).`, 0, "ok")
    if (dest !== "/backup")
      return [`<span class="oc-a">backup written to ${esc(dest)}, but the restore plan and the monitoring look in /backup</span>`]
    return []
  }

  // ---------------------------------------------------------- commands
  type Cmd = (args: string[], stdin: string[] | null) => string[] | Promise<string[]>
  const usage = (s: string) => [`<span class="oc-a">usage: ${esc(s)}</span>`]

  const COMMANDS: Record<string, Cmd> = {
    help: () => [
      `<span class="oc-b">commands on ${HOST}</span>`,
      "  systemctl status|start|stop|restart &lt;service&gt;   systemctl --failed",
      "  journalctl -u &lt;service&gt; [-n N]                    df -h · du -sh &lt;path&gt;",
      "  ls [-l] · cd · cat · tail [-n N] · grep · sed -i 's/old/new/' &lt;file&gt;",
      "  truncate -s 0 &lt;file&gt; · rm · logrotate -f &lt;conf&gt; · lsof +L1 · mkdir",
      "  ss -tlnp · curl localhost:5000/health · fail2ban-client status sshd · fail2ban-client -t",
      `  <span class="oc-c">start</span> begin the shift · <span class="oc-c">hint</span> next hint · <span class="oc-c">demo</span> watch the fix · <span class="oc-c">runbook</span>`,
      `<span class="oc-d">services: app · db · sshd · fail2ban · backup. && ; and | grep work. You are root here.</span>`,
    ],
    systemctl: (a) => {
      const verb = a.find((x) => !x.startsWith("-")) ?? ""
      if (a.includes("--failed") || verb === "list-units" && a.includes("--failed")) {
        const failed = Object.values(svc).filter((s) => s.state === "failed")
        if (!failed.length) return ["  UNIT LOAD ACTIVE SUB DESCRIPTION", "0 loaded units listed."]
        return [
          "  UNIT               LOAD   ACTIVE SUB    DESCRIPTION",
          ...failed.map((s) => `<span class="oc-r">● ${s.unit.padEnd(18)} loaded failed failed ${esc(s.desc)}</span>`),
          "",
          `${failed.length} loaded unit${failed.length > 1 ? "s" : ""} listed.`,
        ]
      }
      const name = a.filter((x) => !x.startsWith("-"))[1]
      if (verb === "list-timers" || name === "backup.timer") {
        const next = lastNight() + 86400_000
        return [
          "NEXT                         LEFT      UNIT          ACTIVATES",
          `${fstamp(next)}  ${Math.max(1, Math.round((next - now()) / 3600_000))}h left  backup.timer  backup.service`,
        ]
      }
      if (!["status", "start", "stop", "restart", "reload", "is-active", "enable"].includes(verb)) return usage("systemctl status|start|stop|restart <service>")
      if (!name) return usage(`systemctl ${verb} <service>`)
      const k = SVC_ALIAS[name.toLowerCase()]
      if (!k) return [`<span class="oc-r">Unit ${esc(name)}${name.includes(".") ? "" : ".service"} could not be found.</span>`]
      if (verb === "status") return statusOf(k)
      if (verb === "is-active") return [svc[k].state === "active" ? "active" : svc[k].state]
      if (verb === "enable") return []
      if (verb === "stop") {
        setState(k, "inactive")
        J(k, "systemd[1]", `Stopped ${svc[k].unit} - ${svc[k].desc}.`, 0)
        if (k === "db" && svc.app.state === "active") {
          J("app", `app[${svc.app.pid}]`, "ERROR lost connection to database", 0, "err")
          setState("app", "failed", "1/FAILURE")
        }
        return []
      }
      return startSvc(k, verb !== "start")
    },
    journalctl: (a) => {
      const ui = a.findIndex((x) => x === "-u" || x === "--unit")
      let name = ui >= 0 ? a[ui + 1] : a.find((x) => x.startsWith("-u") && x.length > 2)?.slice(2) ?? a.find((x) => x.startsWith("--unit="))?.slice(7)
      const ni = a.findIndex((x) => x === "-n")
      const n = ni >= 0 ? Math.max(1, Number(a[ni + 1]) || 10) : 12
      if (!name) {
        if (a.includes("-p") && a.includes("err"))
          return journal.filter((l) => l.lvl === "err").slice(-n).map((l) => `<span class="oc-r">${esc(`${jstamp(l.t)} ${HOST} ${l.proc}: ${l.msg}`)}</span>`)
        return usage("journalctl -u <service> [-n N]")
      }
      name = name.replace(/\.service$/, "")
      const k = SVC_ALIAS[name.toLowerCase()]
      if (!k) return ["-- No entries --"]
      const lines = svcLines(k, n)
      return lines.length ? lines : ["-- No entries --"]
    },
    df: () => {
      const used = diskUsed()
      const pct = diskPct()
      const cls = pct >= 90 ? "oc-r" : pct >= 80 ? "oc-a" : "oc-g"
      return [
        "Filesystem      Size  Used Avail Use% Mounted on",
        `/dev/sda1        ${DISK_TOTAL}G  ${human(used).padStart(4)}  ${human(DISK_TOTAL - used).padStart(4)}  <span class="${cls}">${String(pct).padStart(3)}%</span> /`,
        "tmpfs           2.0G     0  2.0G   0% /dev/shm",
      ]
    },
    du: (a) => {
      const targets = a.filter((x) => !x.startsWith("-"))
      if (!targets.length) targets.push(".")
      const rows: string[] = []
      for (const t of targets) {
        if (t.endsWith("/*")) {
          const dir = resolve(t.slice(0, -2))
          if (!dirs.has(dir)) {
            rows.push(`du: cannot access '${esc(t)}': No such file or directory`)
            continue
          }
          for (const c of children(dir)) {
            const p = (dir === "/" ? "" : dir) + "/" + c.name
            const gb = c.isDir ? sizeOf(p) : c.gb
            rows.push(`${human(gb).padEnd(6)}\t${esc(p)}`)
          }
        } else {
          const p = resolve(t)
          if (!dirs.has(p) && !isFile(p)) rows.push(`du: cannot access '${esc(t)}': No such file or directory`)
          else rows.push(`${human(dirs.has(p) ? sizeOf(p) : big[p] ?? 0.001).padEnd(6)}\t${esc(p)}`)
        }
      }
      return rows
    },
    ls: (a) => {
      const long = a.some((x) => /^-[a-zA-Z]*l/.test(x))
      const target = resolve(a.find((x) => !x.startsWith("-")) ?? "")
      if (isFile(target)) return [esc(target)]
      if (!dirs.has(target)) return [`ls: cannot access '${esc(a.find((x) => !x.startsWith("-")) ?? "")}': No such file or directory`]
      const items = children(target)
      if (!items.length) return []
      if (!long) return [items.map((c) => (c.isDir ? `<span class="oc-c">${esc(c.name)}/</span>` : esc(c.name))).join("   ")]
      return items.map((c) =>
        c.isDir
          ? `drwxr-xr-x 2 root root  4.0K ${jstamp(now() - 86400_000).slice(0, 12)} <span class="oc-c">${esc(c.name)}</span>`
          : `-rw-r--r-- 1 root root ${human(c.gb).padStart(5)} ${jstamp(now() - 3600_000).slice(0, 12)} ${esc(c.name)}`,
      )
    },
    cd: (a) => {
      const p = resolve(a[0] ?? "~")
      if (!dirs.has(p)) return [`cd: ${esc(a[0] ?? "")}: No such file or directory`]
      cwd = p
      renderPrompt()
      return []
    },
    pwd: () => [cwd],
    cat: (a) => {
      if (!a.length) return usage("cat <file>")
      const rows: string[] = []
      for (const x of a) {
        const p = resolve(x)
        if (p in files) rows.push(...files[p].split("\n").map(esc))
        else if (p === "/var/log/app.log") rows.push(...logTail(6), `<span class="oc-d">(this file is ${human(big[p])}: use tail to read the end)</span>`)
        else if (p in big) rows.push(`<span class="oc-d">(${human(big[p])} of log lines; use tail)</span>`)
        else if (dirs.has(p)) rows.push(`cat: ${esc(x)}: Is a directory`)
        else rows.push(`cat: ${esc(x)}: No such file or directory`)
      }
      return rows
    },
    tail: (a) => {
      const ni = a.indexOf("-n")
      const n = ni >= 0 ? Number(a[ni + 1]) || 10 : 10
      const f = a.filter((x, i) => !x.startsWith("-") && !(ni >= 0 && i === ni + 1))[0]
      if (!f) return usage("tail [-n N] <file>")
      const p = resolve(f)
      if (p === "/var/log/app.log") return logTail(Math.min(n, 30))
      if (p in files) return files[p].split("\n").slice(-n).map(esc)
      if (p === "/var/log/auth.log") return authTail(Math.min(n, 20))
      if (p in big) return [`<span class="oc-d">(nothing interesting in ${esc(p)})</span>`]
      return [`tail: cannot open '${esc(f)}' for reading: No such file or directory`]
    },
    grep: (a, stdin) => {
      const args = a.filter((x) => !x.startsWith("-"))
      const pat = args[0]
      if (!pat) return usage("grep <pattern> [file]")
      const ci = a.includes("-i")
      const test = (s: string) => (ci ? s.toLowerCase().includes(pat.toLowerCase()) : s.includes(pat))
      if (stdin) return stdin.filter((l) => test(strip(l)))
      const f = args[1]
      if (!f) return usage("grep <pattern> <file>")
      const p = resolve(f)
      const src = p in files ? files[p].split("\n").map(esc) : p === "/var/log/app.log" ? logTail(20) : p === "/var/log/auth.log" ? authTail(20) : null
      if (!src) return [`grep: ${esc(f)}: No such file or directory`]
      return src.filter((l) => test(strip(l)))
    },
    sed: (a) => {
      const inPlace = a.includes("-i")
      const rest = a.filter((x) => x !== "-i" && x !== "-e")
      const expr = rest[0]
      const f = rest[1]
      if (!expr || !f || !expr.startsWith("s") || expr.length < 4) return usage("sed -i 's/old/new/' <file>")
      const d = expr[1]
      const parts: string[] = []
      let cur = ""
      for (let i = 2; i < expr.length; i++) {
        if (expr[i] === "\\" && expr[i + 1] === d) {
          cur += d
          i++
        } else if (expr[i] === d) {
          parts.push(cur)
          cur = ""
        } else cur += expr[i]
      }
      parts.push(cur)
      if (parts.length < 3) return [`sed: -e expression #1, char ${expr.length}: unterminated \`s' command`]
      const [find, repl, flags] = parts
      const p = resolve(f)
      if (!(p in files)) return [`sed: can't read ${esc(f)}: No such file or directory`]
      const next = files[p]
        .split("\n")
        .map((line) => (flags.includes("g") ? line.split(find).join(repl) : line.replace(find, repl)))
        .join("\n")
      if (!inPlace) return next.split("\n").map(esc)
      files[p] = next
      return []
    },
    truncate: (a) => {
      const si = a.indexOf("-s")
      const sz = si >= 0 ? a[si + 1] : a.find((x) => x.startsWith("--size="))?.slice(7)
      const f = a.filter((x, i) => !x.startsWith("-") && !(si >= 0 && i === si + 1))[0]
      if (sz === undefined || !f) return usage("truncate -s 0 <file>")
      const p = resolve(f)
      if (!(p in big) && !(p in files)) return [`truncate: cannot open '${esc(f)}' for writing: No such file or directory`]
      if (sz !== "0") return [`<span class="oc-d">(only size 0 is supported here)</span>`]
      if (p in big) big[p] = 0
      else files[p] = ""
      return []
    },
    rm: (a) => {
      const f = a.filter((x) => !x.startsWith("-"))
      if (!f.length) return usage("rm <file>")
      const rows: string[] = []
      for (const x of f) {
        const p = resolve(x)
        if (dirs.has(p)) rows.push(`rm: cannot remove '${esc(x)}': Is a directory`)
        else if (p in big) {
          if (p === "/var/log/app.log" && svc.app.state === "active") deletedOpen += big[p]
          delete big[p]
        } else if (p in files) {
          if (p.startsWith("/etc/") || p.startsWith("/usr/") || p.startsWith("/srv/"))
            rows.push(`<span class="oc-a">refusing to delete ${esc(p)} in this game: edit it with sed instead</span>`)
          else delete files[p]
        } else rows.push(`rm: cannot remove '${esc(x)}': No such file or directory`)
      }
      return rows
    },
    lsof: (a) => {
      if (!a.includes("+L1") && !a.includes("-nP") && a.length) return usage("lsof +L1   (list deleted files that are still open)")
      if (deletedOpen <= 0) return []
      return [
        "COMMAND  PID USER   FD   TYPE DEVICE    SIZE/OFF NLINK NODE NAME",
        `<span class="oc-a">app     ${svc.app.pid} root    3w   REG    8,1 ${Math.round(deletedOpen * 1e9)}     0 4123 /var/log/app.log (deleted)</span>`,
      ]
    },
    logrotate: (a) => {
      const conf = a.find((x) => !x.startsWith("-"))
      if (!conf) return usage("logrotate -f /etc/logrotate.d/app")
      const p = resolve(conf)
      if (!(p in files) || !p.startsWith("/etc/logrotate")) return [`error: cannot stat ${esc(conf)}: No such file or directory`]
      const size = big["/var/log/app.log"] ?? 0
      big["/var/log/app.log.1.gz"] = Math.max(0.01, size * 0.05)
      big["/var/log/app.log"] = 0
      return []
    },
    mkdir: (a) => {
      const f = a.filter((x) => !x.startsWith("-"))
      if (!f.length) return usage("mkdir <dir>")
      for (const x of f) dirs.add(resolve(x))
      return []
    },
    ss: () => {
      const rows = ["State  Recv-Q Send-Q Local Address:Port  Peer Address:Port Process"]
      if (svc.sshd.state === "active") rows.push(`LISTEN 0      128          0.0.0.0:22         0.0.0.0:*     users:(("sshd",pid=${svc.sshd.pid},fd=3))`)
      if (svc.db.state === "active") rows.push(`LISTEN 0      80         127.0.0.1:3306       0.0.0.0:*     users:(("dbd",pid=${svc.db.pid},fd=21))`)
      if (svc.app.state === "active") rows.push(`LISTEN 0      511          0.0.0.0:5000       0.0.0.0:*     users:(("app",pid=${svc.app.pid},fd=7))`)
      return rows
    },
    netstat: () => COMMANDS.ss([], null),
    curl: (a) => {
      const url = a.find((x) => !x.startsWith("-")) ?? ""
      if (!/5000/.test(url)) return [`curl: (7) Failed to connect to ${esc(url || "host")}: Connection refused`]
      if (svc.app.state !== "active") return [`<span class="oc-r">curl: (7) Failed to connect to localhost port 5000 after 0 ms: Connection refused</span>`]
      return [`<span class="oc-g">{"status":"ok","db":"connected"}</span>`]
    },
    "fail2ban-client": (a) => {
      if (a.includes("-t") || a.includes("--test"))
        return jailValid()
          ? [`<span class="oc-g">OK: configuration test is successful</span>`]
          : [`<span class="oc-r">ERROR  Failed during configuration: invalid value for bantime: '${esc(jailBantime())}'</span>`, `<span class="oc-r">ERROR  test configuration failed</span>`]
      if (svc.fail2ban.state !== "active")
        return [`<span class="oc-r">ERROR  Failed to access socket path: /var/run/fail2ban/fail2ban.sock. Is fail2ban running?</span>`]
      return [
        "Status for the jail: sshd",
        "|- Filter",
        "|  |- Currently failed: 2",
        `|  \`- Total failed:     ${12 + attempts}`,
        "\`- Actions",
        "   |- Currently banned: 3",
        "   \`- Banned IP list:   203.0.113.54 198.51.100.23 192.0.2.77",
      ]
    },
    uptime: () => [` ${new Date().toTimeString().slice(0, 8)} up 26 days,  3:12,  1 user,  load average: 0.31, 0.28, 0.22`],
    whoami: () => ["root"],
    hostname: () => [HOST],
    date: () => [new Date().toString()],
    history: () => history.map((h, i) => `${String(i + 1).padStart(4)}  ${esc(h)}`),
    clear: () => {
      out.innerHTML = ""
      return []
    },
    nano: () => [`<span class="oc-a">no editor in this game: change files with sed -i 's/old/new/' &lt;file&gt;</span>`],
    start: () => {
      startShift()
      return []
    },
    hint: () => {
      giveHint()
      return []
    },
    demo: () => {
      runDemo()
      return []
    },
    runbook: () => COMMANDS.cat(["/root/runbook.md"], null),
    exit: () => {
      if (phase === "live" || phase === "gap") finish(true)
      return []
    },
  }
  const ALIASES: Record<string, string> = { vi: "nano", vim: "nano", less: "cat", more: "cat", logout: "exit", quit: "exit", service: "systemctl" }

  function sizeOf(dir: string): number {
    const prefix = dir === "/" ? "/" : dir + "/"
    let s = 0
    for (const [p, gb] of Object.entries(big)) if (p.startsWith(prefix) || p === dir) s += gb
    if (dir === "/" || dir === "/backup") for (const b of backups) s += b.gb
    if (dir === "/") s += BASE_USED - 0.6
    return s || 0.004
  }

  function logTail(n: number): string[] {
    const level = /LOG_LEVEL=(\w+)/.exec(files["/srv/app/app.env"])?.[1] ?? "info"
    if ((big["/var/log/app.log"] ?? 0) === 0) return []
    const rows: string[] = []
    for (let i = n; i > 0; i--) {
      const t = now() - i * 1700
      rows.push(
        level === "debug"
          ? `<span class="oc-d">${jstamp(t)} DEBUG request GET /dashboard headers={...} body={...} took=${3 + (i % 7)}ms</span>`
          : `${jstamp(t)} INFO GET /dashboard 200 ${3 + (i % 7)}ms`,
      )
    }
    return rows
  }

  function authTail(n: number): string[] {
    const rows: string[] = []
    const ips = ["203.0.113.54", "198.51.100.23", "192.0.2.77"]
    for (let i = n; i > 0; i--) rows.push(`${jstamp(now() - i * 4000)} ${HOST} sshd[${4200 + i}]: Failed password for invalid user admin from ${ips[i % 3]} port ${40000 + i * 7} ssh2`)
    return rows
  }

  // ---------------------------------------------------------- running a line
  async function run(line: string, echo = true) {
    if (echo) print(`${promptHtml()} ${esc(line)}`)
    const trimmed = line.trim()
    if (!trimmed) {
      if (phase === "intro") startShift()
      return
    }
    history.push(trimmed)
    histPos = history.length
    let stdin: string[] | null = null
    let lastOk = true
    const ops = splitOps(trimmed)
    for (let i = 0; i < ops.length; i++) {
      const { cmd, op } = ops[i]
      const prevOp = i > 0 ? ops[i - 1].op : ""
      if (prevOp === "&&" && !lastOk) break
      let toks = tokenize(cmd)
      if (toks[0] === "sudo") toks = toks.slice(1)
      if (!toks.length) continue
      let name = toks[0].toLowerCase()
      name = ALIASES[name] ?? name
      if (name === "head" && stdin) {
        const ni = toks.indexOf("-n")
        stdin = stdin.slice(0, ni >= 0 ? Number(toks[ni + 1]) || 10 : 10)
        if (op !== "|") stdin.forEach((l) => print(l))
        continue
      }
      if (name === "tail" && stdin) {
        const ni = toks.indexOf("-n")
        stdin = stdin.slice(-(ni >= 0 ? Number(toks[ni + 1]) || 10 : 10))
        if (op !== "|") stdin.forEach((l) => print(l))
        continue
      }
      const fn = COMMANDS[name]
      if (!fn) {
        print(`<span class="oc-r">bash: ${esc(toks[0])}: command not found</span>`)
        print(`<span class="oc-d">this box has a small toolset: type help</span>`)
        play("error")
        lastOk = false
        stdin = null
        continue
      }
      const res = await fn(toks.slice(1), op === "|" || prevOp === "|" ? stdin : null)
      lastOk = !res.some((r) => /oc-r|No such file|cannot|failed because|usage:/.test(r)) || name === "grep"
      if (op === "|") stdin = res
      else {
        res.forEach((r) => print(r))
        stdin = null
      }
    }
    afterCommand()
  }

  function afterCommand() {
    renderSide()
    if (phase !== "live") return
    const inc = INCIDENTS[idx]
    if (pager.hidden === false) pager.classList.add("acked")
    if (inc.solved()) resolveIncident()
  }

  // ---------------------------------------------------------- game flow
  function startShift() {
    if (phase === "live" || phase === "gap") {
      print(`<span class="oc-d">your shift is already running</span>`)
      return
    }
    resetSystem()
    phase = "gap"
    idx = -1
    results = []
    hintsUsed = 0
    downtime = 0
    shiftStart = now()
    lastTick = now()
    report.hidden = true
    startBtn.textContent = "■ end shift"
    print(`<span class="oc-c">shift started at ${new Date().toTimeString().slice(0, 5)}. Pager armed, waiting for the first alert…</span>`)
    play("click")
    later(() => fire(0), hooks.reduceMotion ? 600 : 2600)
    renderSide()
  }

  function fire(i: number) {
    if (destroyed || phase === "done" || phase === "intro") return
    idx = i
    const inc = INCIDENTS[i]
    inc.inject()
    phase = "live"
    incStart = now()
    hintLevel = 0
    pager.hidden = false
    pager.className = `oc-pager sev-${inc.sev.toLowerCase()}`
    pager.innerHTML = `<b>PAGE · ${inc.sev}</b><span>${esc(inc.title)}</span><button type="button" class="os-btn" data-oc="ack">ack</button>`
    print("")
    print(`<span class="oc-alert ${inc.sev.toLowerCase()}">▲ PAGE ${inc.sev} · incident ${i + 1}/4 · ${esc(inc.title)}</span>`)
    play("ban")
    later(() => play("ban"), 380)
    hooks.onPage?.(inc.sev, inc.title)
    renderSide()
  }

  function resolveIncident() {
    const inc = INCIDENTS[idx]
    const ms = now() - incStart
    results.push({ id: inc.id, ms, hints: hintLevel })
    phase = "gap"
    pager.hidden = true
    print(`<span class="oc-resolved">✓ RESOLVED in ${clock(ms)} · ${esc(inc.lesson)}</span>`)
    play("success")
    signal("oncall")
    host.classList.remove("flash")
    void host.offsetWidth
    host.classList.add("flash")
    renderSide()
    if (idx + 1 < INCIDENTS.length) {
      print(`<span class="oc-d">pager quiet. Next alert soon…</span>`)
      later(() => fire(idx + 1), hooks.reduceMotion ? 800 : 3800)
    } else later(() => finish(false), 1200)
  }

  function finish(early: boolean) {
    if (phase === "done") return
    phase = "done"
    pager.hidden = true
    startBtn.textContent = "▶ new shift"
    const total = now() - shiftStart
    const solved = results.length
    const mttr = solved ? results.reduce((a, r) => a + r.ms, 0) / solved : 0
    const rootCause = /LOG_LEVEL=info/.test(files["/srv/app/app.env"] ?? "")
    let grade = "Survived the night"
    if (solved === 4 && hintsUsed === 0 && total < 8 * 60_000) grade = "Calm under pressure"
    else if (solved === 4 && hintsUsed <= 3) grade = "Solid shift"
    else if (solved < 4) grade = early ? "Shift ended early" : "Handed over to day shift"
    const prev = best()
    let newBest = false
    if (solved === 4 && (!prev || total < prev.ms)) {
      newBest = true
      try {
        localStorage.setItem(BEST_KEY, JSON.stringify({ ms: total, hints: hintsUsed }))
      } catch {}
    }
    report.innerHTML = `<div class="oc-card2">
      <div class="oc-big"><b>${solved}/4</b><span>incidents resolved</span></div>
      <div class="oc-grade">${esc(grade)}${newBest ? " · new personal best" : ""}</div>
      <dl class="oc-dl wide">
        <dt>shift length</dt><dd>${clock(total)}</dd>
        <dt>mean time to resolve</dt><dd>${solved ? clock(mttr) : "n/a"}</dd>
        <dt>app downtime</dt><dd>${clock(downtime)}</dd>
        <dt>hints used</dt><dd>${hintsUsed}</dd>
        <dt>root cause of the full disk</dt><dd>${rootCause ? "fixed (log level back to info)" : "not fixed: the log will fill up again"}</dd>
      </dl>
      <ul>${INCIDENTS.slice(0, Math.max(solved, 1)).map((inc) => `<li>${esc(inc.lesson)}</li>`).join("")}</ul>
      <div class="oc-act">
        <button type="button" class="os-btn primary" data-oc="again">play again</button>
        <button type="button" class="os-btn" data-oc="writeup">read my ICDC write-up</button>
        <button type="button" class="os-btn" data-oc="lab">open the Hardening Lab</button>
      </div>
      <p class="oc-fine">A simulation: the server, the alerts and the logs are generated in your browser.</p>
    </div>`
    report.hidden = false
    play(solved === 4 ? "success" : "notify")
    renderSide()
  }

  function giveHint() {
    if (phase !== "live") {
      print(`<span class="oc-d">${phase === "intro" ? "start the shift first: type start (or press Enter)" : "no open incident right now"}</span>`)
      return
    }
    const inc = INCIDENTS[idx]
    if (hintLevel >= inc.hints.length) {
      print(`<span class="oc-d">no more hints. Try: demo (watch the fix)</span>`)
      return
    }
    print(`<span class="oc-hint">hint ${hintLevel + 1}/${inc.hints.length}: ${inc.hints[hintLevel]}</span>`)
    hintLevel++
    hintsUsed++
    renderSide()
  }

  async function runDemo() {
    if (demo) return
    if (phase === "intro") startShift()
    if (phase !== "live") {
      print(`<span class="oc-d">no open incident to fix yet. Wait for the pager.</span>`)
      return
    }
    demo = true
    input.disabled = true
    const inc = INCIDENTS[idx]
    hintsUsed += inc.hints.length - hintLevel
    hintLevel = inc.hints.length
    print(`<span class="oc-hint">watching the fix for: ${esc(inc.title)}</span>`)
    for (const cmd of inc.fix) {
      if (destroyed || phase !== "live" || INCIDENTS[idx] !== inc) break
      const lineEl = print(`${promptHtml()} <span class="oc-typed"></span>`)
      const typed = lineEl.querySelector(".oc-typed") as HTMLElement
      for (const ch of cmd) {
        if (destroyed) return
        typed.textContent += ch
        await new Promise((r) => setTimeout(r, hooks.reduceMotion ? 0 : 24 + Math.random() * 30))
      }
      await new Promise((r) => setTimeout(r, hooks.reduceMotion ? 0 : 260))
      await run(cmd, false)
      await new Promise((r) => setTimeout(r, hooks.reduceMotion ? 0 : 700))
    }
    demo = false
    input.disabled = false
    input.focus({ preventScroll: true })
  }

  // ---------------------------------------------------------- side panel
  function renderSide() {
    const rows: [string, string, SvcState | "warn"][] = [
      ["app", ":5000", svc.app?.state ?? "active"],
      ["db", "127.0.0.1:3306", svc.db?.state ?? "active"],
      ["sshd", ":22", svc.sshd?.state ?? "active"],
      ["fail2ban", "jail sshd", svc.fail2ban?.state ?? "active"],
      ["backup", "nightly", svc.backup ? (svc.backup.state === "failed" ? "failed" : "active") : "active"],
    ]
    svcsEl.innerHTML = rows
      .map(
        ([n, d, st]) =>
          `<div class="oc-svc ${st}"><i></i><span>${n}<small>${d}</small></span><b>${st === "active" ? "ok" : st === "failed" ? "failed" : st === "inactive" ? "stopped" : "warn"}</b></div>`,
      )
      .join("")
    const pct = svc.app ? diskPct() : 60
    K("disk").textContent = pct + "%"
    const bar = host.querySelector(".oc-disk em") as HTMLElement
    bar.style.width = Math.min(100, pct) + "%"
    bar.className = pct >= 90 ? "r" : pct >= 80 ? "a" : ""
    if (phase === "live") {
      const inc = INCIDENTS[idx]
      K("inc").textContent = inc.title
      K("sev").textContent = inc.sev
      K("sev").className = "sev " + inc.sev.toLowerCase()
      K("timer").textContent = clock(now() - incStart)
      if (inc.id === "f2b-down" && svc.fail2ban.state !== "active") K("inc").textContent = `${inc.title} · ${attempts} unblocked failed logins`
    } else {
      K("inc").textContent = phase === "done" ? "shift over" : phase === "gap" ? "pager quiet · waiting" : "no alerts · pager quiet"
      K("sev").textContent = ""
      K("sev").className = "sev"
      K("timer").textContent = ""
    }
    K("done").textContent = `${results.length} / 4`
    K("down").textContent = clock(downtime)
    K("hints").textContent = String(hintsUsed)
    const b = best()
    K("best").textContent = b ? `${clock(b.ms)} (${b.hints} hint${b.hints === 1 ? "" : "s"})` : "none yet"
  }

  const tick = () => {
    const t = now()
    const dt = t - lastTick
    lastTick = t
    if ((phase === "live" || phase === "gap") && svc.app && svc.app.state !== "active") downtime += dt
    if (phase === "live" && INCIDENTS[idx]?.id === "f2b-down" && svc.fail2ban.state !== "active") attempts += 1 + Math.floor(Math.random() * 3)
    renderSide()
  }
  const tickId = window.setInterval(tick, 1000)

  // ---------------------------------------------------------- input
  const completions = (v: string): string[] => {
    const toks = tokenize(v)
    if (toks.length <= 1 && !/\s$/.test(v)) return Object.keys(COMMANDS).filter((c) => c.startsWith(toks[0] ?? ""))
    const last = /\s$/.test(v) ? "" : toks[toks.length - 1]
    if (toks[0] === "systemctl" || toks[0] === "journalctl") {
      const names = ["app", "db", "sshd", "fail2ban", "backup"]
      if (toks[0] === "systemctl" && toks.length <= 2 && !/\s$/.test(v)) return ["status", "start", "stop", "restart", "--failed"].filter((x) => x.startsWith(last))
      return names.filter((x) => x.startsWith(last))
    }
    const slash = last.lastIndexOf("/")
    const dirPart = slash >= 0 ? last.slice(0, slash + 1) : ""
    const base = resolve(dirPart || ".")
    if (!dirs.has(base)) return []
    const namePart = slash >= 0 ? last.slice(slash + 1) : last
    return children(base)
      .filter((c) => c.name.startsWith(namePart))
      .map((c) => dirPart + c.name + (c.isDir ? "/" : ""))
  }

  input.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault()
      const v = input.value
      input.value = ""
      run(v)
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault()
      if (histPos > 0) histPos--
      input.value = history[histPos] ?? input.value
    } else if (ev.key === "ArrowDown") {
      ev.preventDefault()
      if (histPos < history.length) histPos++
      input.value = history[histPos] ?? ""
    } else if (ev.key === "Tab") {
      ev.preventDefault()
      const v = input.value
      const opts = completions(v)
      if (opts.length === 1) {
        const toks = v.split(/(\s+)/)
        toks[toks.length - 1] = opts[0] + (opts[0].endsWith("/") ? "" : " ")
        input.value = toks.join("")
      } else if (opts.length > 1) {
        print(`${promptHtml()} ${esc(v)}`)
        print(opts.map(esc).join("   "))
      }
    } else if (ev.key === "l" && ev.ctrlKey) {
      ev.preventDefault()
      out.innerHTML = ""
    } else if (ev.key.length === 1) play("key")
  })

  host.addEventListener("click", (ev) => {
    const t = ev.target as HTMLElement
    const act = (t.closest("[data-oc]") as HTMLElement | null)?.dataset.oc
    const cmd = (t.closest("[data-oc-cmd]") as HTMLElement | null)?.dataset.ocCmd
    if (cmd) {
      if (!demo) run(cmd)
      return
    }
    if (act === "start") {
      if (phase === "live" || phase === "gap") finish(true)
      else startShift()
    } else if (act === "hint") giveHint()
    else if (act === "demo") runDemo()
    else if (act === "runbook") run("cat ~/runbook.md")
    else if (act === "help") run("help")
    else if (act === "ack") pager.classList.add("acked")
    else if (act === "again") startShift()
    else if (act === "writeup") hooks.openWriteup()
    else if (act === "lab") hooks.openLab()
    else if (!t.closest("button,a,input") && !window.getSelection()?.toString() && !demo) input.focus({ preventScroll: true })
  })

  // ---------------------------------------------------------- intro
  resetSystem()
  renderPrompt()
  print(`<span class="oc-b">ON-CALL · ${HOST}</span> <span class="oc-d">· incident response simulator</span>`)
  print("")
  print("Tonight you are the on-call admin for cv-server: a web app on port 5000, a database, SSH,")
  print("fail2ban and a nightly backup. When the pager fires, find the cause and fix it, like a real shift.")
  print("")
  print(`  <span class="oc-c">start</span>     begin the shift (or just press Enter)`)
  print(`  <span class="oc-c">help</span>      the commands this server understands`)
  print(`  <span class="oc-c">hint</span>      a nudge when you are stuck · <span class="oc-c">demo</span> watch the fix being typed`)
  print("")
  print(`<span class="oc-d">tip: systemctl status &lt;service&gt; and journalctl -u &lt;service&gt; solve most nights.</span>`)
  renderSide()

  return {
    destroy: () => {
      destroyed = true
      timers.forEach((t) => clearTimeout(t))
      clearInterval(tickId)
    },
    focus: () => input.focus({ preventScroll: true }),
  }
}
