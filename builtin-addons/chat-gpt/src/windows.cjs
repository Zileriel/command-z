const { spawn } = require("node:child_process");
const { homedir } = require("node:os");
const path = require("node:path");
const readline = require("node:readline");

const SCRIPT = path.join(__dirname, "win.ps1");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const encode = (text) => Buffer.from(text, "utf8").toString("base64");

const helper = (mode) =>
  spawn(
    "powershell.exe",
    [
      "-NoProfile",
      "-File",
      SCRIPT,
      "-Mode",
      mode,
      "-ParentId",
      String(process.pid),
    ],
    { windowsHide: true },
  );

function confirm(message, signal) {
  if (signal.aborted) return Promise.resolve(false);
  return new Promise((resolve) => {
    const child = helper("confirm");
    let output = "";
    const cancel = () => child.kill();
    signal.addEventListener("abort", cancel, { once: true });
    child.stdout.on("data", (data) => (output += data));
    child.on("error", () => resolve(false));
    child.on("close", () => {
      signal.removeEventListener("abort", cancel);
      resolve(!signal.aborted && output.trim() === "yes");
    });
    child.stdin.end(`${encode(message)}\n`);
  });
}

async function createComputer(host, controller) {
  const { signal } = controller;
  const server = helper("serve");
  let watcher;
  let closed = false;
  let failure;
  let stderr = "";
  const waiting = [];

  const close = () => {
    if (closed) return;
    closed = true;

    server.kill();
    watcher?.kill();

    while (waiting.length) {
      waiting.shift().reject(new Error("Computer use stopped."));
    }
  };

  signal.addEventListener("abort", close, { once: true });

  server.stderr.setEncoding("utf8");
  server.stderr.on("data", (data) => {
    stderr += data;
  });

  readline.createInterface({ input: server.stdout }).on("line", (line) => {
    const request = waiting.shift();
    const data = line.slice(line.indexOf(" ") + 1);
    if (line.startsWith("ok ")) request?.resolve(data);
    else request?.reject(new Error(data));
  });

  const fail = (error) => {
    failure = error;

    waiting.splice(0).forEach((request) => {
      request.reject(error);
    });
  };

  server.on("error", fail);
  server.on("close", (code) => {
    fail(
      new Error(
        stderr.trim() || `The desktop helper stopped (exit code ${code}).`,
      ),
    );
  });

  const send = (command) => {
    signal.throwIfAborted();
    if (failure) return Promise.reject(failure);

    if (closed || server.exitCode !== null) {
      return Promise.reject(
        new Error(stderr.trim() || "The desktop helper is not running."),
      );
    }

    return new Promise((resolve, reject) => {
      waiting.push({ resolve, reject });
      server.stdin.write(`${encode(JSON.stringify(command))}\n`, (error) => {
        if (error) {
          const index = waiting.findIndex(
            (request) => request.reject === reject,
          );
          if (index !== -1) waiting.splice(index, 1);
          reject(failure ?? error);
        }
      });
    });
  };

  const act = async (command) => {
    await host.hide();
    await sleep(150);
    return send(command);
  };

  let dimensions;

  try {
    dimensions = (await send({ op: "info" })).split(" ").map(Number);

    if (dimensions.length !== 2 || dimensions.some(Number.isNaN)) {
      throw new Error("The desktop helper returned invalid screen dimensions.");
    }
  } catch (error) {
    close();
    throw error;
  }

  watcher = helper("watch");
  watcher.stdout.setEncoding("utf8");

  watcher.stdout.on("data", (data) => {
    if (data.includes("stop")) controller.abort();
  });

  const computer = {
    environment: "windows",
    dimensions,
    screenshot: () => act({ op: "screenshot" }),
    click: async (x, y, button = "left") => {
      await act({ op: "click", x, y, button, count: 1 });
    },
    doubleClick: async (x, y) => {
      await act({ op: "click", x, y, button: "left", count: 2 });
    },
    move: async (x, y) => {
      await act({ op: "move", x, y });
    },
    drag: async (points) => {
      const list = points.map((p) => (Array.isArray(p) ? p : [p.x, p.y]));
      await act({ op: "drag", path: list });
    },
    scroll: async (x, y, scrollX, scrollY) => {
      await act({ op: "scroll", x, y, scrollX, scrollY });
    },
    type: async (text) => {
      await act({ op: "type", text });
    },
    keypress: async (keys) => {
      await act({ op: "key", keys });
    },
    wait: () => sleep(1000),
  };

  return { computer, close };
}

function runCommand(command, cwd, signal) {
  signal.throwIfAborted();
  return new Promise((resolve) => {
    const utf8 = "[Console]::OutputEncoding = [Text.Encoding]::UTF8; ";
    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", utf8 + command],
      { cwd: cwd || homedir(), windowsHide: true, stdio: "pipe" },
    );
    let output = "";
    const append = (text) => (output = (output + text).slice(-20000));
    const kill = () =>
      spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], {
        windowsHide: true,
      });
    const timer = setTimeout(() => {
      append("\nTimed out after 60 seconds.");
      kill();
    }, 60000);
    const done = (result) => {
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

module.exports = { confirm, createComputer, runCommand };
