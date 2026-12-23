import type { Command, Extension } from "../sdk/index.ts";

export class Registry {
  private commands = new Map<string, Command>();

  register(extension: Extension): void {
    for (const command of extension.commands) {
      const id = `${extension.id}.${command.id}`;
      if (this.commands.has(id)) throw new Error(`Duplicate command: ${id}`);
      this.commands.set(id, {
        ...command,
        id,
        icon: command.icon ?? extension.icon,
      });
    }
  }

  resolve(raw: string): { command: Command; input: string }[] {
    const text = raw.trim();
    const all = [...this.commands.values()];
    if (!text) {
      return all
        .sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))
        .map((command) => ({ command, input: "" }));
    }
    const prefix = all
      .map((c) => c.prefix ?? "")
      .filter((p) => p && text.startsWith(p))
      .sort((a, b) => b.length - a.length)[0];
    const input = prefix ? text.slice(prefix.length).trim() : text;
    let found = prefix
      ? all.filter((c) => c.prefix === prefix)
      : all.filter((c) => !c.fallback && matches(c, input));
    if (!prefix) {
      const fallbacks = all.filter((c) => c.fallback);
      found = [...found, ...fallbacks.filter((fallback) =>
        !found.some((command) => command.id === fallback.id),
      )];
    }
    return found
      .sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))
      .map((command) => ({ command, input }));
  }
}

function matches(command: Command, input: string): boolean {
  try {
    return command.match?.(input) ?? false;
  } catch {
    return false;
  }
}
