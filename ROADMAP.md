# Command Z Roadmap

This roadmap summarizes implemented milestones and remaining work from the project history. Unscheduled items are goals, not release commitments.

## Completed

### Core and desktop experience

- [x] Command registry, priorities, prefixes, and fallback search
- [x] Calculator and URL detection
- [x] Electron overlay, global shortcut, tray, and autostart
- [x] Keyboard and mouse navigation
- [x] Application discovery, launching, and termination
- [x] Running process search
- [x] Shell execution, cancellation, and live output
- [x] Working directory selection and interactive terminal input
- [x] URL opening and web search
- [x] Settings and addon management

### Addon platform

- [x] Addon SDK and self-contained addons
- [x] Install, enable, disable, and remove addons
- [x] Addon catalog and custom React pages
- [x] Streaming API
- [x] Addon configuration, encrypted secrets, and notifications
- [x] Computer-use and terminal integration for ChatGPT

### Built-in addons

- [x] GitHub
- [x] Postman
- [x] Notes
- [x] Pomodoro
- [x] Environment Variables
- [x] Font Awesome
- [x] Lucide Icons

### Packaging

- [x] Windows installer and portable packaging configuration
- [x] Application icon
- [x] Production addon-loading fixes

## Planned

### Addons

- [ ] Translator
- [ ] System Monitor

### Release readiness

- [ ] Test packaged builds across supported operating systems.
- [ ] Validate addon loading and custom pages in packaged builds.
- [ ] Improve installation and release documentation.
- [ ] Expand automated coverage for command navigation and addon lifecycle.

## Design constraints

- Addons are trusted code and run in separate processes to contain crashes.
- Terminal commands must never execute merely from typing; potentially destructive commands require confirmation.
- Native application discovery, icons, and global shortcuts require platform-specific handling.
