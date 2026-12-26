import { app, shell } from "electron";
import { execFile, spawn } from "node:child_process";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import type { AppInfo } from "../../sdk/";
import {
  parseDesktop,
  parsePs,
  parseTasklist,
  processName,
  type Proc,
} from "./parse.ts";

const exec = promisify(execFile);
const { platform, env } = process;

interface Entry {
  name: string;
  file: string;
  iconSource?: string;
  target?: string;
  steamId?: string;
  owns?: (proc: Proc) => boolean;
}

async function steamEntries(): Promise<Entry[]> {
  if (platform !== "win32") return [];

  const script =
    "(Get-ItemProperty 'HKCU:\\Software\\Valve\\Steam' -ErrorAction SilentlyContinue).SteamPath";
  const { stdout } = await exec("powershell.exe", [
    "-NoProfile",
    "-Command",
    script,
  ]);
  const steam = stdout.trim();
  if (!steam) return [];

  const libraryFile = await readFile(
    path.join(steam, "steamapps", "libraryfolders.vdf"),
    "utf8",
  ).catch(() => "");

  const libraries = [
    steam,
    ...Array.from(libraryFile.matchAll(/"path"\s+"([^"]+)"/g), (match) =>
      match[1].replace(/\\\\/g, "\\"),
    ),
  ];

  const result: Entry[] = [];

  for (const library of new Set(libraries)) {
    const dir = path.join(library, "steamapps");
    const files = await readdir(dir).catch(() => []);

    for (const file of files.filter((f) => /^appmanifest_\d+\.acf$/.test(f))) {
      const manifest = await readFile(path.join(dir, file), "utf8").catch(
        () => "",
      );
      const id = manifest.match(/"appid"\s+"(\d+)"/)?.[1];
      const name = manifest.match(/"name"\s+"([^"]+)"/)?.[1];
      const installDir = manifest.match(/"installdir"\s+"([^"]+)"/)?.[1];

      if (!id || !name || !installDir) continue;

      const folder = path.join(dir, "common", installDir);
      const executables = await find(folder, ".exe");
      const executable =
        executables.find(
          (f) => path.basename(f, ".exe").toLowerCase() === name.toLowerCase(),
        ) ?? executables.find((f) => path.dirname(f) === folder);

      result.push({
        name,
        file: "steam:" + id,
        steamId: id,
        iconSource: executable,
        owns: executable
          ? (p) =>
              path.basename(p.command).toLowerCase() ===
              path.basename(executable).toLowerCase()
          : undefined,
      });
    }
  }

  return result;
}

function roots(): string[] {
  const home = app.getPath("home");
  if (platform === "win32") {
    return [env.APPDATA, env.ProgramData]
      .filter((d): d is string => !!d)
      .map((d) => path.join(d, "Microsoft/Windows/Start Menu/Programs"));
  }
  if (platform === "darwin") {
    return [
      "/Applications",
      "/System/Applications",
      path.join(home, "Applications"),
    ];
  }
  const shared = (env.XDG_DATA_DIRS || "/usr/local/share:/usr/share").split(
    ":",
  );
  return [path.join(home, ".local/share"), ...shared].map((d) =>
    path.join(d, "applications"),
  );
}

async function find(dir: string, extension: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const nested = await Promise.all(
    entries.map(async (e) => {
      const file = path.join(dir, e.name);
      if (e.name.endsWith(extension)) return [file];
      return e.isDirectory() ? find(file, extension) : [];
    }),
  );
  return nested.flat();
}

async function read(file: string): Promise<Entry | null> {
  if (platform === "win32") {
    const name = path.basename(file, ".lnk");
    if (/uninstall/i.test(name)) return null;
    let target = "";
    let iconSource = file;
    try {
      const link = shell.readShortcutLink(file);
      target = link.target;
      iconSource = link.target || link.icon || file;
    } catch {}
    const executable = path.win32.basename(target).toLowerCase();
    const owns = executable.endsWith(".exe")
      ? (p: Proc) => path.win32.basename(p.command).toLowerCase() === executable
      : undefined;
    return { name, file, iconSource, target, owns };
  }
  if (platform === "darwin") {
    const prefix = `${file}/Contents/MacOS/`;
    return {
      name: path.basename(file, ".app"),
      file,
      owns: (p) => p.command.startsWith(prefix),
    };
  }
  const data = parseDesktop(await readFile(file, "utf8").catch(() => ""));
  if (!data) return null;
  const bin = processName(data.exec);
  const owns = bin
    ? (p: Proc) => path.basename(p.command.split(" ")[0]) === bin
    : undefined;
  let iconSource: string | undefined;
  if (data.icon) {
    if (data.icon.startsWith("/")) iconSource = data.icon;
    else {
      const candidates = [
        path.join("/usr/share/pixmaps", `${data.icon}.png`),
        path.join("/usr/share/pixmaps", `${data.icon}.svg`),
        path.join("/usr/share/icons/hicolor/256x256/apps", `${data.icon}.png`),
        path.join("/usr/share/icons/hicolor/128x128/apps", `${data.icon}.png`),
        path.join("/usr/share/icons/hicolor/64x64/apps", `${data.icon}.png`),
      ];
      for (const candidate of candidates) {
        if (
          await stat(candidate)
            .then(() => true)
            .catch(() => false)
        ) {
          iconSource = candidate;
          break;
        }
      }
    }
  }
  return { name: data.name, file, iconSource, owns };
}

async function processes(): Promise<Proc[]> {
  const options = { maxBuffer: 10 * 1024 * 1024, windowsHide: true };
  if (platform === "win32") {
    return parseTasklist(
      (await exec("tasklist", ["/fo", "csv", "/nh"], options)).stdout,
    );
  }
  const args =
    platform === "darwin" ? ["-axo", "pid=,comm="] : ["-eo", "pid=,args="];
  return parsePs((await exec("ps", args, options)).stdout);
}

export function createAppManager() {
  let entries = new Map<string, Entry>();
  const icons = new Map<string, string>();

  const list = async (): Promise<AppInfo[]> => {
    const extension =
      platform === "win32"
        ? ".lnk"
        : platform === "darwin"
          ? ".app"
          : ".desktop";
    const files = (
      await Promise.all(roots().map((r) => find(r, extension)))
    ).flat();
    const found = [
      ...(await Promise.all(files.map(read))),
      ...(await steamEntries().catch(() => [])),
    ].filter((e): e is Entry => !!e);
    const unique = new Map<string, Entry>();
    for (const entry of found)
      if (!unique.has(entry.name)) unique.set(entry.name, entry);
    entries = new Map([...unique.values()].map((e) => [e.file, e]));
    const running = await processes().catch(() => []);
    return Promise.all(
      [...entries.values()].map(async (e) => {
        if (!icons.has(e.file)) {
          const source = e.iconSource ?? e.file;
          const exists =
            platform === "linux"
              ? await stat(source)
                  .then(() => true)
                  .catch(() => false)
              : true;
          const image = exists
            ? await app.getFileIcon(source, { size: "large" }).catch(() => null)
            : null;
          if (image) icons.set(e.file, image.toDataURL());
        }
        return {
          id: e.file,
          name: e.name,
          icon: icons.get(e.file),
          running: !!e.owns && running.some(e.owns),
          terminable: !!e.owns,
          uninstallable: platform === "win32" || !!e.steamId,
        };
      }),
    );
  };

  const launch = async (id: string) => {
    const entry = entries.get(id);
    if (!entry) return;

    if (entry.steamId) {
      await shell.openExternal("steam://run/" + entry.steamId);
      return;
    }

    if (platform === "linux") {
      spawn("gio", ["launch", id], { detached: true, stdio: "ignore" })
        .on("error", (error) => console.error(error))
        .unref();
      return;
    }
    const error = await shell.openPath(id);
    if (error) throw new Error(error);
  };

  const launchAdmin = async (id: string) => {
    const entry = entries.get(id);
    if (!entry) return;
    if (platform === "win32" && entry.target) {
      const target = entry.target.replace(/'/g, "''");
      spawn(
        "powershell.exe",
        [
          "-NoLogo",
          "-NoProfile",
          "-Command",
          `Start-Process -FilePath '${target}' -Verb RunAs`,
        ],
        { detached: true, windowsHide: true, stdio: "ignore" },
      ).unref();
      return;
    }
    await launch(id);
  };

  const terminate = async (id: string) => {
    const owns = entries.get(id)?.owns;
    if (!owns) return;
    for (const { pid } of (await processes()).filter(owns)) {
      try {
        if (platform === "win32")
          await exec("taskkill", ["/pid", String(pid), "/t", "/f"], {
            windowsHide: true,
          });
        else process.kill(pid, "SIGKILL");
      } catch (error) {
        console.error(error);
      }
    }
  };

  const uninstall = async (id: string) => {
    const entry = entries.get(id);
    if (!entry) throw new Error("Application not found");

    if (entry.steamId) {
      await shell.openExternal("steam://uninstall/" + entry.steamId);
      return;
    }

    if (platform !== "win32") {
      throw new Error("Uninstall unavailable");
    }

    await exec(
      "winget",
      ["uninstall", "--name", entry.name, "--exact", "--interactive"],
      { windowsHide: true },
    );
  };

  return { list, launch, launchAdmin, terminate, uninstall };
}
