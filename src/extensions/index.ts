import type { Extension } from "../sdk/index.ts";
import { calculator } from "./calculator/index.ts";
import { web } from "./web/index.ts";
import { terminal } from "./terminal/index.ts";
import { applications } from "./apps/index.ts";
import { settings } from "./settings/index.ts";

export const extensions: Extension[] = [
  calculator,
  applications,
  web,
  terminal,
  settings,
];
