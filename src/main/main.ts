import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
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
import { createSettingsStore } from "./settings.ts";
import { createAddonManager } from "./addons.ts";

let window: BrowserWindow;
let tray: Tray | undefined;
let quitting = false;
const settings = createSettingsStore(app.getPath("userData"));
const addons = createAddonManager(app.getPath("userData"));
let capturingShortcut = false;

function createWindow(): void {
  window = new BrowserWindow({
    width: 720,
    height: 420,
    show: false,
    frame: false,
    autoHideMenuBar: true,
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
  window.removeMenu();
  window.webContents.on("before-input-event", (event, input) => {
    if (input.alt && (input.code === "Space" || input.key === " ")) {
      event.preventDefault();
    }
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
  const values = settings.getAll();
  let display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  if (values.openMonitor === "Primary monitor")
    display = screen.getPrimaryDisplay();
  if (
    values.openMonitor === "Monitor with focused window" &&
    BrowserWindow.getFocusedWindow()
  ) {
    display = screen.getDisplayMatching(
      BrowserWindow.getFocusedWindow()!.getBounds(),
    );
  }
  if (values.openMonitor !== "Don't move") {
    const { workArea } = display;
    const vertical = Number(values.verticalPosition) || 20;
    window.setPosition(
      Math.round(workArea.x + (workArea.width - 720) / 2),
      Math.round(workArea.y + (workArea.height * vertical) / 100),
    );
  }
  window.show();
  window.focus();
  window.webContents.send("shown");
  void publishApps();
}

const toggle = () => (window.isVisible() ? window.hide() : show());

const runner = createShellRunner((job) => {
  if (!window.isDestroyed()) window.webContents.send("shell-update", job);
});
ipcMain.handle("shell-start", (_event, command: string, cwd?: string) =>
  runner.start(command, cwd),
);
ipcMain.handle("shell-stop", () => runner.stop());
ipcMain.handle("shell-write", (_event, text: string) => runner.write(text));

const apps = createAppManager();

async function publishApps(): Promise<void> {
  const list = await apps.list();
  if (!window.isDestroyed()) window.webContents.send("apps-update", list);
}

ipcMain.handle("apps-refresh", () => publishApps());
ipcMain.handle("app-launch", async (_event, id: string) => {
  await apps.launch(id);
  await new Promise((resolve) => setTimeout(resolve, 700));
  await publishApps();
});
ipcMain.handle("app-launch-admin", async (_event, id: string) => {
  await apps.launchAdmin(id);
});
ipcMain.handle("app-terminate", async (_event, id: string) => {
  await apps.terminate(id);
  await new Promise((resolve) => setTimeout(resolve, 300));
  await publishApps();
});

ipcMain.handle("hide", () => window.hide());
const registerActivationShortcut = (): void => {
  globalShortcut.unregisterAll();
  const shortcut = String(settings.getAll().activationShortcut);
  if (!globalShortcut.register(shortcut, toggle)) {
    console.error(
      `${shortcut} is unavailable; open the palette from the tray.`,
    );
  }
};
ipcMain.handle("shortcut-capture-start", () => {
  capturingShortcut = true;
  globalShortcut.unregisterAll();
  globalShortcut.register("Alt+Space", () => {
    if (capturingShortcut) {
      window.webContents.send("shortcut-captured", "Alt+Space");
    }
  });
});
ipcMain.handle("shortcut-capture-stop", () => {
  capturingShortcut = false;
  registerActivationShortcut();
});
ipcMain.handle("settings-get-all", () => settings.getAll());
ipcMain.handle("settings-set", (_event, key: string, value: unknown) => {
  settings.set(key, value);
  if (key === "activationShortcut") {
    capturingShortcut = false;
    registerActivationShortcut();
  }
  if (key === "autostart") {
    app.setLoginItemSettings({ openAtLogin: Boolean(value) });
  }
  if (key === "developerTools") {
    if (Boolean(value)) window.webContents.openDevTools({ mode: "detach" });
    else window.webContents.closeDevTools();
  }
  if (key === "showTray") {
    if (Boolean(value) && !tray) {
      void app.getFileIcon(process.execPath, { size: "small" }).then((icon) => {
        tray = new Tray(icon.resize({ width: 16, height: 16 }));
        tray.setToolTip("Command-Z");
        tray.setContextMenu(
          Menu.buildFromTemplate([
            { label: "Open", click: show },
            { label: "Quit", click: () => app.quit() },
          ]),
        );
      });
    } else if (!Boolean(value) && tray) {
      tray.destroy();
      tray = undefined;
    }
  }
});
ipcMain.handle("addons-list", () => addons.list());
ipcMain.handle("addons-catalog", () => addons.catalog());
ipcMain.handle("addons-install", async () => {
  const result = await dialog.showOpenDialog(window, {
    title: "Install Command-Z addon",
    properties: ["openDirectory"],
  });
  if (result.canceled || !result.filePaths[0]) return null;
  const installed = await addons.install(result.filePaths[0]);
  window.webContents.send("addons-changed");
  return installed;
});
ipcMain.handle("addons-set-enabled", (_event, id: string, enabled: boolean) =>
  addons.setEnabled(id, enabled).then(() =>
    window.webContents.send("addons-changed"),
  ),
);
ipcMain.handle("addons-remove", (_event, id: string) =>
  addons.remove(id).then(() => window.webContents.send("addons-changed")),
);
ipcMain.handle("addons-read-screen", (_event, id: string, screen?: string) =>
  addons.readScreen(id, screen),
);
ipcMain.handle("addons-read-view", (_event, id: string, view?: string) =>
  addons.readView(id, view),
);
ipcMain.handle("addons-resolve", (_event, input: string) =>
  addons.resolve(input),
);
ipcMain.handle(
  "addons-execute",
  (_event, addonId: string, commandId: string, itemId: string, input: string) =>
    addons.execute(addonId, commandId, itemId, input),
);
ipcMain.handle("addons-create-template", async () => {
  const result = await dialog.showOpenDialog(window, {
    title: "Choose addon template location",
    properties: ["openDirectory"],
  });
  if (result.canceled || !result.filePaths[0]) return null;
  const target = path.join(result.filePaths[0], "hello-addon");
  const created = await addons.createTemplate(target);
  window.webContents.send("addons-changed");
  return created;
});

ipcMain.handle("copy", (_event, text: string) => clipboard.writeText(text));
ipcMain.handle("open-url", async (_event, value: string) => {
  const url = new URL(value);
  if (
    url.protocol === "http:" ||
    url.protocol === "https:" ||
    url.protocol === "vscode:"
  ) {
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
    Menu.setApplicationMenu(null);
    createWindow();
    if (settings.getAll().developerTools) {
      window.webContents.openDevTools({ mode: "detach" });
    }
    if (settings.getAll().showTray) {
      const icon = await app.getFileIcon(process.execPath, { size: "small" });
      tray = new Tray(icon.resize({ width: 16, height: 16 }));
      tray.setToolTip("Command-Z");
      tray.setContextMenu(
        Menu.buildFromTemplate([
          { label: "Open", click: show },
          { label: "Quit", click: () => app.quit() },
        ]),
      );
    }
    const shortcut = String(settings.getAll().activationShortcut);
    if (!globalShortcut.register(shortcut, toggle)) {
      console.error(
        `${shortcut} is unavailable; open the palette from the tray.`,
      );
    }
  });
}
