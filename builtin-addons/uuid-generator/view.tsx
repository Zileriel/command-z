import React, { useState } from "react";
import type { AddonViewProps } from "command-z-addon";
import {
  Button,
  CodeBlock,
  EmptyState,
  Row,
  useSubmit,
} from "command-z-addon/ui";

export default function View({ search, host }: AddonViewProps) {
  const [value, setValue] = useState("");
  const generate = () => {
    const count = Math.min(
      Math.max(Math.floor(Number(search.value)) || 1, 1),
      100,
    );
    setValue(
      Array.from({ length: count }, () => crypto.randomUUID()).join("\n"),
    );
  };
  useSubmit(search, generate);
  return (
    <div className="cz-view">
      {value ? (
        <CodeBlock>{value}</CodeBlock>
      ) : (
        <EmptyState>Type a count and press Enter</EmptyState>
      )}
      <Row>
        <Button variant="primary" onClick={generate}>
          Generate
        </Button>
        <Button disabled={!value} onClick={() => void host.copy(value)}>
          Copy
        </Button>
      </Row>
    </div>
  );
}
