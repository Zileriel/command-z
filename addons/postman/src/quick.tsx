import React, { useState } from "react";
import type { AddonPageProps } from "@zileriel/command-z";
import { Button, Row, Select, TextArea, useSubmit } from "command-z/ui";
import { Response, useSend } from "./shared";

export default function Page(props: AddonPageProps) {
  const [method, setMethod] = useState("GET");
  const [headers, setHeaders] = useState("");
  const [body, setBody] = useState("");
  const request = useSend(props, "quick");

  const send = () => {
    const url = props.search.value.trim();
    if (!url) return;
    const header = headers
      .split("\n")
      .filter((line) => line.includes(":"))
      .map((line) => {
        const at = line.indexOf(":");
        return {
          key: line.slice(0, at).trim(),
          value: line.slice(at + 1).trim(),
        };
      });
    request.send("quick", {
      request: {
        method,
        url,
        headers: header,
        body: { mode: "raw", raw: body },
      },
    });
  };
  useSubmit(props.search, send);

  return (
    <div className="cz-page pm-page">
      <Row>
        <Select value={method} onChange={(e) => setMethod(e.target.value)}>
          {["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"].map(
            (m) => (
              <option key={m}>{m}</option>
            ),
          )}
        </Select>
        <Button variant="primary" onClick={send}>
          Send
        </Button>
        <small>Type the URL in the search bar</small>
      </Row>
      <div className="cz-split">
        <TextArea
          className="pm-input"
          placeholder="Header: value"
          value={headers}
          onChange={(e) => setHeaders(e.target.value)}
        />
        <TextArea
          className="pm-input"
          placeholder="Request body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </div>
      <Response host={props.host} {...request} />
    </div>
  );
}
