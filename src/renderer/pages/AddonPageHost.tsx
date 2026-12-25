import React, { useMemo, type ComponentType, type ReactNode } from "react";
import * as ReactJSXRuntime from "react/jsx-runtime";
import * as ReactJSXDevRuntime from "react/jsx-dev-runtime";
import * as ReactDOM from "react-dom";
import type { Context } from "../../sdk/index.ts";
import { ErrorMessage } from "../../../addon-sdk/src/ui.tsx";

class Boundary extends React.Component<
  { children: ReactNode },
  { error?: string }
> {
  state: { error?: string } = {};
  static getDerivedStateFromError(error: unknown) {
    return { error: String(error) };
  }
  render() {
    return this.state.error ? (
      <ErrorMessage>{this.state.error}</ErrorMessage>
    ) : (
      this.props.children
    );
  }
}

interface Props {
  addonId: string;
  addonName: string;
  source: string;
  context: Context;
}

function Loaded({ addonId, addonName, source, context }: Props) {
  const Page = useMemo(() => {
    const module = { exports: {} as { default?: ComponentType<any> } };
    const modules: Record<string, unknown> = {
      react: React,
      "react-dom": ReactDOM,
      "react/jsx-runtime": ReactJSXRuntime,
      "react/jsx-dev-runtime": ReactJSXDevRuntime,
    };
    const addonRequire = (name: string) => {
      if (name in modules) return modules[name];
      throw new Error(`Unexpected external addon dependency: ${name}`);
    };
    new Function("React", "exports", "module", "require", source)(
      React,
      module.exports,
      module,
      addonRequire,
    );
    return module.exports.default;
  }, [source]);

  if (!Page)
    return <ErrorMessage>{addonName} has no default export</ErrorMessage>;
  return (
    <Page
      addonId={addonId}
      addonName={addonName}
      host={context.host}
      refresh={context.refresh}
      search={context.search}
      footer={context.footer ?? null}
    />
  );
}

export function AddonPageHost(props: Props) {
  return (
    <div className="addon-react-page">
      <Boundary key={props.source}>
        <Loaded {...props} />
      </Boundary>
    </div>
  );
}
