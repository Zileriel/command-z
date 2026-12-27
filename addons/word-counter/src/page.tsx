import React from "react";
import type { AddonPageProps } from "@zileriel/command-z";
import { Card, Row, TextArea, useEditor } from "command-z/ui";

export default function Page({ search }: AddonPageProps) {
  const [text, setText] = useEditor(search);
  const counts = {
    Words: text.trim() ? text.trim().split(/\s+/).length : 0,
    Characters: text.length,
    Lines: text ? text.split(/\r\n|\r|\n/).length : 0,
    Paragraphs: text.trim() ? text.trim().split(/\n\s*\n/).length : 0,
  };
  return (
    <div className="cz-page">
      <TextArea
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Paste or type text"
      />
      <Row>
        {Object.entries(counts).map(([label, count]) => (
          <Card key={label}>
            <strong>{count}</strong> {label}
          </Card>
        ))}
      </Row>
    </div>
  );
}
