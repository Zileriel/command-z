const { spawn } = require("node:child_process");
const { homedir } = require("node:os");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function runCommand(command, cwd, signal) {
  signal.throwIfAborted();

  return new Promise((resolve) => {
    const utf8 = "[Console]::OutputEncoding = [Text.Encoding]::UTF8; ";

    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", utf8 + command],
      {
        cwd: cwd || homedir(),
        windowsHide: true,
        stdio: "pipe",
      },
    );

    let output = "";
    let finished = false;

    const append = (text) => {
      output = (output + text).slice(-20000);
    };

    const kill = () => {
      if (!child.pid) return;

      spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], {
        windowsHide: true,
        stdio: "ignore",
      }).unref();
    };

    const timer = setTimeout(() => {
      append("\nTimed out after 60 seconds.");
      kill();
    }, 60000);

    const done = (result) => {
      if (finished) return;
      finished = true;

      clearTimeout(timer);
      signal.removeEventListener("abort", kill);
      resolve(result);
    };

    signal.addEventListener("abort", kill, { once: true });

    child.stdin.end();
    child.stdout.setEncoding("utf8").on("data", append);
    child.stderr.setEncoding("utf8").on("data", append);

    child.on("error", (error) => done(error.message));
    child.on("close", (code) => done(`Exit code ${code}\n${output}`));
  });
}

function pngDimensions(buffer) {
  const signature = "89504e470d0a1a0a";

  if (
    buffer.length < 24 ||
    buffer.subarray(0, 8).toString("hex") !== signature
  ) {
    throw new Error("Desktop capture did not return a valid PNG.");
  }

  return [buffer.readUInt32BE(16), buffer.readUInt32BE(20)];
}

async function createComputer(host, controller) {
  const { signal } = controller;

  signal.throwIfAborted();

  const { mouse, keyboard, Key, Button } = require("@nut-tree-fork/nut-js");

  const screenshot = require("screenshot-desktop");
  const { uIOhook, UiohookKey } = require("uiohook-napi");

  if (process.platform !== "win32" || process.arch !== "x64") {
    throw new Error("Computer use currently supports Windows x64 only.");
  }

  const buttons = {
    left: Button.LEFT,
    right: Button.RIGHT,
    middle: Button.MIDDLE,
  };

  const keyAliases = {
    CTRL: "LeftControl",
    CONTROL: "LeftControl",
    SHIFT: "LeftShift",
    ALT: "LeftAlt",
    META: "LeftSuper",
    WIN: "LeftSuper",
    ENTER: "Enter",
    RETURN: "Enter",
    ESC: "Escape",
    ESCAPE: "Escape",
    SPACE: "Space",
    TAB: "Tab",
    BACKSPACE: "Backspace",
    DELETE: "Delete",
    DEL: "Delete",
    UP: "Up",
    DOWN: "Down",
    LEFT: "Left",
    RIGHT: "Right",
    HOME: "Home",
    END: "End",
    PAGEUP: "PageUp",
    PAGEDOWN: "PageDown",
    INSERT: "Insert",
    CAPSLOCK: "CapsLock",
  };

  function resolveKey(name) {
    const normalized = String(name)
      .toUpperCase()
      .replace(/[\s_-]/g, "");

    const candidate = keyAliases[normalized] ?? normalized;

    if (Key[candidate] !== undefined) {
      return Key[candidate];
    }

    const match = Object.keys(Key).find(
      (key) => key.toUpperCase() === candidate,
    );

    if (!match) {
      throw new Error(`Unsupported keyboard key: ${name}`);
    }

    return Key[match];
  }

  function point(value) {
    if (Array.isArray(value)) {
      return {
        x: Math.round(value[0]),
        y: Math.round(value[1]),
      };
    }

    return {
      x: Math.round(value.x),
      y: Math.round(value.y),
    };
  }

  async function move(x, y) {
    await mouse.setPosition(point([x, y]));
  }

  async function act(callback) {
    signal.throwIfAborted();

    await host.hide();
    await sleep(150);

    signal.throwIfAborted();
    return callback();
  }

  async function capture() {
    return screenshot({ format: "png" });
  }

  const initialCapture = await capture();
  const dimensions = pngDimensions(initialCapture);

  let closed = false;

  const onKeyDown = (event) => {
    if (event.ctrlKey && event.shiftKey && event.keycode === UiohookKey.F12) {
      controller.abort();
    }
  };

  uIOhook.on("keydown", onKeyDown);

  try {
    uIOhook.start();
  } catch (error) {
    uIOhook.removeListener("keydown", onKeyDown);
    throw new Error(
      `Could not start the computer-use emergency stop hook: ${error.message}`,
    );
  }

  const close = () => {
    if (closed) return;
    closed = true;

    uIOhook.removeListener("keydown", onKeyDown);

    try {
      uIOhook.stop();
    } catch {}
  };

  signal.addEventListener("abort", close, { once: true });

  const computer = {
    environment: "windows",
    dimensions,

    screenshot: () =>
      act(async () => {
        const image = await capture();

        return image.toString("base64");
      }),

    click: (x, y, button = "left") =>
      act(async () => {
        const value = buttons[button];

        if (value === undefined) {
          throw new Error(`Unsupported mouse button: ${button}`);
        }

        await move(x, y);
        await mouse.click(value);
      }),

    doubleClick: (x, y) =>
      act(async () => {
        await move(x, y);
        await mouse.doubleClick(Button.LEFT);
      }),

    move: (x, y) => act(() => move(x, y)),

    drag: (points) =>
      act(async () => {
        const path = points.map(point);

        if (path.length < 2) {
          throw new Error("Dragging requires at least two points.");
        }

        await mouse.setPosition(path[0]);
        await mouse.pressButton(Button.LEFT);

        try {
          for (const position of path.slice(1)) {
            signal.throwIfAborted();
            await mouse.setPosition(position);
            await sleep(15);
          }
        } finally {
          await mouse.releaseButton(Button.LEFT);
        }
      }),

    scroll: (x, y, scrollX, scrollY) =>
      act(async () => {
        await move(x, y);

        const vertical = Math.ceil(Math.abs(scrollY) / 100);
        const horizontal = Math.ceil(Math.abs(scrollX) / 100);

        if (scrollY < 0) await mouse.scrollUp(vertical);
        if (scrollY > 0) await mouse.scrollDown(vertical);

        if (scrollX < 0) await mouse.scrollLeft(horizontal);
        if (scrollX > 0) await mouse.scrollRight(horizontal);
      }),

    type: (text) => act(() => keyboard.type(text)),

    keypress: (keys) =>
      act(async () => {
        const resolved = keys.map(resolveKey);

        await keyboard.pressKey(...resolved);

        try {
          signal.throwIfAborted();
        } finally {
          await keyboard.releaseKey(...resolved);
        }
      }),

    wait: () => sleep(1000),
  };

  return {
    computer,
    close() {
      signal.removeEventListener("abort", close);
      close();
    },
  };
}

module.exports = {
  createComputer,
  runCommand,
};
