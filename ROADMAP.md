# Command-Z Roadmap

## Architecture decisions and risks

- **Shortcut:** Windows reserves Win+Space, and macOS uses Cmd+Space for Spotlight. Default to Alt+Space and let users change it. A low-level hook needs a native module; Wayland restricts global shortcuts.
- **Communication:** use Electron IPC and MessagePort instead of a local WebSocket, which adds a port other local programs can reach.
- **Addons:** fully trusted, with full Node access and no permission system. Run them in a separate process to contain crashes, and say so at install time.
- **Addon screens:** sandboxed iframes running the addon's React, talking by postMessage, with shared theme variables.
- **Icons:** React Icons covers UI glyphs only; native app icons need per-OS extraction.
- **Terminal:** never run on typing; show the shell and working directory, confirm destructive commands (a pattern list cannot catch them all).

## Phase 1: core

- [x] Command registry, priority, prefixes, fallback
- [x] Calculator parser
- [x] Detection rules for calculator, URL, common shell tools
- [x] Addon override of web fallback
- [x] Icon inheritance and extension API

## Phase 2: desktop shell (first version written, not yet run)

- [x] Electron + React setup, overlay window, IPC
- [x] Global shortcut, tray, autostart, monitor placement
- [x] Palette UI, keyboard and mouse navigation

## Phase 3: system integration

- [x] App discovery, launch, terminate
- [x] Search running processes that have no installed app entry
- [x] Linux app icons; Windows Store apps
- [x] Shell execution, output, cancellation
- [x] Working directory selection, shell name display, interactive input
- [x] Opening URLs and web search

## Phase 4: addons and settings

- [x] SDK and addon lifecycle: install, enable, disable, remove
- [x] Addon SDK, utility-process isolation, command loading, execution, and sandboxed custom screens
- [x] Addon templates and developer documentation
- [x] Built-in addon catalog and category browser
- [x] Catalog install/enable/disable workflow
- [x] Developer, text, image, design, utility, app, and Gideon built-in addons
- [x] Schema-driven settings with SQLite persistence

## Phase 5: release

- [ ] Packaging and testing on all three OSes
