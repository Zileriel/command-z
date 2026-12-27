const { Addon, Command } = require("@zileriel/command-z");
const { createTimer } = require("./timer.cjs");

const addon = new Addon();

const number = (id, label, value, max) => ({
  id,
  label,
  type: "number",
  default: value,
  min: 1,
  max,
});
addon.config.register([
  number("focus", "Focus minutes", 25, 180),
  number("short", "Short break minutes", 5, 60),
  number("long", "Long break minutes", 15, 90),
  number("rounds", "Focus rounds before a long break", 4, 12),
  {
    id: "autoStart",
    label: "Start the next phase automatically",
    type: "boolean",
    default: false,
  },
]);

const getSettings = async () => {
  const entries = await Promise.all(
    ["focus", "short", "long", "rounds", "autoStart"].map(async (id) => [
      id,
      await addon.config.get(id),
    ]),
  );
  return Object.fromEntries(entries);
};

const timer = createTimer(getSettings, (title, body) => {
  addon.host.notify?.(title, body)?.catch((error) => console.error(error));
});

addon.register(
  new Command({
    id: "timer",
    name: "Pomodoro",
    description: "Focus timer",
    category: "Utilities",
    priority: 83,
    match: "\\b(pomodoro|focus timer)\\b",
    page: "src/page.tsx",
    async execute({ itemId }) {
      if (["start", "pause", "skip", "reset"].includes(itemId))
        await timer[itemId]();
      return { ok: true };
    },
    async stream({ emit, signal }) {
      const unsubscribe = timer.subscribe(emit);
      const tick = setInterval(() => void timer.publish(), 500);
      await timer.publish();
      await new Promise((resolve) =>
        signal.addEventListener("abort", resolve, { once: true }),
      );
      clearInterval(tick);
      unsubscribe();
    },
  }),
);

addon.start();
