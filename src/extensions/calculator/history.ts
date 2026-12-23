export interface Entry {
  expression: string;
  result: string;
}
const KEY = "calc-history";

export function loadHistory(): Entry[] {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function addHistory(entry: Entry): void {
  localStorage.setItem(
    KEY,
    JSON.stringify([entry, ...loadHistory()].slice(0, 50)),
  );
}

export function clearHistory(): void {
  localStorage.removeItem(KEY);
}
