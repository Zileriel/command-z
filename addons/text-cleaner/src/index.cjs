const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "clean",
    name: "Text Cleaner",
    description: "Clean text",
    priority: 82,
    category: "Text",
    match: "\\b(clean text|text cleaner)\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
