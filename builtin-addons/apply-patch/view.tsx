import React, { useMemo, useState } from "react";
import { diffLines } from "diff";
import { applyPatch, type PatchResult } from "./patch";
import "./style.css";

interface Props {
  host: {
    copy: (text: string) => Promise<void>;
    files: {
      pickTextFile: () => Promise<{
        name: string;
        content: string;
      } | null>;
    };
  };
}

function Icon({
  name,
  size = 16,
}: {
  name:
    | "file"
    | "upload"
    | "close"
    | "arrow"
    | "check"
    | "download"
    | "copy"
    | "sparkles";
  size?: number;
}) {
  const paths = {
    file: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M8 13h8M8 17h8" />
      </>
    ),
    upload: (
      <>
        <path d="M12 16V4m-5 5 5-5 5 5" />
        <path d="M4 16v4h16v-4" />
      </>
    ),
    close: (
      <>
        <path d="m18 6-12 12M6 6l12 12" />
      </>
    ),
    arrow: (
      <>
        <path d="M5 12h14m-6-6 6 6-6 6" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    download: (
      <>
        <path d="M12 3v12m-5-5 5 5 5-5" />
        <path d="M5 17v4h14v-4" />
      </>
    ),
    copy: (
      <>
        <rect x="8" y="8" width="13" height="13" rx="2" />
        <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
      </>
    ),
    sparkles: (
      <>
        <path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" />
        <path d="m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14Z" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

export default function ApplyPatchView({ host }: Props) {
  const [source, setSource] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [patch, setPatch] = useState("");
  const [result, setResult] = useState<PatchResult | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const rows = useMemo(() => {
    if (!result) return [];

    let oldLine = 1;
    let newLine = 1;

    return diffLines(source, result.content).flatMap((part) => {
      const lines = part.value.split("\n");
      if (lines.at(-1) === "") lines.pop();

      return lines.map((line) => {
        const text = line.replace(/\r$/, "");

        if (part.added) {
          return {
            type: "added",
            oldLine: "",
            newLine: newLine++,
            text,
          };
        }

        if (part.removed) {
          return {
            type: "removed",
            oldLine: oldLine++,
            newLine: "",
            text,
          };
        }

        return {
          type: "context",
          oldLine: oldLine++,
          newLine: newLine++,
          text,
        };
      });
    });
  }, [source, result]);

  const additions = rows.filter((row) => row.type === "added").length;
  const deletions = rows.filter((row) => row.type === "removed").length;

  const resetPreview = () => {
    setResult(null);
    setError("");
    setCopied(false);
  };

  const selectFile = async () => {
    try {
      setError("");
      const file = await host.files.pickTextFile();

      if (!file) return;

      setSource(file.content);
      setSourceName(file.name);
      resetPreview();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Could not read the file.",
      );
    }
  };

  const previewPatch = () => {
    try {
      setError("");
      setCopied(false);

      if (!source.length) {
        throw new Error("Enter or select source text first.");
      }

      setResult(applyPatch(source, patch));
    } catch (error) {
      setResult(null);
      setError(
        error instanceof Error ? error.message : "Could not apply patch.",
      );
    }
  };

  const copyResult = async () => {
    if (!result) return;

    try {
      await host.copy(result.content);
      setCopied(true);
      setError("");
    } catch {
      setError("Could not copy the resulting source.");
    }
  };

  const downloadResult = () => {
    if (!result) return;

    const blob = new Blob([result.content], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = sourceName || "patched-source.txt";
    anchor.click();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="addon-tool apply-patch">
      <section className="ap-editor-section">
        <div className="ap-section-heading">
          <button
            className="ap-button ap-button-subtle"
            onClick={() => void selectFile()}
          >
            <Icon name="upload" size={14} />
            {sourceName ? "Change file" : "Browse files"}
          </button>
        </div>

        {sourceName && (
          <div className="ap-file-chip">
            <Icon name="file" size={14} />
            <span>{sourceName}</span>
            <button
              aria-label="Detach file"
              title="Detach file"
              onClick={() => {
                setSourceName("");
                resetPreview();
              }}
            >
              <Icon name="close" size={13} />
            </button>
          </div>
        )}

        <div className="ap-editor-wrap">
          <div className="ap-editor-meta">
            <span className="ap-editor-dot" />
            <span>{sourceName || "source"}</span>
            <span className="ap-editor-count">
              {source.length.toLocaleString()} characters
            </span>
          </div>

          <textarea
            className="ap-textarea"
            spellCheck={false}
            value={source}
            onChange={(event) => {
              setSource(event.target.value);
              resetPreview();
            }}
            placeholder={
              "Paste your original source code here...\n\nOr browse your files to get started."
            }
          />
        </div>
      </section>

      <section className="ap-editor-section">
        <div className="ap-section-heading">
          <button
            className="ap-button ap-button-subtle"
            disabled={!patch}
            onClick={() => {
              setPatch("");
              resetPreview();
            }}
          >
            <Icon name="close" size={13} />
            Clear
          </button>
        </div>

        <div className="ap-editor-wrap ap-patch-editor">
          <div className="ap-editor-meta">
            <span className="ap-editor-dot ap-editor-dot-patch" />
            <span>patch.diff</span>
            <span className="ap-editor-count">
              {patch.length.toLocaleString()} characters
            </span>
          </div>

          <textarea
            className="ap-textarea"
            spellCheck={false}
            value={patch}
            onChange={(event) => {
              setPatch(event.target.value);
              resetPreview();
            }}
            placeholder={`Paste your patch here...\n\n--- a/example.ts\n+++ b/example.ts\n@@ -1,2 +1,2 @@\n-const message = "Hello";\n+const message = "Hello, world!";`}
          />
        </div>
      </section>

      {error && (
        <div className="ap-error" role="alert">
          <span className="ap-error-icon">!</span>
          <span>{error}</span>
          <button aria-label="Dismiss error" onClick={() => setError("")}>
            <Icon name="close" size={14} />
          </button>
        </div>
      )}

      <button
        className="ap-preview-button"
        disabled={!source.length || !patch.trim()}
        onClick={previewPatch}
      >
        <Icon name="sparkles" size={16} />
        Preview changes
        <Icon name="arrow" size={15} />
      </button>

      {result ? (
        <section className="ap-result">
          <div className="ap-result-heading">
            <div>
              <div className="ap-result-title">
                <span className="ap-result-check">
                  <Icon name="check" size={13} />
                </span>
                <h3>Patch preview</h3>
              </div>
              <p>Review the changes before taking the result.</p>
            </div>

            <span className="ap-hunk-count">
              {result.hunks} {result.hunks === 1 ? "hunk" : "hunks"}
            </span>
          </div>

          <div className="ap-stats">
            <div className="ap-stat">
              <span className="ap-stat-value ap-added">+{additions}</span>
              <span>Added</span>
            </div>
            <div className="ap-stat">
              <span className="ap-stat-value ap-removed">−{deletions}</span>
              <span>Removed</span>
            </div>
            <div className="ap-stat">
              <span className="ap-stat-value">{rows.length}</span>
              <span>Changed lines</span>
            </div>
          </div>

          <div className="ap-diff">
            <div className="ap-diff-toolbar">
              <div className="ap-diff-file">
                <Icon name="file" size={14} />
                {sourceName || "patched-source"}
              </div>
              <span>Unified preview</span>
            </div>

            <div className="ap-diff-content">
              {rows.map((row, index) => (
                <div className={`ap-diff-line ${row.type}`} key={index}>
                  <span className="ap-diff-number">{row.oldLine}</span>
                  <span className="ap-diff-number">{row.newLine}</span>
                  <span className="ap-diff-sign">
                    {row.type === "added"
                      ? "+"
                      : row.type === "removed"
                        ? "−"
                        : " "}
                  </span>
                  <span className="ap-diff-text">{row.text || " "}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="ap-result-actions">
            <button
              className="ap-button ap-copy-button"
              onClick={() => void copyResult()}
            >
              <Icon name={copied ? "check" : "copy"} size={15} />
              {copied ? "Copied to clipboard" : "Copy patched source"}
            </button>

            <button
              className="ap-button ap-download-button"
              onClick={downloadResult}
            >
              <Icon name="download" size={15} />
              Download
            </button>
          </div>

          <p className="ap-result-footnote">
            Your original source remains unchanged.
          </p>
        </section>
      ) : (
        <div className="ap-empty-preview">
          <div className="ap-empty-icon">
            <Icon name="arrow" size={19} />
          </div>
          <div>
            <strong>Ready to preview</strong>
            <p>Your changes will appear here once you apply the patch.</p>
          </div>
        </div>
      )}
    </div>
  );
}
