import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { AddonInfo, Context } from "../../sdk/index.ts";
import {
  Button,
  Checkbox,
  EmptyState,
  ErrorMessage,
  LoadingState,
  ResultItem,
  ResultList,
  Row,
  Tabs,
} from "../../../addon-sdk/src/ui.tsx";

export function AddonsView({ context }: { context: Context }) {
  const { addons } = context.host;
  const [all, setAll] = useState<{
    installed: AddonInfo[];
    catalog: AddonInfo[];
  } | null>(null);
  const [tab, setTab] = useState("Browse");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [readme, setReadme] = useState<string | null | undefined>();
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

  useEffect(() => {
    let active = true;
    setReadme(undefined);
    if (detailId) {
      addons.readReadme(detailId).then(
        (text) => active && setReadme(text),
        () => active && setReadme(null),
      );
    }
    return () => {
      active = false;
    };
  }, [context.host, detailId]);

  const act = async (id: string, action: () => Promise<unknown>) => {
    setBusy(id);
    setError("");
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
    await refresh();
    setBusy("");
  };

  const controls = (addon: AddonInfo) => (
    <Row onClick={(event) => event.stopPropagation()}>
      {addon.installed ? (
        <Checkbox
          label="Enabled"
          checked={addon.enabled}
          disabled={!!busy}
          onChange={() =>
            void act(addon.id, () =>
              addons.setEnabled(addon.id, !addon.enabled),
            )
          }
        />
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

  if (!all)
    return error ? <ErrorMessage>{error}</ErrorMessage> : <LoadingState />;

  const text = (context.search?.value ?? "").trim().toLowerCase();
  const source =
    tab === "Browse"
      ? all.catalog.filter((addon) => !addon.installed)
      : all.installed;
  const visible = source.filter((addon) =>
    [addon.name, addon.description, addon.category, addon.id]
      .join(" ")
      .toLowerCase()
      .includes(text),
  );
  const detail =
    all.installed.find((addon) => addon.id === detailId) ??
    all.catalog.find((addon) => addon.id === detailId);
  const icon = (addon: AddonInfo) =>
    addon.icon && <img src={addon.icon} alt="" width={34} height={34} />;

  return (
    <div className="cz-view">
      <Row className="cz-between">
        <Tabs
          tabs={["Browse", "Installed"]}
          value={tab}
          onChange={(next) => {
            setTab(next);
            setDetailId(null);
          }}
        />
        <Row>
          <Button onClick={() => void act("folder", () => addons.install())}>
            Install folder
          </Button>
          <Button
            onClick={() => void act("template", () => addons.createTemplate())}
          >
            Create addon
          </Button>
        </Row>
      </Row>
      <ErrorMessage>{error}</ErrorMessage>
      {detail ? (
        <>
          <Row className="cz-between">
            <Button onClick={() => setDetailId(null)}>Back</Button>
            <Row>
              {controls(detail)}
              {detail.installed && (
                <Button
                  disabled={!!busy}
                  onClick={() =>
                    void act(detail.id, () => addons.remove(detail.id))
                  }
                >
                  Uninstall
                </Button>
              )}
            </Row>
          </Row>
          <ResultItem
            icon={icon(detail)}
            title={detail.name}
            subtitle={detail.description}
          />
          <ResultList>
            {detail.commands.map((command) => (
              <ResultItem
                key={command.id}
                title={command.name}
                subtitle={command.prefix ?? command.description}
              />
            ))}
          </ResultList>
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
        </>
      ) : (
        <ResultList>
          {visible.map((addon) => (
            <ResultItem
              key={addon.id}
              icon={icon(addon)}
              title={addon.name}
              subtitle={`${addon.category ?? "Other"} · ${addon.description ?? ""}`}
              actions={controls(addon)}
              onClick={() => setDetailId(addon.id)}
            />
          ))}
          {!visible.length && <EmptyState>No matching addons</EmptyState>}
        </ResultList>
      )}
    </div>
  );
}
