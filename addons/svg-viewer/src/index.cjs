const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "svg",
    name: "SVG Viewer",
    description: "Preview SVG",
    priority: 82,
    category: "Design",
    match: "\\bsvg\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
