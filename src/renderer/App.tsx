import { useEffect, useRef, useState } from "react";
import { LuCalculator, LuGlobe, LuHistory, LuSearch } from "react-icons/lu";
import { builtins } from "../core/builtins.ts";
import { calculate, format } from "../core/calculator.ts";
import { Registry } from "../core/registry.ts";
import { addHistory, loadHistory } from "./store/history.ts";
import { views, type Item } from "./views.ts";

const registry = new Registry();
builtins.filter((c) => c.id !== "shell").forEach((c) => registry.register(c));
const icons = {
  calc: LuCalculator,
  "calc-history": LuHistory,
  url: LuGlobe,
  web: LuSearch,
};

export default function App() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [view, setView] = useState<string | null>(null);
  const [, setVersion] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);

  const open = (next: string | null) => {
    setView(next);
    setQuery("");
    setSelected(0);
  };
  const refresh = () => {
    setSelected(0);
    setVersion((v) => v + 1);
  };

  const ans = Number(loadHistory()[0]?.result ?? 0);
  const items: Item[] = view
    ? views[view](query, refresh)
    : registry.resolve(query).map(({ command, input }) => {
        const value = command.id === "calc" ? calculate(input, ans) : null;
        return {
          key: command.id,
          Icon: icons[command.id as keyof typeof icons],
          title: command.name,
          subtitle: value === null ? input : `= ${format(value)}`,
          run: () => {
            if (command.view) return open(command.view);
            if (command.id !== "calc")
              return void window.electronAPI.run(command.id, input);
            if (value === null) return open("calc-history");
            addHistory({ expression: input, result: format(value) });
            void window.electronAPI.run("calc", format(value));
          },
        };
      });

  useEffect(
    () =>
      window.electronAPI.onShown(() => {
        open(null);
        inputRef.current?.focus();
      }),
    [],
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      if (view) open(null);
      else void window.electronAPI.hide();
    }
    if (e.key === "Enter") items[selected]?.run();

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
        placeholder={view ? "Search history…" : "Type a command…"}
        onKeyDown={onKeyDown}
        onChange={(e) => {
          setQuery(e.target.value);
          setSelected(0);
        }}
      />
      <ul>
        {items.map(({ key, Icon, title, subtitle, run }, i) => (
          <li
            key={key}
            className={i === selected ? "selected" : ""}
            ref={
              i === selected
                ? (el) => el?.scrollIntoView({ block: "nearest" })
                : undefined
            }
            onMouseDown={(e) => e.preventDefault()}
            onClick={run}
          >
            <Icon />
            <span>{title}</span>
            <small>{subtitle}</small>
          </li>
        ))}
        {view && !items.length && <li>No history yet</li>}
      </ul>
    </main>
  );
}
