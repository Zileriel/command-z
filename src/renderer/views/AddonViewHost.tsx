import React, { useMemo, type ComponentType } from "react";
import type { Context } from "../../sdk/index.ts";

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
  const View = useMemo(() => {
    const module = { exports: {} as { default?: ComponentType<any> } };
    new Function("React", "exports", "module", "require", source)(
      React,
      module.exports,
      module,
      (name: string) => (name === "react" ? React : undefined),
    );
    return module.exports.default;
  }, [source]);

  if (!View) return <div>{addonName} has no default export</div>;
  return (
    <div className="addon-react-view">
      <View
        key={addonId}
        addonId={addonId}
        addonName={addonName}
        host={context.host}
        refresh={context.refresh}
      />
    </div>
  );
}
