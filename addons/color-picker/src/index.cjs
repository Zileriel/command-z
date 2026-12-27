const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "color",
    name: "Color Picker",
    description: "Pick a color",
    priority: 82,
    category: "Design",
    match: "\\b(color picker|color|colour)\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
