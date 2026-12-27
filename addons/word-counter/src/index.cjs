const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "words",
    name: "Word Counter",
    description: "Count text",
    priority: 82,
    category: "Text",
    match: "\\b(word count(er)?|words)\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
