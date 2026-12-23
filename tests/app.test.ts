import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseDesktop,
  parseTasklist,
  processName,
} from "../src/main/apps/parse.ts";

test("app and process parsing", () => {
  const file = "[Desktop Entry]\nType=Application\nName=GIMP\nExec=gimp %U";
  assert.deepEqual(parseDesktop(file), { name: "GIMP", exec: "gimp %U" });
  assert.equal(processName("flatpak run org.x"), undefined);
  assert.deepEqual(parseTasklist('"Code.exe","42"'), [
    { pid: 42, command: "Code.exe" },
  ]);
});
