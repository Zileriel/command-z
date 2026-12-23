import { test } from "node:test";
import assert from "node:assert/strict";
import { Registry } from "../src/core/command-registry.ts";
import { calculate } from "../src/extensions/calculator/calculator.ts";

test("prefix and fallback", () => {
  const r = new Registry();
  const icon = () => null;
  r.register({
    id: "t",
    name: "Test",
    icon,
    commands: [
      { id: "a", name: "A", prefix: "=", priority: 1, results: () => [] },
      { id: "b", name: "B", priority: 0, fallback: true, results: () => [] },
    ],
  });
  assert.equal(r.resolve("=1")[0].input, "1");
  assert.equal(r.resolve("x")[0].command.id, "t.b");
  assert.equal(r.resolve("x")[0].command.icon, icon);
});
test("calculator", () => {
  assert.equal(calculate("sqrt(16)+5!"), 124);
  assert.equal(calculate("process.exit()"), null);
});
test("match-empty commands", () => {
  const r = new Registry();
  r.register({
    id: "settings",
    name: "Settings",
    icon: () => null,
    commands: [
      {
        id: "open",
        name: "Settings",
        priority: 100,
        matchEmpty: true,
        results: () => [],
      },
    ],
  });
  const resolved = r.resolve("");
  assert.equal(resolved.length, 1);
  assert.equal(resolved[0].input, "");
});
test("automatic and prefixed calculator input", () => {
  assert.equal(calculate("2+2"), 4);
  const r = new Registry();
  r.register({
    id: "calculator",
    name: "Calculator",
    icon: () => null,
    commands: [
      {
        id: "calculate",
        name: "Calculator",
        prefix: "=",
        priority: 90,
        match: (input) => calculate(input) !== null,
        results: () => [],
      },
    ],
  });
  assert.equal(r.resolve("2+2")[0].input, "2+2");
  assert.equal(r.resolve("=2+2")[0].input, "2+2");
});
test("web search prefix", () => {
  const r = new Registry();
  r.register({
    id: "web",
    name: "Web",
    icon: () => null,
    commands: [
      {
        id: "search",
        name: "Search the Web",
        prefix: "??",
        priority: 80,
        fallback: true,
        results: () => [],
      },
    ],
  });
  assert.equal(r.resolve("??league")[0].input, "league");
  assert.equal(r.resolve("??league")[0].command.id, "web.search");
});
test("smart search includes fallback alongside matches", () => {
  const r = new Registry();
  r.register({
    id: "apps",
    name: "Apps",
    icon: () => null,
    commands: [
      {
        id: "search",
        name: "Search apps",
        priority: 75,
        match: (input) => input === "league",
        results: () => [],
      },
    ],
  });
  r.register({
    id: "web",
    name: "Web",
    icon: () => null,
    commands: [
      {
        id: "search",
        name: "Search the web",
        priority: 0,
        fallback: true,
        results: () => [],
      },
    ],
  });
  const resolved = r.resolve("league");
  assert.deepEqual(
    resolved.map(({ command }) => command.id),
    ["apps.search", "web.search"],
  );
});
test("builtin addon catalog is separated and complete", async () => {
  const { addonCatalog } = await import("../src/main/addon-catalog.ts");
  assert.equal(
    addonCatalog.some((addon) => addon.id === "json-formatter"),
    true,
  );
  assert.equal(
    addonCatalog.some((addon) => addon.id === "markdown-editor"),
    true,
  );
  assert.equal(
    addonCatalog.some((addon) => addon.id === "unit-converter"),
    true,
  );
  assert.equal(
    addonCatalog.some((addon) => addon.id === "github"),
    false,
  );
  assert.equal(
    addonCatalog.some((addon) => addon.id === "chatgpt"),
    false,
  );
  assert.equal(
    addonCatalog.some((addon) => addon.id === "vscode"),
    false,
  );
  assert.equal(
    addonCatalog.some((addon) => addon.id === "gideon"),
    false,
  );
  assert.equal(addonCatalog.length >= 18, true);
  assert.equal(
    new Set(addonCatalog.map((addon) => addon.id)).size,
    addonCatalog.length,
  );
});
