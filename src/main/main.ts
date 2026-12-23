import {
  app,
  BrowserWindow,
  clipboard,
  globalShortcut,
  ipcMain,
  Menu,
  screen,
  shell,
  Tray,
} from "electron";
import path from "node:path";
import { createShellRunner } from "./shell.ts";
import { createAppManager } from "./apps/index.ts";

let window: BrowserWindow;
let tray: Tray;
let quitting = false;

function createWindow(): void {
  window = new BrowserWindow({
    width: 720,
    height: 420,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  window.on("blur", () => window.hide());
  window.on("close", (event) => {
    if (quitting) return;
    event.preventDefault();
    window.hide();
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void window.loadURL(devServerUrl);
  } else {
    void window.loadFile(path.join(__dirname, "../../dist/index.html"));
  }
}

function show(): void {
  const { workArea } = screen.getDisplayNearestPoint(
    screen.getCursorScreenPoint(),
  );
  window.setPosition(
    Math.round(workArea.x + (workArea.width - 720) / 2),
    Math.round(workArea.y + workArea.height * 0.2),
  );
  window.show();
  window.focus();
  window.webContents.send("shown");
  void publishApps();
}

const toggle = () => (window.isVisible() ? window.hide() : show());

const runner = createShellRunner((job) => {
  if (!window.isDestroyed()) window.webContents.send("shell-update", job);
});
ipcMain.handle("shell-start", (_event, command: string) =>
  runner.start(command),
);
ipcMain.handle("shell-stop", () => runner.stop());

const apps = createAppManager();

async function publishApps(): Promise<void> {
  const list = await apps.list();
  if (!window.isDestroyed()) window.webContents.send("apps-update", list);
}

ipcMain.handle("apps-refresh", () => publishApps());
ipcMain.handle("app-launch", (_event, id: string) => apps.launch(id));
ipcMain.handle("app-terminate", (_event, id: string) => apps.terminate(id));

ipcMain.handle("hide", () => window.hide());

ipcMain.handle("copy", (_event, text: string) => clipboard.writeText(text));
ipcMain.handle("open-url", async (_event, value: string) => {
  const url = new URL(value);
  if (url.protocol === "http:" || url.protocol === "https:") {
    await shell.openExternal(url.href);
  }
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", show);
  app.on("before-quit", () => {
    quitting = true;
  });
  app.on("will-quit", () => globalShortcut.unregisterAll());
  app.on("will-quit", () => runner.stop());

  void app.whenReady().then(async () => {
    app.dock?.hide();
    createWindow();
    const icon = await app.getFileIcon(process.execPath, { size: "small" });
    tray = new Tray(icon.resize({ width: 16, height: 16 }));
    tray.setToolTip("Command-Z");
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: "Open", click: show },
        { label: "Quit", click: () => app.quit() },
      ]),
    );
    if (!globalShortcut.register("Alt+Space", toggle)) {
      console.error(
        "Alt+Space is unavailable; open the palette from the tray.",
      );
    }
  });
}
