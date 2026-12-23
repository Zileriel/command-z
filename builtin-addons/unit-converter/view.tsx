import React, { useMemo, useState } from "react";
import {
  convertValue,
  formatUnitValue,
  getConversionFormula,
  unitCategories,
  type UnitCategory,
} from "./conversions";

const field = {
  boxSizing: "border-box" as const,
  width: "100%",
  height: "38px",
  border: "1px solid #ffffff18",
  borderRadius: "8px",
  background: "#17181d",
  color: "inherit",
  outline: "none",
  padding: "0 10px",
};

export default function UnitConverterView() {
  const [value, setValue] = useState("1");
  const [category, setCategory] = useState<UnitCategory>("Length");
  const [fromId, setFromId] = useState("km");
  const [toId, setToId] = useState("mi");

  const units = unitCategories[category];
  const fromUnit = units.find((unit) => unit.id === fromId) ?? units[0];
  const toUnit = units.find((unit) => unit.id === toId) ?? units[1] ?? units[0];

  const result = useMemo(() => {
    if (!value.trim()) return "";

    const number = Number(value);
    if (!Number.isFinite(number)) return "";

    const converted = convertValue(number, category, fromId, toId);
    return converted === null ? "" : formatUnitValue(converted);
  }, [value, category, fromId, toId]);

  const formula = getConversionFormula(category, fromId, toId);

  const changeCategory = (next: UnitCategory) => {
    const nextUnits = unitCategories[next];
    setCategory(next);
    setFromId(nextUnits[0].id);
    setToId(nextUnits[1]?.id ?? nextUnits[0].id);
  };

  return (
    <div style={{ padding: "16px" }}>
      <div style={{ marginBottom: "12px" }}>
        <select
          style={field}
          value={category}
          onChange={(event) =>
            changeCategory(event.target.value as UnitCategory)
          }
        >
          {Object.keys(unitCategories).map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 28px 1fr",
          alignItems: "end",
          gap: "10px",
        }}
      >
        <div>
          <input
            style={{
              ...field,
              height: "72px",
              fontSize: "28px",
              textAlign: "center",
            }}
            value={value}
            inputMode="decimal"
            onChange={(event) => setValue(event.target.value)}
          />
          <select
            style={{ ...field, marginTop: "8px" }}
            value={fromId}
            onChange={(event) => setFromId(event.target.value)}
          >
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.name}
              </option>
            ))}
          </select>
        </div>
        <div
          style={{
            height: "72px",
            display: "grid",
            placeItems: "center",
            color: "#adb3bf",
          }}
        >
          →
        </div>
        <div>
          <div
            style={{
              ...field,
              height: "72px",
              fontSize: "28px",
              display: "grid",
              placeItems: "center",
            }}
          >
            {result}
          </div>
          <select
            style={{ ...field, marginTop: "8px" }}
            value={toId}
            onChange={(event) => setToId(event.target.value)}
          >
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div style={{ marginTop: "14px", color: "#adb3bf", fontSize: "12px" }}>
        <span
          style={{
            color: "#facc15",
            background: "#facc1520",
            borderRadius: "4px",
            padding: "3px 6px",
            marginRight: "8px",
          }}
        >
          Formula
        </span>
        {formula}
      </div>
    </div>
  );
}
