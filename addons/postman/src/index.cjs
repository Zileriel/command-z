const { Addon, Command } = require("@zileriel/command-z");
const api = require("./api.cjs");

const addon = new Addon();

addon.config.register([
  {
    id: "apiKey",
    label: "Postman API key",
    type: "string",
    default: "",
    secret: true,
    placeholder: "PMAK-...",
  },
]);

async function stream({ itemId, input, config, signal }) {
  const data = JSON.parse(input);
  if (itemId === "quick") return api.send(data.request, {}, signal);

  const key = String(await config.get("apiKey")).trim();
  const get = (path) => api.get(path, key, signal, data.force);
  const collection = async () =>
    (await get(`/collections/${encodeURIComponent(data.collection)}`))
      .collection;

  if (itemId === "home") {
    const [c, e] = await Promise.all([
      get("/collections"),
      get("/environments"),
    ]);
    return { collections: c.collections, environments: e.environments };
  }
  if (itemId === "requests") {
    const found = await collection();
    return api.flatten(found.item, found.auth);
  }
  if (itemId === "send") {
    const found = await collection();
    const request = api
      .flatten(found.item, found.auth)
      .find((r) => r.id === data.id);
    if (!request)
      throw new Error("That request no longer exists. Refresh the list.");
    const environment = data.environment
      ? (await get(`/environments/${encodeURIComponent(data.environment)}`))
          .environment.values
      : [];
    return api.send(
      request,
      { ...api.pairs(found.variable), ...api.pairs(environment) },
      signal,
    );
  }
  throw new Error(`Unknown action: ${itemId}`);
}

for (const [id, name, description, words, page] of [
  [
    "collections",
    "Postman Collections",
    "Browse and run saved requests",
    "collections",
    "src/collections.tsx",
  ],
  [
    "quick",
    "Postman Quick Request",
    "Send a one-off HTTP request",
    "http request|send request",
    "src/quick.tsx",
  ],
]) {
  addon.register(
    new Command({
      id,
      name,
      description,
      page,
      stream,
      category: "Developer Tools",
      priority: 83,
      match: `\\b(postman|${words})\\b`,
    }),
  );
}

addon.start();
