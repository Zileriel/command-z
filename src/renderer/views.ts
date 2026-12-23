import type { IconType } from "react-icons";
import { LuHistory, LuTrash2 } from "react-icons/lu";
import { clearHistory, loadHistory } from "./store/history.ts";

export interface Item {
  key: string;
  Icon: IconType;
  title: string;
  subtitle: string;
  run: () => void;
}
type View = (filter: string, refresh: () => void) => Item[];

export const views: Record<string, View> = {
  "calc-history": (filter, refresh) => {
    const entries = loadHistory();
    const items: Item[] = entries
      .filter((e) =>
        `${e.expression} ${e.result}`
          .toLowerCase()
          .includes(filter.trim().toLowerCase()),
      )
      .map((e, i) => ({
        key: String(i),
        Icon: LuHistory,
        title: e.result,
        subtitle: e.expression,
        run: () => void window.electronAPI.run("calc", e.result),
      }));
    if (entries.length) {
      items.push({
        key: "clear",
        Icon: LuTrash2,
        title: "Clear history",
        subtitle: "",
        run: () => {
          clearHistory();
          refresh();
        },
      });
    }
    return items;
  },
};
