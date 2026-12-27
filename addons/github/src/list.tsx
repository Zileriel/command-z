import React, { useEffect, useState } from "react";
import type { AddonPageProps } from "@zileriel/command-z";
import {
  EmptyState,
  ErrorMessage,
  FooterHint,
  LoadingState,
  PageFooter,
  ResultItem,
  ResultList,
  useSubmit,
} from "command-z/ui";
import "./style.css";

interface Entry {
  id: string;
  fullName?: string;
  title: string;
  detail: string;
  meta: string;
  url: string;
  path?: string;
  cloning?: boolean;
}

type View = "repos" | "pulls" | "issues" | "search";

export function GitHubList({
  addonId,
  host,
  search,
  footer,
  view,
}: AddonPageProps & { view: View }) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Entry[] | null>(null);
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [busy, setBusy] = useState<string[]>([]);
  const [reload, setReload] = useState({ count: 0, force: false });

  const call = <T,>(action: string, input: object) =>
    new Promise<T>((resolve, reject) => {
      host.addons.stream(
        addonId,
        view,
        action,
        JSON.stringify(input),
        (event) => {
          if (event.type === "done") resolve(event.result as T);
          if (event.type === "error") reject(new Error(event.error));
        },
      );
    });

  useEffect(() => {
    setItems(null);
    setSelected(0);
    setError("");
  }, [query]);

  useEffect(() => {
    let active = true;
    call<{ items: Entry[]; warning: string }>("load", {
      view,
      query,
      force: reload.force,
    }).then(
      (result) => {
        if (!active) return;
        setItems(result.items);
        setWarning(result.warning);
      },
      (reason) => {
        if (!active) return;
        setItems([]);
        setError(reason.message);
      },
    );
    return () => {
      active = false;
    };
  }, [addonId, host, view, query, reload]);

  const refresh = (force = false) =>
    setReload(({ count }) => ({ count: count + 1, force }));

  useEffect(() => {
    if (!items?.some((item) => item.cloning)) return;
    const timer = setTimeout(() => refresh(), 2000);
    return () => clearTimeout(timer);
  }, [items]);

  const isSearch = view === "search";
  const text = search.value.trim();
  const filter = isSearch ? "" : text.toLowerCase();
  const visible = (items ?? []).filter((item) =>
    `${item.title} ${item.detail} ${item.meta}`.toLowerCase().includes(filter),
  );
  const index = Math.min(selected, Math.max(visible.length - 1, 0));
  const current = visible[index];
  const pendingQuery = isSearch && text !== query;
  const isCloning = (item: Entry) => item.cloning || busy.includes(item.id);

  useEffect(() => setSelected(0), [search.value]);

  const run = async (action: () => Promise<unknown>, hide = true) => {
    setError("");
    try {
      await action();
      if (hide) await host.hide();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  const browse = (item: Entry) => item.url && run(() => host.openUrl(item.url));
  const openEditor = (item: Entry) =>
    run(() => call("editor", { path: item.path }));
  const reveal = (item: Entry) =>
    run(() => call("reveal", { path: item.path }));
  const primary = (item: Entry) =>
    item.path ? openEditor(item) : browse(item);
  const canClone = (item?: Entry) =>
    Boolean(item?.fullName && !item.path && !isCloning(item));

  const clone = async (item: Entry) => {
    setBusy((ids) => [...ids, item.id]);
    await run(async () => {
      await call("clone", { fullName: item.fullName });
      refresh();
    }, false);
    setBusy((ids) => ids.filter((id) => id !== item.id));
  };

  useSubmit(search, () => {
    if (pendingQuery) return setQuery(text);
    if (current) void primary(current);
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      const step = key === "arrowdown" ? 1 : key === "arrowup" ? -1 : 0;
      let action: (() => unknown) | undefined;

      if (step && visible.length)
        action = () =>
          setSelected((index + step + visible.length) % visible.length);
      else if (mod && key === "r") action = () => refresh(true);
      else if (mod && current) {
        if (key === "d" && canClone(current)) action = () => clone(current);
        else if (key === "o") action = () => browse(current);
        else if (key === "enter" && current.path)
          action = () => reveal(current);
        else if (key === "c" && event.shiftKey && current.url)
          action = () => run(() => host.copy(current.url));
      }

      if (!action) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      void action();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  });

  return (
    <div
      className="cz-page gh-page"
      onMouseDown={(event) => event.preventDefault()}
    >
      <ErrorMessage>{error || warning}</ErrorMessage>
      <div className="gh-list">
        {isSearch && !query ? (
          <EmptyState>Type a query and press Enter</EmptyState>
        ) : !items ? (
          <LoadingState />
        ) : !visible.length ? (
          <EmptyState>
            {filter ? "Nothing matches your filter" : "Nothing here"}
          </EmptyState>
        ) : (
          <ResultList>
            {visible.map((item, i) => (
              <ResultItem
                key={item.id}
                selected={i === index}
                title={item.title}
                subtitle={item.detail}
                actions={
                  <span className="gh-meta">
                    {isCloning(item)
                      ? "Cloning…"
                      : item.path
                        ? "Cloned"
                        : item.meta}
                  </span>
                }
                onClick={() => {
                  setSelected(i);
                  void primary(item);
                }}
              />
            ))}
          </ResultList>
        )}
      </div>
      <PageFooter target={footer}>
        {pendingQuery ? (
          <FooterHint keys={["Enter"]}>Search</FooterHint>
        ) : (
          current && (
            <FooterHint keys={["Enter"]}>
              {current.path ? "Editor" : "Browser"}
            </FooterHint>
          )
        )}
        {current && canClone(current) && (
          <FooterHint keys={["Ctrl", "D"]}>Clone</FooterHint>
        )}
        {current?.path && (
          <>
            <FooterHint keys={["Ctrl", "Enter"]}>Reveal</FooterHint>
            <FooterHint keys={["Ctrl", "O"]}>Browser</FooterHint>
          </>
        )}
        <FooterHint keys={["Esc"]}>Back</FooterHint>
      </PageFooter>
    </div>
  );
}
