import { test } from "node:test";
import assert from "node:assert/strict";
import {
  convertValue,
  getConversionFormula,
} from "../builtin-addons/unit-converter/src/conversions.ts";

test("converts kilometres to miles", () => {
  const result = convertValue(1, "Length", "km", "mi");
  assert.ok(result !== null);
  assert.ok(Math.abs(result - 0.6213711922) < 0.000001);
});

test("converts Fahrenheit to Celsius", () => {
  const result = convertValue(32, "Temperature", "f", "c");
  assert.ok(result !== null);
  assert.ok(Math.abs(result) < 0.000001);
});

test("converts kilograms to pounds", () => {
  const result = convertValue(1, "Mass", "kg", "lb");
  assert.ok(result !== null);
  assert.ok(Math.abs(result - 2.2046226218) < 0.000001);
});

test("generates formulas from selected units", () => {
  assert.equal(
    getConversionFormula("Length", "km", "mi"),
    "1 km = 0.621371 mi",
  );

  assert.equal(getConversionFormula("Temperature", "c", "f"), "1 °C = 33.8 °F");
});
