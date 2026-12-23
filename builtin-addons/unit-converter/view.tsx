import React, { useMemo, useState } from "react";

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
  const [kind, setKind] = useState("km-mi");
  const result = useMemo(() => {
    const number = Number(value);
    if (!Number.isFinite(number)) return "";
    const converted =
      kind === "km-mi" ? number * 0.621371 :
      kind === "mi-km" ? number * 1.609344 :
      kind === "kg-lb" ? number * 2.204623 :
      kind === "lb-kg" ? number / 2.204623 :
      kind === "c-f" ? number * 9 / 5 + 32 :
      kind === "f-c" ? (number - 32) * 5 / 9 :
      kind === "l-gal" ? number * 0.264172 :
      number * 3.785412;
    return Number(converted.toFixed(6)).toLocaleString();
  }, [value, kind]);
  return (
    <div style={{ padding: "16px" }}>
      <div style={{ marginBottom: "12px" }}>
        <select style={field} defaultValue="Length">
          <option>Length</option>
          <option>Mass</option>
          <option>Temperature</option>
          <option>Volume</option>
        </select>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 28px 1fr", alignItems: "end", gap: "10px" }}>
        <div>
          <input style={{ ...field, height: "72px", fontSize: "28px", textAlign: "center" }} value={value} inputMode="decimal" onChange={(event) => setValue(event.target.value)} />
          <div style={{ marginTop: "8px", fontSize: "12px", color: "#adb3bf" }}>Metre</div>
        </div>
        <div style={{ height: "72px", display: "grid", placeItems: "center", color: "#adb3bf" }}>→</div>
        <div>
          <div style={{ ...field, height: "72px", fontSize: "28px", display: "grid", placeItems: "center" }}>{result}</div>
          <select style={{ ...field, marginTop: "8px" }} value={kind} onChange={(event) => setKind(event.target.value)}>
            <option value="km-mi">Kilometres</option>
            <option value="mi-km">Miles</option>
            <option value="kg-lb">Pounds</option>
            <option value="lb-kg">Kilograms</option>
            <option value="c-f">Fahrenheit</option>
            <option value="f-c">Celsius</option>
            <option value="l-gal">US gallons</option>
            <option value="gal-l">Litres</option>
          </select>
        </div>
      </div>
      <div style={{ marginTop: "14px", color: "#adb3bf", fontSize: "12px" }}>
        <span style={{ color: "#facc15", background: "#facc1520", borderRadius: "4px", padding: "3px 6px", marginRight: "8px" }}>Formula</span>
        multiply the length value by 100
      </div>
    </div>
  );
}
