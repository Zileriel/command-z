import { LuCalculator } from "react-icons/lu";
import type { Extension } from "../../sdk/index.ts";
import { calculate } from "./calculator.ts";
import { CalculatorView } from "../../renderer/views/CalculatorView.tsx";
import { createElement } from "react";

const EXPRESSION = /[-+*/^!%(]|\bof\b|\bmod\b|^0[xb]/i;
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
        (EXPRESSION.test(s) && calculate(s, 1) !== null),
      view: (input, context) =>
        createElement(CalculatorView, { input, context }),
      results: () => [],
    },
  ],
};
