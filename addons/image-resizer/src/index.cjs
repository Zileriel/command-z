const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "resize",
    name: "Image Resizer",
    description: "Resize an image",
    priority: 82,
    category: "Images",
    match: "\\b(image resize|resize image)\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
