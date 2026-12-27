const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawn } = require("node:child_process");
const { DatabaseSync } = require("node:sqlite");
const { fileURLToPath } = require("node:url");

function getStorageDirectory() {
  switch (process.platform) {
    case "win32":
      return path.join(
        process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"),
        "Code",
        "User",
        "globalStorage",
      );

    case "darwin":
      return path.join(
        os.homedir(),
        "Library",
        "Application Support",
        "Code",
        "User",
        "globalStorage",
      );

    default:
      return path.join(
        process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"),
        "Code",
        "User",
        "globalStorage",
      );
  }
}

function getRecentProjects() {
  const databasePaths = [
    path.join(os.homedir(), ".vscode-shared", "sharedStorage", "state.vscdb"),
    path.join(getStorageDirectory(), "state.vscdb"),
  ];

  let data;

  for (const databasePath of databasePaths) {
    if (!fs.existsSync(databasePath)) {
      continue;
    }

    const database = new DatabaseSync(databasePath, {
      readOnly: true,
    });

    try {
      const row = database
        .prepare(
          `
          SELECT value
          FROM ItemTable
          WHERE key = ?
        `,
        )
        .get("history.recentlyOpenedPathsList");

      if (!row?.value) {
        continue;
      }

      data = JSON.parse(row.value);
      break;
    } finally {
      database.close();
    }
  }

  if (!data) {
    return [];
  }

  const entries = Array.isArray(data.entries) ? data.entries : [];
  const projects = [];
  const seen = new Set();

  for (const entry of entries) {
    let uri;
    let type;

    if (typeof entry.folderUri === "string") {
      uri = entry.folderUri;
      type = "folder";
    } else if (typeof entry.workspace?.configPath === "string") {
      uri = entry.workspace.configPath;
      type = "workspace";
    } else if (
      typeof entry.fileUri === "string" &&
      entry.fileUri.toLowerCase().endsWith(".code-workspace")
    ) {
      uri = entry.fileUri;
      type = "workspace";
    } else {
      continue;
    }

    let projectPath;

    try {
      projectPath = fileURLToPath(uri);
    } catch {
      continue;
    }

    const normalizedPath =
      process.platform === "win32" ? projectPath.toLowerCase() : projectPath;

    if (seen.has(normalizedPath)) {
      continue;
    }

    seen.add(normalizedPath);

    const name =
      type === "workspace"
        ? path.basename(projectPath, ".code-workspace")
        : path.basename(projectPath);

    projects.push({
      name: entry.label || name,
      path: projectPath,
      uri,
      type,
    });
  }

  return projects;
}

function searchProjects(projects, query) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

  if (!terms.length) {
    return projects;
  }

  return projects.filter((project) => {
    const text = `${project.name} ${project.path}`.toLowerCase();

    return terms.every((term) => text.includes(term));
  });
}

function getExecutable(customExecutable) {
  if (customExecutable?.trim()) {
    return customExecutable.trim();
  }

  if (process.platform === "win32") {
    const candidates = [
      path.join(
        process.env.LOCALAPPDATA || "",
        "Programs",
        "Microsoft VS Code",
        "Code.exe",
      ),
      path.join(
        process.env.ProgramFiles || "C:\\Program Files",
        "Microsoft VS Code",
        "Code.exe",
      ),
    ];

    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }

    return "Code.exe";
  }

  if (process.platform === "darwin") {
    const executable =
      "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code";

    if (fs.existsSync(executable)) {
      return executable;
    }
  }

  return "code";
}

function run(executable, args, { windowsHide = true } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      detached: true,
      stdio: "ignore",
      windowsHide,
      shell: false,
    });

    child.once("error", reject);

    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
}

async function openProject(projectPath, config, newWindow) {
  const executable = getExecutable(config.executable);

  const args = [newWindow ? "--new-window" : "--reuse-window", projectPath];

  await run(executable, args);
}

async function revealProject(projectPath) {
  const stat = await fs.promises.stat(projectPath);
  const isDirectory = stat.isDirectory();

  if (process.platform === "win32") {
    const explorer = path.join(
      process.env.SystemRoot || "C:\\Windows",
      "explorer.exe",
    );

    if (isDirectory) {
      await run(explorer, [projectPath], { windowsHide: false });
    } else {
      await run(explorer, [`/select,${projectPath}`], { windowsHide: false });
    }

    return;
  }

  if (process.platform === "darwin") {
    await run("open", isDirectory ? [projectPath] : ["-R", projectPath]);
    return;
  }

  await run("xdg-open", [
    isDirectory ? projectPath : path.dirname(projectPath),
  ]);
}

module.exports = {
  getRecentProjects,
  searchProjects,
  openProject,
  revealProject,
};
