import { LuGlobe, LuSearch } from "react-icons/lu";
import type { Command, Extension } from "../../sdk/index.ts";

const DOMAIN =
  /^(https?:\/\/\S+|([a-z0-9-]+\.)+(com|org|net|io|dev|app|lt)(\/\S*)?)$/i;

const link = (
  command: Omit<Command, "results">,
  toUrl: (input: string) => string,
): Command => ({
  ...command,
  results: (input, { host }) => [
    {
      key: "open",
      title: command.name,
      subtitle: input,
      run: async () => {
        await host.openUrl(toUrl(input));
        await host.hide();
      },
    },
  ],
});

export const web: Extension = {
  id: "web",
  name: "Web",
  icon: LuGlobe,
  commands: [
    link(
      {
        id: "open",
        name: "Open in default browser",
        priority: 80,
        match: (s) => DOMAIN.test(s),
      },
      (s) => (/^https?:\/\//i.test(s) ? s : `https://${s}`),
    ),
    link(
      {
        id: "search",
        name: "Search the Web",
        icon: LuSearch,
        priority: 0,
        fallback: true,
      },
      (s) => `https://www.google.com/search?q=${encodeURIComponent(s)}`,
    ),
  ],
};
