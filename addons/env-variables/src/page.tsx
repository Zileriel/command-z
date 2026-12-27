import React, { useEffect, useState } from "react";
import type { AddonPageProps } from "@zileriel/command-z";
import {
  Button,
  EmptyState,
  ErrorMessage,
  FooterHint,
  Input,
  LoadingState,
  PageFooter,
  ResultItem,
  ResultList,
  Row,
  TextArea,
  useSubmit,
} from "command-z/ui";
import "./style.css";

interface Variable {
  name: string;
  value: string | null;
  scope: string;
  editable: boolean;
}
interface Draft {
  name: string;
  value: string;
  separator: string;
  isNew: boolean;
}

const separatorFor = (name: string) =>
  name.toUpperCase() !== "PATH"
    ? ""
    : navigator.userAgent.includes("Windows")
      ? ";"
      : ":";

export default function Page({
  addonId,
  host,
  search,
  footer,
}: AddonPageProps) {
  const [rows, setRows] = useState<Variable[]>();
  const [selected, setSelected] = useState(0);
  const [draft, setDraft] = useState<Draft>();
  const [shown, setShown] = useState<{ key: string; value: string }>();
  const [armed, setArmed] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const call = <T,>(action: string, input: object = {}) =>
    new Promise<T>((resolve, reject) => {
      host.addons.stream(
        addonId,
        "variables",
        action,
        JSON.stringify(input),
        (event) => {
          if (event.type === "done") resolve(event.result as T);
          if (event.type === "error") reject(new Error(event.error));
        },
      );
    });

  const attempt = async (action: () => Promise<void>) => {
    setError("");
    setStatus("");
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };
  const refresh = () =>
    attempt(async () => setRows(await call<Variable[]>("list")));
  useEffect(() => void refresh(), [addonId, host]);

  const text = draft ? "" : search.value.trim().toLowerCase();
  const visible = (rows ?? [])
    .filter((row) =>
      `${row.name} ${row.value ?? ""}`.toLowerCase().includes(text),
    )
    .sort(
      (a, b) =>
        Number(b.editable) - Number(a.editable) || a.name.localeCompare(b.name),
    );
  const index = Math.min(selected, Math.max(visible.length - 1, 0));
  const current = visible[index];
  const id = (row: Variable) => `${row.scope}:${row.name}`;

  useEffect(() => {
    setSelected(0);
    setArmed("");
  }, [search.value]);

  const copy = (row: Variable) =>
    attempt(async () => {
      await call("copy", { name: row.name, scope: row.scope });
      setStatus(`Copied ${row.name}`);
    });
  const reveal = (row: Variable) =>
    attempt(async () => {
      if (shown?.key === id(row)) return setShown(undefined);
      setShown({
        key: id(row),
        value: await call<string>("get", { name: row.name, scope: row.scope }),
      });
    });
  const edit = (row: Variable) =>
    attempt(async () => {
      const value = await call<string>("get", {
        name: row.name,
        scope: row.scope,
      });
      const separator = separatorFor(row.name);
      setDraft({
        name: row.name,
        value: separator ? value.split(separator).join("\n") : value,
        separator,
        isNew: false,
      });
    });
  const remove = (row: Variable) =>
    attempt(async () => {
      if (armed !== id(row)) return setArmed(id(row));
      await call("save", { name: row.name, value: null });
      setArmed("");
      await refresh();
    });
  const submit = () =>
    attempt(async () => {
      if (!draft) return;
      const name = draft.name.trim();
      if (
        draft.isNew &&
        rows?.some(
          (r) => r.editable && r.name.toLowerCase() === name.toLowerCase(),
        )
      )
        throw new Error("That variable already exists. Edit it instead.");
      const value = draft.separator
        ? draft.value.split("\n").filter(Boolean).join(draft.separator)
        : draft.value;
      await call("save", { name, value });
      setDraft(undefined);
      await refresh();
      setStatus(`Saved ${name}. Open a new terminal to use it.`);
    });

  useSubmit(search, () => {
    if (!draft && current) void copy(current);
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (draft) return;
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      const step = key === "arrowdown" ? 1 : key === "arrowup" ? -1 : 0;
      let action: (() => unknown) | undefined;
      if (step && visible.length)
        action = () => {
          setSelected((index + step + visible.length) % visible.length);
          setArmed("");
        };
      else if (mod && key === "n")
        action = () =>
          setDraft({ name: "", value: "", separator: "", isNew: true });
      else if (mod && current) {
        if (key === "h") action = () => reveal(current);
        else if (key === "e" && current.editable) action = () => edit(current);
        else if (key === "delete" && current.editable)
          action = () => remove(current);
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
    <div className="cz-page env-page">
      <ErrorMessage>{error}</ErrorMessage>
      {status && <small role="status">{status}</small>}
      {draft ? (
        <>
          <Input
            placeholder="NAME"
            value={draft.name}
            disabled={!draft.isNew}
            autoFocus={draft.isNew}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
          <TextArea
            placeholder={draft.separator ? "One folder per line" : "Value"}
            value={draft.value}
            onChange={(e) => setDraft({ ...draft, value: e.target.value })}
          />
          <Row>
            <Button variant="primary" onClick={() => void submit()}>
              Save
            </Button>
            <Button onClick={() => setDraft(undefined)}>Cancel</Button>
          </Row>
        </>
      ) : !rows ? (
        !error && <LoadingState />
      ) : !visible.length ? (
        <EmptyState>No variables match</EmptyState>
      ) : (
        <ResultList>
          {visible.map((row, i) => (
            <ResultItem
              key={id(row)}
              selected={i === index}
              title={row.name}
              subtitle={
                shown?.key === id(row) ? shown.value : (row.value ?? "••••••••")
              }
              actions={
                <small>
                  {armed === id(row) ? "Press Ctrl+Delete again" : row.scope}
                </small>
              }
              onClick={() => {
                setSelected(i);
                void copy(row);
              }}
            />
          ))}
        </ResultList>
      )}
      <PageFooter target={footer}>
        {!draft && (
          <>
            <FooterHint keys={["Enter"]}>Copy</FooterHint>
            <FooterHint keys={["Ctrl", "N"]}>New</FooterHint>
            {current?.editable && (
              <FooterHint keys={["Ctrl", "E"]}>Edit</FooterHint>
            )}
            {current?.editable && (
              <FooterHint keys={["Ctrl", "Delete"]}>Delete</FooterHint>
            )}
            <FooterHint keys={["Ctrl", "H"]}>Show</FooterHint>
          </>
        )}
        <FooterHint keys={["Esc"]}>Back</FooterHint>
      </PageFooter>
    </div>
  );
}
