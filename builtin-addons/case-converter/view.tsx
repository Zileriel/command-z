import React, { useState } from "react";

const button = {
  height: "32px",
  border: "1px solid #ffffff18",
  borderRadius: "7px",
  background: "#ffffff10",
  color: "inherit",
  cursor: "pointer",
  padding: "0 10px",
};

export default function CaseConverterView() {
  const [text, setText] = useState("");
  const titleCase = (value: string) =>
    value.toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
  const sentenceCase = (value: string) =>
    value
      .toLowerCase()
      .replace(/(^|[.!?]\s+)([a-z])/g, (_match, prefix: string, letter: string) =>
        prefix + letter.toUpperCase(),
      );
  return (
    <div style={{ padding: "16px" }}>
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "10px" }}>
        <button style={button} onClick={() => setText(text.toUpperCase())}>UPPERCASE</button>
        <button style={button} onClick={() => setText(text.toLowerCase())}>lowercase</button>
        <button style={button} onClick={() => setText(titleCase(text))}>Title Case</button>
        <button style={button} onClick={() => setText(sentenceCase(text))}>Sentence case</button>
      </div>
      <textarea
        style={{ boxSizing: "border-box", width: "100%", height: "220px", resize: "vertical", border: "1px solid #ffffff18", borderRadius: "8px", background: "#17181d", color: "inherit", outline: "none", padding: "12px" }}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Enter text"
      />
    </div>
  );
}
