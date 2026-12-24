export interface AppInfo {
  id: string;
  name: string;
  icon?: string;
  running: boolean;
  terminable: boolean;
}

export interface ShellJob {
  command: string;
  output: string;
  running: boolean;
  code: number | null;
  shell: string;
  cwd: string;
  history: string[];
}

export interface AddonInfo {
  id: string;
  name: string;
  version: string;
  description?: string;
  category?: string;
  icon?: string;
  enabled: boolean;
  installed: boolean;
}

export interface AddonHost {
  copy(text: string): Promise<void>;
  openUrl(url: string): Promise<void>;
  hide(): Promise<void>;

  settings: {
    getAll(): Promise<Record<string, unknown>>;
    set(key: string, value: unknown): Promise<void>;
    startCapture(): Promise<void>;
    stopCapture(): Promise<void>;
    onCaptured(listener: (shortcut: string) => void): () => void;
  };

  addons: {
    list(): Promise<AddonInfo[]>;
    catalog(): Promise<AddonInfo[]>;
    install(): Promise<AddonInfo | null>;
    installBuiltin(id: string): Promise<AddonInfo | null>;
    setEnabled(id: string, enabled: boolean): Promise<void>;
    remove(id: string): Promise<void>;
    readReadme(id: string): Promise<string | null>;
    execute(
      addonId: string,
      commandId: string,
      itemId: string,
      input: string,
    ): Promise<unknown>;
    createTemplate(): Promise<AddonInfo | null>;
    onChanged(listener: () => void): () => void;
    openBrowser(): void;
  };

  apps: {
    refresh(): Promise<void>;
    launch(id: string): Promise<void>;
    launchAdmin(id: string): Promise<void>;
    terminate(id: string): Promise<void>;
    onUpdate(listener: (apps: AppInfo[]) => void): () => void;
  };

  shell: {
    start(command: string, cwd?: string): Promise<void>;
    stop(): Promise<void>;
    write(text: string): Promise<void>;
    onUpdate(listener: (job: ShellJob) => void): () => void;
  };

  files: {
    pickTextFile(): Promise<{
      name: string;
      content: string;
    } | null>;
  };
}

export interface AddonViewSearch {
  value: string;
  setValue(value: string): void;

  onSubmit(handler: (value: string) => void | Promise<void>): () => void;
}

export interface AddonViewProps {
  addonId: string;
  addonName: string;
  host: AddonHost;
  search: AddonViewSearch;
  refresh(): void;
}

export interface AddonManifest {
  id: string;
  name: string;
  version: string;
  description?: string;
  category?: string;
  icon?: string;
  entry?: string;
  view?: string;
  defaultInstalled?: boolean;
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
  fallback?: boolean;
  matchEmpty?: boolean;
  hiddenOnHome?: boolean;
  placement?: "results" | "footer";
  match?: RegExp | string | ((input: string) => boolean);
  view?: string;

  resolve?(
    input: string,
    host: Pick<AddonHost, "copy" | "openUrl" | "hide">,
  ): AddonResultItem[] | Promise<AddonResultItem[]>;

  execute?(context: {
    input: string;
    itemId?: string;
    host: Pick<AddonHost, "copy" | "openUrl" | "hide">;
  }): unknown | Promise<unknown>;
}

export function defineAddon(
  manifest: AddonManifest,
  commands: AddonCommand[],
): void;
