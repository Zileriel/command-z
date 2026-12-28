import type { ReactNode } from "react";
import type { IconType } from "react-icons";

export interface ShellJob {
  command: string;
  output: string;
  running: boolean;
  code: number | null;
  shell: string;
  cwd: string;
  history: string[];
}

export interface AppInfo {
  id: string;
  name: string;
  icon?: string;
  running: boolean;
  terminable: boolean;
  uninstallable: boolean;
}

export interface AddonConfigOption {
  id: string;
  label: string;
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

export interface AddonCommandInfo {
  id: string;
  name: string;
  description?: string;
  prefix?: string;
  priority?: number;
  category?: string;
  match?: string;
  page?: string;
  fallback?: boolean;
  matchEmpty?: boolean;
  hidden?: boolean;
  canRun?: boolean;
  hasResolver?: boolean;
}

export interface AddonInfo {
  id: string;
  name: string;
  displayName: string;
  version: string;
  author?: string;
  enabled: boolean;
  directory: string;
  main?: string;
  commands: AddonCommandInfo[];
  config: AddonConfigOption[];
  icon?: string;
  category?: string;
  description?: string;
  builtin?: boolean;
  installed: boolean;
  readme?: string;
}

export interface AddonResult {
  addonId: string;
  commandId: string;
  key: string;
  title: string;
  subtitle?: string;
  image?: string;
  page?: string;
  priority: number;
  prefix?: string;
  canRun: boolean;
  fallback?: boolean;
}

export interface Host {
  copy: (text: string) => Promise<void>;
  openUrl: (url: string) => Promise<void>;
  hide: () => Promise<void>;
  settings: {
    getAll: () => Promise<Record<string, unknown>>;
    set: (key: string, value: unknown) => Promise<void>;
    startCapture: () => Promise<void>;
    stopCapture: () => Promise<void>;
    onCaptured: (listener: (shortcut: string) => void) => () => void;
  };
  addons: {
    list: () => Promise<AddonInfo[]>;
    install: () => Promise<AddonInfo | null>;
    setEnabled: (id: string, enabled: boolean) => Promise<void>;
    remove: (id: string) => Promise<void>;
    readPage: (id: string, page?: string) => Promise<string | null>;
    resolve: (input: string) => Promise<AddonResult[]>;
    execute: (
      addonId: string,
      commandId: string,
      itemId: string,
      input: string,
    ) => Promise<unknown>;
    stream: (
      addonId: string,
      commandId: string,
      itemId: string,
      input: string,
      onEvent: (event: AddonStreamEvent) => void,
    ) => () => void;
    catalog: () => Promise<AddonInfo[]>;
    createTemplate: () => Promise<AddonInfo | null>;
    onChanged: (listener: () => void) => () => void;
    installBuiltin: (id: string) => Promise<AddonInfo | null>;
    readReadme: (id: string) => Promise<string | null>;
    getConfig: (id: string) => Promise<Record<string, unknown>>;
    setConfig: (id: string, key: string, value: unknown) => Promise<void>;
  };
  apps: {
    refresh: () => Promise<void>;
    launch: (id: string) => Promise<void>;
    launchAdmin: (id: string) => Promise<void>;
    terminate: (id: string) => Promise<void>;
    uninstall: (id: string) => Promise<void>;
    onUpdate: (listener: (apps: AppInfo[]) => void) => () => void;
  };
  shell: {
    start: (command: string, cwd?: string) => Promise<void>;
    stop: () => Promise<void>;
    write: (text: string) => Promise<void>;
    onUpdate: (listener: (job: ShellJob) => void) => () => void;
  };
  screen: {
    pickColor: () => Promise<string | null>;
  };
  files: {
    pickTextFile: () => Promise<{
      name: string;
      content: string;
    } | null>;
  };
}
export interface PageSearch {
  value: string;
  setValue: (value: string) => void;

  onSubmit: (handler: (value: string) => void | Promise<void>) => () => void;
}

export interface Context {
  host: Host;
  refresh: () => void;
  search?: PageSearch;
  footer?: HTMLElement | null;
}
export interface Item {
  key: string;
  title: string;
  subtitle?: string;
  icon?: IconType;
  image?: string;
  run?: () => void | Promise<void>;
  prefix?: string;
  commandId?: string;
  priority?: number;
  fallback?: boolean;
}
export interface Command {
  id: string;
  name: string;
  category?: string;
  icon?: IconType;
  priority: number;
  prefix?: string;
  fallback?: boolean;
  matchEmpty?: boolean;
  hidden?: boolean;
  match?: (input: string) => boolean;
  results: (input: string, context: Context) => Item[];
  page?: (input: string, context: Context) => ReactNode;
}
export interface Extension {
  id: string;
  name: string;
  icon: IconType;
  commands: Command[];
  subscribe?: (host: Host, changed: () => void) => () => void;
}
