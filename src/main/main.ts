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
import { calculate } from "../core/calculator.ts";
import path from "node:path";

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
}

const toggle = () => (window.isVisible() ? window.hide() : show());

ipcMain.handle("hide", () => window.hide());
ipcMain.handle("run", async (_event, id: string, input: string) => {
  if (id === "calc") {
    const value = calculate(input);
    if (value === null) return;
    clipboard.writeText(String(value));
  } else if (id === "url") {
    const url = new URL(
      /^https?:\/\//i.test(input) ? input : `https://${input}`,
    );
    await shell.openExternal(url.href);
  } else if (id === "web") {
    await shell.openExternal(
      `https://www.google.com/search?q=${encodeURIComponent(input)}`,
    );
  } else {
    return;
  }
  window.hide();
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", show);
  app.on("before-quit", () => {
    quitting = true;
  });
  app.on("will-quit", () => globalShortcut.unregisterAll());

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
