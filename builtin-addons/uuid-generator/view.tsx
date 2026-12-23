import React, { useState } from "react";

export default function UuidGeneratorView() {
  const [value, setValue] = useState("");
  const generate = () => setValue(crypto.randomUUID());
  return (
    <div style={{ height: "298px", display: "grid", placeItems: "center", padding: "16px", boxSizing: "border-box", textAlign: "center" }}>
      <div>
        <div style={{ fontSize: "24px", fontFamily: "Consolas, monospace", marginBottom: "16px" }}>{value}</div>
        <button style={{ height: "36px", border: "1px solid #ffffff18", borderRadius: "8px", background: "#ffffff10", color: "inherit", cursor: "pointer", padding: "0 14px" }} onClick={generate}>Generate UUID</button>
        {value && <button style={{ height: "36px", border: "1px solid #ffffff18", borderRadius: "8px", background: "#ffffff10", color: "inherit", cursor: "pointer", marginLeft: "8px", padding: "0 14px" }} onClick={() => void navigator.clipboard.writeText(value)}>Copy</button>}
      </div>
    </div>
  );
}
