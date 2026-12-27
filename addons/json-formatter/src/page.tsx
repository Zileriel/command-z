import React, { useState } from "react";
import type { AddonPageProps } from "@zileriel/command-z";
import { Button, ErrorMessage, Row, TextArea, useEditor } from "command-z/ui";

export default function Page({ search, host }: AddonPageProps) {
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const format = (source: string, indent = 2) => {
    try {
      setOutput(JSON.stringify(JSON.parse(source), null, indent));
      setError("");
    } catch (reason) {
      setOutput("");
      setError(String(reason));
    }
  };
  const [input, setInput] = useEditor(search, (text) => format(text));
  return (
    <div className="cz-page">
      <div className="cz-split">
        <TextArea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder='{"hello":"world"}'
        />
        <TextArea value={output} readOnly placeholder="Output" />
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      <Row>
        <Button variant="primary" onClick={() => format(input)}>
          Format
        </Button>
        <Button onClick={() => format(input, 0)}>Minify</Button>
        <Button disabled={!output} onClick={() => void host.copy(output)}>
          Copy
        </Button>
      </Row>
    </div>
  );
}
