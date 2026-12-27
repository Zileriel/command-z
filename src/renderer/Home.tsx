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
import { SettingsPage } from "./pages/SettingsPage.tsx";
import { ErrorMessage, LoadingState } from "../../addon-sdk/src/ui.tsx";
import { AddonPageHost } from "./pages/AddonPageHost.tsx";
import { AddonsPage, type AddonsPageState } from "./pages/AddonsPage.tsx";

const registry = new Registry();
extensions.forEach((extension) => registry.register(extension));

interface AddonTarget {
  addonId: string;
  commandId: string;
  itemId: string;
  name: string;
  page?: string;
  icon?: string;
}

type ActivePage =
  | { type: "addons"; state: AddonsPageState }
  | ({ type: "addon"; source: string | null; error?: string } & AddonTarget);

interface NavigationEntry {
  query: string;
  selected: number;
  activePage: ActivePage | null;
  activeCommand: Command | null;
}

export default function Home() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [, setVersion] = useState(0);
  const [activePage, setActivePage] = useState<ActivePage | null>(null);
  const [addons, setAddons] = useState<AddonInfo[]>([]);
  const [detailAddon, setDetailAddon] = useState<AddonInfo | null>(null);
  const [addonResults, setAddonResults] = useState<AddonResult[]>([]);
  const [activeCommand, setActiveCommand] = useState<Command | null>(null);
  const [navigation, setNavigation] = useState<NavigationEntry[]>([]);
  const [footerTarget, setFooterTarget] = useState<HTMLElement | null>(null);

  const openRequest = useRef(0);

  const detailId =
    activePage?.type === "addons" ? activePage.state.detailId : null;

  const activeAddonIcon =
    activePage?.type === "addon"
      ? activePage.icon
      : detailId
        ? detailAddon?.icon
        : undefined;

  const activeAddonName =
    activePage?.type === "addon"
      ? activePage.name
      : detailId
        ? (detailAddon?.displayName ?? "Addon")
        : activePage?.type === "addons"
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

  const pageContext: Context = {
    host,
    refresh,
    footer: footerTarget,
    search: {
      value: query,
      setValue: setSearchValue,
      onSubmit: onSearchSubmit,
    },
  };

  const pushCurrentPage = () => {
    setNavigation((current) => [
      ...current,
      {
        query,
        selected,
        activePage,
        activeCommand,
      },
    ]);
  };

  const resetPage = (input = "") => {
    openRequest.current++;
    submitHandler.current = null;
    setNavigation([]);
    setActivePage(null);
    setActiveCommand(null);
    setQuery(input);
    setSelected(0);
  };

  const goBack = () => {
    if (activePage?.type === "addons" && activePage.state.detailId) {
      setActivePage({
        ...activePage,
        state: {
          ...activePage.state,
          detailId: null,
          detailTab: "Overview",
        },
      });
      return;
    }

    const previous = navigation.at(-1);

    if (!previous) {
      resetPage();
      return;
    }

    openRequest.current++;
    submitHandler.current = null;
    setNavigation((current) => current.slice(0, -1));
    setQuery(previous.query);
    setSelected(previous.selected);
    setActivePage(previous.activePage);
    setActiveCommand(previous.activeCommand);
  };

  const openAddons = () => {
    pushCurrentPage();
    openRequest.current++;
    submitHandler.current = null;
    setActiveCommand(null);
    setActivePage({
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

  const updateAddonsState = (state: AddonsPageState) => {
    setActivePage((current) =>
      current?.type === "addons" ? { ...current, state } : current,
    );
  };

  const openCommandPage = (command: Command, input: string) => {
    pushCurrentPage();
    openRequest.current++;
    submitHandler.current = null;
    setActivePage(null);
    setActiveCommand(command);
    setQuery(input);
    setSelected(0);
  };

  const openAddon = async (
    target: AddonTarget,
    input = "",
    keepInput = false,
  ) => {
    if (!target.page) {
      await host.addons.execute(
        target.addonId,
        target.commandId,
        target.itemId,
        input,
      );
      return;
    }

    pushCurrentPage();
    openRequest.current++;
    submitHandler.current = null;
    setActiveCommand(null);

    const request = openRequest.current;
    const page: ActivePage = { type: "addon", ...target, source: null };

    setActivePage(page);
    setQuery(keepInput ? input : "");
    setSelected(0);

    try {
      const source = await host.addons.readPage(target.addonId, target.page);
      if (!source) throw new Error("This addon page is unavailable.");

      if (request === openRequest.current) {
        setActivePage({ ...page, source });
      }
    } catch (reason) {
      if (request === openRequest.current) {
        setActivePage({ ...page, error: String(reason) });
      }
    }
  };

  const openSettings = () => {
    const command =
      registry.resolve("").find(({ command }) => command.id === "settings.open")
        ?.command ?? settingsExtension.commands[0];

    openCommandPage(command, "");
  };

  const resolved = registry.resolve(query);
  const effectiveCommand = activeCommand;

  const inlinePage = activeCommand?.page ? (
    activeCommand.id === "settings.open" ? (
      <SettingsPage context={pageContext} onManageAddons={openAddons} />
    ) : (
      activeCommand.page(query, pageContext)
    )
  ) : activePage?.type === "addons" ? (
    <AddonsPage
      context={pageContext}
      state={activePage.state}
      onStateChange={updateAddonsState}
    />
  ) : activePage?.type === "addon" ? (
    activePage.error ? (
      <ErrorMessage>{activePage.error}</ErrorMessage>
    ) : activePage.source === null ? (
      <LoadingState />
    ) : (
      <AddonPageHost
        addonId={activePage.addonId}
        addonName={activePage.name}
        source={activePage.source}
        context={pageContext}
      />
    )
  ) : null;

  const isScoped = Boolean(activeCommand || activePage);

  const headerActive = effectiveCommand || activeAddonName || inlinePage;

  const EffectiveIcon =
    activePage?.type === "addons"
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
      .filter(({ command }) => !command.hidden)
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
            .filter((command) => !command.hidden)
            .map((command) => ({
              key: `addon:${addon.id}:${command.id}`,
              title: command.name,
              subtitle: command.description ?? addon.displayName,
              prefix: command.prefix,
              image: addon.icon,
              run: () =>
                openAddon({
                  addonId: addon.id,
                  commandId: command.id,
                  itemId: `${addon.id}:${command.id}`,
                  name: command.name,
                  page: command.page,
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
          (command.page ? () => openCommandPage(command, input) : undefined),
      }));
      if (!produced.length && command.page) {
        commandItems.push({
          key: `${command.id}:open`,
          title: command.name,
          subtitle: input,
          icon: command.icon,
          priority: command.priority,
          fallback: command.fallback && !command.match?.(input),
          run: () => openCommandPage(command, input),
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
              page: addon.page,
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

  const closePage = () => resetPage();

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
          closePage();
        } else if (values.returnHome === "Last search" && activeCommand) {
          setQuery(query);
        } else if (!values.keepSearchText) {
          closePage();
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
          .filter(({ command: registered }) => !registered.hidden)
          .find(({ command: registered }) => registered.id === item.commandId)
          ?.command ??
        registry
          .resolve("")
          .find(({ command: registered }) => registered.id === item.commandId)
          ?.command;
      if (command?.page) {
        openCommandPage(command, "");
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
    if (
      isScoped &&
      event.key === "Enter" &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      const handler = submitHandler.current;

      if (handler) {
        event.preventDefault();
        void handler(query);
        return;
      }
    }

    if (event.key === "Escape") {
      if (inlinePage || activePage) {
        goBack();
      } else {
        void host.hide();
      }

      event.preventDefault();
      return;
    }

    if (
      event.key === "Enter" &&
      !isScoped &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.shiftKey
    ) {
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
    <main
      className="home"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        if (event.target === inputRef.current) return;
        event.preventDefault();
        if (inlinePage || activePage) goBack();
        else void host.hide();
        inputRef.current?.focus();
      }}
    >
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
              const page = found && found.entry.page;
              if (found && page) {
                void openAddon(
                  {
                    addonId: found.addon.id,
                    commandId: found.entry.id,
                    itemId: `${found.addon.id}:${found.entry.id}`,
                    name: found.entry.name,
                    page,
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
            setActivePage(null);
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
                setActivePage(null);
                setActiveCommand(null);
              }

              inputRef.current?.focus();
            }}
          >
            <LuX />
          </button>
        )}
      </div>
      {inlinePage ? (
        <div className="inline-page">{inlinePage}</div>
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
      <footer
        ref={setFooterTarget}
        className={isScoped ? "home-footer" : "home-footer home-footer"}
      >
        <div className="home-footer-default">
          {isScoped ? (
            <>
              <span>
                <kbd>Enter</kbd> Open
              </span>
              <span>
                <kbd>Esc</kbd> Back
              </span>
            </>
          ) : (
            <button
              type="button"
              className="footer-settings"
              onClick={openSettings}
            >
              <LuSettings /> Settings
            </button>
          )}
        </div>
      </footer>
    </main>
  );
}

function applyAppearance(values: Record<string, unknown>): void {
  const theme = String(values.theme ?? "Dark");
  const background = String(values.background ?? "System");
  document.documentElement.dataset.theme = theme.toLowerCase();
  document.documentElement.dataset.background = background.toLowerCase();
  document.documentElement.style.setProperty(
    "--home-opacity",
    String(Number(values.opacity || 96) / 100),
  );
  document.documentElement.classList.toggle(
    "compact-home",
    Boolean(values.compactSearch),
  );
}
