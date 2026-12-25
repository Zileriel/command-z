import { useEffect, useState } from "react";
import {
  LuCircleCheck,
  LuCircleX,
  LuClock,
  LuCopy,
  LuFolder,
  LuSquare,
  LuTerminal,
  LuTriangleAlert,
} from "react-icons/lu";
import {
  Button,
  Card,
  CodeBlock,
  EmptyState,
  ErrorMessage,
  FooterHint,
  IconButton,
  Row,
  Stack,
  ViewFooter,
} from "../../../addon-sdk/src/ui.tsx";
import type { Context, ShellJob } from "../../sdk/index.ts";

const RISKY =
  /\b(rm|rmdir|del|rd|format|mkfs\S*|dd|shutdown|reboot|remove-item|kill|taskkill)\b|\bgit\s+(reset\s+--hard|clean|push\b.*(-f\b|--force))|>/i;

export function TerminalView({
  input,
  context,
}: {
  input: string;
  context: Context;
}) {
  const [job, setJob] = useState<ShellJob | null>(null);
  const [armed, setArmed] = useState("");
  const [error, setError] = useState("");
  const search = context.search;

  useEffect(
    () =>
      context.host.shell.onUpdate((next) => {
        setJob(next);
        setError("");
      }),
    [context.host],
  );

  const run = async (value: string) => {
    const command = value.trim();

    if (!command || job?.running) return;

    if (RISKY.test(command) && armed !== command) {
      setArmed(command);
      return;
    }

    setArmed("");
    setError("");

    try {
      await context.host.shell.start(command);
    } catch (reason) {
      setError(String(reason));
    }
  };

  useEffect(() => {
    if (!search) return;

    return search.onSubmit((value) => run(value));
  }, [search?.onSubmit, job?.running, armed, context.host]);

  const finished = job && !job.running;
  const successful = finished && job.code === 0;
  const history = [...(job?.history ?? [])].reverse();

  return (
    <Stack className="terminal-view">
      <Row className="terminal-toolbar">
        <Row className="terminal-location">
          <LuFolder />
          <span title={job?.cwd || "Home"}>{job?.cwd || "Home"}</span>
        </Row>

        {job && (
          <Row
            className={`terminal-indicator ${
              job.running ? "running" : successful ? "success" : "failed"
            }`}
          >
            {job.running ? (
              <span className="terminal-dot" />
            ) : successful ? (
              <LuCircleCheck />
            ) : (
              <LuCircleX />
            )}

            <span>{job.running ? "Running" : `Exit ${job.code}`}</span>

            {job.running && (
              <IconButton
                label="Stop command"
                onClick={() => void context.host.shell.stop()}
              >
                <LuSquare />
              </IconButton>
            )}
          </Row>
        )}
      </Row>

      <ErrorMessage>{error}</ErrorMessage>

      <Card className="terminal-console">
        {job ? (
          <Stack className="terminal-session">
            <Row className="terminal-command">
              <LuTerminal />
              <code>{job.command}</code>
              <IconButton
                label="Copy command"
                onClick={() => void context.host.copy(job.command)}
              >
                <LuCopy />
              </IconButton>
            </Row>

            {job.output ? (
              <CodeBlock>{job.output}</CodeBlock>
            ) : (
              <EmptyState>
                {job.running
                  ? "Waiting for output…"
                  : "Command produced no output."}
              </EmptyState>
            )}
          </Stack>
        ) : (
          <EmptyState>
            <Stack className="terminal-empty">
              <LuTerminal size={30} />
              <strong>Run a shell command</strong>
              <small>Type a command above and press Enter.</small>
            </Stack>
          </EmptyState>
        )}
      </Card>

      {history.length > 0 && (
        <Stack className="terminal-recent">
          <Row className="terminal-recent-title">
            <LuClock />
            <span>Recent commands</span>
          </Row>

          <div className="terminal-history">
            {history.slice(0, 5).map((command) => (
              <Button
                key={command}
                onClick={() => {
                  setArmed("");
                  search?.setValue(command);
                }}
              >
                {command}
              </Button>
            ))}
          </div>
        </Stack>
      )}

      <ViewFooter target={context.footer}>
        <FooterHint keys={["Enter"]}>{"Run"}</FooterHint>
        <FooterHint keys={["Esc"]}>Back</FooterHint>
      </ViewFooter>
    </Stack>
  );
}
