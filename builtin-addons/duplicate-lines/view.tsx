import React from "react";
import type { AddonViewProps } from "command-z-addon";
import { Button, Row, TextArea, useEditor } from "command-z-addon/ui";

const unique = (text: string) => [...new Set(text.split(/\r?\n/))].join("\n");

export default function View({ search }: AddonViewProps) {
  const [text, setText] = useEditor(search, unique);
  return (
    <div className="cz-view">
      <Row>
        <Button variant="primary" onClick={() => setText(unique(text))}>
          Remove duplicates
        </Button>
        <Button
          onClick={() =>
            setText(
              text
                .split(/\r?\n/)
                .sort((a, b) => a.localeCompare(b))
                .join("\n"),
            )
          }
        >
          Sort
        </Button>
      </Row>
      <TextArea
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </div>
  );
}
