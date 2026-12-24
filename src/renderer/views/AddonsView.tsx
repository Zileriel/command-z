import { useEffect, useMemo, useState } from "react";
import type { AddonInfo, Context } from "../../sdk/index.ts";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function AddonsView({ context }: { context: Context }) {
  const [installed, setInstalled] = useState<AddonInfo[]>([]);
  const [catalog, setCatalog] = useState<AddonInfo[]>([]);
  const [tab, setTab] = useState<"browse" | "installed">("browse");
  const [detail, setDetail] = useState<AddonInfo | null>(null);
  const [readme, setReadme] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = context.search?.value ?? "";

  const refresh = async () => {
    const [nextInstalled, nextCatalog] = await Promise.all([
      context.host.addons.list(),
      context.host.addons.catalog(),
    ]);
    setInstalled(nextInstalled);
    setCatalog(nextCatalog);
  };

  useEffect(() => {
    void refresh();
    return context.host.addons.onChanged(refresh);
  }, [context.host]);

  useEffect(() => {
    let active = true;

    setReadme(null);

    if (detail) {
      void context.host.addons.readReadme(detail.id).then((content) => {
        if (active) setReadme(content);
      });
    }

    return () => {
      active = false;
    };
  }, [context.host, detail?.id]);

  const visibleCatalog = useMemo(() => {
    const text = query.trim().toLowerCase();
    return catalog.filter(
      (addon) =>
        !addon.installed &&
        (!text ||
          addon.name.toLowerCase().includes(text) ||
          addon.description?.toLowerCase().includes(text) ||
          addon.category?.toLowerCase().includes(text) ||
          addon.id.toLowerCase().includes(text)),
    );
  }, [catalog, query]);

  const visibleInstalled = useMemo(() => {
    const text = query.trim().toLowerCase();
    return installed.filter(
      (addon) =>
        !text ||
        addon.name.toLowerCase().includes(text) ||
        addon.description?.toLowerCase().includes(text) ||
        addon.category?.toLowerCase().includes(text) ||
        addon.id.toLowerCase().includes(text),
    );
  }, [installed, query]);

  const grouped = useMemo(() => {
    const groups = new Map<string, AddonInfo[]>();
    for (const addon of visibleCatalog) {
      const category = addon.category ?? "Other";
      groups.set(category, [...(groups.get(category) ?? []), addon]);
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [visibleCatalog]);

  const toggle = async (addon: AddonInfo, enabled: boolean) => {
    await context.host.addons.setEnabled(addon.id, enabled);
    setDetail((current) =>
      current?.id === addon.id ? { ...current, enabled } : current,
    );
    await refresh();
  };

  const install = async (addon: AddonInfo) => {
    setBusy(true);
    setError(null);

    try {
      const result = await context.host.addons.installBuiltin(addon.id);

      if (result) {
        setDetail(result);
        setTab("installed");
      }

      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const uninstall = async (addon: AddonInfo) => {
    setBusy(true);
    setError(null);

    try {
      await context.host.addons.remove(addon.id);
      setDetail(null);
      setTab("browse");
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const InstallButton = ({ addon }: { addon: AddonInfo }) => (
    <button
      type="button"
      className="styled-button"
      disabled={busy}
      onClick={(event) => {
        event.stopPropagation();
        void install(addon);
      }}
    >
      {busy ? "Installing…" : "Install"}
    </button>
  );

  const ToggleButton = ({ addon }: { addon: AddonInfo }) => (
    <button
      type="button"
      role="switch"
      aria-checked={addon.enabled}
      aria-label={`${addon.enabled ? "Disable" : "Enable"} ${addon.name}`}
      className={`toggle-control ${addon.enabled ? "on" : ""}`}
      onClick={(event) => {
        event.stopPropagation();
        void toggle(addon, !addon.enabled);
      }}
    >
      <span />
    </button>
  );

  return (
    <div className="addons-view">
      <div className="addons-toolbar">
        <div className="addons-tabs">
          <button
            type="button"
            className={tab === "browse" ? "active" : ""}
            onClick={() => setTab("browse")}
          >
            Browse
          </button>
          <button
            type="button"
            className={tab === "installed" ? "active" : ""}
            onClick={() => setTab("installed")}
          >
            Installed
          </button>
        </div>
      </div>
      {error && <p className="addon-empty">{error}</p>}
      <div className="addons-content">
        {detail ? (
          <section className="addon-detail">
            <button
              type="button"
              className="addon-detail-back"
              onClick={() => setDetail(null)}
            >
              Back
            </button>
            {detail.icon ? (
              <img src={detail.icon} alt="" />
            ) : (
              <div className="addon-card-mark">
                {detail.name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="addon-detail-copy">
              <span>{detail.category ?? "Addons"}</span>
              <h2>{detail.name}</h2>
              <p>{detail.description ?? "Addon for Command-Z."}</p>
              {detail.installed ? (
                <ToggleButton addon={detail} />
              ) : (
                <InstallButton addon={detail} />
              )}
            </div>
            <article className="addon-readme">
              {readme ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {readme}
                </ReactMarkdown>
              ) : (
                <p>No README.md provided.</p>
              )}
            </article>

            {detail.installed && (
              <button
                type="button"
                className="styled-button"
                disabled={busy}
                onClick={() => void uninstall(detail)}
              >
                Uninstall addon
              </button>
            )}
          </section>
        ) : tab === "browse" ? (
          grouped.map(([category, addons]) => (
            <section className="addon-category" key={category}>
              <h2>{category}</h2>
              <div className="addon-grid">
                {addons.map((addon) => (
                  <article
                    className="addon-card"
                    key={addon.id}
                    onClick={() => setDetail(addon)}
                  >
                    {addon.icon ? (
                      <img
                        className="addon-card-icon"
                        src={addon.icon}
                        alt=""
                      />
                    ) : (
                      <div className="addon-card-mark">
                        {addon.name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="addon-card-copy">
                      <strong>{addon.name}</strong>
                      <small>{addon.description}</small>
                    </div>
                    <InstallButton addon={addon} />
                  </article>
                ))}
              </div>
            </section>
          ))
        ) : (
          <section className="addon-category">
            <h2>Installed addons</h2>
            <div className="addon-grid">
              {visibleInstalled.map((addon) => (
                <article
                  className="addon-card"
                  key={addon.id}
                  onClick={() => setDetail(addon)}
                >
                  {addon.icon ? (
                    <img className="addon-card-icon" src={addon.icon} alt="" />
                  ) : (
                    <div className="addon-card-mark">
                      {addon.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="addon-card-copy">
                    <strong>{addon.name}</strong>
                    <small>{addon.description ?? addon.directory}</small>
                  </div>
                  <ToggleButton addon={addon} />
                </article>
              ))}
              {!visibleInstalled.length && (
                <p className="addon-empty">No installed addons</p>
              )}
            </div>
          </section>
        )}
      </div>
      <footer className="addons-footer">
        <button
          type="button"
          onClick={async () => {
            await context.host.addons.install();
            await refresh();
          }}
        >
          Install addon folder
        </button>
        <button
          type="button"
          onClick={async () => {
            await context.host.addons.createTemplate();
            await refresh();
          }}
        >
          Create addon
        </button>
      </footer>
    </div>
  );
}
