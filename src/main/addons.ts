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
import { app, safeStorage, utilityProcess } from "electron";
import { createSecrets } from "./secrets.ts";
import { npmCommand } from "./node-runtime.ts";
import { discoverBuiltinAddons, readAddonManifest } from "./addon-catalog.ts";
import type { AddonInfo, AddonResult, AddonStreamEvent } from "../sdk/index.ts";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";

let esbuildPromise: Promise<typeof import("esbuild")> | undefined;

function getEsbuild() {
  if (!esbuildPromise) {
    if (app.isPackaged && process.platform === "win32") {
      process.env.ESBUILD_BINARY_PATH = path.join(
        process.resourcesPath,
        "esbuild.exe",
      );
    }

    esbuildPromise = import("esbuild");
  }

  return esbuildPromise;
}

const execFileAsync = promisify(execFile);

export function createAddonManager(
  directory: string,
  addonHost: {
    copy(text: string): Promise<void>;
    openUrl(url: string): Promise<void>;
    hide(): Promise<void>;
    notify(title: string, body: string): Promise<void>;
  },
) {
  if (app.isPackaged && process.platform === "win32") {
    process.env.ESBUILD_BINARY_PATH = path.join(
      process.resourcesPath,
      "app.asar.unpacked",
      "node_modules",
      "@esbuild",
      `win32-${process.arch}`,
      "bin",
      "esbuild.exe",
    );
  }

  const root = path.join(directory, "addons");
  const sdkDirectory = app.isPackaged
    ? path.join(process.resourcesPath, "sdk")
    : path.resolve(process.cwd(), "sdk");
  const processes = new Map<string, ReturnType<typeof utilityProcess.fork>>();
  const readyProcesses = new Map<string, Promise<void>>();
  const pending = new Map<string, (value: unknown) => void>();
  interface Stream {
    child?: ReturnType<typeof utilityProcess.fork>;
    send: (event: AddonStreamEvent) => void;
  }
  const streams = new Map<string, Stream>();
  let configWrites: Promise<unknown> = Promise.resolve();

  const runtimeCommands = new Map<string, AddonInfo["commands"]>();
  const runtimeConfig = new Map<string, AddonInfo["config"]>();
  const configDirectory = path.join(directory, "addon-config");

  const readConfig = async (id: string): Promise<Record<string, unknown>> => {
    return readFile(path.join(configDirectory, `${id}.json`), "utf8")
      .then((value) => JSON.parse(value) as Record<string, unknown>)
      .catch(() => ({}));
  };

  const writeConfig = async (id: string, values: Record<string, unknown>) => {
    await mkdir(configDirectory, { recursive: true });
    await writeFile(
      path.join(configDirectory, `${id}.json`),
      JSON.stringify(values, null, 2),
      "utf8",
    );
  };

  const secrets = createSecrets(safeStorage);

  const encryptStoredSecrets = (id: string) => {
    const save = configWrites.then(async () => {
      const values = await readConfig(id);
      let changed = false;
      for (const option of runtimeConfig.get(id) ?? []) {
        const value = values[option.id];
        if (option.secret && secrets.needsSealing(value)) {
          values[option.id] = secrets.seal(value);
          changed = true;
        }
      }
      if (changed) await writeConfig(id, values);
    });
    configWrites = save.catch((error) => console.error(error));
  };

  const getConfigValue = async (id: string, key: string) => {
    const schema = runtimeConfig.get(id)?.find((option) => option.id === key);
    if (!schema) throw new Error(`Unknown addon config option: ${key}`);

    const values = await readConfig(id);
    const value = schema.secret ? secrets.open(values[key]) : values[key];
    return value ?? schema.default;
  };

  const setConfigValue = async (id: string, key: string, value: unknown) => {
    const schema = runtimeConfig.get(id)?.find((option) => option.id === key);
    if (!schema) throw new Error(`Unknown addon config option: ${key}`);

    const valid =
      (schema.type === "string" && typeof value === "string") ||
      (schema.type === "number" &&
        typeof value === "number" &&
        Number.isFinite(value)) ||
      (schema.type === "boolean" && typeof value === "boolean") ||
      (schema.type === "select" &&
        typeof value === "string" &&
        schema.options?.some((option) => option.value === value));

    if (!valid) {
      throw new Error(`Invalid value for addon config option: ${key}`);
    }

    if (
      schema.type === "number" &&
      ((schema.min !== undefined && (value as number) < schema.min) ||
        (schema.max !== undefined && (value as number) > schema.max))
    ) {
      throw new Error(`Value out of range for addon config option: ${key}`);
    }

    const save = configWrites.then(async () => {
      const values = await readConfig(id);
      values[key] = schema.secret ? secrets.seal(value) : value;
      await writeConfig(id, values);
    });
    configWrites = save.catch(() => {});
    await save;
  };

  const getConfig = async (id: string) => {
    const schema = runtimeConfig.get(id) ?? [];
    const values = await readConfig(id);

    return Object.fromEntries(
      schema.map((option) => {
        const stored = values[option.id];
        const value = option.secret ? secrets.open(stored) : stored;
        return [option.id, value ?? option.default];
      }),
    );
  };

  const setConfig = (id: string, key: string, value: unknown) =>
    setConfigValue(id, key, value);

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

    runtimeCommands.delete(id);
    runtimeConfig.delete(id);
  };

  const dispose = () => {
    for (const child of processes.values()) child.kill();
    processes.clear();
    readyProcesses.clear();
    runtimeCommands.clear();
    runtimeConfig.clear();
    pending.clear();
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
        commands?: AddonInfo["commands"];
        config?: AddonInfo["config"];
        event?: AddonStreamEvent;
      }) => {
        if (message.type === "stream-event") {
          const stream = streams.get(message.requestId ?? "");
          if (stream?.child !== child || !message.event) return;
          if (message.event.type !== "data") streams.delete(message.requestId!);
          stream.send(message.event);
          return;
        }

        if (message.type === "host-call") {
          const request = message as {
            type: "host-call";
            requestId: string;
            method: string;
            args: unknown[];
            commands?: AddonInfo["commands"];
            config?: AddonInfo["config"];
          };

          const allowed = new Set([
            "copy",
            "openUrl",
            "hide",
            "configGet",
            "configSet",
          ]);

          if (!allowed.has(request.method)) {
            child.postMessage({
              type: "host-result",
              requestId: request.requestId,
              error: `Unsupported host method: ${request.method}`,
            });
            return;
          }

          void Promise.resolve()
            .then(async () => {
              if (request.method === "configGet") {
                return getConfigValue(id, String(request.args[0]));
              }

              if (request.method === "configSet") {
                await setConfigValue(
                  id,
                  String(request.args[0]),
                  request.args[1],
                );
                return;
              }

              return (
                addonHost[request.method as keyof typeof addonHost] as (
                  ...args: unknown[]
                ) => Promise<void>
              )(...request.args);
            })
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
          runtimeCommands.set(id, message.commands ?? []);
          runtimeConfig.set(id, message.config ?? []);
          encryptStoredSecrets(id);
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

      for (const [streamId, stream] of streams) {
        if (stream.child !== child) continue;
        streams.delete(streamId);
        stream.send({ type: "error", error: "The addon stopped." });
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

      const catalog = await discoverBuiltinAddons();

      for (const { directory: source, manifest } of catalog) {
        const current = await readManifest(path.join(root, manifest.name));
        if (current?.builtin && current.version !== manifest.version) {
          await install(source, {
            builtin: true,
            initialize: false,
            replace: true,
            enabled: current.enabled === true,
          }).catch((error) =>
            console.error(`Could not update ${manifest.name}:`, error),
          );
        }
      }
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

      if (manifest.enabled && manifest.main && !processes.has(manifest.name)) {
        await startProcess(manifest.name, dir, manifest.main);
      } else if (manifest.enabled) {
        await readyProcesses.get(manifest.name);
      }

      addons.push({
        id: manifest.name,
        name: manifest.displayName,
        displayName: manifest.displayName,
        version: manifest.version,
        author: manifest.author,
        enabled: manifest.enabled === true,
        directory: dir,
        main: manifest.main,
        commands: runtimeCommands.get(manifest.name) ?? [],
        config: runtimeConfig.get(manifest.name) ?? [],
        icon: await iconFor(dir, manifest.icon),
        category: manifest.category,
        description: manifest.description,
        builtin: manifest.builtin,
        installed: true,
      });
    }

    return addons.sort((a, b) => a.displayName.localeCompare(b.displayName));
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
      throw new Error(
        "package.json must include name, displayName, and version",
      );
    }

    if (!/^[a-z0-9][a-z0-9._-]*$/i.test(manifest.name)) {
      throw new Error(`Invalid addon ID: ${manifest.name}`);
    }

    const target = path.join(root, manifest.name);

    if (!options.replace && (await readManifest(target))) {
      throw new Error(
        `${manifest.displayName} is already installed. Uninstall it first.`,
      );
    }

    const staging = path.join(root, `.${manifest.name}.installing`);
    const previous = path.join(root, `.${manifest.name}.previous`);

    await rm(staging, { recursive: true, force: true });
    await rm(previous, { recursive: true, force: true });

    try {
      await cp(source, staging, {
        recursive: true,
        filter: (file) => path.basename(file) !== "node_modules",
      });

      await installDependencies(staging);

      await writeFile(
        path.join(staging, "package.json"),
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

      if (!existing) {
        await rm(target, { recursive: true, force: true });
      }

      if (existing) {
        await stopProcess(manifest.name);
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

      return (await list()).find((addon) => addon.id === manifest.name) ?? null;
    } finally {
      await rm(staging, { recursive: true, force: true });
    }
  };

  const installBuiltin = async (id: string) => {
    await ensureBuiltins();

    const addon = (await discoverBuiltinAddons()).find(
      ({ manifest }) => manifest.name === id,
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
        const npm = npmCommand([
          "install",
          "--omit=dev",
          "--no-audit",
          "--no-fund",
        ]);
        await execFileAsync(npm.file, npm.args, {
          cwd: dir,
          env: npm.env,
          shell: npm.shell,
          windowsHide: true,
        });

        await writeFile(markerPath, hash, "utf8");
      }
    }

    await cp(
      sdkDirectory,
      path.join(dir, "node_modules", "@zileriel/command-z"),
      {
        recursive: true,
        force: true,
      },
    );
  };

  const setEnabled = async (id: string, enabled: boolean) => {
    const dir = path.join(root, id);
    const manifest = await readManifest(dir);

    if (!manifest) {
      throw new Error(`Addon is not installed: ${id}`);
    }

    await writeFile(
      path.join(dir, "package.json"),
      JSON.stringify({ ...manifest, enabled }, null, 2),
      "utf8",
    );
    if (!enabled) {
      await stopProcess(id);
    } else if (manifest.main) {
      void startProcess(manifest.name, dir, manifest.main);
    }
  };

  const remove = async (id: string) => {
    await stopProcess(id);
    await rm(path.join(root, id), { recursive: true, force: true });
  };

  const readPage = async (id: string, page?: string) => {
    const dir = path.join(root, id);
    const manifest = await readManifest(dir);
    if (!manifest?.enabled) return null;
    const file = page;
    if (!file) return null;
    try {
      await readFile(path.join(dir, file), "utf8");
    } catch {
      throw new Error(`Addon page not found: ${id}/${file}`);
    }
    try {
      const esbuild = await getEsbuild();

      const compiled = await esbuild.build({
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
        external: ["react", "react/*", "react-dom", "react-dom/*"],
        alias: { "command-z/ui": path.join(sdkDirectory, "src/ui.tsx") },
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
      for (const command of runtimeCommands.get(addon.id) ?? []) {
        if (command.hasResolver) continue;

        const text = input.trim();
        const prefix = command.prefix?.trim();

        if (!text) {
          if (command.hidden) continue;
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
          subtitle: command.description ?? addon.displayName,
          priority: command.priority ?? 82,
          prefix,
          page: command.page,
          fallback: command.fallback === true,
          canRun: command.canRun === true,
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
            page?: string;
            priority?: number;
            prefix?: string;
          };
          const command = (runtimeCommands.get(addon.id) ?? []).find(
            (entry) => entry.id === value.commandId,
          );
          const duplicate = results.findIndex(
            (result) => result.key === `${addon.id}:${value.commandId}`,
          );
          if (duplicate >= 0) results.splice(duplicate, 1);
          results.push({
            addonId: addon.id,
            commandId: value.commandId ?? "addon",
            key: value.key ?? `${addon.id}:${value.commandId ?? "addon"}`,
            title: value.title ?? addon.displayName,
            subtitle: value.subtitle ?? addon.description,
            image: value.image ?? addon.icon,
            page: value.page ?? command?.page,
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

  const startStream = async (
    streamId: string,
    addonId: string,
    commandId: string,
    itemId: string,
    input: string,
    send: Stream["send"],
  ) => {
    const stream: Stream = { send };
    streams.set(streamId, stream);
    await readyProcesses.get(addonId);
    if (streams.get(streamId) !== stream) return;

    const child = processes.get(addonId);
    if (!child) {
      streams.delete(streamId);
      send({ type: "error", error: "The addon is not running." });
      return;
    }
    stream.child = child;
    child.postMessage({
      type: "stream-start",
      requestId: streamId,
      commandId,
      itemId,
      input,
    });
  };

  const cancelStream = (streamId: string) => {
    const stream = streams.get(streamId);
    streams.delete(streamId);
    stream?.child?.postMessage({ type: "stream-cancel", requestId: streamId });
  };

  const catalog = async (): Promise<AddonInfo[]> => {
    await ensureBuiltins();

    const available = await discoverBuiltinAddons();
    const installed = new Map((await list()).map((addon) => [addon.id, addon]));

    const addons = await Promise.all(
      available.map(async ({ directory: source, manifest }) => {
        const current = installed.get(manifest.name);

        return {
          id: manifest.name,
          name: manifest.name,
          displayName: manifest.displayName,
          version: manifest.version,
          author: manifest.author,
          directory: source,
          main: manifest.main,
          commands: current?.commands ?? [],
          config: current?.config ?? [],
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
      ({ manifest }) => manifest.name === id,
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
      path.join(directory, "node_modules", "@zileriel/command-z"),
      {
        recursive: true,
      },
    ).catch(() => {});
    return install(directory);
  };

  return {
    list,
    install,
    installBuiltin,
    setEnabled,
    remove,
    readPage,
    readReadme,
    resolve,
    execute,
    startStream,
    cancelStream,
    catalog,
    createTemplate,
    dispose,
    getConfig,
    setConfig,
  };
}
