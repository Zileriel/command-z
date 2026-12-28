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
  Notification,
} from "electron";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { uIOhook, UiohookKey } from "uiohook-napi";
import { createShellRunner } from "./shell.ts";
import { createAppManager } from "./apps/index.ts";
import { createSettingsStore } from "./settings.ts";
import { createAddonManager } from "./addons.ts";
import { readFile } from "node:fs/promises";
import { appendNodeToPath } from "./node-runtime.ts";
import { setAutostart } from "./autostart.ts";
import { pickScreenColor } from "./eyedropper.ts";

const exec = promisify(execFile);

let window: BrowserWindow;
let tray: Tray | undefined;
let quitting = false;
let hookStarted = false;
let pickingColor = false;
app.setAppUserModelId("com.zileriel.commandz");
appendNodeToPath();
const settings = createSettingsStore(app.getPath("userData"));
const addons = createAddonManager(app.getPath("userData"), {
  async copy(text) {
    clipboard.writeText(text);
  },

  async openUrl(url) {
    await shell.openExternal(url);
  },

  async notify(title: string, body: string) {
    new Notification({ title, body }).show();
  },

  async hide() {
    window?.hide();
  },
});
let capturingShortcut = false;

function saveLastPosition(): void {
  if (!window || window.isDestroyed()) return;
  const [x, y] = window.getPosition();
  settings.set("lastPosition", { x, y });
}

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
  window.on("hide", saveLastPosition);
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

  if (values.openMonitor === "Last position") {
    const saved = values.lastPosition as { x?: number; y?: number } | null;

    if (
      saved &&
      typeof saved.x === "number" &&
      typeof saved.y === "number" &&
      Number.isFinite(saved.x) &&
      Number.isFinite(saved.y)
    ) {
      const rect = {
        x: saved.x!,
        y: saved.y!,
        width: 720,
        height: 420,
      };
      const { workArea } = screen.getDisplayMatching(rect);

      window.setPosition(
        Math.max(
          workArea.x,
          Math.min(rect.x, workArea.x + workArea.width - 720),
        ),
        Math.max(
          workArea.y,
          Math.min(rect.y, workArea.y + workArea.height - 420),
        ),
      );
    } else {
      const display = screen.getDisplayNearestPoint(
        screen.getCursorScreenPoint(),
      );
      const { workArea } = display;
      const vertical = Number(values.verticalPosition) || 20;
      window.setPosition(
        Math.round(workArea.x + (workArea.width - 720) / 2),
        Math.round(workArea.y + (workArea.height * vertical) / 100),
      );
    }
  } else {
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
  }
  window.show();
  window.focus();
  window.webContents.send("shown");
  void publishApps();
}

async function isForegroundWindowFullscreen(): Promise<boolean> {
  try {
    let stdout: string;

    if (process.platform === "win32") {
      const script = `
$source = @'
using System;
using System.Runtime.InteropServices;
public struct CommandZRect {
  public int Left;
  public int Top;
  public int Right;
  public int Bottom;
}
[StructLayout(LayoutKind.Sequential)]
public struct CommandZMonitorInfo {
  public int cbSize;
  public CommandZRect rcMonitor;
  public CommandZRect rcWork;
  public int dwFlags;
}
public static class CommandZNative {
  [DllImport("user32.dll")]
  public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")]
  public static extern bool GetWindowRect(IntPtr hWnd, out CommandZRect rect);
  [DllImport("user32.dll")]
  public static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint flags);
  [DllImport("user32.dll", CharSet = CharSet.Auto)]
  public static extern bool GetMonitorInfo(IntPtr monitor, ref CommandZMonitorInfo info);
}
'@
Add-Type -TypeDefinition $source
$hwnd = [CommandZNative]::GetForegroundWindow()
$rect = New-Object CommandZRect
$monitor = [CommandZNative]::MonitorFromWindow($hwnd, 2)
$info = New-Object CommandZMonitorInfo
$info.cbSize = [Runtime.InteropServices.Marshal]::SizeOf($info)
if ([CommandZNative]::GetWindowRect($hwnd, [ref]$rect) -and
    [CommandZNative]::GetMonitorInfo($monitor, [ref]$info)) {
  "$($rect.Left),$($rect.Top),$($rect.Right - $rect.Left),$($rect.Bottom - $rect.Top)"
}
`;
      ({ stdout } = await exec(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-Command", script],
        { encoding: "utf8", windowsHide: true, timeout: 1200 },
      ));
    } else if (process.platform === "darwin") {
      ({ stdout } = await exec(
        "osascript",
        [
          "-e",
          'tell application "System Events" to tell (first application process whose frontmost is true) to get {position, size} of front window',
        ],
        { encoding: "utf8", timeout: 1200 },
      ));
    } else if (process.platform === "linux") {
      ({ stdout } = await exec(
        "xdotool",
        ["getactivewindow", "getwindowgeometry", "--shell"],
        { encoding: "utf8", timeout: 1200 },
      ));

      const get = (key: string) =>
        Number(stdout.match(new RegExp(`^${key}=(-?\\d+)`, "m"))?.[1]);
      const x = get("X");
      const y = get("Y");
      const width = get("WIDTH");
      const height = get("HEIGHT");

      if (![x, y, width, height].every(Number.isFinite)) return false;
      return matchesDisplayBounds({ x, y, width, height });
    } else {
      return false;
    }

    const values = stdout.match(/-?\d+/g)?.map(Number);
    if (!values || values.length < 4) return false;

    return matchesDisplayBounds({
      x: values[0],
      y: values[1],
      width: values[2],
      height: values[3],
    });
  } catch {
    return false;
  }
}

function matchesDisplayBounds(rect: {
  x: number;
  y: number;
  width: number;
  height: number;
}): boolean {
  const bounds = screen.getDisplayMatching(rect).bounds;
  const tolerance = 3;

  return (
    Math.abs(rect.x - bounds.x) <= tolerance &&
    Math.abs(rect.y - bounds.y) <= tolerance &&
    Math.abs(rect.width - bounds.width) <= tolerance &&
    Math.abs(rect.height - bounds.height) <= tolerance
  );
}

async function toggle(): Promise<void> {
  if (pickingColor) return;
  if (window.isVisible()) {
    window.hide();
    return;
  }

  if (settings.getAll().ignoreFullscreen) {
    if (await isForegroundWindowFullscreen()) return;
  }

  show();
}

function normalizeHookKey(key: string): string {
  const aliases: Record<string, string> = {
    " ": "Space",
    Spacebar: "Space",
    Esc: "Escape",
    Return: "Enter",
    Super: "Meta",
    Win: "Meta",
    Windows: "Meta",
    Cmd: "Meta",
    Command: "Meta",
    Control: "Ctrl",
    ArrowLeft: "Left",
    ArrowRight: "Right",
    ArrowUp: "Up",
    ArrowDown: "Down",
  };

  return aliases[key] ?? key;
}

function matchesActivationShortcut(event: {
  keycode: number;
  altKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
}): boolean {
  const parts = String(settings.getAll().activationShortcut).split("+");
  const key = normalizeHookKey(parts.pop()?.trim() ?? "");
  const keycode = (UiohookKey as unknown as Record<string, number>)[key];

  if (typeof keycode !== "number" || event.keycode !== keycode) {
    return false;
  }

  const modifiers = new Set(parts.map(normalizeHookKey));

  return (
    event.altKey === modifiers.has("Alt") &&
    event.ctrlKey === modifiers.has("Ctrl") &&
    event.shiftKey === modifiers.has("Shift") &&
    event.metaKey === modifiers.has("Meta")
  );
}

function stopLowLevelHook(): void {
  if (!hookStarted) return;

  try {
    uIOhook.stop();
  } catch (error) {
    console.error("Could not stop the keyboard hook:", error);
  }

  hookStarted = false;
}

uIOhook.on("keydown", (event) => {
  if (!hookStarted || capturingShortcut) return;
  if (matchesActivationShortcut(event)) void toggle();
});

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
ipcMain.handle("app-uninstall", async (_event, id: string) => {
  await apps.uninstall(id);
  await publishApps();
});

ipcMain.handle("hide", () => window.hide());
const registerActivationShortcut = (): void => {
  globalShortcut.unregisterAll();

  const values = settings.getAll();

  if (values.lowLevelHook) {
    try {
      if (!hookStarted) uIOhook.start();
      hookStarted = true;
      return;
    } catch (error) {
      console.error("Low-level keyboard hook unavailable:", error);
    }
  }

  stopLowLevelHook();

  const shortcut = String(values.activationShortcut);
  if (!globalShortcut.register(shortcut, toggle)) {
    console.error(
      `${shortcut} is unavailable; open the palette from the tray.`,
    );
  }
};
ipcMain.handle("shortcut-capture-start", () => {
  capturingShortcut = true;
  globalShortcut.unregisterAll();
  stopLowLevelHook();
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
  if (key === "activationShortcut" || key === "lowLevelHook") {
    capturingShortcut = false;
    registerActivationShortcut();
  }
  if (key === "autostart") {
    void setAutostart(Boolean(value)).catch(console.error);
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
  addons
    .setEnabled(id, enabled)
    .then(() => window.webContents.send("addons-changed")),
);
ipcMain.handle("addons-remove", (_event, id: string) =>
  addons.remove(id).then(() => window.webContents.send("addons-changed")),
);
ipcMain.handle("addons-read-page", (_event, id: string, page?: string) =>
  addons.readPage(id, page),
);
ipcMain.handle("addons-read-readme", (_event, id: string) =>
  addons.readReadme(id),
);
ipcMain.handle("addons-resolve", (_event, input: string) =>
  addons.resolve(input),
);
ipcMain.handle(
  "addons-execute",
  (_event, addonId: string, commandId: string, itemId: string, input: string) =>
    addons.execute(addonId, commandId, itemId, input),
);
ipcMain.on(
  "addon-stream-start",
  (
    event,
    streamId: string,
    addonId: string,
    commandId: string,
    itemId: string,
    input: string,
  ) => {
    void addons.startStream(
      streamId,
      addonId,
      commandId,
      itemId,
      input,
      (data) => {
        if (!event.sender.isDestroyed())
          event.sender.send("addon-stream-event", streamId, data);
      },
    );
  },
);
ipcMain.on("addon-stream-cancel", (_event, streamId: string) =>
  addons.cancelStream(streamId),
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
  app.on("will-quit", stopLowLevelHook);
  app.on("will-quit", () => runner.stop());
  app.on("will-quit", () => addons.dispose());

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
    registerActivationShortcut();
    void setAutostart(Boolean(settings.getAll().autostart), true).catch(
      console.error,
    );
  });
}

ipcMain.handle("pick-color", async () => {
  if (pickingColor) return null;
  pickingColor = true;
  try {
    window.hide();
    await new Promise((resolve) => setTimeout(resolve, 250));
    const color = await pickScreenColor();
    if (color) clipboard.writeText(color.toUpperCase());
    return color;
  } finally {
    pickingColor = false;
    window.show();
    window.focus();
  }
});

ipcMain.handle("files-pick-text", async () => {
  const result = await dialog.showOpenDialog(window, {
    title: "Open source file",
    properties: ["openFile"],
    filters: [
      {
        name: "Source and text files",
        extensions: [
          "txt",
          "ts",
          "tsx",
          "js",
          "jsx",
          "mjs",
          "cjs",
          "json",
          "html",
          "css",
          "scss",
          "less",
          "py",
          "cs",
          "java",
          "kt",
          "rs",
          "go",
          "cpp",
          "c",
          "h",
          "hpp",
          "php",
          "rb",
          "swift",
          "vue",
          "svelte",
          "xml",
          "yaml",
          "yml",
          "toml",
          "md",
          "sql",
          "sh",
          "bat",
          "ps1",
          "env",
          "gitignore",
        ],
      },
      { name: "All files", extensions: ["*"] },
    ],
  });

  if (result.canceled || !result.filePaths[0]) return null;

  const filePath = result.filePaths[0];
  const content = await readFile(filePath, "utf8");

  if (content.includes("\0")) {
    throw new Error("The selected file does not appear to be a text file.");
  }

  return {
    name: path.basename(filePath),
    content,
  };
});

ipcMain.handle("addons-install-builtin", async (_event, id: string) => {
  const installed = await addons.installBuiltin(id);
  window.webContents.send("addons-changed");
  return installed;
});

ipcMain.handle("addons-get-config", (_event, id: string) =>
  addons.getConfig(id),
);
ipcMain.handle(
  "addons-set-config",
  (_event, id: string, key: string, value: unknown) =>
    addons.setConfig(id, key, value),
);
