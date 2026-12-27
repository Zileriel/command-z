const { Addon, Command } = require("@zileriel/command-z");

const {
  getRecentProjects,
  openProject,
  revealProject,
} = require("./recent-projects.cjs");

const addon = new Addon();

addon.config.register([
  {
    id: "executable",
    label: "VS Code executable",
    description: "Leave empty to automatically detect Visual Studio Code.",
    type: "string",
    default: "",
    placeholder: "C:\\Program Files\\Microsoft VS Code\\Code.exe",
  },
  {
    id: "newWindow",
    label: "Always open in a new window",
    type: "boolean",
    default: false,
  },
  {
    id: "maxResults",
    label: "Maximum recent projects",
    type: "number",
    default: 30,
    min: 5,
    max: 100,
    step: 5,
  },
]);

addon.register(
  new Command({
    id: "recent-projects",
    name: "Recent Projects",
    description: "Search and open recent Visual Studio Code projects.",
    category: "Developer Tools",
    priority: 90,
    match:
      "\\b(vs ?code|visual studio code|recent projects|recent workspaces)\\b",
    page: "src/page.tsx",

    async execute({ input, itemId, config }) {
      try {
        switch (itemId) {
          case "list": {
            const projects = getRecentProjects();
            const limit = Number(await config.get("maxResults"));

            return {
              projects: projects.slice(0, Number.isFinite(limit) ? limit : 30),
            };
          }

          case "open":
          case "open-new-window": {
            const project = JSON.parse(input);

            await openProject(
              project.path,
              {
                executable: await config.get("executable"),
              },
              itemId === "open-new-window" ||
                Boolean(await config.get("newWindow")),
            );

            return { success: true };
          }

          case "reveal": {
            const project = JSON.parse(input);

            await revealProject(project.path);

            return { success: true };
          }

          default:
            return {
              error: `Unknown action: ${itemId}`,
            };
        }
      } catch (error) {
        return {
          error: error instanceof Error ? error.message : String(error),
        };
      }
    },
  }),
);

addon.register(
  new Command({
    id: "search-projects",
    name: "Search Projects",
    description: "Search recent Visual Studio Code projects.",
    category: "Developer Tools",
    fallback: true,
    hidden: true,
    priority: 90,
    match: /\S/,

    async resolve(input) {
      const terms = input.trim().toLowerCase().split(/\s+/).filter(Boolean);

      if (!terms.length) return [];

      const projects = getRecentProjects();
      const limit = Number(await addon.config.get("maxResults"));

      return projects
        .slice(0, Number.isFinite(limit) ? limit : 30)
        .filter((project) => {
          const text = `${project.name} ${project.path}`.toLowerCase();

          return terms.every((term) => text.includes(term));
        })
        .map((project) => ({
          key: `project:${encodeURIComponent(project.path)}`,
          title: project.name,
          subtitle: project.path,
        }));
    },

    async execute({ itemId, host, config }) {
      const path = decodeURIComponent(itemId.slice("project:".length));

      await openProject(
        path,
        {
          executable: await config.get("executable"),
        },
        Boolean(await config.get("newWindow")),
      );

      await host.hide();
    },
  }),
);

addon.start();
