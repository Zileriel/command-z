export interface Unit {
  id: string;
  name: string;
  symbol: string;
  toBase: (value: number) => number;
  fromBase: (value: number) => number;
}

const identity = (value: number) => value;

const categories = {
  Length: [
    {
      id: "km",
      name: "Kilometres",
      symbol: "km",
      toBase: (v: number) => v * 1000,
      fromBase: (v: number) => v / 1000,
    },
    {
      id: "mi",
      name: "Miles",
      symbol: "mi",
      toBase: (v: number) => v * 1609.344,
      fromBase: (v: number) => v / 1609.344,
    },
    {
      id: "m",
      name: "Metres",
      symbol: "m",
      toBase: identity,
      fromBase: identity,
    },
    {
      id: "ft",
      name: "Feet",
      symbol: "ft",
      toBase: (v: number) => v * 0.3048,
      fromBase: (v: number) => v / 0.3048,
    },
    {
      id: "in",
      name: "Inches",
      symbol: "in",
      toBase: (v: number) => v * 0.0254,
      fromBase: (v: number) => v / 0.0254,
    },
  ],
  Mass: [
    {
      id: "kg",
      name: "Kilograms",
      symbol: "kg",
      toBase: identity,
      fromBase: identity,
    },
    {
      id: "lb",
      name: "Pounds",
      symbol: "lb",
      toBase: (v: number) => v * 0.45359237,
      fromBase: (v: number) => v / 0.45359237,
    },
    {
      id: "g",
      name: "Grams",
      symbol: "g",
      toBase: (v: number) => v / 1000,
      fromBase: (v: number) => v * 1000,
    },
    {
      id: "oz",
      name: "Ounces",
      symbol: "oz",
      toBase: (v: number) => v * 0.028349523125,
      fromBase: (v: number) => v / 0.028349523125,
    },
  ],
  Temperature: [
    {
      id: "c",
      name: "Celsius",
      symbol: "°C",
      toBase: (v: number) => v + 273.15,
      fromBase: (v: number) => v - 273.15,
    },
    {
      id: "f",
      name: "Fahrenheit",
      symbol: "°F",
      toBase: (v: number) => ((v - 32) * 5) / 9 + 273.15,
      fromBase: (v: number) => ((v - 273.15) * 9) / 5 + 32,
    },
    {
      id: "k",
      name: "Kelvin",
      symbol: "K",
      toBase: identity,
      fromBase: identity,
    },
  ],
  Volume: [
    {
      id: "l",
      name: "Litres",
      symbol: "L",
      toBase: identity,
      fromBase: identity,
    },
    {
      id: "gal",
      name: "US gallons",
      symbol: "gal",
      toBase: (v: number) => v * 3.785411784,
      fromBase: (v: number) => v / 3.785411784,
    },
    {
      id: "ml",
      name: "Millilitres",
      symbol: "mL",
      toBase: (v: number) => v / 1000,
      fromBase: (v: number) => v * 1000,
    },
    {
      id: "m3",
      name: "Cubic metres",
      symbol: "m³",
      toBase: (v: number) => v * 1000,
      fromBase: (v: number) => v / 1000,
    },
  ],
  Area: [
    {
      id: "m2",
      name: "Square metres",
      symbol: "m²",
      toBase: identity,
      fromBase: identity,
    },
    {
      id: "ft2",
      name: "Square feet",
      symbol: "ft²",
      toBase: (v: number) => v * 0.09290304,
      fromBase: (v: number) => v / 0.09290304,
    },
    {
      id: "km2",
      name: "Square kilometres",
      symbol: "km²",
      toBase: (v: number) => v * 1_000_000,
      fromBase: (v: number) => v / 1_000_000,
    },
    {
      id: "acre",
      name: "Acres",
      symbol: "ac",
      toBase: (v: number) => v * 4046.8564224,
      fromBase: (v: number) => v / 4046.8564224,
    },
  ],
  Speed: [
    {
      id: "kmh",
      name: "Kilometres per hour",
      symbol: "km/h",
      toBase: (v: number) => v / 3.6,
      fromBase: (v: number) => v * 3.6,
    },
    {
      id: "mph",
      name: "Miles per hour",
      symbol: "mph",
      toBase: (v: number) => v * 0.44704,
      fromBase: (v: number) => v / 0.44704,
    },
    {
      id: "ms",
      name: "Metres per second",
      symbol: "m/s",
      toBase: identity,
      fromBase: identity,
    },
    {
      id: "kn",
      name: "Knots",
      symbol: "kn",
      toBase: (v: number) => v * 0.5144444444,
      fromBase: (v: number) => v / 0.5144444444,
    },
  ],
  Time: [
    {
      id: "s",
      name: "Seconds",
      symbol: "s",
      toBase: identity,
      fromBase: identity,
    },
    {
      id: "min",
      name: "Minutes",
      symbol: "min",
      toBase: (v: number) => v * 60,
      fromBase: (v: number) => v / 60,
    },
    {
      id: "h",
      name: "Hours",
      symbol: "h",
      toBase: (v: number) => v * 3600,
      fromBase: (v: number) => v / 3600,
    },
    {
      id: "day",
      name: "Days",
      symbol: "d",
      toBase: (v: number) => v * 86400,
      fromBase: (v: number) => v / 86400,
    },
    {
      id: "ms",
      name: "Milliseconds",
      symbol: "ms",
      toBase: (v: number) => v / 1000,
      fromBase: (v: number) => v * 1000,
    },
  ],
  Data: [
    {
      id: "mb",
      name: "Megabytes",
      symbol: "MB",
      toBase: (v: number) => v * 1_000_000,
      fromBase: (v: number) => v / 1_000_000,
    },
    {
      id: "mib",
      name: "Mebibytes",
      symbol: "MiB",
      toBase: (v: number) => v * 1_048_576,
      fromBase: (v: number) => v / 1_048_576,
    },
    {
      id: "gb",
      name: "Gigabytes",
      symbol: "GB",
      toBase: (v: number) => v * 1_000_000_000,
      fromBase: (v: number) => v / 1_000_000_000,
    },
    {
      id: "gib",
      name: "Gibibytes",
      symbol: "GiB",
      toBase: (v: number) => v * 1_073_741_824,
      fromBase: (v: number) => v / 1_073_741_824,
    },
    {
      id: "kb",
      name: "Kilobytes",
      symbol: "KB",
      toBase: (v: number) => v * 1000,
      fromBase: (v: number) => v / 1000,
    },
    {
      id: "kib",
      name: "Kibibytes",
      symbol: "KiB",
      toBase: (v: number) => v * 1024,
      fromBase: (v: number) => v / 1024,
    },
    {
      id: "b",
      name: "Bytes",
      symbol: "B",
      toBase: identity,
      fromBase: identity,
    },
  ],
  Pressure: [
    {
      id: "pa",
      name: "Pascals",
      symbol: "Pa",
      toBase: identity,
      fromBase: identity,
    },
    {
      id: "kpa",
      name: "Kilopascals",
      symbol: "kPa",
      toBase: (v: number) => v * 1000,
      fromBase: (v: number) => v / 1000,
    },
    {
      id: "bar",
      name: "Bar",
      symbol: "bar",
      toBase: (v: number) => v * 100000,
      fromBase: (v: number) => v / 100000,
    },
    {
      id: "atm",
      name: "Atmospheres",
      symbol: "atm",
      toBase: (v: number) => v * 101325,
      fromBase: (v: number) => v / 101325,
    },
    {
      id: "psi",
      name: "Pounds per square inch",
      symbol: "psi",
      toBase: (v: number) => v * 6894.757293,
      fromBase: (v: number) => v / 6894.757293,
    },
    {
      id: "mmhg",
      name: "Millimetres of mercury",
      symbol: "mmHg",
      toBase: (v: number) => v * 133.322387,
      fromBase: (v: number) => v / 133.322387,
    },
  ],
  Energy: [
    {
      id: "j",
      name: "Joules",
      symbol: "J",
      toBase: identity,
      fromBase: identity,
    },
    {
      id: "kj",
      name: "Kilojoules",
      symbol: "kJ",
      toBase: (v: number) => v * 1000,
      fromBase: (v: number) => v / 1000,
    },
    {
      id: "cal",
      name: "Calories",
      symbol: "cal",
      toBase: (v: number) => v * 4.184,
      fromBase: (v: number) => v / 4.184,
    },
    {
      id: "kcal",
      name: "Kilocalories",
      symbol: "kcal",
      toBase: (v: number) => v * 4184,
      fromBase: (v: number) => v / 4184,
    },
    {
      id: "wh",
      name: "Watt-hours",
      symbol: "Wh",
      toBase: (v: number) => v * 3600,
      fromBase: (v: number) => v / 3600,
    },
    {
      id: "kwh",
      name: "Kilowatt-hours",
      symbol: "kWh",
      toBase: (v: number) => v * 3_600_000,
      fromBase: (v: number) => v / 3_600_000,
    },
  ],
  Frequency: [
    {
      id: "hz",
      name: "Hertz",
      symbol: "Hz",
      toBase: identity,
      fromBase: identity,
    },
    {
      id: "khz",
      name: "Kilohertz",
      symbol: "kHz",
      toBase: (v: number) => v * 1000,
      fromBase: (v: number) => v / 1000,
    },
    {
      id: "mhz",
      name: "Megahertz",
      symbol: "MHz",
      toBase: (v: number) => v * 1_000_000,
      fromBase: (v: number) => v / 1_000_000,
    },
    {
      id: "ghz",
      name: "Gigahertz",
      symbol: "GHz",
      toBase: (v: number) => v * 1_000_000_000,
      fromBase: (v: number) => v / 1_000_000_000,
    },
    {
      id: "rpm",
      name: "Revolutions per minute",
      symbol: "RPM",
      toBase: (v: number) => v / 60,
      fromBase: (v: number) => v * 60,
    },
  ],
  Angle: [
    {
      id: "deg",
      name: "Degrees",
      symbol: "°",
      toBase: (v: number) => (v * Math.PI) / 180,
      fromBase: (v: number) => (v * 180) / Math.PI,
    },
    {
      id: "rad",
      name: "Radians",
      symbol: "rad",
      toBase: identity,
      fromBase: identity,
    },
    {
      id: "grad",
      name: "Gradians",
      symbol: "gon",
      toBase: (v: number) => (v * Math.PI) / 200,
      fromBase: (v: number) => (v * 200) / Math.PI,
    },
    {
      id: "turn",
      name: "Turns",
      symbol: "turn",
      toBase: (v: number) => v * 2 * Math.PI,
      fromBase: (v: number) => v / (2 * Math.PI),
    },
  ],
} satisfies Record<string, Unit[]>;

export const unitCategories = categories;
export type UnitCategory = keyof typeof categories;

export function getUnit(category: UnitCategory, id: string): Unit | undefined {
  return unitCategories[category].find((unit) => unit.id === id);
}

export function convertValue(
  value: number,
  category: UnitCategory,
  fromId: string,
  toId: string,
): number | null {
  const from = getUnit(category, fromId);
  const to = getUnit(category, toId);
  if (!from || !to || !Number.isFinite(value)) return null;
  return to.fromBase(from.toBase(value));
}

export function formatUnitValue(value: number): string {
  return Number(value.toFixed(6)).toLocaleString(undefined, {
    maximumFractionDigits: 6,
  });
}

export function getConversionFormula(
  category: UnitCategory,
  fromId: string,
  toId: string,
): string {
  const from = getUnit(category, fromId);
  const to = getUnit(category, toId);
  if (!from || !to) return "";

  const converted = convertValue(1, category, fromId, toId);
  if (converted === null) return "";

  return `1 ${from.symbol} = ${formatUnitValue(converted)} ${to.symbol}`;
}
