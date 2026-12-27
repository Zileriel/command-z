import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { AddonPageProps } from "@zileriel/command-z";
import { Button, Card, Row, TextArea, useEditor } from "command-z/ui";
import "./style.css";

const sample =
  "# Welcome\n\nWrite **Markdown** and see it rendered.\n\n- [x] Task lists\n- Tables\n";
const snippets = {
  Heading: "## text",
  Bold: "**text**",
  Italic: "*text*",
  Code: "`text`",
  "List item": "- text",
  Quote: "> text",
};

export default function Page({ search, host }: AddonPageProps) {
  const [text, setText] = useEditor(search, undefined, sample);
  return (
    <div className="cz-page">
      <Row>
        {Object.entries(snippets).map(([name, snippet]) => (
          <Button
            key={name}
            onClick={() => setText(`${text.replace(/\n?$/, "\n")}${snippet}`)}
          >
            {name}
          </Button>
        ))}
        <Button onClick={() => setText("")}>Clear</Button>
      </Row>
      <div className="cz-split">
        <TextArea
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Card className="md-preview">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              a: ({ href, children }) => (
                <a
                  href={href}
                  onClick={(event) => {
                    event.preventDefault();
                    if (href) void host.openUrl(href);
                  }}
                >
                  {children}
                </a>
              ),
            }}
          >
            {text}
          </ReactMarkdown>
        </Card>
      </div>
      <small>
        {text.trim() ? text.trim().split(/\s+/).length : 0} words ·{" "}
        {text.length} characters
      </small>
    </div>
  );
}
