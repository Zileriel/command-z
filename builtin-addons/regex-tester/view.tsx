import React, { useState } from "react";

export default function RegexTesterView() {
  const [pattern, setPattern] = useState("\\b[a-z]+\\b");
  const [text, setText] = useState("Hello regex world");
  const [output, setOutput] = useState("");
  const run = () => {
    try {
      const matches = [...text.matchAll(new RegExp(pattern, "gi"))];
      setOutput(matches.length ? matches.map((match, index) => `${index + 1}. ${match[0]} (${match.index})`).join("\n") : "No matches");
    } catch (error) {
      setOutput(error instanceof Error ? error.message : "Invalid expression");
    }
  };
  const field = { boxSizing: "border-box" as const, width: "100%", border: "1px solid #ffffff18", borderRadius: "8px", background: "#17181d", color: "inherit", outline: "none", padding: "10px" };
  return (
    <div style={{ padding: "16px" }}>
      <input style={{ ...field, marginBottom: "10px", fontFamily: "Consolas, monospace" }} value={pattern} onChange={(event) => setPattern(event.target.value)} />
      <textarea style={{ ...field, height: "150px", resize: "vertical", fontFamily: "Consolas, monospace" }} value={text} onChange={(event) => setText(event.target.value)} />
      <button style={{ height: "32px", border: "1px solid #ffffff18", borderRadius: "7px", background: "#ffffff10", color: "inherit", cursor: "pointer", marginTop: "10px", padding: "0 10px" }} onClick={run}>Test expression</button>
      <pre style={{ minHeight: "54px", border: "1px solid #ffffff12", borderRadius: "8px", background: "#101115", margin: "10px 0 0", padding: "12px", whiteSpace: "pre-wrap" }}>{output}</pre>
    </div>
  );
}
