import React, { useEffect, useRef, useState } from "react";
import type { AddonPageProps } from "@zileriel/command-z";
import {
  Button,
  CodeBlock,
  ErrorMessage,
  LoadingState,
  Row,
} from "command-z/ui";
import "./style.css";

export interface Result {
  status: string;
  time: number;
  size: number;
  headers: string;
  body: string;
}

export function useSend({ addonId, host }: AddonPageProps, command: string) {
  const cancel = useRef<(() => void) | null>(null);
  const [state, setState] = useState<{
    busy?: boolean;
    error?: string;
    result?: Result;
  }>({});
  useEffect(() => () => cancel.current?.(), []);

  const reset = () => {
    cancel.current?.();
    setState({});
  };
  const send = (action: string, input: object) => {
    cancel.current?.();
    setState({ busy: true });
    cancel.current = host.addons.stream(
      addonId,
      command,
      action,
      JSON.stringify(input),
      (event) => {
        if (event.type === "done") setState({ result: event.result as Result });
        if (event.type === "error") setState({ error: event.error });
      },
    );
  };
  return { ...state, send, reset };
}

export function Response({
  host,
  busy,
  error,
  result,
}: {
  host: AddonPageProps["host"];
  busy?: boolean;
  error?: string;
  result?: Result;
}) {
  const [headers, setHeaders] = useState(false);
  if (busy) return <LoadingState label="Sending…" />;
  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  if (!result) return null;
  return (
    <>
      <Row>
        <strong>{result.status}</strong>
        <span>
          {result.time} ms, {(result.size / 1024).toFixed(1)} KB
        </span>
        <Button onClick={() => setHeaders(!headers)}>
          {headers ? "Body" : "Headers"}
        </Button>
        <Button onClick={() => void host.copy(result.body)}>Copy body</Button>
      </Row>
      <CodeBlock>
        {(headers ? result.headers : result.body) || "(empty)"}
      </CodeBlock>
    </>
  );
}
