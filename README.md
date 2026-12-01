# Donat Kryeziu: CV website

The website is built from the notes in the `D` vault (the folder next to this one). Write in Obsidian, and the site follows.

## What visitors see

- **Boot menu.** The first visit of a session opens a GRUB-style menu with four ways to read the CV. If nobody picks, the desktop starts after 7 seconds.
  - **DK-OS**: a desktop in the browser with windows, a dock, a terminal, a Files app that reads the notes, the SOC Monitor (an animated replay of the ICDC 2026 defense), the Hardening Lab (configure the ICDC server and play six scoring rounds), On-Call (fix four simulated outages with real Linux commands) and Patch Panel (a network puzzle). The security apps are labelled as simulations.
  - **DK-01 Story** (gold robot icon): a 7-minute animated story of a robot that stands for Donat's path, from digital school through RIT Kosovo and ICDC 2026 to what comes next. Six chapters, each with a short mini-game ranked S, A or B. **Watch** lets the robot play the games, so it also works as a film. Click or press → to jump to the next line, and the 1×/1.5×/2× button changes the speed. Chapters and a full transcript are in its menu. The narration uses only facts from the notes; the games are labelled as illustrations.
  - **DK-01 on the desktop**: the robot lives on the dock. It follows the pointer, wanders, sits on the active window, dozes off, and can be picked up and thrown. Click it for a 40-second guided tour of the site.
  - **Control center** (sliders icon in the menu bar): six accent colours that recolour the whole desktop, the wallpapers, effects, sound, DK-01 on or off, and Zero-G (the desktop icons float and can be thrown).
  - **Achievements** (star in the menu bar): 19 badges for exploring, kept in the visitor's browser only. **System Monitor** (`top` in the terminal) shows live frame rate, memory and open windows.
  - On the desktop: drag the globe to spin it and click it to send a pulse through the network. Right-click the desktop to switch wallpapers (Globe, Aurora, Warp, Flow), or drag across it to select icons. Windows tilt while dragged and settle with a spring.
  - **Text console**: a full-screen server login with the same shell. `startx` boots the desktop.
  - **Quick CV**: a one-page résumé assembled from the notes. It prints to a clean PDF.
  - **Classic site**: the notes as normal web pages.
- Direct links skip the menu: `https://donatkryeziu.github.io/#cv` opens the Quick CV. `#desktop`, `#console`, `#classic`, `#oncall`, `#lab` and `#story` work the same way.
- **App**: Chrome and Edge offer to install DK-OS (also the "Install DK-OS as an app" button on the desktop). The installed app opens in its own window from a desktop or Start-menu icon and works offline.
- Slow devices switch to lite mode by themselves (no blur, no constant animation). The DK-OS menu turns effects and sound on or off.
- The code lives in `quartz/components/scripts/` (`dkos*.ts`, `cvshell.ts`, `cvserver.inline.ts`) and the page styling in `quartz/styles/custom.scss`.

## Daily use

1. Write or edit notes in the `D` vault. A note appears on the site only when its properties contain `publish: true`.
2. Double-click `preview.bat`. It copies the published notes and opens a local preview at http://localhost:8080. Nothing goes online.

The Quick CV reads these parts of the notes, so keep the headings when you edit them:

- Experience: notes tagged `experience` that have a `Key contributions` section (the date comes from the matching line in `Timeline.md`).
- Projects: the `Done`, `In progress` and `Planned` sections of `Projects.md`.
- Skills: the table, `Tools I have used` and `Learning next` in `Skills.md`.
- Education: the semester notes and the `Before RIT Kosovo` section of `Timeline.md`.

## First time on a computer

Double-click `setup.bat` once.

## Publishing

The site goes online through GitHub Pages when this folder is pushed to the `main` branch of the repository `DonatKryeziu.github.io`. The workflow in `.github/workflows/deploy.yml` builds and deploys it on every push.

`sync-notes.bat` copies only published notes, and the files they embed, into `content/`. Private notes never reach the public repository.

## Folders

- `content/` is overwritten from the `D` vault by `sync-notes.bat` (which runs `sync-notes.ps1`). Do not edit it by hand.
- `quartz.config.yaml` holds the site settings (title, address, footer links, colours, fonts, plugins).
- `quartz/` is the engine. Apart from the files above and one hook in `quartz/plugins/emitters/componentResources.ts`, it is not edited.
