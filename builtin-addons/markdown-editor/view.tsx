import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const initialText = `# Welcome

Write **Markdown** and see the rendered result immediately.

## Features

- Headings and formatting
- Lists and task lists
- Tables
- Links and images
- ~~Strikethrough~~ and \`inline code\`

| Feature | Supported |
| --- | --- |
| Tables | Yes |
| Task lists | Yes |
| Code blocks | Yes |

> Your preview updates as you type.

\`\`\`ts
const greeting = "Hello, world!";
console.log(greeting);
\`\`\`
`;

export default function MarkdownEditorView() {
  const [text, setText] = useState(initialText);

  const insert = (before: string, after = before) => {
    setText(
      (current) =>
        `${current}${current.endsWith("\n") ? "" : "\n"}${before}text${after}`,
    );
  };

  return (
    <div className="addon-tool">
      <div className="tool-heading">
        <div>
          <h2>Markdown editor</h2>
          <p>Write Markdown with a live rendered preview.</p>
        </div>
        <span className="tool-muted">GitHub Flavored Markdown</span>
      </div>

      <div className="tool-toolbar">
        <button className="tool-button" onClick={() => insert("## ", "")}>
          Heading
        </button>
        <button className="tool-button" onClick={() => insert("**")}>
          Bold
        </button>
        <button className="tool-button" onClick={() => insert("*")}>
          Italic
        </button>
        <button className="tool-button" onClick={() => insert("`")}>
          Code
        </button>
        <button className="tool-button" onClick={() => insert("- ", "")}>
          List item
        </button>
        <button className="tool-button" onClick={() => insert("> ", "")}>
          Quote
        </button>
        <button className="tool-button" onClick={() => setText("")}>
          Clear
        </button>
      </div>

      <div className="tool-split">
        <div className="tool-pane">
          <div className="tool-pane-header">Markdown source</div>
          <textarea
            className="tool-editor"
            spellCheck={false}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </div>

        <div className="tool-pane">
          <div className="tool-pane-header">Preview</div>
          <div className="tool-preview">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
          </div>
        </div>
      </div>

      <div className="tool-status">
        <span>Live preview</span>
        <span>
          {text.trim() ? text.trim().split(/\s+/).length : 0} words ·{" "}
          {text.length} characters
        </span>
      </div>
    </div>
  );
}
