import { useCallback, useEffect, useRef, useState } from "react";
import {
  LuChevronLeft,
  LuSearch,
  LuSettings,
  LuX,
  LuPuzzle,
} from "react-icons/lu";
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
import { AddonViewHost } from "./views/AddonViewHost.tsx";
import { ErrorMessage, LoadingState, Toggle } from "../../addon-sdk/src/ui.tsx";
import { AddonsView, type AddonsViewState } from "./views/AddonsView.tsx";

const registry = new Registry();
extensions.forEach((extension) => registry.register(extension));

interface AddonTarget {
  addonId: string;
  commandId: string;
  itemId: string;
  name: string;
  view?: string;
  icon?: string;
}

type ActiveView =
  | { type: "addons"; state: AddonsViewState }
  | ({ type: "addon"; source: string | null; error?: string } & AddonTarget);

interface NavigationEntry {
  query: string;
  selected: number;
  activeView: ActiveView | null;
  activeCommand: Command | null;
}

export default function Palette() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [, setVersion] = useState(0);
  const [activeView, setActiveView] = useState<ActiveView | null>(null);
  const [addons, setAddons] = useState<AddonInfo[]>([]);
  const [detailAddon, setDetailAddon] = useState<AddonInfo | null>(null);
  const [addonActionBusy, setAddonActionBusy] = useState(false);
  const [addonActionError, setAddonActionError] = useState("");
  const [addonResults, setAddonResults] = useState<AddonResult[]>([]);
  const [activeCommand, setActiveCommand] = useState<Command | null>(null);
  const [navigation, setNavigation] = useState<NavigationEntry[]>([]);

  const openRequest = useRef(0);

  const detailId =
    activeView?.type === "addons" ? activeView.state.detailId : null;

  const activeAddonIcon =
    activeView?.type === "addon"
      ? activeView.icon
      : detailId
        ? detailAddon?.icon
        : undefined;

  const activeAddonName =
    activeView?.type === "addon"
      ? activeView.name
      : detailId
        ? (detailAddon?.display ?? "Addon")
        : activeView?.type === "addons"
          ? "Addons"
          : undefined;

  const inputRef = useRef<HTMLInputElement>(null);

  const host = window.electronAPI;

  useEffect(() => {
    let cancelled = false;

    if (!detailId) {
      setDetailAddon(null);
      return;
    }

    setDetailAddon(null);

    Promise.all([host.addons.list(), host.addons.catalog()])
      .then(([installed, catalog]) => {
        if (cancelled) return;

        setDetailAddon(
          installed.find((addon) => addon.id === detailId) ??
            catalog.find((addon) => addon.id === detailId) ??
            null,
        );
      })
      .catch(console.error);

    return () => {
      cancelled = true;
    };
  }, [detailId, host]);

  const runAddonAction = async (action: () => Promise<unknown>) => {
    if (!detailId || addonActionBusy) return;

    setAddonActionBusy(true);
    setAddonActionError("");

    try {
      await action();

      const [installed, catalog] = await Promise.all([
        host.addons.list(),
        host.addons.catalog(),
      ]);

      setAddons(installed);

      setDetailAddon(
        installed.find((addon) => addon.id === detailId) ??
          catalog.find((addon) => addon.id === detailId) ??
          null,
      );
    } catch (error) {
      setAddonActionError(String(error));
    } finally {
      setAddonActionBusy(false);
    }
  };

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

  const pushCurrentView = () => {
    setNavigation((current) => [
      ...current,
      {
        query,
        selected,
        activeView,
        activeCommand,
      },
    ]);
  };

  const resetView = (input = "") => {
    openRequest.current++;
    submitHandler.current = null;
    setNavigation([]);
    setActiveView(null);
    setActiveCommand(null);
    setQuery(input);
    setSelected(0);
  };

  const goBack = () => {
    if (activeView?.type === "addons" && activeView.state.detailId) {
      setActiveView({
        ...activeView,
        state: {
          ...activeView.state,
          detailId: null,
          detailTab: "Overview",
        },
      });
      return;
    }

    const previous = navigation.at(-1);

    if (!previous) {
      resetView();
      return;
    }

    openRequest.current++;
    submitHandler.current = null;
    setNavigation((current) => current.slice(0, -1));
    setQuery(previous.query);
    setSelected(previous.selected);
    setActiveView(previous.activeView);
    setActiveCommand(previous.activeCommand);
  };

  const openAddons = () => {
    pushCurrentView();
    openRequest.current++;
    submitHandler.current = null;
    setActiveCommand(null);
    setActiveView({
      type: "addons",
      state: {
        tab: "Browse",
        detailId: null,
        detailTab: "Overview",
      },
    });
    setQuery("");
    setSelected(0);
  };

  const updateAddonsState = (state: AddonsViewState) => {
    setActiveView((current) =>
      current?.type === "addons" ? { ...current, state } : current,
    );
  };

  const openCommandView = (command: Command, input: string) => {
    pushCurrentView();
    openRequest.current++;
    submitHandler.current = null;
    setActiveView(null);
    setActiveCommand(command);
    setQuery(input);
    setSelected(0);
  };

  const openAddon = async (
    target: AddonTarget,
    input = "",
    keepInput = false,
  ) => {
    if (!target.view) {
      await host.addons.execute(
        target.addonId,
        target.commandId,
        target.itemId,
        input,
      );
      return;
    }

    pushCurrentView();
    openRequest.current++;
    submitHandler.current = null;
    setActiveCommand(null);

    const request = openRequest.current;
    const view: ActiveView = { type: "addon", ...target, source: null };

    setActiveView(view);
    setQuery(keepInput ? input : "");
    setSelected(0);

    try {
      const source = await host.addons.readView(target.addonId, target.view);
      if (!source) throw new Error("This addon view is unavailable.");

      if (request === openRequest.current) {
        setActiveView({ ...view, source });
      }
    } catch (reason) {
      if (request === openRequest.current) {
        setActiveView({ ...view, error: String(reason) });
      }
    }
  };

  const openSettings = () => {
    const command =
      registry.resolve("").find(({ command }) => command.id === "settings.open")
        ?.command ?? settingsExtension.commands[0];

    openCommandView(command, "");
  };

  const resolved = registry.resolve(query);
  const effectiveCommand = activeCommand;

  const inlineView = activeCommand?.view ? (
    activeCommand.id === "settings.open" ? (
      <SettingsView context={viewContext} onManageAddons={openAddons} />
    ) : (
      activeCommand.view(query, viewContext)
    )
  ) : activeView?.type === "addons" ? (
    <AddonsView
      context={viewContext}
      state={activeView.state}
      onStateChange={updateAddonsState}
    />
  ) : activeView?.type === "addon" ? (
    activeView.error ? (
      <ErrorMessage>{activeView.error}</ErrorMessage>
    ) : activeView.source === null ? (
      <LoadingState />
    ) : (
      <AddonViewHost
        addonId={activeView.addonId}
        addonName={activeView.name}
        source={activeView.source}
        context={viewContext}
      />
    )
  ) : null;

  const isScoped = Boolean(activeCommand || activeView);

  const headerActive = effectiveCommand || activeAddonName || inlineView;

  const EffectiveIcon =
    activeView?.type === "addons"
      ? LuPuzzle
      : effectiveCommand?.id === "settings.open" ||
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
          addon.commands
            .filter((command) => !command.hiddenOnHome)
            .map((command) => ({
              key: `addon:${addon.id}:${command.id}`,
              title: command.name,
              subtitle: command.description ?? addon.display,
              prefix: command.prefix,
              image: addon.icon,
              run: () =>
                openAddon({
                  addonId: addon.id,
                  commandId: command.id,
                  itemId: `${addon.id}:${command.id}`,
                  name: command.name,
                  view: command.view,
                  icon: addon.icon,
                }),
            })),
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
        fallback: command.fallback && !command.match?.(input),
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
          priority: command.priority,
          fallback: command.fallback && !command.match?.(input),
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
        fallback: addon.fallback,
        run: () =>
          openAddon(
            {
              addonId: addon.addonId,
              commandId: addon.commandId,
              itemId: addon.key,
              name: addon.title,
              view: addon.view,
              icon: addon.image,
            },
            query,
            addon.fallback,
          ),
      })),
    );
    items.sort(
      (a, b) =>
        Number(!!a.fallback) - Number(!!b.fallback) ||
        (b.priority ?? 0) - (a.priority ?? 0) ||
        a.title.localeCompare(b.title),
    );
  }

  const closeView = () => resetView();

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
          closeView();
        }
        if (!detailId) {
          if (values.selectSearchText) inputRef.current?.select();
          else inputRef.current?.focus();
        }
        applyAppearance(values);
      }),
    [host, activeCommand, query],
  );

  useEffect(() => {
    if (detailId) {
      inputRef.current?.blur();
    }
  }, [detailId]);

  useEffect(() => {
    void host.settings.getAll().then(applyAppearance);
    void host.addons.list().then(setAddons);
    return host.addons.onChanged(() => {
      void host.addons.list().then((list) => {
        setAddons(list);
      });
    });
  }, [host]);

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
  }, [host, query, isScoped, addons]);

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
        goBack();
      } else {
        void host.hide();
      }

      event.preventDefault();
      return;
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
                goBack();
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
          autoFocus={!detailId}
          value={detailId ? (activeAddonName ?? "") : query}
          readOnly={Boolean(detailId)}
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
                return;
              }
              const found = addons
                .filter((addon) => addon.enabled)
                .flatMap((addon) =>
                  addon.commands.map((entry) => ({ addon, entry })),
                )
                .find(({ entry }) => entry.prefix === prefix);
              const view = found && found.entry.view;
              if (found && view) {
                void openAddon(
                  {
                    addonId: found.addon.id,
                    commandId: found.entry.id,
                    itemId: `${found.addon.id}:${found.entry.id}`,
                    name: found.entry.name,
                    view,
                    icon: found.addon.icon,
                  },
                  next.slice(prefix.length).trimStart(),
                  true,
                );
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
      {activeView?.type === "addons" ? (
        <footer className="palette-footer addons-footer">
          {detailId ? (
            <>
              <div className="addon-footer-meta">
                {detailAddon?.author && <span>{detailAddon.author}</span>}
                {detailAddon && <span>v{detailAddon.version}</span>}
                {addonActionError && (
                  <span className="addon-footer-error">{addonActionError}</span>
                )}
              </div>

              {detailAddon && (
                <div className="addons-footer-actions">
                  {detailAddon.installed ? (
                    <>
                      <Toggle
                        label={detailAddon.enabled ? "Enabled" : "Disabled"}
                        checked={detailAddon.enabled}
                        disabled={addonActionBusy}
                        onChange={(enabled) => {
                          void runAddonAction(() =>
                            host.addons.setEnabled(detailAddon.id, enabled),
                          );
                        }}
                      />

                      <button
                        type="button"
                        disabled={addonActionBusy}
                        onClick={() =>
                          void runAddonAction(() =>
                            host.addons.remove(detailAddon.id),
                          )
                        }
                      >
                        Uninstall
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={addonActionBusy}
                      onClick={() =>
                        void runAddonAction(() =>
                          host.addons.installBuiltin(detailAddon.id),
                        )
                      }
                    >
                      {addonActionBusy ? "Installing…" : "Install"}
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="addons-footer-actions">
              <button type="button" onClick={() => void host.addons.install()}>
                Install folder
              </button>

              <button
                type="button"
                onClick={() => void host.addons.createTemplate()}
              >
                Create addon
              </button>
            </div>
          )}
        </footer>
      ) : effectiveCommand || inlineView ? (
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
