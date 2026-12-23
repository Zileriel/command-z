import React, { useMemo, useState } from "react";
import {
  convertValue,
  formatUnitValue,
  getConversionFormula,
  unitCategories,
  type UnitCategory,
} from "./conversions";

export default function UnitConverterView() {
  const [value, setValue] = useState("1");
  const [category, setCategory] = useState<UnitCategory>("Length");
  const [fromId, setFromId] = useState("km");
  const [toId, setToId] = useState("mi");
  const [copied, setCopied] = useState(false);

  const units = unitCategories[category];
  const fromUnit = units.find((unit) => unit.id === fromId) ?? units[0];
  const toUnit = units.find((unit) => unit.id === toId) ?? units[1] ?? units[0];

  const numericValue = Number(value);
  const valid = value.trim() !== "" && Number.isFinite(numericValue);

  const result = useMemo(() => {
    if (!valid) return "";
    const converted = convertValue(numericValue, category, fromId, toId);
    return converted === null ? "" : formatUnitValue(converted);
  }, [numericValue, valid, category, fromId, toId]);

  const formula = getConversionFormula(category, fromId, toId);

  const changeCategory = (next: UnitCategory) => {
    const nextUnits = unitCategories[next];
    setCategory(next);
    setFromId(nextUnits[0].id);
    setToId(nextUnits[1]?.id ?? nextUnits[0].id);
  };

  const swap = () => {
    setFromId(toId);
    setToId(fromId);
  };

  const copyResult = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="addon-tool">
      <div className="tool-heading">
        <div>
          <h2>Unit converter</h2>
          <p>Convert measurements between units instantly.</p>
        </div>
      </div>

      <label className="tool-label" htmlFor="unit-category">
        CATEGORY
      </label>
      <select
        id="unit-category"
        className="tool-select"
        value={category}
        onChange={(event) => changeCategory(event.target.value as UnitCategory)}
      >
        {Object.keys(unitCategories).map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) 36px minmax(0, 1fr)",
          alignItems: "end",
          gap: 10,
          marginTop: 14,
        }}
      >
        <div>
          <label className="tool-label" htmlFor="unit-value">
            FROM
          </label>
          <input
            id="unit-value"
            className="tool-input"
            style={{ height: 58, fontSize: 22, fontWeight: 650 }}
            type="text"
            inputMode="decimal"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Enter a value"
          />
          <select
            className="tool-select"
            style={{ marginTop: 7 }}
            value={fromId}
            onChange={(event) => setFromId(event.target.value)}
          >
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.name} ({unit.symbol})
              </option>
            ))}
          </select>
        </div>

        <button
          className="tool-button"
          style={{ width: 36, height: 36, padding: 0, marginBottom: 2 }}
          onClick={swap}
          title="Swap units"
          aria-label="Swap units"
        >
          ⇄
        </button>

        <div>
          <label className="tool-label" htmlFor="unit-result">
            TO
          </label>
          <button
            id="unit-result"
            className="tool-input"
            style={{
              display: "flex",
              height: 58,
              alignItems: "center",
              justifyContent: "flex-start",
              overflow: "hidden",
              borderColor: "#8297ff50",
              background: "#8297ff0c",
              fontSize: 22,
              fontWeight: 700,
              padding: "0 10px",
              textAlign: "left",
              cursor: "pointer",
            }}
            onClick={copyResult}
            title="Copy result"
          >
            <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
              {valid ? result || "—" : "Invalid value"}
            </span>
          </button>
          <select
            className="tool-select"
            style={{ marginTop: 7 }}
            value={toId}
            onChange={(event) => setToId(event.target.value)}
          >
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.name} ({unit.symbol})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="tool-status">
        <span>{copied ? "Copied result" : "Click the result to copy it"}</span>
        <span>
          {fromUnit.symbol} → {toUnit.symbol}
        </span>
      </div>

      <div
        style={{
          marginTop: 12,
          border: "1px solid #ffffff12",
          borderRadius: 8,
          background: "#ffffff05",
          padding: "10px 12px",
        }}
      >
        <div className="tool-label">CONVERSION REFERENCE</div>
        <div style={{ fontSize: 12, color: "#d9deeb" }}>{formula}</div>
      </div>
    </div>
  );
}
