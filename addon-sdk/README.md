# Command-Z addon SDK

Create an addon folder containing:

- `package.json` — addon metadata and commands.
- `index.cjs` — command registration and execution.
- `page.tsx` — an optional React component rendered inside Command-Z.

Addon pages are ordinary React components. Export the component as the
default export of the file referenced by `page`.

```json
{
  "name": "hello",
  "displayName": "Hello",
  "version": "1.0.0",
  "main": "index.js",
  "page": "page.tsx",
  "commands": []
}
```

Use the SDK entry script:

```js
const { Addon, Command } = require("command-z-addon");

const addon = new Addon();

addon.register(
  new Command({
    id: "hello",
    name: "Say hello",
    description: "Open the Hello Addon screen",
    prefix: "hi!",
    priority: 85,
    category: "Addons",
    match: /hello/i,
    page: "src/page.tsx",
    resolve: (input) => [
      {
        key: "hello",
        title: "Hello from your addon",
        subtitle: input ? `Matched: ${input}` : "Custom addon screen",
        page: "src/page.tsx",
      },
    ],
  }),
);

addon.start();
```

Example `page.tsx`:

```tsx
import React from "react";
import type { AddonPageProps } from "../../addon-sdk";

export default function HelloAddonPage({ addonName }: AddonPageProps) {
  return (
    <div
      style={{
        minHeight: 300,
        display: "grid",
        placeItems: "center",
        textAlign: "center",
        padding: 24,
      }}
    >
      <div>
        <div style={{ fontSize: 40, fontWeight: 700 }}>Hello</div>
        <h2>{addonName}</h2>
        <p>This is a React component rendered by Command-Z.</p>
      </div>
    </div>
  );
}
```

Pages can import React libraries. Install their dependencies in the addon folder; Command-Z bundles them when compiling the page. React itself is provided by the host.

Shared components and the `useSubmit` and `useEditor` hooks are imported from `command-z/ui`. Their styles are included automatically.

## Streaming

Give a command a `stream({ input, itemId, config, host, signal, emit })` handler. A page subscribes with `host.addons.stream(addonId, commandId, itemId, input, onEvent)` and receives `data`, `done` and `error` events. Calling the returned function aborts `signal`.

Config options also accept `secret` (masked input) and `multiline` (text area).

Install the addon folder through Settings. Command-Z runs the addon entry script in an isolated utility process.
