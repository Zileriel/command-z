import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { AddonInfo, AddonConfigOption, Context } from "../../sdk/index.ts";
import {
  Button,
  EmptyState,
  ErrorMessage,
  Input,
  LoadingState,
  ResultItem,
  ResultList,
  Row,
  Select,
  Tabs,
  Toggle,
} from "../../../addon-sdk/src/ui.tsx";

export interface AddonsViewState {
  tab: "Browse" | "Installed";
  detailId: string | null;
  detailTab: "Overview" | "Settings";
}

interface Props {
  context: Context;
  state: AddonsViewState;
  onStateChange(state: AddonsViewState): void;
}

export function AddonsView({ context, state, onStateChange }: Props) {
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

  const act = async (id: string, action: () => Promise<unknown>) => {
    setBusy(id);
    setError("");

    try {
      await action();
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy("");
    }
  };

  const updateState = (patch: Partial<AddonsViewState>) => {
    onStateChange({ ...state, ...patch });
  };

  const updateConfig = async (option: AddonConfigOption, value: unknown) => {
    if (!detail) return;

    setConfigValues((current) => ({ ...current, [option.id]: value }));

    try {
      await addons.setConfig(detail.id, option.id, value);
    } catch (reason) {
      setError(String(reason));
      const values = await addons.getConfig(detail.id);
      setConfigValues(values);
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
        <Input
          value={String(value)}
          placeholder={option.placeholder}
          disabled={!!busy}
          onChange={(event) => void updateConfig(option, event.target.value)}
        />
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
    [addon.display, addon.description, addon.category, addon.id, addon.author]
      .join(" ")
      .toLowerCase()
      .includes(search),
  );

  const icon = (addon: AddonInfo) =>
    addon.icon && <img src={addon.icon} alt="" width={34} height={34} />;

  const controls = (addon: AddonInfo) => (
    <Row onClick={(event) => event.stopPropagation()}>
      {addon.installed ? (
        <>
          <Toggle
            label="Enabled"
            checked={addon.enabled}
            disabled={!!busy}
            onChange={() =>
              void act(addon.id, () =>
                addons.setEnabled(addon.id, !addon.enabled),
              )
            }
          />
          <Button
            disabled={!!busy}
            onClick={() => void act(addon.id, () => addons.remove(addon.id))}
          >
            Uninstall
          </Button>
        </>
      ) : (
        <Button
          disabled={!!busy}
          onClick={() =>
            void act(addon.id, () => addons.installBuiltin(addon.id))
          }
        >
          {busy === addon.id ? "Installing…" : "Install"}
        </Button>
      )}
    </Row>
  );

  return (
    <div className="cz-view addons-view">
      <Row className="cz-between">
        <Tabs
          tabs={["Browse", "Installed"]}
          value={state.tab}
          onChange={(next) => {
            updateState({
              tab: next as AddonsViewState["tab"],
              detailId: null,
              detailTab: "Overview",
            });
          }}
        />
      </Row>

      <ErrorMessage>{error}</ErrorMessage>

      {detail ? (
        <>
          <Row className="cz-between addon-detail-heading">
            <Row>
              {icon(detail)}
              <div className="cz-copy">
                <strong>{detail.display}</strong>
                <small>
                  {detail.category ?? "Other"} · v{detail.version}
                  {detail.author ? ` · ${detail.author}` : ""}
                </small>
              </div>
            </Row>
            {controls(detail)}
          </Row>

          <Tabs
            tabs={["Overview", "Settings"]}
            value={state.detailTab}
            onChange={(next) =>
              updateState({
                detailTab: next as AddonsViewState["detailTab"],
              })
            }
          />

          {state.detailTab === "Overview" ? (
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
        <ResultList className="addons-grid">
          {visible.map((addon) => (
            <ResultItem
              key={addon.id}
              icon={icon(addon)}
              title={addon.display}
              subtitle={`${addon.category ?? "Other"} · ${addon.description ?? ""}`}
              actions={controls(addon)}
              onClick={() => updateState({ detailId: addon.id })}
            />
          ))}
          {!visible.length && <EmptyState>No matching addons</EmptyState>}
        </ResultList>
      )}
    </div>
  );
}
