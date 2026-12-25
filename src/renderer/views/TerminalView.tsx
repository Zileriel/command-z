import { useEffect, useState } from "react";
import { FooterHint, ViewFooter } from "../../../addon-sdk/src/ui.tsx";
import type { Context, ShellJob } from "../../sdk/index.ts";

export function TerminalView({
  input,
  context,
}: {
  input: string;
  context: Context;
}) {
  const [job, setJob] = useState<ShellJob | null>(null);
  const [armed, setArmed] = useState("");

  useEffect(
    () =>
      context.host.shell.onUpdate((next) => {
        setJob(next);
      }),
    [context.host],
  );

  useEffect(() => {
    const run = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || !input.trim()) return;
      event.preventDefault();
      if (job?.running) return;
      const risky =
        /\b(rm|rmdir|del|rd|format|mkfs\S*|dd|shutdown|reboot|remove-item|kill|taskkill)\b|\bgit\s+(reset\s+--hard|clean|push\b.*(-f\b|--force))/i;
      if (risky.test(input) && armed !== input) {
        setArmed(input);
        return;
      }
      setArmed("");
      void context.host.shell.start(input);
    };
    window.addEventListener("keydown", run);
    return () => window.removeEventListener("keydown", run);
  }, [input, job?.running, armed, context.host]);

  return (
    <div className="terminal-view">
      <ViewFooter target={context.footer}>
        <FooterHint keys={["Enter"]}>Run</FooterHint>
        <FooterHint keys={["Esc"]}>Back</FooterHint>
      </ViewFooter>
      {job?.command === input && (
        <div className="terminal-status">
          <span>
            {job.running ? "Running" : `Exited with code ${job.code}`}
          </span>
          {job.running && (
            <button
              type="button"
              onClick={() => void context.host.shell.stop()}
            >
              Stop
            </button>
          )}
          {job?.history?.length ? (
            <div className="terminal-history">
              {job.history.map((entry) => (
                <button
                  type="button"
                  key={entry}
                  onClick={() => {
                    void context.host.shell.start(entry);
                  }}
                >
                  {entry}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      )}
      <pre className={job?.output ? "" : "empty"}>
        {job?.output ||
          (input ? `Ready to run: ${input}` : "Enter a shell command")}
      </pre>
    </div>
  );
}
