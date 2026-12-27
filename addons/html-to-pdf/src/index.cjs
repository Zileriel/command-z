const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "pdf",
    name: "HTML to PDF",
    description: "Create PDF from HTML",
    priority: 82,
    category: "Design",
    match: "\\b(html to pdf|pdf)\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
