import { useEffect, useState, type ReactNode } from "react";
import type { AddonInfo, Context } from "../../sdk/index.ts";

interface SettingField {
  key: string;
  label: string;
  type: "toggle" | "dropdown" | "range" | "text" | "shortcut";
  options?: string[];
  min?: number;
  max?: number;
  children?: SettingField[];
}

const sections: { title: string; fields: SettingField[] }[] = [
  {
    title: "General",
    fields: [
      {
        key: "activationShortcut",
        label: "Activation shortcut",
        type: "shortcut",
        children: [
          { key: "lowLevelHook", label: "Use low-level keyboard hook", type: "toggle" },
          { key: "ignoreFullscreen", label: "Ignore shortcut in fullscreen mode", type: "toggle" },
        ],
      },
      { key: "returnHome", label: "Return home after closing", type: "dropdown", options: ["Last search", "Home"] },
      { key: "keepSearchText", label: "Keep search text when reopened", type: "toggle" },
      { key: "selectSearchText", label: "Select search text when opened", type: "toggle" },
      { key: "showTray", label: "Show command palette in system tray", type: "toggle" },
      { key: "autostart", label: "Start automatically at login", type: "toggle" },
    ],
  },
  {
    title: "Personalization",
    fields: [
      { key: "theme", label: "Theme mode", type: "dropdown", options: ["Dark", "Light", "System"] },
      { key: "opacity", label: "Opacity", type: "range", min: 70, max: 100 },
      { key: "background", label: "Background", type: "dropdown", options: ["System", "Black", "Blue", "Gray"] },
      { key: "compactSearch", label: "Open with a compact search box", type: "toggle", children: [{ key: "verticalPosition", label: "Vertical search box position", type: "range", min: 10, max: 40 }] },
      { key: "openMonitor", label: "Open command palette on", type: "dropdown", options: ["Monitor with mouse cursor", "Primary monitor", "Monitor with focused window", "Last position", "Don't move"] },
    ],
  },
];

function Toggle({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className={`toggle-control ${checked ? "on" : ""}`} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

function Field({ field, values, onChange }: { field: SettingField; values: Record<string, unknown>; onChange: (key: string, value: unknown) => void }) {
  let control: ReactNode;
  if (field.type === "toggle") {
    control = <Toggle checked={Boolean(values[field.key])} onChange={(value) => onChange(field.key, value)} />;
  } else if (field.type === "dropdown") {
    control = (
      <select className="styled-select" value={String(values[field.key] ?? "")} onChange={(event) => onChange(field.key, event.target.value)}>
        {field.options?.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    );
  } else if (field.type === "range") {
    control = <input className="styled-range" type="range" min={field.min} max={field.max} value={Number(values[field.key])} onChange={(event) => onChange(field.key, Number(event.target.value))} />;
  } else if (field.type === "shortcut") {
    control = <ShortcutControl value={String(values[field.key] ?? "")} onChange={(value) => onChange(field.key, value)} />;
  } else {
    control = <input className="styled-input" type="text" value={String(values[field.key] ?? "")} onChange={(event) => onChange(field.key, event.target.value)} />;
  }
  return (
    <div className="setting-field">
      <label>
        <span>{field.label}</span>
        {control}
      </label>
      {field.children?.map((child) => <Field key={child.key} field={child} values={values} onChange={onChange} />)}
    </div>
  );
}

function ShortcutControl({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  useEffect(
    () =>
      window.electronAPI.settings.onCaptured((shortcut) => {
        onChange(shortcut);
      }),
    [onChange],
  );
  return (
    <button
      type="button"
      className="shortcut-control"
      onFocus={() => void window.electronAPI.settings.startCapture()}
      onBlur={() => void window.electronAPI.settings.stopCapture()}
      onKeyDown={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (event.key === "Escape") return;
        const parts: string[] = [];
        if (event.ctrlKey) parts.push("Ctrl");
        if (event.altKey) parts.push("Alt");
        if (event.shiftKey) parts.push("Shift");
        if (event.metaKey) parts.push("Super");
        if (["Control", "Alt", "Shift", "Meta"].includes(event.key)) return;
        let key =
          event.code === "Space"
            ? "Space"
            : /^Key[A-Z]$/.test(event.code)
              ? event.code.slice(3)
              : /^Digit\d$/.test(event.code)
                ? event.code.slice(5)
                : /^F\d+$/.test(event.code)
                  ? event.code
                  : /^Arrow/.test(event.code)
                    ? event.code.slice(5)
                    : event.key;
        if (!key || key === "Unidentified") return;
        if (key.length === 1) key = key.toUpperCase();
        if (!parts.length) return;
        parts.push(key);
        onChange(parts.join("+"));
      }}
    >
      {value}
    </button>
  );
}

export function SettingsView({ context }: { context: Context }) {
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [addons, setAddons] = useState<AddonInfo[]>([]);

  useEffect(() => {
    void context.host.settings.getAll().then(setValues);
    void context.host.addons.list().then(setAddons);
  }, [context.host]);

  useEffect(() => {
    const theme = String(values.theme ?? "Dark");
    const background = String(values.background ?? "System");
    document.documentElement.dataset.theme = theme.toLowerCase();
    document.documentElement.dataset.background = background.toLowerCase();
    document.documentElement.style.setProperty("--palette-opacity", String(Number(values.opacity || 96) / 100));
  }, [values.theme, values.background, values.opacity]);

  const updateSetting = (key: string, value: unknown) => {
    setValues((current) => ({ ...current, [key]: value }));
    void context.host.settings.set(key, value);
  };

  return (
    <div className="settings-screen">
      <div className="settings-content">
        {sections.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            {section.fields.map((field) => <Field key={field.key} field={field} values={values} onChange={updateSetting} />)}
          </section>
        ))}
        <section>
          <h2>Addons</h2>
          <div className="addon-actions">
            <button type="button" className="styled-button" onClick={async () => { await context.host.addons.install(); setAddons(await context.host.addons.list()); }}>Install addon folder</button>
            <button type="button" className="styled-button" onClick={async () => { await context.host.addons.createTemplate(); setAddons(await context.host.addons.list()); }}>Create addon template</button>
          </div>
          {addons.map((addon) => (
            <div className="addon-row" key={addon.id}>
              <span><strong>{addon.name}</strong><small>{addon.version}</small></span>
              <Toggle checked={addon.enabled} onChange={async (enabled) => { await context.host.addons.setEnabled(addon.id, enabled); setAddons(await context.host.addons.list()); }} />
              <button type="button" className="remove-button" onClick={async () => { await context.host.addons.remove(addon.id); setAddons(await context.host.addons.list()); }}>Remove</button>
            </div>
          ))}
          {!addons.length && <p className="addon-empty">No addons installed</p>}
        </section>
        <section>
          <h2>About</h2>
          <div className="about-card">
            <div className="about-mark">Z</div>
            <div className="about-copy">
              <strong>Command-Z</strong>
              <span>Version 0.1.0</span>
              <small>Cross-platform command launcher</small>
            </div>
            <button
              type="button"
              className="styled-button"
              onClick={() => void context.host.openUrl("https://github.com/Zileriel/command-z")}
            >
              Open repository
            </button>
          </div>
          <div className="about-row"><span>Copyright</span><span>All rights reserved</span></div>
        </section>
      </div>
    </div>
  );
}
