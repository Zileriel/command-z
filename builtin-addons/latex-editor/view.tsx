import React, { useMemo, useState } from "react";
import { renderToString } from "katex";

const initialText = String.raw`\begin{aligned}
E &= mc^2 \\
F &= ma \\
a^2 + b^2 &= c^2
\end{aligned}`;

export default function LatexEditorView() {
  const [text, setText] = useState(initialText);

  const rendered = useMemo(() => {
    try {
      return {
        html: renderToString(text, {
          displayMode: true,
          throwOnError: false,
          strict: "ignore",
          trust: false,
        }),
        error: "",
      };
    } catch (error) {
      return {
        html: "",
        error:
          error instanceof Error ? error.message : "Unable to render LaTeX",
      };
    }
  }, [text]);

  const insert = (snippet: string) => {
    setText(
      (current) => `${current}${current.endsWith("\n") ? "" : "\n"}${snippet}`,
    );
  };

  return (
    <div className="addon-tool">
      <div className="tool-heading">
        <div>
          <h2>LaTeX editor</h2>
          <p>Write mathematical expressions and preview the rendered result.</p>
        </div>
        <span className="tool-muted">KaTeX</span>
      </div>

      <div className="tool-toolbar">
        <button
          className="tool-button"
          onClick={() => insert(String.raw`\frac{a}{b}`)}
        >
          Fraction
        </button>
        <button
          className="tool-button"
          onClick={() => insert(String.raw`\sqrt{x}`)}
        >
          Square root
        </button>
        <button
          className="tool-button"
          onClick={() => insert(String.raw`\sum_{i=1}^{n} x_i`)}
        >
          Summation
        </button>
        <button
          className="tool-button"
          onClick={() => insert(String.raw`\int_a^b f(x)\,dx`)}
        >
          Integral
        </button>
        <button
          className="tool-button"
          onClick={() =>
            insert(String.raw`\begin{matrix} a & b \\ c & d \end{matrix}`)
          }
        >
          Matrix
        </button>
      </div>

      <div className="tool-split">
        <div className="tool-pane">
          <div className="tool-pane-header">LaTeX source</div>
          <textarea
            className="tool-editor"
            spellCheck={false}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </div>

        <div className="tool-pane">
          <div className="tool-pane-header">Rendered preview</div>
          <div
            className="tool-preview"
            style={{
              display: "grid",
              placeItems: "center",
              minHeight: 260,
              background: "#fff",
              color: "#17181d",
            }}
          >
            {rendered.error ? (
              <span style={{ color: "#b42335" }}>{rendered.error}</span>
            ) : (
              <div dangerouslySetInnerHTML={{ __html: rendered.html }} />
            )}
          </div>
        </div>
      </div>
      <div className="tool-status">
        <span>Live mathematical preview</span>
        <span>{text.length} characters</span>
      </div>
    </div>
  );
}
