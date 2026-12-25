export interface PatchResult {
  content: string;
  additions: number;
  deletions: number;
  hunks: number;
}

interface Hunk {
  oldStart: number | null;
  oldLines: string[];
  newLines: string[];
}

function normalizePatch(input: string): string {
  return input
    .trim()
    .replace(/^```(?:diff|patch|text)?\s*\r?\n/i, "")
    .replace(/\r?\n```\s*$/, "");
}

function parseSearchReplace(source: string, patch: string): PatchResult | null {
  if (!patch.includes("<<<<<<< SEARCH")) return null;

  const blocks = patch.split("<<<<<<< SEARCH").slice(1);
  let content = source;
  let additions = 0;
  let deletions = 0;

  for (const block of blocks) {
    const separator = block.indexOf("=======");
    const end = block.indexOf(">>>>>>> REPLACE");

    if (separator < 0 || end < separator) {
      throw new Error("Invalid SEARCH/REPLACE block.");
    }

    const oldText = block.slice(0, separator).replace(/^\r?\n/, "");
    const newText = block.slice(separator + 7, end).replace(/^\r?\n/, "");

    if (!oldText.length) {
      throw new Error("SEARCH blocks cannot be empty.");
    }

    const index = content.indexOf(oldText);

    if (index < 0) {
      throw new Error(
        `Could not find the original text:\n${oldText.slice(0, 200)}`,
      );
    }

    if (content.indexOf(oldText, index + 1) !== -1) {
      throw new Error(
        "A SEARCH block matches multiple locations. Add more context to make it unique.",
      );
    }

    content =
      content.slice(0, index) + newText + content.slice(index + oldText.length);

    deletions += oldText.split(/\r?\n/).length;
    additions += newText ? newText.split(/\r?\n/).length : 0;
  }

  return {
    content,
    additions,
    deletions,
    hunks: blocks.length,
  };
}

function parseHunks(patch: string): Hunk[] {
  const lines = patch.split("\n");
  const hunks: Hunk[] = [];

  let current: Hunk | null = null;

  const finish = () => {
    if (current) hunks.push(current);
    current = null;
  };

  for (const line of lines) {
    if (
      line.startsWith("*** Begin Patch") ||
      line.startsWith("*** End Patch") ||
      line.startsWith("*** Update File:") ||
      line.startsWith("*** End of File") ||
      line.startsWith("diff --git ") ||
      line.startsWith("index ") ||
      line.startsWith("similarity index ") ||
      line.startsWith("rename ")
    ) {
      continue;
    }

    if (
      line.startsWith("*** Add File:") ||
      line.startsWith("*** Delete File:")
    ) {
      throw new Error(
        "This addon only patches existing source text. File creation and deletion are not supported.",
      );
    }

    if (line.startsWith("--- ") || line.startsWith("+++ ")) {
      continue;
    }

    if (/^@@{1,3}(?:\s|$)/.test(line)) {
      finish();

      const ranges = line.match(/-(\d+)(?:,\d+)?[\s\S]*?\+(\d+)(?:,\d+)?/);

      current = {
        oldStart: ranges ? Number(ranges[1]) : null,
        oldLines: [],
        newLines: [],
      };

      continue;
    }

    if (!current) continue;

    if (line.startsWith("\\ No newline at end of file")) continue;

    const prefix = line[0];
    const value = line.slice(1);

    if (prefix === " ") {
      current.oldLines.push(value);
      current.newLines.push(value);
    } else if (prefix === "-") {
      current.oldLines.push(value);
    } else if (prefix === "+") {
      current.newLines.push(value);
    } else if (line === "") {
      // Preserve an empty context line.
      current.oldLines.push("");
      current.newLines.push("");
    } else {
      finish();
    }
  }

  finish();

  return hunks;
}

function findPosition(
  lines: string[],
  hunk: Hunk,
  preferred: number | null,
  minimumPosition: number,
): number {
  const expected = hunk.oldLines;

  if (!expected.length) {
    if (preferred === null) {
      throw new Error(
        "An insertion-only hunk needs a line number or surrounding context.",
      );
    }

    return Math.max(0, Math.min(preferred, lines.length));
  }

  const matches: number[] = [];

  for (let i = minimumPosition; i <= lines.length - expected.length; i++) {
    let matchesHunk = true;

    for (let j = 0; j < expected.length; j++) {
      if (lines[i + j] !== expected[j]) {
        matchesHunk = false;
        break;
      }
    }

    if (matchesHunk) matches.push(i);
  }

  if (!matches.length) {
    throw new Error(
      `Could not find the expected source context:\n${expected
        .slice(0, 6)
        .join("\n")}`,
    );
  }

  if (preferred !== null) {
    return matches.reduce((best, candidate) =>
      Math.abs(candidate - preferred) < Math.abs(best - preferred)
        ? candidate
        : best,
    );
  }

  if (matches.length > 1) {
    throw new Error(
      "A patch hunk matches multiple locations. Include more surrounding context.",
    );
  }

  return matches[0];
}

export function applyPatch(source: string, input: string): PatchResult {
  const patch = normalizePatch(input);

  if (!patch) {
    throw new Error("Paste a patch first.");
  }

  const searchReplace = parseSearchReplace(source, patch);

  if (searchReplace) {
    if (searchReplace.content === source) {
      throw new Error("The patch does not change the source.");
    }

    return searchReplace;
  }

  const hunks = parseHunks(patch);

  if (!hunks.length) {
    throw new Error(
      "No supported patch hunks found. Expected unified diff, AI apply-patch, or SEARCH/REPLACE syntax.",
    );
  }

  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  const hadTrailingNewline = source.endsWith("\n");

  const lines = source.replace(/\r\n/g, "\n").split("\n");

  if (hadTrailingNewline) lines.pop();

  let additions = 0;
  let deletions = 0;
  let lineOffset = 0;
  let lastPosition = 0;

  for (const hunk of hunks) {
    const preferred =
      hunk.oldStart === null ? null : hunk.oldStart - 1 + lineOffset;

    const position = findPosition(lines, hunk, preferred, lastPosition);

    lines.splice(position, hunk.oldLines.length, ...hunk.newLines);

    additions += hunk.newLines.filter(
      (line, index) => hunk.oldLines[index] !== line,
    ).length;

    deletions += hunk.oldLines.filter(
      (line, index) => hunk.newLines[index] !== line,
    ).length;

    lineOffset += hunk.newLines.length - hunk.oldLines.length;
    lastPosition = position + hunk.newLines.length;
  }

  let content = lines.join(newline);

  if (hadTrailingNewline) content += newline;

  if (content === source) {
    throw new Error("The patch does not change the source.");
  }

  return {
    content,
    additions,
    deletions,
    hunks: hunks.length,
  };
}
