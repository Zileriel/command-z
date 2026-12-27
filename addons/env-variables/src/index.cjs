const { Addon, Command } = require("@zileriel/command-z");
const env = require("./env.cjs");

const addon = new Addon();
let writes = Promise.resolve();

addon.register(
  new Command({
    id: "variables",
    name: "Environment Variables",
    description: "View and edit environment variables",
    category: "Developer Tools",
    priority: 83,
    match: "\\b(env|environment variables?)\\b",
    page: "src/page.tsx",
    async stream({ itemId, input, host }) {
      const request = JSON.parse(input);
      if (itemId === "save") {
        const write = writes.then(() => env.save(request.name, request.value));
        writes = write.catch(() => {});
        await write;
        return true;
      }
      const rows = await env.list();
      if (itemId === "list")
        return rows.map((row) =>
          env.isSecret(row.name) ? { ...row, value: null } : row,
        );
      const found = rows.find(
        (row) => row.name === request.name && row.scope === request.scope,
      );
      if (!found) throw new Error("That variable no longer exists.");
      if (itemId === "copy") return host.copy(found.value);
      return found.value;
    },
  }),
);

addon.start();
