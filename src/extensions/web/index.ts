import { createElement, useEffect } from "react";
import { LuGlobe, LuSearch } from "react-icons/lu";
import type { Command, Context, Extension } from "../../sdk/index.ts";
import {
  EmptyState,
  FooterHint,
  ViewFooter,
} from "../../../addon-sdk/src/ui.tsx";

const DOMAIN =
  /^(https?:\/\/\S+|([a-z0-9-]+\.)+(com|org|net|io|dev|app|lt)(\/\S*)?)$/i;

function SearchWebView({ context }: { context: Context }) {
  const search = context.search;

  useEffect(() => {
    if (!search) return;

    return search.onSubmit(async (value) => {
      const input = value.trim();
      if (!input) return;

      const url = DOMAIN.test(input)
        ? /^https?:\/\//i.test(input)
          ? input
          : `https://${input}`
        : `https://www.google.com/search?q=${encodeURIComponent(input)}`;

      await context.host.openUrl(url);
      await context.host.hide();
    });
  }, [search?.onSubmit, context.host]);

  return createElement("div", {
    className: "web-search-view",
    children: [
      createElement(EmptyState, {
        key: "empty",
        children: "Search the web or enter a URL",
      }),
      createElement(ViewFooter, {
        key: "footer",
        target: context.footer,
        children: [
          createElement(FooterHint, {
            key: "enter",
            keys: ["Enter"],
            children: "Search",
          }),
          createElement(FooterHint, {
            key: "escape",
            keys: ["Esc"],
            children: "Back",
          }),
        ],
      }),
    ],
  });
}

const link = (
  command: Omit<Command, "results">,
  toUrl: (input: string) => string,
): Command => ({
  ...command,
  results: (input, { host }) => {
    input = input.trim();

    if (!input) return [];

    return [
      {
        key: "open",
        title: DOMAIN.test(input)
          ? "Open in default browser"
          : "Search the web",
        subtitle: input,
        run: async () => {
          await host.openUrl(toUrl(input));
          await host.hide();
        },
      },
    ];
  },
});

export const web: Extension = {
  id: "web",
  name: "Web",
  icon: LuGlobe,
  commands: [
    link(
      {
        id: "search",
        name: "Search the Web",
        icon: LuSearch,
        prefix: "??",
        priority: 80,
        match: (s) => DOMAIN.test(s),
        fallback: true,
        view: (_input, context) => createElement(SearchWebView, { context }),
      },
      (s) =>
        DOMAIN.test(s)
          ? /^https?:\/\//i.test(s)
            ? s
            : `https://${s}`
          : `https://www.google.com/search?q=${encodeURIComponent(s)}`,
    ),
  ],
};
