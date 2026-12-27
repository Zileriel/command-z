import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { AddonPageProps } from "@zileriel/command-z";

import {
  EmptyState,
  ErrorMessage,
  FooterHint,
  LoadingState,
  PageFooter,
  useSubmit,
} from "command-z/ui";

import "./style.css";

type Format = "svg" | "jsx" | "html" | "name" | "react";

interface IconDefinition {
  id: string;
  name: string;
  content: string;
}

interface ActionResult {
  icons?: IconDefinition[];
  success?: boolean;
  error?: string;
}

const formats: {
  id: Format;
  label: string;
  shortcut: string;
}[] = [
  { id: "svg", label: "Copy SVG", shortcut: "Enter" },
  { id: "jsx", label: "Copy JSX", shortcut: "Ctrl+J" },
  {
    id: "react",
    label: "Copy React",
    shortcut: "Ctrl+R",
  },
  { id: "html", label: "Copy HTML", shortcut: "Ctrl+H" },
  { id: "name", label: "Copy Name", shortcut: "Ctrl+N" },
];

function IconPreview({
  icon,
  className,
  strokeWidth,
}: {
  icon: IconDefinition;
  className?: string;
  strokeWidth: number;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: icon.content }}
    />
  );
}

function scoreIcon(icon: IconDefinition, query: string) {
  if (!query) return 1;

  const normalized = query.replace(/\s+/g, "-");

  if (icon.name === normalized) return 100;
  if (icon.name.startsWith(normalized)) return 80;
  if (icon.name.includes(normalized)) return 60;

  const terms = query.split(/\s+/).filter(Boolean);

  if (terms.every((term) => icon.name.includes(term))) {
    return 40;
  }

  return 0;
}

export default function Page({
  addonId,
  host,
  search,
  footer,
}: AddonPageProps) {
  const [icons, setIcons] = useState<IconDefinition[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<Format>();

  const [defaultFormat, setDefaultFormat] = useState<Format>("svg");

  const [maxResults, setMaxResults] = useState(100);
  const [size, setSize] = useState(24);
  const [strokeWidth, setStrokeWidth] = useState(2);

  const gridRef = useRef<HTMLDivElement>(null);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [result, config] = await Promise.all([
          host.addons.execute(
            addonId,
            "search-icons",
            "list",
            "",
          ) as Promise<ActionResult>,

          host.addons.getConfig(addonId),
        ]);

        if (!active) return;

        if (result?.error) {
          throw new Error(result.error);
        }

        setIcons(result?.icons ?? []);

        setDefaultFormat((config.defaultFormat as Format) ?? "svg");

        setMaxResults(Number(config.maxResults) || 100);
        setSize(Number(config.iconSize) || 24);
        setStrokeWidth(Number(config.strokeWidth) || 2);
      } catch (reason) {
        if (active) {
          setError(String(reason));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [addonId, host]);

  useEffect(() => {
    return () => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
      }
    };
  }, []);

  const filtered = useMemo(() => {
    const query = search.value.trim().toLowerCase();

    const results = icons
      .map((icon) => ({
        icon,
        score: scoreIcon(icon, query),
      }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.icon);

    return query ? results.slice(0, maxResults) : results;
  }, [icons, search.value, maxResults]);

  const selected =
    filtered.find((icon) => icon.id === selectedId) ?? filtered[0];

  useEffect(() => {
    if (gridRef.current) {
      gridRef.current.scrollTop = 0;
    }
  }, [search.value]);

  useLayoutEffect(() => {
    const grid = gridRef.current;

    if (!grid || !selected) return;

    const item = grid.querySelector<HTMLElement>(
      `[data-icon-id="${CSS.escape(selected.id)}"]`,
    );

    if (!item) return;

    const gridRect = grid.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();

    const top = gridRect.top + grid.clientTop;
    const bottom = top + grid.clientHeight;

    if (itemRect.top < top) {
      grid.scrollTop -= top - itemRect.top;
    } else if (itemRect.bottom > bottom) {
      grid.scrollTop += itemRect.bottom - bottom;
    }
  }, [selected?.id]);

  async function copy(
    format: Format,
    icon: IconDefinition | undefined = selected,
  ) {
    if (!icon || busy) return;

    setBusy(true);
    setError("");

    try {
      const result = (await host.addons.execute(
        addonId,
        "search-icons",
        "copy",
        JSON.stringify({
          id: icon.id,
          format,
          size,
          strokeWidth,
        }),
      )) as ActionResult;

      if (result?.error) {
        throw new Error(result.error);
      }

      if (!result?.success) {
        throw new Error("Could not copy the icon.");
      }

      setCopied(format);

      if (timer.current !== null) {
        clearTimeout(timer.current);
      }

      timer.current = setTimeout(() => {
        setCopied(undefined);
      }, 1800);
    } catch (reason) {
      setError(String(reason));
    } finally {
      setBusy(false);
    }
  }

  useSubmit(search, () => copy(defaultFormat));

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.ctrlKey && !event.shiftKey && !event.altKey) {
        const shortcuts: Record<string, Format> = {
          j: "jsx",
          h: "html",
          n: "name",
          r: "react",
        };

        const format = shortcuts[event.key.toLowerCase()];

        if (format && selected) {
          event.preventDefault();
          event.stopImmediatePropagation();

          void copy(format);
        }

        return;
      }

      if (
        !["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(event.key)
      ) {
        return;
      }

      if (!filtered.length) return;

      event.preventDefault();
      event.stopImmediatePropagation();

      const grid = gridRef.current?.querySelector<HTMLElement>(".lucide-grid");

      const columns = grid
        ? getComputedStyle(grid).gridTemplateColumns.split(" ").length
        : 1;

      const index = Math.max(
        0,
        filtered.findIndex((icon) => icon.id === selected?.id),
      );

      const direction: Record<string, number> = {
        ArrowDown: columns,
        ArrowUp: -columns,
        ArrowRight: 1,
        ArrowLeft: -1,
      };

      const next = Math.max(
        0,
        Math.min(filtered.length - 1, index + direction[event.key]),
      );

      setSelectedId(filtered[next].id);
    }

    window.addEventListener("keydown", handleKey, true);

    return () => {
      window.removeEventListener("keydown", handleKey, true);
    };
  }, [filtered, selected, busy]);

  if (loading) {
    return <LoadingState label="Loading Lucide icons…" />;
  }

  return (
    <div className="cz-page lucide-page">
      <ErrorMessage>{error}</ErrorMessage>

      <div className="lucide-layout">
        <div ref={gridRef} className="lucide-results">
          {!filtered.length ? (
            <EmptyState>No matching icons.</EmptyState>
          ) : (
            <div className="lucide-grid">
              {filtered.map((icon) => (
                <button
                  key={icon.id}
                  type="button"
                  data-icon-id={icon.id}
                  className={
                    selected?.id === icon.id
                      ? "lucide-grid-item lucide-grid-item-selected"
                      : "lucide-grid-item"
                  }
                  title={icon.name}
                  aria-label={icon.name}
                  onClick={() => setSelectedId(icon.id)}
                  onDoubleClick={() => {
                    void copy(defaultFormat, icon);
                  }}
                >
                  <IconPreview icon={icon} strokeWidth={strokeWidth} />
                </button>
              ))}
            </div>
          )}
        </div>

        {selected && (
          <aside className="lucide-preview">
            <div className="lucide-preview-header">
              <span>{selected.name}</span>
              <span className="lucide-style">Outline</span>
            </div>

            <div className="lucide-preview-icon">
              <IconPreview icon={selected} strokeWidth={strokeWidth} />
            </div>

            <strong>{selected.name}</strong>

            <span className="lucide-meta">
              {size} × {size}
              {" · "}
              Stroke {strokeWidth}
            </span>

            <div className="lucide-actions">
              {formats.map((format) => (
                <button
                  key={format.id}
                  type="button"
                  disabled={busy}
                  onClick={() => void copy(format.id)}
                >
                  <span>{copied === format.id ? "Copied!" : format.label}</span>

                  <kbd>{format.shortcut}</kbd>
                </button>
              ))}
            </div>
          </aside>
        )}
      </div>

      <PageFooter target={footer}>
        <FooterHint keys={["↑", "↓"]}>Navigate</FooterHint>

        <FooterHint keys={["Enter"]}>
          Copy {defaultFormat.toUpperCase()}
        </FooterHint>

        <span className="lucide-count">{filtered.length} icons</span>
      </PageFooter>
    </div>
  );
}
