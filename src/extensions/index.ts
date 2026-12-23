import type { Extension } from "../sdk/index.ts";
import { calculator } from "./calculator/index.ts";
import { web } from "./web/index.ts";
import { terminal } from "./terminal/index.ts";

export const extensions: Extension[] = [calculator, web, terminal];
