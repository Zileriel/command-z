import React, { useEffect, useState } from "react";
import type { AddonPageProps } from "@zileriel/command-z";
import {
  Button,
  EmptyState,
  ErrorMessage,
  FooterHint,
  LoadingState,
  PageFooter,
  ResultItem,
  ResultList,
  Row,
  Select,
  useSubmit,
} from "command-z/ui";
import { Response, useSend } from "./shared";

interface Named {
  uid: string;
  name: string;
}
interface Saved {
  id: string;
  name: string;
  folder: string;
  method: string;
  url: string;
}

export default function Page(props: AddonPageProps) {
  const { addonId, host, search, footer } = props;
  const [home, setHome] = useState<{
    collections: Named[];
    environments: Named[];
  }>();
  const [collection, setCollection] = useState<Named>();
  const [requests, setRequests] = useState<Saved[]>();
  const [environment, setEnvironment] = useState("");
  const [open, setOpen] = useState<Saved>();
  const [armed, setArmed] = useState(false);
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const response = useSend(props, "collections");

  const load = (action: string, input: object, done: (value: any) => void) =>
    host.addons.stream(
      addonId,
      "collections",
      action,
      JSON.stringify(input),
      (event) => {
        if (event.type === "done") done(event.result);
        if (event.type === "error") setError(event.error);
      },
    );

  useEffect(() => {
    setError("");
    return load("home", { force: reload > 0 }, setHome);
  }, [reload]);

  useEffect(() => {
    setRequests(undefined);
    if (!collection) return;
    setError("");
    return load(
      "requests",
      { collection: collection.uid, force: reload > 0 },
      setRequests,
    );
  }, [collection?.uid, reload]);

  const text = open ? "" : search.value.trim().toLowerCase();
  const rows = collection
    ? (requests ?? []).map((r) => ({
        key: r.id,
        title: `${r.method} ${r.name}`,
        subtitle: r.folder || r.url,
        pick: () => setOpen(r),
      }))
    : (home?.collections ?? []).map((c) => ({
        key: c.uid,
        title: c.name,
        subtitle: "Collection",
        pick: () => {
          setCollection(c);
          search.setValue("");
        },
      }));
  const visible = rows.filter((r) =>
    `${r.title} ${r.subtitle}`.toLowerCase().includes(text),
  );
  const index = Math.min(selected, Math.max(visible.length - 1, 0));
  const loading = collection ? !requests : !home;

  useEffect(() => setSelected(0), [search.value, collection?.uid]);

  const back = () => {
    response.reset();
    setArmed(false);
    if (open) setOpen(undefined);
    else setCollection(undefined);
  };

  const run = () => {
    if (!open || !collection || response.busy) return;
    if (!["GET", "HEAD", "OPTIONS"].includes(open.method) && !armed)
      return setArmed(true);
    setArmed(false);
    response.send("send", {
      collection: collection.uid,
      id: open.id,
      environment,
    });
  };

  useSubmit(search, () => (open ? run() : visible[index]?.pick()));

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const step =
        event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
      if (step && !open && visible.length)
        setSelected((index + step + visible.length) % visible.length);
      else if (event.key === "Backspace" && !search.value && collection) back();
      else if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "r"
      )
        setReload((n) => n + 1);
      else return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  });

  return (
    <div className="cz-page pm-page">
      <Row>
        {collection && <Button onClick={back}>Back</Button>}
        <strong>{open?.name ?? collection?.name ?? "Collections"}</strong>
        <Select
          value={environment}
          onChange={(e) => {
            setEnvironment(e.target.value);
            setArmed(false);
          }}
        >
          <option value="">No environment</option>
          {home?.environments.map((e) => (
            <option key={e.uid} value={e.uid}>
              {e.name}
            </option>
          ))}
        </Select>
        {collection && (
          <Button
            onClick={() =>
              void host.openUrl(
                `https://go.postman.co/collection/${collection.uid}`,
              )
            }
          >
            Open in Postman
          </Button>
        )}
      </Row>
      <ErrorMessage>{error}</ErrorMessage>
      {open ? (
        <>
          <code className="pm-url">
            {open.method} {open.url}
          </code>
          <Button variant="primary" onClick={run}>
            {armed ? `Press again to send ${open.method}` : "Send"}
          </Button>
          <Response host={host} {...response} />
        </>
      ) : error ? null : loading ? (
        <LoadingState />
      ) : !visible.length ? (
        <EmptyState>Nothing found</EmptyState>
      ) : (
        <ResultList>
          {visible.map((row, i) => (
            <ResultItem
              key={row.key}
              selected={i === index}
              title={row.title}
              subtitle={row.subtitle}
              onClick={row.pick}
            />
          ))}
        </ResultList>
      )}
      <PageFooter target={footer}>
        <FooterHint keys={["Enter"]}>{open ? "Send" : "Open"}</FooterHint>
        {collection && <FooterHint keys={["Backspace"]}>Up a level</FooterHint>}
        <FooterHint keys={["Ctrl", "R"]}>Refresh</FooterHint>
        <FooterHint keys={["Esc"]}>Back</FooterHint>
      </PageFooter>
    </div>
  );
}
