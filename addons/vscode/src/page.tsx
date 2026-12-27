import React, { useEffect, useMemo, useState } from "react";

import type { AddonPageProps } from "@zileriel/command-z";

import {
  EmptyState,
  ErrorMessage,
  FooterHint,
  LoadingState,
  PageFooter,
  ResultItem,
  ResultList,
  useSubmit,
} from "command-z/ui";

import "./style.css";

interface Project {
  name: string;
  path: string;
  uri: string;
  type: "folder" | "workspace";
}

interface ActionResult {
  projects?: Project[];
  success?: boolean;
  error?: string;
}

export default function Page({
  addonId,
  host,
  search,
  footer,
}: AddonPageProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const result = (await host.addons.execute(
          addonId,
          "recent-projects",
          "list",
          "",
        )) as ActionResult | undefined;

        if (!active) return;

        if (!result) {
          throw new Error("The Visual Studio Code addon did not respond.");
        }

        if (result.error) {
          throw new Error(result.error);
        }

        setProjects(result.projects ?? []);
      } catch (reason) {
        if (active) {
          setError(String(reason));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [addonId, host]);

  const filtered = useMemo(() => {
    const terms = search.value
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    return projects.filter((project) => {
      const text = `${project.name} ${project.path}`.toLowerCase();

      return terms.every((term) => text.includes(term));
    });
  }, [projects, search.value]);

  const selected =
    filtered.find((project) => project.path === selectedPath) ?? filtered[0];

  async function perform(
    action: "open" | "open-new-window" | "reveal",
    project: Project,
  ) {
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      const result = (await host.addons.execute(
        addonId,
        "recent-projects",
        action,
        JSON.stringify(project),
      )) as ActionResult | undefined;

      if (!result) {
        throw new Error("The Visual Studio Code addon did not respond.");
      }

      if (result.error) {
        throw new Error(result.error);
      }

      if (!result.success) {
        throw new Error("The action could not be completed.");
      }

      if (action === "open" || action === "open-new-window") {
        await host.hide();
      }
    } catch (reason) {
      setError(String(reason));
    } finally {
      setBusy(false);
    }
  }

  useSubmit(search, () => {
    if (selected) {
      return perform("open", selected);
    }
  });

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (
        event.key === "Enter" &&
        event.ctrlKey &&
        !event.shiftKey &&
        !event.altKey
      ) {
        if (!selected) return;

        event.preventDefault();
        event.stopImmediatePropagation();

        void perform("reveal", selected);
        return;
      }

      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
        return;
      }

      if (!filtered.length) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();

      const currentIndex = filtered.findIndex(
        (project) => project.path === selected?.path,
      );

      const direction = event.key === "ArrowDown" ? 1 : -1;

      const nextIndex =
        (currentIndex + direction + filtered.length) % filtered.length;

      setSelectedPath(filtered[nextIndex].path);
    }

    window.addEventListener("keydown", handleKey, true);

    return () => {
      window.removeEventListener("keydown", handleKey, true);
    };
  }, [filtered, selected, busy]);

  if (loading) {
    return <LoadingState label="Loading recent projects…" />;
  }

  return (
    <div className="cz-page vscode-page">
      <ErrorMessage>{error}</ErrorMessage>

      {!projects.length ? (
        <EmptyState>No recent Visual Studio Code projects found.</EmptyState>
      ) : !filtered.length ? (
        <EmptyState>No projects match your search.</EmptyState>
      ) : (
        <ResultList>
          {filtered.map((project) => (
            <ResultItem
              key={project.path}
              selected={selected?.path === project.path}
              className="vscode-project"
              title={project.name}
              subtitle={project.path}
              icon={
                <span className="vscode-project-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
                    <path
                      fill="#007ACC"
                      d="M24.1 2.2 11.4 13.8 5.3 9.2 2 11l5.6 5L2 21l3.3 1.8 6.1-4.6 12.7 11.6L30 27V5z"
                    />
                    <path fill="#1F9CF0" d="M24.1 2.2v27.6L30 27V5z" />
                    <path fill="#0065A9" d="M24.1 8.5 15 16l9.1 7.5z" />
                  </svg>
                </span>
              }
              onClick={() => {
                setSelectedPath(project.path);
                void perform("open", project);
              }}
            />
          ))}
        </ResultList>
      )}

      <PageFooter target={footer}>
        <FooterHint keys={["↑", "↓"]}>Navigate</FooterHint>

        <FooterHint keys={["Enter"]}>Open Project</FooterHint>

        <FooterHint keys={["Ctrl", "Enter"]}>Open in Explorer</FooterHint>

        {selected && (
          <span className="vscode-project-count">
            {filtered.length} project
            {filtered.length === 1 ? "" : "s"}
          </span>
        )}
      </PageFooter>
    </div>
  );
}
