import { contextBridge, ipcRenderer } from "electron";
import type { ShellJob } from "../sdk/index.ts";

contextBridge.exposeInMainWorld("electronAPI", {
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
