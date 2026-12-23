import { useEffect, useRef, useState } from "react";
import { Registry } from "../core/command-registry.ts";
import { extensions } from "../extensions/index.ts";

const registry = new Registry();
extensions.forEach((e) => registry.register(e));

export default function Palette() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [, setVersion] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const host = window.electronAPI;
  const refresh = () => {
    setSelected(0);
    setVersion((v) => v + 1);
  };
  const items = registry.resolve(query).flatMap(({ command, input }) =>
    command.results(input, { host, refresh }).map((item) => ({
      ...item,
      key: `${command.id}:${item.key}`,
      icon: item.icon ?? command.icon,
    })),
  );

  useEffect(() => {
    const stops = extensions.map((e) =>
      e.subscribe?.(window.electronAPI, () => setVersion((v) => v + 1)),
    );
    return () => stops.forEach((stop) => stop?.());
  }, []);

  useEffect(
    () =>
      window.electronAPI.onShown(() => {
        setQuery("");
        setSelected(0);
        inputRef.current?.focus();
      }),
    [],
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") void host.hide();
    if (e.key === "Enter") void items[selected]?.run?.();
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (step && items.length) {
      e.preventDefault();
      setSelected((selected + step + items.length) % items.length);
    }
  };

  return (
    <main className="palette">
      <input
        ref={inputRef}
        autoFocus
        value={query}
        placeholder="Type a command…"
        onKeyDown={onKeyDown}
        onChange={(e) => {
          setQuery(e.target.value);
          setSelected(0);
        }}
      />
      <ul>
        {items.map(({ key, icon: Icon, image, title, subtitle, run }, i) => (
          <li
            key={key}
            className={i === selected ? "selected" : ""}
            ref={
              i === selected
                ? (el) => el?.scrollIntoView({ block: "nearest" })
                : undefined
            }
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => void run?.()}
          >
            {image ? (
              <img src={image} alt="" width={20} height={20} />
            ) : (
              Icon && <Icon />
            )}
            <span>{title}</span>
            <small>{subtitle}</small>
          </li>
        ))}
      </ul>
    </main>
  );
}
