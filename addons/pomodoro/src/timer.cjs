const NAMES = { focus: "Focus", short: "Short break", long: "Long break" };

function createTimer(getSettings, notify) {
  let state = { phase: "focus", running: false, done: 0, remaining: null };
  let endsAt = 0;
  let timeout;
  const listeners = new Set();

  async function snapshot() {
    const settings = await getSettings();
    const total = settings[state.phase] * 60_000;
    const remaining = state.running
      ? Math.max(0, endsAt - Date.now())
      : (state.remaining ?? total);
    return {
      ...state,
      remaining,
      total,
      name: NAMES[state.phase],
      rounds: settings.rounds,
    };
  }
  const publish = async () => {
    const value = await snapshot();
    listeners.forEach((listener) => listener(value));
  };

  const halt = () => clearTimeout(timeout);

  async function start() {
    if (state.running) return;
    const { remaining } = await snapshot();
    if (state.running) return;
    state.running = true;
    endsAt = Date.now() + remaining;
    timeout = setTimeout(() => void advance(true), remaining);
    await publish();
  }

  async function pause() {
    if (!state.running) return;
    halt();
    state.remaining = Math.max(0, endsAt - Date.now());
    state.running = false;
    await publish();
  }

  async function advance(finished) {
    halt();
    const settings = await getSettings();
    const previous = state.phase;
    if (previous === "focus") {
      if (finished) state.done += 1;
      const long = finished && state.done % settings.rounds === 0;
      state.phase = long ? "long" : "short";
    } else state.phase = "focus";
    state.running = false;
    state.remaining = null;
    if (finished) {
      notify(
        `${NAMES[previous]} finished`,
        `Next: ${NAMES[state.phase].toLowerCase()}`,
      );
      if (settings.autoStart) return start();
    }
    await publish();
  }

  async function reset() {
    halt();
    state = { phase: "focus", running: false, done: 0, remaining: null };
    await publish();
  }

  return {
    start,
    pause,
    reset,
    snapshot,
    publish,
    skip: () => advance(false),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

module.exports = { createTimer };
