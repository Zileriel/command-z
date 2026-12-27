# Command Z Addon SDK

The official SDK for building addons for [Command Z](https://github.com/Zileriel/command-z).

Build commands, interactive tools, custom React interfaces, and integrations that run directly inside Command Z.

## Contents

- [Installation](#installation)
- [Creating an addon](#creating-an-addon)
- [Addon manifest](#addon-manifest)
- [Addon API](#addon-api)
- [Command API](#command-api)
- [Configuration](#configuration)
- [Custom pages](#custom-pages)
- [Shared UI components](#shared-ui-components)
- [React hooks](#react-hooks)
- [Host API](#host-api)
- [Streaming](#streaming)
- [Type reference](#type-reference)
- [Best practices](#best-practices)

## Installation

Install the SDK in your addon project:

```bash
npm install @zileriel/command-z
```

Import the SDK using:

```js
const { Addon, Command } = require("@zileriel/command-z");
```

For TypeScript and React pages:

```tsx
import type { AddonPageProps } from "@zileriel/command-z";

import { Button, Input, Card, useSubmit } from "@zileriel/command-z/ui";
```

## Creating an addon

An addon is a directory containing a manifest, an entry script, and optional React pages and assets.

```text
hello-addon/
├── package.json
├── index.cjs
├── page.tsx
├── README.md
└── assets/
```

### 1. Create the manifest

```json
{
  "name": "hello-addon",
  "displayName": "Hello",
  "version": "1.0.0",
  "description": "A simple example addon.",
  "main": "index.cjs"
}
```

### 2. Register a command

```js
const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "hello",
    name: "Say hello",
    description: "Display a greeting.",
    prefix: "hello",
    priority: 85,
    category: "Addons",
    page: "page.tsx",

    resolve: (input) => [
      {
        key: "hello",
        title: "Hello from Command Z",
        subtitle: input ? `Greeting for ${input}` : "Open the Hello addon",
      },
    ],

    execute: async ({ input, host }) => {
      await host.notify?.("Hello", input || "Hello from Command Z!");
    },
  }),
);

addon.start();
```

### 3. Install the addon

1. Open Command Z.
2. Navigate to **Settings → Addons**.
3. Choose the option to install a local addon.
4. Select your addon directory.
5. Search for `hello` in Command Z.

Addon entry scripts run in a separate utility process. Custom pages are compiled and rendered by Command Z.

---

## Addon manifest

The `package.json` file identifies your addon and its entry points.

```json
{
  "name": "example-addon",
  "displayName": "Example Addon",
  "version": "1.0.0",
  "description": "An example Command Z addon.",
  "category": "Developer Tools",
  "icon": "assets/icon.png",
  "main": "index.cjs",
  "dependencies": {
    "axios": "^1.0.0"
  }
}
```

| Property       | Description                     |
| -------------- | ------------------------------- |
| `name`         | Unique addon identifier.        |
| `displayName`  | Human-readable addon name.      |
| `version`      | Addon version.                  |
| `description`  | Short description of the addon. |
| `category`     | Addon category.                 |
| `icon`         | Path to the addon icon.         |
| `main`         | Addon entry script.             |
| `dependencies` | Packages required by the addon. |

Paths are relative to the addon directory.

---

## Addon API

### `new Addon(options?)`

Creates an addon instance.

```js
const addon = new Addon({
  name: "example-addon",
});
```

The `name` option is optional.

### `addon.register(command)`

Registers a command with the addon.

```js
addon.register(
  new Command({
    id: "example",
    name: "Example",
  }),
);
```

Multiple commands can be registered:

```js
addon.register(commandOne).register(commandTwo).register(commandThree);
```

Returns the addon instance for chaining.

### `addon.start()`

Starts the addon and exposes its registered commands to Command Z.

```js
addon.start();
```

Call this after registering your commands.

### `addon.config`

Provides access to persistent addon configuration.

```js
await addon.config.get("apiKey");

await addon.config.set("apiKey", "example");
```

See [Configuration](#configuration).

### `addon.host`

Provides access to supported host actions.

```js
await addon.host.copy("Copied text");

await addon.host.openUrl("https://example.com");
```

See [Host API](#host-api).

---

## Command API

Create a command using `new Command(options)`.

```js
const command = new Command({
  id: "search",
  name: "Search",
  description: "Search example data.",
  prefix: "search",
  priority: 80,
  category: "Tools",
  matchEmpty: true,

  resolve: (input) => [
    {
      key: input,
      title: `Search for ${input}`,
      subtitle: "Press Enter to continue",
    },
  ],

  execute: async ({ input, host }) => {
    await host.copy(input);
  },
});
```

### Command options

| Property      | Type                           | Description                             |
| ------------- | ------------------------------ | --------------------------------------- |
| `id`          | `string`                       | Unique command identifier.              |
| `name`        | `string`                       | Display name.                           |
| `description` | `string?`                      | Command description.                    |
| `prefix`      | `string?`                      | Search prefix.                          |
| `priority`    | `number?`                      | Command ranking priority.               |
| `category`    | `string?`                      | Command category.                       |
| `fallback`    | `boolean?`                     | Register as a fallback command.         |
| `matchEmpty`  | `boolean?`                     | Allow matching empty input.             |
| `hidden`      | `boolean?`                     | Hide the command from normal discovery. |
| `match`       | `RegExp \| string \| function` | Custom input matching.                  |
| `page`        | `string?`                      | Path to a custom React page.            |
| `resolve`     | `function?`                    | Produce search results.                 |
| `execute`     | `function?`                    | Execute a selected result.              |
| `stream`      | `function?`                    | Produce incremental results.            |

### `match`

Control when a command matches user input.

#### Regular expression

```js
match: /^hello/i;
```

#### String

```js
match: "hello";
```

#### Function

```js
match: (input) => input.startsWith("hello");
```

### `resolve(input, host)`

Produces the results displayed in the command palette.

```js
resolve: async (input, host) => {
  return [
    {
      key: "first",
      title: "First result",
      subtitle: "Description",
    },
    {
      key: "second",
      title: "Second result",
    },
  ];
};
```

A resolver may return an array directly or a Promise containing an array.

### Result item

```ts
interface AddonResultItem {
  key?: string;
  title: string;
  subtitle?: string;
  image?: string;
  page?: string;
  canRun?: boolean;
}
```

| Property   | Description                                  |
| ---------- | -------------------------------------------- |
| `key`      | Stable identifier for the result.            |
| `title`    | Primary result text.                         |
| `subtitle` | Secondary result text.                       |
| `image`    | Optional result image.                       |
| `page`     | Custom page associated with the result.      |
| `canRun`   | Controls whether the result can be executed. |

Use stable keys whenever a result needs to be identified during execution.

### `execute(context)`

Runs when a result is executed.

```js
execute: async ({ input, itemId, host, config }) => {
  await host.copy(input);
};
```

| Property | Description             |
| -------- | ----------------------- |
| `input`  | Current command input.  |
| `itemId` | Selected result key.    |
| `host`   | Supported host actions. |
| `config` | Addon configuration.    |

Example:

```js
execute: async ({ itemId, host }) => {
  switch (itemId) {
    case "google":
      await host.openUrl("https://google.com");
      break;

    case "github":
      await host.openUrl("https://github.com");
      break;
  }
};
```

---

## Configuration

Addons can define configuration options that users can edit through Command Z.

### Register configuration

```js
addon.config.register([
  {
    id: "apiKey",
    label: "API key",
    description: "Used to authenticate requests.",
    type: "string",
    secret: true,
  },
  {
    id: "maxResults",
    label: "Maximum results",
    type: "number",
    default: 10,
    min: 1,
    max: 100,
  },
  {
    id: "notifications",
    label: "Enable notifications",
    type: "boolean",
    default: true,
  },
  {
    id: "theme",
    label: "Theme",
    type: "select",
    default: "system",
    options: [
      { label: "System", value: "system" },
      { label: "Light", value: "light" },
      { label: "Dark", value: "dark" },
    ],
  },
]);
```

### Supported configuration types

| Type      | Description                        |
| --------- | ---------------------------------- |
| `string`  | Text input.                        |
| `number`  | Numeric input.                     |
| `boolean` | Boolean control.                   |
| `select`  | Selection from predefined options. |

### Configuration properties

```ts
interface AddonConfigOption {
  id: string;
  label?: string;
  description?: string;
  type: "string" | "number" | "boolean" | "select";
  default?: string | number | boolean;
  options?: { label: string; value: string }[];
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  secret?: boolean;
  multiline?: boolean;
}
```

### Reading values

```js
const apiKey = await addon.config.get("apiKey");

const maxResults = await addon.config.get("maxResults");
```

With TypeScript:

```ts
const maxResults = await addon.config.get<number>("maxResults");
```

### Updating values

```js
await addon.config.set("maxResults", 25);
```

### Secret configuration

Use `secret: true` for credentials and API keys.

```js
{
  id: "token",
  label: "Access token",
  type: "string",
  secret: true,
}
```

Avoid logging secret values or exposing them in command results.

---

## Custom pages

Commands can open custom React pages rendered inside Command Z.

### Register a page

```js
new Command({
  id: "dashboard",
  name: "Open Dashboard",
  prefix: "dashboard",
  page: "page.tsx",

  resolve: () => [
    {
      key: "dashboard",
      title: "Open Dashboard",
      page: "page.tsx",
    },
  ],
});
```

### Create the page

```tsx
import React from "react";

import type { AddonPageProps } from "@zileriel/command-z";

import { Card, Button, Section } from "@zileriel/command-z/ui";

export default function Dashboard({ addonName, host }: AddonPageProps) {
  return (
    <Section title={addonName}>
      <Card>
        <p>Welcome to your addon.</p>

        <Button onClick={() => host.copy("Hello from Command Z")}>
          Copy greeting
        </Button>
      </Card>
    </Section>
  );
}
```

The page must provide a default React export.

React is provided by the host. Other dependencies can be installed in your addon directory and imported into your page.

### `AddonPageProps`

```ts
interface AddonPageProps {
  addonId: string;
  addonName: string;
  host: AddonPageHost;
  search: AddonPageSearch;
  footer: HTMLElement | null;
  refresh(): void;
}
```

| Property    | Description                       |
| ----------- | --------------------------------- |
| `addonId`   | Current addon identifier.         |
| `addonName` | Display name of the addon.        |
| `host`      | Renderer-side host API.           |
| `search`    | Command Z search bar integration. |
| `footer`    | Optional footer portal target.    |
| `refresh`   | Refreshes the current host view.  |

### Using the search bar

```tsx
export default function SearchPage({ search }: AddonPageProps) {
  return (
    <div>
      <p>Current input: {search.value}</p>

      <button onClick={() => search.setValue("")}>Clear search</button>
    </div>
  );
}
```

The search API exposes:

```ts
interface AddonPageSearch {
  value: string;
  setValue(value: string): void;
  onSubmit(handler: (value: string) => void | Promise<void>): () => void;
}
```

### Adding a footer

Use `PageFooter` to render content in the host footer.

```tsx
import { PageFooter, FooterHint } from "@zileriel/command-z/ui";

export default function Example({ footer }: AddonPageProps) {
  return (
    <>
      <div>Page content</div>

      <PageFooter target={footer}>
        <FooterHint keys={["Enter"]}>Run</FooterHint>
      </PageFooter>
    </>
  );
}
```

---

## Shared UI components

Import components from:

```tsx
import { Button, Card, Input } from "@zileriel/command-z/ui";
```

Shared styles are included automatically. Most components accept standard React HTML properties.

### Components

| Component      | Purpose                                       |
| -------------- | --------------------------------------------- |
| `Button`       | Standard and primary buttons.                 |
| `IconButton`   | Accessible icon-only button.                  |
| `Input`        | Single-line text input.                       |
| `TextArea`     | Multiline text input.                         |
| `Select`       | Selection input.                              |
| `Checkbox`     | Checkbox with a label.                        |
| `Toggle`       | Switch-style boolean input.                   |
| `Tabs`         | Tab navigation.                               |
| `Card`         | Styled content container.                     |
| `Section`      | Titled content section with optional actions. |
| `Stack`        | Vertical layout.                              |
| `Row`          | Horizontal layout.                            |
| `Divider`      | Content separator.                            |
| `EmptyState`   | Empty content placeholder.                    |
| `LoadingState` | Loading indicator.                            |
| `ErrorMessage` | Error display.                                |
| `CodeBlock`    | Preformatted code content.                    |
| `ResultList`   | Search result container.                      |
| `ResultItem`   | Interactive result card.                      |
| `PageFooter`   | Host footer portal.                           |
| `FooterHint`   | Keyboard shortcut hint.                       |

### Buttons

```tsx
<Button>Cancel</Button>

<Button variant="primary">
  Save
</Button>
```

### Icon buttons

```tsx
<IconButton label="Refresh" onClick={refresh}>
  <RefreshIcon />
</IconButton>
```

The `label` property is required for accessibility.

### Inputs

```tsx
<Input
  placeholder="Search..."
  value={query}
  onChange={(event) => setQuery(event.target.value)}
/>
```

```tsx
<TextArea
  placeholder="Enter text..."
  value={text}
  onChange={(event) => setText(event.target.value)}
/>
```

### Select

```tsx
<Select value={format} onChange={(event) => setFormat(event.target.value)}>
  <option value="json">JSON</option>
  <option value="xml">XML</option>
</Select>
```

### Checkbox

```tsx
<Checkbox
  label="Enable notifications"
  checked={enabled}
  onChange={(event) => setEnabled(event.target.checked)}
/>
```

### Toggle

```tsx
<Toggle label="Enable notifications" checked={enabled} onChange={setEnabled} />
```

### Tabs

```tsx
<Tabs tabs={["Overview", "History"]} value={tab} onChange={setTab} />
```

### Layout

```tsx
<Section title="Settings" actions={<Button variant="primary">Save</Button>}>
  <Stack>
    <Card>
      <Row>
        <span>Notifications</span>

        <Toggle label="Enabled" checked={enabled} onChange={setEnabled} />
      </Row>
    </Card>

    <Divider />

    <Card>Additional settings</Card>
  </Stack>
</Section>
```

### Loading and error states

```tsx
<LoadingState label="Loading data..." />

<ErrorMessage>
  Something went wrong.
</ErrorMessage>

<EmptyState>
  No results found.
</EmptyState>
```

### Result lists

```tsx
<ResultList>
  {items.map((item) => (
    <ResultItem
      key={item.id}
      title={item.title}
      subtitle={item.description}
      selected={item.id === selectedId}
      onClick={() => setSelectedId(item.id)}
    />
  ))}
</ResultList>
```

`ResultItem` scrolls the selected result into view automatically.

### Code blocks

```tsx
<CodeBlock>{JSON.stringify(data, null, 2)}</CodeBlock>
```

---

## React hooks

### `useSubmit`

Registers a handler for submitting the Command Z search bar.

```tsx
import { useSubmit } from "@zileriel/command-z/ui";

export default function Page({ search }: AddonPageProps) {
  useSubmit(search, (value) => {
    console.log("Submitted:", value);
  });

  return <div>Press Enter to submit.</div>;
}
```

The hook manages registration and cleanup automatically.

### `useEditor`

Connects a text editor to the Command Z search bar.

```tsx
import { TextArea, useEditor } from "@zileriel/command-z/ui";

export default function EditorPage({ search }: AddonPageProps) {
  const [text, setText] = useEditor(
    search,
    (value) => value.toUpperCase(),
    "Initial text",
  );

  return (
    <TextArea value={text} onChange={(event) => setText(event.target.value)} />
  );
}
```

Signature:

```ts
useEditor(
  search: AddonPageSearch,
  action?: (
    text: string
  ) => string | void,
  initial?: string
): readonly [
  string,
  (value: string) => void
];
```

The action can return transformed text or perform a side effect.

---

## Host API

The host API exposes supported Command Z functionality without requiring direct access to Electron internals.

### Common actions

Available through `addon.host` and the page's `host` object.

| Method                 | Description                            |
| ---------------------- | -------------------------------------- |
| `copy(text)`           | Copy text to the clipboard.            |
| `openUrl(url)`         | Open an external URL.                  |
| `hide()`               | Hide the Command Z window.             |
| `notify?(title, body)` | Display a notification when supported. |

```js
await addon.host.copy("Example text");

await addon.host.openUrl("https://github.com");

await addon.host.hide();

await addon.host.notify?.("Completed", "Your operation finished.");
```

### Page host namespaces

The renderer-side `host` additionally exposes the following namespaces.

#### `host.settings`

| Method                 | Description                      |
| ---------------------- | -------------------------------- |
| `getAll()`             | Read application settings.       |
| `set(key, value)`      | Update a setting.                |
| `startCapture()`       | Start shortcut capture.          |
| `stopCapture()`        | Stop shortcut capture.           |
| `onCaptured(listener)` | Subscribe to captured shortcuts. |

```tsx
const settings = await host.settings.getAll();

await host.settings.set("exampleSetting", true);
```

#### `host.addons`

| Method                      | Description                    |
| --------------------------- | ------------------------------ |
| `list()`                    | List available addon records.  |
| `catalog()`                 | Read the addon catalog.        |
| `install()`                 | Open local addon installation. |
| `installBuiltin(id)`        | Install a built-in addon.      |
| `setEnabled(id, enabled)`   | Enable or disable an addon.    |
| `remove(id)`                | Remove an addon.               |
| `readReadme(id)`            | Read an addon's README.        |
| `execute(...)`              | Execute an addon command.      |
| `stream(...)`               | Subscribe to command output.   |
| `getConfig(id)`             | Read addon configuration.      |
| `setConfig(id, key, value)` | Update addon configuration.    |
| `createTemplate()`          | Create an addon template.      |
| `onChanged(listener)`       | Subscribe to addon changes.    |

##### Execute a command

```tsx
const result = await host.addons.execute(
  addonId,
  "command-id",
  "item-id",
  input,
);
```

##### Read configuration

```tsx
const config = await host.addons.getConfig(addonId);
```

##### Update configuration

```tsx
await host.addons.setConfig(addonId, "apiKey", "example");
```

#### `host.apps`

| Method               | Description                           |
| -------------------- | ------------------------------------- |
| `refresh()`          | Refresh discovered applications.      |
| `launch(id)`         | Launch an application.                |
| `launchAdmin(id)`    | Launch with administrator privileges. |
| `terminate(id)`      | Terminate an application.             |
| `onUpdate(listener)` | Subscribe to application updates.     |

```tsx
await host.apps.launch(applicationId);
```

Subscribe to application updates:

```tsx
useEffect(() => {
  return host.apps.onUpdate((apps) => {
    setApps(apps);
  });
}, [host]);
```

Application records use:

```ts
interface AppInfo {
  id: string;
  name: string;
  icon?: string;
  running: boolean;
  terminable: boolean;
}
```

#### `host.shell`

| Method                 | Description                 |
| ---------------------- | --------------------------- |
| `start(command, cwd?)` | Start a shell command.      |
| `stop()`               | Stop the active shell job.  |
| `write(text)`          | Send input to the shell.    |
| `onUpdate(listener)`   | Subscribe to shell updates. |

```tsx
await host.shell.start("npm run dev", "C:/Projects/example");
```

Subscribe to output:

```tsx
useEffect(() => {
  return host.shell.onUpdate((job) => {
    setOutput(job.output);
  });
}, [host]);
```

Shell jobs use:

```ts
interface ShellJob {
  command: string;
  output: string;
  running: boolean;
  code: number | null;
  shell: string;
  cwd: string;
  history: string[];
}
```

Only execute shell commands as part of a clear user action. Do not silently run destructive commands.

#### `host.files`

Open a text-file picker:

```tsx
const file = await host.files.pickTextFile();

if (file) {
  console.log(file.name);
  console.log(file.content);
}
```

Returns:

```ts
{
  name: string;
  content: string;
} | null
```

A cancelled selection returns `null`.

---

## Streaming

Streaming is useful for long-running operations, incremental responses, progress updates, and AI integrations.

### Register a streaming command

```js
addon.register(
  new Command({
    id: "counter",
    name: "Counter",
    prefix: "count",

    resolve: () => [
      {
        key: "counter",
        title: "Start counter",
        page: "page.tsx",
      },
    ],

    stream: async ({ signal, emit }) => {
      for (let i = 1; i <= 5; i++) {
        if (signal.aborted) {
          return;
        }

        emit({
          count: i,
        });

        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    },
  }),
);
```

### Subscribe from a page

```tsx
import React, { useEffect, useState } from "react";

import type { AddonPageProps } from "@zileriel/command-z";

import { Button, Card, ErrorMessage } from "@zileriel/command-z/ui";

export default function CounterPage({ addonId, host, search }: AddonPageProps) {
  const [count, setCount] = useState(0);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [cancel, setCancel] = useState<null | (() => void)>(null);

  function start() {
    setCount(0);
    setError("");
    setRunning(true);

    const stop = host.addons.stream(
      addonId,
      "counter",
      "counter",
      search.value,
      (event) => {
        switch (event.type) {
          case "data": {
            const data = event.data as {
              count: number;
            };

            setCount(data.count);
            break;
          }

          case "done":
            setRunning(false);
            break;

          case "error":
            setError(event.error);
            setRunning(false);
            break;
        }
      },
    );

    setCancel(() => stop);
  }

  useEffect(() => {
    return () => cancel?.();
  }, [cancel]);

  return (
    <Card>
      <h2>{count}</h2>

      <ErrorMessage>{error}</ErrorMessage>

      <Button disabled={running} onClick={start}>
        Start
      </Button>

      <Button
        disabled={!running}
        onClick={() => {
          cancel?.();
          setRunning(false);
        }}
      >
        Cancel
      </Button>
    </Card>
  );
}
```

The returned function cancels the subscription and aborts the command's signal.

### Stream events

```ts
type AddonStreamEvent =
  | {
      type: "data";
      data: unknown;
    }
  | {
      type: "done";
      result?: unknown;
    }
  | {
      type: "error";
      error: string;
    };
```

| Event   | Description                              |
| ------- | ---------------------------------------- |
| `data`  | Incremental data emitted by the command. |
| `done`  | Stream completed.                        |
| `error` | Stream failed.                           |

### Streaming context

```ts
{
  input: string;
  itemId?: string;
  host: AddonHost;
  config: AddonConfig;
  signal: AbortSignal;
  emit(data: unknown): void;
}
```

Always check `signal.aborted` during long-running operations.

For network requests, pass the signal to `fetch`:

```js
stream: async ({ input, signal, emit }) => {
  const response = await fetch(
    `https://example.com/api?q=${encodeURIComponent(input)}`,
    { signal },
  );

  const data = await response.json();

  emit(data);

  return data;
};
```

---

## Type reference

All core interfaces can be imported from the package root.

```ts
import type {
  AddonConfig,
  AddonConfigOption,
  AddonHost,
  AddonInfo,
  AddonOptions,
  AddonPageHost,
  AddonPageProps,
  AddonPageSearch,
  AddonResultItem,
  AddonStreamEvent,
  AppInfo,
  CommandOptions,
  ShellJob,
} from "@zileriel/command-z";
```

### `CommandOptions`

```ts
interface CommandOptions {
  id: string;
  name: string;
  description?: string;
  prefix?: string;
  priority?: number;
  category?: string;
  fallback?: boolean;
  matchEmpty?: boolean;
  hidden?: boolean;

  match?: RegExp | string | ((input: string) => boolean);

  page?: string;

  resolve?(
    input: string,
    host: AddonHost,
  ): AddonResultItem[] | Promise<AddonResultItem[]>;

  execute?(context: {
    input: string;
    itemId?: string;
    host: AddonHost;
    config: AddonConfig;
  }): unknown | Promise<unknown>;

  stream?(context: {
    input: string;
    itemId?: string;
    host: AddonHost;
    config: AddonConfig;
    signal: AbortSignal;
    emit(data: unknown): void;
  }): unknown | Promise<unknown>;
}
```

### `AddonHost`

```ts
interface AddonHost {
  copy(text: string): Promise<void>;

  openUrl(url: string): Promise<void>;

  hide(): Promise<void>;

  notify?(title: string, body: string): Promise<void>;
}
```

### `AddonConfig`

```ts
interface AddonConfig {
  register(options: AddonConfigOption[]): unknown;

  get<T = unknown>(id: string): Promise<T>;

  set(id: string, value: unknown): Promise<void>;
}
```

### `AddonInfo`

```ts
interface AddonInfo {
  id: string;
  name: string;
  displayName: string;
  version: string;
  description?: string;
  category?: string;
  icon?: string;
  enabled: boolean;
  installed: boolean;
}
```

### `AddonPageHost`

```ts
interface AddonPageHost extends AddonHost {
  settings: {
    getAll(): Promise<Record<string, unknown>>;

    set(key: string, value: unknown): Promise<void>;

    startCapture(): Promise<void>;

    stopCapture(): Promise<void>;

    onCaptured(listener: (shortcut: string) => void): () => void;
  };

  addons: {
    list(): Promise<AddonInfo[]>;

    catalog(): Promise<AddonInfo[]>;

    install(): Promise<AddonInfo | null>;

    installBuiltin(id: string): Promise<AddonInfo | null>;

    setEnabled(id: string, enabled: boolean): Promise<void>;

    remove(id: string): Promise<void>;

    readReadme(id: string): Promise<string | null>;

    execute(
      addonId: string,
      commandId: string,
      itemId: string,
      input: string,
    ): Promise<unknown>;

    stream(
      addonId: string,
      commandId: string,
      itemId: string,
      input: string,
      onEvent: (event: AddonStreamEvent) => void,
    ): () => void;

    getConfig(id: string): Promise<Record<string, unknown>>;

    setConfig(id: string, key: string, value: unknown): Promise<void>;

    createTemplate(): Promise<AddonInfo | null>;

    onChanged(listener: () => void): () => void;
  };

  apps: {
    refresh(): Promise<void>;

    launch(id: string): Promise<void>;

    launchAdmin(id: string): Promise<void>;

    terminate(id: string): Promise<void>;

    onUpdate(listener: (apps: AppInfo[]) => void): () => void;
  };

  shell: {
    start(command: string, cwd?: string): Promise<void>;

    stop(): Promise<void>;

    write(text: string): Promise<void>;

    onUpdate(listener: (job: ShellJob) => void): () => void;
  };

  files: {
    pickTextFile(): Promise<{
      name: string;
      content: string;
    } | null>;
  };
}
```

---

## Best practices

### Keep commands focused

Each command should have a clear purpose.

```js
addon.register(searchCommand).register(copyCommand).register(settingsCommand);
```

### Use stable result keys

```js
{
  key: user.id,
  title: user.name,
}
```

Avoid using array indexes when results can be reordered.

### Handle errors

```js
execute: async ({ host }) => {
  try {
    await performAction();
  } catch (error) {
    await host.notify?.(
      "Operation failed",
      error instanceof Error ? error.message : String(error),
    );
  }
};
```

### Clean up subscriptions

```tsx
useEffect(() => {
  const unsubscribe = host.addons.onChanged(() => {
    refresh();
  });

  return unsubscribe;
}, [host, refresh]);
```

### Use shared components

Prefer SDK components over recreating the host interface. This keeps your addon visually consistent with Command Z.

### Keep secrets private

- Use secret configuration options for credentials.
- Avoid committing API keys.
- Do not expose credentials in result titles or subtitles.
- Avoid logging sensitive values.

### Support cancellation

Long-running operations should respond to their `AbortSignal`.

### Document your addon

Include a `README.md` in your addon directory describing:

- What the addon does.
- Available commands.
- Required configuration.
- Required API keys.
- Usage examples.

### Test packaged builds

Test your addon in both development and packaged versions of Command Z, especially when using filesystem paths, native dependencies, or external executables.

---

## Resources

- [Command Z repository](https://github.com/Zileriel/command-z)
- [Addon SDK source](https://github.com/Zileriel/command-z/tree/main/sdk)
- [Built-in addons](https://github.com/Zileriel/command-z/tree/main/addons)
- [Example addons](https://github.com/Zileriel/command-z/tree/main/examples)
- [Report an issue](https://github.com/Zileriel/command-z/issues)
