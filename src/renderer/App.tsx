import { useEffect, useRef, useState } from "react";
import { LuCalculator, LuGlobe, LuSearch } from "react-icons/lu";
import { builtins } from "../core/builtins.ts";
import { calculate } from "../core/calculator.ts";
import { Registry } from "../core/registry.ts";

const registry = new Registry();
builtins.filter((c) => c.id !== "shell").forEach((c) => registry.register(c));
const icons = { calc: LuCalculator, url: LuGlobe, web: LuSearch };

export default function App() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const results = registry.resolve(query);

  useEffect(
    () =>
      window.electronAPI.onShown(() => {
        setQuery("");
        setSelected(0);
        inputRef.current?.focus();
      }),
    [],
  );

  const run = (index: number) => {
    const result = results[index];
    if (result) void window.electronAPI.run(result.command.id, result.input);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") void window.electronAPI.hide();
    if (e.key === "Enter") run(selected);
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (step && results.length) {
      e.preventDefault();
      setSelected((selected + step + results.length) % results.length);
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
        {results.map(({ command, input }, i) => {
          const Icon = icons[command.id as keyof typeof icons];
          const value = command.id === "calc" ? calculate(input) : null;
          return (
            <li
              key={command.id}
              className={i === selected ? "selected" : ""}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => run(i)}
            >
              <Icon />
              <span>{command.name}</span>
              <small>
                {value === null ? input : `= ${value} (Enter to copy)`}
              </small>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
