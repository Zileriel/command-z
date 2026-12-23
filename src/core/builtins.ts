import { calculate } from "./calculator.js";
import type { Command } from "./registry.ts";

const SHELL_TOOLS =
  /^(npm|npx|pnpm|yarn|git|node|python3?|docker|cargo|go|cd|ls|dir)\s+\S/;
const DOMAIN =
  /^(https?:\/\/\S+|([a-z0-9-]+\.)+(com|org|net|io|dev|app|lt)(\/\S*)?)$/i;

export const builtins: Command[] = [
  {
    id: "calc",
    name: "Calculator",
    prefix: "=",
    priority: 90,
    match: (s) =>
      /[-+*/^!%(]|\bof\b|\bmod\b|^0[xb]/i.test(s) && calculate(s, 1) !== null,
  },
  {
    id: "url",
    name: "Open in default browser",
    priority: 80,
    match: (s) => DOMAIN.test(s),
  },
  {
    id: "shell",
    name: "Run in terminal",
    prefix: ">",
    priority: 70,
    match: (s) => SHELL_TOOLS.test(s),
  },
  { id: "web", name: "Search the Web", priority: 0, fallback: true },
];
