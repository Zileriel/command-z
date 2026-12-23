import { cp, rm, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { utilityProcess } from "electron";
import type { AddonInfo } from "../sdk/index.ts";

interface Manifest {
  id: string;
  name: string;
  version: string;
  entry?: string;
  screen?: string;
  commands?: { id: string; name: string; description?: string; prefix?: string }[];
  enabled?: boolean;
}

export function createAddonManager(directory: string) {
  const root = path.join(directory, "addons");
  const processes = new Map<string, ReturnType<typeof utilityProcess.fork>>();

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
        });
        if (manifest.enabled !== false && manifest.entry && !processes.has(manifest.id)) {
          const entry = path.join(dir, manifest.entry);
          const process = utilityProcess.fork(entry, [], { cwd: dir, stdio: "ignore" });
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
      process.once("exit", () => processes.delete(id));
      processes.set(id, process);
    }
  };

  const remove = async (id: string): Promise<void> => {
    processes.get(id)?.kill();
    processes.delete(id);
    await rm(path.join(root, id), { recursive: true, force: true });
  };

  const readScreen = async (id: string): Promise<string | null> => {
    const dir = path.join(root, id);
    const manifest = JSON.parse(
      await readFile(path.join(dir, "addon.json"), "utf8"),
    ) as Manifest;
    if (!manifest.enabled && manifest.enabled !== undefined) return null;
    if (!manifest.screen) return null;
    return readFile(path.join(dir, manifest.screen), "utf8").catch(() => null);
  };

  return { list, install, setEnabled, remove, readScreen };
}
