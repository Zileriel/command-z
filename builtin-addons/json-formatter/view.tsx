import React, { useState } from "react";

export default function JsonFormatterView() {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const format = (compact: boolean) => {
    try {
      setOutput(compact ? JSON.stringify(JSON.parse(input)) : JSON.stringify(JSON.parse(input), null, 2));
    } catch (error) {
      setOutput(error instanceof Error ? error.message : "Invalid JSON");
    }
  };
  const area = {
    boxSizing: "border-box" as const,
    width: "100%",
    height: "220px",
    resize: "none" as const,
    border: "1px solid #ffffff18",
    borderRadius: "8px",
    background: "#17181d",
    color: "inherit",
    outline: "none",
    padding: "12px",
    fontFamily: "Consolas, monospace",
  };
  return (
    <div style={{ padding: "16px" }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
        <textarea style={area} value={input} onChange={(event) => setInput(event.target.value)} placeholder='{"hello":"world"}' />
        <textarea style={area} value={output} readOnly placeholder="Output" />
      </div>
      <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
        <button style={{ height: "32px", border: "1px solid #ffffff18", borderRadius: "7px", background: "#ffffff10", color: "inherit", cursor: "pointer", padding: "0 10px" }} onClick={() => format(false)}>Format</button>
        <button style={{ height: "32px", border: "1px solid #ffffff18", borderRadius: "7px", background: "#ffffff10", color: "inherit", cursor: "pointer", padding: "0 10px" }} onClick={() => format(true)}>Minify</button>
      </div>
    </div>
  );
}
