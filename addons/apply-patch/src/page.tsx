import React, { useState } from "react";
import { diffLines } from "diff";
import type { AddonPageProps } from "@zileriel/command-z";
import {
  Button,
  ErrorMessage,
  Row,
  Section,
  TextArea,
  useSubmit,
} from "@zileriel/command-z/ui";
import { applyPatch, type PatchResult } from "./patch";
import "./style.css";

export default function Page({ host, search }: AddonPageProps) {
  const [source, setSource] = useState("");
  const [name, setName] = useState("");
  const [patch, setPatch] = useState("");
  const [result, setResult] = useState<PatchResult | null>(null);
  const [error, setError] = useState("");

  const reset = () => {
    setResult(null);
    setError("");
  };
  const preview = () => {
    reset();
    try {
      if (!source) throw new Error("Enter or select source text first.");
      setResult(applyPatch(source, patch));
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not apply patch.",
      );
    }
  };
  useSubmit(search, preview);

  const browse = async () => {
    try {
      const file = await host.files.pickTextFile();
      if (!file) return;
      setSource(file.content);
      setName(file.name);
      reset();
    } catch (reason) {
      setError(String(reason));
    }
  };
  const download = (content: string) => {
    const url = URL.createObjectURL(
      new Blob([content], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = name || "patched-source.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="cz-page">
      <div className="cz-split">
      <Section
        title={name || "Source"}
        actions={<Button onClick={() => void browse()}>Browse files</Button>}
      >
        <TextArea
          value={source}
          onChange={(event) => {
            setSource(event.target.value);
            reset();
          }}
          placeholder="Original source"
        />
      </Section>
      <Section
        title="Patch"
        actions={
          <Button
            disabled={!patch}
            onClick={() => {
              setPatch("");
              reset();
            }}
          >
            Clear
          </Button>
        }
      >
        <TextArea
          value={patch}
          onChange={(event) => {
            setPatch(event.target.value);
            reset();
          }}
          placeholder="Unified diff, apply-patch or SEARCH/REPLACE"
        />
      </Section>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      <Button
        variant="primary"
        disabled={!source || !patch.trim()}
        onClick={preview}
      >
        Preview changes
      </Button>
      {result && (
        <Section
          title={`${result.hunks} hunk(s), +${result.additions} −${result.deletions}`}
        >
          <pre className="cz-code">
            {diffLines(source, result.content).map((part, index) => (
              <div
                key={index}
                className={
                  part.added
                    ? "diff-added"
                    : part.removed
                      ? "diff-removed"
                      : undefined
                }
              >
                {part.value.replace(/\n$/, "")}
              </div>
            ))}
          </pre>
          <Row>
            <Button onClick={() => void host.copy(result.content)}>
              Copy patched source
            </Button>
            <Button onClick={() => download(result.content)}>Download</Button>
          </Row>
        </Section>
      )}
    </div>
  );
}
