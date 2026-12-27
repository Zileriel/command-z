import React from "react";
import type { AddonPageProps } from "@zileriel/command-z";
import { Button, Row, TextArea, useEditor } from "command-z/ui";

const clean = (text: string) =>
  text
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

export default function Page({ search }: AddonPageProps) {
  const [text, setText] = useEditor(search, clean);
  const lines = () => text.split(/\r?\n/);
  return (
    <div className="cz-page">
      <Row>
        <Button variant="primary" onClick={() => setText(clean(text))}>
          Clean whitespace
        </Button>
        <Button
          onClick={() =>
            setText(
              lines()
                .map((line) => line.trim())
                .join("\n"),
            )
          }
        >
          Trim lines
        </Button>
        <Button
          onClick={() =>
            setText(
              lines()
                .filter((line) => line.trim())
                .join("\n"),
            )
          }
        >
          Remove blank lines
        </Button>
      </Row>
      <TextArea
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </div>
  );
}
