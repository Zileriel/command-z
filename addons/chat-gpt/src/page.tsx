import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { AddonPageProps } from "@zileriel/command-z";
import {
  Button,
  EmptyState,
  ErrorMessage,
  FooterHint,
  PageFooter,
  useSubmit,
} from "command-z/ui";
import "./style.css";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  error?: string;
  stopped?: boolean;
  createdAt: number;
  thinking?: string;
  files?: ChatFile[];
}

interface ChatFile {
  fileId: string;
  name: string;
}

type Update = { busy: boolean; approval: string | null } & (
  | { type: "snapshot"; messages: Message[] }
  | { type: "message"; message: Message }
);

function Time({ value }: { value: number }) {
  const date = new Date(value);
  const today = date.toDateString() === new Date().toDateString();
  return (
    <time className="chatgpt-time" dateTime={date.toISOString()}>
      {date.toLocaleString(undefined, {
        ...(today ? {} : { month: "short", day: "numeric" }),
        hour: "2-digit",
        minute: "2-digit",
      })}
    </time>
  );
}

function FileButton({
  file,
  addonId,
  host,
}: {
  file: ChatFile;
  addonId: string;
  host: AddonPageProps["host"];
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cancel = useRef<(() => void) | null>(null);

  useEffect(() => () => cancel.current?.(), []);

  const download = () => {
    setBusy(true);
    setError("");
    cancel.current = host.addons.stream(
      addonId,
      "chat",
      "download",
      file.fileId,
      (event) => {
        if (event.type === "data") return;
        setBusy(false);
        if (event.type === "error") return setError(event.error);

        const { name, bytes } = event.result as {
          name: string;
          bytes: Uint8Array<ArrayBuffer>;
        };
        const url = URL.createObjectURL(new Blob([bytes]));
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = name;
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
    );
  };

  return (
    <div>
      <Button disabled={busy} onClick={download}>
        {busy ? "Downloading…" : `Download ${file.name}`}
      </Button>
      <ErrorMessage>{error}</ErrorMessage>
    </div>
  );
}

const Bubble = React.memo(function Bubble({
  message,
  host,
  addonId,
  icon,
}: {
  message: Message;
  host: AddonPageProps["host"];
  addonId: string;
  icon?: string;
}) {
  if (message.role === "user") {
    return (
      <div className="chatgpt-question">
        <div className="chatgpt-user">{message.content}</div>
        <Time value={message.createdAt} />
      </div>
    );
  }

  const link = (href: string | undefined, children: React.ReactNode) => {
    if (!href || !/^https?:/i.test(href)) return <span>{children}</span>;
    return (
      <a
        href={href}
        onClick={(event) => {
          event.preventDefault();
          void host.openUrl(href);
        }}
      >
        {children}
      </a>
    );
  };

  return (
    <div className="chatgpt-answer">
      <span className="chatgpt-avatar">
        {icon && <img src={icon} alt="ChatGPT" />}
      </span>
      <div className="chatgpt-reply">
        {message.thinking && (
          <div className="chatgpt-thinking" role="status">
            <ReactMarkdown>{message.thinking}</ReactMarkdown>
          </div>
        )}
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            a: ({ href, children }) => link(href, children),
            img: ({ src, alt }) =>
              link(typeof src === "string" ? src : undefined, alt || "Image"),
          }}
        >
          {message.content}
        </ReactMarkdown>
        {message.files?.map((file) => (
          <FileButton
            key={file.fileId}
            file={file}
            addonId={addonId}
            host={host}
          />
        ))}
        {message.stopped && <small>Stopped </small>}
        <ErrorMessage>{message.error}</ErrorMessage>
        <Time value={message.createdAt} />
      </div>
    </div>
  );
});

export default function Page({
  addonId,
  host,
  search,
  footer,
}: AddonPageProps) {
  const [chat, setChat] = useState({
    messages: [] as Message[],
    busy: false,
    approval: null as string | null,
  });
  const [error, setError] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const started = useRef(false);
  const [icon, setIcon] = useState<string>();

  useEffect(() => {
    void host.addons.list().then((list) => {
      setIcon(list.find((addon) => addon.id === addonId)?.icon);
    });
  }, [addonId, host]);

  const action = (
    name: "send" | "stop" | "new" | "approve" | "reject",
    input = "",
  ) =>
    host.addons.execute(addonId, "chat", name, input) as Promise<
      { ok: boolean } | undefined
    >;

  const send = async (value: string) => {
    if (!value.trim()) return;
    pinned.current = true;
    const result = await action("send", value);
    if (result?.ok) search.setValue("");
  };

  useEffect(
    () =>
      host.addons.stream(addonId, "chat", "watch", "", (event) => {
        if (event.type === "error") return setError(event.error);
        if (event.type !== "data") return;
        const update = event.data as Update;
        setChat((current) => ({
          busy: update.busy,
          approval: update.approval,
          messages:
            update.type === "snapshot"
              ? update.messages
              : current.messages.map((message) =>
                  message.id === update.message.id ? update.message : message,
                ),
        }));
      }),
    [addonId, host],
  );

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const text = search.value.trim();
    if (/^(ask( ai)?|ai|chat ?gpt)$/i.test(text)) search.setValue("");
    else void send(text);
  }, []);

  useSubmit(search, send);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || event.repeat) return;
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      void action("new");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addonId, host]);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (element && pinned.current) element.scrollTop = element.scrollHeight;
  }, [chat]);

  return (
    <div
      ref={scroller}
      className="cz-page chatgpt-page"
      onScroll={(event) => {
        const el = event.currentTarget;
        pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32;
      }}
    >
      <ErrorMessage>{error}</ErrorMessage>
      {!chat.messages.length && (
        <EmptyState>Type a question above and press Enter</EmptyState>
      )}
      {chat.messages.map((message) => (
        <Bubble
          key={message.id}
          message={message}
          host={host}
          addonId={addonId}
          icon={icon}
        />
      ))}

      {chat.approval && (
        <div
          className="chatgpt-approval"
          role="alert"
          aria-label="Approval required"
        >
          <div className="chatgpt-approval-header">
            <div className="chatgpt-approval-icon">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>

            <div className="chatgpt-approval-heading">
              <strong>Approval required</strong>
              <span>ChatGPT is requesting permission</span>
            </div>
          </div>

          <pre className="chatgpt-approval-content">{chat.approval}</pre>

          <div className="chatgpt-approval-footer">
            <span>Review before allowing</span>

            <div className="chatgpt-approval-actions">
              <Button
                className="chatgpt-approval-reject"
                onClick={() => void action("reject")}
              >
                Reject
              </Button>

              <Button
                className="chatgpt-approval-confirm"
                onClick={() => void action("approve")}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m5 12 4 4L19 6" />
                </svg>
                Approve
              </Button>
            </div>
          </div>
        </div>
      )}

      <PageFooter target={footer}>
        {chat.busy && (
          <button
            type="button"
            className="chatgpt-stop"
            title="Stop"
            aria-label="Stop generating"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => void action("stop")}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <rect
                x="2"
                y="2"
                width="12"
                height="12"
                rx="2"
                fill="currentColor"
              />
            </svg>
          </button>
        )}
        <FooterHint keys={["Enter"]}>Send</FooterHint>
        <FooterHint keys={["Ctrl", "Enter"]}>New chat</FooterHint>
        <FooterHint keys={["Esc"]}>Back</FooterHint>
      </PageFooter>
    </div>
  );
}
