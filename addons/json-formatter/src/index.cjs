const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "json",
    name: "JSON Formatter",
    description: "Format and validate JSON",
    priority: 82,
    category: "Developer Tools",
    match: "\\b(format )?json\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
