import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { AddonInfo, AddonConfigOption, Context } from "../../sdk/index.ts";
import {
  EmptyState,
  ErrorMessage,
  Input,
  LoadingState,
  ResultItem,
  ResultList,
  Row,
  Select,
  TextArea,
  Tabs,
  Toggle,
  PageFooter,
} from "../../../addon-sdk/src/ui.tsx";

export interface AddonsPageState {
  tab: "Browse" | "Installed";
  detailId: string | null;
  detailTab: "Overview" | "Settings";
}

interface Props {
  context: Context;
  state: AddonsPageState;
  onStateChange(state: AddonsPageState): void;
}

export function AddonsPage({ context, state, onStateChange }: Props) {
  const { addons } = context.host;

  const [all, setAll] = useState<{
    installed: AddonInfo[];
    catalog: AddonInfo[];
  } | null>(null);
  const [readme, setReadme] = useState<string | null | undefined>();
  const [configValues, setConfigValues] = useState<Record<string, unknown>>({});
  const [configLoading, setConfigLoading] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const refresh = async () => {
    try {
      const [installed, catalog] = await Promise.all([
        addons.list(),
        addons.catalog(),
      ]);
      setAll({ installed, catalog });
    } catch (reason) {
      setError(String(reason));
    }
  };

  useEffect(() => {
    void refresh();
    return addons.onChanged(() => void refresh());
  }, [context.host]);

  const detail =
    all?.installed.find((addon) => addon.id === state.detailId) ??
    all?.catalog.find((addon) => addon.id === state.detailId);

  useEffect(() => {
    let active = true;
    setReadme(undefined);

    if (detail) {
      addons.readReadme(detail.id).then(
        (value) => active && setReadme(value),
        () => active && setReadme(null),
      );
    }

    return () => {
      active = false;
    };
  }, [detail?.id, context.host]);

  useEffect(() => {
    let active = true;

    if (!detail?.installed || state.detailTab !== "Settings") {
      setConfigValues({});
      return;
    }

    setConfigLoading(true);

    addons
      .getConfig(detail.id)
      .then(
        (values) => {
          if (active) setConfigValues(values);
        },
        (reason) => {
          if (active) setError(String(reason));
        },
      )
      .finally(() => {
        if (active) setConfigLoading(false);
      });

    return () => {
      active = false;
    };
  }, [detail?.id, detail?.installed, state.detailTab, context.host]);

  const runFooterAction = async (action: () => Promise<unknown>) => {
    if (!detail || busy) return;

    setBusy("footer");
    setError("");

    try {
      await action();
      await refresh();
      context.refresh();
    } catch (reason) {
      setError(String(reason));
    } finally {
      setBusy("");
    }
  };

  const updateState = (patch: Partial<AddonsPageState>) => {
    onStateChange({ ...state, ...patch });
  };

  const updateConfig = async (option: AddonConfigOption, value: unknown) => {
    if (!detail) return;

    const previous = configValues[option.id] ?? option.default;

    setConfigValues((current) => ({ ...current, [option.id]: value }));
    setError("");

    try {
      await addons.setConfig(detail.id, option.id, value);
    } catch (reason) {
      setError(String(reason));
      setConfigValues((current) => ({
        ...current,
        [option.id]: previous,
      }));
    }
  };

  const configControl = (option: AddonConfigOption) => {
    const value = configValues[option.id] ?? option.default ?? "";

    if (option.type === "boolean") {
      return (
        <Toggle
          label={option.label}
          checked={Boolean(value)}
          disabled={!!busy}
          onChange={(next) => void updateConfig(option, next)}
        />
      );
    }

    if (option.type === "select") {
      return (
        <label className="addon-config-field">
          <span>{option.label}</span>
          {option.description && <small>{option.description}</small>}
          <Select
            value={String(value)}
            disabled={!!busy}
            onChange={(event) => void updateConfig(option, event.target.value)}
          >
            {option.options?.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
        </label>
      );
    }

    if (option.type === "number") {
      return (
        <label className="addon-config-field">
          <span>{option.label}</span>
          {option.description && <small>{option.description}</small>}
          <Input
            type="number"
            value={String(value)}
            min={option.min}
            max={option.max}
            step={option.step}
            disabled={!!busy}
            onChange={(event) =>
              void updateConfig(option, Number(event.target.value))
            }
          />
        </label>
      );
    }

    return (
      <label className="addon-config-field">
        <span>{option.label}</span>
        {option.description && <small>{option.description}</small>}
        {option.multiline ? (
          <TextArea
            value={String(value)}
            placeholder={option.placeholder}
            disabled={!!busy}
            onChange={(event) => void updateConfig(option, event.target.value)}
          />
        ) : (
          <Input
            type={option.secret ? "password" : "text"}
            value={String(value)}
            placeholder={option.placeholder}
            disabled={!!busy}
            onChange={(event) => void updateConfig(option, event.target.value)}
          />
        )}
      </label>
    );
  };

  if (!all) {
    return error ? <ErrorMessage>{error}</ErrorMessage> : <LoadingState />;
  }

  const search = (context.search?.value ?? "").trim().toLowerCase();

  const source =
    state.tab === "Browse"
      ? all.catalog.filter((addon) => !addon.installed)
      : all.installed;

  const visible = source.filter((addon) =>
    [
      addon.displayName,
      addon.description,
      addon.category,
      addon.id,
      addon.author,
    ]
      .join(" ")
      .toLowerCase()
      .includes(search),
  );

  const groups = Object.entries(
    visible.reduce<Record<string, AddonInfo[]>>((groups, addon) => {
      const category = addon.category || "Other";

      (groups[category] ??= []).push(addon);

      return groups;
    }, {}),
  ).sort(([a], [b]) => a.localeCompare(b));

  const icon = (addon: AddonInfo) =>
    addon.icon && <img src={addon.icon} alt="" width={34} height={34} />;

  return (
    <div className="cz-page addons-page">
      <PageFooter target={context.footer}>
        {state.detailId ? (
          <>
            <div className="addon-footer-meta">
              {detail?.author && <span>{detail.author}</span>}
              {detail && <span>v{detail.version}</span>}
            </div>

            {detail && (
              <div className="addons-footer-actions">
                {detail.installed ? (
                  <>
                    <Toggle
                      label={detail.enabled ? "Enabled" : "Disabled"}
                      checked={detail.enabled}
                      disabled={!!busy}
                      onChange={(enabled) =>
                        void runFooterAction(() =>
                          addons.setEnabled(detail.id, enabled),
                        )
                      }
                    />

                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() =>
                        void runFooterAction(() => addons.remove(detail.id))
                      }
                    >
                      Uninstall
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() =>
                      void runFooterAction(() =>
                        addons.installBuiltin(detail.id),
                      )
                    }
                  >
                    {busy ? "Installing…" : "Install"}
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="addons-footer-actions">
            <button type="button" onClick={() => void addons.install()}>
              Install folder
            </button>

            <button type="button" onClick={() => void addons.createTemplate()}>
              Create addon
            </button>
          </div>
        )}
      </PageFooter>

      <ErrorMessage>{error}</ErrorMessage>

      {detail ? (
        <>
          {detail.installed ? (
            <div className="addon-detail-toolbar">
              <Tabs
                tabs={["Overview", "Settings"]}
                value={state.detailTab}
                onChange={(next) =>
                  updateState({
                    detailTab: next as AddonsPageState["detailTab"],
                  })
                }
              />
            </div>
          ) : null}

          {!detail.installed || state.detailTab === "Overview" ? (
            <article className="addon-readme">
              {readme === undefined ? (
                <LoadingState />
              ) : readme ? (
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    a: ({ href, children }) => (
                      <a
                        href={href}
                        onClick={(event) => {
                          event.preventDefault();
                          if (href) void context.host.openUrl(href);
                        }}
                      >
                        {children}
                      </a>
                    ),
                  }}
                >
                  {readme}
                </ReactMarkdown>
              ) : (
                <EmptyState>No README.md provided.</EmptyState>
              )}
            </article>
          ) : (
            <div className="addon-config">
              {!detail.installed ? (
                <EmptyState>Install this addon to configure it.</EmptyState>
              ) : configLoading ? (
                <LoadingState />
              ) : detail.config.length ? (
                detail.config.map((option) => (
                  <div className="addon-config-item" key={option.id}>
                    {configControl(option)}
                  </div>
                ))
              ) : (
                <EmptyState>
                  This addon has no configurable settings.
                </EmptyState>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <Row className="addons-catalog-toolbar">
            <Tabs
              tabs={["Browse", "Installed"]}
              value={state.tab}
              onChange={(next) =>
                updateState({
                  tab: next as AddonsPageState["tab"],
                  detailTab: "Overview",
                })
              }
            />
          </Row>

          <div className="addons-catalog">
            {groups.map(([category, addons]) => (
              <section className="addons-category" key={category}>
                <h3>{category}</h3>

                <ResultList className="addons-grid">
                  {addons.map((addon) => (
                    <ResultItem
                      key={addon.id}
                      icon={icon(addon)}
                      title={addon.displayName}
                      subtitle={addon.description}
                      onClick={() =>
                        updateState({
                          detailId: addon.id,
                          detailTab: "Overview",
                        })
                      }
                    />
                  ))}
                </ResultList>
              </section>
            ))}

            {!visible.length && <EmptyState>No matching addons</EmptyState>}
          </div>
        </>
      )}
    </div>
  );
}
