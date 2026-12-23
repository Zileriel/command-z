import React, { useMemo, useState } from "react";
import { diffLines } from "diff";

const initialOriginal = `function greet(name) {
  return "Hello " + name;
}

greet("World");`;

const initialChanged = `function greet(name) {
  return \`Hello, \${name}!\`;
}

greet("World");`;

export default function DiffCheckerView() {
  const [original, setOriginal] = useState(initialOriginal);
  const [changed, setChanged] = useState(initialChanged);

  const rows = useMemo(() => {
    let oldLine = 1;
    let newLine = 1;

    return diffLines(original, changed).flatMap((part) => {
      const lines = part.value.split("\n");
      if (lines.at(-1) === "") lines.pop();

      return lines.map((text) => {
        if (part.added) {
          return {
            type: "added",
            oldLine: "",
            newLine: newLine++,
            text,
          };
        }

        if (part.removed) {
          return {
            type: "removed",
            oldLine: oldLine++,
            newLine: "",
            text,
          };
        }

        return {
          type: "context",
          oldLine: oldLine++,
          newLine: newLine++,
          text,
        };
      });
    });
  }, [original, changed]);

  const additions = rows.filter((row) => row.type === "added").length;
  const deletions = rows.filter((row) => row.type === "removed").length;

  return (
    <div className="addon-tool">
      <div className="tool-heading">
        <div>
          <h2>Compare text</h2>
          <p>Changes are highlighted as you type.</p>
        </div>
        <button
          className="tool-button"
          onClick={() => {
            setOriginal("");
            setChanged("");
          }}
        >
          Clear
        </button>
      </div>

      <div className="tool-split" style={{ minHeight: 116 }}>
        <div className="tool-pane">
          <div className="tool-pane-header">Original</div>
          <textarea
            className="tool-editor diff-input"
            style={{ height: 116 }}
            spellCheck={false}
            value={original}
            onChange={(event) => setOriginal(event.target.value)}
            placeholder="Paste original text..."
          />
        </div>

        <div className="tool-pane">
          <div className="tool-pane-header">Modified</div>
          <textarea
            className="tool-editor diff-input"
            style={{ height: 116 }}
            spellCheck={false}
            value={changed}
            onChange={(event) => setChanged(event.target.value)}
            placeholder="Paste modified text..."
          />
        </div>
      </div>

      <div className="tool-status">
        <span>
          <span style={{ color: "#8ed9a8" }}>+{additions} additions</span>
          {" · "}
          <span style={{ color: "#ff9ca5" }}>−{deletions} deletions</span>
        </span>
        <span>{rows.length} lines</span>
      </div>

      <div className="diff-output" style={{ marginTop: 8 }}>
        {rows.length ? (
          rows.map((row, index) => (
            <div className={`diff-line ${row.type}`} key={index}>
              <span className="diff-number">{row.oldLine}</span>
              <span className="diff-number">{row.newLine}</span>
              <span className="diff-content">{row.text || " "}</span>
            </div>
          ))
        ) : (
          <div className="empty-state">No differences to display.</div>
        )}
      </div>
    </div>
  );
}
