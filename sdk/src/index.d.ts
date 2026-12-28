export interface AddonConfigOption {
  id: string;
  label?: string;
  description?: string;
  type: "string" | "number" | "boolean" | "select";
  default?: string | number | boolean;
  options?: { label: string; value: string }[];
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  secret?: boolean;
  multiline?: boolean;
}

export type AddonStreamEvent =
  | { type: "data"; data: unknown }
  | { type: "done"; result?: unknown }
  | { type: "error"; error: string };

export interface AddonResultItem {
  key?: string;
  title: string;
  subtitle?: string;
  image?: string;
  page?: string;
  canRun?: boolean;
}

export interface AddonHost {
  copy(text: string): Promise<void>;
  openUrl(url: string): Promise<void>;
  hide(): Promise<void>;
  notify?(title: string, body: string): Promise<void>;
}

export interface CommandOptions {
  id: string;
  name: string;
  description?: string;
  prefix?: string;
  priority?: number;
  category?: string;
  fallback?: boolean;
  matchEmpty?: boolean;
  hidden?: boolean;
  match?: RegExp | string | ((input: string) => boolean);
  page?: string;

  resolve?(
    input: string,
    host: AddonHost,
  ): AddonResultItem[] | Promise<AddonResultItem[]>;

  execute?(context: {
    input: string;
    itemId?: string;
    host: AddonHost;
    config: AddonConfig;
  }): unknown | Promise<unknown>;

  stream?(context: {
    input: string;
    itemId?: string;
    host: AddonHost;
    config: AddonConfig;
    signal: AbortSignal;
    emit(data: unknown): void;
  }): unknown | Promise<unknown>;
}

export declare class Command {
  constructor(options: CommandOptions);
  readonly id: string;
  readonly name: string;
}

export interface AddonConfig {
  register(options: AddonConfigOption[]): unknown;
  get<T = unknown>(id: string): Promise<T>;
  set(id: string, value: unknown): Promise<void>;
}

export interface AddonOptions {
  name?: string;
}

export declare class Addon {
  constructor(options?: AddonOptions);
  readonly config: AddonConfig;
  readonly host: AddonHost;
  register(command: Command): this;
  start(): this;
}

export interface AddonInfo {
  id: string;
  name: string;
  displayName: string;
  version: string;
  description?: string;
  category?: string;
  icon?: string;
  enabled: boolean;
  installed: boolean;
}

export interface AddonPageSearch {
  value: string;
  setValue(value: string): void;
  onSubmit(handler: (value: string) => void | Promise<void>): () => void;
}

export interface AddonPageHost extends AddonHost {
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
    stream(
      addonId: string,
      commandId: string,
      itemId: string,
      input: string,
      onEvent: (event: AddonStreamEvent) => void,
    ): () => void;
    getConfig(id: string): Promise<Record<string, unknown>>;
    setConfig(id: string, key: string, value: unknown): Promise<void>;
    createTemplate(): Promise<AddonInfo | null>;
    onChanged(listener: () => void): () => void;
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

  screen: {
    pickColor(): Promise<string | null>;
  };

  files: {
    pickTextFile(): Promise<{
      name: string;
      content: string;
    } | null>;
  };
}

export interface AddonPageProps {
  addonId: string;
  addonName: string;
  host: AddonPageHost;
  search: AddonPageSearch;
  footer: HTMLElement | null;
  refresh(): void;
}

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
