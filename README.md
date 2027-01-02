<p align="center">
  <img src="icon.ico" alt="Command Z icon" width="96" />
</p>

<h1 align="center">Command Z</h1>

<p align="center">
  A keyboard-driven command palette for Windows: launch apps, run shell
  commands, calculate, search the web, and extend everything with addons.
</p>

<p align="center">
  <a href="ROADMAP.md">Roadmap</a> ·
  <a href="sdk/README.md">Addon SDK</a> ·
  <a href="https://github.com/Zileriel/command-z/releases">Releases</a>
</p>

<p align="center">
  <img src="docs/screenshots/home.png" alt="Command Z command palette" width="720" />
</p>

## What it does

Command Z puts applications, system actions, calculations, web searches, and
developer tools behind one global shortcut. Type to search, navigate with the
keyboard or mouse, and run the result — or install an addon to add your own
commands and custom screens.

## Features

- **Apps & processes** — search, launch, and terminate applications; search
  running processes.
- **Shell commands** — execute commands with live output, cancellation,
  working-directory selection, and interactive terminal input. Commands never
  run just from typing, and destructive commands ask for confirmation.
- **Everyday tools** — calculator, URL opening, and web search from the same
  input.
- **Addon platform** — addons register commands, render custom React screens,
  stream output, store configuration and encrypted secrets, and send
  notifications. Install, enable, disable, and remove them from Settings.
- **~28 built-in addons**, including GitHub, Postman, Notes, Pomodoro,
  Environment Variables, Font Awesome, Lucide Icons, a color picker, JSON
  formatter, regex tester, unit converter, and image tools.
- **Desktop integration** — Electron overlay, global shortcut, tray, and
  autostart.

## Screenshots

| Search | Calculator |
| --- | --- |
| ![Search](docs/screenshots/search.png) | ![Calculator](docs/screenshots/calculator.png) |

| Applications | Terminal |
| --- | --- |
| ![Applications](docs/screenshots/applications.png) | ![Terminal](docs/screenshots/terminal.png) |

| Addons | Settings |
| --- | --- |
| ![Addon catalog](docs/screenshots/addons.png) | ![Settings](docs/screenshots/settings.png) |

## Install

To run from source you need Node.js and npm (a Windows environment for the
packaging commands):

```bash
git clone https://github.com/Zileriel/command-z.git
cd command-z
npm install
npm run dev
```

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development app |
| `npm run build` | Build the application |
| `npm run lint` | Run TypeScript checks |
| `npm test` | Run tests |
| `npm run dist:win` | Build the Windows installer (NSIS) |
| `npm run dist:portable` | Build a portable Windows executable |

Packaged artifacts are written to `release/`. Windows CI builds and tests the
installer on every push.

## Build an addon

Addons are self-contained folders that register commands and optional React
pages, and talk to the host through the SDK. Start with the
[Addon SDK documentation](sdk/README.md) and the
[hello-addon example](examples/hello-addon/). Note: addons are trusted code —
they run in separate processes to contain crashes, but only install addons you
trust.

## Tech stack

Electron · React 19 · TypeScript · Vite · esbuild · electron-builder ·
uiohook-napi (global shortcuts)

## Project structure

```text
src/        Electron main process, preload, React renderer, core registry
addons/     Built-in addons
sdk/        Addon development SDK (@zileriel/command-z)
examples/   Example addons
tests/      Automated tests (registry, converters, app)
docs/       Screenshots
```

## Status

Actively developed; version 1.0.1. Windows is the supported platform —
packaged builds on other operating systems are not yet tested. See
[ROADMAP.md](ROADMAP.md) for completed milestones and planned work
(Translator and System Monitor addons, broader test coverage).
