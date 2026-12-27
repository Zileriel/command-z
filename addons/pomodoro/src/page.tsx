import React, { useEffect, useState } from "react";
import type { AddonPageProps } from "@zileriel/command-z";
import {
  Button,
  FooterHint,
  LoadingState,
  PageFooter,
  Row,
  useSubmit,
} from "command-z/ui";
import "./style.css";

interface State {
  name: string;
  phase: string;
  running: boolean;
  done: number;
  rounds: number;
  remaining: number;
  total: number;
}

export default function Page({
  addonId,
  host,
  search,
  footer,
}: AddonPageProps) {
  const [state, setState] = useState<State>();

  useEffect(
    () =>
      host.addons.stream(addonId, "timer", "watch", "", (event) => {
        if (event.type === "data") setState(event.data as State);
      }),
    [addonId, host],
  );

  const action = (name: string) =>
    void host.addons.execute(addonId, "timer", name, "");
  const toggle = () => action(state?.running ? "pause" : "start");
  useSubmit(search, toggle);

  if (!state) return <LoadingState />;
  const seconds = Math.ceil(state.remaining / 1000);
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const filled =
    state.phase === "long" ? state.rounds : state.done % state.rounds;

  return (
    <div
      className={`cz-page pomodoro ${state.phase === "focus" ? "" : "break"}`}
    >
      <span>{state.name}</span>
      <strong role="timer">{clock}</strong>
      <progress max={state.total} value={state.total - state.remaining} />
      <div
        className="pomodoro-rounds"
        aria-label={`${filled} of ${state.rounds} rounds done`}
      >
        {Array.from({ length: state.rounds }, (_, i) => (
          <i key={i} className={i < filled ? "done" : ""} />
        ))}
      </div>
      <Row>
        <Button variant="primary" onClick={toggle}>
          {state.running ? "Pause" : "Start"}
        </Button>
        <Button onClick={() => action("skip")}>Skip</Button>
        <Button onClick={() => action("reset")}>Reset</Button>
      </Row>
      <PageFooter target={footer}>
        <FooterHint keys={["Enter"]}>
          {state.running ? "Pause" : "Start"}
        </FooterHint>
        <FooterHint keys={["Esc"]}>Back</FooterHint>
      </PageFooter>
    </div>
  );
}
