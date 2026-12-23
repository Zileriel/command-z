import { DatabaseSync } from "node:sqlite";
import path from "node:path";

export const defaults: Record<string, unknown> = {
  activationShortcut: "Alt+Space",
  lowLevelHook: false,
  ignoreFullscreen: false,
  returnHome: "Last search",
  keepSearchText: false,
  selectSearchText: true,
  showTray: true,
  theme: "Dark",
  opacity: 96,
  background: "System",
  compactSearch: false,
  verticalPosition: 20,
  openMonitor: "Monitor with mouse cursor",
  autostart: true,
  developerTools: false,
};

export function createSettingsStore(directory: string) {
  const db = new DatabaseSync(path.join(directory, "command-z.sqlite"));
  db.exec(
    "CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
  );

  const getAll = (): Record<string, unknown> => {
    const values = { ...defaults };
    const rows = db.prepare("SELECT key, value FROM settings").all() as Array<{
      key: string;
      value: string;
    }>;
    for (const row of rows) {
      try {
        values[row.key] = JSON.parse(row.value);
      } catch {
        values[row.key] = row.value;
      }
    }
    return values;
  };

  const set = (key: string, value: unknown): void => {
    db.prepare(
      "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    ).run(key, JSON.stringify(value));
  };

  return { getAll, set };
}
