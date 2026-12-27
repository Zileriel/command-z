const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "diff",
    name: "Diff Checker",
    description: "Compare two text blocks",
    priority: 82,
    category: "Developer Tools",
    match: "\\b(diff|compare)\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
