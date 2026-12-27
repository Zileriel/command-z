const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "gradient",
    name: "Gradient Generator",
    description: "Create a CSS gradient",
    priority: 82,
    category: "Design",
    match: "\\bgradients?\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
