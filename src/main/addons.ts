import { cp, rm, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { app, utilityProcess } from "electron";
import type { AddonInfo, AddonResult } from "../sdk/index.ts";

interface Manifest {
  id: string;
  name: string;
  version: string;
  entry?: string;
  screen?: string;
  icon?: string;
  description?: string;
  commands?: {
    id: string;
    name: string;
    description?: string;
    prefix?: string;
    priority?: number;
    category?: string;
    match?: string;
    screen?: string;
  }[];
  enabled?: boolean;
}

export function createAddonManager(directory: string) {
  const root = path.join(directory, "addons");
  const processes = new Map<string, ReturnType<typeof utilityProcess.fork>>();
  const pending = new Map<string, (value: unknown) => void>();
  const resolveIcon = async (addonDirectory: string, icon?: string) => {
    if (!icon) return undefined;
    if (/^(data:|https?:|file:)/i.test(icon)) return icon;
    const source = path.isAbsolute(icon)
      ? icon
      : path.join(addonDirectory, icon);
    try {
      const image = await app.getFileIcon(source);
      return image.toDataURL();
    } catch {
      return undefined;
    }
  };

  const list = async (): Promise<AddonInfo[]> => {
    await mkdir(root, { recursive: true });
    const names = await readdir(root, { withFileTypes: true });
    const addons: AddonInfo[] = [];
    for (const name of names) {
      if (!name.isDirectory()) continue;
      const dir = path.join(root, name.name);
      try {
        const manifest = JSON.parse(
          await readFile(path.join(dir, "addon.json"), "utf8"),
        ) as Manifest & { enabled?: boolean };
        addons.push({
          id: manifest.id,
          name: manifest.name,
          version: manifest.version,
          enabled: manifest.enabled !== false,
          directory: dir,
          commands: manifest.commands ?? [],
          screen: manifest.screen,
          icon: await resolveIcon(dir, manifest.icon),
        });
        if (manifest.enabled !== false && manifest.entry && !processes.has(manifest.id)) {
          const entry = path.join(dir, manifest.entry);
          const process = utilityProcess.fork(entry, [], { cwd: dir, stdio: "ignore" });
          process.on("message", (message: { type?: string; requestId?: string; results?: unknown[]; result?: unknown }) => {
            if (message.requestId && pending.has(message.requestId)) {
              pending.get(message.requestId)?.(message.results ?? message.result);
              pending.delete(message.requestId);
            }
          });
          process.once("exit", () => processes.delete(manifest.id));
          processes.set(manifest.id, process);
        }
      } catch {}
    }
    return addons.sort((a, b) => a.name.localeCompare(b.name));
  };

  const install = async (source: string): Promise<AddonInfo | null> => {
    await mkdir(root, { recursive: true });
    let manifest: Manifest;
    try {
      manifest = JSON.parse(
        await readFile(path.join(source, "addon.json"), "utf8"),
      ) as Manifest;
    } catch {
      throw new Error("The selected folder does not contain addon.json");
    }
    if (!manifest.id || !manifest.name || !manifest.version) {
      throw new Error("addon.json must include id, name, and version");
    }
    const dir = path.join(root, manifest.id);
    await rm(dir, { recursive: true, force: true });
    await cp(source, dir, { recursive: true });
    const sdkSource = path.resolve(process.cwd(), "addon-sdk");
    await cp(sdkSource, path.join(dir, "node_modules", "command-z-addon"), {
      recursive: true,
    }).catch(() => {});
    const file = path.join(dir, "addon.json");
    await writeFile(
      file,
      JSON.stringify({ ...manifest, enabled: true }, null, 2),
      "utf8",
    );
    return {
      id: manifest.id,
      name: manifest.name,
      version: manifest.version,
      enabled: true,
      directory: dir,
      commands: manifest.commands ?? [],
      screen: manifest.screen,
      icon: manifest.icon,
    };
  };

  const setEnabled = async (id: string, enabled: boolean): Promise<void> => {
    const dir = path.join(root, id);
    const file = path.join(dir, "addon.json");
    const manifest = JSON.parse(await readFile(file, "utf8")) as Manifest & {
      enabled?: boolean;
    };
    await writeFile(
      file,
      JSON.stringify({ ...manifest, enabled }, null, 2),
      "utf8",
    );
    if (!enabled) {
      processes.get(id)?.kill();
      processes.delete(id);
    } else if (manifest.entry) {
      const process = utilityProcess.fork(
        path.join(dir, manifest.entry),
        [],
        { cwd: dir, stdio: "ignore" },
      );
      process.on("message", (message: { requestId?: string; results?: unknown[]; result?: unknown }) => {
        if (message.requestId && pending.has(message.requestId)) {
          pending.get(message.requestId)?.(message.results ?? message.result);
          pending.delete(message.requestId);
        }
      });
      process.once("exit", () => processes.delete(id));
      processes.set(id, process);
    }
  };

  const remove = async (id: string): Promise<void> => {
    processes.get(id)?.kill();
    processes.delete(id);
    await rm(path.join(root, id), { recursive: true, force: true });
  };

  const readScreen = async (id: string, screen?: string): Promise<string | null> => {
    const dir = path.join(root, id);
    const manifest = JSON.parse(
      await readFile(path.join(dir, "addon.json"), "utf8"),
    ) as Manifest;
    if (!manifest.enabled && manifest.enabled !== undefined) return null;
    const file = screen ?? manifest.screen;
    if (!file) return null;
    return readFile(path.join(dir, file), "utf8").catch(() => null);
  };

  const resolve = async (input: string): Promise<AddonResult[]> => {
    const addons = await list();
    const results: AddonResult[] = [];
    const text = input.trim();
    for (const addon of addons) {
      if (!addon.enabled) continue;
      const manifest = JSON.parse(
        await readFile(path.join(addon.directory, "addon.json"), "utf8").catch(() => "{}"),
      ) as Manifest;
      for (const command of manifest.commands ?? []) {
        const prefix = command.prefix?.trim();
        if (text && prefix) {
          if (!text.startsWith(prefix)) continue;
        } else if (text && !prefix) {
          if (typeof command.match === "string") {
            if (!new RegExp(command.match, "i").test(text) &&
                !command.name.toLowerCase().includes(text.toLowerCase())) continue;
          } else if (
            !command.name.toLowerCase().includes(text.toLowerCase()) &&
            !command.description?.toLowerCase().includes(text.toLowerCase())
          ) {
            continue;
          }
        }
        const stripped = prefix && text.startsWith(prefix)
          ? text.slice(prefix.length).trim()
          : text;
        results.push({
          addonId: addon.id,
          commandId: command.id,
          key: `${addon.id}:${command.id}`,
          title: command.name,
          subtitle: command.description ?? addon.name,
          priority: command.priority ?? 50,
          prefix,
          screen: command.screen,
          canRun: !!manifest.entry,
          image: addon.icon,
        });
      }
      const process = processes.get(addon.id);
      if (process) {
        const requestId = `${addon.id}:${Date.now()}:${Math.random()}`;
        const dynamic = await new Promise<unknown[]>((resolveRequest) => {
          pending.set(requestId, (value) => resolveRequest(value as unknown[]));
          process.postMessage({
            type: "resolve",
            requestId,
            input: text,
          });
          setTimeout(() => {
            if (pending.delete(requestId)) resolveRequest([]);
          }, 150);
        });
        for (const item of dynamic) {
          if (!item || typeof item !== "object") continue;
          const value = item as {
            commandId?: string;
            key?: string;
            title?: string;
            subtitle?: string;
            image?: string;
            screen?: string;
          };
          const command = manifest.commands?.find((entry) => entry.id === value.commandId);
          results.push({
            addonId: addon.id,
            commandId: value.commandId ?? "addon",
            key: value.key ?? `${addon.id}:${value.commandId ?? "addon"}`,
            title: value.title ?? command?.name ?? addon.name,
            subtitle: value.subtitle ?? command?.description ?? addon.name,
            image: value.image ?? addon.icon,
            screen: value.screen,
            priority: command?.priority ?? 50,
            prefix: command?.prefix,
            canRun: true,
          });
        }
      }
    }
    return results.sort((a, b) =>
      b.priority - a.priority ||
      a.title.localeCompare(b.title),
    );
  };

  const execute = async (
    addonId: string,
    commandId: string,
    itemId: string,
    input: string,
  ): Promise<void> => {
    const process = processes.get(addonId);
    if (!process) return;
    const requestId = `${addonId}:${Date.now()}:${Math.random()}`;
    await new Promise<void>((resolveRequest) => {
      pending.set(requestId, () => resolveRequest());
      process.postMessage({
        type: "execute",
        requestId,
        commandId,
        itemId,
        input,
      });
      setTimeout(() => {
        if (pending.delete(requestId)) resolveRequest();
      }, 1000);
    });
  };

  const createTemplate = async (directory: string): Promise<AddonInfo | null> => {
    await mkdir(directory, { recursive: true });
    await cp(
      path.resolve(process.cwd(), "examples", "hello-addon"),
      directory,
      { recursive: true },
    ).catch(() => {});
    await cp(
      path.resolve(process.cwd(), "addon-sdk"),
      path.join(directory, "node_modules", "command-z-addon"),
      { recursive: true },
    ).catch(() => {});
    return install(directory);
  };

  return {
    list,
    install,
    setEnabled,
    remove,
    readScreen,
    resolve,
    execute,
    createTemplate,
  };
}
