import { LuCalculator, LuHistory, LuTrash2 } from "react-icons/lu";
import type { Extension, Item } from "../../sdk/index.ts";
import { calculate, format } from "./calculator.ts";
import { addHistory, clearHistory, loadHistory } from "./history.ts";

const EXPRESSION = /[-+*/^!%(]|\bof\b|\bmod\b|^0[xb]/i;
const isKeyword = (s: string) =>
  s.length >= 4 && "calculator history".includes(s.toLowerCase());

export const calculator: Extension = {
  id: "calculator",
  name: "Calculator",
  icon: LuCalculator,
  commands: [
    {
      id: "calculate",
      name: "Calculator",
      prefix: "=",
      priority: 90,
      match: (s) =>
        isKeyword(s) || (EXPRESSION.test(s) && calculate(s, 1) !== null),
      results: (input, { host, refresh }) => {
        const history = loadHistory();
        const value = calculate(input, Number(history[0]?.result ?? 0));
        const copy = async (text: string) => {
          await host.copy(text);
          await host.hide();
        };
        const items: Item[] = [];
        if (value !== null) {
          const result = format(value);
          items.push({
            key: "result",
            title: result,
            subtitle: "Press Enter to copy",
            run: () => {
              addHistory({ expression: input, result });
              return copy(result);
            },
          });
        }
        items.push(
          ...history.map((entry, i) => ({
            key: `history-${i}`,
            icon: LuHistory,
            title: entry.result,
            subtitle: entry.expression,
            run: () => copy(entry.result),
          })),
        );
        if (history.length) {
          items.push({
            key: "clear",
            icon: LuTrash2,
            title: "Clear history",
            run: () => {
              clearHistory();
              refresh();
            },
          });
        }
        return items.length
          ? items
          : [{ key: "empty", title: "Type an expression" }];
      },
    },
  ],
};
