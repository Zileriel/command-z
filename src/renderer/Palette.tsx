import { useEffect, useRef, useState } from "react";
import { Registry } from "../core/command-registry.ts";
import { extensions } from "../extensions/index.ts";
import type { ReactNode } from "react";
import type { AddonInfo } from "../sdk/index.ts";

const registry = new Registry();
extensions.forEach((e) => registry.register(e));

interface SettingField {
  key: string;
  label: string;
  type: "toggle" | "dropdown" | "range" | "text";
  options?: string[];
  min?: number;
  max?: number;
  children?: SettingField[];
}

const settingSections: {
  title: string;
  fields: SettingField[];
}[] = [
  {
    title: "General",
    fields: [
      {
        key: "activationShortcut",
        label: "Activation shortcut",
        type: "text",
        children: [
          { key: "lowLevelHook", label: "Use low-level keyboard hook", type: "toggle" },
          { key: "ignoreFullscreen", label: "Ignore shortcut in fullscreen mode", type: "toggle" },
        ],
      },
      {
        key: "returnHome",
        label: "Return home after closing",
        type: "dropdown",
        options: ["Last search", "Empty search", "Do not return"],
      },
      { key: "keepSearchText", label: "Keep search text when reopened", type: "toggle" },
      { key: "selectSearchText", label: "Select search text when opened", type: "toggle" },
      { key: "showTray", label: "Show command palette in system tray", type: "toggle" },
      { key: "autostart", label: "Start automatically at login", type: "toggle" },
    ],
  },
  {
    title: "Personalization",
    fields: [
      {
        key: "theme",
        label: "Theme mode",
        type: "dropdown",
        options: ["Dark", "Light", "System"],
      },
      { key: "opacity", label: "Opacity", type: "range", min: 70, max: 100 },
      {
        key: "background",
        label: "Background",
        type: "dropdown",
        options: ["System", "Black", "Blue", "Gray"],
      },
      {
        key: "compactSearch",
        label: "Open with a compact search box",
        type: "toggle",
        children: [
          { key: "verticalPosition", label: "Vertical search box position", type: "range", min: 10, max: 40 },
        ],
      },
      {
        key: "openMonitor",
        label: "Open command palette on",
        type: "dropdown",
        options: [
          "Monitor with mouse cursor",
          "Primary monitor",
          "Monitor with focused window",
          "Last position",
          "Don't move",
        ],
      },
    ],
  },
];

function Field({
  field,
  value,
  values,
  onChange,
}: {
  field: SettingField;
  value: unknown;
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
}) {
  let control: ReactNode;
  if (field.type === "toggle") {
    control = (
      <input
        type="checkbox"
        checked={Boolean(value)}
        onChange={(event) => onChange(field.key, event.target.checked)}
      />
    );
  } else if (field.type === "dropdown") {
    control = (
      <select
        value={String(value ?? "")}
        onChange={(event) => onChange(field.key, event.target.value)}
      >
        {field.options?.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  } else if (field.type === "range") {
    control = (
      <input
        type="range"
        min={field.min}
        max={field.max}
        value={Number(value)}
        onChange={(event) => onChange(field.key, Number(event.target.value))}
      />
    );
  } else {
    control = (
      <input
        type="text"
        value={String(value ?? "")}
        onChange={(event) => onChange(field.key, event.target.value)}
      />
    );
  }
  return (
    <div className="setting-field">
      <label>
        <span>{field.label}</span>
        {control}
      </label>
      {field.children?.map((child) => (
        <Field
          key={child.key}
          field={child}
          value={values[child.key]}
          values={values}
          onChange={onChange}
        />
      ))}
    </div>
  );
}

export default function Palette() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [, setVersion] = useState(0);
  const [screen, setScreen] = useState<"settings" | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [addons, setAddons] = useState<AddonInfo[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const host = window.electronAPI;
  const refresh = () => {
    setSelected(0);
    setVersion((v) => v + 1);
  };
  const items = registry.resolve(query).flatMap(({ command, input }) =>
    command.results(input, { host, refresh }).map((item) => ({
      ...item,
      key: `${command.id}:${item.key}`,
      icon: item.icon ?? command.icon,
    })),
  );

  useEffect(() => {
    const stops = extensions.map((e) =>
      e.subscribe?.(window.electronAPI, () => setVersion((v) => v + 1)),
    );
    return () => stops.forEach((stop) => stop?.());
  }, []);

  useEffect(
    () =>
      window.electronAPI.onShown(() => {
        setQuery("");
        setSelected(0);
        setScreen(null);
        inputRef.current?.focus();
      }),
    [],
  );

  useEffect(() => {
    if (screen === "settings") {
      void host.settings.getAll().then(setValues);
      void host.addons.list().then(setAddons);
    }
  }, [screen, host]);
  useEffect(() => {
    document.documentElement.style.setProperty(
      "--palette-opacity",
      String(Number(values.opacity || 96) / 100),
    );
  }, [values.opacity]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      if (screen) {
        setScreen(null);
      } else {
        void host.hide();
      }
    }
    if (e.key === "Enter" && items[selected]?.view) {
      setScreen(items[selected].view ?? null);
    } else if (e.key === "Enter") {
      void items[selected]?.run?.();
    }
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (step && items.length) {
      e.preventDefault();
      setSelected((selected + step + items.length) % items.length);
    }
  };

  const updateSetting = (key: string, value: unknown) => {
    setValues((current) => ({ ...current, [key]: value }));
    void host.settings.set(key, value);
  };

  if (screen === "settings") {
    return (
      <main className="palette settings-screen">
        <header>
          <button type="button" onClick={() => setScreen(null)}>
            Back
          </button>
          <strong>Settings</strong>
        </header>
        <div className="settings-content">
          {settingSections.map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              {section.fields.map((field) => (
                <Field
                  key={field.key}
                  field={field}
                  value={values[field.key]}
                  values={values}
                  onChange={updateSetting}
                />
              ))}
            </section>
          ))}
          <section>
            <h2>Addons</h2>
            <button
              type="button"
              onClick={async () => {
                await host.addons.install();
                setAddons(await host.addons.list());
              }}
            >
              Install addon folder
            </button>
            {addons.map((addon) => (
              <div className="addon-row" key={addon.id}>
                <span>
                  <strong>{addon.name}</strong>
                  <small>{addon.version}</small>
                </span>
                <label>
                  <input
                    type="checkbox"
                    checked={addon.enabled}
                    onChange={async (event) => {
                      await host.addons.setEnabled(addon.id, event.target.checked);
                      setAddons(await host.addons.list());
                    }}
                  />
                  Enabled
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    await host.addons.remove(addon.id);
                    setAddons(await host.addons.list());
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
            {!addons.length && <p className="addon-empty">No addons installed</p>}
          </section>
          <section>
            <h2>About</h2>
            <div className="about-row"><span>Command-Z</span><span>Version 0.1.0</span></div>
            <div className="about-row"><span>Copyright</span><span>All rights reserved</span></div>
            <button type="button" onClick={() => void host.openUrl("https://github.com/Zileriel/command-z")}>Repository</button>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="palette">
      <input
        ref={inputRef}
        autoFocus
        value={query}
        placeholder="Type a command…"
        onKeyDown={onKeyDown}
        onChange={(e) => {
          setQuery(e.target.value);
          setSelected(0);
        }}
      />
      <ul>
        {items.map(({ key, icon: Icon, image, title, subtitle, run, view }, i) => (
          <li
            key={key}
            className={i === selected ? "selected" : ""}
            ref={
              i === selected
                ? (el) => el?.scrollIntoView({ block: "nearest" })
                : undefined
            }
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (view) setScreen(view);
              else void run?.();
            }}
          >
            {image ? (
              <img src={image} alt="" width={20} height={20} />
            ) : (
              Icon && <Icon />
            )}
            <span>{title}</span>
            <small>{subtitle}</small>
          </li>
        ))}
      </ul>
    </main>
  );
}
