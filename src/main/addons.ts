import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { app, utilityProcess } from "electron";
import { transform } from "esbuild";
import type { AddonInfo, AddonResult } from "../sdk/index.ts";
import { addonCatalog } from "./addon-catalog.ts";

interface Manifest {
  id: string;
  name: string;
  version: string;
  entry?: string;
  screen?: string;
  view?: string;
  icon?: string;
  description?: string;
  category?: string;
  builtin?: boolean;
  enabled?: boolean;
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
}

export function createAddonManager(directory: string) {
  const root = path.join(directory, "addons");
  const processes = new Map<string, ReturnType<typeof utilityProcess.fork>>();
  const pending = new Map<string, (value: unknown) => void>();
  let ensureBuiltinsPromise: Promise<void> | undefined;

  const iconFor = async (dir: string, icon?: string) => {
    if (!icon) return undefined;
    if (/^(data:|https?:|file:)/i.test(icon)) return icon;
    const source = path.isAbsolute(icon) ? icon : path.join(dir, icon);
    if (/\.(svg|png|jpe?g|webp)$/i.test(source)) {
      try {
        const data = await readFile(source);
        const type = /\.svg$/i.test(source)
          ? "image/svg+xml"
          : /\.png$/i.test(source)
            ? "image/png"
            : /\.jpe?g$/i.test(source)
              ? "image/jpeg"
              : "image/webp";
        return `data:${type};base64,${data.toString("base64")}`;
      } catch {}
    }
    try {
      return (await app.getFileIcon(source)).toDataURL();
    } catch {
      return undefined;
    }
  };

  const ensureBuiltins = async () => {
    if (ensureBuiltinsPromise) return ensureBuiltinsPromise;
    ensureBuiltinsPromise = (async () => {
      await mkdir(root, { recursive: true });
      for (const obsolete of [
        "dev-tools",
        "text-tools",
        "image-tools",
        "design-tools",
        "app-launchers",
        "github",
        "chatgpt",
        "vscode",
        "gideon",
      ]) {
        await rm(path.join(root, obsolete), {
          recursive: true,
          force: true,
        }).catch(() => {});
      }
      for (const item of addonCatalog) {
        const dir = path.join(root, item.id);
        const manifestPath = path.join(dir, "addon.json");
        let enabled = false;
        try {
          const existing = JSON.parse(
            await readFile(manifestPath, "utf8"),
          ) as Manifest;
          enabled = existing.enabled === true;
        } catch {}
        await mkdir(dir, { recursive: true });
        const source = path.resolve(process.cwd(), "builtin-addons", item.id);
        await cp(source, dir, { recursive: true, force: false }).catch(
          () => {},
        );
        await writeFile(
          manifestPath,
          JSON.stringify(
            {
              ...item,
              view: "view.tsx",
              enabled,
              builtin: true,
            },
            null,
            2,
          ),
          "utf8",
        );
      }
    })();
    await ensureBuiltinsPromise;
  };

  const readManifest = async (dir: string) => {
    try {
      return JSON.parse(
        await readFile(path.join(dir, "addon.json"), "utf8"),
      ) as Manifest;
    } catch {
      return null;
    }
  };

  const list = async (): Promise<AddonInfo[]> => {
    await ensureBuiltins();
    const names = await readdir(root, { withFileTypes: true });
    const addons: AddonInfo[] = [];
    for (const name of names) {
      if (!name.isDirectory()) continue;
      const dir = path.join(root, name.name);
      const manifest = await readManifest(dir);
      if (!manifest) continue;
      addons.push({
        id: manifest.id,
        name: manifest.name,
        version: manifest.version,
        enabled: manifest.enabled === true,
        directory: dir,
        commands: manifest.commands ?? [],
        screen: manifest.screen,
        view: manifest.view,
        icon: await iconFor(dir, manifest.icon),
        category: manifest.category,
        description: manifest.description,
        builtin: manifest.builtin,
      });
      if (manifest.enabled && manifest.entry && !processes.has(manifest.id)) {
        const process = utilityProcess.fork(
          path.join(dir, manifest.entry),
          [],
          { cwd: dir, stdio: "ignore" },
        );
        process.on(
          "message",
          (message: {
            requestId?: string;
            results?: unknown[];
            result?: unknown;
          }) => {
            if (message.requestId && pending.has(message.requestId)) {
              pending.get(message.requestId)?.(
                (message as { results?: unknown[] }).results ?? message.result,
              );
              pending.delete(message.requestId);
            }
          },
        );
        process.once("exit", () => processes.delete(manifest.id));
        processes.set(manifest.id, process);
      }
    }
    return addons.sort((a, b) => a.name.localeCompare(b.name));
  };

  const install = async (source: string): Promise<AddonInfo | null> => {
    await mkdir(root, { recursive: true });
    const manifest = await readManifest(source);
    if (!manifest?.id || !manifest.name || !manifest.version) {
      throw new Error("addon.json must include id, name, and version");
    }
    const dir = path.join(root, manifest.id);
    await rm(dir, { recursive: true, force: true });
    await cp(source, dir, { recursive: true });
    await cp(
      path.resolve(process.cwd(), "addon-sdk"),
      path.join(dir, "node_modules", "command-z-addon"),
      { recursive: true },
    ).catch(() => {});
    await writeFile(
      path.join(dir, "addon.json"),
      JSON.stringify({ ...manifest, enabled: true }, null, 2),
      "utf8",
    );
    return (await list()).find((addon) => addon.id === manifest.id) ?? null;
  };

  const setEnabled = async (id: string, enabled: boolean) => {
    const dir = path.join(root, id);
    const manifest = await readManifest(dir);
    if (!manifest) return;
    await writeFile(
      path.join(dir, "addon.json"),
      JSON.stringify({ ...manifest, enabled }, null, 2),
      "utf8",
    );
    if (!enabled) {
      processes.get(id)?.kill();
      processes.delete(id);
    } else if (manifest.entry) {
      const process = utilityProcess.fork(path.join(dir, manifest.entry), [], {
        cwd: dir,
        stdio: "ignore",
      });
      process.once("exit", () => processes.delete(id));
      processes.set(id, process);
    }
  };

  const remove = async (id: string) => {
    processes.get(id)?.kill();
    processes.delete(id);
    await rm(path.join(root, id), { recursive: true, force: true });
  };

  const readScreen = async (id: string, screen?: string) => {
    const dir = path.join(root, id);
    const manifest = await readManifest(dir);
    if (!manifest?.enabled) return null;
    const file = screen ?? manifest.screen;
    if (!file) return null;
    const html = await readFile(path.join(dir, file), "utf8").catch(() => null);
    if (!html) return null;
    const normalized = html.replace(
      "</head>",
      `<style>html,body{margin:0!important;width:100%!important;height:100%!important;background:transparent!important;overflow:hidden!important;color-scheme:dark!important}*{scrollbar-width:thin!important;scrollbar-color:#ffffff38 transparent!important}*::-webkit-scrollbar{width:8px!important;height:8px!important}*::-webkit-scrollbar-thumb{border:2px solid transparent!important;border-radius:999px!important;background:#ffffff38!important;background-clip:padding-box!important}</style></head>`,
    );
    return normalized;
  };

  const readView = async (id: string, view?: string) => {
    const dir = path.join(root, id);
    const manifest = await readManifest(dir);
    if (!manifest?.enabled) return null;
    const file = view ?? manifest.view;
    if (!file) return null;
    const source = await readFile(path.join(dir, file), "utf8").catch(
      () => null,
    );
    if (!source) return null;
    try {
      const compiled = await transform(source, {
        loader: "tsx",
        format: "cjs",
        jsx: "transform",
        jsxFactory: "React.createElement",
        jsxFragment: "React.Fragment",
        target: "es2022",
      });
      return compiled.code;
    } catch {
      return null;
    }
  };

  const resolve = async (input: string): Promise<AddonResult[]> => {
    const results: AddonResult[] = [];
    for (const addon of (await list()).filter((entry) => entry.enabled)) {
      const manifest = await readManifest(addon.directory);
      if (!manifest) continue;
      for (const command of manifest.commands ?? []) {
        const prefix = command.prefix?.trim();
        const text = input.trim();
        if (text && prefix && !text.startsWith(prefix)) continue;
        if (text && !prefix) {
          const matcher = command.match ? new RegExp(command.match, "i") : null;
          if (
            !command.name.toLowerCase().includes(text.toLowerCase()) &&
            !command.description?.toLowerCase().includes(text.toLowerCase()) &&
            !matcher?.test(text)
          ) {
            continue;
          }
        }
        results.push({
          addonId: addon.id,
          commandId: command.id,
          key: `${addon.id}:${command.id}`,
          title: command.name,
          subtitle: command.description ?? addon.name,
          priority: command.priority ?? 82,
          prefix,
          view: command.screen ?? manifest.screen,
          canRun: false,
          image: addon.icon,
        });
      }
      const process = processes.get(addon.id);
      if (process) {
        const requestId = `${addon.id}:${Date.now()}:${Math.random()}`;
        const dynamic = await new Promise<unknown[]>((resolveRequest) => {
          pending.set(requestId, (value) => resolveRequest(value as unknown[]));
          process.postMessage({ type: "resolve", requestId, input });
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
          results.push({
            addonId: addon.id,
            commandId: value.commandId ?? "addon",
            key: value.key ?? `${addon.id}:addon`,
            title: value.title ?? addon.name,
            subtitle: value.subtitle ?? addon.description,
            image: value.image ?? addon.icon,
            view: value.screen,
            priority: 82,
            canRun: true,
          });
        }
      }
    }
    return results.sort(
      (a, b) => b.priority - a.priority || a.title.localeCompare(b.title),
    );
  };

  const execute = async (
    addonId: string,
    commandId: string,
    itemId: string,
    input: string,
  ) => {
    const process = processes.get(addonId);
    if (!process) return undefined;
    const requestId = `${addonId}:${Date.now()}:${Math.random()}`;
    return new Promise<unknown>((resolveRequest) => {
      pending.set(requestId, (value) => resolveRequest(value));
      process.postMessage({
        type: "execute",
        requestId,
        commandId,
        itemId,
        input,
      });
      setTimeout(() => {
        if (pending.delete(requestId)) resolveRequest(undefined);
      }, 1000);
    });
  };

  const catalog = async (): Promise<AddonInfo[]> => {
    await ensureBuiltins();
    const addons = await list();
    return addons
      .filter((addon) => addon.builtin)
      .sort(
        (a, b) =>
          (a.category ?? "").localeCompare(b.category ?? "") ||
          a.name.localeCompare(b.name),
      );
  };

  const createTemplate = async (
    directory: string,
  ): Promise<AddonInfo | null> => {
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
    readView,
    resolve,
    execute,
    catalog,
    createTemplate,
  };
}
