import { app, shell } from "electron";
import { execFile, spawn } from "node:child_process";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import type { AppInfo } from "../../sdk/";
import {
  managedEntries,
  runWindowsUninstaller,
  type Command,
} from "./managed.ts";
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
  launchCommand?: Command;
  uninstallCommand?: Command;
  uninstallLine?: string;
  uninstallable?: boolean;
  owns?: (proc: Proc) => boolean;
}

async function steamEntries(): Promise<Entry[]> {
  const steam =
    platform === "win32"
      ? (
          await exec("powershell.exe", [
            "-NoProfile",
            "-Command",
            "(Get-ItemProperty 'HKCU:\\Software\\Valve\\Steam' -ErrorAction SilentlyContinue).SteamPath",
          ]).catch(() => ({ stdout: "" }))
        ).stdout.trim()
      : platform === "darwin"
        ? path.join(app.getPath("home"), "Library/Application Support/Steam")
        : path.join(app.getPath("home"), ".local/share/Steam");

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
      const executables =
        platform === "win32" ? await find(folder, ".exe") : [];

      const executable =
        executables.find(
          (f) => path.basename(f, ".exe").toLowerCase() === name.toLowerCase(),
        ) ?? executables.find((f) => path.dirname(f) === folder);

      result.push({
        name,
        file: "steam:" + id,
        steamId: id,
        uninstallable: true,
        target: executable,
        iconSource: executable,
        owns:
          platform === "win32" && executable
            ? (p) =>
                path.basename(p.command).toLowerCase() ===
                path.basename(executable).toLowerCase()
            : platform !== "win32"
              ? (p) =>
                  p.command.startsWith(folder + path.sep) ||
                  p.command.startsWith(`"${folder}${path.sep}`)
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
      if (e.name.toLowerCase().endsWith(extension)) return [file];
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
      uninstallable: [
        "/Applications",
        path.join(app.getPath("home"), "Applications"),
      ].includes(path.dirname(file)),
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
      ...(await managedEntries(platform)),
    ].filter((e): e is Entry => !!e);

    const unique = new Map<string, Entry>();

    const normalize = (name: string) =>
      name.toLowerCase().replace(/[^a-z0-9]/g, "");

    for (const entry of found) {
      const target = entry.target?.toLowerCase();

      const existing = [...unique.values()].find(
        (candidate) =>
          (target && candidate.target?.toLowerCase() === target) ||
          normalize(candidate.name) === normalize(entry.name),
      );

      if (!existing) {
        if (
          !entry.file.startsWith("managed:") ||
          entry.target ||
          entry.launchCommand
        ) {
          unique.set(entry.file, entry);
        }

        continue;
      }

      if (
        entry.steamId ||
        entry.uninstallCommand ||
        entry.uninstallLine ||
        entry.uninstallable
      ) {
        existing.steamId = entry.steamId ?? existing.steamId;
        existing.uninstallCommand =
          entry.uninstallCommand ?? existing.uninstallCommand;
        existing.uninstallLine = entry.uninstallLine ?? existing.uninstallLine;
        existing.uninstallable = true;
        existing.launchCommand = existing.launchCommand ?? entry.launchCommand;
        existing.target = existing.target ?? entry.target;
        existing.iconSource = existing.iconSource ?? entry.iconSource;
        existing.owns = existing.owns ?? entry.owns;
      }
    }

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
          uninstallable: !!e.uninstallable,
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

    if (entry.launchCommand) {
      const [command, ...args] = entry.launchCommand;

      spawn(command, args, {
        detached: true,
        stdio: "ignore",
      })
        .on("error", (error) => console.error(error))
        .unref();

      return;
    }

    if (
      platform === "win32" &&
      entry.file.startsWith("managed:") &&
      entry.target
    ) {
      const error = await shell.openPath(entry.target);
      if (error) throw new Error(error);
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

    if (entry.uninstallCommand) {
      const [command, ...args] = entry.uninstallCommand;
      await exec(command, args, { windowsHide: true });
      return;
    }

    if (platform === "win32" && entry.uninstallLine) {
      await runWindowsUninstaller(entry.uninstallLine);
      return;
    }

    if (platform === "darwin" && entry.uninstallable) {
      await shell.trashItem(entry.file);
      return;
    }

    throw new Error("No supported uninstaller for this application");
  };

  return { list, launch, launchAdmin, terminate, uninstall };
}
