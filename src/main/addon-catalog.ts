import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { app } from "electron";
import type { AddonInfo } from "../sdk/index.ts";

export interface AddonManifest {
  id: string;
  name: string;
  version: string;
  description?: string;
  category?: string;
  icon?: string;
  entry?: string;
  view?: string;
  builtin?: boolean;
  defaultInstalled?: boolean;
  enabled?: boolean;
  commands?: AddonInfo["commands"];
}

export function getBuiltinAddonDirectory() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "builtin-addons")
    : path.resolve(process.cwd(), "builtin-addons");
}

export async function readAddonManifest(directory: string) {
  try {
    const manifest = JSON.parse(
      await readFile(path.join(directory, "addon.json"), "utf8"),
    ) as AddonManifest;

    if (!manifest.id || !manifest.name || !manifest.version) {
      return null;
    }

    return manifest;
  } catch {
    return null;
  }
}

export async function discoverBuiltinAddons() {
  const root = getBuiltinAddonDirectory();
  const entries = await readdir(root, { withFileTypes: true });

  const addons = await Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map(async (entry) => {
        const directory = path.join(root, entry.name);
        const manifest = await readAddonManifest(directory);

        if (!manifest || manifest.id !== entry.name) {
          return null;
        }

        return { directory, manifest };
      }),
  );

  return addons.filter(
    (addon): addon is NonNullable<typeof addon> => addon !== null,
  );
}
