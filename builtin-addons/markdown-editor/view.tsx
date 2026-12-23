import React, { useState } from "react";

export default function MarkdownEditorView() {
  const [text, setText] = useState("# Hello\n\n- One\n- Two");
  const preview = text
    .replace(/^### (.*)$/gm, "<h3>$1</h3>")
    .replace(/^## (.*)$/gm, "<h2>$1</h2>")
    .replace(/^# (.*)$/gm, "<h1>$1</h1>")
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/^- (.*)$/gm, "<li>$1</li>")
    .replace(/\n/g, "<br>");
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", height: "298px" }}>
      <textarea style={{ boxSizing: "border-box", height: "298px", resize: "none", border: "0", borderRight: "1px solid #ffffff14", background: "#17181d", color: "inherit", padding: "14px", fontFamily: "Consolas, monospace" }} value={text} onChange={(event) => setText(event.target.value)} />
      <div style={{ height: "298px", overflow: "auto", padding: "14px", boxSizing: "border-box" }} dangerouslySetInnerHTML={{ __html: preview }} />
    </div>
  );
}
