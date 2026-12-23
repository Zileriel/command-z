const FUNCTIONS: Record<string, (x: number) => number> = {
  sqrt: Math.sqrt,
  abs: Math.abs,
  round: Math.round,
  floor: Math.floor,
  ceil: Math.ceil,
  ln: Math.log,
  log: Math.log10,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
};
const TOKEN =
  /0x[\da-f]+|0b[01]+|(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[a-z]+|\S/g;

function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0 || n > 170) return NaN;
  let v = 1;
  while (n > 1) v *= n--;
  return v;
}

export function calculate(src: string, ans = 0): number | null {
  const t: string[] = src.toLowerCase().match(TOKEN) ?? [];
  let i = 0;
  const group = (): number => {
    const v = sum();
    return t[i++] === ")" ? v : NaN;
  };
  const atom = (): number => {
    const x = t[i++];
    if (x === undefined) return NaN;
    if (x === "-") return -power();
    if (x === "+") return power();
    if (x === "(") return group();
    if (x === "pi") return Math.PI;
    if (x === "e") return Math.E;
    if (x === "ans") return ans;
    if (Object.hasOwn(FUNCTIONS, x))
      return t[i++] === "(" ? FUNCTIONS[x](group()) : NaN;
    return /^\.?\d/.test(x) ? Number(x) : NaN;
  };
  const postfix = (): number => {
    let v = atom();
    while (t[i] === "!" || t[i] === "%")
      v = t[i++] === "!" ? factorial(v) : v / 100;
    return v;
  };
  const power = (): number => {
    const base = postfix();
    return t[i] === "^" ? (i++, base ** power()) : base;
  };
  const product = (): number => {
    let v = power();
    while (["*", "/", "mod", "of"].includes(t[i])) {
      const op = t[i++],
        r = power();
      v = op === "/" ? v / r : op === "mod" ? v % r : v * r;
    }
    return v;
  };
  const sum = (): number => {
    let v = product();
    while (t[i] === "+" || t[i] === "-") {
      const sign = t[i++] === "+" ? 1 : -1;
      const start = i,
        r = product();
      const percent = i - start === 2 && t[i - 1] === "%";
      v = percent ? v * (1 + sign * r) : v + sign * r;
    }
    return v;
  };
  const result = sum();
  return i === t.length && Number.isFinite(result) ? result : null;
}

export function format(value: number): string {
  return String(
    Number.isSafeInteger(value) ? value : Number(value.toPrecision(12)),
  );
}
