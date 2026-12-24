import React, { useState } from "react";
import { diffLines } from "diff";
import { Button, EmptyState, Row, TextArea } from "command-z-addon/ui";
import "./style.css";

export default function View() {
  const [original, setOriginal] = useState("");
  const [changed, setChanged] = useState("");
  const parts = original || changed ? diffLines(original, changed) : [];
  return (
    <div className="cz-view">
      <div className="cz-split">
        <TextArea
          value={original}
          onChange={(event) => setOriginal(event.target.value)}
          placeholder="Original text"
        />
        <TextArea
          value={changed}
          onChange={(event) => setChanged(event.target.value)}
          placeholder="Modified text"
        />
      </div>
      <Row>
        <Button
          onClick={() => {
            setOriginal("");
            setChanged("");
          }}
        >
          Clear
        </Button>
      </Row>
      {parts.length ? (
        <pre className="cz-code">
          {parts.map((part, index) => (
            <div
              key={index}
              className={
                part.added
                  ? "diff-added"
                  : part.removed
                    ? "diff-removed"
                    : undefined
              }
            >
              {part.value
                .replace(/\n$/, "")
                .split("\n")
                .map(
                  (line) =>
                    `${part.added ? "+" : part.removed ? "-" : " "} ${line}`,
                )
                .join("\n")}
            </div>
          ))}
        </pre>
      ) : (
        <EmptyState>Enter text to compare</EmptyState>
      )}
    </div>
  );
}
