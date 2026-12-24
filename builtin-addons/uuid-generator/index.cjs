const { Addon, Command } = require("command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "uuid",
    name: "UUID Generator",
    description: "Generate a UUID",
    priority: 82,
    category: "Tools",
    match: "\\b(uuid|guid)\\b",
    view: "view.tsx",
  }),
);

addon.start();
