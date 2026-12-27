import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { AddonPageProps } from "command-z";

import {
  EmptyState,
  ErrorMessage,
  FooterHint,
  LoadingState,
  PageFooter,
  useSubmit,
} from "command-z/ui";

import "./style.css";

interface Note {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

interface Result {
  notes?: Note[];
  note?: Note;
  success?: boolean;
  error?: string;
}

export default function Page({
  addonId,
  host,
  search,
  footer,
}: AddonPageProps) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const notesRef = useRef(notes);
  const selectedRef = useRef(selectedId);
  const pending = useRef(new Map<string, Note>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  notesRef.current = notes;
  selectedRef.current = selectedId;

  const replaceNotes = useCallback((next: Note[]) => {
    notesRef.current = next;
    setNotes(next);
  }, []);

  const select = useCallback((id: string) => {
    selectedRef.current = id;
    setSelectedId(id);
    setConfirmDelete(false);
  }, []);

  const execute = useCallback(
    async (action: string, payload: unknown = {}) => {
      const result = (await host.addons.execute(
        addonId,
        "manage-notes",
        action,
        JSON.stringify(payload),
      )) as Result;

      if (result?.error) {
        throw new Error(result.error);
      }

      return result;
    },
    [addonId, host],
  );

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);

    const entries = [...pending.current.values()];
    pending.current.clear();

    if (!entries.length) return;

    setSaving(true);

    try {
      for (const note of entries) {
        await execute("update", {
          id: note.id,
          title: note.title,
          content: note.content,
        });
      }
    } catch (reason) {
      for (const note of entries) {
        if (!pending.current.has(note.id)) {
          pending.current.set(note.id, note);
        }
      }

      setError(String(reason));
      throw reason;
    } finally {
      setSaving(false);
    }
  }, [execute]);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const result = await execute("list");

        if (!active) return;

        const loaded = result.notes ?? [];

        replaceNotes(loaded);
        select(loaded[0]?.id ?? "");
      } catch (reason) {
        if (active) setError(String(reason));
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
      void flush().catch(() => {});
    };
  }, [execute, flush, replaceNotes, select]);

  const filtered = useMemo(() => {
    const terms = search.value
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    return [...notes]
      .sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt,
      )
      .filter((note) => {
        const text = `${note.title} ${note.content}`.toLowerCase();

        return terms.every((term) => text.includes(term));
      });
  }, [notes, search.value]);

  const selected =
    filtered.find((note) => note.id === selectedId) ?? filtered[0];

  useEffect(() => {
    if (selected?.id !== selectedId) {
      select(selected?.id ?? "");
    }
  }, [selected?.id, selectedId, select]);

  useLayoutEffect(() => {
    const list = listRef.current;

    if (!list || !selected) return;

    const item = list.querySelector<HTMLElement>(
      `[data-note-id="${CSS.escape(selected.id)}"]`,
    );

    if (!item) return;

    const bounds = list.getBoundingClientRect();
    const itemBounds = item.getBoundingClientRect();

    if (itemBounds.top < bounds.top) {
      list.scrollTop -= bounds.top - itemBounds.top;
    } else if (itemBounds.bottom > bounds.bottom) {
      list.scrollTop += itemBounds.bottom - bounds.bottom;
    }
  }, [selected?.id]);

  function update(patch: Partial<Note>) {
    if (!selected) return;

    const note = {
      ...selected,
      ...patch,
      updatedAt: Date.now(),
    };

    replaceNotes(
      notesRef.current.map((item) => (item.id === note.id ? note : item)),
    );

    pending.current.set(note.id, note);

    if (timer.current) clearTimeout(timer.current);

    timer.current = setTimeout(() => {
      void flush().catch(() => {});
    }, 350);
  }

  async function create() {
    try {
      await flush();

      const result = await execute("create");

      if (!result.note) {
        throw new Error("Could not create note.");
      }

      search.setValue("");

      replaceNotes([result.note, ...notesRef.current]);
      select(result.note.id);

      requestAnimationFrame(() => {
        titleRef.current?.focus();
      });
    } catch (reason) {
      setError(String(reason));
    }
  }

  async function pin() {
    if (!selected) return;

    try {
      await flush();

      const result = await execute("pin", {
        id: selected.id,
      });

      if (!result.note) return;

      replaceNotes(
        notesRef.current.map((note) =>
          note.id === result.note?.id ? result.note : note,
        ),
      );
    } catch (reason) {
      setError(String(reason));
    }
  }

  async function remove() {
    if (!selected) return;

    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    try {
      await flush();

      await execute("delete", {
        id: selected.id,
      });

      const remaining = notesRef.current.filter(
        (note) => note.id !== selected.id,
      );

      replaceNotes(remaining);
      select(remaining[0]?.id ?? "");
    } catch (reason) {
      setError(String(reason));
    }
  }

  async function copy() {
    if (!selected) return;

    try {
      await flush();

      await execute("copy", {
        id: selected.id,
      });
    } catch (reason) {
      setError(String(reason));
    }
  }

  useSubmit(search, () => {
    if (!selected) {
      return create();
    }

    contentRef.current?.focus();
  });

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.ctrlKey && !event.shiftKey && !event.altKey) {
        switch (event.key.toLowerCase()) {
          case "n":
            event.preventDefault();
            void create();
            return;

          case "p":
            event.preventDefault();
            void pin();
            return;

          case "s":
            event.preventDefault();
            void flush().catch(() => {});
            return;

          case "enter":
            event.preventDefault();
            void copy();
            return;
        }
      }

      if (event.key === "Escape" && confirmDelete) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setConfirmDelete(false);
        return;
      }

      if (
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLInputElement
      ) {
        return;
      }

      if (!["ArrowUp", "ArrowDown"].includes(event.key) || !filtered.length) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();

      const index = filtered.findIndex((note) => note.id === selected?.id);

      const direction = event.key === "ArrowDown" ? 1 : -1;

      const next = Math.max(
        0,
        Math.min(filtered.length - 1, index + direction),
      );

      select(filtered[next].id);
    }

    window.addEventListener("keydown", handleKey, true);

    return () => {
      window.removeEventListener("keydown", handleKey, true);
    };
  }, [filtered, selected, confirmDelete, select, flush]);

  function formatDate(timestamp: number) {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(timestamp);
  }

  if (loading) {
    return <LoadingState label="Loading notes…" />;
  }

  return (
    <div className="cz-page notes-page">
      {error && <ErrorMessage>{error}</ErrorMessage>}

      <div className="notes-layout">
        <section className="notes-sidebar">
          <header className="notes-sidebar-header">
            <strong>Notes</strong>

            <button
              type="button"
              className="notes-icon-button"
              title="New note"
              aria-label="New note"
              onClick={() => void create()}
            >
              <svg viewBox="0 0 24 24">
                <path d="M12 5V19M5 12H19" />
              </svg>
            </button>
          </header>

          <div ref={listRef} className="notes-list">
            {!filtered.length ? (
              <EmptyState>
                {search.value ? "No matching notes." : "No notes yet."}
              </EmptyState>
            ) : (
              filtered.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  data-note-id={note.id}
                  className={
                    selected?.id === note.id
                      ? "notes-item notes-item-selected"
                      : "notes-item"
                  }
                  onClick={() => select(note.id)}
                >
                  <span className="notes-item-title">
                    {note.pinned && (
                      <span title="Pinned">
                        <svg viewBox="0 0 384 512" fill="currentColor">
                          <path
                            fill="currentColor"
                            d="M32 32C32 14.3 46.3 0 64 0L320 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-29.5 0 10.3 134.1c37.1 21.2 65.8 56.4 78.2 99.7l3.8 13.4c2.8 9.7 .8 20-5.2 28.1S362 352 352 352L32 352c-10 0-19.5-4.7-25.5-12.7s-8-18.4-5.2-28.1L5 297.8c12.4-43.3 41-78.5 78.2-99.7L93.5 64 64 64C46.3 64 32 49.7 32 32zM160 400l64 0 0 112c0 17.7-14.3 32-32 32s-32-14.3-32-32l0-112z"
                          />
                        </svg>
                      </span>
                    )}

                    {note.title.trim() || "Untitled note"}
                  </span>

                  <span className="notes-item-preview">
                    {note.content.trim() || "No additional text"}
                  </span>

                  <span className="notes-item-date">
                    {formatDate(note.updatedAt)}
                  </span>
                </button>
              ))
            )}
          </div>
        </section>

        <section className="notes-editor">
          {selected ? (
            <>
              <header className="notes-editor-header">
                <span>
                  {saving
                    ? "Saving…"
                    : `Edited ${formatDate(selected.updatedAt)}`}
                </span>

                <div className="notes-toolbar">
                  <button
                    type="button"
                    className={
                      selected.pinned
                        ? "notes-icon-button notes-pinned"
                        : "notes-icon-button"
                    }
                    title={selected.pinned ? "Unpin note" : "Pin note"}
                    onClick={() => void pin()}
                  >
                    <svg viewBox="0 0 24 24">
                      <path d="M9 4H15L14 10L18 14V16H6V14L10 10L9 4ZM12 16V21" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    className="notes-icon-button"
                    title="Copy note"
                    onClick={() => void copy()}
                  >
                    <svg viewBox="0 0 24 24">
                      <rect x="8" y="8" width="12" height="12" rx="2" />
                      <path d="M16 8V6A2 2 0 0 0 14 4H6A2 2 0 0 0 4 6V14A2 2 0 0 0 6 16H8" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    className="notes-icon-button notes-danger"
                    title="Delete note"
                    onClick={() => void remove()}
                  >
                    <svg viewBox="0 0 24 24">
                      <path d="M4 7H20M9 7V4H15V7M7 7L8 20H16L17 7M10 10V17M14 10V17" />
                    </svg>
                  </button>
                </div>
              </header>

              {confirmDelete && (
                <div className="notes-confirm">
                  <span>Delete this note permanently?</span>

                  <button type="button" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </button>

                  <button
                    type="button"
                    className="notes-danger"
                    onClick={() => void remove()}
                  >
                    Delete
                  </button>
                </div>
              )}

              <input
                ref={titleRef}
                className="notes-title-input"
                placeholder="Untitled note"
                value={selected.title}
                onChange={(event) => update({ title: event.target.value })}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    contentRef.current?.focus();
                  }
                }}
              />

              <textarea
                ref={contentRef}
                className="notes-content-input"
                placeholder="Start writing…"
                value={selected.content}
                onChange={(event) =>
                  update({
                    content: event.target.value,
                  })
                }
              />
            </>
          ) : (
            <div className="notes-empty-editor">
              <strong>
                {search.value ? "No matching notes" : "Create your first note"}
              </strong>

              <span>
                Capture ideas, tasks and reminders without leaving Command-Z.
              </span>

              <button type="button" onClick={() => void create()}>
                Create note
              </button>
            </div>
          )}
        </section>
      </div>

      <PageFooter target={footer}>
        <FooterHint keys={["↑", "↓"]}>Navigate</FooterHint>

        <FooterHint keys={["Enter"]}>Edit</FooterHint>

        <FooterHint keys={["Ctrl", "N"]}>New note</FooterHint>

        <FooterHint keys={["Ctrl", "P"]}>Pin</FooterHint>

        <FooterHint keys={["Ctrl", "Enter"]}>Copy</FooterHint>

        <span className="notes-count">{filtered.length} notes</span>
      </PageFooter>
    </div>
  );
}
