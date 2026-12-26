import React, { useEffect, useMemo, useState } from "react";

import type { AddonPageProps } from "command-z";

import {
  EmptyState,
  ErrorMessage,
  FooterHint,
  IconButton,
  LoadingState,
  PageFooter,
  ResultItem,
  ResultList,
  Row,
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

function ProjectIcon({ type }: { type: Project["type"] }) {
  if (type === "workspace") {
    return (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M8 3H4a1 1 0 0 0-1 1v4" />
        <path d="M16 3h4a1 1 0 0 1 1 1v4" />
        <path d="M3 16v4a1 1 0 0 0 1 1h4" />
        <path d="M21 16v4a1 1 0 0 1-1 1h-4" />
        <rect x="7" y="7" width="10" height="10" rx="1" />
      </svg>
    );
  }

  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
  );
}

function ActionIcon({ name }: { name: "window" | "folder" | "copy" }) {
  if (name === "window") {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 8h18M9 14h6m-3-3v6" />
      </svg>
    );
  }

  if (name === "folder") {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      </svg>
    );
  }

  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <rect x="8" y="8" width="13" height="13" rx="2" />
      <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
    </svg>
  );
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
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
        return;
      }

      if (!(event.target instanceof HTMLInputElement) || !filtered.length) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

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
  }, [filtered, selected]);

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
              title={project.name}
              subtitle={project.path}
              icon={
                <span className="vscode-project-icon">
                  <ProjectIcon type={project.type} />
                </span>
              }
              actions={
                <Row className="vscode-project-actions">
                  <IconButton
                    label="Open in new window"
                    disabled={busy}
                    onClick={(event) => {
                      event.stopPropagation();
                      void perform("open-new-window", project);
                    }}
                  >
                    <ActionIcon name="window" />
                  </IconButton>

                  <IconButton
                    label="Reveal in file explorer"
                    disabled={busy}
                    onClick={(event) => {
                      event.stopPropagation();
                      void perform("reveal", project);
                    }}
                  >
                    <ActionIcon name="folder" />
                  </IconButton>

                  <IconButton
                    label="Copy path"
                    onClick={(event) => {
                      event.stopPropagation();
                      void host.copy(project.path);
                    }}
                  >
                    <ActionIcon name="copy" />
                  </IconButton>
                </Row>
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

        <FooterHint keys={["Enter"]}>Open project</FooterHint>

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
