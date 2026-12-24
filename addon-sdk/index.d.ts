export interface AddonManifest {
  id: string;
  name: string;
  version: string;
  description?: string;
  icon?: string;
  entry?: string;
  view?: string;
}

export interface AddonResultItem {
  key?: string;
  title: string;
  subtitle?: string;
  image?: string;
  view?: string;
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
  view?: string;
  resolve?: (input: string) => Promise<AddonResultItem[]> | AddonResultItem[];
  execute?: (context: {
    input: string;
    itemId?: string;
  }) => Promise<unknown> | unknown;
}

export function defineAddon(
  manifest: AddonManifest,
  commands: AddonCommand[],
): void;

export interface AddonViewProps {
  addonId: string;
  addonName: string;
  host: unknown;
  refresh: () => void;
  search: AddonViewSearch;
}

export interface AddonViewSearch {
  value: string;

  setValue(value: string): void;

  onSubmit(handler: (value: string) => void | Promise<void>): () => void;
}
