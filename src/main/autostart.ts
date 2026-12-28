import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { app } from "electron";

export async function setAutostart(enabled: boolean, startup = false) {
  if (!app.isPackaged) return;

  if (process.platform === "linux") {
    const directory = path.join(app.getPath("appData"), "autostart");
    const file = path.join(directory, "command-z.desktop");
    if (!enabled) return rm(file, { force: true });
    const exec = process.env.APPIMAGE || process.execPath;
    await mkdir(directory, { recursive: true });
    await writeFile(
      file,
      `[Desktop Entry]\nType=Application\nName=Command Z\nExec="${exec}"\n`,
    );
    return;
  }

  const target = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
  if (
    startup &&
    enabled &&
    app.getLoginItemSettings({ path: target }).openAtLogin
  )
    return;
  app.setLoginItemSettings({ openAtLogin: enabled, path: target });
}
