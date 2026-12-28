import { contextBridge, ipcRenderer } from "electron";
import type { ShellJob, AppInfo, AddonStreamEvent } from "../sdk/index.ts";

contextBridge.exposeInMainWorld("electronAPI", {
  addons: {
    list: () => ipcRenderer.invoke("addons-list"),
    install: () => ipcRenderer.invoke("addons-install"),
    setEnabled: (id: string, enabled: boolean) =>
      ipcRenderer.invoke("addons-set-enabled", id, enabled),
    remove: (id: string) => ipcRenderer.invoke("addons-remove", id),
    readPage: (id: string, page?: string) =>
      ipcRenderer.invoke("addons-read-page", id, page),
    readReadme: (id: string) => ipcRenderer.invoke("addons-read-readme", id),
    resolve: (input: string) => ipcRenderer.invoke("addons-resolve", input),
    execute: (
      addonId: string,
      commandId: string,
      itemId: string,
      input: string,
    ) =>
      ipcRenderer.invoke("addons-execute", addonId, commandId, itemId, input),
    stream: (
      addonId: string,
      commandId: string,
      itemId: string,
      input: string,
      onEvent: (event: AddonStreamEvent) => void,
    ) => {
      const streamId = crypto.randomUUID();
      const handler = (_: unknown, id: string, event: AddonStreamEvent) => {
        if (id !== streamId) return;
        if (event.type !== "data") {
          ipcRenderer.removeListener("addon-stream-event", handler);
        }
        onEvent(event);
      };
      ipcRenderer.on("addon-stream-event", handler);
      ipcRenderer.send(
        "addon-stream-start",
        streamId,
        addonId,
        commandId,
        itemId,
        input,
      );
      return () => {
        ipcRenderer.removeListener("addon-stream-event", handler);
        ipcRenderer.send("addon-stream-cancel", streamId);
      };
    },
    catalog: () => ipcRenderer.invoke("addons-catalog"),
    createTemplate: () => ipcRenderer.invoke("addons-create-template"),
    onChanged: (listener: () => void) => {
      const handler = () => listener();
      ipcRenderer.on("addons-changed", handler);
      return () => ipcRenderer.removeListener("addons-changed", handler);
    },
    installBuiltin: (id: string) =>
      ipcRenderer.invoke("addons-install-builtin", id),
    getConfig: (id: string) => ipcRenderer.invoke("addons-get-config", id),
    setConfig: (id: string, key: string, value: unknown) =>
      ipcRenderer.invoke("addons-set-config", id, key, value),
  },
  settings: {
    getAll: () => ipcRenderer.invoke("settings-get-all"),
    set: (key: string, value: unknown) =>
      ipcRenderer.invoke("settings-set", key, value),
    startCapture: () => ipcRenderer.invoke("shortcut-capture-start"),
    stopCapture: () => ipcRenderer.invoke("shortcut-capture-stop"),
    onCaptured: (listener: (shortcut: string) => void) => {
      const handler = (_event: unknown, shortcut: string) => listener(shortcut);
      ipcRenderer.on("shortcut-captured", handler);
      return () => ipcRenderer.removeListener("shortcut-captured", handler);
    },
  },
  apps: {
    refresh: () => ipcRenderer.invoke("apps-refresh"),
    launch: (id: string) => ipcRenderer.invoke("app-launch", id),
    launchAdmin: (id: string) => ipcRenderer.invoke("app-launch-admin", id),
    terminate: (id: string) => ipcRenderer.invoke("app-terminate", id),
    uninstall: (id: string) => ipcRenderer.invoke("app-uninstall", id),
    onUpdate: (listener: (apps: AppInfo[]) => void) => {
      const handler = (_event: unknown, apps: AppInfo[]) => listener(apps);
      ipcRenderer.on("apps-update", handler);
      return () => {
        ipcRenderer.removeListener("apps-update", handler);
      };
    },
  },
  shell: {
    start: (command: string, cwd?: string) =>
      ipcRenderer.invoke("shell-start", command, cwd),
    stop: () => ipcRenderer.invoke("shell-stop"),
    write: (text: string) => ipcRenderer.invoke("shell-write", text),
    onUpdate: (listener: (job: ShellJob) => void) => {
      const handler = (_event: unknown, job: ShellJob) => listener(job);
      ipcRenderer.on("shell-update", handler);
      return () => {
        ipcRenderer.removeListener("shell-update", handler);
      };
    },
  },
  screen: {
    pickColor: () => ipcRenderer.invoke("pick-color"),
  },
  files: {
    pickTextFile: () => ipcRenderer.invoke("files-pick-text"),
  },
  copy: (text: string) => ipcRenderer.invoke("copy", text) as Promise<void>,
  openUrl: (url: string) =>
    ipcRenderer.invoke("open-url", url) as Promise<void>,
  hide: () => ipcRenderer.invoke("hide") as Promise<void>,
  onShown: (listener: () => void) => {
    const handler = () => listener();
    ipcRenderer.on("shown", handler);
    return () => {
      ipcRenderer.removeListener("shown", handler);
    };
  },
});
