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
