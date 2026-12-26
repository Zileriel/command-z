import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { app } from "electron";

export interface AddonManifest {
  name: string;
  version: string;
  displayName: string;
  description?: string;
  author?: string;
  category?: string;
  icon?: string;
  main?: string;
  builtin?: boolean;
  defaultInstalled?: boolean;
  enabled?: boolean;
}

export function getBuiltinAddonDirectory() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "builtin-addons")
    : path.resolve(process.cwd(), "builtin-addons");
}

export async function readAddonManifest(directory: string) {
  try {
    const manifest = JSON.parse(
      await readFile(path.join(directory, "package.json"), "utf8"),
    ) as AddonManifest;

    if (
      !manifest.name ||
      !manifest.version ||
      !manifest.displayName ||
      !/^[a-z0-9][a-z0-9._-]*$/i.test(manifest.name)
    ) {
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

        if (!manifest) {
          console.warn(
            `[Addons] Skipping "${entry.name}": invalid or missing package.json`,
          );

          return null;
        }

        if (manifest.name !== entry.name) {
          console.warn(
            `[Addons] Skipping "${entry.name}": package name "${manifest.name}" must match folder name`,
          );

          return null;
        }

        return { directory, manifest };
      }),
  );

  return addons.filter(
    (addon): addon is NonNullable<typeof addon> => addon !== null,
  );
}
