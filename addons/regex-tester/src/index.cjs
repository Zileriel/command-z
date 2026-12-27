const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "regex",
    name: "Regex Tester",
    description: "Test regular expressions",
    priority: 82,
    category: "Developer Tools",
    match: "^(regex|regexp|regex tester|regular expression tester)$",
    page: "src/page.tsx",
  }),
);

addon.start();
