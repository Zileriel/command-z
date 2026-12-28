import { existsSync } from "node:fs";
import path from "node:path";
import { app } from "electron";

const windows = process.platform === "win32";

function runtime() {
  const root = app.isPackaged
    ? path.join(process.resourcesPath, "node")
    : path.resolve(process.cwd(), "vendor", "node");
  const binDir = windows ? root : path.join(root, "bin");
  const node = path.join(binDir, windows ? "node.exe" : "node");
  const npmCli = path.join(
    root,
    ...(windows ? [] : ["lib"]),
    "node_modules/npm/bin/npm-cli.js",
  );
  return existsSync(node) && existsSync(npmCli)
    ? { binDir, node, npmCli }
    : undefined;
}

function pathKey(env: NodeJS.ProcessEnv) {
  return Object.keys(env).find((key) => key.toUpperCase() === "PATH") ?? "PATH";
}

export function appendNodeToPath() {
  const found = runtime();
  if (!found) return;
  const key = pathKey(process.env);
  process.env[key] = [process.env[key], found.binDir]
    .filter(Boolean)
    .join(path.delimiter);
}

export function npmCommand(args: string[]) {
  const found = runtime();
  if (!found) {
    return {
      file: windows ? "npm.cmd" : "npm",
      args,
      shell: windows,
      env: process.env,
    };
  }
  const env = { ...process.env };
  const key = pathKey(env);
  env[key] = [found.binDir, env[key]].filter(Boolean).join(path.delimiter);
  return { file: found.node, args: [found.npmCli, ...args], shell: false, env };
}
