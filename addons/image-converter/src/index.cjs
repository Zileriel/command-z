const { Addon, Command } = require("@zileriel/command-z");

const addon = new Addon();

addon.register(
  new Command({
    id: "convert",
    name: "Image Converter",
    description: "Convert an image",
    priority: 82,
    category: "Images",
    match: "\\b(image convert|convert image|avif|webp)\\b",
    page: "src/page.tsx",
  }),
);

addon.start();
