import React, { useState } from "react";

export default function LatexEditorView() {
  const [text, setText] = useState("\\begin{equation}\nE = mc^2\n\\end{equation}");
  const preview = text
    .replace(/\\begin\{equation\}/g, "")
    .replace(/\\end\{equation\}/g, "")
    .trim();
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", height: "298px" }}>
      <textarea style={{ boxSizing: "border-box", height: "298px", resize: "none", border: "0", borderRight: "1px solid #ffffff14", background: "#17181d", color: "inherit", padding: "14px", fontFamily: "Consolas, monospace" }} value={text} onChange={(event) => setText(event.target.value)} />
      <pre style={{ boxSizing: "border-box", height: "298px", overflow: "auto", margin: "0", padding: "14px", whiteSpace: "pre-wrap" }}>{preview}</pre>
    </div>
  );
}
