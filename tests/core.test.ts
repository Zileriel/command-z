import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate } from "../src/core/calculator.ts";
import { Registry } from "../src/core/registry.ts";
import { builtins } from "../src/core/builtins.ts";

const r = new Registry();
builtins.forEach((c) => r.register(c));
const top = (s: string) => r.resolve(s)[0]?.command.id;

test("detection and prefixes", () => {
  assert.equal(top("2+2"), "calc");
  assert.equal(top("hestiq.com"), "url");
  assert.equal(top("npm run dev"), "shell");
  assert.equal(top("league"), "web");
  assert.equal(r.resolve("> whoami")[0].input, "whoami");
});
test("calculator", () => {
  assert.equal(calculate("2+3*4"), 14);
  assert.equal(calculate("process.exit()"), null);
});
