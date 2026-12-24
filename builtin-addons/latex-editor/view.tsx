import React from "react";
import { renderToString } from "katex";
import "katex/dist/katex.min.css";
import type { AddonViewProps } from "command-z-addon";
import {
  Button,
  ErrorMessage,
  Row,
  TextArea,
  useEditor,
} from "command-z-addon/ui";
import "./style.css";

const sample = String.raw`E = mc^2`;
const snippets = {
  Fraction: String.raw`\frac{a}{b}`,
  "Square root": String.raw`\sqrt{x}`,
  Summation: String.raw`\sum_{i=1}^{n} x_i`,
  Integral: String.raw`\int_a^b f(x)\,dx`,
  Matrix: String.raw`\begin{matrix} a & b \\ c & d \end{matrix}`,
};

export default function View({ search }: AddonViewProps) {
  const [text, setText] = useEditor(search, undefined, sample);
  let html = "";
  let error = "";
  try {
    html = renderToString(text, {
      displayMode: true,
      throwOnError: false,
      strict: "ignore",
      trust: false,
    });
  } catch (reason) {
    error = String(reason);
  }
  return (
    <div className="cz-view">
      <Row>
        {Object.entries(snippets).map(([name, snippet]) => (
          <Button key={name} onClick={() => setText(`${text}\n${snippet}`)}>
            {name}
          </Button>
        ))}
      </Row>
      <div className="cz-split">
        <TextArea
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <div
          className="latex-preview"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
      <ErrorMessage>{error}</ErrorMessage>
    </div>
  );
}
