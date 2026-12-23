# Command-Z Roadmap

## Architecture decisions and risks

- **Shortcut:** Windows reserves Win+Space, and macOS uses Cmd+Space for Spotlight. Default to Alt+Space and let users change it. A low-level hook needs a native module; Wayland restricts global shortcuts.
- **Communication:** use Electron IPC and MessagePort instead of a local WebSocket, which adds a port other local programs can reach.
- **Addons:** fully trusted, with full Node access and no permission system. Run them in a separate process to contain crashes, and say so at install time.
- **Addon screens:** sandboxed iframes running the addon's React, talking by postMessage, with shared theme variables.
- **Icons:** React Icons covers UI glyphs only; native app icons need per-OS extraction.
- **Terminal:** never run on typing; show the shell and working directory, confirm destructive commands (a pattern list cannot catch them all).

## Phase 1: core

- [ ] Command registry, priority, prefixes, fallback
- [ ] Calculator parser
- [ ] Detection rules for calculator, URL, common shell tools
- [ ] Addon override of web fallback
- [ ] Icon inheritance and extension API (written, not yet verified)

## Phase 2: desktop shell (first version written, not yet run)

- [ ] Electron + React setup, overlay window, IPC
- [ ] Global shortcut, tray, autostart, monitor placement
- [ ] Palette UI, keyboard and mouse navigation

## Phase 3: system integration

- [ ] App discovery, launch, terminate (written, not yet run on any OS)
- [ ] Search running processes that have no installed app entry
- [ ] Linux app icons; Windows Store apps
- [ ] Shell execution, output, cancellation (written; runner tested on Linux only)
- [ ] Working directory selection, shell name display, interactive input
- [ ] Opening URLs and web search

## Phase 4: addons and settings

- [ ] SDK, install/enable/disable/remove, versioning
- [ ] Custom screens and navigation
- [ ] Schema-driven settings (all listed options), SQLite persistence

## Phase 5: release

- [ ] Packaging and testing on all three OSes
