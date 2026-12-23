import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("electronAPI", {
  run: (id: string, input: string) =>
    ipcRenderer.invoke("run", id, input) as Promise<void>,
  hide: () => ipcRenderer.invoke("hide") as Promise<void>,
  onShown: (listener: () => void) => {
    const handler = () => listener();
    ipcRenderer.on("shown", handler);
    return () => {
      ipcRenderer.removeListener("shown", handler);
    };
  },
});
