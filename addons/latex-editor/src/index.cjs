const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "latex",
    name: "LaTeX Editor",
    description: "Write LaTeX",
    priority: 82,
    category: "Text",
    match: "\\blatex\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
