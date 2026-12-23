import { LuHistory, LuTrash2 } from "react-icons/lu";
import { useEffect } from "react";
import type { Context } from "../../sdk/index.ts";
import { calculate, format } from "../../extensions/calculator/calculator.ts";
import {
  addHistory,
  clearHistory,
  loadHistory,
} from "../../extensions/calculator/history.ts";

export function CalculatorView({
  input,
  context,
}: {
  input: string;
  context: Context;
}) {
  const history = loadHistory();
  const value = calculate(input, Number(history[0]?.result ?? 0));
  const result = value === null ? null : format(value);

  useEffect(() => {
    if (input && result) {
      const history = loadHistory();
      if (history[0]?.expression !== input || history[0]?.result !== result) {
        addHistory({ expression: input, result });
      }
    }
  }, [input, result]);

  const copy = async (text: string) => {
    await context.host.copy(text);
    await context.host.hide();
  };

  return (
    <div className="calculator-view">
      {result && (
        <button
          type="button"
          className="calculator-result"
          onClick={() => {
            addHistory({ expression: input, result });
            void copy(result);
          }}
        >
          <span>{result}</span>
          <small>Copy result</small>
        </button>
      )}
      <div className="calculator-history">
        <div className="view-heading">
          <span>
            <LuHistory /> History
          </span>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearHistory();
                context.refresh();
              }}
            >
              <LuTrash2 /> Clear
            </button>
          )}
        </div>
        {history.map((entry, index) => (
          <button
            type="button"
            key={`${entry.expression}-${index}`}
            onClick={() => void copy(entry.result)}
          >
            <span>{entry.expression}</span>
            <strong>{entry.result}</strong>
          </button>
        ))}
      </div>
    </div>
  );
}
