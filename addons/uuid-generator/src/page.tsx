import React, { useState } from "react";
import type { AddonPageProps } from "@zileriel/command-z";
import { Button, CodeBlock, EmptyState, Row, useSubmit } from "command-z/ui";

export default function Page({ search, host }: AddonPageProps) {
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
    <div className="cz-page">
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
