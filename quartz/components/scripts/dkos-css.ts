// DK-OS stylesheet, injected once when the desktop mounts.

export const DKOS_CSS = String.raw`
#dkos {
  --os-bg: #04060a;
  --os-glass: rgba(13, 18, 27, 0.74);
  --os-glass-hi: rgba(20, 27, 39, 0.86);
  --os-line: rgba(170, 195, 225, 0.11);
  --os-line-2: rgba(46, 242, 160, 0.3);
  --os-text: #dbe4f0;
  --os-dim: #8494a9;
  --os-faint: #4f5c6e;
  --mint: #2ef2a0;
  --cyan: #4cc9ff;
  --violet: #9b7bff;
  --pink: #ff5fd2;
  --amber: #ffb547;
  --red: #ff5f57;
  --os-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --os-sans: "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
  --menu-h: 30px;
  position: fixed;
  inset: 0;
  z-index: 10001;
  overflow: hidden;
  overflow: clip;
  background: var(--os-bg);
  color: var(--os-text);
  font-family: var(--os-sans);
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  user-select: none;
  color-scheme: dark;
}
#dkos *, #dkos *::before, #dkos *::after { box-sizing: border-box; }
#dkos button { font: inherit; color: inherit; background: none; border: none; padding: 0; cursor: pointer; }
#dkos :focus-visible { outline: 2px solid var(--mint); outline-offset: 2px; border-radius: 6px; }
#dkos a { color: var(--cyan); text-decoration: none; }
#dkos a:hover { color: var(--mint); }
html.dkos-on, html.dkos-on body { overflow: hidden !important; }
html.dkos-on #dk-status, html.dkos-on #dk-launch, html.dkos-on #dk-tip, html.dkos-on #dk-term { display: none !important; }

/* wallpaper */
#dkos .os-wall { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#dkos .os-noise {
  position: absolute; inset: 0; pointer-events: none; opacity: 0.5;
  background: repeating-linear-gradient(to bottom, rgba(0,0,0,0.22) 0 1px, transparent 1px 3px);
  mix-blend-mode: multiply;
}

/* menu bar */
#dkos .os-menubar {
  position: absolute; top: 0; left: 0; right: 0; height: var(--menu-h); z-index: 50;
  display: flex; align-items: center; gap: 4px; padding: 0 10px;
  background: rgba(6, 9, 14, 0.62);
  backdrop-filter: blur(18px) saturate(150%); -webkit-backdrop-filter: blur(18px) saturate(150%);
  border-bottom: 1px solid var(--os-line);
  font-size: 12.5px;
}
#dkos .os-mb-btn { height: 22px; padding: 0 9px; border-radius: 6px; display: inline-flex; align-items: center; gap: 7px; color: var(--os-text); white-space: nowrap; }
#dkos .os-mb-btn svg { width: 15px; height: 15px; flex: none; }
#dkos .os-cvbtn { gap: 6px; border: 1px solid rgba(255,255,255,0.16); font-family: var(--os-mono); font-size: 11px; font-weight: 700; }
#dkos .os-cvbtn svg { width: 14px; height: 14px; }
#dkos .os-mb-btn:hover, #dkos .os-mb-btn.is-open { background: rgba(255,255,255,0.09); }
#dkos .os-logo { font-family: var(--os-mono); font-weight: 800; letter-spacing: 0.02em; }
#dkos .os-logo i { width: 9px; height: 9px; transform: rotate(45deg); background: linear-gradient(135deg, var(--mint), var(--cyan)); box-shadow: 0 0 10px var(--mint); display: inline-block; border-radius: 2px; }
#dkos .os-appname { font-weight: 650; }
#dkos .os-mb-spacer { flex: 1; }
#dkos .os-mb-stat { font-family: var(--os-mono); font-size: 11px; color: var(--os-dim); padding: 0 8px; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
#dkos .os-mb-stat b { color: var(--mint); font-weight: 600; }
#dkos .os-mb-stat .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--mint); box-shadow: 0 0 8px var(--mint); animation: os-pulse 1.8s ease-in-out infinite; }
#dkos .os-classic { border: 1px solid var(--os-line-2); color: var(--mint); font-family: var(--os-mono); font-size: 11px; }
#dkos .os-classic:hover { background: rgba(46,242,160,0.12) !important; }
#dkos .os-clock { font-variant-numeric: tabular-nums; }
#dkos .os-menu {
  position: absolute; top: calc(var(--menu-h) + 4px); min-width: 230px; z-index: 60;
  background: var(--os-glass-hi); backdrop-filter: blur(24px) saturate(150%); -webkit-backdrop-filter: blur(24px) saturate(150%);
  border: 1px solid var(--os-line); border-radius: 10px; padding: 5px;
  box-shadow: 0 20px 50px rgba(0,0,0,0.55);
}
#dkos .os-menu button { display: flex; width: 100%; align-items: center; justify-content: space-between; gap: 16px; padding: 6px 10px; border-radius: 6px; font-size: 13px; text-align: left; }
#dkos .os-menu button:hover { background: linear-gradient(90deg, rgba(46,242,160,0.22), rgba(76,201,255,0.14)); }
#dkos .os-menu button kbd { font-family: var(--os-mono); font-size: 11px; color: var(--os-dim); border: none; background: none; padding: 0; }
#dkos .os-menu hr { border: none; height: 1px; background: var(--os-line); margin: 5px 4px; }
#dkos .os-menu .os-menu-h { padding: 6px 10px 2px; font-size: 10.5px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--os-faint); font-family: var(--os-mono); }

/* desktop icons */
#dkos .os-desk {
  position: absolute; top: calc(var(--menu-h) + 18px); left: 14px; bottom: 100px; z-index: 5;
  display: grid; grid-auto-flow: column; grid-template-rows: repeat(auto-fill, 96px); grid-auto-columns: 92px; gap: 4px 6px;
}
#dkos .os-icon { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 8px 4px 6px; border-radius: 10px; width: 92px; opacity: 0; transform: translateY(8px) scale(0.96); transition: opacity 0.5s ease, transform 0.5s cubic-bezier(.2,.8,.2,1), background-color 0.15s ease; }
#dkos.is-live .os-icon { opacity: 1; transform: none; }
#dkos .os-icon:hover { background: rgba(255,255,255,0.06); }
#dkos .os-icon.is-sel { background: rgba(46,242,160,0.16); box-shadow: inset 0 0 0 1px rgba(46,242,160,0.35); }
#dkos .os-icon span.lbl { font-size: 11.5px; line-height: 1.25; text-align: center; color: #eef4fb; text-shadow: 0 1px 3px rgba(0,0,0,0.9); max-width: 88px; }

/* app tiles */
#dkos .os-tile {
  --g1: #1e293b; --g2: #0f172a; --fg: #fff;
  width: 50px; height: 50px; border-radius: 13px; display: grid; place-items: center; position: relative; flex: none;
  background: linear-gradient(145deg, var(--g1), var(--g2));
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -2px 6px rgba(0,0,0,0.25), 0 8px 20px -6px rgba(0,0,0,0.7);
  color: var(--fg);
}
#dkos .os-tile::after { content: ""; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(180deg, rgba(255,255,255,0.18), transparent 45%); pointer-events: none; }
#dkos .os-tile svg { width: 26px; height: 26px; position: relative; z-index: 1; filter: drop-shadow(0 1px 2px rgba(0,0,0,0.35)); }
#dkos .os-tile.sm { width: 18px; height: 18px; border-radius: 5px; box-shadow: inset 0 1px 0 rgba(255,255,255,0.25); }
#dkos .os-tile.sm svg { width: 12px; height: 12px; }
#dkos .os-tile.md { width: 34px; height: 34px; border-radius: 9px; }
#dkos .os-tile.md svg { width: 18px; height: 18px; }

/* dock */
#dkos .os-dock-wrap { position: absolute; left: 0; right: 0; bottom: 10px; z-index: 40; display: flex; justify-content: center; pointer-events: none; }
#dkos .os-dock {
  pointer-events: auto; display: flex; align-items: flex-end; gap: 7px; padding: 8px 10px; height: 68px;
  background: rgba(14, 19, 28, 0.5); backdrop-filter: blur(22px) saturate(160%); -webkit-backdrop-filter: blur(22px) saturate(160%);
  border: 1px solid rgba(255,255,255,0.1); border-radius: 20px;
  box-shadow: 0 20px 50px -10px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.08);
  transform: translateY(120%); transition: transform 0.7s cubic-bezier(.2,.9,.2,1) 0.15s;
}
#dkos.is-live .os-dock { transform: none; }
#dkos .os-dock-item { position: relative; width: 50px; height: 50px; display: flex; align-items: flex-end; justify-content: center; transform-origin: bottom center; transition: transform 0.12s ease-out; will-change: transform; }
#dkos .os-dock-item .os-tile { transition: none; }
#dkos .os-dock-item .tip {
  position: absolute; bottom: calc(100% + 14px); left: 50%; transform: translateX(-50%); white-space: nowrap;
  font-size: 12px; padding: 3px 9px; border-radius: 7px; background: rgba(10,14,20,0.92); border: 1px solid var(--os-line);
  opacity: 0; pointer-events: none; transition: opacity 0.15s ease;
}
#dkos .os-dock-item:hover .tip { opacity: 1; }
#dkos .os-dock-item .run { position: absolute; bottom: -7px; left: 50%; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: var(--os-text); opacity: 0; box-shadow: 0 0 6px rgba(255,255,255,0.8); }
#dkos .os-dock-item.is-running .run { opacity: 0.9; }
#dkos .os-dock-sep { width: 1px; align-self: stretch; margin: 4px 3px; background: rgba(255,255,255,0.12); }
#dkos .os-dock-item.bounce { animation: os-bounce 0.6s cubic-bezier(.3,.6,.3,1); }
@keyframes os-bounce { 0%,100% { translate: 0 0; } 35% { translate: 0 -16px; } 65% { translate: 0 -4px; } }

/* windows */
#dkos .os-windows { position: absolute; inset: var(--menu-h) 0 0 0; z-index: 20; pointer-events: none; }
#dkos .os-win {
  position: absolute; display: flex; flex-direction: column; pointer-events: auto; min-width: 300px; min-height: 200px;
  background: var(--os-glass); backdrop-filter: blur(26px) saturate(150%); -webkit-backdrop-filter: blur(26px) saturate(150%);
  border: 1px solid rgba(255,255,255,0.09); border-radius: 14px; overflow: hidden;
  box-shadow: 0 40px 90px -25px rgba(0,0,0,0.85), 0 0 0 1px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.07);
  transform-origin: 50% 60%;
  animation: os-win-in 0.38s cubic-bezier(.2,.9,.25,1.05) both;
  transition: box-shadow 0.25s ease, border-color 0.25s ease;
}
#dkos .os-win.is-active { border-color: rgba(46,242,160,0.28); box-shadow: 0 50px 110px -25px rgba(0,0,0,0.9), 0 0 0 1px rgba(0,0,0,0.45), 0 0 40px -10px rgba(46,242,160,0.25), inset 0 1px 0 rgba(255,255,255,0.08); }
#dkos .os-win.is-closing { animation: os-win-out 0.22s ease-in both; }
#dkos .os-win.is-min { animation: os-win-min 0.38s cubic-bezier(.5,0,.75,0) both; pointer-events: none; }
#dkos .os-win.is-max { border-radius: 0; }
#dkos .os-win.is-anim { transition: left 0.3s cubic-bezier(.2,.9,.2,1), top 0.3s cubic-bezier(.2,.9,.2,1), width 0.3s cubic-bezier(.2,.9,.2,1), height 0.3s cubic-bezier(.2,.9,.2,1), border-radius 0.3s ease; }
@keyframes os-win-in { from { opacity: 0; transform: scale(0.9) translateY(14px); filter: blur(4px); } to { opacity: 1; transform: none; filter: none; } }
@keyframes os-win-out { to { opacity: 0; transform: scale(0.94); filter: blur(3px); } }
@keyframes os-win-min { to { opacity: 0; transform: translate(var(--min-x, 0), var(--min-y, 300px)) scale(0.08); } }
#dkos .os-win-bar { height: 38px; flex: none; display: flex; align-items: center; gap: 10px; padding: 0 12px; cursor: grab; border-bottom: 1px solid var(--os-line); background: linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.01)); touch-action: none; }
#dkos .os-win-bar:active { cursor: grabbing; }
#dkos .os-lights { display: flex; gap: 8px; }
#dkos .os-lights button { width: 12px; height: 12px; border-radius: 50%; display: grid; place-items: center; font-size: 9px; line-height: 1; color: transparent; font-weight: 800; box-shadow: inset 0 0 0 0.5px rgba(0,0,0,0.35); }
#dkos .os-lights .l-close { background: #ff5f57; }
#dkos .os-lights .l-min { background: #febc2e; }
#dkos .os-lights .l-max { background: #28c840; }
#dkos .os-win:not(.is-active) .os-lights button { background: #3a4252; }
#dkos .os-lights:hover button { color: rgba(0,0,0,0.6); }
#dkos .os-win-title { flex: 1; text-align: center; font-family: var(--os-mono); font-size: 12px; color: var(--os-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: flex; align-items: center; justify-content: center; gap: 8px; }
#dkos .os-win.is-active .os-win-title { color: var(--os-text); }
#dkos .os-win-extra { display: flex; gap: 6px; min-width: 56px; justify-content: flex-end; }
#dkos .os-win-body { flex: 1; min-height: 0; position: relative; display: flex; flex-direction: column; user-select: text; }
#dkos .os-rs { position: absolute; right: 0; bottom: 0; width: 18px; height: 18px; cursor: nwse-resize; z-index: 5; touch-action: none; }
#dkos .os-rs::after { content: ""; position: absolute; right: 4px; bottom: 4px; width: 8px; height: 8px; border-right: 2px solid rgba(255,255,255,0.18); border-bottom: 2px solid rgba(255,255,255,0.18); border-radius: 0 0 3px 0; }
#dkos .os-pill { font-family: var(--os-mono); font-size: 10.5px; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--os-line); color: var(--os-dim); white-space: nowrap; }
#dkos .os-pill.live { color: var(--mint); border-color: rgba(46,242,160,0.35); display: inline-flex; align-items: center; gap: 6px; }
#dkos .os-pill.live::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--mint); box-shadow: 0 0 8px var(--mint); animation: os-pulse 1.6s ease-in-out infinite; }
#dkos .os-pill.warn { color: var(--amber); border-color: rgba(255,181,71,0.4); }
#dkos .os-btn { font-family: var(--os-mono); font-size: 11.5px; padding: 5px 11px; border-radius: 8px; border: 1px solid var(--os-line); background: rgba(255,255,255,0.04); color: var(--os-text); transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.15s ease; white-space: nowrap; }
#dkos .os-btn:hover { background: rgba(46,242,160,0.12); border-color: rgba(46,242,160,0.45); }
#dkos .os-btn:active { transform: translateY(1px); }
#dkos .os-btn.primary { background: linear-gradient(135deg, var(--mint), var(--cyan)); color: #03140c; border-color: transparent; font-weight: 700; }
#dkos .os-btn.danger { color: #ffb3ae; border-color: rgba(255,95,87,0.4); background: rgba(255,95,87,0.08); }
#dkos .os-btn.danger:hover { background: rgba(255,95,87,0.2); }
@keyframes os-pulse { 50% { opacity: 0.35; } }

#dkos .os-scroll { overflow: auto; scrollbar-width: thin; scrollbar-color: rgba(46,242,160,0.28) transparent; }

/* terminal app */
#dkos .app-term { flex: 1; display: flex; flex-direction: column; min-height: 0; background: rgba(3, 5, 8, 0.82); font-family: var(--os-mono); font-size: 12.8px; line-height: 1.6; color: #c3cede; }
#dkos .app-term .dk-t-out { flex: 1; padding: 12px 14px 4px; }
#dkos .app-term .dk-t-out > div { white-space: pre-wrap; word-break: break-word; min-height: 1.6em; }
#dkos .app-term .dk-t-in { display: flex; gap: 8px; padding: 4px 14px 12px; align-items: center; }
#dkos .app-term input { flex: 1; min-width: 0; font: inherit; color: #eef4fb; background: transparent; border: none; outline: none; caret-color: var(--mint); }

/* shared shell colours (also used by the page drawer) */
#dkos .dk-p-u { color: #2ef2a0; } #dkos .dk-p-d { color: #4cc9ff; } #dkos .dk-p-s { color: #6f8197; }
#dkos .dk-c-mint { color: #2ef2a0; } #dkos .dk-c-cyan { color: #4cc9ff; } #dkos .dk-c-amber { color: #ffb547; }
#dkos .dk-c-pink { color: #ff5fd2; } #dkos .dk-c-red { color: #ff6b6b; } #dkos .dk-c-dim { color: #5d6b7e; }
#dkos .dk-c-bright { color: #eef4fb; font-weight: 600; }
#dkos .dk-link { color: #4cc9ff; cursor: pointer; box-shadow: inset 0 -1px 0 rgba(76,201,255,0.35); }
#dkos .dk-link:hover { color: #2ef2a0; box-shadow: inset 0 -1px 0 #2ef2a0; }
#dkos .dk-file { color: #2ef2a0; box-shadow: none; }
#dkos .dk-folder { color: #4cc9ff; font-weight: 600; box-shadow: none; }
#dkos .dk-grid { display: flex; flex-wrap: wrap; gap: 2px 26px; }
#dkos .dk-art-t, #dkos .os-art { font-family: var(--os-mono); font-weight: 700; line-height: 1.05; white-space: pre; background-image: linear-gradient(160deg, #2ef2a0, #4cc9ff 60%, #ff5fd2); -webkit-background-clip: text; background-clip: text; color: transparent; }
#dkos .dk-fetch-t { display: flex; gap: 28px; flex-wrap: wrap; }
#dkos .dk-preview { border-left: 2px solid rgba(46,242,160,0.35); padding: 2px 0 2px 12px; margin: 4px 0; color: #a9b6c8; font-family: var(--os-sans); font-size: 13.5px; line-height: 1.6; }
#dkos .dk-cat { color: #b7c4d6; margin: 4px 0; }
#dkos mark { background: rgba(255,181,71,0.25); color: #ffd38a; border-radius: 3px; padding: 0 2px; }

/* about app */
#dkos .app-about { padding: 22px 24px; display: flex; flex-direction: column; gap: 18px; }
#dkos .ab-top { display: flex; gap: 26px; align-items: flex-start; flex-wrap: wrap; }
#dkos .ab-top .os-art { font-size: 13px; filter: drop-shadow(0 0 18px rgba(46,242,160,0.3)); }
#dkos .ab-name { font-family: var(--os-mono); font-size: 22px; font-weight: 800; color: #fff; letter-spacing: -0.01em; line-height: 1.2; }
#dkos .ab-role { color: var(--os-dim); font-size: 13.5px; margin-top: 4px; max-width: 46ch; }
#dkos .ab-rows { display: grid; grid-template-columns: max-content 1fr; gap: 3px 16px; font-family: var(--os-mono); font-size: 12.3px; }
#dkos .ab-rows dt { color: var(--mint); font-weight: 600; }
#dkos .ab-rows dd { margin: 0; color: #c9d4e3; }
#dkos .ab-swatch { display: flex; }
#dkos .ab-swatch i { width: 26px; height: 12px; display: block; }
#dkos .ab-actions { display: flex; flex-wrap: wrap; gap: 8px; }

/* files app */
#dkos .app-files { flex: 1; display: grid; grid-template-columns: 170px 1fr; min-height: 0; }
#dkos .fl-side { border-right: 1px solid var(--os-line); padding: 12px 8px; background: rgba(0,0,0,0.12); display: flex; flex-direction: column; gap: 2px; font-size: 12.5px; }
#dkos .fl-side .h { font-family: var(--os-mono); font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--os-faint); padding: 8px 8px 4px; }
#dkos .fl-side button { display: flex; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 7px; text-align: left; color: #c9d4e3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#dkos .fl-side button:hover { background: rgba(255,255,255,0.06); }
#dkos .fl-side button.on { background: rgba(46,242,160,0.14); color: #fff; }
#dkos .fl-main { display: flex; flex-direction: column; min-height: 0; min-width: 0; }
#dkos .fl-tool { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-bottom: 1px solid var(--os-line); }
#dkos .fl-tool .crumbs { flex: 1; font-family: var(--os-mono); font-size: 12px; color: var(--os-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#dkos .fl-tool .crumbs button { color: var(--cyan); }
#dkos .fl-tool .crumbs button:hover { color: var(--mint); }
#dkos .fl-tool input { width: 170px; max-width: 40%; font: inherit; font-size: 12px; color: var(--os-text); background: rgba(0,0,0,0.25); border: 1px solid var(--os-line); border-radius: 8px; padding: 5px 9px; outline: none; }
#dkos .fl-tool input:focus { border-color: rgba(46,242,160,0.5); }
#dkos .fl-grid { flex: 1; padding: 14px; display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; align-content: start; }
#dkos .fl-item { display: flex; flex-direction: column; align-items: center; gap: 7px; padding: 10px 6px; border-radius: 10px; text-align: center; font-size: 12px; line-height: 1.25; color: #dbe4f0; }
#dkos .fl-item:hover { background: rgba(255,255,255,0.05); }
#dkos .fl-item.is-sel { background: rgba(46,242,160,0.14); box-shadow: inset 0 0 0 1px rgba(46,242,160,0.35); }
#dkos .fl-item svg { width: 44px; height: 44px; }
#dkos .fl-item small { color: var(--os-faint); font-family: var(--os-mono); font-size: 10px; }
#dkos .fl-results { flex: 1; padding: 8px 12px; display: flex; flex-direction: column; gap: 4px; }
#dkos .fl-res { text-align: left; padding: 8px 10px; border-radius: 8px; display: flex; flex-direction: column; gap: 2px; }
#dkos .fl-res:hover { background: rgba(255,255,255,0.05); }
#dkos .fl-res b { font-size: 13px; color: #fff; font-weight: 600; }
#dkos .fl-res span { font-size: 12px; color: var(--os-dim); }
#dkos .fl-status { padding: 6px 12px; border-top: 1px solid var(--os-line); font-family: var(--os-mono); font-size: 11px; color: var(--os-faint); }

/* reader app */
#dkos .app-reader { flex: 1; display: flex; flex-direction: column; min-height: 0; background: rgba(8, 11, 17, 0.55); }
#dkos .rd-tool { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--os-line); }
#dkos .rd-tool .path { flex: 1; font-family: var(--os-mono); font-size: 11.5px; color: var(--os-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#dkos .rd-body { flex: 1; padding: 26px clamp(18px, 4vw, 44px) 40px; }
#dkos .rd-doc { max-width: 70ch; margin: 0 auto; font-size: 15px; line-height: 1.72; color: #c9d4e3; }
#dkos .rd-doc h1.rd-title { font-family: var(--os-mono); font-size: clamp(22px, 3vw, 30px); line-height: 1.15; color: #fff; margin: 0 0 6px; letter-spacing: -0.015em; text-wrap: balance; }
#dkos .rd-meta { font-family: var(--os-mono); font-size: 11.5px; color: var(--os-dim); margin-bottom: 22px; display: flex; flex-wrap: wrap; gap: 6px 12px; }
#dkos .rd-meta .tag { color: var(--pink); }
#dkos .rd-doc h2 { font-family: var(--os-mono); font-size: 17px; color: #fff; margin: 30px 0 10px; padding-bottom: 6px; border-bottom: 1px solid var(--os-line); }
#dkos .rd-doc h2::before { content: "## "; color: var(--mint); opacity: 0.75; }
#dkos .rd-doc h3 { font-family: var(--os-mono); font-size: 14.5px; color: #eef4fb; margin: 22px 0 8px; }
#dkos .rd-doc h3::before { content: "### "; color: var(--cyan); opacity: 0.6; }
#dkos .rd-doc h1 { display: none; }
#dkos .rd-doc h1.rd-title { display: block; }
#dkos .rd-doc p { margin: 0 0 14px; }
#dkos .rd-doc strong { color: #fff; font-weight: 600; }
#dkos .rd-doc ul, #dkos .rd-doc ol { padding-left: 1.3em; margin: 0 0 14px; }
#dkos .rd-doc li { margin: 4px 0; }
#dkos .rd-doc ul > li::marker { content: "▸  "; color: var(--mint); }
#dkos .rd-doc a.internal { color: var(--mint); box-shadow: inset 0 -1px 0 rgba(46,242,160,0.4); background: none; padding: 0; font-weight: 500; }
#dkos .rd-doc a.internal:hover { background: rgba(46,242,160,0.1); }
#dkos .rd-doc a.external { color: var(--cyan); box-shadow: inset 0 -1px 0 rgba(76,201,255,0.4); }
#dkos .rd-doc code { font-family: var(--os-mono); font-size: 0.86em; color: var(--amber); background: rgba(255,181,71,0.08); border: 1px solid rgba(255,181,71,0.18); border-radius: 5px; padding: 1px 5px; }
#dkos .rd-doc pre { background: rgba(0,0,0,0.4); border: 1px solid var(--os-line); border-radius: 10px; padding: 12px 14px; overflow-x: auto; font-size: 12.5px; }
#dkos .rd-doc pre code { background: none; border: none; color: #c3cede; padding: 0; }
#dkos .rd-doc .table-container { overflow-x: auto; margin: 16px 0; }
#dkos .rd-doc table { width: 100%; border-collapse: separate; border-spacing: 0; border: 1px solid var(--os-line); border-radius: 10px; overflow: hidden; font-size: 13.5px; }
#dkos .rd-doc th { font-family: var(--os-mono); font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.09em; color: var(--mint); text-align: left; background: rgba(46,242,160,0.06); padding: 9px 12px; border-bottom: 1px solid var(--os-line); }
#dkos .rd-doc td { padding: 9px 12px; border-bottom: 1px solid var(--os-line); vertical-align: top; }
#dkos .rd-doc tr:last-child td { border-bottom: none; }
#dkos .rd-doc td:first-child { color: #fff; font-weight: 600; }
#dkos .rd-doc blockquote { border: 1px solid rgba(76,201,255,0.25); border-left: 3px solid var(--cyan); background: rgba(76,201,255,0.06); border-radius: 10px; padding: 10px 14px; margin: 16px 0; }
#dkos .rd-doc .callout { --color: var(--cyan); --border: rgba(76,201,255,0.28); --bg: rgba(76,201,255,0.07); border: 1px solid var(--border); border-left: 3px solid var(--color); background: var(--bg); border-radius: 10px; padding: 10px 14px; margin: 16px 0; }
#dkos .rd-doc .callout[data-callout="tip"], #dkos .rd-doc .callout[data-callout="success"], #dkos .rd-doc .callout[data-callout="todo"] { --color: var(--mint); --border: rgba(46,242,160,0.28); --bg: rgba(46,242,160,0.07); }
#dkos .rd-doc .callout[data-callout="warning"], #dkos .rd-doc .callout[data-callout="question"] { --color: var(--amber); --border: rgba(255,181,71,0.3); --bg: rgba(255,181,71,0.07); }
#dkos .rd-doc .callout[data-callout="danger"], #dkos .rd-doc .callout[data-callout="failure"], #dkos .rd-doc .callout[data-callout="bug"] { --color: var(--red); --border: rgba(255,95,87,0.3); --bg: rgba(255,95,87,0.07); }
#dkos .rd-doc .callout[data-callout="example"], #dkos .rd-doc .callout[data-callout="abstract"] { --color: var(--violet); --border: rgba(155,123,255,0.3); --bg: rgba(155,123,255,0.08); }
#dkos .rd-doc .callout-title { font-family: var(--os-mono); font-size: 12.5px; color: var(--color); font-weight: 600; display: flex; gap: 8px; align-items: center; }
#dkos .rd-doc .callout-title-inner p { margin: 0; color: inherit; }
#dkos .rd-doc .callout-icon { display: inline-block; flex: none; width: 15px; height: 15px; background-color: var(--color); -webkit-mask-image: var(--callout-icon); mask-image: var(--callout-icon); -webkit-mask-size: contain; mask-size: contain; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; }
#dkos .rd-doc .callout-title svg, #dkos .rd-doc .fold-callout-icon { display: none; }
#dkos .rd-doc .callout-content p { margin: 6px 0 0; }
#dkos .rd-doc a.internal.broken { color: inherit; box-shadow: none; cursor: text; opacity: 0.75; font-weight: inherit; }
#dkos .rd-doc hr { border: none; height: 1px; background: var(--os-line); margin: 24px 0; }
#dkos .rd-doc img { max-width: 100%; border-radius: 10px; }
#dkos .rd-doc a[role="anchor"] { display: none; }
#dkos .rd-loading { font-family: var(--os-mono); color: var(--os-dim); font-size: 12.5px; }

/* skills app */
#dkos .app-skills { padding: 18px 20px 20px; display: flex; flex-direction: column; gap: 16px; }
#dkos .sk-head { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
#dkos .sk-stat { border: 1px solid var(--os-line); border-radius: 12px; padding: 10px 12px; background: rgba(255,255,255,0.025); }
#dkos .sk-stat b { display: block; font-family: var(--os-mono); font-size: 22px; color: #fff; line-height: 1.1; font-variant-numeric: tabular-nums; }
#dkos .sk-stat span { font-family: var(--os-mono); font-size: 10.5px; color: var(--os-dim); text-transform: uppercase; letter-spacing: 0.1em; }
#dkos .sk-h { font-family: var(--os-mono); font-size: 10.5px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--os-faint); margin-bottom: 6px; }
#dkos .sk-table { width: 100%; border-collapse: collapse; font-size: 12.8px; }
#dkos .sk-table th { font-family: var(--os-mono); font-weight: 600; font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--os-dim); text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--os-line); }
#dkos .sk-table td { padding: 9px 8px; border-bottom: 1px solid rgba(255,255,255,0.04); vertical-align: middle; }
#dkos .sk-table tr:hover td { background: rgba(46,242,160,0.04); }
#dkos .sk-name { font-family: var(--os-mono); color: #fff; font-weight: 600; white-space: nowrap; }
#dkos .sk-name small { display: block; color: var(--os-faint); font-weight: 400; font-size: 10.5px; }
#dkos .sk-state { font-family: var(--os-mono); font-size: 10.5px; padding: 2px 8px; border-radius: 999px; border: 1px solid; white-space: nowrap; }
#dkos .sk-state.running { color: var(--mint); border-color: rgba(46,242,160,0.4); background: rgba(46,242,160,0.08); }
#dkos .sk-state.learning { color: var(--cyan); border-color: rgba(76,201,255,0.4); background: rgba(76,201,255,0.08); }
#dkos .sk-state.queued { color: var(--amber); border-color: rgba(255,181,71,0.4); background: rgba(255,181,71,0.08); }
#dkos .sk-meter { display: flex; gap: 3px; }
#dkos .sk-meter i { width: 18px; height: 8px; border-radius: 2px; background: rgba(255,255,255,0.07); transition: background-color 0.4s ease, box-shadow 0.4s ease; }
#dkos .sk-meter i.on { background: linear-gradient(90deg, var(--mint), var(--cyan)); box-shadow: 0 0 8px rgba(46,242,160,0.4); }
#dkos .sk-level { font-size: 11.5px; color: var(--os-dim); margin-top: 3px; }
#dkos .sk-what { color: #b7c3d4; font-size: 12.5px; min-width: 180px; }
#dkos .sk-jobs { display: flex; flex-direction: column; gap: 6px; font-family: var(--os-mono); font-size: 12px; }
#dkos .sk-job { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 1px dashed rgba(255,181,71,0.3); border-radius: 9px; color: #e8d6b8; }
#dkos .sk-job .pid { color: var(--os-faint); }
#dkos .sk-chips { display: flex; flex-wrap: wrap; gap: 6px; }
#dkos .sk-chips span { font-family: var(--os-mono); font-size: 11px; padding: 3px 9px; border-radius: 7px; background: rgba(76,201,255,0.08); border: 1px solid rgba(76,201,255,0.22); color: #bfe8ff; }

/* contact app */
#dkos .app-contact { padding: 22px; display: flex; flex-direction: column; gap: 14px; }
#dkos .ct-card { display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: 14px; border: 1px solid var(--os-line); background: rgba(255,255,255,0.03); transition: border-color 0.2s ease, background-color 0.2s ease, transform 0.2s ease; color: var(--os-text) !important; }
#dkos .ct-card:hover { border-color: rgba(46,242,160,0.45); background: rgba(46,242,160,0.06); transform: translateY(-1px); }
#dkos .ct-card b { display: block; font-size: 15px; color: #fff; }
#dkos .ct-card span { font-family: var(--os-mono); font-size: 11.5px; color: var(--os-dim); word-break: break-all; }
#dkos .ct-card .go { margin-left: auto; font-family: var(--os-mono); color: var(--mint); }
#dkos .ct-ssh { font-family: var(--os-mono); font-size: 12px; color: var(--os-dim); padding: 10px 12px; border-radius: 10px; background: rgba(0,0,0,0.3); border: 1px solid var(--os-line); }
#dkos .ct-ssh b { color: var(--mint); font-weight: 500; }

/* SOC monitor */
#dkos .app-soc { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 230px; grid-template-rows: auto 1fr 150px; background: rgba(3, 6, 10, 0.7); }
#dkos .soc-head { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-bottom: 1px solid var(--os-line); flex-wrap: wrap; }
#dkos .soc-head .note { flex: 1; min-width: 200px; font-size: 11.5px; color: var(--os-dim); }
#dkos .soc-head .note b { color: var(--os-text); font-weight: 600; }
#dkos .soc-stage { position: relative; min-width: 0; min-height: 0; }
#dkos .soc-stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#dkos .soc-side { border-left: 1px solid var(--os-line); padding: 10px; display: flex; flex-direction: column; gap: 8px; min-height: 0; }
#dkos .soc-card { border: 1px solid var(--os-line); border-radius: 10px; padding: 8px 10px; background: rgba(255,255,255,0.025); }
#dkos .soc-card .k { font-family: var(--os-mono); font-size: 9.5px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--os-faint); }
#dkos .soc-card .v { font-family: var(--os-mono); font-size: 19px; font-weight: 700; color: #fff; font-variant-numeric: tabular-nums; line-height: 1.25; }
#dkos .soc-card .v small { font-size: 11px; color: var(--os-dim); font-weight: 500; }
#dkos .soc-svc { display: flex; justify-content: space-between; font-family: var(--os-mono); font-size: 11.5px; margin-top: 3px; }
#dkos .soc-svc b { color: var(--mint); font-weight: 600; }
#dkos .soc-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
#dkos .soc-gauge { display: flex; align-items: center; gap: 10px; }
#dkos .soc-gauge svg { width: 74px; height: 44px; flex: none; }
#dkos .soc-log { grid-column: 1 / -1; border-top: 1px solid var(--os-line); padding: 8px 12px; font-family: var(--os-mono); font-size: 11.3px; line-height: 1.55; color: #9fb0c6; background: rgba(0,0,0,0.35); }
#dkos .soc-log div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; animation: os-log-in 0.3s ease both; }
#dkos .soc-log .t { color: var(--os-faint); }
#dkos .soc-log .bad { color: #ff8a84; }
#dkos .soc-log .ban { color: var(--amber); font-weight: 600; }
#dkos .soc-log .ok { color: var(--mint); }
#dkos .soc-log .info { color: var(--cyan); }
@keyframes os-log-in { from { opacity: 0; transform: translateX(-6px); } to { opacity: 1; transform: none; } }

/* spotlight */
#dkos .os-spot { position: absolute; inset: 0; z-index: 70; display: flex; justify-content: center; align-items: flex-start; padding-top: 16vh; background: rgba(2,4,8,0.35); backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px); animation: os-fade 0.18s ease both; }
#dkos .os-spot-box { width: min(640px, 92vw); background: var(--os-glass-hi); backdrop-filter: blur(30px) saturate(160%); -webkit-backdrop-filter: blur(30px) saturate(160%); border: 1px solid rgba(255,255,255,0.12); border-radius: 16px; box-shadow: 0 40px 100px rgba(0,0,0,0.7), 0 0 60px -20px rgba(46,242,160,0.35); overflow: hidden; animation: os-win-in 0.25s cubic-bezier(.2,.9,.25,1.05) both; }
#dkos .os-spot-in { display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-bottom: 1px solid var(--os-line); }
#dkos .os-spot-in svg { width: 20px; height: 20px; color: var(--mint); flex: none; }
#dkos .os-spot-in input { flex: 1; min-width: 0; font: inherit; font-size: 19px; color: #fff; background: none; border: none; outline: none; user-select: text; }
#dkos .os-spot-in kbd { font-family: var(--os-mono); font-size: 11px; color: var(--os-dim); border: 1px solid var(--os-line); border-radius: 5px; padding: 1px 6px; }
#dkos .os-spot-list { max-height: 50vh; padding: 6px; }
#dkos .os-spot-h { font-family: var(--os-mono); font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--os-faint); padding: 8px 12px 4px; }
#dkos .os-spot-item { display: flex; align-items: center; gap: 12px; width: 100%; padding: 8px 12px; border-radius: 9px; text-align: left; }
#dkos .os-spot-item .tx { flex: 1; min-width: 0; }
#dkos .os-spot-item b { display: block; font-weight: 600; font-size: 13.5px; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#dkos .os-spot-item small { display: block; font-size: 12px; color: var(--os-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#dkos .os-spot-item.on { background: linear-gradient(90deg, rgba(46,242,160,0.2), rgba(76,201,255,0.1)); }
#dkos .os-spot-item .ret { font-family: var(--os-mono); font-size: 11px; color: var(--os-dim); opacity: 0; }
#dkos .os-spot-item.on .ret { opacity: 1; }
@keyframes os-fade { from { opacity: 0; } to { opacity: 1; } }

/* toasts */
#dkos .os-toasts { position: absolute; top: calc(var(--menu-h) + 12px); right: 12px; z-index: 65; display: flex; flex-direction: column; gap: 8px; width: min(340px, calc(100vw - 24px)); }
#dkos .os-toast { display: flex; gap: 12px; align-items: flex-start; padding: 12px 14px; border-radius: 14px; text-align: left; background: var(--os-glass-hi); backdrop-filter: blur(26px) saturate(160%); -webkit-backdrop-filter: blur(26px) saturate(160%); border: 1px solid rgba(255,255,255,0.1); box-shadow: 0 20px 50px rgba(0,0,0,0.55); animation: os-toast-in 0.45s cubic-bezier(.2,.9,.25,1.1) both; }
#dkos .os-toast.out { animation: os-toast-out 0.3s ease-in both; }
#dkos .os-toast b { display: block; font-size: 13px; color: #fff; }
#dkos .os-toast span { display: block; font-size: 12.3px; color: var(--os-dim); line-height: 1.45; margin-top: 2px; }
#dkos .os-toast small { font-family: var(--os-mono); font-size: 10px; color: var(--os-faint); margin-left: auto; white-space: nowrap; }
@keyframes os-toast-in { from { opacity: 0; transform: translateX(30px) scale(0.96); } to { opacity: 1; transform: none; } }
@keyframes os-toast-out { to { opacity: 0; transform: translateX(30px); } }

/* boot + login */
#dkos .os-boot { position: absolute; inset: 0; z-index: 100; background: #020305; font-family: var(--os-mono); color: #8a9ab0; font-size: 12.5px; line-height: 1.55; overflow: hidden; }
#dkos .os-boot::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(to bottom, rgba(0,0,0,0.35) 0 1px, transparent 1px 3px), radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.75) 100%); }
#dkos .os-boot.fade { transition: opacity 0.6s ease, filter 0.6s ease; opacity: 0; filter: blur(8px) brightness(1.8); pointer-events: none; }
#dkos .bt-log { position: absolute; inset: 0; padding: 6vh 6vw; display: flex; flex-direction: column; justify-content: flex-end; }
#dkos .bt-log div { white-space: pre; overflow: hidden; text-overflow: ellipsis; }
#dkos .bt-log .ok { color: var(--mint); }
#dkos .bt-log .hi { color: #e8eef6; }
#dkos .bt-log .dim { color: #4b586a; }
#dkos .bt-logo { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 22px; opacity: 0; transition: opacity 0.5s ease; }
#dkos .bt-logo.on { opacity: 1; }
#dkos .bt-logo .os-art { font-size: clamp(14px, 2.4vw, 26px); filter: drop-shadow(0 0 30px rgba(46,242,160,0.45)); }
#dkos .bt-logo .name { font-size: 12px; letter-spacing: 0.5em; color: #c3cede; text-transform: uppercase; padding-left: 0.5em; }
#dkos .bt-bar { width: min(260px, 60vw); height: 3px; border-radius: 3px; background: rgba(255,255,255,0.08); overflow: hidden; }
#dkos .bt-bar i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, var(--mint), var(--cyan)); box-shadow: 0 0 12px var(--mint); transition: width 0.9s cubic-bezier(.4,0,.2,1); }
#dkos .bt-skip { position: absolute; right: 22px; bottom: 18px; z-index: 3; font-size: 11px; color: #4b586a; border: 1px solid #1f2733; border-radius: 6px; padding: 4px 10px; }
#dkos .bt-skip:hover { color: var(--mint); border-color: rgba(46,242,160,0.4); }
#dkos .os-login { position: absolute; inset: 0; z-index: 90; display: flex; align-items: center; justify-content: center; background: rgba(2,4,8,0.35); backdrop-filter: blur(24px) saturate(140%); -webkit-backdrop-filter: blur(24px) saturate(140%); transition: opacity 0.7s ease, backdrop-filter 0.7s ease; }
#dkos .os-login.out { opacity: 0; pointer-events: none; }
#dkos .lg-card { display: flex; flex-direction: column; align-items: center; gap: 14px; animation: os-win-in 0.6s cubic-bezier(.2,.9,.25,1.05) both; }
#dkos .lg-ava { width: 92px; height: 92px; border-radius: 50%; display: grid; place-items: center; font-family: var(--os-mono); font-weight: 800; font-size: 30px; color: #03140c; background: conic-gradient(from 210deg, var(--mint), var(--cyan), var(--violet), var(--pink), var(--mint)); box-shadow: 0 0 0 4px rgba(255,255,255,0.08), 0 0 60px rgba(46,242,160,0.35); }
#dkos .lg-name { font-size: 20px; font-weight: 600; color: #fff; }
#dkos .lg-sub { font-family: var(--os-mono); font-size: 11.5px; color: var(--os-dim); margin-top: -8px; }
#dkos .lg-field { display: flex; align-items: center; gap: 8px; width: 240px; padding: 8px 12px; border-radius: 999px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.14); font-family: var(--os-mono); font-size: 13px; }
#dkos .lg-field .u { color: var(--os-dim); }
#dkos .lg-field .pw { flex: 1; letter-spacing: 0.25em; color: #fff; min-height: 1.2em; }
#dkos .lg-field .go { width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; background: linear-gradient(135deg, var(--mint), var(--cyan)); color: #03140c; font-weight: 800; font-size: 12px; }
#dkos .lg-msg { font-family: var(--os-mono); font-size: 11.5px; color: var(--mint); min-height: 1.4em; }

/* matrix easter egg */
#dkos .os-matrix { position: absolute; inset: 0; z-index: 80; pointer-events: none; opacity: 0; transition: opacity 0.6s ease; }
#dkos .os-matrix.on { opacity: 0.9; }

/* skip link */
#dkos .os-skip { position: absolute; left: 12px; top: -60px; z-index: 200; padding: 8px 14px; border-radius: 8px; background: var(--mint); color: #03140c !important; font-family: var(--os-mono); font-size: 12.5px; font-weight: 700; transition: top 0.15s ease; }
#dkos .os-skip:focus { top: 8px; }

/* start-here widget (desktop) and identity card (phone) */
#dkos .os-widget { position: absolute; right: 16px; bottom: 96px; z-index: 6; width: 276px; padding: 12px; border-radius: 16px; background: rgba(12,17,26,0.55); backdrop-filter: blur(18px) saturate(150%); -webkit-backdrop-filter: blur(18px) saturate(150%); border: 1px solid rgba(255,255,255,0.09); box-shadow: 0 24px 60px -20px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.06); opacity: 0; transform: translateY(10px); transition: opacity 0.6s ease 0.5s, transform 0.6s cubic-bezier(.2,.8,.2,1) 0.5s; }
#dkos.is-live .os-widget { opacity: 1; transform: none; }
#dkos .wg-id { display: none; }
#dkos .wg-h { font-family: var(--os-mono); font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--os-faint); padding: 0 4px 6px; }
#dkos .wg-list { display: flex; flex-direction: column; gap: 3px; }
#dkos .wg-btn { display: flex; align-items: center; gap: 11px; padding: 7px 8px; border-radius: 10px; text-align: left; transition: background-color 0.15s ease; min-width: 0; }
#dkos .wg-btn:hover { background: rgba(255,255,255,0.07); }
#dkos .wg-btn > span { min-width: 0; }
#dkos .wg-btn b { display: block; font-size: 13px; color: #fff; font-weight: 600; }
#dkos .wg-btn small { display: block; font-size: 11.5px; color: var(--os-dim); }
#dkos .wg-keys { margin-top: 8px; padding: 9px 4px 0; border-top: 1px solid var(--os-line); font-family: var(--os-mono); font-size: 10.5px; color: var(--os-faint); display: flex; flex-wrap: wrap; gap: 5px 6px; align-items: center; }
#dkos kbd { font-family: var(--os-mono); font-size: 10.5px; color: var(--os-text); border: 1px solid var(--os-line); border-bottom-width: 2px; border-radius: 5px; padding: 0 5px; background: rgba(255,255,255,0.04); }
#dkos .wg-ava { width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; flex: none; font-family: var(--os-mono); font-weight: 800; font-size: 15px; color: #03140c; background: conic-gradient(from 210deg, var(--mint), var(--cyan), var(--violet), var(--pink), var(--mint)); box-shadow: 0 0 0 3px rgba(255,255,255,0.08), 0 0 26px rgba(46,242,160,0.3); }
#dkos .wg-who { min-width: 0; }
#dkos .wg-who b { display: block; font-size: 17px; color: #fff; font-weight: 650; line-height: 1.25; }
#dkos .wg-who span { display: block; font-size: 12px; color: var(--os-dim); line-height: 1.4; }
@media (max-height: 660px) { #dkos:not(.is-phone) .os-widget { display: none; } }

/* window snapping, open-from-icon, overview */
#dkos .os-snap { position: absolute; z-index: 1; border-radius: 14px; background: rgba(46,242,160,0.07); border: 1px solid rgba(46,242,160,0.45); box-shadow: inset 0 0 50px rgba(46,242,160,0.12); opacity: 0; transform: scale(0.97); pointer-events: none; transition: opacity 0.15s ease, transform 0.15s ease, left 0.15s ease, top 0.15s ease, width 0.15s ease, height 0.15s ease; }
#dkos .os-snap.on { opacity: 1; transform: none; }
#dkos .os-win.from-origin { animation: os-win-zoom 0.44s cubic-bezier(.2,.9,.25,1) both; }
#dkos .os-win.from-origin.is-closing { animation: os-win-out 0.22s ease-in both; }
#dkos .os-win.from-origin.is-min { animation: os-win-min 0.38s cubic-bezier(.5,0,.75,0) both; }
@keyframes os-win-zoom { from { opacity: 0; transform: translate(var(--ox, 0), var(--oy, 0)) scale(0.06); } 55% { opacity: 1; } to { opacity: 1; transform: none; } }
#dkos .os-win:focus { outline: none; }
#dkos .os-win:focus-visible { outline: 2px solid var(--mint); outline-offset: 2px; }
#dkos.ov-anim .os-win { transition: translate 0.4s cubic-bezier(.2,.9,.2,1), scale 0.4s cubic-bezier(.2,.9,.2,1), box-shadow 0.25s ease, border-color 0.25s ease; }
#dkos.is-overview .os-win { cursor: pointer; }
#dkos.is-overview .os-win > * { pointer-events: none; }
#dkos.is-overview .os-win:hover { border-color: rgba(46,242,160,0.75); box-shadow: 0 0 0 3px rgba(46,242,160,0.35), 0 40px 90px -25px rgba(0,0,0,0.85); }
#dkos .os-wall, #dkos .os-desk { transition: filter 0.4s ease, opacity 0.4s ease; }
#dkos.is-overview .os-wall { filter: brightness(0.42) saturate(0.8); }
#dkos.is-overview .os-desk, #dkos.is-overview .os-widget { opacity: 0.12; pointer-events: none; transition-delay: 0s; }
#dkos .os-btn:disabled { opacity: 0.45; cursor: default; }
#dkos .os-btn:disabled:hover { background: rgba(255,255,255,0.04); border-color: var(--os-line); }

/* lite mode: no blur, no grain, calmer shadows */
html[data-fx="lite"] #dkos .os-win, html[data-fx="lite"] #dkos .os-menubar, html[data-fx="lite"] #dkos .os-dock, html[data-fx="lite"] #dkos .os-menu, html[data-fx="lite"] #dkos .os-toast, html[data-fx="lite"] #dkos .os-spot, html[data-fx="lite"] #dkos .os-spot-box, html[data-fx="lite"] #dkos .os-widget, html[data-fx="lite"] #dkos .os-login, html[data-fx="lite"] #dkos .lab-result { backdrop-filter: none; -webkit-backdrop-filter: none; }
html[data-fx="lite"] #dkos .os-win { background: rgba(12,17,25,0.97); box-shadow: 0 20px 50px -20px rgba(0,0,0,0.8); animation-name: os-win-in-lite; }
html[data-fx="lite"] #dkos .os-menubar { background: rgba(6,9,14,0.97); }
html[data-fx="lite"] #dkos .os-dock { background: rgba(14,19,28,0.96); }
html[data-fx="lite"] #dkos .os-menu, html[data-fx="lite"] #dkos .os-toast, html[data-fx="lite"] #dkos .os-spot-box { background: rgba(18,24,35,0.98); }
html[data-fx="lite"] #dkos .os-widget { background: rgba(12,17,26,0.95); }
html[data-fx="lite"] #dkos .os-login { background: rgba(2,4,8,0.94); }
html[data-fx="lite"] #dkos .os-noise { display: none; }
@keyframes os-win-in-lite { from { opacity: 0; transform: scale(0.96) translateY(8px); } to { opacity: 1; transform: none; } }

/* quick CV window */
#dkos .app-cv { flex: 1; min-height: 0; padding: 0 18px 22px; background: #0b1017; }
#dkos .cvw-tool { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 10px 2px; margin-bottom: 14px; background: #0b1017; border-bottom: 1px solid var(--os-line); font-family: var(--os-mono); font-size: 11.5px; color: var(--os-dim); }
#dkos .cvw-tool span { flex: 1; min-width: 170px; }

/* hardening lab */
#dkos .app-lab { flex: 1; min-height: 0; display: grid; grid-template-columns: 292px minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) 150px; background: rgba(3,6,10,0.72); }
#dkos .lab-head { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 8px 12px; border-bottom: 1px solid var(--os-line); }
#dkos .lab-head .note { flex: 1; min-width: 220px; font-size: 11.8px; color: var(--os-dim); }
#dkos .lab-head .note b { color: var(--os-text); font-weight: 600; }
#dkos .lab-cfg { grid-row: 2 / 4; border-right: 1px solid var(--os-line); padding: 10px; display: flex; flex-direction: column; gap: 8px; min-height: 0; }
#dkos .lab-g { display: flex; flex-direction: column; gap: 3px; }
#dkos .lab-gh { font-family: var(--os-mono); font-size: 9.5px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--os-faint); padding: 0 4px; }
#dkos .lab-t { display: flex; align-items: center; gap: 10px; padding: 5px 9px; border-radius: 10px; border: 1px solid var(--os-line); background: rgba(255,255,255,0.025); text-align: left; transition: border-color 0.15s ease, background-color 0.15s ease; }
#dkos .lab-t:hover:not(:disabled) { border-color: rgba(46,242,160,0.38); }
#dkos .lab-t:disabled { opacity: 0.6; cursor: default; }
#dkos .lab-t .sw { position: relative; width: 30px; height: 17px; border-radius: 999px; background: rgba(255,255,255,0.12); flex: none; transition: background-color 0.2s ease; }
#dkos .lab-t .sw i { position: absolute; top: 2px; left: 2px; width: 13px; height: 13px; border-radius: 50%; background: #c3cede; transition: transform 0.2s cubic-bezier(.3,.7,.3,1), background-color 0.2s ease; }
#dkos .lab-t.on .sw { background: rgba(46,242,160,0.35); }
#dkos .lab-t.on .sw i { transform: translateX(13px); background: var(--mint); box-shadow: 0 0 8px var(--mint); }
#dkos .lab-t .tx { min-width: 0; }
#dkos .lab-t .tx b { display: block; font-size: 12.5px; color: #fff; font-weight: 600; }
#dkos .lab-t .tx small { display: block; font-size: 11px; color: var(--os-dim); line-height: 1.35; }
#dkos .lab-t.on .tx small { color: #9be8c4; }
#dkos .lab-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: auto; padding-top: 2px; }
#dkos .lab-actions .os-btn { text-align: center; white-space: normal; line-height: 1.3; }
#dkos .lab-actions [data-lab="run"] { grid-column: 1 / -1; padding: 8px 11px; font-size: 12.5px; }
#dkos .lab-stage { position: relative; min-width: 0; min-height: 0; }
#dkos .lab-stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#dkos .lab-round { position: absolute; left: 12px; top: 10px; font-family: var(--os-mono); font-size: 11px; color: var(--cyan); letter-spacing: 0.06em; }
#dkos .lab-ctrl { position: absolute; right: 10px; top: 8px; display: none; gap: 6px; }
#dkos .lab-ctrl.on { display: flex; }
#dkos .lab-result { position: absolute; inset: 0; display: grid; place-items: center; padding: 16px; overflow: auto; background: rgba(3,6,10,0.74); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); animation: os-fade 0.3s ease both; }
#dkos .lab-result[hidden] { display: none; }
#dkos .lab-card { width: min(540px, 100%); padding: 18px 20px; border-radius: 16px; background: var(--os-glass-hi); border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 30px 80px rgba(0,0,0,0.6); animation: os-win-in 0.35s cubic-bezier(.2,.9,.25,1.05) both; }
#dkos .lab-big { font-family: var(--os-mono); display: flex; align-items: baseline; gap: 8px; }
#dkos .lab-big b { font-size: 46px; line-height: 1; color: #fff; font-variant-numeric: tabular-nums; }
#dkos .lab-big span { color: var(--os-dim); font-size: 14px; }
#dkos .lab-grade { font-family: var(--os-mono); font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; margin: 6px 0 12px; color: var(--amber); }
#dkos .lab-grade.top { color: var(--mint); }
#dkos .lab-grade.good { color: var(--cyan); }
#dkos .lab-card ul { list-style: none; margin: 0 0 14px; padding: 0; display: flex; flex-direction: column; gap: 7px; }
#dkos .lab-card li { position: relative; padding-left: 22px; font-size: 12.8px; line-height: 1.5; color: #c9d4e3; }
#dkos .lab-card li::before { position: absolute; left: 0; top: 0; font-family: var(--os-mono); font-weight: 700; }
#dkos .lab-card li.g::before { content: "✓"; color: var(--mint); }
#dkos .lab-card li.b::before { content: "✗"; color: var(--red); }
#dkos .lab-card-act { display: flex; flex-wrap: wrap; gap: 8px; }
#dkos .lab-fine { margin: 12px 0 0; font-family: var(--os-mono); font-size: 11px; color: var(--os-faint); }
#dkos .lab-bottom { display: grid; grid-template-columns: auto minmax(0, 1fr); border-top: 1px solid var(--os-line); min-height: 0; }
#dkos .lab-board { padding: 10px 12px; border-right: 1px solid var(--os-line); display: flex; flex-direction: column; gap: 6px; }
#dkos .lab-score { font-family: var(--os-mono); display: flex; align-items: baseline; gap: 6px; }
#dkos .lab-score b { font-size: 24px; color: #fff; font-variant-numeric: tabular-nums; }
#dkos .lab-score span { color: var(--os-dim); font-size: 12px; }
#dkos .lab-board table { border-collapse: collapse; font-family: var(--os-mono); font-size: 11px; }
#dkos .lab-board th { color: var(--os-faint); font-weight: 500; padding: 2px 5px; }
#dkos .lab-board td { padding: 2px 5px; min-width: 26px; text-align: center; color: var(--os-faint); border-radius: 4px; }
#dkos .lab-board td:first-child { text-align: left; color: var(--os-dim); white-space: nowrap; }
#dkos .lab-board td.pass { color: var(--mint); background: rgba(46,242,160,0.09); }
#dkos .lab-board td.fail { color: var(--red); background: rgba(255,95,87,0.11); }
#dkos .lab-log { padding: 8px 12px; min-height: 0; font-family: var(--os-mono); font-size: 11.2px; line-height: 1.55; color: #9fb0c6; background: rgba(0,0,0,0.3); }
#dkos .lab-log div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; animation: os-log-in 0.3s ease both; }
#dkos .lab-log .t { color: var(--os-faint); }
#dkos .lab-log .bad { color: #ff8a84; }
#dkos .lab-log .ban { color: var(--amber); font-weight: 600; }
#dkos .lab-log .ok { color: var(--mint); }
#dkos .lab-log .info { color: var(--cyan); }
#dkos .lab-log .warn { color: var(--amber); }

/* how it's built */
#dkos .app-arch { flex: 1; min-height: 0; display: grid; grid-template-columns: 292px minmax(0, 1fr); background: rgba(5,8,13,0.6); }
#dkos .ar-flow { padding: 14px 12px; border-right: 1px solid var(--os-line); display: flex; flex-direction: column; min-height: 0; }
#dkos .ar-node { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 11px; border: 1px solid var(--os-line); background: rgba(255,255,255,0.025); text-align: left; flex: none; transition: border-color 0.3s ease, background-color 0.3s ease, box-shadow 0.3s ease, transform 0.3s ease; }
#dkos .ar-node:hover { border-color: rgba(76,201,255,0.4); }
#dkos .ar-node.past { border-color: rgba(46,242,160,0.25); }
#dkos .ar-node.on { border-color: rgba(46,242,160,0.75); background: rgba(46,242,160,0.08); box-shadow: 0 0 24px -6px rgba(46,242,160,0.5); transform: translateX(4px); }
#dkos .ar-badge { font-family: var(--os-mono); font-size: 10px; font-weight: 800; letter-spacing: 0.04em; width: 38px; height: 26px; border-radius: 7px; display: inline-grid; place-items: center; flex: none; color: #03140c; background: linear-gradient(135deg, var(--cyan), var(--mint)); }
#dkos .ar-node:not(.on):not(.past) .ar-badge { background: rgba(255,255,255,0.08); color: var(--os-dim); }
#dkos .ar-tx { min-width: 0; }
#dkos .ar-tx b { display: block; font-size: 12.8px; color: #fff; font-weight: 600; }
#dkos .ar-tx small { display: block; font-family: var(--os-mono); font-size: 10.5px; color: var(--os-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#dkos .ar-link { position: relative; flex: none; width: 2px; height: 14px; margin-left: 29px; overflow: hidden; background: rgba(255,255,255,0.08); }
#dkos .ar-link.lit { background: rgba(46,242,160,0.35); }
#dkos .ar-link i { position: absolute; left: 0; top: -6px; width: 2px; height: 6px; background: var(--mint); box-shadow: 0 0 6px var(--mint); animation: ar-flow 1.1s linear infinite; }
@keyframes ar-flow { to { top: 14px; } }
#dkos .ar-detail { padding: 22px 26px; min-height: 0; }
#dkos .ar-step { font-family: var(--os-mono); font-size: 10.5px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--os-faint); }
#dkos .ar-detail h3 { display: flex; align-items: center; gap: 10px; font-family: var(--os-mono); font-size: 18px; color: #fff; margin: 8px 0 14px; }
#dkos .ar-detail p { font-size: 14px; line-height: 1.65; color: #c9d4e3; margin: 0 0 10px; max-width: 60ch; }
#dkos .ar-detail code { font-family: var(--os-mono); font-size: 0.86em; color: var(--amber); background: rgba(255,181,71,0.08); border: 1px solid rgba(255,181,71,0.18); border-radius: 5px; padding: 1px 5px; }
#dkos .ar-stats { display: grid; grid-template-columns: max-content 1fr; gap: 7px 16px; align-items: center; margin: 12px 0 16px; font-family: var(--os-mono); font-size: 12px; }
#dkos .ar-stats dt { color: var(--mint); }
#dkos .ar-stats dd { margin: 0; color: #c9d4e3; }
#dkos .ar-nav { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
html[data-fx="lite"] #dkos .ar-link i { display: none; }

/* shortcuts */
#dkos .app-keys { padding: 16px 20px; }
#dkos .app-keys table { width: 100%; border-collapse: collapse; font-size: 13px; }
#dkos .app-keys td { padding: 7px 6px; border-bottom: 1px solid var(--os-line); color: #c9d4e3; }
#dkos .app-keys td:first-child { width: 1%; white-space: nowrap; padding-right: 16px; }
#dkos .app-keys kbd { font-size: 11.5px; padding: 1px 7px; }
#dkos .app-keys p { margin: 14px 0 0; font-size: 12.5px; line-height: 1.55; color: var(--os-dim); }

/* install row in the widget, paged dock icon */
#dkos .wg-install { display: flex; align-items: center; gap: 8px; width: 100%; margin-top: 6px; padding: 7px 9px; border-radius: 10px; border: 1px dashed rgba(46,242,160,0.35); color: var(--mint); font-family: var(--os-mono); font-size: 11.5px; text-align: left; transition: background-color 0.15s ease, border-color 0.15s ease; }
#dkos .wg-install svg { width: 15px; height: 15px; flex: none; }
#dkos .wg-install:hover, #dkos .wg-install.ready { background: rgba(46,242,160,0.08); border-style: solid; }
#dkos .wg-install[hidden] { display: none; }
#dkos .os-dock-item.paged .os-tile { animation: oc-dock-page 0.5s ease-in-out 6; }
@keyframes oc-dock-page { 0%, 100% { rotate: 0deg; } 25% { rotate: -12deg; } 75% { rotate: 12deg; } }

/* on-call game */
#dkos .app-oncall { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 262px; grid-template-rows: auto minmax(0, 1fr); background: rgba(3,5,8,0.9); }
#dkos .oc-head { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 8px 12px; border-bottom: 1px solid var(--os-line); }
#dkos .oc-head .note { flex: 1; min-width: 240px; font-size: 11.8px; color: var(--os-dim); }
#dkos .oc-head .note b { color: var(--os-text); font-weight: 600; }
#dkos .oc-main { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; font-family: var(--os-mono); font-size: 12.6px; line-height: 1.55; color: #c3cede; }
#dkos .oc-out { flex: 1; min-height: 0; padding: 12px 14px 4px; }
#dkos .oc-out > div { white-space: pre-wrap; word-break: break-word; min-height: 1.55em; }
#dkos .oc-in { display: flex; align-items: center; gap: 8px; padding: 4px 14px 8px; }
#dkos .oc-in input { flex: 1; min-width: 0; font: inherit; color: #eef4fb; background: transparent; border: none; outline: none; caret-color: var(--mint); }
#dkos .oc-in input:disabled { opacity: 0.5; }
#dkos .oc-p, #dkos .oc-prompt { color: #ff8a84; white-space: nowrap; }
#dkos .oc-bar { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 12px; border-top: 1px solid var(--os-line); background: rgba(0,0,0,0.25); }
#dkos .oc-g { color: var(--mint); } #dkos .oc-r { color: #ff8a84; } #dkos .oc-a { color: var(--amber); } #dkos .oc-c { color: var(--cyan); }
#dkos .oc-d { color: #5d6b7e; } #dkos .oc-t { color: #9fb0c6; } #dkos .oc-b { color: #eef4fb; font-weight: 700; }
#dkos .oc-alert { display: inline-block; padding: 2px 8px; border-radius: 6px; font-weight: 700; color: #fff; background: rgba(255,95,87,0.18); border: 1px solid rgba(255,95,87,0.5); animation: oc-blink 1s steps(1) 3; }
#dkos .oc-alert.p2 { color: #ffe2b0; background: rgba(255,181,71,0.15); border-color: rgba(255,181,71,0.5); }
#dkos .oc-resolved { display: inline-block; padding: 3px 9px; border-radius: 6px; color: #b9ffe0; background: rgba(46,242,160,0.11); border: 1px solid rgba(46,242,160,0.45); }
#dkos .oc-hint { color: #bfe8ff; }
#dkos .oc-hint b { color: #fff; font-weight: 600; }
#dkos .oc-typed { color: #eef4fb; }
#dkos .oc-pager { position: absolute; top: 10px; left: 50%; z-index: 3; display: flex; align-items: center; gap: 10px; width: min(580px, calc(100% - 24px)); padding: 10px 12px; border-radius: 12px; background: rgba(40,8,12,0.95); border: 1px solid rgba(255,95,87,0.6); box-shadow: 0 20px 50px rgba(0,0,0,0.6), 0 0 30px rgba(255,95,87,0.35); color: #ffd7d4; font-size: 12px; translate: -50% 0; animation: oc-page-in 0.4s cubic-bezier(.2,.9,.25,1.1) both, oc-page-pulse 1.1s ease-in-out 0.4s infinite; }
#dkos .oc-pager.sev-p2 { background: rgba(38,26,6,0.95); border-color: rgba(255,181,71,0.6); color: #ffe7c2; box-shadow: 0 20px 50px rgba(0,0,0,0.6), 0 0 30px rgba(255,181,71,0.3); }
#dkos .oc-pager b { padding: 2px 7px; border-radius: 5px; background: var(--red); color: #fff; font-size: 11px; letter-spacing: 0.06em; white-space: nowrap; }
#dkos .oc-pager.sev-p2 b { background: var(--amber); color: #2a1a00; }
#dkos .oc-pager span { flex: 1; min-width: 0; }
#dkos .oc-pager.acked { animation: none; opacity: 0.9; }
#dkos .oc-pager[hidden] { display: none; }
@keyframes oc-page-in { from { opacity: 0; transform: translateY(-20px) scale(0.96); } to { opacity: 1; transform: none; } }
@keyframes oc-page-pulse { 50% { box-shadow: 0 20px 50px rgba(0,0,0,0.6), 0 0 0 4px rgba(255,95,87,0.25), 0 0 46px rgba(255,95,87,0.55); } }
@keyframes oc-blink { 50% { opacity: 0.35; } }
#dkos .app-oncall.flash .oc-main::after { content: ""; position: absolute; inset: 0; pointer-events: none; border: 2px solid rgba(46,242,160,0.8); box-shadow: inset 0 0 60px rgba(46,242,160,0.25); animation: oc-flash 1.1s ease-out forwards; }
@keyframes oc-flash { from { opacity: 1; } to { opacity: 0; } }
#dkos .oc-side { border-left: 1px solid var(--os-line); padding: 10px; display: flex; flex-direction: column; gap: 8px; min-height: 0; }
#dkos .oc-card { border: 1px solid var(--os-line); border-radius: 10px; padding: 8px 10px; background: rgba(255,255,255,0.025); }
#dkos .oc-card .k { font-family: var(--os-mono); font-size: 9.5px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--os-faint); margin-bottom: 5px; }
#dkos .oc-svc { display: flex; align-items: center; gap: 8px; padding: 3px 0; font-family: var(--os-mono); font-size: 11.5px; }
#dkos .oc-svc i { width: 8px; height: 8px; border-radius: 50%; flex: none; background: var(--mint); box-shadow: 0 0 8px var(--mint); }
#dkos .oc-svc span { flex: 1; min-width: 0; color: #dbe4f0; }
#dkos .oc-svc small { margin-left: 6px; color: var(--os-faint); }
#dkos .oc-svc b { font-weight: 600; color: var(--mint); }
#dkos .oc-svc.failed i, #dkos .oc-svc.inactive i { background: var(--red); box-shadow: 0 0 10px var(--red); animation: os-pulse 0.9s ease-in-out infinite; }
#dkos .oc-svc.failed b, #dkos .oc-svc.inactive b { color: #ff8a84; }
#dkos .oc-disk { display: grid; grid-template-columns: auto auto; justify-content: space-between; gap: 4px 8px; margin-top: 6px; font-family: var(--os-mono); font-size: 11.5px; color: #dbe4f0; }
#dkos .oc-disk b { font-weight: 600; }
#dkos .oc-disk i { grid-column: 1 / -1; height: 6px; border-radius: 4px; overflow: hidden; background: rgba(255,255,255,0.07); }
#dkos .oc-disk em { display: block; height: 100%; width: 60%; background: linear-gradient(90deg, var(--mint), var(--cyan)); transition: width 0.6s ease; }
#dkos .oc-disk em.a { background: var(--amber); }
#dkos .oc-disk em.r { background: linear-gradient(90deg, var(--amber), var(--red)); }
#dkos .oc-inc-t { font-size: 12.3px; line-height: 1.4; color: #eef4fb; }
#dkos .oc-inc-m { display: flex; justify-content: space-between; margin-top: 6px; font-family: var(--os-mono); font-size: 12px; color: var(--os-dim); }
#dkos .oc-inc-m .sev.p1 { padding: 0 6px; border-radius: 4px; color: #fff; background: var(--red); font-weight: 700; }
#dkos .oc-inc-m .sev.p2 { padding: 0 6px; border-radius: 4px; color: #2a1a00; background: var(--amber); font-weight: 700; }
#dkos .oc-dl { display: grid; grid-template-columns: 1fr auto; gap: 3px 10px; margin: 0; font-family: var(--os-mono); font-size: 11.5px; }
#dkos .oc-dl dt { color: var(--os-dim); }
#dkos .oc-dl dd { margin: 0; color: #eef4fb; text-align: right; }
#dkos .oc-tips button { display: block; width: 100%; padding: 3px 4px; border-radius: 6px; text-align: left; font-family: var(--os-mono); font-size: 11.5px; color: var(--cyan); }
#dkos .oc-tips button:hover { background: rgba(76,201,255,0.1); }
#dkos .oc-report { position: absolute; inset: 0; z-index: 4; display: grid; place-items: center; padding: 16px; overflow: auto; background: rgba(3,6,10,0.82); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); animation: os-fade 0.3s ease both; }
#dkos .oc-report[hidden] { display: none; }
#dkos .oc-card2 { width: min(580px, 100%); padding: 18px 20px; border-radius: 16px; background: var(--os-glass-hi); border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 30px 80px rgba(0,0,0,0.6); font-family: var(--os-sans); animation: os-win-in 0.35s cubic-bezier(.2,.9,.25,1.05) both; }
#dkos .oc-big { display: flex; align-items: baseline; gap: 10px; font-family: var(--os-mono); }
#dkos .oc-big b { font-size: 44px; line-height: 1; color: #fff; }
#dkos .oc-big span { font-size: 13px; color: var(--os-dim); }
#dkos .oc-grade { margin: 6px 0 12px; font-family: var(--os-mono); font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--mint); }
#dkos .oc-dl.wide { margin-bottom: 12px; }
#dkos .oc-card2 ul { display: flex; flex-direction: column; gap: 6px; margin: 0 0 14px; padding-left: 18px; }
#dkos .oc-card2 li { font-size: 12.8px; line-height: 1.5; color: #c9d4e3; }
#dkos .oc-act { display: flex; flex-wrap: wrap; gap: 8px; }
#dkos .oc-fine { margin: 12px 0 0; font-family: var(--os-mono); font-size: 11px; color: var(--os-faint); }
html[data-fx="lite"] #dkos .oc-report { backdrop-filter: none; -webkit-backdrop-filter: none; }
html[data-fx="lite"] #dkos .oc-pager { animation: oc-page-in 0.3s ease both; }

/* ---------- look and feel ---------- */
#dkos .os-wall { touch-action: none; }
#dkos .os-win::before { content: ""; position: absolute; inset: 0; z-index: 7; pointer-events: none; border-radius: inherit; padding: 1px; background: radial-gradient(320px circle at var(--wx, -600px) var(--wy, -600px), rgba(150,255,222,0.65), rgba(76,201,255,0.25) 32%, transparent 62%); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); mask-composite: exclude; opacity: 0; transition: opacity 0.35s ease; }
#dkos .os-win::after { content: ""; position: absolute; inset: 0; z-index: 7; pointer-events: none; border-radius: inherit; background: radial-gradient(640px circle at var(--wx, -600px) var(--wy, -600px), rgba(255,255,255,0.045), transparent 45%); opacity: 0; transition: opacity 0.35s ease; }
#dkos .os-win:hover::before, #dkos .os-win:hover::after { opacity: 1; }
#dkos.is-overview .os-win::before, #dkos.is-overview .os-win::after { display: none; }
#dkos .os-win.is-active .os-win-bar { background: linear-gradient(180deg, rgba(255,255,255,0.065), rgba(255,255,255,0.012)); box-shadow: inset 0 -1px 0 rgba(46,242,160,0.2); }
#dkos .os-icon .os-tile { transition: transform 0.28s cubic-bezier(.2,.8,.2,1.4), box-shadow 0.28s ease; }
#dkos .os-icon:hover .os-tile { transform: translateY(-4px) scale(1.06); box-shadow: inset 0 1px 0 rgba(255,255,255,0.3), inset 0 -2px 6px rgba(0,0,0,0.25), 0 16px 28px -12px var(--g2), 0 0 26px -6px var(--g1); }
#dkos .os-icon:active .os-tile { transform: scale(0.94); transition-duration: 0.08s; }
#dkos .os-icon.is-sel .os-tile { box-shadow: inset 0 1px 0 rgba(255,255,255,0.3), 0 0 0 2px rgba(46,242,160,0.55), 0 0 24px -4px var(--g1); }
#dkos .os-dock-item:hover .os-tile { box-shadow: inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -2px 6px rgba(0,0,0,0.25), 0 10px 26px -8px var(--g2), 0 0 28px -6px var(--g1); }
#dkos .os-btn { transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.12s ease, box-shadow 0.2s ease, filter 0.2s ease; }
#dkos .os-btn:hover { box-shadow: 0 0 20px -8px rgba(46,242,160,0.7); }
#dkos .os-btn:active { transform: translateY(1px) scale(0.98); }
#dkos .os-btn.primary:hover { filter: brightness(1.08); box-shadow: 0 8px 24px -8px rgba(46,242,160,0.8); }
#dkos .os-menu { animation: os-menu-in 0.16s cubic-bezier(.2,.9,.3,1.2) both; transform-origin: top left; }
@keyframes os-menu-in { from { opacity: 0; transform: translateY(-4px) scale(0.97); } }
#dkos .os-menu button span { display: inline-flex; align-items: center; gap: 9px; }
#dkos .ctx-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; border: 1.5px solid var(--os-dim); }
#dkos .ctx-dot.on { background: var(--mint); border-color: var(--mint); box-shadow: 0 0 8px var(--mint); }
#dkos .os-toast { position: relative; overflow: hidden; }
#dkos .os-toast::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 2px; opacity: 0.75; background: linear-gradient(90deg, var(--mint), var(--cyan)); transform-origin: left; animation: os-toast-bar var(--dur, 6s) linear both; }
@keyframes os-toast-bar { from { transform: scaleX(1); } to { transform: scaleX(0); } }
#dkos .os-lasso { position: absolute; z-index: 8; pointer-events: none; border: 1px solid rgba(46,242,160,0.7); border-radius: 4px; background: rgba(46,242,160,0.08); box-shadow: inset 0 0 20px rgba(46,242,160,0.15); }
html[data-fx="lite"] #dkos .os-win::before, html[data-fx="lite"] #dkos .os-win::after { display: none; }

/* lock screen */
#dkos .os-login { flex-direction: column; gap: 5vh; }
#dkos .lg-top { text-align: center; animation: os-win-in 0.7s cubic-bezier(.2,.9,.25,1.05) both; }
#dkos .lg-clock { font-family: var(--os-mono); font-weight: 700; font-size: clamp(64px, 11vw, 132px); line-height: 1; letter-spacing: -0.05em; font-variant-numeric: tabular-nums; background: linear-gradient(180deg, #ffffff 20%, #a6e4ff 75%, rgba(76,201,255,0.55)); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 8px 34px rgba(76,201,255,0.28)); }
#dkos .lg-date { margin-top: 12px; font-size: 15px; letter-spacing: 0.02em; color: rgba(220,232,245,0.78); }
#dkos .lg-ava { position: relative; isolation: isolate; background: #060b12; box-shadow: 0 0 0 1px rgba(255,255,255,0.06), 0 0 60px rgba(46,242,160,0.3); }
#dkos .lg-ava::before { content: ""; position: absolute; inset: -4px; z-index: -1; border-radius: 50%; background: conic-gradient(from 0deg, var(--mint), var(--cyan), var(--violet), var(--pink), var(--mint)); animation: lg-spin 6s linear infinite; }
#dkos .lg-ava::after { content: ""; position: absolute; inset: 0; z-index: -1; border-radius: 50%; background: radial-gradient(circle at 50% 35%, #12233a, #05080d 72%); }
#dkos .lg-ava span { font-family: var(--os-mono); font-weight: 800; font-size: 30px; background: linear-gradient(160deg, var(--mint), var(--cyan) 60%, var(--pink)); -webkit-background-clip: text; background-clip: text; color: transparent; }
@keyframes lg-spin { to { transform: rotate(360deg); } }
@media (max-height: 560px) { #dkos .lg-top { display: none; } }

/* boot: CRT power-on */
#dkos .os-boot { animation: os-crt-open 0.75s cubic-bezier(.7,0,.2,1) both; }
@keyframes os-crt-open { 0%, 42% { clip-path: inset(49.6% 0 49.6% 0); } 100% { clip-path: inset(0 0 0 0); } }
#dkos .os-boot::before { content: ""; position: absolute; left: 0; right: 0; top: calc(50% - 1px); z-index: 6; height: 2px; pointer-events: none; background: #eafff6; box-shadow: 0 0 24px 6px rgba(46,242,160,0.7); animation: os-crt-line 0.85s ease-out both; }
@keyframes os-crt-line { 0% { transform: scaleX(0); opacity: 1; } 42% { transform: scaleX(1); opacity: 1; } 75% { opacity: 0.5; } 100% { transform: scaleX(1); opacity: 0; } }

/* patch panel */
#dkos .app-patch { flex: 1; min-height: 0; display: flex; flex-direction: column; background: radial-gradient(ellipse at 50% 45%, rgba(46,242,160,0.07), transparent 62%), rgba(4,7,11,0.92); }
#dkos .pp-head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 10px 14px; border-bottom: 1px solid var(--os-line); }
#dkos .pp-title { flex: 1; min-width: 190px; }
#dkos .pp-title b { display: block; font-family: var(--os-mono); font-size: 14px; color: #fff; }
#dkos .pp-title span { font-size: 11.8px; color: var(--os-dim); }
#dkos .pp-stats { display: flex; gap: 14px; font-family: var(--os-mono); }
#dkos .pp-stats small { display: block; font-size: 9.5px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--os-faint); }
#dkos .pp-stats b { font-size: 15px; color: #fff; font-variant-numeric: tabular-nums; }
#dkos .pp-sizes { display: flex; border: 1px solid var(--os-line); border-radius: 8px; overflow: hidden; }
#dkos .pp-sizes button { padding: 5px 9px; font-family: var(--os-mono); font-size: 11px; color: var(--os-dim); }
#dkos .pp-sizes button + button { border-left: 1px solid var(--os-line); }
#dkos .pp-sizes button.on { background: rgba(46,242,160,0.14); color: var(--mint); }
#dkos .pp-stage { position: relative; flex: 1; min-height: 0; display: grid; place-items: center; padding: 16px; overflow: hidden; container-type: size; }
#dkos .pp-board { --n: 6; display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 5px; width: min(calc(100cqw - 8px), calc(100cqh - 8px), calc(var(--n) * 84px)); aspect-ratio: 1; }
#dkos .pp-tile { position: relative; border-radius: 10px; border: 1px solid rgba(255,255,255,0.06); background: linear-gradient(145deg, rgba(255,255,255,0.05), rgba(255,255,255,0.012)); transition: transform 0.15s ease, background-color 0.35s ease, border-color 0.35s ease, box-shadow 0.35s ease; }
#dkos .pp-tile:hover { transform: translateY(-1px); border-color: rgba(76,201,255,0.35); }
#dkos .pp-tile:active { transform: scale(0.95); }
#dkos .pp-tile:focus-visible { outline: 2px solid var(--cyan); outline-offset: 2px; }
#dkos .pp-tile svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
#dkos .pp-rot { transform: rotate(calc(var(--r, 0) * 90deg)); transition: transform 0.22s cubic-bezier(.3,.7,.35,1.4); }
#dkos .pp-under line { stroke: rgba(0,0,0,0.55); stroke-width: 22; stroke-linecap: round; }
#dkos .pp-cable line { stroke: #2d3c52; stroke-width: 12; stroke-linecap: round; transition: stroke 0.35s ease; }
#dkos .pp-flow line { stroke: transparent; stroke-width: 3.5; stroke-linecap: round; stroke-dasharray: 5 13; }
#dkos .pp-joint { fill: #2d3c52; transition: fill 0.35s ease; }
#dkos .pp-router { fill: #0c2620; stroke: #2ef2a0; stroke-width: 3.5; }
#dkos .pp-core { fill: #2ef2a0; transform-origin: 50px 50px; animation: pp-core 1.6s ease-in-out infinite; }
#dkos .pp-server { fill: #0b121c; stroke: #3c4e68; stroke-width: 3; transition: stroke 0.35s ease; }
#dkos .pp-led { fill: #ff5f57; transition: fill 0.35s ease; }
#dkos .pp-slot { stroke: #3c4e68; stroke-width: 3; stroke-linecap: round; transition: stroke 0.35s ease; }
#dkos .pp-tile.lit { background: linear-gradient(145deg, rgba(46,242,160,0.12), rgba(46,242,160,0.03)); border-color: rgba(46,242,160,0.3); box-shadow: 0 0 22px -10px rgba(46,242,160,0.8); }
#dkos .pp-tile.lit .pp-cable line { stroke: #2ef2a0; }
#dkos .pp-tile.lit .pp-flow line { stroke: rgba(235,255,247,0.9); animation: pp-flow 0.9s linear infinite; }
#dkos .pp-tile.lit .pp-joint { fill: #2ef2a0; }
#dkos .pp-tile.lit .pp-server { stroke: #2ef2a0; }
#dkos .pp-tile.lit .pp-led { fill: #2ef2a0; }
#dkos .pp-tile.lit .pp-slot { stroke: #8af5cd; }
@keyframes pp-flow { to { stroke-dashoffset: -18; } }
@keyframes pp-core { 50% { transform: scale(1.25); opacity: 0.75; } }
#dkos .pp-board.deal .pp-tile { animation: pp-deal 0.45s cubic-bezier(.2,.9,.25,1.2) both; }
@keyframes pp-deal { from { opacity: 0; transform: scale(0.6) translateY(10px); } }
#dkos .pp-board.win .pp-tile { animation: pp-win 0.75s cubic-bezier(.2,.8,.2,1) both; }
@keyframes pp-win { 0% { transform: none; } 35% { transform: scale(1.1); background: rgba(46,242,160,0.4); border-color: rgba(190,255,230,0.9); box-shadow: 0 0 30px rgba(46,242,160,0.9); } 100% { transform: none; } }
#dkos .pp-fx { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
#dkos .pp-fx i { position: absolute; width: 7px; height: 7px; border-radius: 2px; background: var(--c); box-shadow: 0 0 10px var(--c); animation: pp-burst 1.2s cubic-bezier(.15,.8,.3,1) both; }
@keyframes pp-burst { from { transform: translate(-50%, -50%) scale(1); opacity: 1; } to { transform: translate(calc(-50% + var(--tx)), calc(-50% + var(--ty))) rotate(var(--rot)) scale(0.5); opacity: 0; } }
#dkos .pp-done { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(3,6,10,0.45); animation: os-fade 0.35s ease both; }
#dkos .pp-done[hidden] { display: none; }
#dkos .pp-card { padding: 20px 26px; border-radius: 16px; text-align: center; background: var(--os-glass-hi); border: 1px solid rgba(46,242,160,0.35); box-shadow: 0 30px 80px rgba(0,0,0,0.6), 0 0 50px -10px rgba(46,242,160,0.5); animation: os-win-in 0.4s cubic-bezier(.2,.9,.25,1.1) both; }
#dkos .pp-ok { font-family: var(--os-mono); font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--mint); }
#dkos .pp-big { margin: 6px 0; font-family: var(--os-mono); font-size: 46px; font-weight: 700; line-height: 1.1; color: #fff; font-variant-numeric: tabular-nums; }
#dkos .pp-sub { margin-bottom: 14px; font-family: var(--os-mono); font-size: 12px; color: var(--os-dim); }
#dkos .pp-act { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
#dkos .pp-foot { padding: 8px 14px; border-top: 1px solid var(--os-line); font-family: var(--os-mono); font-size: 11px; color: var(--os-faint); text-align: center; }
html[data-fx="lite"] #dkos .pp-tile.lit .pp-flow line, html[data-fx="lite"] #dkos .pp-core { animation: none; }

/* phone layout: full screen apps, home screen grid */
#dkos.is-phone .os-desk { left: 0; right: 0; top: calc(var(--menu-h) + 18px); bottom: 100px; grid-auto-flow: row; grid-template-columns: repeat(4, 1fr); grid-template-rows: none; grid-auto-rows: 96px; grid-auto-columns: auto; justify-items: center; padding: 0 12px; }
#dkos.is-phone .os-icon { width: 80px; }
#dkos.is-phone .os-win { border-radius: 16px 16px 0 0; }
#dkos.is-phone .os-rs { display: none; }
#dkos.is-phone .os-win-bar { cursor: default; height: 44px; }
#dkos.is-phone .os-lights .l-min, #dkos.is-phone .os-lights .l-max { display: none; }
#dkos.is-phone .os-lights .l-close { width: 22px; height: 22px; color: rgba(0,0,0,0.6); font-size: 12px; }
#dkos.is-phone .os-mb-hide { display: none; }
#dkos.is-phone .os-dock { gap: 8px; padding: 7px 9px; height: 62px; max-width: calc(100vw - 16px); }
#dkos.is-phone .os-dock-item[data-app="about"], #dkos.is-phone .os-dock-item[data-app="soc"], #dkos.is-phone .os-dock-item[data-app="skills"], #dkos.is-phone .os-dock-item[data-app="classic"], #dkos.is-phone .os-dock-sep { display: none; }
#dkos.is-phone .os-widget { left: 12px; right: 12px; top: calc(var(--menu-h) + 12px); bottom: auto; width: auto; padding: 14px; transition-delay: 0.1s; }
#dkos.is-phone .wg-id { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
#dkos.is-phone .wg-h, #dkos.is-phone .wg-keys, #dkos.is-phone .wg-desk { display: none; }
#dkos.is-phone .wg-install { justify-content: center; margin-top: 8px; padding: 6px 9px; }
#dkos.is-phone .os-dock-item[data-app="terminal"] { display: none; }
#dkos.is-phone .app-oncall { display: flex; flex-direction: column; overflow-y: auto; }
#dkos.is-phone .app-oncall > * { flex: none; min-height: auto; }
#dkos.is-phone .oc-main { height: 470px; }
#dkos.is-phone .oc-side { border-left: none; border-top: 1px solid var(--os-line); overflow: visible; }
#dkos.is-phone .wg-list { flex-direction: row; gap: 8px; }
#dkos.is-phone .wg-btn { flex: 1; padding: 8px; gap: 9px; background: rgba(255,255,255,0.05); border: 1px solid var(--os-line); }
#dkos.is-phone .wg-btn .os-tile.md { width: 30px; height: 30px; border-radius: 8px; }
#dkos.is-phone .wg-btn .os-tile.md svg { width: 16px; height: 16px; }
#dkos.is-phone .wg-btn small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 11px; }
#dkos.is-phone .os-mb-btn.os-cvbtn span { display: none; }
#dkos.is-phone .os-classic { padding: 0 7px; }
#dkos.is-phone .app-lab, #dkos.is-phone .app-arch { display: flex; flex-direction: column; overflow-y: auto; }
#dkos.is-phone .app-lab > *, #dkos.is-phone .app-arch > * { flex: none; min-height: auto; }
#dkos.is-phone .lab-cfg { border-right: none; border-bottom: 1px solid var(--os-line); overflow: visible; }
#dkos.is-phone .lab-stage { height: 340px; }
#dkos.is-phone .lab-bottom { grid-template-columns: 1fr; }
#dkos.is-phone .lab-board { border-right: none; border-bottom: 1px solid var(--os-line); }
#dkos.is-phone .lab-log { max-height: 190px; overflow-y: auto; }
#dkos.is-phone .ar-flow { border-right: none; border-bottom: 1px solid var(--os-line); overflow: visible; }
#dkos.is-phone .ar-detail { overflow: visible; }
#dkos.is-phone .app-cv { padding: 0 8px 16px; }
#dkos.is-phone .os-dock-item, #dkos.is-phone .os-dock-item .os-tile { width: 46px; height: 46px; }
#dkos.is-phone .app-files { grid-template-columns: 1fr; }
#dkos.is-phone .fl-side { display: none; }
#dkos.is-phone .app-soc { grid-template-columns: 1fr; grid-template-rows: auto 360px auto 170px; overflow-y: auto; }
#dkos.is-phone .soc-head .note { min-width: 0; flex-basis: 100%; }
#dkos.is-phone .soc-side { min-height: auto; overflow: visible; }
#dkos.is-phone .os-dock-item .tip { display: none; }
#dkos.is-phone .soc-side { border-left: none; border-top: 1px solid var(--os-line); display: grid; grid-template-columns: 1fr 1fr; }
#dkos.is-phone .sk-head { grid-template-columns: 1fr 1fr 1fr; }
#dkos.is-phone .sk-what { display: none; }

/* effects layer and springy windows */
#dkos .os-fx { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 66; pointer-events: none; }
#dkos .os-win.is-drag { transition: box-shadow 0.25s ease, border-color 0.25s ease, rotate 0.12s ease-out; box-shadow: 0 70px 130px -30px rgba(0,0,0,0.95), 0 0 0 1px rgba(0,0,0,0.45), 0 0 60px -10px rgba(46,242,160,0.35), inset 0 1px 0 rgba(255,255,255,0.1); }
#dkos .os-win.is-settle { transition: box-shadow 0.25s ease, border-color 0.25s ease, rotate 0.5s cubic-bezier(.3,2.2,.5,1); }

/* DK-01 companion */
#dkos .os-buddy { position: absolute; left: 0; top: 0; width: 0; height: 0; z-index: 45; pointer-events: none; opacity: 0; transition: opacity 0.35s ease; will-change: transform; }
#dkos.is-live .os-buddy.on { opacity: 1; }
#dkos.is-live .os-buddy.on.ghost { opacity: 0.26; }
#dkos .os-buddy canvas { position: absolute; left: -85px; top: -178px; width: 170px; height: 204px; pointer-events: none; }
#dkos .os-buddy-hit { position: absolute; left: -27px; top: -100px; width: 54px; height: 102px; border-radius: 20px; pointer-events: auto; cursor: grab; touch-action: none; }
#dkos .os-buddy:not(.on) .os-buddy-hit, #dkos .os-buddy.ghost .os-buddy-hit { pointer-events: none; }
#dkos .os-buddy-hit:active { cursor: grabbing; }
#dkos .os-buddy-say { position: absolute; left: 0; top: 0; z-index: 46; max-width: min(280px, calc(100vw - 20px)); padding: 9px 13px; border-radius: 14px; background: rgba(244,249,255,0.97); color: #08121e; font: 600 12.5px/1.4 var(--os-mono); box-shadow: 0 14px 34px -10px rgba(0,0,0,0.75); transform: translate(-50%, -100%); animation: os-bb-in 0.25s cubic-bezier(.2,1.5,.4,1); }
#dkos .os-buddy-say[hidden] { display: none; }
#dkos .os-buddy-say::after { content: ""; position: absolute; left: 50%; bottom: -7px; margin-left: -7px; border: 7px solid transparent; border-bottom: 0; border-top-color: rgba(244,249,255,0.97); }
@keyframes os-bb-in { from { opacity: 0; transform: translate(-50%, -92%) scale(0.86); } }
#dkos .os-buddy-say.menu { width: 268px; padding: 12px; }
#dkos .os-buddy-say b { display: block; font-size: 13.5px; }
#dkos .os-buddy-say span { display: block; font: 500 12px/1.4 var(--os-sans); color: #44546a; }
#dkos .os-buddy-say .bb-acts { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 10px; }
#dkos .os-buddy-say .bb-acts button { padding: 7px 8px; border-radius: 9px; background: #0c1626; color: #eaf2fb; font: 600 11.5px var(--os-mono); text-align: center; transition: transform 0.12s ease, background-color 0.15s ease; }
#dkos .os-buddy-say .bb-acts button:hover { background: #17273f; transform: translateY(-1px); }
#dkos .os-buddy-say .bb-acts button:first-child { background: var(--mint); color: #03231a; }
#dkos .os-buddy-say .bb-acts .wide { grid-column: 1 / -1; background: none; color: #5a6b82; }
#dkos .os-buddy-say .bb-acts .wide:hover { background: rgba(12,22,38,0.08); color: #0c1626; }

/* guided tour */
#dkos .os-tour { position: absolute; top: calc(var(--menu-h) + 10px); left: 50%; z-index: 64; display: flex; align-items: center; gap: 10px; padding: 5px 6px 5px 14px; border-radius: 999px; background: rgba(8,12,18,0.92); border: 1px solid var(--os-line-2); font: 600 11.5px var(--os-mono); transform: translateX(-50%); }
#dkos .os-tour b { color: var(--mint); }
#dkos .os-tour i { font-style: normal; }
#dkos .os-tour button { padding: 3px 10px; border-radius: 999px; border: 1px solid var(--os-line); color: var(--os-dim); font: inherit; }
#dkos .os-tour button:hover { color: #fff; border-color: rgba(255,255,255,0.3); }
#dkos .os-tour-ring { position: absolute; z-index: 44; border-radius: 14px; border: 2px solid var(--mint); box-shadow: 0 0 0 6px rgba(46,242,160,0.14), 0 0 30px rgba(46,242,160,0.35); pointer-events: none; opacity: 0; transition: left 0.45s cubic-bezier(.2,.9,.2,1), top 0.45s cubic-bezier(.2,.9,.2,1), width 0.45s cubic-bezier(.2,.9,.2,1), height 0.45s cubic-bezier(.2,.9,.2,1), opacity 0.3s ease; }
#dkos .os-tour-ring.on { opacity: 1; animation: os-ring 1.4s ease-in-out infinite; }
@keyframes os-ring { 50% { box-shadow: 0 0 0 10px rgba(46,242,160,0.06), 0 0 40px rgba(46,242,160,0.5); } }

/* control center */
#dkos .os-cc { position: absolute; top: calc(var(--menu-h) + 6px); right: 10px; z-index: 60; width: min(304px, calc(100vw - 20px)); padding: 12px; border-radius: 16px; display: flex; flex-direction: column; gap: 8px; background: rgba(12,17,25,0.82); backdrop-filter: blur(26px) saturate(160%); -webkit-backdrop-filter: blur(26px) saturate(160%); border: 1px solid rgba(255,255,255,0.1); box-shadow: 0 30px 70px -20px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.08); transform-origin: 90% 0; animation: os-cc-in 0.22s cubic-bezier(.2,1.2,.3,1) both; }
@keyframes os-cc-in { from { opacity: 0; transform: scale(0.92) translateY(-8px); } }
#dkos .cc-h { margin-top: 2px; font: 600 10px var(--os-mono); letter-spacing: 0.14em; text-transform: uppercase; color: var(--os-faint); }
#dkos .cc-acc { display: flex; gap: 9px; }
#dkos .cc-acc button { width: 30px; height: 30px; border-radius: 50%; background: var(--c); box-shadow: inset 0 1px 0 rgba(255,255,255,0.45); transition: transform 0.15s ease, box-shadow 0.2s ease; }
#dkos .cc-acc button:hover { transform: scale(1.12); }
#dkos .cc-acc button.on { box-shadow: inset 0 1px 0 rgba(255,255,255,0.45), 0 0 0 2px #0c1119, 0 0 0 4px var(--c), 0 0 18px var(--c); }
#dkos .cc-wall { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
#dkos .cc-wall button { display: flex; flex-direction: column; align-items: stretch; gap: 4px; font: 600 10.5px var(--os-mono); color: var(--os-dim); }
#dkos .cc-wall i { height: 40px; border-radius: 9px; border: 1px solid rgba(255,255,255,0.1); transition: transform 0.15s ease, border-color 0.2s ease; }
#dkos .cc-wall button:hover i { transform: translateY(-2px); }
#dkos .cc-wall button.on { color: var(--mint); }
#dkos .cc-wall button.on i { border-color: var(--mint); box-shadow: 0 0 14px -2px rgba(46,242,160,0.6); }
#dkos .cc-wall .w-globe { background: radial-gradient(circle at 68% 58%, rgba(76,201,255,0.55) 0 22%, transparent 24%), radial-gradient(circle at 68% 58%, rgba(120,255,200,0.25), transparent 55%), #05080d; }
#dkos .cc-wall .w-aurora { background: linear-gradient(180deg, #05080d 20%, rgba(120,255,200,0.55) 60%, rgba(155,123,255,0.5) 78%, #020406 80%); }
#dkos .cc-wall .w-warp { background: repeating-conic-gradient(from 0deg at 50% 50%, rgba(160,220,255,0.5) 0 2deg, transparent 2deg 16deg), radial-gradient(circle, #0a1020, #03050a); }
#dkos .cc-wall .w-flow { background: repeating-linear-gradient(115deg, rgba(120,255,200,0.5) 0 2px, transparent 2px 9px), repeating-linear-gradient(60deg, rgba(155,123,255,0.4) 0 2px, transparent 2px 11px), #04060b; }
#dkos .cc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-top: 4px; }
#dkos .cc-t { display: grid; grid-template-columns: 26px 1fr; grid-template-rows: auto auto; column-gap: 8px; align-items: center; padding: 9px 10px; border-radius: 12px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.07); text-align: left; transition: background-color 0.2s ease, border-color 0.2s ease, transform 0.12s ease; }
#dkos .cc-t:active { transform: scale(0.97); }
#dkos .cc-t svg { grid-row: 1 / 3; width: 26px; height: 26px; padding: 5px; border-radius: 50%; background: rgba(255,255,255,0.08); color: var(--os-dim); }
#dkos .cc-t b { font-size: 12.5px; color: var(--os-text); }
#dkos .cc-t span { font: 500 10.5px var(--os-mono); color: var(--os-dim); }
#dkos .cc-t.on { background: rgba(46,242,160,0.12); border-color: rgba(46,242,160,0.4); }
#dkos .cc-t.on svg { background: var(--mint); color: #03231a; }
#dkos .cc-row { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 2px; }
#dkos .cc-row button { padding: 8px; border-radius: 10px; background: rgba(255,255,255,0.05); font: 600 11px var(--os-mono); color: var(--os-text); transition: background-color 0.15s ease; }
#dkos .cc-row button:hover { background: rgba(255,255,255,0.11); }
#dkos:has(.os-cc) .os-toasts { right: 326px; }
#dkos.is-phone:has(.os-cc) .os-toasts { right: 12px; top: auto; bottom: 96px; }
#dkos .os-achbtn { gap: 5px; font: 700 10.5px var(--os-mono); color: var(--os-dim); }
#dkos .os-achbtn svg { width: 13px; height: 13px; color: var(--amber); }

/* achievements */
#dkos .os-toast-ach { border-color: rgba(255,181,71,0.5); background: linear-gradient(135deg, rgba(60,40,6,0.92), rgba(14,19,28,0.94)); }
#dkos .ach-ico { flex: none; display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: linear-gradient(145deg, #fff3b0, #f0a61e); color: #3a2300; box-shadow: 0 0 18px -2px rgba(255,181,71,0.7), inset 0 1px 0 rgba(255,255,255,0.6); }
#dkos .ach-ico svg { width: 19px; height: 19px; }
#dkos .app-ach { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 14px; padding: 16px; }
#dkos .ach-head { display: grid; grid-template-columns: 1fr auto; gap: 8px 12px; align-items: center; }
#dkos .ach-head b { display: block; font: 800 22px var(--os-mono); color: #fff; }
#dkos .ach-head span { font-size: 12px; color: var(--os-dim); }
#dkos .ach-head .os-btn { grid-row: 1; grid-column: 2; padding: 5px 12px; }
#dkos .ach-head > i { grid-column: 1 / -1; height: 6px; border-radius: 3px; overflow: hidden; background: rgba(255,255,255,0.08); }
#dkos .ach-head u { display: block; height: 100%; border-radius: 3px; background: linear-gradient(90deg, #f0a61e, #fff3b0); transition: width 0.5s ease; }
#dkos .ach-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(178px, 1fr)); gap: 9px; }
#dkos .ach { display: grid; grid-template-columns: 36px 1fr; column-gap: 10px; align-items: center; padding: 11px; border-radius: 12px; border: 1px solid var(--os-line); background: rgba(255,255,255,0.025); opacity: 0.55; }
#dkos .ach .ach-ico { grid-row: 1 / 3; background: rgba(255,255,255,0.07); color: var(--os-faint); box-shadow: none; }
#dkos .ach b { font-size: 12.5px; color: var(--os-text); }
#dkos .ach small { font-size: 11px; line-height: 1.35; color: var(--os-dim); }
#dkos .ach.on { opacity: 1; border-color: rgba(255,181,71,0.4); background: linear-gradient(135deg, rgba(255,181,71,0.1), rgba(255,255,255,0.02)); }
#dkos .ach.on .ach-ico { background: linear-gradient(145deg, #fff3b0, #f0a61e); color: #3a2300; box-shadow: 0 0 16px -3px rgba(255,181,71,0.7); }

/* system monitor */
#dkos .app-mon { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; padding: 14px; font-family: var(--os-mono); }
#dkos .mon-top { display: grid; grid-template-columns: 130px 1fr; gap: 12px; align-items: stretch; }
#dkos .mon-fps { display: flex; flex-direction: column; justify-content: center; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--os-line); background: rgba(255,255,255,0.03); }
#dkos .mon-fps b { font-size: 40px; line-height: 1; color: var(--mint); font-variant-numeric: tabular-nums; }
#dkos .mon-fps span { font-size: 10px; letter-spacing: 0.08em; color: var(--os-dim); }
#dkos .mon-graph { width: 100%; height: 86px; border-radius: 12px; border: 1px solid var(--os-line); background: rgba(0,0,0,0.25); }
#dkos .mon-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0; }
#dkos .mon-stats div { padding: 8px 10px; border-radius: 10px; border: 1px solid var(--os-line); background: rgba(255,255,255,0.03); }
#dkos .mon-stats dt { font-size: 9.5px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--os-faint); }
#dkos .mon-stats dd { margin: 2px 0 0; font-size: 12.5px; color: var(--os-text); font-variant-numeric: tabular-nums; }
#dkos .mon-h { display: flex; justify-content: space-between; font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--os-faint); }
#dkos .mon-list { flex: 1; min-height: 60px; overflow: auto; display: flex; flex-direction: column; gap: 4px; }
#dkos .mon-row { display: flex; align-items: center; gap: 8px; padding: 2px 4px 2px 2px; border-radius: 9px; }
#dkos .mon-row:hover { background: rgba(255,255,255,0.05); }
#dkos .mon-name { flex: 1; min-width: 0; display: flex; align-items: center; gap: 9px; padding: 6px 8px; text-align: left; font-size: 12px; color: var(--os-text); }
#dkos .mon-name span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#dkos .mon-name small { font-size: 10px; color: var(--os-faint); }
#dkos .mon-kill { padding: 3px 9px; border-radius: 7px; border: 1px solid rgba(255,95,87,0.4); color: var(--red); font-size: 10.5px; }
#dkos .mon-kill:hover { background: rgba(255,95,87,0.15); }
#dkos .mon-foot { font-size: 10.5px; color: var(--os-faint); }

/* zero-g */
#dkos.zero-g .os-icon { cursor: grab; will-change: translate, rotate; }
#dkos.zero-g .os-icon:active { cursor: grabbing; }

html[data-fx="lite"] #dkos .os-cc { backdrop-filter: none; -webkit-backdrop-filter: none; background: rgba(12,17,25,0.97); }
#dkos.is-phone .mon-top { grid-template-columns: 96px 1fr; }
#dkos.is-phone .mon-stats { grid-template-columns: 1fr 1fr; }
#dkos.is-phone .os-buddy-hit { left: -22px; top: -82px; width: 44px; height: 84px; }

@media (prefers-reduced-motion: reduce) {
  #dkos *, #dkos *::before, #dkos *::after { animation-duration: 0.001ms !important; animation-iteration-count: 1 !important; transition-duration: 0.001ms !important; }
}
`
