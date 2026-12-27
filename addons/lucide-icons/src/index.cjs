const { Addon, Command } = require("@zileriel/command-z");
const fs = require("node:fs");
const path = require("node:path");

const addon = new Addon();

const iconDirectory = path.join(
  path.dirname(require.resolve("lucide-static/package.json")),
  "icons",
);

const icons = fs
  .readdirSync(iconDirectory)
  .filter((file) => file.endsWith(".svg"))
  .map((file) => {
    const name = file.replace(/\.svg$/, "");
    const svg = fs.readFileSync(path.join(iconDirectory, file), "utf8");

    const content = svg
      .replace(/^[\s\S]*?<svg[^>]*>/, "")
      .replace(/<\/svg>[\s\S]*$/, "")
      .trim();

    return {
      id: name,
      name,
      content,
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name));

const iconsById = new Map(icons.map((icon) => [icon.id, icon]));

function toPascalCase(name) {
  return name
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

function formatIcon(icon, format, size, strokeWidth) {
  const attributes =
    `width="${size}" ` +
    `height="${size}" ` +
    `viewBox="0 0 24 24" ` +
    `fill="none" ` +
    `stroke="currentColor" ` +
    `stroke-width="${strokeWidth}" ` +
    `stroke-linecap="round" ` +
    `stroke-linejoin="round"`;

  switch (format) {
    case "svg":
      return (
        `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}>` +
        icon.content +
        `</svg>`
      );

    case "jsx":
      return (`<svg ${attributes}>\n  ` + icon.content + `\n</svg>`)
        .replace(/stroke-width/g, "strokeWidth")
        .replace(/stroke-linecap/g, "strokeLinecap")
        .replace(/stroke-linejoin/g, "strokeLinejoin")
        .replace(/class=/g, "className=");

    case "html":
      return (
        `<i data-lucide="${icon.name}" ` +
        `width="${size}" height="${size}"></i>`
      );

    case "name":
      return icon.name;

    case "react":
      return `<${toPascalCase(icon.name)} />`;

    default:
      throw new Error(`Unknown format: ${format}`);
  }
}

addon.config.register([
  {
    id: "defaultFormat",
    label: "Default copy format",
    type: "select",
    default: "svg",
    options: [
      { label: "SVG", value: "svg" },
      { label: "React SVG", value: "jsx" },
      { label: "HTML", value: "html" },
      { label: "Icon name", value: "name" },
      { label: "React JSX", value: "react" },
    ],
  },
  {
    id: "maxResults",
    label: "Maximum search results",
    type: "number",
    default: 100,
    min: 20,
    max: 300,
    step: 20,
  },
  {
    id: "iconSize",
    label: "Icon size",
    type: "number",
    default: 24,
    min: 12,
    max: 256,
    step: 1,
  },
  {
    id: "strokeWidth",
    label: "Stroke width",
    type: "number",
    default: 2,
    min: 1,
    max: 4,
    step: 0.25,
  },
]);

addon.register(
  new Command({
    id: "search-icons",
    name: "Search Icons",
    description: "Search and copy Lucide icons.",
    category: "Icons",
    priority: 90,
    match: /\b(lucide|icons?)\b/i,
    page: "src/page.tsx",

    async execute({ itemId, input, host }) {
      try {
        if (itemId === "list") {
          return { icons };
        }

        if (itemId === "copy") {
          const { id, format, size = 24, strokeWidth = 2 } = JSON.parse(input);

          const icon = iconsById.get(id);

          if (!icon) {
            throw new Error("Icon not found.");
          }

          await host.copy(formatIcon(icon, format, size, strokeWidth));

          return { success: true };
        }

        throw new Error(`Unknown action: ${itemId}`);
      } catch (error) {
        return {
          error: error instanceof Error ? error.message : String(error),
        };
      }
    },
  }),
);

addon.start();
