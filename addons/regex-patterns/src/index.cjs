const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "patterns",
    name: "Regex Patterns",
    description: "Use common regex patterns",
    priority: 82,
    category: "Developer Tools",
    match: "\\bregex patterns?\\b|^patterns$",
    page: "src/page.tsx",
  }),
);

addon.start();
