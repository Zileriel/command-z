# Command-Z addon SDK

Create an addon folder containing:

- `addon.json` — addon metadata and commands.
- `index.js` — command registration and execution.
- `view.tsx` — an optional React component rendered inside Command-Z.

Addon views are ordinary React components. Export the component as the
default export of the file referenced by `view`.

```json
{
  "id": "hello",
  "name": "Hello",
  "version": "1.0.0",
  "entry": "index.js",
  "view": "view.tsx",
  "commands": []
}
```

Use the SDK entry script:

```js
const { defineAddon } = require("command-z-addon");

defineAddon(require("./addon.json"), [
  {
    id: "hello",
    name: "Say hello",
    prefix: "hi!",
    priority: 85,
    match: /hello/i,
    view: "view.tsx",
    resolve: (input) => [
      { key: "hello", title: "Say hello", subtitle: input, view: "view.tsx" },
    ],
  },
]);
```

Example `view.tsx`:

```tsx
import React from "react";
import type { AddonViewProps } from "command-z-addon";

export default function HelloView({ addonName }: AddonViewProps) {
  return (
    <div>
      <h2>Hello from {addonName}</h2>
      <p>This is a custom React view.</p>
    </div>
  );
}
```

Views can import React libraries. Install their dependencies in the addon folder; Command-Z bundles them when compiling the view. React itself is provided by the host.

Shared components and the `useSubmit` and `useEditor` hooks are imported from `command-z-addon/ui`. Their styles are included automatically.

Install the addon folder through Settings. Command-Z runs the addon entry script in an isolated utility process.
