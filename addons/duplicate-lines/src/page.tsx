import React from "react";
import type { AddonPageProps } from "@zileriel/command-z";
import { Button, Row, TextArea, useEditor } from "command-z/ui";

const unique = (text: string) => [...new Set(text.split(/\r?\n/))].join("\n");

export default function Page({ search }: AddonPageProps) {
  const [text, setText] = useEditor(search, unique);
  return (
    <div className="cz-page">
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
