import React from "react";
import type { AddonPageProps } from "../../../addon-sdk/src";

export default function HelloAddonPage({ addonName }: AddonPageProps) {
  return (
    <div
      style={{
        minHeight: 300,
        display: "grid",
        placeItems: "center",
        textAlign: "center",
        padding: 24,
      }}
    >
      <div>
        <div style={{ fontSize: 40, fontWeight: 700 }}>Hello</div>
        <h2>{addonName}</h2>
        <p>This is a React component rendered by Command-Z.</p>
      </div>
    </div>
  );
}
