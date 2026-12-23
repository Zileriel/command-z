import { contextBridge, ipcRenderer } from "electron";
import type { ShellJob, AppInfo } from "../sdk/index.ts";

contextBridge.exposeInMainWorld("electronAPI", {
  addons: {
    list: () => ipcRenderer.invoke("addons-list"),
    install: () => ipcRenderer.invoke("addons-install"),
    setEnabled: (id: string, enabled: boolean) =>
      ipcRenderer.invoke("addons-set-enabled", id, enabled),
    remove: (id: string) => ipcRenderer.invoke("addons-remove", id),
  },
  settings: {
    getAll: () => ipcRenderer.invoke("settings-get-all"),
    set: (key: string, value: unknown) =>
      ipcRenderer.invoke("settings-set", key, value),
  },
  apps: {
    refresh: () => ipcRenderer.invoke("apps-refresh"),
    launch: (id: string) => ipcRenderer.invoke("app-launch", id),
    terminate: (id: string) => ipcRenderer.invoke("app-terminate", id),
    onUpdate: (listener: (apps: AppInfo[]) => void) => {
      const handler = (_event: unknown, apps: AppInfo[]) => listener(apps);
      ipcRenderer.on("apps-update", handler);
      return () => {
        ipcRenderer.removeListener("apps-update", handler);
      };
    },
  },
  shell: {
    start: (command: string) => ipcRenderer.invoke("shell-start", command),
    stop: () => ipcRenderer.invoke("shell-stop"),
    onUpdate: (listener: (job: ShellJob) => void) => {
      const handler = (_event: unknown, job: ShellJob) => listener(job);
      ipcRenderer.on("shell-update", handler);
      return () => {
        ipcRenderer.removeListener("shell-update", handler);
      };
    },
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
