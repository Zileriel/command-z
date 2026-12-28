import React, { useEffect, useState } from "react";
import type { AddonPageProps } from "@zileriel/command-z";
import {
  Button,
  Card,
  Input,
  ResultItem,
  ResultList,
  Row,
  useSubmit,
} from "command-z/ui";
import "./style.css";

function getRgb(color: string) {
  return [1, 3, 5].map((index) => parseInt(color.slice(index, index + 2), 16));
}

function getHsl(color: string) {
  let [r, g, b] = getRgb(color).map((value) => value / 255);

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));

    switch (max) {
      case r:
        h = 60 * (((g - b) / delta) % 6);
        break;

      case g:
        h = 60 * ((b - r) / delta + 2);
        break;

      case b:
        h = 60 * ((r - g) / delta + 4);
        break;
    }
  }

  return [
    Math.round((h + 360) % 360),
    Math.round(s * 100),
    Math.round(l * 100),
  ];
}

export default function Page({ search, host }: AddonPageProps) {
  const [color, setColor] = useState("#728cff");
  const [error, setError] = useState("");

  useEffect(() => {
    const match = search.value.trim().match(/^#?([0-9a-f]{6})$/i);

    if (match) {
      setColor(`#${match[1].toLowerCase()}`);
    }
  }, [search.value]);

  const rgb = `rgb(${getRgb(color).join(", ")})`;

  const [h, s, l] = getHsl(color);
  const hsl = `hsl(${h}, ${s}%, ${l}%)`;

  const updateColor = (value: string) => {
    setColor(value);
    search.setValue(value);
    setError("");
  };

  useSubmit(search, () => host.copy(color));

  const pickFromScreen = async () => {
    try {
      const picked = await host.screen.pickColor();
      if (picked) updateColor(picked);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  return (
    <div className="cz-page">
      <Card className="color-picker-preview">
        <div
          className="color-picker-swatch"
          style={{ backgroundColor: color }}
        />

        <div className="color-picker-current">
          <strong>{color.toUpperCase()}</strong>
          <span>Selected color</span>
        </div>
      </Card>

      <Row>
        <label className="color-picker-native">
          <Input
            type="color"
            value={color}
            aria-label="Select color"
            onChange={(event) => {
              const value = event.target.value;
              queueMicrotask(() => updateColor(value));
            }}
          />
        </label>
        <Button variant="primary" onClick={() => void pickFromScreen()}>
          Pick from screen
        </Button>
      </Row>

      {error && <div className="color-picker-error">{error}</div>}

      <ResultList>
        {[
          { name: "HEX", value: color.toUpperCase() },
          { name: "RGB", value: rgb },
          { name: "HSL", value: hsl },
        ].map(({ name, value }) => (
          <ResultItem
            key={name}
            title={value}
            subtitle={`${name} · Click to copy`}
            onClick={() => void host.copy(value)}
          />
        ))}
      </ResultList>
    </div>
  );
}
