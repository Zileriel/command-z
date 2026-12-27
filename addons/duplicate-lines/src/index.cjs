const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "duplicates",
    name: "Remove Duplicate Lines",
    description: "Remove duplicate lines",
    priority: 82,
    category: "Text",
    match: "\\b(duplicate|unique) lines\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
