import type { IconType } from "react-icons";

export interface ShellJob {
  command: string;
  output: string;
  running: boolean;
  code: number | null;
}

export interface AppInfo {
  id: string;
  name: string;
  icon?: string;
  running: boolean;
  terminable: boolean;
}

export interface AddonInfo {
  id: string;
  name: string;
  version: string;
  enabled: boolean;
  directory: string;
}

export interface Host {
  copy: (text: string) => Promise<void>;
  openUrl: (url: string) => Promise<void>;
  hide: () => Promise<void>;
  settings: {
    getAll: () => Promise<Record<string, unknown>>;
    set: (key: string, value: unknown) => Promise<void>;
  };
  addons: {
    list: () => Promise<AddonInfo[]>;
    install: () => Promise<AddonInfo | null>;
    setEnabled: (id: string, enabled: boolean) => Promise<void>;
    remove: (id: string) => Promise<void>;
  };
  apps: {
    refresh: () => Promise<void>;
    launch: (id: string) => Promise<void>;
    terminate: (id: string) => Promise<void>;
    onUpdate: (listener: (apps: AppInfo[]) => void) => () => void;
  };
  shell: {
    start: (command: string) => Promise<void>;
    stop: () => Promise<void>;
    onUpdate: (listener: (job: ShellJob) => void) => () => void;
  };
}
export interface Context {
  host: Host;
  refresh: () => void;
}
export interface Item {
  key: string;
  title: string;
  subtitle?: string;
  icon?: IconType;
  image?: string;
  run?: () => void | Promise<void>;
  view?: "settings";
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
  match?: (input: string) => boolean;
  results: (input: string, context: Context) => Item[];
}
export interface Extension {
  id: string;
  name: string;
  icon: IconType;
  commands: Command[];
  subscribe?: (host: Host, changed: () => void) => () => void;
}
