import * as React from "react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Context } from "../../sdk/index.ts";

declare global {
  interface Window {
    CommandZAddonSDK?: {
      React: typeof import("react");
    };
    CommandZAddonView?: (props: Record<string, unknown>) => ReactNode;
  }
}

export function AddonViewHost({
  addonId,
  addonName,
  source,
  context,
}: {
  addonId: string;
  addonName: string;
  source: string;
  context: Context;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [component, setComponent] =
    useState<((props: Record<string, unknown>) => ReactNode) | null>(null);

  useEffect(() => {
    const module = { exports: {} as Record<string, unknown> };
    const exports = module.exports;
    const loader = new Function(
      "React",
      "exports",
      "module",
      "require",
      `${source}
      `,
    );
    const requireAddon = (name: string) =>
      name === "react" ? React : undefined;
    loader(React, exports, module, requireAddon);
    const loaded =
      (module.exports as { default?: (props: Record<string, unknown>) => ReactNode })
        .default ??
      (exports as { default?: (props: Record<string, unknown>) => ReactNode })
        .default;
    setComponent(() => loaded ?? null);
    return () => {
      window.CommandZAddonView = undefined;
      setComponent(null);
    };
  }, [source, addonId]);

  if (!component) {
    return <div className="addon-view-loading">Loading {addonName}</div>;
  }

  return (
    <div className="addon-react-view" ref={mountRef}>
      {component({
        addonId,
        addonName,
        host: context.host,
        refresh: context.refresh,
      })}
    </div>
  );
}

