import React, { useEffect, useRef, useState } from "react";
import "./style.css";

type State = {
  messages: { role: string; text: string; tool?: string }[];
  busy: boolean;
  error?: string;
  warning?: string;
  approvals: string[];
};

export default function GideonView({ addonId, host }: any) {
  const [chatId] = useState(() => crypto.randomUUID());
  const [state, setState] = useState<State>({ messages: [], busy: false, approvals: [] });
  const [input, setInput] = useState("");
  const end = useRef<HTMLDivElement>(null);

  async function request(action: object) {
    const result = await host.addons.execute(addonId, "chat", chatId, JSON.stringify(action));
    if (result) setState(result as State);
  }

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const result = await host.addons.execute(addonId, "chat", chatId, "{}");
        if (active && result) setState(result as State);
      } catch {}
      if (active) timer = setTimeout(poll, 350);
    };
    let timer: ReturnType<typeof setTimeout>;
    void poll();
    return () => { active = false; clearTimeout(timer); };
  }, [addonId, chatId, host]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [state.messages.at(-1)?.text, state.messages.length]);

  function send() {
    const prompt = input.trim();
    if (!prompt || state.busy) return;
    setInput("");
    void request({ type: "send", prompt });
  }

  return (
    <div className="gideon">
      <div className="gideon-toolbar">
        <strong>Gideon</strong>
        <button onClick={() => void request({ type: "new" })} disabled={state.busy}>New chat</button>
      </div>
      <div className="gideon-messages">
        {state.messages.length === 0 && <p className="gideon-empty">What can I help you with?</p>}
        {state.messages.map((message, index) => (
          <div className={"gideon-message " + message.role} key={index}>
            <small>{message.role === "user" ? "You" : "Gideon"}</small>
            <div>{message.text}</div>
            {message.tool && state.busy && index === state.messages.length - 1 && <small>Tool: {message.tool}</small>}
          </div>
        ))}
        {state.warning && <p>{state.warning}</p>}
        {state.error && <p className="gideon-error">{state.error}</p>}
        {state.approvals.map(id => (
          <div className="gideon-approval" key={id}>
            <span>Gideon requested permission to run a tool.</span>
            <button onClick={() => void request({ type: "approval", id, approve: true })}>Approve</button>
            <button onClick={() => void request({ type: "approval", id, approve: false })}>Reject</button>
          </div>
        ))}
        <div ref={end} />
      </div>
      <div className="gideon-composer">
        <textarea
          value={input}
          placeholder="Ask Gideon anything..."
          rows={2}
          onChange={event => setInput(event.target.value)}
          onKeyDown={event => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              send();
            }
          }}
        />
        {state.busy
          ? <button onClick={() => void request({ type: "cancel" })}>Stop</button>
          : <button onClick={send} disabled={!input.trim()}>Send</button>}
      </div>
    </div>
  );
}
