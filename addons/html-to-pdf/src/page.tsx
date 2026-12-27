import React, { useRef } from "react";
import type { AddonPageProps } from "@zileriel/command-z";
import { Button, Row, TextArea, useEditor } from "command-z/ui";
import "./style.css";

export default function Page({ search }: AddonPageProps) {
  const [text, setText] = useEditor(
    search,
    undefined,
    "<h1>Hello PDF</h1><p>Preview and print this document.</p>",
  );
  const frame = useRef<HTMLIFrameElement>(null);
  return (
    <div className="cz-page">
      <div className="cz-split">
        <TextArea
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        {/* Scripts stay disabled in the sandbox. */}
        <iframe
          ref={frame}
          className="pdf-preview"
          title="HTML preview"
          sandbox="allow-same-origin allow-modals"
          srcDoc={text}
        />
      </div>
      <Row>
        <Button
          variant="primary"
          onClick={() => frame.current?.contentWindow?.print()}
        >
          Print PDF
        </Button>
      </Row>
    </div>
  );
}
