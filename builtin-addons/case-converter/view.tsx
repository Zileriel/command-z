import React from "react";
import type { AddonViewProps } from "command-z-addon";
import { Button, Row, TextArea, useEditor } from "command-z-addon/ui";

const cases: Record<string, (text: string) => string> = {
  UPPERCASE: (text) => text.toUpperCase(),
  lowercase: (text) => text.toLowerCase(),
  "Title Case": (text) =>
    text.toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase()),
  "Sentence case": (text) =>
    text
      .toLowerCase()
      .replace(
        /(^|[.!?]\s+)([a-z])/g,
        (_match, start, letter) => start + letter.toUpperCase(),
      ),
};

export default function View({ search }: AddonViewProps) {
  const [text, setText] = useEditor(search);
  return (
    <div className="cz-view">
      <Row>
        {Object.entries(cases).map(([name, apply]) => (
          <Button key={name} onClick={() => setText(apply(text))}>
            {name}
          </Button>
        ))}
      </Row>
      <TextArea
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Enter text"
      />
    </div>
  );
}
