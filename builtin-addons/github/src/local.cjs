const { execFile, spawn } = require("node:child_process");
const { existsSync } = require("node:fs");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

const cloning = new Set();

function cloneRoot(configured) {
  const base = os.homedir();
  const value = configured.trim().replace(/^~(?=$|[\\/])/, os.homedir());
  return path.resolve(base, value || "repos");
}

async function remoteName(dir) {
  const config = await fs
    .readFile(path.join(dir, ".git", "config"), "utf8")
    .catch(() => "");
  return config.match(
    /url\s*=.*github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?\s*$/m,
  )?.[1];
}

async function folders(dir) {
  const entries = await fs
    .readdir(dir, { withFileTypes: true })
    .catch(() => []);
  return entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => path.join(dir, entry.name));
}

async function scan(root) {
  const found = [];
  const visit = async (dir, depth) => {
    if (existsSync(path.join(dir, ".git"))) {
      const remote = await remoteName(dir);
      found.push({
        path: dir,
        fullName: remote,
        name: remote ?? path.relative(root, dir),
      });
    } else if (depth < 2) {
      for (const child of await folders(dir)) await visit(child, depth + 1);
    }
  };
  for (const child of await folders(root)) await visit(child, 1);
  return found;
}

async function clone(fullName, { root, token }) {
  const parts = String(fullName).split("/");
  const safe = (part) =>
    /^[\w.-]+$/.test(part) && part !== "." && part !== "..";
  if (parts.length !== 2 || !parts.every(safe))
    throw new Error("Invalid repository name.");

  const target = path.join(root, ...parts);
  if (existsSync(target)) throw new Error(`Folder already exists: ${target}`);
  if (cloning.has(fullName))
    throw new Error("This repository is already being cloned.");
  cloning.add(fullName);

  let temporary;
  try {
    await fs.mkdir(path.dirname(target), { recursive: true });
    temporary = await fs.mkdtemp(path.join(path.dirname(target), ".cloning-"));
    const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
    if (token) {
      Object.assign(env, {
        GIT_CONFIG_COUNT: "1",
        GIT_CONFIG_KEY_0: "http.https://github.com/.extraheader",
        GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${token}`).toString("base64")}`,
      });
    }
    await new Promise((resolve, reject) => {
      execFile(
        "git",
        ["clone", "--quiet", `https://github.com/${fullName}.git`, temporary],
        {
          env,
          windowsHide: true,
          timeout: 600_000,
          maxBuffer: 10 * 1024 * 1024,
        },
        (error, _stdout, stderr) => {
          if (!error) return resolve();
          if (error.code === "ENOENT")
            return reject(new Error("Git is not installed or not on PATH."));
          reject(new Error(stderr.trim() || "Clone failed or timed out."));
        },
      );
    });
    await fs.rename(temporary, target);
    return target;
  } finally {
    cloning.delete(fullName);
    if (temporary) await fs.rm(temporary, { recursive: true, force: true });
  }
}

function launch(file, args, windowsHide = true) {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, {
      detached: true,
      stdio: "ignore",
      windowsHide,
    });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
}

function editorCommand(configured, dir) {
  const custom = configured.trim();
  if (process.platform === "darwin") {
    if (custom) return ["open", ["-a", custom, dir]];
    const app = ["Visual Studio Code", "Cursor", "Zed"].find((name) =>
      existsSync(`/Applications/${name}.app`),
    );
    if (app) return ["open", ["-a", app, dir]];
  } else if (custom) {
    return [custom, [dir]];
  } else if (process.platform === "win32") {
    const bases = [
      path.join(process.env.LOCALAPPDATA || "", "Programs"),
      process.env.ProgramFiles || "C:\\Program Files",
    ];
    const names = [
      ["Microsoft VS Code", "Code.exe"],
      ["cursor", "Cursor.exe"],
    ];
    for (const name of names)
      for (const base of bases) {
        const file = path.join(base, ...name);
        if (existsSync(file)) return [file, [dir]];
      }
  } else {
    const paths = (process.env.PATH || "").split(path.delimiter);
    const found = ["code", "cursor", "codium", "zed"].find((name) =>
      paths.some((entry) => existsSync(path.join(entry, name))),
    );
    if (found) return [found, [dir]];
  }
  throw new Error("No code editor found. Set one in the addon settings.");
}

async function openEditor(dir, configured) {
  await launch(...editorCommand(configured, dir));
}

async function reveal(dir) {
  if (process.platform === "win32") return launch("explorer.exe", [dir], false);
  await launch(process.platform === "darwin" ? "open" : "xdg-open", [dir]);
}

module.exports = { cloneRoot, scan, clone, cloning, openEditor, reveal };
