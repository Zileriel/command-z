# Notes

Create, search and manage personal notes directly
from Command-Z.

## Features

- Create and edit notes
- Automatic saving
- Search by title and content
- Pin important notes
- Copy notes to the clipboard
- Delete confirmation
- Local JSON storage
- Keyboard navigation
- No external account required

## Keyboard shortcuts

| Shortcut     | Action             |
| ------------ | ------------------ |
| ↑ / ↓        | Navigate notes     |
| Enter        | Edit selected note |
| Ctrl + N     | Create note        |
| Ctrl + P     | Pin or unpin note  |
| Ctrl + S     | Save immediately   |
| Ctrl + Enter | Copy note          |
| Escape       | Cancel deletion    |

## Storage

Notes are stored locally in the application's
configuration directory:

- Windows: `%APPDATA%/command-z/addons/notes/notes.json`
- macOS/Linux: `~/.config/command-z/addons/notes/notes.json`

The file can be backed up or edited externally.

## Privacy

Notes are stored as plain text and are not
encrypted. Avoid storing passwords, API keys
or other sensitive information.
