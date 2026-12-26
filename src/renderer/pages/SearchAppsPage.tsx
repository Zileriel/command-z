import { useEffect, useRef, useState } from "react";
import { LuCircleX, LuLoaderCircle, LuTrash2 } from "react-icons/lu";
import { FooterHint, PageFooter } from "../../../addon-sdk/src/ui.tsx";
import type { AppInfo, Context } from "../../sdk/index.ts";

export function SearchAppsPage({
  input,
  context,
}: {
  input: string;
  context: Context;
}) {
  const [apps, setApps] = useState<AppInfo[]>([]);
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<{
    id: string;
    action: "terminate" | "uninstall";
  } | null>(null);
  const busyRef = useRef(false);
  const selectedRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const stop = context.host.apps.onUpdate(setApps);
    void context.host.apps.refresh();
    return stop;
  }, [context.host]);

  const text = input.trim().toLowerCase();
  const filtered = apps
    .filter((app) => !text || app.name.toLowerCase().includes(text))
    .sort((a, b) => {
      if (text) {
        const aStart = a.name.toLowerCase().startsWith(text);
        const bStart = b.name.toLowerCase().startsWith(text);
        if (aStart !== bStart) return aStart ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });
  const selectedApp = filtered[Math.min(selected, filtered.length - 1)];

  useEffect(() => {
    selectedRef.current?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }, [selected, input]);

  useEffect(() => setSelected(0), [input]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        setSelected((current) =>
          filtered.length
            ? (current + step + filtered.length) % filtered.length
            : 0,
        );
      }
      if (event.key === "Enter" && selectedApp) {
        event.preventDefault();
        if (event.ctrlKey) {
          void context.host.apps.launchAdmin(selectedApp.id);
        } else {
          void context.host.apps.launch(selectedApp.id);
        }
        void context.host.hide();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [filtered.length, selectedApp?.id, context.host]);

  async function runAction(action: "terminate" | "uninstall") {
    if (!selectedApp || busyRef.current) return;

    const id = selectedApp.id;
    busyRef.current = true;
    setBusy({ id, action });
    setError("");

    try {
      await context.host.apps[action](id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      try {
        await context.host.apps.refresh();
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : String(reason));
      } finally {
        busyRef.current = false;
        setBusy(null);
      }
    }
  }

  return (
    <div className="search-apps-page">
      <PageFooter target={context.footer}>
        <div className="apps-footer-hints">
          <FooterHint keys={["Enter"]}>Run</FooterHint>
          <FooterHint keys={["Ctrl", "Enter"]}>Run as administrator</FooterHint>
          {error && <span className="apps-footer-error">{error}</span>}
        </div>
        {selectedApp && (
          <div className="apps-footer-actions">
            {selectedApp.running && selectedApp.terminable && (
              <button
                type="button"
                disabled={!!busy}
                aria-busy={
                  busy?.id === selectedApp.id && busy.action === "terminate"
                }
                onClick={() => void runAction("terminate")}
              >
                {busy?.id === selectedApp.id && busy.action === "terminate" ? (
                  <LuLoaderCircle className="apps-action-spinner" />
                ) : (
                  <LuCircleX />
                )}
                Terminate
              </button>
            )}
            {selectedApp.uninstallable && (
              <button
                type="button"
                className="destructive"
                disabled={!!busy}
                aria-busy={
                  busy?.id === selectedApp.id && busy.action === "uninstall"
                }
                onClick={() => void runAction("uninstall")}
              >
                {busy?.id === selectedApp.id && busy.action === "uninstall" ? (
                  <LuLoaderCircle className="apps-action-spinner" />
                ) : (
                  <LuTrash2 />
                )}
                Uninstall
              </button>
            )}
          </div>
        )}
      </PageFooter>
      <div className="apps-list">
        {filtered.map((app, index) => (
          <button
            type="button"
            key={app.id}
            ref={index === selected ? selectedRef : undefined}
            className={index === selected ? "selected" : ""}
            onMouseEnter={() => setSelected(index)}
            onClick={() => {
              void context.host.apps.launch(app.id);
              void context.host.hide();
            }}
          >
            {app.icon ? (
              <img src={app.icon} alt="" />
            ) : (
              <span className="app-fallback" />
            )}
            <span>
              <strong>{app.name}</strong>
              <small>{app.running ? "Running" : "Application"}</small>
            </span>
          </button>
        ))}
        {!filtered.length && (
          <div className="empty-state">No applications found</div>
        )}
      </div>
      {selectedApp && (
        <aside className="app-details">
          {selectedApp.icon ? (
            <img src={selectedApp.icon} alt="" />
          ) : (
            <span className="app-fallback large" />
          )}
          <strong>{selectedApp.name}</strong>
          <dl>
            <dt>Type</dt>
            <dd>Application</dd>
            <dt>Path</dt>
            <dd>{selectedApp.id}</dd>
          </dl>
        </aside>
      )}
    </div>
  );
}
