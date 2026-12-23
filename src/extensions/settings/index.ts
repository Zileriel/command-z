import { LuSettings } from "react-icons/lu";
import type { Extension } from "../../sdk/index.ts";
import { createElement } from "react";
import { SettingsView } from "../../renderer/views/SettingsView.tsx";

export const settings: Extension = {
  id: "settings",
  name: "Settings",
  icon: LuSettings,
  commands: [
    {
      id: "open",
      name: "Settings",
      priority: 100,
      matchEmpty: true,
      match: (input) => /^(settings?|preferences)$/i.test(input.trim()),
      hiddenOnHome: true,
      view: (_input, context) => createElement(SettingsView, { context }),
      results: () => [
        {
          key: "settings",
          title: "Settings",
          subtitle: "General, Personalization, and addons",
          icon: LuSettings,
        },
      ],
    },
  ],
};
