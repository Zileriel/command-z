# Command-Z addon SDK

Create an addon folder containing `addon.json`, an entry script, and any HTML screens.

```json
{
  "id": "hello",
  "name": "Hello",
  "version": "1.0.0",
  "entry": "index.js",
  "screen": "screen.html",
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
    resolve: (input) => [
      { key: "hello", title: "Say hello", subtitle: input, screen: "screen.html" }
    ],
  },
]);
```

Install the addon folder through Settings. Command-Z copies the SDK package into the installed addon and runs the entry in an isolated utility process.
