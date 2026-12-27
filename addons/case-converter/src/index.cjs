const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "case",
    name: "Case Converter",
    description: "Convert text case",
    priority: 82,
    category: "Text",
    match: "\\b(case converter|uppercase|lowercase)\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
