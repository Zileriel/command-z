const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "convert",
    name: "Unit Converter",
    description: "Convert units",
    priority: 82,
    category: "Utilities",
    match: "\\b(unit converter|convert units)\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
