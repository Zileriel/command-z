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
