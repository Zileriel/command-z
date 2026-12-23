import path from "node:path";

export interface Proc {
  pid: number;
  command: string;
}

export function parseDesktop(
  text: string,
): { name: string; exec: string; icon?: string } | null {
  const section = text
    .split(/^\[/m)
    .find((s) => s.startsWith("Desktop Entry]"));
  const get = (key: string) =>
    section?.match(new RegExp(`^${key}=(.*)$`, "m"))?.[1].trim();
  const name = get("Name");
  const exec = get("Exec");
  const icon = get("Icon");
  const hidden = get("NoDisplay") === "true" || get("Hidden") === "true";
  return get("Type") === "Application" && !hidden && name && exec
    ? { name, exec, ...(icon ? { icon } : {}) }
    : null;
}

const SHARED = new Set([
  "env",
  "sh",
  "bash",
  "flatpak",
  "snap",
  "python",
  "python3",
  "java",
  "node",
]);

export function processName(exec: string): string | undefined {
  const first = exec.match(/^"([^"]+)"|^(\S+)/);
  const name = path.posix.basename(first?.[1] ?? first?.[2] ?? "");
  return name && !SHARED.has(name) ? name : undefined;
}

export function parsePs(output: string): Proc[] {
  return [...output.matchAll(/^\s*(\d+)\s+(.+)$/gm)].map((m) => ({
    pid: Number(m[1]),
    command: m[2],
  }));
}

export function parseTasklist(output: string): Proc[] {
  return [...output.matchAll(/^"([^"]+)","(\d+)"/gm)].map((m) => ({
    pid: Number(m[2]),
    command: m[1],
  }));
}
