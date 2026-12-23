# Desktop Command Launcher — Product Requirements & Architecture

I want to build a cross-platform desktop command launcher, similar in concept to PowerToys Run, Raycast, or Alfred.

The application should be highly extensible, allowing users and third-party developers to create addons that register commands, interact with the operating system, and display custom UI screens.

Below are the initial requirements. Analyze them, identify potential architectural problems, suggest improvements where appropriate, and help design a clean, scalable architecture before we start implementation.

## 1. UI

## Command Palette

The application has a global overlay command palette, toggled using a configurable global keyboard shortcut. The default shortcut could be something like `Win + Space`.

The command palette consists of:

- A primary input field.
- A list of matching commands or results displayed underneath.
- Optionally, custom content rendered by addons.

Each command should display an icon. Icon resolution should work as follows:

1. Applications reuse their native application icons.
2. Commands can explicitly provide their own custom icons.
3. If a command doesn't specify an icon, it inherits the icon of the application/addon that registered it.
4. If neither is available, use an appropriate default icon.

Examples:

- `Calculator` → Calculator application icon.
- `Search the Web` → Default browser icon, or a generic browser icon if no default browser is available.
- `Open recent VS Code project` → VS Code icon, since VS Code registers this command, unless the command provides its own icon.

## 2. Functionality

### Context-aware command detection

The input field should be intelligent and context-aware. Based on the user's input, the application automatically determines which commands are relevant.

Commands can register:

- Matching patterns or detection logic.
- Prefix characters.
- Priority.
- Categories.
- Other metadata required for matching and execution.

The user can either let the application determine the appropriate command automatically or explicitly force a command using its registered prefix.

#### Automatic command detection

For example:

| Input         | Default command (highest priority) |
| ------------- | ---------------------------------- |
| `2+2`         | Calculator                         |
| `hestiq.com`  | Open in default browser            |
| `npm run dev` | Run in terminal                    |
| `league`      | Launch process                     |

Multiple commands may match the same input. In that case, their priority determines their order in the results list.

Users can navigate through matching commands using:

- Arrow keys.
- Mouse clicks.

The highest-priority result should be selected by default.

#### Command prefixes

Users can force a specific command by typing its registered prefix.

For example:

- `=2+2` → Calculator.
- `>npm run dev` → Run in terminal.
- Other commands can register their own prefixes.

When a prefix is detected, only commands registered for that prefix should be considered.

The prefix itself should be removed from the input passed to the command.

#### Default web search

If no context-aware command matches the input, the application should fall back to `Search the Web`.

This command should have the highest priority when no other command matches, unless an addon explicitly overrides or replaces this behavior.

### Application and process management

The launcher should also be capable of discovering, launching, and terminating applications and processes.

For example, when the user types `league`, the application should dynamically find applications or running processes matching that text.

Instead of registering a static `league` command, the process management system should generate relevant results dynamically.

By default, every discovered application/process should support:

- Launch.
- Terminate (when already running).

Additional commands could be registered by addons.

### Terminal command execution

The launcher should support executing native shell commands, with the appropriate shell depending on the user's operating system:

- **Windows:** PowerShell commands.
- **Linux:** Bash commands.
- **macOS:** The user's default shell, typically Zsh or Bash.

For example:

- Windows: `npm run dev` executed through PowerShell.
- Linux: `npm run dev` executed through Bash.
- macOS: `npm run dev` executed through the user's configured shell.

The implementation should account for platform-specific shell behavior, command execution, environment variables, working directories, process lifecycle, and output handling.

Terminal execution should be implemented safely. Consider how to distinguish commands intended for shell execution from application searches or other context-aware commands, and how to handle potentially dangerous commands.

## 3. Application Lifecycle

The application should:

- Start automatically when the operating system starts.
- Run in the background.
- Always remain accessible through the system tray.
- Display the command palette on the monitor where the mouse cursor is currently located by default.

The command palette should behave as a native-feeling desktop overlay, rather than a conventional application window.

## 4. Addon System

Extensibility is one of the most important parts of this application.

Users should be able to:

- Create addons.
- Install/load addons.
- Enable or disable addons.
- Remove addons.

There are two general types of addons:

### Standalone command addons

An addon that registers one or more commands without necessarily representing an entire application.

### Application addons

An addon representing an application or integration that registers multiple related commands.

For example, a GitHub addon could register:

- My Pull Requests.
- My Issues.
- My Repositories.
- Search GitHub.

### Command registration

The command registry should provide enough metadata to support both UI rendering and actual command execution.

Potential command properties include:

- Unique ID.
- Display name.
- Description/subtext.
- Icon.
- Command type.
- Prefix.
- Priority.
- Category.
- Matching/detection logic.
- Execution handler.
- Optional custom screen renderer.
- Other metadata required by the launcher.

The SDK should provide a clean API for addons to register commands without needing to interact directly with the launcher's internal implementation.

Think carefully about the addon lifecycle, isolation, communication, permissions, error handling, and version compatibility.

### Custom addon screens

Addons must be able to register custom screens associated with their commands.

Executing a command doesn't necessarily mean returning a simple text result.

Sometimes the addon needs to retrieve information and display an interactive interface.

For example:

A GitHub addon registers a `My Pull Requests` command. When selected, it retrieves the user's pull requests, but we also need somewhere to display them in a proper UI.

The command palette should therefore support switching from the search results view to custom addon-provided content.

This should work similarly to the extension experience in PowerToys Run or comparable launchers.

Custom screens should support interaction and potentially navigation between multiple views.

Think about the best way to implement this while keeping the main application UI consistent and allowing addons to provide their own React components.

## 5. Settings

Settings should be accessible through a dedicated `Settings` command that requires no input.

Executing it should display the application's interactive settings interface inside the command palette.

Settings should be grouped into categories. Categories may contain nested settings, which can be collapsed or expanded by default.

The following is the initial settings structure:

### General

#### Activation

- Activation shortcut (shortcut picker/editor).
- Use low-level keyboard hook (checkbox).
  - Nested under activation shortcut.
- Ignore shortcut in fullscreen mode (checkbox).
  - Nested under activation shortcut.
- Return home after closing (dropdown).
- Keep search text when reopened (toggle).
- Select search text when opened (toggle).

#### App Behaviour

- Show command palette in system tray (toggle).

#### About

- App name.
- Version.
- All rights reserved.
- Repository link (nested).

### Personalization

#### Appearance

- Theme mode (dropdown).
- Opacity.
- Background.
- Layout.
  - Open with a compact search box (toggle).
  - Vertical search box position (slider, nested).

#### Open command palette on

Dropdown options:

- Monitor with mouse cursor.
- Primary monitor.
- Monitor with focused window.
- Last position.
- Don't move.

Settings should be dynamically rendered and structured in a way that makes it easy to add new settings in the future.

Avoid hardcoding the settings UI around the initial list of options.

## 6. Technical Architecture

My initial technology choices are:

| Area                      | Technology                |
| ------------------------- | ------------------------- |
| UI                        | React                     |
| Desktop runtime           | Electron                  |
| Native process management | Node.js `child_process`   |
| Global shortcuts          | Electron `globalShortcut` |
| App communication         | Local WebSocket           |
| Shared SDK                | TypeScript package        |
| Local persistence         | SQLite                    |
| Icons                     | React Icons               |

The application should use TypeScript throughout.

## 7. What I Expect From You

I want you to build the complete application, not just design its architecture or provide implementation suggestions.
Your responsibility is to take this project from its initial state to a fully functional, polished, cross-platform desktop application.
Development approach

1. Analyze and plan: Examine the requirements, identify technical challenges, make sensible architectural decisions, and create a development roadmap.
2. Track progress: Maintain a `ROADMAP.md` file in the project root. Break the work into concrete, manageable tasks and track their completion. Update it continuously as you work.
3. Implement everything: Work through the roadmap systematically, implementing each feature fully before marking it as completed.
4. Test and verify: Test implemented functionality, fix discovered bugs, and ensure existing features continue working as new ones are introduced.
5. Polish: Pay attention to UI/UX, error handling, edge cases, performance, and cross-platform compatibility.

Important requirements

- Do not stop after producing an architecture proposal, technical specification, or initial project structure.
- Do not leave placeholders, TODO implementations, mocked functionality, or non-functional UI elements.
- Do not consider a feature complete simply because its interface exists. Its actual functionality must work.
- Do not skip difficult features or silently replace them with simplified alternatives.
- Make architectural decisions independently when the requirements are sufficiently clear. Only ask me questions when a decision genuinely requires my input.
- Keep the codebase clean, modular, maintainable, and consistent with the chosen architecture.
- Avoid unnecessary abstractions and overengineering.
- Ensure Windows, Linux, and macOS compatibility wherever applicable.
- Install and configure the necessary dependencies, build tooling, and development environment.
- Run the application and verify that the implemented features work in practice.

Roadmap management
The `ROADMAP.md` file is especially important.
It should contain:

- Major development phases.
- Individual implementation tasks.
- Subtasks where necessary.
- Completion status for every task.
- Any known blockers or outstanding issues.

Use Markdown checkboxes to track progress:

- `[ ]` Not started.
- `[x]` Completed.

Update the roadmap as you make progress. Do not mark tasks complete prematurely, and do not remove unfinished tasks simply because they are difficult.
If you discover additional work necessary to fulfill the requirements, add it to the roadmap.
Final objective
I expect a complete, working application with all the functionality described in this document, not a prototype or proof of concept.
You should continue working through the roadmap until every requirement has been implemented, tested, and verified.
Take ownership of the development process. Make decisions, write the code, test it, fix problems, and keep moving forward.
