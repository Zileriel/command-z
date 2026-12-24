import React, { useEffect, useState } from "react";
import type { AddonViewProps } from "command-z-addon";
import { Input, ResultItem, ResultList, useSubmit } from "command-z-addon/ui";

export default function View({ search, host }: AddonViewProps) {
  const [color, setColor] = useState("#728cff");
  useEffect(() => {
    const match = search.value.trim().match(/^#?([0-9a-f]{6})$/i);
    if (match) setColor(`#${match[1].toLowerCase()}`);
  }, [search.value]);
  const rgb = `rgb(${[1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16)).join(", ")})`;
  useSubmit(search, () => host.copy(color));
  return (
    <div className="cz-view">
      <Input
        type="color"
        value={color}
        onChange={(event) => {
          setColor(event.target.value);
          search.setValue(event.target.value);
        }}
      />
      <ResultList>
        {[color, rgb].map((value) => (
          <ResultItem
            key={value}
            title={value}
            subtitle="Click to copy"
            onClick={() => void host.copy(value)}
          />
        ))}
      </ResultList>
    </div>
  );
}
