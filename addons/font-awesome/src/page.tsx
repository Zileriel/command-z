import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useLayoutEffect,
} from "react";

import type { AddonPageProps } from "@zileriel/command-z";

import {
  EmptyState,
  ErrorMessage,
  FooterHint,
  LoadingState,
  PageFooter,
  Tabs,
  useSubmit,
} from "command-z/ui";

import "./style.css";

type Style = "fas" | "far" | "fab";

type Format = "svg" | "jsx" | "html" | "name" | "unicode";

interface IconDefinition {
  id: string;
  name: string;
  prefix: Style;
  width: number;
  height: number;
  unicode: string;
  paths: string | string[];
}

interface ActionResult {
  icons?: IconDefinition[];
  success?: boolean;
  error?: string;
}

const styles: Record<Style, string> = {
  fas: "Solid",
  far: "Regular",
  fab: "Brands",
};

const formats: {
  id: Format;
  label: string;
  shortcut: string;
}[] = [
  { id: "svg", label: "Copy SVG", shortcut: "Enter" },
  { id: "jsx", label: "Copy JSX", shortcut: "Ctrl+J" },
  { id: "html", label: "Copy HTML", shortcut: "Ctrl+H" },
  { id: "name", label: "Copy Name", shortcut: "Ctrl+N" },
  { id: "unicode", label: "Copy Unicode", shortcut: "Ctrl+U" },
];

function IconPreview({
  icon,
  className,
}: {
  icon: IconDefinition;
  className?: string;
}) {
  const paths = Array.isArray(icon.paths) ? icon.paths : [icon.paths];

  return (
    <svg
      className={className}
      viewBox={`0 0 ${icon.width} ${icon.height}`}
      fill="currentColor"
      aria-hidden="true"
    >
      {paths.map((path, index) => (
        <path key={index} d={path} />
      ))}
    </svg>
  );
}

function scoreIcon(icon: IconDefinition, query: string) {
  if (!query) return 1;

  const name = icon.name;
  const normalized = query.replace(/\s+/g, "-");

  if (name === normalized) return 100;
  if (name.startsWith(normalized)) return 80;
  if (name.includes(normalized)) return 60;

  const terms = query.split(/\s+/).filter(Boolean);

  if (terms.every((term) => name.includes(term))) {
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
  const [style, setStyle] = useState("All");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [defaultFormat, setDefaultFormat] = useState<Format>("svg");
  const [maxResults, setMaxResults] = useState(100);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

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
      } catch (reason) {
        if (active) setError(String(reason));
      } finally {
        if (active) setLoading(false);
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

  useEffect(() => {
    if (gridRef.current) {
      gridRef.current.scrollTop = 0;
    }
  }, [style, search.value]);

  const filtered = useMemo(() => {
    const query = search.value.trim().toLowerCase();

    const results = icons
      .filter((icon) => style === "All" || styles[icon.prefix] === style)
      .map((icon) => ({
        icon,
        score: scoreIcon(icon, query),
      }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.icon);

    return query ? results.slice(0, maxResults) : results;
  }, [icons, search.value, style, maxResults]);

  const selected =
    filtered.find((icon) => icon.id === selectedId) ?? filtered[0];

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

  async function copy(format: Format) {
    if (!selected || busy) return;

    setBusy(true);
    setError("");

    try {
      const result = (await host.addons.execute(
        addonId,
        "search-icons",
        "copy",
        JSON.stringify({
          id: selected.id,
          format,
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

      timer.current = setTimeout(() => setCopied(""), 1800);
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
          u: "unicode",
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

      const grid = gridRef.current?.querySelector<HTMLElement>(".fa-grid");

      const columns = grid
        ? getComputedStyle(grid).gridTemplateColumns.split(" ").length
        : 1;

      const index = filtered.findIndex((icon) => icon.id === selected?.id);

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
    return <LoadingState label="Loading Font Awesome icons…" />;
  }

  return (
    <div className="cz-page fa-page">
      <ErrorMessage>{error}</ErrorMessage>

      <Tabs
        tabs={["All", "Solid", "Regular", "Brands"]}
        value={style}
        onChange={setStyle}
      />

      <div className="fa-layout">
        <div ref={gridRef} className="fa-results">
          {!filtered.length ? (
            <EmptyState>No matching icons.</EmptyState>
          ) : (
            <div className="fa-grid">
              {filtered.map((icon) => (
                <button
                  key={icon.id}
                  type="button"
                  data-icon-id={icon.id}
                  className={
                    selected?.id === icon.id
                      ? "fa-grid-item fa-grid-item-selected"
                      : "fa-grid-item"
                  }
                  title={`${icon.name} · ${styles[icon.prefix]}`}
                  aria-label={`${icon.name}, ${styles[icon.prefix]}`}
                  onClick={() => {
                    setSelectedId(icon.id);
                  }}
                  onDoubleClick={() => {
                    void copy(defaultFormat);
                  }}
                >
                  <IconPreview icon={icon} />
                </button>
              ))}
            </div>
          )}
        </div>

        {selected && (
          <aside className="fa-preview">
            <div className="fa-preview-header">
              <span>{selected.name}</span>

              <span className="fa-style">{styles[selected.prefix]}</span>
            </div>

            <div className="fa-preview-icon">
              <IconPreview icon={selected} />
            </div>

            <strong>{selected.name}</strong>

            <span className="fa-unicode">
              {selected.width} × {selected.height}
              {" · "}
              U+{selected.unicode.toUpperCase()}
            </span>

            <div className="fa-actions">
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

        <span className="fa-count">{filtered.length} icons</span>
      </PageFooter>
    </div>
  );
}
