import React, { useState } from "react";
import type { AddonViewProps } from "command-z-addon";
import {
  CodeBlock,
  EmptyState,
  ErrorMessage,
  TextArea,
  useSubmit,
} from "command-z-addon/ui";

export default function View({ search, host }: AddonViewProps) {
  const [text, setText] = useState("Hello regex world");
  let output = "";
  let error = "";
  if (search.value) {
    try {
      const matches = [...text.matchAll(new RegExp(search.value, "gi"))];
      output = matches.length
        ? matches
            .map((match, index) => `${index + 1}. ${match[0]} (${match.index})`)
            .join("\n")
        : "No matches";
    } catch (reason) {
      error = String(reason);
    }
  }
  useSubmit(search, () => (output ? host.copy(output) : undefined));
  return (
    <div className="cz-view">
      <TextArea
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Test text"
      />
      <ErrorMessage>{error}</ErrorMessage>
      {output ? (
        <CodeBlock>{output}</CodeBlock>
      ) : (
        !error && <EmptyState>Type a pattern in the search bar</EmptyState>
      )}
    </div>
  );
}
