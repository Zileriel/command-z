import {
  createElement,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { LuChevronLeft, LuSearch, LuSettings, LuX } from "react-icons/lu";
import { Registry } from "../core/command-registry.ts";
import { extensions } from "../extensions/index.ts";
import type {
  AddonInfo,
  AddonResult,
  Command,
  Context,
  Item,
} from "../sdk/index.ts";
import { settings as settingsExtension } from "../extensions/settings/index.ts";
import { SettingsView } from "./views/SettingsView.tsx";
import { AddonsView } from "./views/AddonsView.tsx";
import { AddonViewHost } from "./views/AddonViewHost.tsx";

const registry = new Registry();
extensions.forEach((extension) => registry.register(extension));

export default function Palette() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [, setVersion] = useState(0);
  const [activeView, setActiveView] = useState<ReactNode | null>(null);
  const [addons, setAddons] = useState<AddonInfo[]>([]);
  const [addonResults, setAddonResults] = useState<AddonResult[]>([]);
  const [activeCommand, setActiveCommand] = useState<Command | null>(null);
  const [activeAddonIcon, setActiveAddonIcon] = useState<string>();
  const [activeAddonName, setActiveAddonName] = useState<string>();
  const inputRef = useRef<HTMLInputElement>(null);

  const host = window.electronAPI;
  const refresh = () => setVersion((value) => value + 1);
  const context: Context = { host, refresh };

  const submitHandler = useRef<
    ((value: string) => void | Promise<void>) | null
  >(null);

  const setSearchValue = useCallback((value: string) => {
    setQuery(value);
  }, []);

  const onSearchSubmit = useCallback(
    (handler: (value: string) => void | Promise<void>) => {
      submitHandler.current = handler;

      return () => {
        if (submitHandler.current === handler) {
          submitHandler.current = null;
        }
      };
    },
    [],
  );

  const viewContext: Context = {
    host,
    refresh,
    search: {
      value: query,
      setValue: setSearchValue,
      onSubmit: onSearchSubmit,
    },
  };

  const openAddons = () => {
    setActiveCommand(null);
    setActiveAddonIcon(undefined);
    setActiveAddonName("Addons");
    setQuery("");
    setActiveView(createElement(AddonsView, { context }));
  };

  const openCommandView = (command: Command, input: string) => {
    submitHandler.current = null;

    setActiveCommand(command);
    setActiveAddonIcon(undefined);
    setActiveAddonName(undefined);
    setQuery(input);
    setSelected(0);
    setActiveView(null);
  };

  const openSettings = () => {
    const command =
      registry.resolve("").find(({ command }) => command.id === "settings.open")
        ?.command ?? settingsExtension.commands[0];

    openCommandView(command, "");
  };

  const resolved = registry.resolve(query);
  const effectiveCommand = activeCommand;

  const inlineView = activeCommand?.view
    ? activeCommand.id === "settings.open"
      ? createElement(SettingsView, {
          context: viewContext,
          onManageAddons: openAddons,
        })
      : activeCommand.view(query, viewContext)
    : activeView;

  const isScoped = Boolean(activeCommand || activeView);

  const headerActive = effectiveCommand || activeAddonName || inlineView;
  const EffectiveIcon =
    effectiveCommand?.id === "settings.open" ||
    effectiveCommand?.name === "Settings"
      ? LuSettings
      : effectiveCommand?.icon;

  let items: Item[];

  if (isScoped) {
    items = [];
  } else if (!query.trim()) {
    items = registry
      .resolve("")
      .filter(({ command }) => !command.hiddenOnHome)
      .map(({ command }) => ({
        key: command.id,
        commandId: command.id,
        title: command.name,
        subtitle: command.category ?? command.id.split(".")[0],
        icon: command.icon,
        prefix: command.prefix,
      }));
    items.push(
      ...addons
        .filter((addon) => addon.enabled)
        .flatMap((addon) =>
          addon.commands.map((command) => {
            const view = command.view ?? addon.view;
            return {
              key: `addon:${addon.id}:${command.id}`,
              title: command.name,
              subtitle: command.description ?? addon.name,
              prefix: command.prefix,
              image: addon.icon,
              run: view
                ? async () => {
                    const source = await host.addons.readView(addon.id, view);
                    if (source) {
                      setActiveAddonIcon(addon.icon);
                      setActiveAddonName(command.name);
                      setActiveView(
                        <AddonViewHost
                          addonId={addon.id}
                          addonName={command.name}
                          source={source}
                          context={context}
                        />,
                      );
                    }
                  }
                : undefined,
            };
          }),
        ),
    );
  } else {
    items = resolved.flatMap(({ command, input }) => {
      const produced = command.results(input, context);
      const commandItems: Item[] = produced.map((item) => ({
        ...item,
        key: `${command.id}:${item.key}`,
        icon: item.icon ?? command.icon,
        prefix: item.prefix ?? command.prefix,
        priority: command.priority,
        run:
          item.run ??
          (command.view ? () => openCommandView(command, input) : undefined),
      }));
      if (!produced.length && command.view) {
        commandItems.push({
          key: `${command.id}:open`,
          title: command.name,
          subtitle: input,
          icon: command.icon,
          run: () => openCommandView(command, input),
        } as Item);
      }
      return commandItems;
    });
    items.push(
      ...addonResults.map((addon) => ({
        key: `addon:${addon.addonId}:${addon.key}`,
        title: addon.title,
        subtitle: addon.subtitle,
        image: addon.image,
        prefix: addon.prefix,
        priority: addon.priority,
        run: async () => {
          if (addon.view) {
            const source = await host.addons.readView(
              addon.addonId,
              addon.view,
            );
            if (source) {
              setActiveAddonIcon(addon.image);
              setActiveAddonName(addon.title);
              setActiveView(
                <AddonViewHost
                  addonId={addon.addonId}
                  addonName={addon.title}
                  source={source}
                  context={context}
                />,
              );
            }
            return;
          }
          if (addon.canRun) {
            await host.addons.execute(
              addon.addonId,
              addon.commandId,
              addon.key,
              query,
            );
          }
        },
      })),
    );
    items.sort(
      (a, b) =>
        (b.priority ?? 0) - (a.priority ?? 0) || a.title.localeCompare(b.title),
    );
  }

  const closeView = () => {
    setActiveView(null);
    setActiveCommand(null);
    setActiveAddonIcon(undefined);
    setActiveAddonName(undefined);
    setQuery("");
    submitHandler.current = null;
    setSelected(0);
  };

  useEffect(() => {
    const stops = extensions.map((extension) =>
      extension.subscribe?.(host, () => setVersion((value) => value + 1)),
    );
    return () => stops.forEach((stop) => stop?.());
  }, [host]);

  useEffect(
    () =>
      host.onShown(async () => {
        const values = await host.settings.getAll();
        setSelected(0);
        if (values.returnHome === "Home") {
          closeView();
        } else if (values.returnHome === "Last search" && activeCommand) {
          setQuery(query);
        } else if (!values.keepSearchText) {
          setActiveView(null);
          setActiveCommand(null);
          setQuery("");
        }
        if (values.selectSearchText) inputRef.current?.select();
        else inputRef.current?.focus();
        applyAppearance(values);
      }),
    [host, activeCommand, query],
  );

  useEffect(() => {
    void host.settings.getAll().then(applyAppearance);
    void host.addons.list().then(setAddons);
    return host.addons.onChanged(() => {
      void host.addons.list().then((list) => {
        setAddons(list);
      });
    });
  }, [host, query]);

  useEffect(() => {
    if (isScoped || !query.trim()) {
      setAddonResults([]);
      return;
    }

    let active = true;

    const timer = setTimeout(() => {
      void host.addons.resolve(query).then((results) => {
        if (active) {
          setAddonResults(results);
        }
      });
    }, 40);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [host, query, isScoped]);

  const activateItem = (index: number) => {
    const item = items[index];
    if (!item) return;
    if (!query.trim()) {
      const command =
        registry
          .resolve("")
          .filter(({ command: registered }) => !registered.hiddenOnHome)
          .find(({ command: registered }) => registered.id === item.commandId)
          ?.command ??
        registry
          .resolve("")
          .find(({ command: registered }) => registered.id === item.commandId)
          ?.command;
      if (command?.view) {
        openCommandView(command, "");
        return;
      }
      if (command?.prefix) {
        setActiveCommand(command);
        setQuery("");
        setSelected(0);
        return;
      }
    }
    void item.run?.();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (isScoped && event.key === "Enter" && !event.nativeEvent.isComposing) {
      const handler = submitHandler.current;

      if (handler) {
        event.preventDefault();
        void handler(query);
        return;
      }
    }

    if (event.key === "Escape") {
      if (inlineView || activeView) {
        closeView();
      } else {
        void host.hide();
      }
    }
    if (event.key === "Enter" && !isScoped) {
      event.preventDefault();
      activateItem(selected);
    }
    const step =
      event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!isScoped && step && items.length) {
      event.preventDefault();
      setSelected((current) => (current + step + items.length) % items.length);
    }
  };

  return (
    <main className="palette">
      <div className="search-row">
        {headerActive ? (
          <>
            <button
              type="button"
              className="search-back"
              aria-label="Back"
              onClick={() => {
                closeView();
                inputRef.current?.focus();
              }}
            >
              <LuChevronLeft />
            </button>
            <span className="search-command-icon">
              {activeAddonIcon ? (
                <img src={activeAddonIcon} alt="" />
              ) : (
                EffectiveIcon && <EffectiveIcon />
              )}
            </span>
          </>
        ) : (
          <span className="search-icon">
            <LuSearch />
          </span>
        )}
        <input
          ref={inputRef}
          autoFocus
          value={query}
          placeholder={
            activeAddonName ?? effectiveCommand?.name ?? "Search commands..."
          }
          onKeyDown={onKeyDown}
          onChange={(event) => {
            const next = event.target.value;
            if (isScoped) {
              setQuery(next);
              setSelected(0);
              return;
            }
            if (activeCommand?.prefix) {
              setQuery(
                next.startsWith(activeCommand.prefix)
                  ? next.slice(activeCommand.prefix.length).trimStart()
                  : next,
              );
              setSelected(0);
              setActiveView(
                activeCommand.view
                  ? activeCommand.view(
                      next.startsWith(activeCommand.prefix)
                        ? next.slice(activeCommand.prefix.length).trimStart()
                        : next,
                      context,
                    )
                  : null,
              );
              return;
            }
            const prefixes = [
              ...registry
                .resolve(next)
                .flatMap(({ command }) =>
                  command.prefix ? [command.prefix] : [],
                ),
            ]
              .concat(
                addons.flatMap((addon) =>
                  addon.commands
                    .map((command) => command.prefix)
                    .filter((prefix): prefix is string => !!prefix),
                ),
              )
              .filter((prefix, index, all) => all.indexOf(prefix) === index)
              .sort((a, b) => b.length - a.length);
            const prefix = prefixes.find((value) => next.startsWith(value));
            if (prefix) {
              const command = [...registry.resolve(next)].find(
                ({ command }) => command.prefix === prefix,
              )?.command;
              if (command) {
                setActiveCommand(command);
                setQuery(next.slice(prefix.length).trimStart());
                setSelected(0);
                setActiveView(
                  command.view
                    ? command.view(
                        next.slice(prefix.length).trimStart(),
                        context,
                      )
                    : null,
                );
                return;
              }
              const addon = addons.find(
                (entry) =>
                  entry.enabled &&
                  entry.commands.some((c) => c.prefix === prefix),
              );
              if (addon) {
                const name =
                  addon.commands.find((c) => c.prefix === prefix)?.name ??
                  addon.name;
                setQuery(next.slice(prefix.length).trimStart());
                setSelected(0);
                void host.addons
                  .readView(addon.id, "view.tsx")
                  .then((source) => {
                    if (!source) return;
                    setActiveAddonIcon(addon.icon);
                    setActiveAddonName(name);
                    setActiveView(
                      <AddonViewHost
                        addonId={addon.id}
                        addonName={name}
                        source={source}
                        context={context}
                      />,
                    );
                  });
                return;
              }
            }
            setQuery(next);
            setSelected(0);
            setActiveView(null);
            setActiveCommand(null);
          }}
        />
        {query && (
          <button
            type="button"
            className="search-clear"
            aria-label="Clear"
            onClick={() => {
              setQuery("");
              setSelected(0);

              if (!isScoped) {
                setActiveView(null);
                setActiveCommand(null);
              }

              inputRef.current?.focus();
            }}
          >
            <LuX />
          </button>
        )}
      </div>
      {inlineView ? (
        <div className="inline-view">{inlineView}</div>
      ) : (
        <ul className="result-list">
          {items.map(
            ({ key, icon: Icon, image, title, subtitle, prefix }, index) => (
              <li
                key={key}
                className={index === selected ? "selected" : ""}
                ref={
                  index === selected
                    ? (element) => element?.scrollIntoView({ block: "nearest" })
                    : undefined
                }
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setSelected(index);
                  activateItem(index);
                }}
              >
                <span className="result-icon">
                  {image ? (
                    <img src={image} alt="" width={24} height={24} />
                  ) : (
                    Icon && <Icon />
                  )}
                </span>
                <span className="result-copy">
                  <span className="result-title">{title}</span>
                  {subtitle && <small>{subtitle}</small>}
                </span>
                {prefix && <kbd className="result-prefix">{prefix}</kbd>}
              </li>
            ),
          )}
        </ul>
      )}
      {effectiveCommand || inlineView ? (
        <footer className="palette-footer">
          {effectiveCommand?.id === "apps.launch" ? (
            <>
              <span>
                <kbd>Enter</kbd> Run
              </span>
              <span>
                <kbd>Ctrl</kbd>
                <kbd>Enter</kbd> Run as administrator
              </span>
            </>
          ) : effectiveCommand?.id === "calculator.calculate" ? (
            <>
              <span>
                <kbd>Enter</kbd> Copy
              </span>
              <span>
                <kbd>Esc</kbd> Back
              </span>
            </>
          ) : effectiveCommand?.id === "terminal.run" ? (
            <>
              <span>
                <kbd>Enter</kbd> Run
              </span>
              <span>
                <kbd>Esc</kbd> Back
              </span>
            </>
          ) : effectiveCommand?.id === "settings.open" ? (
            <span>
              <kbd>Esc</kbd> Back
            </span>
          ) : (
            <>
              <span>
                <kbd>Enter</kbd> Open
              </span>
              <span>
                <kbd>Esc</kbd> Back
              </span>
            </>
          )}
        </footer>
      ) : (
        <footer className="palette-footer home-footer">
          <button
            type="button"
            className="footer-settings"
            onClick={openSettings}
          >
            <LuSettings />
            Settings
          </button>
        </footer>
      )}
    </main>
  );
}

function applyAppearance(values: Record<string, unknown>): void {
  const theme = String(values.theme ?? "Dark");
  const background = String(values.background ?? "System");
  document.documentElement.dataset.theme = theme.toLowerCase();
  document.documentElement.dataset.background = background.toLowerCase();
  document.documentElement.style.setProperty(
    "--palette-opacity",
    String(Number(values.opacity || 96) / 100),
  );
  document.documentElement.classList.toggle(
    "compact-palette",
    Boolean(values.compactSearch),
  );
}
