const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "uuid",
    name: "UUID Generator",
    description: "Generate a UUID",
    priority: 82,
    category: "Developer Tools",
    match: "\\b(uuid|guid)\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
