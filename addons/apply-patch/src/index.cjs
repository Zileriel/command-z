const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "apply",
    name: "Apply Patch",
    description: "Preview and apply a patch to source text.",
    priority: 84,
    category: "Developer Tools",
    match: "\\b(apply patch|patch source|patch file)\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
