const { defineAddon } = require("command-z-addon");

defineAddon(
  require("./addon.json"),
  [
    {
      id: "hello",
      name: "Say hello",
      description: "Open the Hello Addon screen",
      prefix: "hi!",
      priority: 85,
      category: "Addons",
      match: /hello/i,
      screen: "screen.html",
      resolve: (input) => [
        {
          key: "hello",
          title: "Hello from your addon",
          subtitle: input ? `Matched: ${input}` : "Custom addon screen",
          screen: "screen.html",
        },
      ],
    },
  ],
);
