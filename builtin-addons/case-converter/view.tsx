import React, { useEffect } from "react";
import type { AddonViewProps } from "command-z-addon";
import { Button, EmptyState, Row, useEditor } from "command-z-addon/ui";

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

export default function View({ search, host }: AddonViewProps) {
  const [text, setText] = useEditor(search);

  useEffect(() => {
    setText(search.value);
  }, [search.value, setText]);

  const convert = async (apply: (value: string) => string) => {
    const result = apply(text);
    setText(result);
    search.setValue(result);
    await host.copy(result);
  };

  return (
    <div className="cz-view">
      <Row>
        {Object.entries(cases).map(([name, apply]) => (
          <Button
            key={name}
            disabled={!text}
            onClick={() => void convert(apply)}
          >
            {name}
          </Button>
        ))}
      </Row>

      {text ? (
        <div className="cz-card" style={{ whiteSpace: "pre-wrap" }}>
          {text}
        </div>
      ) : (
        <EmptyState>Type text in the search bar to convert it.</EmptyState>
      )}
    </div>
  );
}
