const { Addon, Command } = require("command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "markdown",
    name: "Markdown Editor",
    description: "Write Markdown",
    priority: 82,
    category: "Text",
    match: "\\b(markdown|md)\\b",
    view: "view.tsx",
  }),
);

addon.start();
