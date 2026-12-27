<p align="center">
  <img src="icon.ico" alt="Command Z icon" width="96" />
</p>

<h1 align="center">Command Z</h1>

<p align="center">
  A customizable desktop command palette for launching apps, running commands, and extending your workflow with addons.
</p>

<p align="center">
  <a href="ROADMAP.md">Roadmap</a> ·
  <a href="addon-sdk/README.md">Addon SDK</a> ·
  <a href="https://github.com/Zileriel/command-z/releases">Releases</a>
</p>

## Overview

Command Z brings applications, system actions, calculations, web searches, and developer tools into a single keyboard-driven interface. It is built with Electron, React, and TypeScript, and can be extended with addons that provide commands and custom screens.

## Features

- Search, launch, and terminate applications.
- Search running processes.
- Evaluate calculations and open URLs or web searches.
- Execute shell commands with live output and cancellation.
- Navigate with the keyboard or mouse.
- Customize settings and manage addons.
- Build addons using the SDK, React pages, and streaming APIs.
- Use built-in tools such as GitHub, Postman, Notes, Pomodoro, Environment Variables, Font Awesome, and Lucide Icons.

## Screenshots

<p align="center">
  <img src="docs/screenshots/home.png" alt="Command Z command palette" width="720" />
</p>

<p align="center">
  Search applications, run commands, and access addons from a single interface.
</p>

| Addons                                        | Settings                                   |
| --------------------------------------------- | ------------------------------------------ |
| ![Addon catalog](docs/screenshots/addons.png) | ![Settings](docs/screenshots/settings.png) |

| Terminal                                   | Addon page                                 |
| ------------------------------------------ | ------------------------------------------ |
| ![Terminal](docs/screenshots/terminal.png) | ![Addon page](docs/screenshots/addons.png) |

## Getting started

### Requirements

- Node.js and npm
- A Windows development environment for the Windows packaging commands

### Installation

```bash
git clone https://github.com/Zileriel/command-z.git
cd command-z
npm install
npm run dev
```

### Available scripts

| Command                 | Description                         |
| ----------------------- | ----------------------------------- |
| `npm run dev`           | Start the development app           |
| `npm run build`         | Build the application               |
| `npm run lint`          | Run TypeScript checks               |
| `npm test`              | Run tests                           |
| `npm run dist:win`      | Build the Windows installer         |
| `npm run dist:portable` | Build a portable Windows executable |

Packaged artifacts are written to `release/`.

## Addons

Addons can register commands, provide custom React screens, and communicate with the host through the addon SDK. Install local addon folders through Settings.

Read the [Addon SDK documentation](sdk/README.md) to create your own addon.

## Project structure

```text
src/             Electron main process and React renderer
addons/          Built-in addons
sdk/             Addon development SDK
examples/        Example addons
tests/           Automated tests
```

## Roadmap

See [ROADMAP.md](ROADMAP.md) for completed milestones and planned work.
