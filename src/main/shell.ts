import { spawn, type ChildProcess } from "node:child_process";
import { homedir } from "node:os";
import path from "node:path";
import type { ShellJob } from "../sdk/index.ts";

const windows = process.platform === "win32";

function shellFor(command: string): [string, string[]] {
  if (windows)
    return ["powershell.exe", ["-NoLogo", "-NoProfile", "-Command", command]];
  const shell =
    process.platform === "darwin"
      ? process.env.SHELL || "/bin/zsh"
      : "/bin/bash";
  return [shell, ["-lc", command]];
}

export function createShellRunner(onChange: (job: ShellJob) => void) {
  let child: ChildProcess | undefined;
  const defaultShell = shellFor("");
  let job: ShellJob = { command: "", output: "", running: false, code: null, shell: defaultShell[0], cwd: homedir(), history: [] };
  let timer: NodeJS.Timeout | undefined;
  const publish = () => {
    timer ??= setTimeout(() => {
      timer = undefined;
      onChange({ ...job });
    }, 100);
  };

  const stop = () => {
    if (!job.running || !child?.pid) return;
    if (windows) {
      spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], {
        windowsHide: true,
        stdio: "ignore",
      });
      job.running = false;
      job.code = 1;
      publish();
    }
    else {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {}
    }
  };

  const start = (command: string, workingDirectory?: string) => {
    if (job.running) return;
    const requestedCwd = workingDirectory?.trim();
    let cwd = requestedCwd || job.cwd || homedir();
    job.history = [command, ...job.history.filter((entry) => entry !== command)].slice(0, 50);
    const cd = command.match(/^\s*cd(?:\s+(.+?))?\s*$/i);
    if (cd) {
      let destination = cd[1]?.trim();
      if (!destination || destination === "~") destination = homedir();
      if (destination === "-") {
        destination = job.cwd;
      } else if (!path.isAbsolute(destination)) {
        destination = path.resolve(cwd, destination);
      }
      job.cwd = destination;
      job.command = command;
      job.output = destination;
      job.running = false;
      job.code = 0;
      publish();
      return;
    }
    const [file, args] = shellFor(command);
    const current: ShellJob = {
      command,
      output: "",
      running: true,
      code: null,
      shell: file,
      cwd,
      history: job.history,
    };
    job = current;
    child = spawn(file, args, {
      cwd,
      detached: !windows,
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"],
    });
    const append = (text: string) => {
      current.output = (current.output + text).slice(-20000);
      publish();
    };
    child.stdout?.setEncoding("utf8").on("data", append);
    child.stderr?.setEncoding("utf8").on("data", append);
    child.on("error", (error) => append(error.message));
    child.on("close", (code) => {
      current.running = false;
      current.code = code;
      publish();
    });
    publish();
  };

  const write = (text: string) => {
    if (job.running) child?.stdin?.write(text);
  };

  return { start, stop, write };
}
