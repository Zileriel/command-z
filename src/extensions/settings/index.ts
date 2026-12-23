import { LuSettings } from "react-icons/lu";
import type { Extension } from "../../sdk/index.ts";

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
      match: () => false,
      results: () => [
        {
          key: "settings",
          title: "Settings",
          subtitle: "General, Personalization, and addons",
          icon: LuSettings,
          view: "settings",
        },
      ],
    },
  ],
};
