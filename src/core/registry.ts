export interface Command {
  id: string;
  name: string;
  priority: number;
  prefix?: string;
  match?: (input: string) => boolean;
  fallback?: boolean;
  view?: string;
}
export interface Result {
  command: Command;
  input: string;
}

export class Registry {
  private commands = new Map<string, Command>();

  register(command: Command): () => void {
    if (this.commands.has(command.id))
      throw new Error(`Duplicate command id: ${command.id}`);
    this.commands.set(command.id, command);
    return () => {
      this.commands.delete(command.id);
    };
  }

  resolve(raw: string): Result[] {
    const text = raw.trim();
    if (!text) return [];
    const all = [...this.commands.values()];
    const prefix = all
      .map((c) => c.prefix ?? "")
      .filter((p) => p && text.startsWith(p))
      .sort((a, b) => b.length - a.length)[0];
    const input = prefix ? text.slice(prefix.length).trim() : text;
    let found = prefix
      ? all.filter((c) => c.prefix === prefix)
      : all.filter((c) => !c.fallback && this.safeMatch(c, input));
    if (!found.length) found = all.filter((c) => c.fallback);
    return found
      .sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))
      .map((command) => ({ command, input }));
  }

  private safeMatch(c: Command, input: string): boolean {
    try {
      return c.match?.(input) ?? false;
    } catch {
      return false;
    }
  }
}
