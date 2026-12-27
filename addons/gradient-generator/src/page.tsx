import React, { useEffect, useState } from "react";
import type { AddonPageProps } from "@zileriel/command-z";
import { CodeBlock, Input, Row, Select, useSubmit } from "command-z/ui";
import "./style.css";

export default function Page({ search, host }: AddonPageProps) {
  const [from, setFrom] = useState("#728cff");
  const [to, setTo] = useState("#ec4899");
  const [angle, setAngle] = useState("135deg");
  useEffect(() => {
    const [a, b] = search.value.match(/#[0-9a-f]{6}\b/gi) ?? [];
    if (a) setFrom(a);
    if (b) setTo(b);
  }, [search.value]);
  const css = `linear-gradient(${angle}, ${from}, ${to})`;
  useSubmit(search, () => host.copy(`background: ${css};`));
  return (
    <div className="cz-page">
      <Row>
        <Input
          type="color"
          value={from}
          onChange={(event) => setFrom(event.target.value)}
        />
        <Input
          type="color"
          value={to}
          onChange={(event) => setTo(event.target.value)}
        />
        <Select
          value={angle}
          onChange={(event) => setAngle(event.target.value)}
        >
          {["45deg", "90deg", "135deg", "180deg"].map((value) => (
            <option key={value}>{value}</option>
          ))}
        </Select>
      </Row>
      <div className="gradient-preview" style={{ background: css }} />
      <CodeBlock>{`background: ${css};`}</CodeBlock>
    </div>
  );
}
