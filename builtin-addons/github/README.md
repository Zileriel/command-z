# GitHub

GitHub Repositories, GitHub Pull Requests, GitHub Issues and Search GitHub. Repositories and search results can be cloned, opened in a code editor or revealed in the file explorer.

Usage: type to filter a list. In Search GitHub, type a query and press Enter. Cloned repositories are listed first and marked "Cloned".

| Key          | Action                                             |
| ------------ | -------------------------------------------------- |
| Up / Down    | Select                                             |
| Enter        | Open in editor if cloned, otherwise in the browser |
| Ctrl+D       | Clone                                              |
| Ctrl+Enter   | Reveal the clone in the file explorer              |
| Ctrl+O       | Open in browser                                    |
| Ctrl+Shift+C | Copy link                                          |
| Ctrl+R       | Refresh                                            |

Settings: personal access token, clone folder (default: `repos` in Command-Z's working directory) and code editor. Clones are saved as `owner/name`. Cloning needs Git 2.31 or later.

A classic token needs the `repo` scope, which also grants write access. A fine-grained token needs read access to Contents, Issues and Pull requests.
