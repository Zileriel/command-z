export interface AddonManifest {
  id: string;
  name: string;
  version: string;
  description?: string;
  icon?: string;
  entry?: string;
  screen?: string;
}

export interface AddonResultItem {
  key?: string;
  title: string;
  subtitle?: string;
  image?: string;
  screen?: string;
  canRun?: boolean;
}

export interface AddonCommand {
  id: string;
  name: string;
  description?: string;
  prefix?: string;
  priority?: number;
  category?: string;
  match?: RegExp | string | ((input: string) => boolean);
  screen?: string;
  resolve?: (input: string) => Promise<AddonResultItem[]> | AddonResultItem[];
  execute?: (context: { input: string; itemId?: string }) => Promise<unknown> | unknown;
}

export function defineAddon(
  manifest: AddonManifest,
  commands: AddonCommand[],
): void;

export type AddonReactComponent = (
  props: Record<string, unknown>,
) => unknown;

export interface AddonViewProps {
  addonId: string;
  addonName: string;
  host: unknown;
  refresh: () => void;
}

export function createAddonView(
  view: (props: AddonViewProps) => unknown,
): void;

export function defineView(
  view: (props: AddonViewProps) => unknown,
): void;
