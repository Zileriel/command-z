export function calculate(src: string): number | null {
  const t = src.match(/\d+(?:\.\d+)?|\.\d+|\S/g) ?? [];
  let i = 0;

  const atom = (): number => {
    const x = t[i++];
    if (x === "-") return -power();
    if (x === "+") return power();
    if (x === "(") {
      const v = sum();
      return t[i++] === ")" ? v : NaN;
    }
    return x !== undefined && /^\.?\d/.test(x) ? Number(x) : NaN;
  };

  const power = (): number => {
    const base = atom();
    return t[i] === "^" ? (i++, base ** power()) : base;
  };

  const product = (): number => {
    let v = power();
    while (["*", "/", "%"].includes(t[i])) {
      const op = t[i++],
        r = power();
      v = op === "*" ? v * r : op === "/" ? v / r : v % r;
    }
    return v;
  };

  const sum = (): number => {
    let v = product();
    while (t[i] === "+" || t[i] === "-")
      v = t[i++] === "+" ? v + product() : v - product();
    return v;
  };

  const result = sum();
  return i === t.length && Number.isFinite(result) ? result : null;
}
