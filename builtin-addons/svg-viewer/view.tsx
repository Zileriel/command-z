import React from "react";
import type { AddonViewProps } from "command-z-addon";
import { Card, TextArea, useEditor } from "command-z-addon/ui";
import "./style.css";

const sample =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#728cff"/></svg>';

export default function View({ search }: AddonViewProps) {
  const [text, setText] = useEditor(search, undefined, sample);
  return (
    <div className="cz-view">
      <div className="cz-split">
        <TextArea
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Card className="svg-preview">
          <img
            alt="SVG preview"
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`}
          />
        </Card>
      </div>
    </div>
  );
}
