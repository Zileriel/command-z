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

export default function ApplyPatchView({ host }: Props) {
  const [source, setSource] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [patch, setPatch] = useState("");
  const [result, setResult] = useState<PatchResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const rows = useMemo(() => {
    if (!result) return [];

    let oldLine = 1;
    let newLine = 1;

    return diffLines(source, result.content).flatMap((part) => {
      const lines = part.value.split("\n");
      if (lines.at(-1) === "") lines.pop();

      return lines.map((text) => {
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

      if (!source.trim()) {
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

    URL.revokeObjectURL(url);
  };

  const additions = rows.filter((row) => row.type === "added").length;
  const deletions = rows.filter((row) => row.type === "removed").length;

  return (
    <div className="addon-tool apply-patch">
      <div className="tool-heading">
        <div>
          <h2>Apply Patch</h2>
          <p>
            Apply a patch to source text without modifying the original file.
          </p>
        </div>
      </div>

      <div className="patch-section">
        <div className="patch-section-heading">
          <label className="tool-label">Source</label>

          <button className="tool-button" onClick={() => void selectFile()}>
            {sourceName ? "Choose another file" : "Choose file"}
          </button>
        </div>

        {sourceName && (
          <div className="patch-file-name">
            <span>{sourceName}</span>
            <button
              className="patch-text-button"
              onClick={() => {
                setSourceName("");
                resetPreview();
              }}
            >
              Detach file
            </button>
          </div>
        )}

        <textarea
          className="tool-editor"
          style={{ height: 140, minHeight: 140 }}
          spellCheck={false}
          value={source}
          onChange={(event) => {
            setSource(event.target.value);
            resetPreview();
          }}
          placeholder="Paste your original source code here, or choose a file..."
        />
      </div>

      <div className="patch-section">
        <div className="patch-section-heading">
          <label className="tool-label">Patch</label>
          <button
            className="patch-text-button"
            onClick={() => {
              setPatch("");
              resetPreview();
            }}
          >
            Clear
          </button>
        </div>

        <textarea
          className="tool-editor"
          style={{ height: 125, minHeight: 125 }}
          spellCheck={false}
          value={patch}
          onChange={(event) => {
            setPatch(event.target.value);
            resetPreview();
          }}
          placeholder={`Paste your patch here...

*** Begin Patch
*** Update File: example.ts
@@
-const message = "Hello";
+const message = "Hello, world!";
*** End Patch`}
        />
      </div>

      <div className="tool-toolbar">
        <button
          className="tool-button primary"
          disabled={!source.trim() || !patch.trim()}
          onClick={previewPatch}
        >
          Preview changes
        </button>
      </div>

      {error && <div className="patch-message error">{error}</div>}

      {result && (
        <div className="patch-result">
          <div className="patch-summary">
            <strong>Changes</strong>
            <span className="patch-additions">+{additions}</span>
            <span className="patch-deletions">−{deletions}</span>
            <span className="tool-muted">
              {result.hunks} {result.hunks === 1 ? "hunk" : "hunks"}
            </span>
          </div>

          <div className="diff-output patch-diff">
            {rows.map((row, index) => (
              <div className={`diff-line ${row.type}`} key={index}>
                <span className="diff-number">{row.oldLine}</span>
                <span className="diff-number">{row.newLine}</span>
                <span className="diff-content">{row.text || " "}</span>
              </div>
            ))}
          </div>

          <div className="tool-toolbar">
            <button
              className="tool-button primary"
              onClick={() => void copyResult()}
            >
              {copied ? "Copied" : "Copy patched source"}
            </button>

            <button className="tool-button" onClick={downloadResult}>
              Download result
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
