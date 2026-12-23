import { LuSquare, LuTerminal } from "react-icons/lu";
import { Extension, Item, ShellJob } from "../../sdk";
import { createElement } from "react";
import { TerminalView } from "../../renderer/views/TerminalView.tsx";

const TOOLS =
  /^(npm|npx|pnpm|yarn|git|node|python3?|docker|cargo|go|ls|dir)\s+\S/;
const RISKY =
  /\b(rm|rmdir|del|rd|format|mkfs\S*|dd|shutdown|reboot|remove-item|kill|taskkill)\b|\bgit\s+(reset\s+--hard|clean|push\b.*(-f\b|--force))|>/i;

let job: ShellJob | undefined;
let armed = "";

export const terminal: Extension = {
  id: "terminal",
  name: "Terminal",
  icon: LuTerminal,
  subscribe: (host, changed) =>
    host.shell.onUpdate((next) => {
      job = next;
      changed();
    }),
  commands: [
    {
      id: "run",
      name: "Run in terminal",
      prefix: ">",
      priority: 70,
      match: (s) => TOOLS.test(s),
      view: (input, context) =>
        createElement(TerminalView, { input, context }),
      results: (input, { host, refresh }) => {
        const items: Item[] = [];
        if (job?.running) {
          items.push(
            { key: "status", title: `Running: ${job.command}` },
            {
              key: "stop",
              title: "Stop",
              icon: LuSquare,
              run: () => host.shell.stop(),
            },
          );
        } else if (input) {
          const confirming = armed === input;
          items.push({
            key: "run",
            title: confirming ? "Press Enter again to run" : input,
            subtitle: confirming
              ? `May change or delete data: ${input}`
              : "Run in your home folder",
            run: () => {
              if (RISKY.test(input) && !confirming) {
                armed = input;
                return refresh();
              }
              armed = "";
              return host.shell.start(input);
            },
          });
        }
        if (job && !job.running) {
          items.push({
            key: "exit",
            title: `Finished (exit ${job.code}): ${job.command}`,
          });
        }
        const lines = job?.output.trimEnd().split(/\r?\n/).slice(-100) ?? [];
        items.push(
          ...lines.filter(Boolean).map((line, i) => ({
            key: `line-${i}`,
            title: line,
            run: () => host.copy(line),
          })),
        );
        return items.length
          ? items
          : [{ key: "empty", title: "Type a command to run" }];
      },
    },
  ],
};
