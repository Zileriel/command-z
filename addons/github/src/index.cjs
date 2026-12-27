const { Addon, Command } = require("@zileriel/command-z");
const api = require("./api.cjs");
const local = require("./local.cjs");

const addon = new Addon();

addon.config.register([
  {
    id: "token",
    label: "Personal access token",
    description: "github.com → Settings → Developer settings → Tokens",
    type: "string",
    default: "",
    secret: true,
    placeholder: "github_pat_...",
  },
  {
    id: "cloneDirectory",
    label: "Clone folder",
    description: "Empty uses the repos folder in Home directory.",
    type: "string",
    default: "",
  },
  {
    id: "editor",
    label: "Code editor",
    description:
      "Executable path (app name on macOS). Empty detects VS Code or Cursor.",
    type: "string",
    default: "",
  },
  {
    id: "perPage",
    label: "Items per list",
    type: "number",
    default: 30,
    min: 10,
    max: 100,
    step: 10,
  },
]);

async function withClones(view, items, root) {
  const clones = await local.scan(root);
  const used = new Set();
  const merged = items.map((item) => {
    const found = clones.find(
      (c) => c.fullName?.toLowerCase() === item.fullName.toLowerCase(),
    );
    if (found) used.add(found);
    return {
      ...item,
      path: found?.path,
      cloning: local.cloning.has(item.fullName),
    };
  });
  if (view !== "repos") return merged;

  const others = clones
    .filter((c) => !used.has(c))
    .map((c) => ({
      id: c.path,
      title: c.name,
      detail: c.path,
      meta: "",
      url: c.fullName ? `https://github.com/${c.fullName}` : "",
      path: c.path,
    }));
  return [...merged, ...others].sort(
    (a, b) => Number(!!b.path) - Number(!!a.path),
  );
}

async function stream({ itemId, input, config, signal }) {
  const request = JSON.parse(input);
  const token = String(await config.get("token")).trim();
  const root = local.cloneRoot(String(await config.get("cloneDirectory")));

  if (itemId === "load") {
    const size = Math.min(
      Math.max(Number(await config.get("perPage")) || 30, 1),
      100,
    );
    const isRepos = request.view === "repos" || request.view === "search";
    let items = [];
    let warning = "";
    try {
      items = await api.load(request, { token, size }, signal);
    } catch (error) {
      if (request.view !== "repos") throw error;
      warning = error.message;
    }
    return {
      items: isRepos ? await withClones(request.view, items, root) : items,
      warning,
    };
  }

  if (itemId === "clone") return local.clone(request.fullName, { root, token });

  const known = (await local.scan(root)).find((c) => c.path === request.path);
  if (!known)
    throw new Error("That repository is no longer in the clone folder.");
  if (itemId === "editor")
    return local.openEditor(known.path, String(await config.get("editor")));
  if (itemId === "reveal") return local.reveal(known.path);
  throw new Error(`Unknown action: ${itemId}`);
}

const commands = [
  [
    "repos",
    "GitHub Repositories",
    "Your repositories and local clones",
    "repos|repositories",
  ],
  [
    "pulls",
    "GitHub Pull Requests",
    "Open pull requests that involve you",
    "prs?|pull requests?",
  ],
  ["issues", "GitHub Issues", "Open issues that involve you", "issues?"],
  ["search", "Search GitHub", "Search repositories on GitHub", "search github"],
];

for (const [id, name, description, words] of commands) {
  addon.register(
    new Command({
      id,
      name,
      description,
      category: "Apps",
      priority: 83,
      match: `\\b(github|gh|${words})\\b`,
      page: `src/pages/${id}.tsx`,
      stream,
    }),
  );
}

addon.start();
