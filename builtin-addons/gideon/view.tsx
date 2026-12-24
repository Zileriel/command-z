import React, { useEffect, useRef, useState } from "react";
import type { AddonViewProps } from "command-z-addon";
import {
  Button,
  Card,
  EmptyState,
  ErrorMessage,
  Row,
  useSubmit,
} from "command-z-addon/ui";
import "./style.css";

type State = {
  messages: { role: string; text: string; tool?: string }[];
  busy: boolean;
  error?: string;
  warning?: string;
  approvals: string[];
};

export default function View({ addonId, host, search }: AddonViewProps) {
  const [chatId] = useState(() => crypto.randomUUID());
  const [state, setState] = useState<State>({
    messages: [],
    busy: false,
    approvals: [],
  });
  const end = useRef<HTMLDivElement>(null);

  const request = async (action: object) => {
    const result = await host.addons.execute(
      addonId,
      "chat",
      chatId,
      JSON.stringify(action),
    );
    if (result) setState(result as State);
  };

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const result = await host.addons.execute(addonId, "chat", chatId, "{}");
        if (active && result) setState(result as State);
      } catch {}
      if (active) timer = setTimeout(poll, 350);
    };
    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [addonId, chatId, host]);

  useEffect(
    () => end.current?.scrollIntoView({ block: "nearest" }),
    [state.messages.at(-1)?.text, state.messages.length],
  );

  useSubmit(search, (value) => {
    const prompt = value.trim();
    if (!prompt || state.busy) return;
    search.setValue("");
    void request({ type: "send", prompt });
  });

  return (
    <div className="cz-view">
      <Row className="cz-between">
        <strong>Gideon</strong>
        <Button
          onClick={() => void request({ type: state.busy ? "cancel" : "new" })}
        >
          {state.busy ? "Stop" : "New chat"}
        </Button>
      </Row>
      {!state.messages.length && (
        <EmptyState>Type a message and press Enter</EmptyState>
      )}
      {state.messages.map((message, index) => (
        <Card key={index} className="gideon-message">
          <small>{message.role === "user" ? "You" : "Gideon"}</small>
          <div>{message.text}</div>
          {message.tool &&
            state.busy &&
            index === state.messages.length - 1 && (
              <small>Tool: {message.tool}</small>
            )}
        </Card>
      ))}
      {state.warning && <small>{state.warning}</small>}
      <ErrorMessage>{state.error}</ErrorMessage>
      {state.approvals.map((id) => (
        <Row key={id}>
          <span>Gideon requested permission to run a tool.</span>
          <Button
            onClick={() =>
              void request({ type: "approval", id, approve: true })
            }
          >
            Approve
          </Button>
          <Button
            onClick={() =>
              void request({ type: "approval", id, approve: false })
            }
          >
            Reject
          </Button>
        </Row>
      ))}
      <div ref={end} />
    </div>
  );
}
