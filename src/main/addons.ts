import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { app, utilityProcess } from "electron";
import { build } from "esbuild";
import type { AddonInfo, AddonResult } from "../sdk/index.ts";
import { addonCatalog } from "./addon-catalog.ts";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";

const execFileAsync = promisify(execFile);

interface Manifest {
  id: string;
  name: string;
  version: string;
  entry?: string;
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
    view?: string;
  }[];
}

export function createAddonManager(directory: string) {
  const root = path.join(directory, "addons");
  const processes = new Map<string, ReturnType<typeof utilityProcess.fork>>();
  const readyProcesses = new Map<string, Promise<void>>();
  const pending = new Map<string, (value: unknown) => void>();
  let ensureBuiltinsPromise: Promise<void> | undefined;

  const startProcess = (
    id: string,
    dir: string,
    entry: string,
  ): Promise<void> => {
    const existing = processes.get(id);
    if (existing) {
      return readyProcesses.get(id) ?? Promise.resolve();
    }

    let resolveReady!: () => void;
    const readyPromise = new Promise<void>((resolve) => {
      resolveReady = resolve;
    });

    readyProcesses.set(id, readyPromise);

    const child = utilityProcess.fork(path.join(dir, entry), [], {
      cwd: dir,
      stdio: "ignore",
    });

    const readyTimeout = setTimeout(resolveReady, 1500);

    child.on(
      "message",
      (message: {
        type?: string;
        requestId?: string;
        results?: unknown[];
        result?: unknown;
      }) => {
        if (message.type === "addon-ready") {
          clearTimeout(readyTimeout);
          resolveReady();
          return;
        }

        if (message.requestId && pending.has(message.requestId)) {
          pending.get(message.requestId)?.(message.results ?? message.result);
          pending.delete(message.requestId);
        }
      },
    );

    child.once("exit", () => {
      clearTimeout(readyTimeout);
      resolveReady();

      if (processes.get(id) === child) processes.delete(id);
      if (readyProcesses.get(id) === readyPromise) {
        readyProcesses.delete(id);
      }
    });

    processes.set(id, child);
    return readyPromise;
  };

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
        await cp(source, dir, {
          recursive: true,
          force: true,
          filter: (sourcePath) => path.basename(sourcePath) !== "node_modules",
        });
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
        await installDependencies(dir);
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
        view: manifest.view,
        icon: await iconFor(dir, manifest.icon),
        category: manifest.category,
        description: manifest.description,
        builtin: manifest.builtin,
      });
      if (manifest.enabled && manifest.entry && !processes.has(manifest.id)) {
        void startProcess(manifest.id, dir, manifest.entry);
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
    await installDependencies(dir);
    await writeFile(
      path.join(dir, "addon.json"),
      JSON.stringify({ ...manifest, enabled: true }, null, 2),
      "utf8",
    );
    return (await list()).find((addon) => addon.id === manifest.id) ?? null;
  };

  const installDependencies = async (dir: string) => {
    const packagePath = path.join(dir, "package.json");

    const packageContent = await readFile(packagePath, "utf8").catch(
      () => null,
    );

    if (packageContent) {
      const hash = createHash("sha256").update(packageContent).digest("hex");

      const markerPath = path.join(dir, ".command-z-dependencies");

      const installedHash = await readFile(markerPath, "utf8").catch(() => "");

      if (installedHash !== hash) {
        await execFileAsync(
          process.platform === "win32" ? "npm.cmd" : "npm",
          ["install", "--omit=dev", "--no-audit", "--no-fund"],
          {
            cwd: dir,
            shell: process.platform === "win32",
            windowsHide: true,
          },
        );

        await writeFile(markerPath, hash, "utf8");
      }
    }

    await cp(
      path.resolve(process.cwd(), "addon-sdk"),
      path.join(dir, "node_modules", "command-z-addon"),
      {
        recursive: true,
        force: true,
      },
    );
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
      const child = processes.get(id);
      processes.delete(id);
      readyProcesses.delete(id);
      child?.kill();
    } else if (manifest.entry) {
      void startProcess(manifest.id, dir, manifest.entry);
    }
  };

  const remove = async (id: string) => {
    const child = processes.get(id);
    processes.delete(id);
    readyProcesses.delete(id);
    child?.kill();
    await rm(path.join(root, id), { recursive: true, force: true });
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
      const compiled = await build({
        absWorkingDir: dir,
        entryPoints: [path.join(dir, file)],
        bundle: true,
        format: "cjs",
        platform: "browser",
        write: false,
        outdir: path.join(dir, ".compiled"),
        jsx: "transform",
        jsxFactory: "React.createElement",
        jsxFragment: "React.Fragment",
        target: "es2022",
        external: ["react", "react/*"],
        nodePaths: [path.join(dir, "node_modules")],
      });
      const js = compiled.outputFiles.find(
        (file) => !file.path.endsWith(".css"),
      )?.text;

      const css = compiled.outputFiles.find((file) =>
        file.path.endsWith(".css"),
      )?.text;

      if (!js) return null;
      if (!css) return js;

      const styleId = `addon-style-${id}`;

      return `
  ${js}

  (() => {
    const id = ${JSON.stringify(styleId)};
    let style = document.getElementById(id);

    if (!style) {
      style = document.createElement("style");
      style.id = id;
      document.head.appendChild(style);
    }

    style.textContent = ${JSON.stringify(css)};
  })();
`;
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
        if (manifest.entry) continue;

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
          view: command.view ?? manifest.view,
          canRun: false,
          image: addon.icon,
        });
      }
      const process = processes.get(addon.id);
      if (process) {
        await readyProcesses.get(addon.id);
        if (processes.get(addon.id) !== process) continue;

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
            view?: string;
            priority?: number;
            prefix?: string;
          };
          const command = manifest.commands?.find(
            (entry) => entry.id === value.commandId,
          );
          results.push({
            addonId: addon.id,
            commandId: value.commandId ?? "addon",
            key: value.key ?? `${addon.id}:addon`,
            title: value.title ?? addon.name,
            subtitle: value.subtitle ?? addon.description,
            image: value.image ?? addon.icon,
            view: value.view ?? command?.view ?? manifest.view,
            priority: value.priority ?? command?.priority ?? 82,
            prefix: value.prefix ?? command?.prefix,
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

    await readyProcesses.get(addonId);
    if (processes.get(addonId) !== process) return undefined;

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
    readView,
    resolve,
    execute,
    catalog,
    createTemplate,
  };
}
