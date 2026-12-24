import {
  cp,
  mkdir,
  readdir,
  readFile,
  rm,
  writeFile,
  rename,
} from "node:fs/promises";
import path from "node:path";
import { app, utilityProcess } from "electron";
import { build } from "esbuild";
import {
  discoverBuiltinAddons,
  readAddonManifest,
  type AddonManifest,
} from "./addon-catalog.ts";
import type { AddonInfo, AddonResult } from "../sdk/index.ts";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";

const execFileAsync = promisify(execFile);

type Manifest = AddonManifest;

export function createAddonManager(
  directory: string,
  addonHost: {
    copy(text: string): Promise<void>;
    openUrl(url: string): Promise<void>;
    hide(): Promise<void>;
  },
) {
  const root = path.join(directory, "addons");
  const sdkDirectory = app.isPackaged
    ? path.join(process.resourcesPath, "addon-sdk")
    : path.resolve(process.cwd(), "addon-sdk");
  const processes = new Map<string, ReturnType<typeof utilityProcess.fork>>();
  const readyProcesses = new Map<string, Promise<void>>();
  const pending = new Map<string, (value: unknown) => void>();
  let ensureBuiltinsPromise: Promise<void> | undefined;

  const stopProcess = async (id: string) => {
    const child = processes.get(id);
    processes.delete(id);
    readyProcesses.delete(id);
    if (!child) return;
    await new Promise<void>((done) => {
      const timer = setTimeout(done, 2000);
      const finish = () => {
        clearTimeout(timer);
        done();
      };
      child.once("exit", finish);
      if (!child.kill()) finish();
    });
  };

  const dispose = () => {
    for (const child of processes.values()) child.kill();
    processes.clear();
    readyProcesses.clear();
  };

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
        if (message.type === "host-call") {
          const request = message as {
            type: "host-call";
            requestId: string;
            method: keyof typeof addonHost;
            args: unknown[];
          };

          const allowed = new Set(["copy", "openUrl", "hide"]);

          if (!allowed.has(request.method)) {
            child.postMessage({
              type: "host-result",
              requestId: request.requestId,
              error: `Unsupported host method: ${request.method}`,
            });

            return;
          }

          void Promise.resolve()
            .then(() =>
              (
                addonHost[request.method] as (
                  ...args: unknown[]
                ) => Promise<void>
              )(...request.args),
            )
            .then(
              (result) =>
                child.postMessage({
                  type: "host-result",
                  requestId: request.requestId,
                  result,
                }),
              (error) =>
                child.postMessage({
                  type: "host-result",
                  requestId: request.requestId,
                  error: String(error),
                }),
            );

          return;
        }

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

  const migrationFile = path.join(directory, "addon-lifecycle-v2");

  const ensureBuiltins = async () => {
    if (ensureBuiltinsPromise) return ensureBuiltinsPromise;

    ensureBuiltinsPromise = (async () => {
      await mkdir(root, { recursive: true });

      const catalog = await discoverBuiltinAddons();

      for (const { directory: source, manifest } of catalog) {
        const current = await readManifest(path.join(root, manifest.id));
        if (current?.builtin && current.version !== manifest.version) {
          await install(source, {
            builtin: true,
            initialize: false,
            replace: true,
            enabled: current.enabled === true,
          }).catch((error) =>
            console.error(`Could not update ${manifest.id}:`, error),
          );
        }
      }

      const migrated = await readFile(migrationFile, "utf8")
        .then(() => true)
        .catch(() => false);

      if (migrated) return;

      for (const { manifest } of catalog) {
        const installedDir = path.join(root, manifest.id);
        const existing = await readManifest(installedDir);

        if (existing?.builtin && existing.enabled === false) {
          await rm(installedDir, { recursive: true, force: true });
        }
      }

      for (const { directory: source, manifest } of catalog) {
        if (!manifest.defaultInstalled) continue;

        const target = path.join(root, manifest.id);

        if (!(await readManifest(target))) {
          await install(source, { builtin: true, initialize: false });
        }
      }

      await writeFile(migrationFile, "2", "utf8");
    })();

    try {
      await ensureBuiltinsPromise;
    } catch (error) {
      ensureBuiltinsPromise = undefined;
      throw error;
    }
  };

  const readManifest = readAddonManifest;

  const list = async (): Promise<AddonInfo[]> => {
    await ensureBuiltins();
    const names = await readdir(root, { withFileTypes: true });
    const addons: AddonInfo[] = [];
    for (const name of names) {
      if (!name.isDirectory() || name.name.startsWith(".")) continue;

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
        installed: true,
      });
      if (manifest.enabled && manifest.entry && !processes.has(manifest.id)) {
        void startProcess(manifest.id, dir, manifest.entry);
      }
    }
    return addons.sort((a, b) => a.name.localeCompare(b.name));
  };

  const install = async (
    source: string,
    options: {
      builtin?: boolean;
      initialize?: boolean;
      replace?: boolean;
      enabled?: boolean;
    } = {},
  ): Promise<AddonInfo | null> => {
    if (options.initialize !== false) {
      await ensureBuiltins();
    }

    const manifest = await readManifest(source);

    if (!manifest) {
      throw new Error("addon.json must include id, name, and version");
    }

    if (!/^[a-z0-9][a-z0-9._-]*$/i.test(manifest.id)) {
      throw new Error(`Invalid addon ID: ${manifest.id}`);
    }

    const target = path.join(root, manifest.id);

    if (!options.replace && (await readManifest(target))) {
      throw new Error(
        `${manifest.name} is already installed. Uninstall it first.`,
      );
    }

    const staging = path.join(root, `.${manifest.id}.installing`);
    const previous = path.join(root, `.${manifest.id}.previous`);

    await rm(staging, { recursive: true, force: true });
    await rm(previous, { recursive: true, force: true });

    try {
      await cp(source, staging, {
        recursive: true,
        filter: (file) => path.basename(file) !== "node_modules",
      });

      await installDependencies(staging);

      await writeFile(
        path.join(staging, "addon.json"),
        JSON.stringify(
          {
            ...manifest,
            builtin: options.builtin === true,
            enabled: options.enabled ?? true,
          },
          null,
          2,
        ),
        "utf8",
      );

      const existing = await readManifest(target);

      if (existing) {
        await stopProcess(manifest.id);
        await rename(target, previous);
      }

      try {
        await rename(staging, target);
      } catch (error) {
        if (existing) {
          await rename(previous, target);
        }

        throw error;
      }

      await rm(previous, { recursive: true, force: true });

      if (options.initialize === false) {
        return null;
      }

      return (await list()).find((addon) => addon.id === manifest.id) ?? null;
    } finally {
      await rm(staging, { recursive: true, force: true });
    }
  };

  const installBuiltin = async (id: string) => {
    await ensureBuiltins();

    const addon = (await discoverBuiltinAddons()).find(
      ({ manifest }) => manifest.id === id,
    );

    if (!addon) {
      throw new Error(`Unknown catalog addon: ${id}`);
    }

    const existing = await readManifest(path.join(root, id));

    if (existing) {
      return (await list()).find((entry) => entry.id === id) ?? null;
    }

    return install(addon.directory, { builtin: true });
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

    await cp(sdkDirectory, path.join(dir, "node_modules", "command-z-addon"), {
      recursive: true,
      force: true,
    });
  };

  const setEnabled = async (id: string, enabled: boolean) => {
    const dir = path.join(root, id);
    const manifest = await readManifest(dir);

    if (!manifest) {
      throw new Error(`Addon is not installed: ${id}`);
    }

    await writeFile(
      path.join(dir, "addon.json"),
      JSON.stringify({ ...manifest, enabled }, null, 2),
      "utf8",
    );
    if (!enabled) {
      await stopProcess(id);
    } else if (manifest.entry) {
      void startProcess(manifest.id, dir, manifest.entry);
    }
  };

  const remove = async (id: string) => {
    await stopProcess(id);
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
        alias: { "command-z-addon/ui": path.join(sdkDirectory, "src/ui.tsx") },
        loader: { ".woff": "dataurl", ".woff2": "dataurl", ".ttf": "dataurl" },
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
    } catch (error) {
      throw new Error(
        `Could not compile ${id}: ${error instanceof Error ? error.message : error}`,
      );
    }
  };

  const resolve = async (input: string): Promise<AddonResult[]> => {
    const results: AddonResult[] = [];
    for (const addon of (await list()).filter((entry) => entry.enabled)) {
      const manifest = await readManifest(addon.directory);
      if (!manifest) continue;
      for (const command of manifest.commands ?? []) {
        const text = input.trim();
        const prefix = command.prefix?.trim();

        if (!text) {
          if (command.hiddenOnHome) continue;
        } else if (prefix) {
          if (!text.startsWith(prefix)) continue;
        } else {
          const lower = text.toLowerCase();
          const matcher = command.match ? new RegExp(command.match, "i") : null;

          const nameMatches =
            lower.length > 1 &&
            ` ${command.name.toLowerCase()}`.includes(` ${lower}`);

          if (!command.fallback && !nameMatches && !matcher?.test(text)) {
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
          fallback: command.fallback === true,
          canRun: Boolean(manifest.entry && !command.view && !manifest.view),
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
          const duplicate = results.findIndex(
            (result) => result.key === `${addon.id}:${value.commandId}`,
          );
          if (duplicate >= 0) results.splice(duplicate, 1);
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
            fallback: command?.fallback === true,
          });
        }
      }
    }
    const prefixed = results.filter(
      (result) => result.prefix && input.trim().startsWith(result.prefix),
    );
    return (prefixed.length ? prefixed : results).sort(
      (a, b) =>
        Number(a.fallback) - Number(b.fallback) ||
        b.priority - a.priority ||
        a.title.localeCompare(b.title),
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

    const available = await discoverBuiltinAddons();
    const installed = new Map((await list()).map((addon) => [addon.id, addon]));

    const addons = await Promise.all(
      available.map(async ({ directory: source, manifest }) => {
        const current = installed.get(manifest.id);

        return {
          id: manifest.id,
          name: manifest.name,
          version: manifest.version,
          directory: source,
          commands: manifest.commands ?? [],
          view: manifest.view,
          icon: await iconFor(source, manifest.icon),
          category: manifest.category,
          description: manifest.description,
          builtin: true,
          installed: Boolean(current),
          enabled: current?.enabled ?? false,
        };
      }),
    );

    return addons.sort(
      (a, b) =>
        (a.category ?? "").localeCompare(b.category ?? "") ||
        a.name.localeCompare(b.name),
    );
  };

  const readReadme = async (id: string): Promise<string | null> => {
    const installedDirectory = path.join(root, id);
    const installed = await readManifest(installedDirectory);

    if (installed) {
      return readFile(path.join(installedDirectory, "README.md"), "utf8").catch(
        () => null,
      );
    }

    const available = (await discoverBuiltinAddons()).find(
      ({ manifest }) => manifest.id === id,
    );

    if (!available) return null;

    return readFile(path.join(available.directory, "README.md"), "utf8").catch(
      () => null,
    );
  };

  const createTemplate = async (
    directory: string,
  ): Promise<AddonInfo | null> => {
    await mkdir(directory, { recursive: true });
    await cp(
      path.join(
        app.isPackaged ? process.resourcesPath : process.cwd(),
        "examples",
        "hello-addon",
      ),
      directory,
      { recursive: true },
    ).catch(() => {});
    await cp(
      sdkDirectory,
      path.join(directory, "node_modules", "command-z-addon"),
      { recursive: true },
    ).catch(() => {});
    return install(directory);
  };

  return {
    list,
    install,
    installBuiltin,
    setEnabled,
    remove,
    readView,
    readReadme,
    resolve,
    execute,
    catalog,
    createTemplate,
    dispose,
  };
}
