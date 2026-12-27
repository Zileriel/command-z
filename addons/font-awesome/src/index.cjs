const { Addon, Command } = require("@zileriel/command-z");

const { fas } = require("@fortawesome/free-solid-svg-icons");
const { far } = require("@fortawesome/free-regular-svg-icons");
const { fab } = require("@fortawesome/free-brands-svg-icons");

const addon = new Addon();

const icons = [
  ...new Map(
    [fas, far, fab]
      .flatMap((pack) => Object.values(pack))
      .filter((icon) => icon?.prefix && icon?.iconName && icon?.icon)
      .map((icon) => [
        `${icon.prefix}:${icon.iconName}`,
        {
          id: `${icon.prefix}:${icon.iconName}`,
          name: icon.iconName,
          prefix: icon.prefix,
          width: icon.icon[0],
          height: icon.icon[1],
          unicode: icon.icon[3],
          paths: icon.icon[4],
        },
      ]),
  ).values(),
].sort((a, b) => a.name.localeCompare(b.name));

const iconsById = new Map(icons.map((icon) => [icon.id, icon]));

function getPathElements(paths, jsx = false) {
  const values = Array.isArray(paths) ? paths : [paths];

  return values
    .map((path) => `<path fill="currentColor" d="${path}" />`)
    .join(jsx ? "\n  " : "");
}

function formatIcon(icon, format) {
  const paths = getPathElements(icon.paths);

  switch (format) {
    case "svg":
      return (
        `<svg xmlns="http://www.w3.org/2000/svg" ` +
        `viewBox="0 0 ${icon.width} ${icon.height}">` +
        paths +
        `</svg>`
      );

    case "jsx":
      return (
        `<svg viewBox="0 0 ${icon.width} ${icon.height}" ` +
        `fill="currentColor">\n  ` +
        getPathElements(icon.paths, true) +
        `\n</svg>`
      );

    case "html":
      return `<i class="${icon.prefix} fa-${icon.name}"></i>`;

    case "name":
      return icon.name;

    case "unicode":
      return icon.unicode;

    default:
      throw new Error(`Unknown format: ${format}`);
  }
}

function getUniqueIcons(packages) {
  const icons = new Map();

  for (const pack of packages) {
    for (const icon of Object.values(pack)) {
      if (
        !icon ||
        typeof icon !== "object" ||
        !icon.prefix ||
        !icon.iconName ||
        !icon.icon
      ) {
        continue;
      }

      const id = `${icon.prefix}:${icon.iconName}`;

      if (!icons.has(id)) {
        icons.set(id, icon);
      }
    }
  }

  return [...icons.values()];
}

addon.config.register([
  {
    id: "defaultFormat",
    label: "Default copy format",
    type: "select",
    default: "svg",
    options: [
      { label: "SVG", value: "svg" },
      { label: "React JSX", value: "jsx" },
      { label: "HTML", value: "html" },
      { label: "Icon name", value: "name" },
      { label: "Unicode", value: "unicode" },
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
]);

addon.register(
  new Command({
    id: "search-icons",
    name: "Search Icons",
    description: "Search and copy Font Awesome icons.",
    category: "Icons",
    priority: 90,
    match: /\b(font ?awesome|icons?)\b/i,
    page: "src/page.tsx",

    async execute({ itemId, input, host }) {
      try {
        if (itemId === "list") {
          return { icons };
        }

        if (itemId === "copy") {
          const { id, format } = JSON.parse(input);
          const icon = iconsById.get(id);

          if (!icon) {
            throw new Error("Icon not found.");
          }

          await host.copy(formatIcon(icon, format));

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
