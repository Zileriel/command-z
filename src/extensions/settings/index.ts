import { LuSettings } from "react-icons/lu";
import type { Extension } from "../../sdk/index.ts";
import { createElement } from "react";
import { SettingsPage } from "../../renderer/pages/SettingsPage.tsx";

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
      page: (_input, context) => createElement(SettingsPage, { context }),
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
