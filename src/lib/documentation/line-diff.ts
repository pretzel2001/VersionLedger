export type DiffOpType = "context" | "add" | "del";

export interface DiffLine {
  type: DiffOpType;
  oldLine: number | null;
  newLine: number | null;
  text: string;
}

export interface DiffHunk {
  header: string;
  lines: DiffLine[];
}

export interface LineDiffResult {
  lines: DiffLine[];
  hunks: DiffHunk[];
  additions: number;
  deletions: number;
  unchanged: number;
}

export function computeLineDiff(
  leftText: string,
  rightText: string,
  contextLines = 3
): LineDiffResult {
  const a = leftText.replace(/\r\n/g, "\n").split("\n");
  const b = rightText.replace(/\r\n/g, "\n").split("\n");
  const m = a.length;
  const n = b.length;

  // Guard for very large inputs so DP table stays fast in the browser
  if (m * n > 2_000_000) {
    const fallback: DiffLine[] = [
      ...a.map((text, idx) => ({
        type: "del" as const,
        oldLine: idx + 1,
        newLine: null,
        text,
      })),
      ...b.map((text, idx) => ({
        type: "add" as const,
        oldLine: null,
        newLine: idx + 1,
        text,
      })),
    ];
    return {
      lines: fallback,
      hunks: [
        {
          header: `@@ -1,${m} +1,${n} @@`,
          lines: fallback,
        },
      ],
      additions: n,
      deletions: m,
      unchanged: 0,
    };
  }

  // LCS DP table
  const dp = new Uint32Array((m + 1) * (n + 1));
  const width = n + 1;

  for (let i = m - 1; i >= 0; i--) {
    const rowOffset = i * width;
    const nextRowOffset = (i + 1) * width;
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[rowOffset + j] = dp[nextRowOffset + j + 1] + 1;
      } else {
        const down = dp[nextRowOffset + j];
        const right = dp[rowOffset + j + 1];
        dp[rowOffset + j] = down >= right ? down : right;
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let additions = 0;
  let deletions = 0;
  let unchanged = 0;

  while (i < m && j < n) {
    if (a[i] === b[j]) {
      lines.push({
        type: "context",
        oldLine: i + 1,
        newLine: j + 1,
        text: a[i],
      });
      unchanged += 1;
      i += 1;
      j += 1;
    } else if (dp[(i + 1) * width + j] >= dp[i * width + j + 1]) {
      lines.push({
        type: "del",
        oldLine: i + 1,
        newLine: null,
        text: a[i],
      });
      deletions += 1;
      i += 1;
    } else {
      lines.push({
        type: "add",
        oldLine: null,
        newLine: j + 1,
        text: b[j],
      });
      additions += 1;
      j += 1;
    }
  }

  while (i < m) {
    lines.push({ type: "del", oldLine: i + 1, newLine: null, text: a[i] });
    deletions += 1;
    i += 1;
  }
  while (j < n) {
    lines.push({ type: "add", oldLine: null, newLine: j + 1, text: b[j] });
    additions += 1;
    j += 1;
  }

  const hunks = buildHunks(lines, contextLines);
  return { lines, hunks, additions, deletions, unchanged };
}

function buildHunks(lines: DiffLine[], contextLines: number): DiffHunk[] {
  const changeIndices: number[] = [];
  lines.forEach((line, idx) => {
    if (line.type !== "context") changeIndices.push(idx);
  });

  if (changeIndices.length === 0) return [];

  const ranges: Array<{ start: number; end: number }> = [];
  for (const idx of changeIndices) {
    const start = Math.max(0, idx - contextLines);
    const end = Math.min(lines.length - 1, idx + contextLines);
    const prev = ranges[ranges.length - 1];
    if (prev && start <= prev.end + 1) {
      prev.end = Math.max(prev.end, end);
    } else {
      ranges.push({ start, end });
    }
  }

  return ranges.map((range) => {
    const slice = lines.slice(range.start, range.end + 1);
    const firstOld =
      slice.find((l) => l.oldLine !== null)?.oldLine ?? 1;
    const firstNew =
      slice.find((l) => l.newLine !== null)?.newLine ?? 1;
    const oldCount = slice.filter((l) => l.type !== "add").length;
    const newCount = slice.filter((l) => l.type !== "del").length;

    return {
      header: `@@ -${firstOld},${oldCount} +${firstNew},${newCount} @@`,
      lines: slice,
    };
  });
}

export interface SplitDiffRow {
  left: DiffLine | null;
  right: DiffLine | null;
}

export function buildSplitRows(lines: DiffLine[]): SplitDiffRow[] {
  const rows: SplitDiffRow[] = [];
  let idx = 0;

  while (idx < lines.length) {
    const current = lines[idx];
    if (current.type === "context") {
      rows.push({ left: current, right: current });
      idx += 1;
      continue;
    }

    const dels: DiffLine[] = [];
    const adds: DiffLine[] = [];
    while (idx < lines.length && lines[idx].type === "del") {
      dels.push(lines[idx]);
      idx += 1;
    }
    while (idx < lines.length && lines[idx].type === "add") {
      adds.push(lines[idx]);
      idx += 1;
    }

    const pairCount = Math.max(dels.length, adds.length);
    for (let k = 0; k < pairCount; k++) {
      rows.push({
        left: dels[k] ?? null,
        right: adds[k] ?? null,
      });
    }
  }

  return rows;
}
