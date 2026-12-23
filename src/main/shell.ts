import { spawn, type ChildProcess } from "node:child_process";
import { homedir } from "node:os";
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
  let job: ShellJob = { command: "", output: "", running: false, code: null };
  let timer: NodeJS.Timeout | undefined;
  const publish = () => {
    timer ??= setTimeout(() => {
      timer = undefined;
      onChange({ ...job });
    }, 100);
  };

  const stop = () => {
    if (!job.running || !child?.pid) return;
    if (windows) spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"]);
    else {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {}
    }
  };

  const start = (command: string) => {
    if (job.running) return;
    const current: ShellJob = {
      command,
      output: "",
      running: true,
      code: null,
    };
    job = current;
    const [file, args] = shellFor(command);
    child = spawn(file, args, {
      cwd: homedir(),
      detached: !windows,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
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

  return { start, stop };
}
