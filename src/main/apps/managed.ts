import { exec as execCallback, execFile } from "node:child_process";
import { access, readdir } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import type { Proc } from "./parse.ts";

const exec = promisify(execCallback);
const execFileAsync = promisify(execFile);

export type Command = [string, ...string[]];

interface ManagedEntry {
  name: string;
  file: string;
  target?: string;
  iconSource?: string;
  launchCommand?: Command;
  uninstallCommand?: Command;
  uninstallLine?: string;
  uninstallable: boolean;
  owns?: (proc: Proc) => boolean;
}

const exists = (file: string) =>
  access(file)
    .then(() => true)
    .catch(() => false);

async function output(command: string, args: string[]) {
  return execFileAsync(command, args)
    .then(({ stdout }) => stdout)
    .catch(() => "");
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

interface RegistryEntry {
  PSPath: string;
  DisplayName: string;
  DisplayIcon?: string;
  InstallLocation?: string;
  UninstallString: string;
}

async function resolveWindowsTarget(
  entry: RegistryEntry,
): Promise<string | undefined> {
  const icon = entry.DisplayIcon?.match(
    /^"([^"]+)"|^(.+?\.exe)(?:,\s*-?\d+)?$/i,
  );

  const iconPath = icon?.[1] ?? icon?.[2];

  if (
    iconPath &&
    path.win32.extname(iconPath).toLowerCase() === ".exe" &&
    (await exists(iconPath))
  ) {
    return iconPath;
  }

  if (!entry.InstallLocation) return undefined;

  const files = await readdir(entry.InstallLocation).catch(() => []);
  const executables = files.filter(
    (file) => path.extname(file).toLowerCase() === ".exe",
  );

  const matching = executables.find(
    (file) =>
      normalize(path.basename(file, ".exe")) === normalize(entry.DisplayName),
  );

  const executable =
    matching ?? (executables.length === 1 ? executables[0] : undefined);

  return executable ? path.join(entry.InstallLocation, executable) : undefined;
}

async function windowsEntries(): Promise<ManagedEntry[]> {
  const script = `
    $roots = @(
      'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
      'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
      'HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'
    )

    $items = @(Get-ItemProperty $roots -ErrorAction SilentlyContinue |
      Where-Object {
        $_.DisplayName -and
        $_.UninstallString -and
        $_.SystemComponent -ne 1 -and
        !$_.ParentKeyName
      } |
      Select-Object PSPath, DisplayName, DisplayIcon,
        InstallLocation, UninstallString)

    ConvertTo-Json -InputObject $items -Compress
  `;

  const json = await output("powershell.exe", [
    "-NoProfile",
    "-NonInteractive",
    "-Command",
    script,
  ]);

  if (!json.trim()) return [];

  const records = JSON.parse(json) as RegistryEntry[];

  return Promise.all(
    records.map(async (record) => {
      const target = await resolveWindowsTarget(record);
      const executable = target
        ? path.win32.basename(target).toLowerCase()
        : undefined;

      return {
        name: record.DisplayName,
        file: `managed:registry:${record.PSPath}`,
        target,
        iconSource: target,
        uninstallLine: record.UninstallString,
        uninstallable: true,
        owns: executable
          ? (proc: Proc) =>
              path.win32.basename(proc.command).toLowerCase() === executable
          : undefined,
      };
    }),
  );
}

export async function runWindowsUninstaller(command: string) {
  if (/msiexec(?:\.exe)?/i.test(command)) {
    command = command.replace(/\/I(?=\s*\{)/i, "/X");
  }

  await exec(command, {
    windowsHide: true,
    maxBuffer: 10 * 1024 * 1024,
  });
}

async function flatpakEntries(): Promise<ManagedEntry[]> {
  const [installed, running] = await Promise.all([
    output("flatpak", ["list", "--app", "--columns=application,name"]),
    output("flatpak", ["ps", "--columns=application,pid"]),
  ]);

  const processes = new Map<string, Set<number>>();

  for (const line of running.split("\n")) {
    const [id, pid] = line.trim().split(/\s+/);
    if (!id || !Number.isInteger(Number(pid))) continue;

    const pids = processes.get(id) ?? new Set<number>();
    pids.add(Number(pid));
    processes.set(id, pids);
  }

  return installed
    .split("\n")
    .map((line) => line.split("\t"))
    .filter(([id]) => !!id?.trim())
    .map(([id, name]) => ({
      name: name?.trim() || id.trim(),
      file: `managed:flatpak:${id.trim()}`,
      launchCommand: ["flatpak", "run", id.trim()] as Command,
      uninstallCommand: [
        "flatpak",
        "uninstall",
        "--noninteractive",
        id.trim(),
      ] as Command,
      uninstallable: true,
      owns: (proc: Proc) => processes.get(id.trim())?.has(proc.pid) ?? false,
    }));
}

async function snapEntries(): Promise<ManagedEntry[]> {
  const installed = await output("snap", ["list"]);
  const result: ManagedEntry[] = [];

  for (const line of installed.split("\n").slice(1)) {
    const name = line.trim().split(/\s+/)[0];

    if (!name || !(await exists(`/snap/bin/${name}`))) continue;

    result.push({
      name,
      file: `managed:snap:${name}`,
      launchCommand: ["snap", "run", name],
      uninstallCommand: ["snap", "remove", name],
      uninstallable: true,
      owns: (proc) =>
        proc.command.startsWith(`/snap/${name}/`) ||
        proc.command.startsWith(`/var/lib/snapd/snap/${name}/`),
    });
  }

  return result;
}

async function brewEntries(): Promise<ManagedEntry[]> {
  const json = await output("brew", [
    "info",
    "--cask",
    "--installed",
    "--json=v2",
  ]);

  if (!json.trim()) return [];

  const data = JSON.parse(json) as {
    casks?: {
      token: string;
      name: string[];
      artifacts: {
        app?: (string | { target?: string })[];
      }[];
    }[];
  };

  const result: ManagedEntry[] = [];

  for (const cask of data.casks ?? []) {
    const artifact = cask.artifacts.find((item) => item.app)?.app;
    const source = artifact?.[0];

    if (typeof source !== "string") continue;

    const options = artifact?.[1];
    const destination =
      typeof options === "object" ? options.target : undefined;

    const target = path.resolve("/Applications", destination ?? source);

    result.push({
      name: cask.name[0] ?? cask.token,
      file: `managed:brew:${cask.token}`,
      target: (await exists(target)) ? target : undefined,
      uninstallCommand: ["brew", "uninstall", "--cask", cask.token],
      uninstallable: true,
      owns: (proc) => proc.command.startsWith(`${target}/Contents/MacOS/`),
    });
  }

  return result;
}

export async function managedEntries(
  platform: NodeJS.Platform,
): Promise<ManagedEntry[]> {
  try {
    switch (platform) {
      case "win32":
        return await windowsEntries();

      case "linux":
        return (await Promise.all([flatpakEntries(), snapEntries()])).flat();

      case "darwin":
        return await brewEntries();

      default:
        return [];
    }
  } catch (error) {
    console.error("Failed to discover managed applications:", error);
    return [];
  }
}
