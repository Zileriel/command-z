import React, { useState } from "react";

export default function WordCounterView() {
  const [text, setText] = useState("");
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const lines = text ? text.split(/\r\n|\r|\n/).length : 0;
  return (
    <div style={{ padding: "16px" }}>
      <textarea style={{ boxSizing: "border-box", width: "100%", height: "190px", resize: "vertical", border: "1px solid #ffffff18", borderRadius: "8px", background: "#17181d", color: "inherit", padding: "12px" }} value={text} onChange={(event) => setText(event.target.value)} placeholder="Paste or type text" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px", marginTop: "10px" }}>
        {[["Words", words], ["Characters", text.length], ["Lines", lines]].map(([label, value]) => (
          <div key={String(label)} style={{ height: "70px", border: "1px solid #ffffff14", borderRadius: "8px", background: "#ffffff08", display: "grid", placeContent: "center", textAlign: "center" }}>
            <strong style={{ fontSize: "20px" }}>{value}</strong><span style={{ color: "#adb3bf", fontSize: "11px" }}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
