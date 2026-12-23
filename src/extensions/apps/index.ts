import { LuAppWindow, LuCircleX } from "react-icons/lu";
import type { AppInfo, Extension, Item } from "../../sdk/";
import { createElement } from "react";
import { SearchAppsView } from "../../renderer/views/SearchAppsView.tsx";

let apps: AppInfo[] = [];

function search(input: string): AppInfo[] {
  const text = input.toLowerCase();
  if (text.length < 2) return [];
  const rank = (a: AppInfo) => (a.name.toLowerCase().startsWith(text) ? 0 : 1);
  return apps
    .filter((a) => a.name.toLowerCase().includes(text))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
    .slice(0, 8);
}

export const applications: Extension = {
  id: "apps",
  name: "Applications",
  icon: LuAppWindow,
  subscribe: (host, changed) => {
    const stop = host.apps.onUpdate((next) => {
      apps = next;
      changed();
    });
    void host.apps.refresh();
    return stop;
  },
  commands: [
    {
      id: "launch",
      name: "Search apps",
      prefix: "@",
      priority: 85,
      view: (input, context) =>
        createElement(SearchAppsView, { input, context }),
      match: (s) => search(s).length > 0,
      results: (input, { host }) =>
        search(input).flatMap((a) => {
          const items: Item[] = [
            {
              key: a.id,
              title: a.name,
              subtitle: a.running ? "Running" : "Application",
              image: a.icon,
              run: async () => {
                await host.apps.launch(a.id);
                await host.hide();
              },
            },
          ];
          if (a.running && a.terminable) {
            items.push({
              key: `${a.id}:stop`,
              title: `Terminate ${a.name}`,
              icon: LuCircleX,
              run: async () => {
                await host.apps.terminate(a.id);
                await host.apps.refresh();
              },
            });
          }
          return items;
        }),
    },
  ],
};
