# Environment Variables

Search, copy, add, edit and delete environment variables. PATH is edited one folder per line. Names that look secret are masked until you press Ctrl+H.

Windows: edits your User variables. System variables are read-only.

macOS and Linux: saves to `~/.config/command-z/env.sh` and adds one line to your shell profile to load it (bash and zsh; fish is not supported). Other variables are read-only. Deleting removes the saved entry, not one set elsewhere.

Changes apply to newly started terminals. Some programs need a restart or a new login.
