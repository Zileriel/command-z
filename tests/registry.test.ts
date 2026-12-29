import { test } from "node:test";
import assert from "node:assert/strict";
import { Registry } from "../src/core/command-registry.ts";
import { calculate } from "../src/extensions/calculator/calculator.ts";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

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
test("every builtin addon is complete", () => {
  const ids = readdirSync("addons", { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  assert.ok(ids.length >= 18);

  for (const id of ids) {
    const dir = path.join("addons", id);
    const manifest = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"));
    assert.equal(manifest.name, id);
    for (const key of ["displayName", "version", "description", "category", "icon", "main"]) {
      assert.equal(typeof manifest[key], "string", `${id}: missing ${key}`);
      assert.ok(manifest[key].trim(), `${id}: empty ${key}`);
    }

    const checkFile = (file: string) => {
      const filePath = path.join(dir, file);
      assert.ok(existsSync(filePath) && statSync(filePath).isFile(), `${id}: ${file}`);
    };
    for (const file of [manifest.icon, manifest.main, "README.md"]) {
      checkFile(file);
    }

    // Commands are registered in source now, not duplicated in the manifest.
    // Validate literal page paths without executing addon code or dependencies.
    const entry = ts.createSourceFile(
      manifest.main,
      readFileSync(path.join(dir, manifest.main), "utf8"),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.JS,
    );
    const visit = (node: ts.Node) => {
      if (
        ts.isPropertyAssignment(node) &&
        (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) &&
        node.name.text === "page" &&
        ts.isStringLiteralLike(node.initializer)
      ) {
        checkFile(node.initializer.text);
      }
      ts.forEachChild(node, visit);
    };
    visit(entry);
  }
});
